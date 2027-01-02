# petros-core — AIPETROS shared playback core

The Rust half of the target architecture (`native UI + native playback engines + Rust shared core`).
The core owns **decisions**, never rendering:

- `playlist` — queue ordering, repeat modes, deterministic shuffle, stepping policy
- `playback` — rate clamping, resume clamping, the save guard, A–B loop decisions
- `subtitles` — SRT/WebVTT parsing, cue indexing (`cue_at`), case-insensitive search
- `profile` — device performance tier (blur, ambient sampling, framing caps)

## Layout

```text
Native UI (Swift / Kotlin / WinUI)
  └── native playback engines (AVFoundation / Media3 / Media Foundation)
        └── petros-core (this crate)
```

The web build consumes the same logic through the optional `wasm` feature
(`wasm-pack build --features wasm`), loaded by `src/utils/coreEngine.ts` with a
TypeScript fallback — the web player works with or without the WASM bundle.

## Development

```sh
cargo test                          # pure Rust, no wasm dependencies
wasm-pack build --target web --features wasm --out-dir pkg   # web bridge
```

CI runs the tests and produces the WASM bundle into `public/wasm/` on every
change to this directory.
