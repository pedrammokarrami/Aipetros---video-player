// Bridge to the petros-core Rust shared core, compiled to WASM by CI
// (rust-core workflow → public/wasm/) and loaded lazily.
//
// If the bundle is absent or fails to load (offline cache, private mode),
// every call falls back to the TypeScript implementations — the player works
// either way. `coreStatus` is surfaced in Film Information.

export interface RustResilienceProfile {
  prefersReducedMotion: boolean;
  isLowSpec: boolean;
  shouldUseBlur: boolean;
  shouldSampleAmbient: boolean;
  maxFramingScale: number;
}

export type CoreStatus = 'loading' | 'rust' | 'fallback';

interface WasmModule {
  default: (wasmUrl: string) => Promise<void>;
  device_profile: (
    cores: number,
    memoryGb: number,
    reduced: boolean,
    overrideLow: boolean,
  ) => string;
}

const CORE_URL = '/wasm/petros_core.js';
const WASM_URL = '/wasm/petros_core_bg.wasm';

let corePromise: Promise<WasmModule | null> | null = null;

/** Load the Rust core once; resolves to null when it is not available. */
export function loadCore(): Promise<WasmModule | null> {
  corePromise ??= (async () => {
    try {
      const mod = (await import(/* @vite-ignore */ CORE_URL)) as unknown as WasmModule;
      await mod.default(WASM_URL);
      return mod;
    } catch {
      return null;
    }
  })();
  return corePromise;
}

/**
 * Device resilience profile from the Rust core; returns null when the core
 * is not loaded so the caller falls back to the TypeScript policy.
 */
export async function deviceProfileFromCore(
  cores: number,
  memoryGb: number,
  prefersReducedMotion: boolean,
  lowSpecOverride: boolean,
): Promise<RustResilienceProfile | null> {
  const core = await loadCore();
  if (!core) {
    return null;
  }
  try {
    const parsed = JSON.parse(
      core.device_profile(cores, memoryGb, prefersReducedMotion, lowSpecOverride),
    ) as Partial<RustResilienceProfile>;
    if (
      typeof parsed.isLowSpec !== 'boolean' ||
      typeof parsed.shouldUseBlur !== 'boolean' ||
      typeof parsed.shouldSampleAmbient !== 'boolean' ||
      typeof parsed.maxFramingScale !== 'number'
    ) {
      return null;
    }
    return {
      prefersReducedMotion: parsed.prefersReducedMotion === true,
      isLowSpec: parsed.isLowSpec,
      shouldUseBlur: parsed.shouldUseBlur,
      shouldSampleAmbient: parsed.shouldSampleAmbient,
      maxFramingScale: parsed.maxFramingScale,
    };
  } catch {
    return null;
  }
}
