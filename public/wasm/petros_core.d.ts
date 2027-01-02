/* tslint:disable */
/* eslint-disable */

/**
 * Stateful playback policy (loop, resume, save guard).
 */
export class JsPlayback {
    free(): void;
    [Symbol.dispose](): void;
    constructor(duration: number);
    /**
     * Decision as JSON: `{"kind":"none"|"seek"|"save","value":number}`.
     */
    on_time_update(next: number, prev: number): string;
    resume_target(saved: number): number;
    set_duration(duration: number): void;
    set_loop(a?: number | null, b?: number | null): void;
    set_rate(rate: number): number;
    set_resume_baseline(seconds: number): void;
}

/**
 * Stateful playlist policy.
 */
export class JsPlaylist {
    free(): void;
    [Symbol.dispose](): void;
    current_key(): string | undefined;
    disable_shuffle(): void;
    enable_shuffle(seed: bigint): void;
    constructor();
    /**
     * `next_key` or `null` when the queue says stop.
     */
    next_key(): string | undefined;
    previous_key(): string | undefined;
    push(key: string, kind: string, label: string): void;
    remove(key: string): boolean;
    select(key: string): boolean;
    set_repeat(mode: string): void;
}

/**
 * Subtitle track parsed and indexed in Rust.
 */
export class JsSubtitleTrack {
    free(): void;
    [Symbol.dispose](): void;
    count(): number;
    /**
     * Active cue at `seconds` as JSON (`{start,end,text}`) or `null`.
     */
    cue_at(seconds: number): string;
    constructor(raw: string);
    /**
     * Search results as a JSON array of cue indices.
     */
    search(query: string): string;
}

/**
 * Device performance profile as JSON for the web layer.
 */
export function device_profile(cores: number, memory_gb: number, reduced: boolean, override_low: boolean): string;

/**
 * Parse raw subtitles and return the cue list as JSON (diagnostics/listing).
 */
export function parse_subtitles_json(raw: string): string;

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly __wbg_jsplayback_free: (a: number, b: number) => void;
    readonly __wbg_jsplaylist_free: (a: number, b: number) => void;
    readonly __wbg_jssubtitletrack_free: (a: number, b: number) => void;
    readonly device_profile: (a: number, b: number, c: number, d: number) => [number, number];
    readonly jsplayback_new: (a: number) => number;
    readonly jsplayback_on_time_update: (a: number, b: number, c: number) => [number, number];
    readonly jsplayback_resume_target: (a: number, b: number) => number;
    readonly jsplayback_set_duration: (a: number, b: number) => void;
    readonly jsplayback_set_loop: (a: number, b: number, c: number, d: number, e: number) => void;
    readonly jsplayback_set_rate: (a: number, b: number) => number;
    readonly jsplayback_set_resume_baseline: (a: number, b: number) => void;
    readonly jsplaylist_current_key: (a: number) => [number, number];
    readonly jsplaylist_disable_shuffle: (a: number) => void;
    readonly jsplaylist_enable_shuffle: (a: number, b: bigint) => void;
    readonly jsplaylist_new: () => number;
    readonly jsplaylist_next_key: (a: number) => [number, number];
    readonly jsplaylist_previous_key: (a: number) => [number, number];
    readonly jsplaylist_push: (a: number, b: number, c: number, d: number, e: number, f: number, g: number) => void;
    readonly jsplaylist_remove: (a: number, b: number, c: number) => number;
    readonly jsplaylist_select: (a: number, b: number, c: number) => number;
    readonly jsplaylist_set_repeat: (a: number, b: number, c: number) => void;
    readonly jssubtitletrack_count: (a: number) => number;
    readonly jssubtitletrack_cue_at: (a: number, b: number) => [number, number];
    readonly jssubtitletrack_new: (a: number, b: number) => number;
    readonly jssubtitletrack_search: (a: number, b: number, c: number) => [number, number];
    readonly parse_subtitles_json: (a: number, b: number) => [number, number];
    readonly __wbindgen_externrefs: WebAssembly.Table;
    readonly __wbindgen_free: (a: number, b: number, c: number) => void;
    readonly __wbindgen_malloc: (a: number, b: number) => number;
    readonly __wbindgen_realloc: (a: number, b: number, c: number, d: number) => number;
    readonly __wbindgen_start: () => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init (module_or_path?: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
