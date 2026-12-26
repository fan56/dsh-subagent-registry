/**
 * Pure, IO-free primitives shared across runtime, RPC, ACP, PTC, and client
 * modules. Must never import `node:*` or host packages so it stays usable from
 * strip-types tests and the browser client bundle.
 */
/** Valid frontmatter `thinking` values, in canonical order. */
export const THINKING_LEVELS = ['off', 'low', 'medium', 'high', 'xhigh', 'max'];
/** Check a candidate `thinking` value against the THINKING_LEVELS whitelist. */
export function isThinkingLevel(value) {
    return typeof value === 'string' && THINKING_LEVELS.includes(value);
}
/** Valid non-default thinking tiers for the built-in `agy` member. */
export const AGY_THINKING_TIERS = ['low', 'medium', 'high', 'xhigh'];
/** Thinking choices offered by the agy switch UI/RPC (`default` resets to unset). */
export const AGY_THINKING_LEVELS_WITH_DEFAULT = ['default', ...AGY_THINKING_TIERS];
/** Narrow a plain non-array object value. */
export function isRecord(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
}
/** Extract a human-readable message from an unknown thrown value. */
export function errorMessage(error) {
    return error instanceof Error ? error.message : String(error);
}
/** Build an Error carrying a stable `code` and optional `field`. */
export function codedError(code, message, field) {
    return Object.assign(new Error(message), { code, ...(field === undefined ? {} : { field }) });
}
/** Create a FIFO async serializer; rejections never poison later operations. */
export function createSerialQueue() {
    let tail = Promise.resolve();
    return (op) => {
        const running = tail.then(op, op);
        tail = running.then(() => undefined, () => undefined);
        return running;
    };
}
/** Create a per-key FIFO async serializer; idle keys are pruned automatically. */
export function createKeyedQueue() {
    const queues = new Map();
    return async (key, op) => {
        const previous = queues.get(key) ?? Promise.resolve();
        const running = previous.then(op, op);
        const tail = running.then(() => undefined, () => undefined);
        queues.set(key, tail);
        try {
            return await running;
        }
        finally {
            if (queues.get(key) === tail)
                queues.delete(key);
        }
    };
}
//# sourceMappingURL=shared.js.map