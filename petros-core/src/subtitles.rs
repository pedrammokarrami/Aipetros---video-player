//! Subtitle parsing, indexing and search for SRT and WebVTT.
//!
//! Text-only cues: styling/bitmap formats (ASS positioning, PGS) stay with the
//! platform renderers; this module is the shared index and search brain.

#[derive(Debug, Clone, PartialEq)]
pub struct Cue {
    /// Seconds.
    pub start: f64,
    /// Seconds.
    pub end: f64,
    pub text: String,
}

#[derive(Debug, Clone)]
pub struct SubtitleTrack {
    cues: Vec<Cue>,
}

impl SubtitleTrack {
    /// Parse SRT or WebVTT. Normalizes BOM and line endings, tolerates messy
    /// blank lines, drops invalid cues, keeps cues ordered by start time.
    pub fn parse(raw: &str) -> Self {
        let raw = raw.trim_start_matches('\u{feff}');
        let mut cues: Vec<Cue> = Vec::new();
        let mut block: Vec<String> = Vec::new();

        let mut flush = |block: &mut Vec<String>, cues: &mut Vec<Cue>| {
            if block.is_empty() {
                return;
            }
            if let Some(cue) = parse_block(block) {
                cues.push(cue);
            }
            block.clear();
        };

        for line in raw.replace("\r\n", "\n").replace('\r', "\n").split('\n') {
            if line.trim().is_empty() {
                flush(&mut block, &mut cues);
            } else {
                block.push(line.to_string());
            }
        }
        flush(&mut block, &mut cues);

        cues.sort_by(|a, b| a.start.partial_cmp(&b.start).unwrap_or(std::cmp::Ordering::Equal));
        Self { cues }
    }

    pub fn cues(&self) -> &[Cue] {
        &self.cues
    }

    pub fn len(&self) -> usize {
        self.cues.len()
    }

    pub fn is_empty(&self) -> bool {
        self.cues.is_empty()
    }

    /// The cue active at `seconds`, if any (binary search on start times).
    pub fn cue_at(&self, seconds: f64) -> Option<&Cue> {
        let index = self
            .cues
            .partition_point(|cue| cue.start <= seconds);
        if index == 0 {
            return None;
        }
        let cue = &self.cues[index - 1];
        (seconds <= cue.end).then_some(cue)
    }

    /// Case-insensitive text/speaker search; returns cue indices.
    pub fn search(&self, query: &str) -> Vec<usize> {
        let query = query.trim().to_lowercase();
        if query.is_empty() {
            return (0..self.cues.len()).collect();
        }
        self.cues
            .iter()
            .enumerate()
            .filter(|(_, cue)| cue.text.to_lowercase().contains(&query))
            .map(|(index, _)| index)
            .collect()
    }
}

/// Parse one SRT/VTT block: `index? \n timestamp \n text…`.
fn parse_block(block: &[String]) -> Option<Cue> {
    let timestamp_line = block
        .iter()
        .enumerate()
        .find(|(_, line)| line.contains("-->"))
        .map(|(i, _)| i)?;
    let (start, end) = parse_timestamps(&block[timestamp_line])?;
    let text = block[timestamp_line + 1..]
        .join("\n")
        .trim()
        .to_string();
    if text.is_empty() {
        return None;
    }
    Some(Cue { start, end, text })
}

/// `00:00:01,200 --> 00:00:06,800` or `00:01:02.400 --> ...` (with optional settings).
fn parse_timestamps(line: &str) -> Option<(f64, f64)> {
    let mut parts = line.split("-->");
    let start = parse_timestamp(parts.next()?.trim())?;
    let end_raw = parts.next()?.trim();
    // VTT carries cue settings after the end timestamp ("00:02 align:start").
    let end_token = end_raw.split_whitespace().next().unwrap_or(end_raw);
    let end = parse_timestamp(end_token)?;
    if end <= start {
        return None;
    }
    Some((start, end))
}

/// `HH:MM:SS,mmm`, `HH:MM:SS.mmm`, `MM:SS.mmm`, `MM:SS,mmm` or `SS.mmm`.
fn parse_timestamp(token: &str) -> Option<f64> {
    let token = token.trim();
    let (time, millis) = match token.split_once(',') {
        Some((t, ms)) => (t, ms),
        None => match token.split_once('.') {
            Some((t, ms)) => (t, ms),
            None => (token, ""),
        },
    };
    let millis_ms: f64 = if millis.is_empty() {
        0.0
    } else {
        millis.parse().ok()?
    };

    let segments: Vec<&str> = time.split(':').collect();
    let seconds_from_parts = match segments.len() {
        3 => {
            let h: f64 = segments[0].trim().parse().ok()?;
            let m: f64 = segments[1].trim().parse().ok()?;
            let s: f64 = segments[2].trim().parse().ok()?;
            h * 3600.0 + m * 60.0 + s
        }
        2 => {
            let m: f64 = segments[0].trim().parse().ok()?;
            let s: f64 = segments[1].trim().parse().ok()?;
            m * 60.0 + s
        }
        1 => segments[0].trim().parse().ok()?,
        _ => return None,
    };

    Some(seconds_from_parts + millis_ms / 1000.0)
}

#[cfg(test)]
mod tests {
    use super::*;

    const SRT: &str = "\u{feff}1\r\n00:00:01,200 --> 00:00:06,800\r\nFirst line.\r\n\r\n2\r\n00:00:07,400 --> 00:00:13,500\r\nSecond line.\r\n";

    const VTT: &str = "WEBVTT\n\n00:01.000 --> 00:03.500 position:50%\nHello there.\n\n00:01:02.000 --> 00:01:05.000\nLater.\n";

    #[test]
    fn parses_srt_with_bom_and_crlf() {
        let track = SubtitleTrack::parse(SRT);
        assert_eq!(track.len(), 2);
        let first = &track.cues()[0];
        assert!((first.start - 1.2).abs() < 1e-9);
        assert!((first.end - 6.8).abs() < 1e-9);
        assert_eq!(first.text, "First line.");
    }

    #[test]
    fn parses_vtt_minutes_and_hours() {
        let track = SubtitleTrack::parse(VTT);
        assert_eq!(track.len(), 2);
        assert!((track.cues()[0].start - 1.0).abs() < 1e-9);
        assert!((track.cues()[1].start - 62.0).abs() < 1e-9);
        assert!(track.cues()[1].text.contains("Later."));
    }

    #[test]
    fn cue_at_finds_active_and_returns_none_between() {
        let track = SubtitleTrack::parse(SRT);
        assert!(track.cue_at(2.0).is_some());
        assert!(track.cue_at(7.0).is_none()); // gap between cues
        assert!(track.cue_at(0.5).is_none());
        assert_eq!(track.cue_at(10.0).unwrap().text, "Second line.");
    }

    #[test]
    fn search_is_case_insensitive_and_empty_returns_all() {
        let track = SubtitleTrack::parse(SRT);
        assert_eq!(track.search("SECOND"), vec![1]);
        assert_eq!(track.search("  "), vec![0, 1]);
        assert!(track.search("missing").is_empty());
    }

    #[test]
    fn invalid_and_empty_blocks_are_dropped() {
        let track = SubtitleTrack::parse("00:00:05,000 --> 00:00:04,000\nBackwards.\n\n\n\n");
        assert!(track.is_empty());
    }
}
