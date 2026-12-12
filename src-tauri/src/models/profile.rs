use crate::errors::{AppError, Result};
use base64::{engine::general_purpose::STANDARD as BASE64, Engine};
use rand::RngCore;
use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

const PIN_HASH_PREFIX: &str = "sha256$";

fn digest(salt: &str, pin: &str) -> String {
    let mut hasher = Sha256::new();
    hasher.update(salt.as_bytes());
    hasher.update(pin.as_bytes());
    BASE64.encode(hasher.finalize())
}

/// Salted hash of a PIN: "sha256$<salt>$<digest>".
fn hash_pin(pin: &str) -> String {
    let mut salt = [0u8; 16];
    rand::thread_rng().fill_bytes(&mut salt);
    let salt = BASE64.encode(salt);
    format!("{}{}${}", PIN_HASH_PREFIX, salt, digest(&salt, pin))
}

fn pin_matches(stored: &str, pin: &str) -> bool {
    let mut parts = stored[PIN_HASH_PREFIX.len()..].splitn(2, '$');
    match (parts.next(), parts.next()) {
        (Some(salt), Some(expected)) => digest(salt, pin) == expected,
        _ => false,
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Profile {
    pub id: i64,
    pub name: String,
    pub avatar: Option<String>,
    pub is_admin: bool,
    pub has_pin: bool,
    pub created_at: String,
    pub avatar_style: String,
    pub avatar_seed: String,
    pub hide_adult: bool,
    pub accent_color: String,
}

pub fn get_all(conn: &Connection) -> Result<Vec<Profile>> {
    let mut stmt = conn.prepare(
        "SELECT id, name, avatar, is_admin, pin, created_at, avatar_style, avatar_seed, hide_adult, accent_color FROM profiles",
    )?;

    let profiles = stmt
        .query_map([], |row| {
            let pin: Option<String> = row.get(4)?;
            Ok(Profile {
                id: row.get(0)?,
                name: row.get(1)?,
                avatar: row.get(2)?,
                is_admin: row.get::<_, i32>(3)? != 0,
                has_pin: pin.is_some(),
                created_at: row.get(5)?,
                avatar_style: row
                    .get::<_, Option<String>>(6)?
                    .unwrap_or_else(|| "adventurer".to_string()),
                avatar_seed: row
                    .get::<_, Option<String>>(7)?
                    .unwrap_or_else(|| row.get::<_, String>(1).unwrap_or_default()),
                hide_adult: row.get::<_, i32>(8).unwrap_or(0) != 0,
                accent_color: row
                    .get::<_, Option<String>>(9)?
                    .unwrap_or_else(|| "#E50914".to_string()),
            })
        })?
        .collect::<std::result::Result<Vec<_>, _>>()?;

    Ok(profiles)
}

pub fn get_by_id(conn: &Connection, id: i64) -> Result<Profile> {
    let mut stmt = conn.prepare(
        "SELECT id, name, avatar, is_admin, pin, created_at, avatar_style, avatar_seed, hide_adult, accent_color FROM profiles WHERE id = ?1",
    )?;

    let profile = stmt
        .query_row(params![id], |row| {
            let pin: Option<String> = row.get(4)?;
            Ok(Profile {
                id: row.get(0)?,
                name: row.get(1)?,
                avatar: row.get(2)?,
                is_admin: row.get::<_, i32>(3)? != 0,
                has_pin: pin.is_some(),
                created_at: row.get(5)?,
                avatar_style: row
                    .get::<_, Option<String>>(6)?
                    .unwrap_or_else(|| "adventurer".to_string()),
                avatar_seed: row
                    .get::<_, Option<String>>(7)?
                    .unwrap_or_else(|| row.get::<_, String>(1).unwrap_or_default()),
                hide_adult: row.get::<_, i32>(8).unwrap_or(0) != 0,
                accent_color: row
                    .get::<_, Option<String>>(9)?
                    .unwrap_or_else(|| "#E50914".to_string()),
            })
        })
        .map_err(|e| match e {
            rusqlite::Error::QueryReturnedNoRows => {
                AppError::NotFound(format!("Profile with id {} not found", id))
            }
            other => AppError::Database(other.to_string()),
        })?;

    Ok(profile)
}

pub fn create(
    conn: &Connection,
    name: &str,
    avatar: Option<&str>,
    is_admin: bool,
    pin: Option<&str>,
    avatar_style: Option<&str>,
    avatar_seed: Option<&str>,
    hide_adult: bool,
    accent_color: Option<&str>,
) -> Result<Profile> {
    let style = avatar_style.unwrap_or("adventurer");
    let seed = avatar_seed.unwrap_or(name);
    let color = accent_color.unwrap_or("#E50914");

    let name = name.trim();
    if name.is_empty() {
        return Err(AppError::Validation("Profile name is required".to_string()));
    }
    let pin_hash = pin.filter(|p| !p.is_empty()).map(hash_pin);

    conn.execute(
        "INSERT INTO profiles (name, avatar, is_admin, pin, avatar_style, avatar_seed, hide_adult, accent_color) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
        params![name, avatar, is_admin, pin_hash, style, seed, hide_adult, color],
    )?;

    let id = conn.last_insert_rowid();
    get_by_id(conn, id)
}

pub fn update(
    conn: &Connection,
    id: i64,
    name: Option<&str>,
    avatar: Option<&str>,
    pin: Option<&str>,
    avatar_style: Option<&str>,
    avatar_seed: Option<&str>,
    hide_adult: Option<bool>,
    accent_color: Option<&str>,
) -> Result<Profile> {
    // Verify profile exists
    get_by_id(conn, id)?;

    if let Some(name) = name {
        conn.execute(
            "UPDATE profiles SET name = ?1 WHERE id = ?2",
            params![name, id],
        )?;
    }

    if let Some(avatar) = avatar {
        conn.execute(
            "UPDATE profiles SET avatar = ?1 WHERE id = ?2",
            params![avatar, id],
        )?;
    }

    if let Some(pin) = pin {
        let pin_value = if pin.is_empty() {
            None
        } else {
            Some(hash_pin(pin))
        };
        conn.execute(
            "UPDATE profiles SET pin = ?1 WHERE id = ?2",
            params![pin_value, id],
        )?;
    }

    if let Some(avatar_style) = avatar_style {
        conn.execute(
            "UPDATE profiles SET avatar_style = ?1 WHERE id = ?2",
            params![avatar_style, id],
        )?;
    }

    if let Some(avatar_seed) = avatar_seed {
        conn.execute(
            "UPDATE profiles SET avatar_seed = ?1 WHERE id = ?2",
            params![avatar_seed, id],
        )?;
    }

    if let Some(hide_adult) = hide_adult {
        conn.execute(
            "UPDATE profiles SET hide_adult = ?1 WHERE id = ?2",
            params![if hide_adult { 1 } else { 0 }, id],
        )?;
    }

    if let Some(accent_color) = accent_color {
        conn.execute(
            "UPDATE profiles SET accent_color = ?1 WHERE id = ?2",
            params![accent_color, id],
        )?;
    }

    get_by_id(conn, id)
}

pub fn delete(conn: &Connection, id: i64) -> Result<()> {
    let (is_admin, admins): (bool, i64) = conn.query_row(
        "SELECT p.is_admin, (SELECT COUNT(*) FROM profiles WHERE is_admin = 1) FROM profiles p WHERE p.id = ?1",
        params![id],
        |row| Ok((row.get::<_, i64>(0)? != 0, row.get(1)?)),
    ).map_err(|e| match e {
        rusqlite::Error::QueryReturnedNoRows => {
            AppError::NotFound(format!("Profile with id {} not found", id))
        }
        other => AppError::Database(other.to_string()),
    })?;
    if is_admin && admins <= 1 {
        return Err(AppError::Validation(
            "The last administrator profile cannot be deleted".to_string(),
        ));
    }
    let affected = conn.execute("DELETE FROM profiles WHERE id = ?1", params![id])?;
    if affected == 0 {
        return Err(AppError::NotFound(format!(
            "Profile with id {} not found",
            id
        )));
    }
    Ok(())
}

pub fn verify_pin(conn: &Connection, profile_id: i64, pin: &str) -> Result<bool> {
    let stored_pin: Option<String> = conn
        .query_row(
            "SELECT pin FROM profiles WHERE id = ?1",
            params![profile_id],
            |row| row.get(0),
        )
        .map_err(|e| match e {
            rusqlite::Error::QueryReturnedNoRows => {
                AppError::NotFound(format!("Profile with id {} not found", profile_id))
            }
            other => AppError::Database(other.to_string()),
        })?;

    match stored_pin {
        Some(stored) if stored.starts_with(PIN_HASH_PREFIX) => Ok(pin_matches(&stored, pin)),
        Some(legacy_plaintext) => {
            let ok = legacy_plaintext == pin;
            if ok {
                // Upgrade PINs stored in clear by earlier versions.
                conn.execute(
                    "UPDATE profiles SET pin = ?1 WHERE id = ?2",
                    params![hash_pin(pin), profile_id],
                )?;
            }
            Ok(ok)
        }
        None => Ok(true), // No pin set, always passes
    }
}

pub fn has_any_admin(conn: &Connection) -> Result<bool> {
    let count: i64 = conn.query_row(
        "SELECT COUNT(*) FROM profiles WHERE is_admin = 1",
        [],
        |row| row.get(0),
    )?;

    Ok(count > 0)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::services::database::run_migrations;

    fn db() -> Connection {
        let mut conn = Connection::open_in_memory().unwrap();
        run_migrations(&mut conn).unwrap();
        conn
    }

    #[test]
    fn pins_are_hashed_and_verified() {
        let conn = db();
        let p = create(
            &conn,
            "Kid",
            None,
            false,
            Some("1234"),
            None,
            None,
            true,
            None,
        )
        .unwrap();
        let stored: String = conn
            .query_row("SELECT pin FROM profiles WHERE id = ?1", [p.id], |r| {
                r.get(0)
            })
            .unwrap();
        assert!(stored.starts_with(PIN_HASH_PREFIX));
        assert!(verify_pin(&conn, p.id, "1234").unwrap());
        assert!(!verify_pin(&conn, p.id, "0000").unwrap());
    }

    #[test]
    fn legacy_plaintext_pins_are_upgraded() {
        let conn = db();
        conn.execute(
            "INSERT INTO profiles (id, name, pin) VALUES (5, 'Old', '4321')",
            [],
        )
        .unwrap();
        assert!(verify_pin(&conn, 5, "4321").unwrap());
        let stored: String = conn
            .query_row("SELECT pin FROM profiles WHERE id = 5", [], |r| r.get(0))
            .unwrap();
        assert!(stored.starts_with(PIN_HASH_PREFIX));
        assert!(verify_pin(&conn, 5, "4321").unwrap());
    }

    #[test]
    fn the_last_admin_cannot_be_deleted() {
        let conn = db();
        let admin = create(&conn, "Admin", None, true, None, None, None, false, None).unwrap();
        assert!(delete(&conn, admin.id).is_err());
        let second = create(&conn, "Admin 2", None, true, None, None, None, false, None).unwrap();
        delete(&conn, admin.id).unwrap();
        assert!(delete(&conn, second.id).is_err());
    }
}
