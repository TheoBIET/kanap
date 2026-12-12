use crate::errors::{AppError, Result};
use crate::services::crypto;
use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Source {
    pub id: i64,
    pub name: String,
    pub url: String,
    pub username: String,
    pub created_at: String,
}

pub fn get_all(conn: &Connection) -> Result<Vec<Source>> {
    let mut stmt = conn.prepare("SELECT id, name, url, username, created_at FROM sources")?;

    let sources = stmt
        .query_map([], |row| {
            Ok(Source {
                id: row.get(0)?,
                name: row.get(1)?,
                url: row.get(2)?,
                username: row.get(3)?,
                created_at: row.get(4)?,
            })
        })?
        .collect::<std::result::Result<Vec<_>, _>>()?;

    Ok(sources)
}

pub fn get_by_id(conn: &Connection, id: i64) -> Result<Source> {
    let mut stmt =
        conn.prepare("SELECT id, name, url, username, created_at FROM sources WHERE id = ?1")?;

    let source = stmt
        .query_row(params![id], |row| {
            Ok(Source {
                id: row.get(0)?,
                name: row.get(1)?,
                url: row.get(2)?,
                username: row.get(3)?,
                created_at: row.get(4)?,
            })
        })
        .map_err(|e| match e {
            rusqlite::Error::QueryReturnedNoRows => {
                AppError::NotFound(format!("Source with id {} not found", id))
            }
            other => AppError::Database(other.to_string()),
        })?;

    Ok(source)
}

pub fn create(
    conn: &Connection,
    name: &str,
    url: &str,
    username: &str,
    password: &str,
    encryption_key: &[u8; 32],
) -> Result<Source> {
    let password_encrypted = crypto::encrypt(password, encryption_key)?;

    conn.execute(
        "INSERT INTO sources (name, url, username, password_encrypted) VALUES (?1, ?2, ?3, ?4)",
        params![
            name.trim(),
            url.trim().trim_end_matches('/'),
            username.trim(),
            password_encrypted
        ],
    )?;

    let id = conn.last_insert_rowid();
    get_by_id(conn, id)
}

pub fn update(
    conn: &Connection,
    id: i64,
    name: Option<&str>,
    url: Option<&str>,
    username: Option<&str>,
    password: Option<&str>,
    encryption_key: &[u8; 32],
) -> Result<Source> {
    // Verify source exists
    get_by_id(conn, id)?;

    if let Some(name) = name {
        conn.execute(
            "UPDATE sources SET name = ?1 WHERE id = ?2",
            params![name, id],
        )?;
    }

    if let Some(url) = url {
        conn.execute(
            "UPDATE sources SET url = ?1 WHERE id = ?2",
            params![url, id],
        )?;
    }

    if let Some(username) = username {
        conn.execute(
            "UPDATE sources SET username = ?1 WHERE id = ?2",
            params![username, id],
        )?;
    }

    // An empty password means "keep the stored one" (edit forms leave it blank).
    if let Some(password) = password.filter(|p| !p.is_empty()) {
        let password_encrypted = crypto::encrypt(password, encryption_key)?;
        conn.execute(
            "UPDATE sources SET password_encrypted = ?1 WHERE id = ?2",
            params![password_encrypted, id],
        )?;
    }

    get_by_id(conn, id)
}

pub fn delete(conn: &Connection, id: i64) -> Result<()> {
    let affected = conn.execute("DELETE FROM sources WHERE id = ?1", params![id])?;
    if affected == 0 {
        return Err(AppError::NotFound(format!(
            "Source with id {} not found",
            id
        )));
    }
    // Profiles that used this source fall back to another one they have.
    crate::models::profile_source::ensure_active_for_all(conn)
}

pub fn get_decrypted_password(
    conn: &Connection,
    id: i64,
    encryption_key: &[u8; 32],
) -> Result<String> {
    let encrypted: String = conn
        .query_row(
            "SELECT password_encrypted FROM sources WHERE id = ?1",
            params![id],
            |row| row.get(0),
        )
        .map_err(|e| match e {
            rusqlite::Error::QueryReturnedNoRows => {
                AppError::NotFound(format!("Source with id {} not found", id))
            }
            other => AppError::Database(other.to_string()),
        })?;

    crypto::decrypt(&encrypted, encryption_key)
}
