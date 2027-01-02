//! Device performance profile — the shared policy that decides glass blur,
//! ambient sampling and framing caps per hardware tier.

#[derive(Debug, Clone, PartialEq)]
pub struct DeviceProfile {
    pub prefers_reduced_motion: bool,
    pub is_low_spec: bool,
    pub should_use_blur: bool,
    pub should_sample_ambient: bool,
    pub max_framing_scale: f64,
}

/// Decide the profile from hardware signals. Mirrors the TypeScript
/// `getDeviceResilienceProfile` so web and native behave identically.
pub fn device_profile(
    cores: usize,
    memory_gb: f64,
    prefers_reduced_motion: bool,
    user_low_spec_override: bool,
) -> DeviceProfile {
    let is_low_spec = prefers_reduced_motion
        || user_low_spec_override
        || cores <= 2
        || (memory_gb > 0.0 && memory_gb <= 4.0);

    DeviceProfile {
        prefers_reduced_motion,
        is_low_spec,
        should_use_blur: !is_low_spec,
        should_sample_ambient: !is_low_spec && cores >= 4,
        max_framing_scale: if is_low_spec { 1.0 } else { 1.12 },
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn strong_hardware_gets_full_effects() {
        let p = device_profile(8, 8.0, false, false);
        assert!(p.should_use_blur);
        assert!(p.should_sample_ambient);
        assert_eq!(p.max_framing_scale, 1.12);
    }

    #[test]
    fn tiny_hardware_is_low_spec() {
        assert!(device_profile(2, 8.0, false, false).is_low_spec);
        assert!(device_profile(8, 2.0, false, false).is_low_spec);
    }

    #[test]
    fn reduced_motion_disables_sampling_but_keeps_blur_decision() {
        let p = device_profile(8, 8.0, true, false);
        assert!(p.is_low_spec);
        assert!(!p.should_sample_ambient);
        assert!(!p.should_use_blur);
    }

    #[test]
    fn user_override_forces_low_spec() {
        assert!(device_profile(8, 16.0, false, true).is_low_spec);
    }
}
