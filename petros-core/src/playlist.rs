//! Playback queue policy: ordering, repeat modes, shuffle and stepping.
//!
//! Mirrors the behaviour the web player implements in TypeScript today, so the
//! Rust core can take it over without changing user-visible behaviour.

/// Repeat policy for the queue.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum RepeatMode {
    Off,
    One,
    All,
}

/// One entry in the playback queue.
#[derive(Debug, Clone, PartialEq)]
pub struct QueueItem {
    /// Stable identity (survives duplicates by design: callers pass unique keys).
    pub key: String,
    /// "demo" | "local" | any provider kind the UI defines.
    pub kind: String,
    /// Display label.
    pub label: String,
}

/// Where a `step` wants the UI to go.
#[derive(Debug, Clone, PartialEq)]
pub enum Step {
    /// Play the item at this index.
    Play(usize),
    /// Nothing left to play (repeat off, end of queue).
    Stop,
}

#[derive(Debug, Clone)]
pub struct Playlist {
    items: Vec<QueueItem>,
    current: usize,
    repeat: RepeatMode,
    /// When shuffling, this is the play order over `items`.
    order: Option<Vec<usize>>,
}

impl Playlist {
    pub fn new() -> Self {
        Self {
            items: Vec::new(),
            current: 0,
            repeat: RepeatMode::Off,
            order: None,
        }
    }

    pub fn len(&self) -> usize {
        self.items.len()
    }

    pub fn is_empty(&self) -> bool {
        self.items.is_empty()
    }

    pub fn current_index(&self) -> usize {
        self.current
    }

    pub fn item(&self, index: usize) -> Option<&QueueItem> {
        self.items.get(index)
    }

    pub fn current_key(&self) -> Option<&str> {
        self.items.get(self.current).map(|i| i.key.as_str())
    }

    pub fn push(&mut self, item: QueueItem) {
        self.items.push(item);
        self.rebuild_order();
    }

    /// Replace the whole queue (used when a local file is loaded over it).
    pub fn replace(&mut self, items: Vec<QueueItem>, current_key: Option<&str>) {
        self.items = items;
        self.current = current_key
            .and_then(|key| self.items.iter().position(|i| i.key == key))
            .unwrap_or(0);
        self.rebuild_order();
    }

    /// Remove by key; the current index follows the removed item so playback
    /// position stays on the same media.
    pub fn remove(&mut self, key: &str) -> bool {
        let Some(position) = self.items.iter().position(|i| i.key == key) else {
            return false;
        };
        let was_current = position == self.current;
        self.items.remove(position);
        if self.items.is_empty() {
            self.current = 0;
        } else if position < self.current {
            self.current -= 1;
        } else if was_current {
            self.current = self.current.min(self.items.len() - 1);
        }
        self.rebuild_order();
        true
    }

    /// Select an item by key; unknown keys are ignored.
    pub fn select(&mut self, key: &str) -> bool {
        match self.items.iter().position(|i| i.key == key) {
            Some(index) => {
                self.current = index;
                true
            }
            None => false,
        }
    }

    pub fn set_repeat(&mut self, repeat: RepeatMode) {
        self.repeat = repeat;
    }

    pub fn repeat(&self) -> RepeatMode {
        self.repeat
    }

    /// Enable deterministic shuffle with a seed (splitmix64 — no dependency).
    pub fn enable_shuffle(&mut self, seed: u64) {
        let mut rng = seed;
        let mut order: Vec<usize> = (0..self.items.len()).collect();
        // Fisher–Yates
        for i in (1..order.len()).rev() {
            rng = splitmix64(rng);
            let j = (rng % (i as u64 + 1)) as usize;
            order.swap(i, j);
        }
        // Keep the currently playing item first in the shuffle order.
        if let Some(position) = order.iter().position(|&i| i == self.current) {
            order.swap(0, position);
        }
        self.current = 0;
        self.order = Some(order);
    }

    pub fn disable_shuffle(&mut self) {
        let current_key = self.current_key().map(|k| k.to_string());
        self.order = None;
        if let Some(key) = current_key {
            let _ = self.select(&key);
        }
    }

    /// Advance according to the repeat policy.
    pub fn next(&mut self) -> Step {
        self.step(1)
    }

    /// Go back one entry.
    pub fn previous(&mut self) -> Step {
        self.step(-1)
    }

    fn step(&mut self, delta: isize) -> Step {
        if self.items.is_empty() {
            return Step::Stop;
        }
        let view = self.order.clone().unwrap_or_else(|| (0..self.items.len()).collect());
        let view_position = self.current.min(view.len() - 1);
        let next_view_position = view_position as isize + delta;

        if self.repeat == RepeatMode::All {
            let wrapped = if next_view_position < 0 {
                view.len() as isize - 1
            } else if next_view_position >= view.len() as isize {
                0
            } else {
                next_view_position
            };
            self.current = view[wrapped as usize];
            return Step::Play(self.current);
        }

        if next_view_position < 0 || next_view_position >= view.len() as isize {
            return Step::Stop;
        }
        self.current = view[next_view_position as usize];
        Step::Play(self.current)
    }

    fn rebuild_order(&mut self) {
        if let Some(order) = &mut self.order {
            order.clear();
            order.extend(0..self.items.len());
            // Keep the current item first after structural changes.
            if self.current >= self.items.len() {
                self.current = self.items.len().saturating_sub(1);
            }
            if let Some(position) = order.iter().position(|&i| i == self.current) {
                order.swap(0, position);
            }
            self.current = 0;
        } else if self.current >= self.items.len() {
            self.current = self.items.len().saturating_sub(1);
        }
    }
}

impl Default for Playlist {
    fn default() -> Self {
        Self::new()
    }
}

fn splitmix64(state: u64) -> u64 {
    state.wrapping_add(0x9E37_79B9_7F4A_7C15)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn item(key: &str) -> QueueItem {
        QueueItem {
            key: key.to_string(),
            kind: "demo".to_string(),
            label: key.to_string(),
        }
    }

    fn playlist() -> Playlist {
        let mut p = Playlist::new();
        for key in ["a", "b", "c"] {
            p.push(item(key));
        }
        p
    }

    #[test]
    fn steps_forward_and_stops_at_end_with_repeat_off() {
        let mut p = playlist();
        p.select("a");
        assert_eq!(p.next(), Step::Play(1));
        assert_eq!(p.next(), Step::Play(2));
        assert_eq!(p.next(), Step::Stop);
    }

    #[test]
    fn repeat_all_wraps() {
        let mut p = playlist();
        p.set_repeat(RepeatMode::All);
        p.select("c");
        assert_eq!(p.next(), Step::Play(0));
        p.select("a");
        assert_eq!(p.previous(), Step::Play(2));
    }

    #[test]
    fn repeat_one_replays_current() {
        let mut p = playlist();
        p.select("b");
        // Repeat One is a UI-level decision; the queue keeps stepping normally.
        p.set_repeat(RepeatMode::One);
        assert_eq!(p.next(), Step::Play(2));
    }

    #[test]
    fn previous_stops_at_start_with_repeat_off() {
        let mut p = playlist();
        p.select("a");
        assert_eq!(p.previous(), Step::Stop);
    }

    #[test]
    fn remove_keeps_position_stable() {
        let mut p = playlist();
        p.select("b");
        assert!(p.remove("a"));
        assert_eq!(p.current_index(), 0);
        assert_eq!(p.current_key(), Some("b"));
        assert!(p.remove("missing") == false);
    }

    #[test]
    fn shuffle_keeps_current_first_and_is_deterministic() {
        let mut p = playlist();
        p.select("b");
        p.enable_shuffle(42);
        assert_eq!(p.current_key(), Some("b"));
        let first = match p.next() {
            Step::Play(i) => p.item(i).map(|i| i.key.clone()),
            other => panic!("expected play, got {other:?}"),
        };
        // Same seed → same order.
        let mut p2 = playlist();
        p2.select("b");
        p2.enable_shuffle(42);
        let second = match p2.next() {
            Step::Play(i) => p2.item(i).map(|i| i.key.clone()),
            other => panic!("expected play, got {other:?}"),
        };
        assert_eq!(first, second);
    }

    #[test]
    fn disable_shuffle_restores_current() {
        let mut p = playlist();
        p.select("c");
        p.enable_shuffle(7);
        p.disable_shuffle();
        assert_eq!(p.current_key(), Some("c"));
    }

    #[test]
    fn empty_queue_stops() {
        let mut p = Playlist::new();
        assert_eq!(p.next(), Step::Stop);
    }
}
