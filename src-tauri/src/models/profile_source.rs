use crate::errors::{AppError, Result};
use crate::models::Source;
use rusqlite::{params, Connection};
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
    Ok(())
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
    Ok(())
}

pub fn set_active(conn: &Connection, profile_id: i64, source_id: i64) -> Result<()> {
    // First, deactivate all sources for this profile
    conn.execute(
        "UPDATE profile_sources SET is_active = 0 WHERE profile_id = ?1",
        params![profile_id],
    )?;

    // Then activate the specified one
    let affected = conn.execute(
        "UPDATE profile_sources SET is_active = 1 WHERE profile_id = ?1 AND source_id = ?2",
        params![profile_id, source_id],
    )?;

    if affected == 0 {
        return Err(AppError::NotFound(
            "Profile-source assignment not found. Assign the source to the profile first."
                .to_string(),
        ));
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

// Extension trait to add .optional() to rusqlite results
trait OptionalExt<T> {
    fn optional(self) -> std::result::Result<Option<T>, rusqlite::Error>;
}

impl<T> OptionalExt<T> for std::result::Result<T, rusqlite::Error> {
    fn optional(self) -> std::result::Result<Option<T>, rusqlite::Error> {
        match self {
            Ok(val) => Ok(Some(val)),
            Err(rusqlite::Error::QueryReturnedNoRows) => Ok(None),
            Err(e) => Err(e),
        }
    }
}
