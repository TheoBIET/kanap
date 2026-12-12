use crate::errors::{AppError, Result};
use crate::models::Source;
use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ProfileSource {
    #[serde(flatten)]
    pub source: Source,
    pub is_active: bool,
}

pub fn assign(conn: &Connection, profile_id: i64, source_id: i64) -> Result<()> {
    conn.execute(
        "INSERT OR IGNORE INTO profile_sources (profile_id, source_id, is_active) VALUES (?1, ?2, 0)",
        params![profile_id, source_id],
    )?;
    ensure_active(conn, profile_id)
}

pub fn unassign(conn: &Connection, profile_id: i64, source_id: i64) -> Result<()> {
    let affected = conn.execute(
        "DELETE FROM profile_sources WHERE profile_id = ?1 AND source_id = ?2",
        params![profile_id, source_id],
    )?;
    if affected == 0 {
        return Err(AppError::NotFound(
            "Profile-source assignment not found".to_string(),
        ));
    }
    ensure_active(conn, profile_id)
}

pub fn set_active(conn: &Connection, profile_id: i64, source_id: i64) -> Result<()> {
    let assigned: bool = conn.query_row(
        "SELECT COUNT(*) > 0 FROM profile_sources WHERE profile_id = ?1 AND source_id = ?2",
        params![profile_id, source_id],
        |row| row.get(0),
    )?;
    if !assigned {
        return Err(AppError::NotFound(
            "Profile-source assignment not found. Assign the source to the profile first."
                .to_string(),
        ));
    }
    // One statement: the profile is never left without an active source.
    conn.execute(
        "UPDATE profile_sources SET is_active = (source_id = ?2) WHERE profile_id = ?1",
        params![profile_id, source_id],
    )?;
    Ok(())
}

/// Gives a profile an active source when it has sources but none is active
/// (first assignment, or the active one was unassigned or deleted).
pub fn ensure_active(conn: &Connection, profile_id: i64) -> Result<()> {
    conn.execute(
        "UPDATE profile_sources SET is_active = 1
         WHERE profile_id = ?1
           AND source_id = (SELECT MIN(source_id) FROM profile_sources WHERE profile_id = ?1)
           AND NOT EXISTS (SELECT 1 FROM profile_sources WHERE profile_id = ?1 AND is_active = 1)",
        params![profile_id],
    )?;
    Ok(())
}

pub fn ensure_active_for_all(conn: &Connection) -> Result<()> {
    let mut stmt = conn.prepare("SELECT id FROM profiles")?;
    let ids = stmt
        .query_map([], |row| row.get::<_, i64>(0))?
        .collect::<std::result::Result<Vec<_>, _>>()?;
    for id in ids {
        ensure_active(conn, id)?;
    }
    Ok(())
}

pub fn get_sources_for_profile(conn: &Connection, profile_id: i64) -> Result<Vec<ProfileSource>> {
    let mut stmt = conn.prepare(
        "SELECT s.id, s.name, s.url, s.username, s.created_at, ps.is_active
         FROM sources s
         INNER JOIN profile_sources ps ON s.id = ps.source_id
         WHERE ps.profile_id = ?1",
    )?;

    let sources = stmt
        .query_map(params![profile_id], |row| {
            Ok(ProfileSource {
                source: Source {
                    id: row.get(0)?,
                    name: row.get(1)?,
                    url: row.get(2)?,
                    username: row.get(3)?,
                    created_at: row.get(4)?,
                },
                is_active: row.get::<_, i32>(5)? != 0,
            })
        })?
        .collect::<std::result::Result<Vec<_>, _>>()?;

    Ok(sources)
}

pub fn get_active_source(conn: &Connection, profile_id: i64) -> Result<Option<Source>> {
    let mut stmt = conn.prepare(
        "SELECT s.id, s.name, s.url, s.username, s.created_at
         FROM sources s
         INNER JOIN profile_sources ps ON s.id = ps.source_id
         WHERE ps.profile_id = ?1 AND ps.is_active = 1
         LIMIT 1",
    )?;

    let source = stmt
        .query_row(params![profile_id], |row| {
            Ok(Source {
                id: row.get(0)?,
                name: row.get(1)?,
                url: row.get(2)?,
                username: row.get(3)?,
                created_at: row.get(4)?,
            })
        })
        .optional()?;

    Ok(source)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::services::database::run_migrations;

    fn db() -> Connection {
        let mut conn = Connection::open_in_memory().unwrap();
        run_migrations(&mut conn).unwrap();
        conn.execute_batch(
            "INSERT INTO profiles (id, name) VALUES (1, 'p');
             INSERT INTO sources (id, name, url, username, password_encrypted) VALUES (1, 'a', 'u', 'n', 'x');
             INSERT INTO sources (id, name, url, username, password_encrypted) VALUES (2, 'b', 'u', 'n', 'x');",
        )
        .unwrap();
        conn
    }

    fn active(conn: &Connection) -> Option<i64> {
        get_active_source(conn, 1).unwrap().map(|s| s.id)
    }

    #[test]
    fn first_assigned_source_becomes_active_and_stays_until_changed() {
        let conn = db();
        assign(&conn, 1, 2).unwrap();
        assert_eq!(active(&conn), Some(2));
        assign(&conn, 1, 1).unwrap();
        assert_eq!(active(&conn), Some(2));
        set_active(&conn, 1, 1).unwrap();
        assert_eq!(active(&conn), Some(1));
    }

    #[test]
    fn setting_an_unassigned_source_keeps_the_current_one() {
        let conn = db();
        assign(&conn, 1, 1).unwrap();
        assert!(set_active(&conn, 1, 2).is_err());
        assert_eq!(active(&conn), Some(1));
    }

    #[test]
    fn removing_the_active_source_promotes_another() {
        let conn = db();
        assign(&conn, 1, 1).unwrap();
        assign(&conn, 1, 2).unwrap();
        unassign(&conn, 1, 1).unwrap();
        assert_eq!(active(&conn), Some(2));
        conn.execute("DELETE FROM sources WHERE id = 2", [])
            .unwrap();
        ensure_active_for_all(&conn).unwrap();
        assert_eq!(active(&conn), None);
    }
}
