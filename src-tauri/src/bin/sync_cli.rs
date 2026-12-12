//! CLI tool to run Xtream source sync outside of Tauri.
//! Usage:
//!   cargo run --bin sync-cli -- --url http://example.com --username user --password pass
//!   cargo run --bin sync-cli -- --db-path /path/to/xtreamify.db --source-id 2

use clap::Parser;
use rusqlite::{params, Connection};
use std::path::PathBuf;

// Re-use the library code
use xtreamify_lib::models::xtream::{LiveStream, Series, VodStream};
use xtreamify_lib::services::xtream_client::XtreamClient;

#[derive(Parser, Debug)]
#[command(name = "sync-cli", about = "Debug Xtream source sync")]
struct Args {
    /// Xtream server URL
    #[arg(long)]
    url: Option<String>,

    /// Xtream username
    #[arg(long)]
    username: Option<String>,

    /// Xtream password
    #[arg(long)]
    password: Option<String>,

    /// Path to the SQLite database (to read source credentials)
    #[arg(long)]
    db_path: Option<PathBuf>,

    /// Source ID to sync (requires --db-path)
    #[arg(long)]
    source_id: Option<i64>,

    /// Path to the encryption key file (requires --db-path)
    #[arg(long)]
    key_path: Option<PathBuf>,

    /// Only test authentication, don't sync
    #[arg(long, default_value = "false")]
    auth_only: bool,

    /// Only test a specific step (1-6)
    #[arg(long)]
    step: Option<u8>,

    /// Dump first N items of raw JSON response for debugging
    #[arg(long, default_value = "0")]
    dump: usize,
}

fn step_label(step: u8) -> &'static str {
    match step {
        1 => "Live categories",
        2 => "Live streams",
        3 => "VOD categories",
        4 => "VOD streams",
        5 => "Series categories",
        6 => "Series list",
        _ => "Unknown",
    }
}

#[tokio::main]
async fn main() {
    let args = Args::parse();

    let (url, username, password) = if let (Some(url), Some(username), Some(password)) =
        (&args.url, &args.username, &args.password)
    {
        (url.clone(), username.clone(), password.clone())
    } else if let (Some(db_path), Some(source_id)) = (&args.db_path, args.source_id) {
        // Read from database
        let conn = Connection::open(db_path).expect("Failed to open database");
        let (url, username, password_encrypted): (String, String, String) = conn
            .query_row(
                "SELECT url, username, password_encrypted FROM sources WHERE id = ?",
                params![source_id],
                |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)),
            )
            .expect("Source not found in database");

        // Try to decrypt password
        let password = if let Some(key_path) = &args.key_path {
            let key_bytes = std::fs::read(key_path).expect("Failed to read key file");
            if key_bytes.len() != 32 {
                panic!("Key file must be exactly 32 bytes, got {}", key_bytes.len());
            }
            let mut key = [0u8; 32];
            key.copy_from_slice(&key_bytes);
            xtreamify_lib::services::crypto::decrypt(&password_encrypted, &key)
                .expect("Failed to decrypt password")
        } else {
            // Try common key locations
            let home = std::env::var("HOME").unwrap_or_default();
            let possible_paths = vec![
                format!(
                    "{}/Library/Application Support/com.thbiet.xtreamify/.encryption_key",
                    home
                ),
                format!(
                    "{}/Library/Application Support/com.thbiet.xtreamify/encryption.key",
                    home
                ),
                format!(
                    "{}/Library/Application Support/com.xtreamify.app/.encryption_key",
                    home
                ),
            ];
            let mut decrypted = None;
            for path in &possible_paths {
                if let Ok(key_bytes) = std::fs::read(path) {
                    if key_bytes.len() == 32 {
                        let mut key = [0u8; 32];
                        key.copy_from_slice(&key_bytes);
                        if let Ok(pwd) =
                            xtreamify_lib::services::crypto::decrypt(&password_encrypted, &key)
                        {
                            println!("  Found key at: {}", path);
                            decrypted = Some(pwd);
                            break;
                        }
                    }
                }
            }
            decrypted.expect(
                "Could not decrypt password. Use --key-path or provide --password directly.",
            )
        };

        (url, username, password)
    } else {
        eprintln!("Provide either --url/--username/--password or --db-path/--source-id");
        std::process::exit(1);
    };

    println!("=== Xtream Sync CLI ===");
    println!("URL: {}", url);
    println!("Username: {}", username);
    println!();

    let client = XtreamClient::new(&url, &username, &password);

    // Step 0: Authenticate
    println!("[auth] Testing connection...");
    match client.authenticate().await {
        Ok(auth) => {
            println!(
                "[auth] OK — user_info: {}",
                serde_json::to_string_pretty(&auth.user_info).unwrap_or_default()
            );
        }
        Err(e) => {
            eprintln!("[auth] FAILED: {}", e);
            std::process::exit(1);
        }
    }

    if args.auth_only {
        println!("\n--auth-only flag set, stopping here.");
        return;
    }

    // If --step is set, only run that step
    let steps_to_run: Vec<u8> = if let Some(step) = args.step {
        vec![step]
    } else {
        vec![1, 2, 3, 4, 5, 6]
    };

    // Fetch categories first (needed for per-category streaming)
    let mut live_cats = Vec::new();
    let mut vod_cats = Vec::new();
    let mut series_cats = Vec::new();

    for step in &steps_to_run {
        println!("\n[{}/6] {}...", step, step_label(*step));
        let start = std::time::Instant::now();

        match step {
            1 => match client.get_live_categories().await {
                Ok(cats) => {
                    println!("  OK — {} categories", cats.len());
                    dump_items(&cats, args.dump);
                    live_cats = cats;
                }
                Err(e) => eprintln!("  FAILED: {}", e),
            },
            2 => {
                // Fetch per-category to avoid server connection drops on huge sources
                if live_cats.is_empty() {
                    println!("  Fetching categories first...");
                    match client.get_live_categories().await {
                        Ok(cats) => live_cats = cats,
                        Err(e) => {
                            eprintln!("  FAILED to fetch categories: {}", e);
                            continue;
                        }
                    }
                }
                let mut total = 0usize;
                let mut errors = 0usize;
                for (i, cat) in live_cats.iter().enumerate() {
                    match client.get_live_streams(Some(&cat.category_id)).await {
                        Ok(streams) => {
                            total += streams.len();
                            if args.dump > 0 && i == 0 {
                                dump_items(&streams, args.dump);
                            }
                        }
                        Err(_) => {
                            errors += 1;
                        }
                    }
                    if (i + 1) % 50 == 0 || i + 1 == live_cats.len() {
                        print!(
                            "\r  Progress: {}/{} categories, {} streams, {} errors",
                            i + 1,
                            live_cats.len(),
                            total,
                            errors
                        );
                    }
                }
                println!(
                    "\n  OK — {} total streams ({} category errors)",
                    total, errors
                );
            }
            3 => match client.get_vod_categories().await {
                Ok(cats) => {
                    println!("  OK — {} categories", cats.len());
                    dump_items(&cats, args.dump);
                    vod_cats = cats;
                }
                Err(e) => eprintln!("  FAILED: {}", e),
            },
            4 => {
                if vod_cats.is_empty() {
                    println!("  Fetching categories first...");
                    match client.get_vod_categories().await {
                        Ok(cats) => vod_cats = cats,
                        Err(e) => {
                            eprintln!("  FAILED to fetch categories: {}", e);
                            continue;
                        }
                    }
                }
                let mut total = 0usize;
                let mut errors = 0usize;
                for (i, cat) in vod_cats.iter().enumerate() {
                    match client.get_vod_streams(Some(&cat.category_id)).await {
                        Ok(streams) => {
                            total += streams.len();
                            if args.dump > 0 && i == 0 {
                                dump_items(&streams, args.dump);
                            }
                        }
                        Err(_) => {
                            errors += 1;
                        }
                    }
                    if (i + 1) % 50 == 0 || i + 1 == vod_cats.len() {
                        print!(
                            "\r  Progress: {}/{} categories, {} streams, {} errors",
                            i + 1,
                            vod_cats.len(),
                            total,
                            errors
                        );
                    }
                }
                println!(
                    "\n  OK — {} total streams ({} category errors)",
                    total, errors
                );
            }
            5 => match client.get_series_categories().await {
                Ok(cats) => {
                    println!("  OK — {} categories", cats.len());
                    dump_items(&cats, args.dump);
                    series_cats = cats;
                }
                Err(e) => eprintln!("  FAILED: {}", e),
            },
            6 => {
                if series_cats.is_empty() {
                    println!("  Fetching categories first...");
                    match client.get_series_categories().await {
                        Ok(cats) => series_cats = cats,
                        Err(e) => {
                            eprintln!("  FAILED to fetch categories: {}", e);
                            continue;
                        }
                    }
                }
                let mut total = 0usize;
                let mut errors = 0usize;
                for (i, cat) in series_cats.iter().enumerate() {
                    match client.get_series(Some(&cat.category_id)).await {
                        Ok(series) => {
                            total += series.len();
                            if args.dump > 0 && i == 0 {
                                dump_items(&series, args.dump);
                            }
                        }
                        Err(_) => {
                            errors += 1;
                        }
                    }
                    if (i + 1) % 50 == 0 || i + 1 == series_cats.len() {
                        print!(
                            "\r  Progress: {}/{} categories, {} series, {} errors",
                            i + 1,
                            series_cats.len(),
                            total,
                            errors
                        );
                    }
                }
                println!(
                    "\n  OK — {} total series ({} category errors)",
                    total, errors
                );
            }
            _ => eprintln!("  Unknown step {}", step),
        }

        println!("  Duration: {:.1}s", start.elapsed().as_secs_f64());
    }

    println!("\n=== Done ===");
}

fn dump_items<T: serde::Serialize>(items: &[T], count: usize) {
    if count == 0 {
        return;
    }
    for (i, item) in items.iter().take(count).enumerate() {
        println!("  --- Item {} ---", i + 1);
        println!(
            "  {}",
            serde_json::to_string_pretty(item).unwrap_or_default()
        );
    }
}

async fn debug_raw_fetch<T: serde::de::DeserializeOwned>(client: &XtreamClient, action: &str) {
    let url = format!(
        "{}/player_api.php?username={}&password={}&action={}",
        client.base_url, client.username, client.password, action
    );

    let http_client = reqwest::Client::new();
    match http_client.get(&url).send().await {
        Ok(response) => {
            match response.text().await {
                Ok(text) => {
                    // Try to parse as JSON array and show first item
                    if let Ok(arr) = serde_json::from_str::<Vec<serde_json::Value>>(&text) {
                        if let Some(first) = arr.first() {
                            println!("  Raw first item:");
                            println!(
                                "  {}",
                                serde_json::to_string_pretty(first).unwrap_or_default()
                            );

                            // Try to identify the failing field
                            println!("\n  Attempting per-item deserialization...");
                            let first_str = serde_json::to_string(first).unwrap_or_default();
                            match serde_json::from_str::<T>(&first_str) {
                                Ok(_) => println!("  First item parses OK individually!"),
                                Err(e) => println!("  Parse error on first item: {}", e),
                            }
                        }
                        println!("  Total items in array: {}", arr.len());

                        // Try each item to find the first one that fails
                        for (i, item) in arr.iter().enumerate() {
                            let item_str = serde_json::to_string(item).unwrap_or_default();
                            if serde_json::from_str::<T>(&item_str).is_err() {
                                println!(
                                    "  First failing item at index {}: {}",
                                    i,
                                    serde_json::to_string_pretty(item).unwrap_or_default()
                                );
                                break;
                            }
                        }
                    } else {
                        let snippet = if text.len() > 500 {
                            &text[..500]
                        } else {
                            &text
                        };
                        println!("  Not a JSON array. Raw snippet: {}", snippet);
                    }
                }
                Err(e) => eprintln!("  Failed to read response text: {}", e),
            }
        }
        Err(e) => eprintln!("  HTTP request failed: {}", e),
    }
}
