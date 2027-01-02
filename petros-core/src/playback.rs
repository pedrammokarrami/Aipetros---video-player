//! Playback state policy: rate clamping, resume clamping, the save guard and
//! the A–B loop decision — the exact rules the UI must obey so a premature
//! time report can never erase saved progress and a seek never fires a loop.

/// Playback state owned by the core; the UI mirrors it for display only.
#[derive(Debug, Clone)]
pub struct PlaybackState {
    position: f64,
    rate: f64,
    duration: f64,
    loop_a: Option<f64>,
    loop_b: Option<f64>,
    /// Positions below this baseline are never persisted (resume guard).
    save_baseline: f64,
    last_saved_second: i64,
}

#[derive(Debug, Clone, PartialEq)]
pub enum PlaybackDecision {
    /// Nothing to do for this time report.
    None,
    /// Jump back to loop A (seconds).
    SeekTo(f64),
    /// Persist this position (seconds).
    Save(f64),
}

impl PlaybackState {
    pub fn new(duration: f64) -> Self {
        Self {
            position: 0.0,
            rate: 1.0,
            duration: duration.max(0.0),
            loop_a: None,
            loop_b: None,
            save_baseline: 0.0,
            last_saved_second: -1,
        }
    }

    pub fn position(&self) -> f64 {
        self.position
    }

    pub fn rate(&self) -> f64 {
        self.rate
    }

    pub fn duration(&self) -> f64 {
        self.duration
    }

    pub fn set_duration(&mut self, duration: f64) {
        self.duration = duration.max(0.0);
    }

    /// Playback speed is clamped to the product range 0.25×–4×.
    pub fn set_rate(&mut self, rate: f64) -> f64 {
        self.rate = rate.clamp(0.25, 4.0);
        self.rate
    }

    /// Set the resume baseline (a saved position restored at startup).
    pub fn set_resume_baseline(&mut self, seconds: f64) {
        self.save_baseline = seconds.max(0.0);
        self.last_saved_second = -1;
    }

    /// Where playback should actually start given a saved record.
    /// A stale record past the end (or inside the final half second) restarts.
    pub fn resume_target(&self, saved: f64) -> f64 {
        if saved > 0.5 && self.duration > 0.0 && saved < self.duration - 0.5 {
            saved
        } else {
            0.0
        }
    }

    pub fn set_loop(&mut self, a: Option<f64>, b: Option<f64>) {
        self.loop_a = a;
        self.loop_b = b;
    }

    /// Time reports flow through here. A big jump (resume, seek, source
    /// change) updates position but must never persist over a saved record
    /// until playback is confirmed at or past the baseline.
    pub fn on_time_update(&mut self, next: f64, prev: f64) -> PlaybackDecision {
        let next = next.max(0.0);
        let prev = prev.max(0.0);
        self.position = next;

        // A–B loop: only when both points are set and ordered.
        if let (Some(a), Some(b)) = (self.loop_a, self.loop_b) {
            if b > a && next >= b {
                self.position = a;
                return PlaybackDecision::SeekTo(a);
            }
        }

        // Persist guard: only once the engine reports time at or past the
        // resume baseline, and only when the whole second changes.
        if next < self.save_baseline {
            return PlaybackDecision::None;
        }
        self.save_baseline = 0.0;
        let second = next.floor() as i64;
        if second != self.last_saved_second {
            self.last_saved_second = second;
            return PlaybackDecision::Save(next);
        }
        PlaybackDecision::None
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rate_is_clamped_to_product_range() {
        let mut s = PlaybackState::new(100.0);
        assert_eq!(s.set_rate(0.1), 0.25);
        assert_eq!(s.set_rate(9.0), 4.0);
        assert_eq!(s.set_rate(1.75), 1.75);
    }

    #[test]
    fn resume_target_rejects_stale_records() {
        let s = PlaybackState::new(90.0);
        assert_eq!(s.resume_target(40.0), 40.0);
        assert_eq!(s.resume_target(0.0), 0.0);
        assert_eq!(s.resume_target(89.8), 0.0);
        assert_eq!(s.resume_target(500.0), 0.0);
    }

    #[test]
    fn save_guard_blocks_early_zero_readings() {
        let mut s = PlaybackState::new(600.0);
        s.set_resume_baseline(300.0);
        // Engine still at zero → never write.
        assert_eq!(s.on_time_update(0.0, 0.0), PlaybackDecision::None);
        assert_eq!(s.on_time_update(299.0, 0.0), PlaybackDecision::None);
        // Confirmed at/past baseline → save once, then every second change.
        assert_eq!(s.on_time_update(300.4, 0.0), PlaybackDecision::Save(300.4));
        assert_eq!(s.on_time_update(300.8, 300.4), PlaybackDecision::None);
        assert_eq!(s.on_time_update(301.2, 300.8), PlaybackDecision::Save(301.2));
    }

    #[test]
    fn after_confirmation_any_backward_position_persists() {
        let mut s = PlaybackState::new(600.0);
        s.set_resume_baseline(300.0);
        let _ = s.on_time_update(310.0, 0.0);
        // Deliberate backward seek after confirmation → allowed.
        assert_eq!(s.on_time_update(120.0, 310.0), PlaybackDecision::Save(120.0));
    }

    #[test]
    fn loop_b_jumps_back_to_a() {
        let mut s = PlaybackState::new(600.0);
        s.set_loop(Some(10.0), Some(20.0));
        // Before B: the normal save policy applies (first report persists).
        assert_eq!(s.on_time_update(19.9, 19.8), PlaybackDecision::Save(19.9));
        // Crossing B: jump back to A takes priority.
        assert_eq!(s.on_time_update(20.1, 19.9), PlaybackDecision::SeekTo(10.0));
    }

    #[test]
    fn unordered_loop_points_are_ignored() {
        let mut s = PlaybackState::new(600.0);
        s.set_loop(Some(30.0), Some(10.0));
        assert_eq!(s.on_time_update(40.0, 39.0), PlaybackDecision::Save(40.0));
    }
}
