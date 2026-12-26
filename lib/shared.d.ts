/**
 * Pure, IO-free primitives shared across runtime, RPC, ACP, PTC, and client
 * modules. Must never import `node:*` or host packages so it stays usable from
 * strip-types tests and the browser client bundle.
 */
/** Valid frontmatter `thinking` values, in canonical order. */
export declare const THINKING_LEVELS: readonly ["off", "low", "medium", "high", "xhigh", "max"];
/** A reasoning effort id accepted in the `thinking` frontmatter key. */
export type ThinkingLevel = (typeof THINKING_LEVELS)[number];
/** Check a candidate `thinking` value against the THINKING_LEVELS whitelist. */
export declare function isThinkingLevel(value: unknown): value is ThinkingLevel;
/** Valid non-default thinking tiers for the built-in `agy` member. */
export declare const AGY_THINKING_TIERS: readonly ["low", "medium", "high", "xhigh"];
/** Thinking choices offered by the agy switch UI/RPC (`default` resets to unset). */
export declare const AGY_THINKING_LEVELS_WITH_DEFAULT: readonly ["default", "low", "medium", "high", "xhigh"];
/** Narrow a plain non-array object value. */
export declare function isRecord(value: unknown): value is Record<string, unknown>;
/** Extract a human-readable message from an unknown thrown value. */
export declare function errorMessage(error: unknown): string;
/** Build an Error carrying a stable `code` and optional `field`. */
export declare function codedError(code: string, message: string, field?: string): Error & {
    code: string;
    field?: string;
};
/** Create a FIFO async serializer; rejections never poison later operations. */
export declare function createSerialQueue(): <T>(op: () => Promise<T>) => Promise<T>;
/** Create a per-key FIFO async serializer; idle keys are pruned automatically. */
export declare function createKeyedQueue(): <T>(key: string, op: () => Promise<T>) => Promise<T>;
