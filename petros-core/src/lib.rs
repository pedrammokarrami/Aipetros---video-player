//! petros-core — the AIPETROS shared playback core.
//!
//! Layering (see the architecture blueprint):
//!
//! ```text
//! Native UI (Swift / Kotlin / WinUI)
//!   └── native playback engines (AVFoundation / Media3 / Media Foundation)
//!         └── petros-core (this crate)
//!               ├── playlist + queue policy
//!               ├── playback state policy (loop, resume, save guard)
//!               ├── subtitle parsing / indexing / search
//!               └── device performance profile
//! ```
//!
//! The core owns *decisions*, never rendering. Platform UIs and engines stay
//! native; this crate is the single shared brain so behaviour is identical on
//! every platform and every budget tier. The same logic ships to the web build
//! through the optional `wasm` feature.

pub mod playback;
pub mod playlist;
pub mod profile;
pub mod subtitles;

/// wasm-bindgen bindings, compiled only for the wasm target.
#[cfg(feature = "wasm")]
pub mod wasm;

/// Minimal JSON string escaping shared by the wasm bindings (no serde).
pub(crate) fn json_escape(value: &str) -> String {
    let mut out = String::with_capacity(value.len() + 2);
    for ch in value.chars() {
        match ch {
            '"' => out.push_str("\\\""),
            '\\' => out.push_str("\\\\"),
            '\n' => out.push_str("\\n"),
            '\r' => out.push_str("\\r"),
            '\t' => out.push_str("\\t"),
            c if (c as u32) < 0x20 => {
                out.push_str(&format!("\\u{:04x}", c as u32));
            }
            c => out.push(c),
        }
    }
    out
}
