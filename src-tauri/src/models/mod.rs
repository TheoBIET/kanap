pub mod media;
pub mod profile;
pub mod profile_source;
pub mod source;
pub mod tmdb;
pub mod xtream;

pub use profile::Profile;
pub use source::Source;

use serde::Serialize;

#[derive(Serialize)]
pub struct PaginatedResponse<T: Serialize> {
    pub items: Vec<T>,
    pub total: u64,
    pub page: u32,
    pub page_size: u32,
}
