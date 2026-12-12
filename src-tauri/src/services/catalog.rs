//! Cached catalogue of a source (live channels, films, series) in SQLite:
//! the queries the UI runs and the transactional write done by a sync.

use crate::models::xtream::{LiveStream, Series, VodStream, XtreamCategory};
use crate::models::PaginatedResponse;
use rusqlite::{params, Connection, OptionalExtension, Transaction};
use serde::de::DeserializeOwned;
use std::collections::HashSet;
use unicode_normalization::UnicodeNormalization;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Kind {
    Live,
    Vod,
    Series,
}

impl Kind {
    pub fn key(self) -> &'static str {
        match self {
            Kind::Live => "live",
            Kind::Vod => "vod",
            Kind::Series => "series",
        }
    }

    fn items_table(self) -> &'static str {
        match self {
            Kind::Live => "live_streams",
            Kind::Vod => "vod_streams",
            Kind::Series => "series_list",
        }
    }

    fn categories_table(self) -> &'static str {
        match self {
            Kind::Live => "live_categories",
            Kind::Vod => "vod_categories",
            Kind::Series => "series_categories",
        }
    }

    fn id_column(self) -> &'static str {
        match self {
            Kind::Series => "series_id",
            _ => "stream_id",
        }
    }

    pub const ALL: [Kind; 3] = [Kind::Live, Kind::Vod, Kind::Series];
}

/// Lowercase, accent-free form used for search ("Pokémon" → "pokemon").
pub fn normalize_search(text: &str) -> String {
    text.nfd()
        .filter(|c| !unicode_normalization::char::is_combining_mark(*c))
        .flat_map(char::to_lowercase)
        .collect::<String>()
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
}

/// Normalized `query` with LIKE wildcards escaped (use with `ESCAPE '\\'`).
fn escape_like(query: &str) -> String {
    normalize_search(query)
        .replace('\\', "\\\\")
        .replace('%', "\\%")
        .replace('_', "\\_")
}

const ADULT_MARKERS: [&str; 8] = [
    "xxx", "adult", "adulte", "18+", "+18", "porn", "erotic", "erotique",
];

/// Heuristic used by providers that do not flag adult content per item.
pub fn is_adult_category(name: &str) -> bool {
    let normalized = normalize_search(name);
    ADULT_MARKERS
        .iter()
        .any(|marker| normalized.contains(marker))
}

/// SQL condition selecting the categories a profile may see: the source's
/// active selection (all categories when none was made) minus adult ones
/// when `hide_adult` (?2) is set. ?1 is the source id.
fn visible_categories_sql(kind: Kind) -> String {
    format!(
        "SELECT c.category_id FROM {cats} c
         WHERE c.source_id = ?1
           AND (?2 = 0 OR c.is_adult = 0)
           AND (
             NOT EXISTS (SELECT 1 FROM active_categories a
                         WHERE a.source_id = ?1 AND a.category_type = '{key}')
             OR c.category_id IN (SELECT a.category_id FROM active_categories a
                                  WHERE a.source_id = ?1 AND a.category_type = '{key}')
           )",
        cats = kind.categories_table(),
        key = kind.key()
    )
}

/// Extra per-item adult filter (only live channels carry the flag).
fn item_adult_sql(kind: Kind) -> &'static str {
    match kind {
        Kind::Live => "AND (?2 = 0 OR i.is_adult = 0)",
        _ => "",
    }
}

pub fn hide_adult(conn: &Connection, profile_id: i64) -> bool {
    conn.query_row(
        "SELECT COALESCE(hide_adult, 0) FROM profiles WHERE id = ?1",
        params![profile_id],
        |row| row.get::<_, i64>(0),
    )
    .map(|value| value != 0)
    .unwrap_or(false)
}

pub fn categories(
    conn: &Connection,
    source_id: i64,
    kind: Kind,
    hide_adult: bool,
) -> rusqlite::Result<Vec<XtreamCategory>> {
    let sql = format!(
        "SELECT category_id, category_name, parent_id FROM {cats}
         WHERE source_id = ?1 AND category_id IN ({visible})
         ORDER BY rowid",
        cats = kind.categories_table(),
        visible = visible_categories_sql(kind)
    );
    let mut stmt = conn.prepare(&sql)?;
    let rows = stmt.query_map(params![source_id, hide_adult], |row| {
        Ok(XtreamCategory {
            category_id: row.get(0)?,
            category_name: row.get(1)?,
            parent_id: row.get::<_, Option<i64>>(2)?.unwrap_or(0),
        })
    })?;
    rows.collect()
}

#[derive(Debug, Default, Clone)]
pub struct ListFilter<'a> {
    pub category_id: Option<&'a str>,
    pub query: Option<&'a str>,
}

pub struct Page {
    pub page: u32,
    pub page_size: u32,
}

impl Page {
    pub fn new(page: u32, page_size: u32) -> Self {
        Self {
            page: page.max(1),
            page_size: page_size.clamp(1, 500),
        }
    }

    fn offset(&self) -> u32 {
        (self.page - 1) * self.page_size
    }
}

pub fn list<T: DeserializeOwned + serde::Serialize>(
    conn: &Connection,
    source_id: i64,
    kind: Kind,
    hide_adult: bool,
    filter: &ListFilter,
    page: Page,
) -> rusqlite::Result<PaginatedResponse<T>> {
    let escaped = filter.query.map(escape_like).filter(|q| !q.is_empty());
    let query = escaped.as_ref().map(|q| format!("%{}%", q));
    let prefix = escaped.as_ref().map(|q| format!("{}%", q));
    let condition = format!(
        "i.source_id = ?1
         AND i.category_id IN ({visible})
         {adult}
         AND (?3 IS NULL OR i.category_id = ?3)
         AND (?4 IS NULL OR i.search_name LIKE ?4 ESCAPE '\\')",
        visible = visible_categories_sql(kind),
        adult = item_adult_sql(kind)
    );
    let table = kind.items_table();

    let total: u64 = conn.query_row(
        &format!("SELECT COUNT(*) FROM {table} i WHERE {condition}"),
        params![source_id, hide_adult, filter.category_id, query],
        |row| row.get(0),
    )?;

    // Search results: names starting with the query first, then alphabetical.
    // Category listings keep the provider's order.
    let order = if query.is_some() {
        "CASE WHEN i.search_name LIKE ?7 ESCAPE '\\' THEN 0 ELSE 1 END, i.name"
    } else {
        "i.rowid"
    };
    let sql = format!(
        "SELECT i.data_json FROM {table} i WHERE {condition}
         ORDER BY {order} LIMIT ?5 OFFSET ?6"
    );
    let mut stmt = conn.prepare(&sql)?;
    let items = if query.is_some() {
        collect_json(stmt.query(params![
            source_id,
            hide_adult,
            filter.category_id,
            query,
            page.page_size,
            page.offset(),
            prefix
        ])?)
    } else {
        collect_json(stmt.query(params![
            source_id,
            hide_adult,
            filter.category_id,
            query,
            page.page_size,
            page.offset()
        ])?)
    }?;

    Ok(PaginatedResponse {
        items,
        total,
        page: page.page,
        page_size: page.page_size,
    })
}

fn collect_json<T: DeserializeOwned>(mut rows: rusqlite::Rows<'_>) -> rusqlite::Result<Vec<T>> {
    let mut items = Vec::new();
    while let Some(row) = rows.next()? {
        let json: String = row.get(0)?;
        if let Ok(item) = serde_json::from_str(&json) {
            items.push(item);
        }
    }
    Ok(items)
}

pub fn by_id<T: DeserializeOwned>(
    conn: &Connection,
    source_id: i64,
    kind: Kind,
    id: i64,
) -> rusqlite::Result<Option<T>> {
    let sql = format!(
        "SELECT data_json FROM {} WHERE source_id = ?1 AND {} = ?2",
        kind.items_table(),
        kind.id_column()
    );
    let json: Option<String> = conn
        .query_row(&sql, params![source_id, id], |row| row.get(0))
        .optional()?;
    Ok(json.and_then(|json| serde_json::from_str(&json).ok()))
}

// ---------------------------------------------------------------------------
// Sync write
// ---------------------------------------------------------------------------

/// What a sync fetched for one kind of content.
pub struct FetchedKind<T> {
    pub categories: Vec<XtreamCategory>,
    /// Items of the categories that were fetched successfully.
    pub items: Vec<T>,
    /// Categories whose items were fetched successfully: their old rows are replaced.
    pub fetched_categories: HashSet<String>,
    /// Categories whose items must be kept (fetched ones plus failed ones,
    /// whose previous rows stay in place). Rows of any other category are removed.
    pub kept_categories: HashSet<String>,
}

pub struct FetchedCatalog {
    pub live: FetchedKind<LiveStream>,
    pub vod: FetchedKind<VodStream>,
    pub series: FetchedKind<Series>,
}

#[derive(Debug, Default, Clone, Copy, serde::Serialize)]
pub struct CatalogStats {
    pub live_count: u64,
    pub vod_count: u64,
    pub series_count: u64,
    pub vod_tmdb_count: u64,
    pub series_tmdb_count: u64,
}

fn write_categories(
    tx: &Transaction,
    source_id: i64,
    kind: Kind,
    categories: &[XtreamCategory],
) -> rusqlite::Result<()> {
    let table = kind.categories_table();
    tx.execute(
        &format!("DELETE FROM {table} WHERE source_id = ?1"),
        params![source_id],
    )?;
    let mut insert = tx.prepare(&format!(
        "INSERT OR REPLACE INTO {table} (source_id, category_id, category_name, parent_id, is_adult)
         VALUES (?1, ?2, ?3, ?4, ?5)"
    ))?;
    for cat in categories {
        insert.execute(params![
            source_id,
            cat.category_id,
            cat.category_name,
            cat.parent_id,
            is_adult_category(&cat.category_name)
        ])?;
    }
    Ok(())
}

/// Deletes the rows of the categories that are replaced or no longer kept.
fn prune_items(
    tx: &Transaction,
    source_id: i64,
    kind: Kind,
    fetched: &HashSet<String>,
    kept: &HashSet<String>,
) -> rusqlite::Result<()> {
    let table = kind.items_table();
    let fetched_json = serde_json::to_string(fetched).unwrap_or_else(|_| "[]".into());
    let kept_json = serde_json::to_string(kept).unwrap_or_else(|_| "[]".into());
    tx.execute(
        &format!(
            "DELETE FROM {table} WHERE source_id = ?1 AND (
                category_id IN (SELECT value FROM json_each(?2))
                OR category_id NOT IN (SELECT value FROM json_each(?3))
            )"
        ),
        params![source_id, fetched_json, kept_json],
    )?;
    Ok(())
}

pub fn write_catalog(
    conn: &mut Connection,
    source_id: i64,
    catalog: &FetchedCatalog,
) -> rusqlite::Result<CatalogStats> {
    let tx = conn.transaction()?;

    write_categories(&tx, source_id, Kind::Live, &catalog.live.categories)?;
    write_categories(&tx, source_id, Kind::Vod, &catalog.vod.categories)?;
    write_categories(&tx, source_id, Kind::Series, &catalog.series.categories)?;

    prune_items(
        &tx,
        source_id,
        Kind::Live,
        &catalog.live.fetched_categories,
        &catalog.live.kept_categories,
    )?;
    {
        let mut insert = tx.prepare(
            "INSERT OR REPLACE INTO live_streams
             (source_id, stream_id, name, stream_icon, epg_channel_id, is_adult, category_id, tv_archive, data_json, search_name)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)",
        )?;
        for s in &catalog.live.items {
            let json = serde_json::to_string(s).unwrap_or_default();
            insert.execute(params![
                source_id,
                s.stream_id,
                s.name,
                s.stream_icon,
                s.epg_channel_id,
                s.is_adult,
                s.category_id,
                s.tv_archive,
                json,
                normalize_search(&s.name)
            ])?;
        }
    }

    prune_items(
        &tx,
        source_id,
        Kind::Vod,
        &catalog.vod.fetched_categories,
        &catalog.vod.kept_categories,
    )?;
    {
        let mut insert = tx.prepare(
            "INSERT OR REPLACE INTO vod_streams
             (source_id, stream_id, name, stream_icon, rating, tmdb, container_extension, category_id, data_json, search_name)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)",
        )?;
        for s in &catalog.vod.items {
            let json = serde_json::to_string(s).unwrap_or_default();
            insert.execute(params![
                source_id,
                s.stream_id,
                s.name,
                s.stream_icon,
                s.rating,
                s.tmdb,
                s.container_extension,
                s.category_id,
                json,
                normalize_search(&s.name)
            ])?;
        }
    }

    prune_items(
        &tx,
        source_id,
        Kind::Series,
        &catalog.series.fetched_categories,
        &catalog.series.kept_categories,
    )?;
    {
        let mut insert = tx.prepare(
            "INSERT OR REPLACE INTO series_list
             (source_id, series_id, name, cover, rating, tmdb, category_id, data_json, search_name)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
        )?;
        for s in &catalog.series.items {
            let json = serde_json::to_string(s).unwrap_or_default();
            insert.execute(params![
                source_id,
                s.series_id,
                s.name,
                s.cover,
                s.rating,
                s.tmdb,
                s.category_id,
                json,
                normalize_search(&s.name)
            ])?;
        }
    }

    let stats = compute_stats(&tx, source_id)?;
    tx.execute(
        "UPDATE sources SET last_sync_at = datetime('now'), live_count = ?1, vod_count = ?2,
         series_count = ?3, vod_tmdb_count = ?4, series_tmdb_count = ?5 WHERE id = ?6",
        params![
            stats.live_count,
            stats.vod_count,
            stats.series_count,
            stats.vod_tmdb_count,
            stats.series_tmdb_count,
            source_id
        ],
    )?;
    tx.commit()?;
    Ok(stats)
}

fn compute_stats(conn: &Connection, source_id: i64) -> rusqlite::Result<CatalogStats> {
    let count = |sql: &str| -> rusqlite::Result<u64> {
        conn.query_row(sql, params![source_id], |row| row.get(0))
    };
    Ok(CatalogStats {
        live_count: count("SELECT COUNT(*) FROM live_streams WHERE source_id = ?1")?,
        vod_count: count("SELECT COUNT(*) FROM vod_streams WHERE source_id = ?1")?,
        series_count: count("SELECT COUNT(*) FROM series_list WHERE source_id = ?1")?,
        vod_tmdb_count: count(
            "SELECT COUNT(*) FROM vod_streams WHERE source_id = ?1 AND tmdb NOT IN ('', '0')",
        )?,
        series_tmdb_count: count(
            "SELECT COUNT(*) FROM series_list WHERE source_id = ?1 AND tmdb NOT IN ('', '0')",
        )?,
    })
}

/// Fills the columns added after a catalogue was synced (search names,
/// adult category flags), so existing users need no resync.
pub fn backfill_derived_columns(tx: &Connection) -> rusqlite::Result<()> {
    for kind in Kind::ALL {
        let table = kind.items_table();
        let rows: Vec<(i64, String)> = {
            let mut stmt = tx.prepare(&format!(
                "SELECT rowid, name FROM {table} WHERE search_name IS NULL OR search_name = ''"
            ))?;
            let rows = stmt.query_map([], |row| Ok((row.get(0)?, row.get(1)?)))?;
            rows.collect::<rusqlite::Result<_>>()?
        };
        let mut update = tx.prepare(&format!(
            "UPDATE {table} SET search_name = ?1 WHERE rowid = ?2"
        ))?;
        for (rowid, name) in rows {
            update.execute(params![normalize_search(&name), rowid])?;
        }

        let cats = kind.categories_table();
        let categories: Vec<(i64, String)> = {
            let mut stmt = tx.prepare(&format!("SELECT rowid, category_name FROM {cats}"))?;
            let rows = stmt.query_map([], |row| Ok((row.get(0)?, row.get(1)?)))?;
            rows.collect::<rusqlite::Result<_>>()?
        };
        let mut update =
            tx.prepare(&format!("UPDATE {cats} SET is_adult = ?1 WHERE rowid = ?2"))?;
        for (rowid, name) in categories {
            update.execute(params![is_adult_category(&name), rowid])?;
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::services::database::run_migrations;

    fn category(id: &str, name: &str) -> XtreamCategory {
        XtreamCategory {
            category_id: id.into(),
            category_name: name.into(),
            parent_id: 0,
        }
    }

    fn vod(id: i64, name: &str, category: &str) -> VodStream {
        serde_json::from_value(serde_json::json!({
            "stream_id": id, "name": name, "category_id": category, "tmdb": "", "container_extension": "mp4"
        }))
        .unwrap()
    }

    fn live(id: i64, name: &str, category: &str, adult: i64) -> LiveStream {
        serde_json::from_value(serde_json::json!({
            "stream_id": id, "name": name, "category_id": category, "is_adult": adult
        }))
        .unwrap()
    }

    fn set(values: &[&str]) -> HashSet<String> {
        values.iter().map(|v| v.to_string()).collect()
    }

    fn empty<T>() -> FetchedKind<T> {
        FetchedKind {
            categories: vec![],
            items: vec![],
            fetched_categories: HashSet::new(),
            kept_categories: HashSet::new(),
        }
    }

    fn db() -> Connection {
        let mut conn = Connection::open_in_memory().unwrap();
        run_migrations(&mut conn).unwrap();
        conn.execute(
            "INSERT INTO sources (id, name, url, username, password_encrypted) VALUES (1, 's', 'u', 'n', 'p')",
            [],
        )
        .unwrap();
        conn.execute(
            "INSERT INTO profiles (id, name, hide_adult) VALUES (1, 'kid', 1)",
            [],
        )
        .unwrap();
        conn
    }

    fn catalog_with_vod(items: Vec<VodStream>, fetched: &[&str], kept: &[&str]) -> FetchedCatalog {
        FetchedCatalog {
            live: empty(),
            vod: FetchedKind {
                categories: vec![category("1", "Films"), category("2", "XXX Adult")],
                items,
                fetched_categories: set(fetched),
                kept_categories: set(kept),
            },
            series: empty(),
        }
    }

    #[test]
    fn normalizes_search_text() {
        assert_eq!(
            normalize_search("  Pokémon   LÉGENDES "),
            "pokemon legendes"
        );
        assert_eq!(escape_like("100%_x"), "100\\%\\_x");
    }

    #[test]
    fn detects_adult_categories() {
        assert!(is_adult_category("FR| XXX"));
        assert!(is_adult_category("Adultes 18+"));
        assert!(!is_adult_category("Documentaires"));
    }

    #[test]
    fn failed_category_keeps_its_previous_rows() {
        let mut conn = db();
        write_catalog(
            &mut conn,
            1,
            &catalog_with_vod(
                vec![vod(1, "Alpha", "1"), vod(2, "Beta", "2")],
                &["1", "2"],
                &["1", "2"],
            ),
        )
        .unwrap();

        // Second sync: category 2 failed, category 1 now has a different film.
        let stats = write_catalog(
            &mut conn,
            1,
            &catalog_with_vod(vec![vod(3, "Gamma", "1")], &["1"], &["1", "2"]),
        )
        .unwrap();

        assert_eq!(stats.vod_count, 2);
        let ids: Vec<i64> = conn
            .prepare("SELECT stream_id FROM vod_streams ORDER BY stream_id")
            .unwrap()
            .query_map([], |r| r.get(0))
            .unwrap()
            .map(Result::unwrap)
            .collect();
        assert_eq!(ids, vec![2, 3]);
    }

    #[test]
    fn hides_adult_categories_and_searches_without_accents() {
        let mut conn = db();
        write_catalog(
            &mut conn,
            1,
            &catalog_with_vod(
                vec![vod(1, "Pokémon le film", "1"), vod(2, "Pokemon XXX", "2")],
                &["1", "2"],
                &["1", "2"],
            ),
        )
        .unwrap();

        let filter = ListFilter {
            category_id: None,
            query: Some("pokemon"),
        };
        let all: PaginatedResponse<VodStream> =
            list(&conn, 1, Kind::Vod, false, &filter, Page::new(1, 50)).unwrap();
        assert_eq!(all.total, 2);

        let filtered: PaginatedResponse<VodStream> =
            list(&conn, 1, Kind::Vod, true, &filter, Page::new(1, 50)).unwrap();
        assert_eq!(filtered.total, 1);
        assert_eq!(filtered.items[0].name, "Pokémon le film");
        assert_eq!(categories(&conn, 1, Kind::Vod, true).unwrap().len(), 1);
    }

    #[test]
    fn hides_adult_live_channels_flagged_per_item() {
        let mut conn = db();
        let catalog = FetchedCatalog {
            live: FetchedKind {
                categories: vec![category("10", "Généralistes")],
                items: vec![live(1, "TF1", "10", 0), live(2, "Hot", "10", 1)],
                fetched_categories: set(&["10"]),
                kept_categories: set(&["10"]),
            },
            vod: empty(),
            series: empty(),
        };
        write_catalog(&mut conn, 1, &catalog).unwrap();
        let filter = ListFilter {
            category_id: Some("10"),
            query: None,
        };
        let page: PaginatedResponse<LiveStream> =
            list(&conn, 1, Kind::Live, true, &filter, Page::new(0, 50)).unwrap();
        assert_eq!(page.total, 1);
        assert_eq!(page.page, 1);
        assert!(hide_adult(&conn, 1));
    }
}
