//! wasm-bindgen bindings for the web build (`wasm-pack build --features wasm`).
//! Kept deliberately small: JSON in/out for data, structs for stateful policy.

#![cfg(feature = "wasm")]

use wasm_bindgen::prelude::*;

use crate::playback::{PlaybackDecision, PlaybackState};
use crate::playlist::{Playlist, QueueItem, RepeatMode};
use crate::profile::device_profile as core_profile;
use crate::subtitles::SubtitleTrack;

fn json_bool(value: bool) -> &'static str {
    if value {
        "true"
    } else {
        "false"
    }
}

/// Device performance profile as JSON for the web layer.
#[wasm_bindgen]
pub fn device_profile(cores: usize, memory_gb: f64, reduced: bool, override_low: bool) -> String {
    let profile = core_profile(cores, memory_gb, reduced, override_low);
    format!(
        "{{\"prefersReducedMotion\":{},\"isLowSpec\":{},\"shouldUseBlur\":{},\"shouldSampleAmbient\":{},\"maxFramingScale\":{:.2}}}",
        json_bool(profile.prefers_reduced_motion),
        json_bool(profile.is_low_spec),
        json_bool(profile.should_use_blur),
        json_bool(profile.should_sample_ambient),
        profile.max_framing_scale
    )
}

/// Subtitle track parsed and indexed in Rust.
#[wasm_bindgen]
pub struct JsSubtitleTrack {
    inner: SubtitleTrack,
}

#[wasm_bindgen]
impl JsSubtitleTrack {
    #[wasm_bindgen(constructor)]
    pub fn new(raw: &str) -> JsSubtitleTrack {
        JsSubtitleTrack {
            inner: SubtitleTrack::parse(raw),
        }
    }

    pub fn count(&self) -> usize {
        self.inner.len()
    }

    /// Active cue at `seconds` as JSON (`{start,end,text}`) or `null`.
    pub fn cue_at(&self, seconds: f64) -> String {
        match self.inner.cue_at(seconds) {
            Some(cue) => format!(
                "{{\"start\":{:.3},\"end\":{:.3},\"text\":\"{}\"}}",
                cue.start,
                cue.end,
                crate::json_escape(&cue.text)
            ),
            None => "null".to_string(),
        }
    }

    /// Search results as a JSON array of cue indices.
    pub fn search(&self, query: &str) -> String {
        let indices = self.inner.search(query);
        let joined: Vec<String> = indices.iter().map(|i| i.to_string()).collect();
        format!("[{}]", joined.join(","))
    }
}

/// Parse raw subtitles and return the cue list as JSON (diagnostics/listing).
#[wasm_bindgen]
pub fn parse_subtitles_json(raw: &str) -> String {
    let track = SubtitleTrack::parse(raw);
    let items: Vec<String> = track
        .cues()
        .iter()
        .map(|cue| {
            format!(
                "{{\"start\":{:.3},\"end\":{:.3},\"text\":\"{}\"}}",
                cue.start,
                cue.end,
                crate::json_escape(&cue.text)
            )
        })
        .collect();
    format!("[{}]", items.join(","))
}

/// Stateful playlist policy.
#[wasm_bindgen]
pub struct JsPlaylist {
    inner: Playlist,
}

#[wasm_bindgen]
impl JsPlaylist {
    #[wasm_bindgen(constructor)]
    pub fn new() -> JsPlaylist {
        JsPlaylist {
            inner: Playlist::new(),
        }
    }

    pub fn push(&mut self, key: String, kind: String, label: String) {
        self.inner.push(QueueItem { key, kind, label });
    }

    pub fn remove(&mut self, key: String) -> bool {
        self.inner.remove(&key)
    }

    pub fn select(&mut self, key: String) -> bool {
        self.inner.select(&key)
    }

    pub fn current_key(&self) -> Option<String> {
        self.inner.current_key().map(|k| k.to_string())
    }

    pub fn set_repeat(&mut self, mode: String) {
        let repeat = match mode.as_str() {
            "all" => RepeatMode::All,
            "one" => RepeatMode::One,
            _ => RepeatMode::Off,
        };
        self.inner.set_repeat(repeat);
    }

    pub fn enable_shuffle(&mut self, seed: u64) {
        self.inner.enable_shuffle(seed);
    }

    pub fn disable_shuffle(&mut self) {
        self.inner.disable_shuffle();
    }

    /// `next_key` or `null` when the queue says stop.
    pub fn next_key(&mut self) -> Option<String> {
        match self.inner.next() {
            crate::playlist::Step::Play(index) => self
                .inner
                .item(index)
                .map(|item| item.key.clone()),
            crate::playlist::Step::Stop => None,
        }
    }

    pub fn previous_key(&mut self) -> Option<String> {
        match self.inner.previous() {
            crate::playlist::Step::Play(index) => self
                .inner
                .item(index)
                .map(|item| item.key.clone()),
            crate::playlist::Step::Stop => None,
        }
    }
}

/// Stateful playback policy (loop, resume, save guard).
#[wasm_bindgen]
pub struct JsPlayback {
    inner: PlaybackState,
}

#[wasm_bindgen]
impl JsPlayback {
    #[wasm_bindgen(constructor)]
    pub fn new(duration: f64) -> JsPlayback {
        JsPlayback {
            inner: PlaybackState::new(duration),
        }
    }

    pub fn set_duration(&mut self, duration: f64) {
        self.inner.set_duration(duration);
    }

    pub fn set_rate(&mut self, rate: f64) -> f64 {
        self.inner.set_rate(rate)
    }

    pub fn set_resume_baseline(&mut self, seconds: f64) {
        self.inner.set_resume_baseline(seconds);
    }

    pub fn resume_target(&self, saved: f64) -> f64 {
        self.inner.resume_target(saved)
    }

    pub fn set_loop(&mut self, a: Option<f64>, b: Option<f64>) {
        self.inner.set_loop(a, b);
    }

    /// Decision as JSON: `{"kind":"none"|"seek"|"save","value":number}`.
    pub fn on_time_update(&mut self, next: f64, prev: f64) -> String {
        match self.inner.on_time_update(next, prev) {
            PlaybackDecision::None => "{\"kind\":\"none\"}".to_string(),
            PlaybackDecision::SeekTo(v) => {
                format!("{{\"kind\":\"seek\",\"value\":{v:.3}}}")
            }
            PlaybackDecision::Save(v) => {
                format!("{{\"kind\":\"save\",\"value\":{v:.3}}}")
            }
        }
    }
}
