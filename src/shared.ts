/**
 * Pure, IO-free primitives shared across runtime, RPC, ACP, PTC, and client
 * modules. Must never import `node:*` or host packages so it stays usable from
 * strip-types tests and the browser client bundle.
 */

/** Valid frontmatter `thinking` values, in canonical order. */
export const THINKING_LEVELS = ['off', 'low', 'medium', 'high', 'xhigh', 'max'] as const

/** A reasoning effort id accepted in the `thinking` frontmatter key. */
export type ThinkingLevel = (typeof THINKING_LEVELS)[number]

/** Check a candidate `thinking` value against the THINKING_LEVELS whitelist. */
export function isThinkingLevel(value: unknown): value is ThinkingLevel {
  return typeof value === 'string' && (THINKING_LEVELS as readonly string[]).includes(value)
}

/** Valid non-default thinking tiers for the built-in `agy` member. */
export const AGY_THINKING_TIERS = ['low', 'medium', 'high', 'xhigh'] as const

/** Thinking choices offered by the agy switch UI/RPC (`default` resets to unset). */
export const AGY_THINKING_LEVELS_WITH_DEFAULT = ['default', ...AGY_THINKING_TIERS] as const

/** Narrow a plain non-array object value. */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

/** Extract a human-readable message from an unknown thrown value. */
export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/** Build an Error carrying a stable `code` and optional `field`. */
export function codedError(
  code: string,
  message: string,
  field?: string,
): Error & { code: string; field?: string } {
  return Object.assign(new Error(message), { code, ...(field === undefined ? {} : { field }) })
}

/** Create a FIFO async serializer; rejections never poison later operations. */
export function createSerialQueue(): <T>(op: () => Promise<T>) => Promise<T> {
  let tail: Promise<void> = Promise.resolve()
  return <T>(op: () => Promise<T>): Promise<T> => {
    const running = tail.then(op, op)
    tail = running.then(() => undefined, () => undefined)
    return running
  }
}

/** Create a per-key FIFO async serializer; idle keys are pruned automatically. */
export function createKeyedQueue(): <T>(key: string, op: () => Promise<T>) => Promise<T> {
  const queues = new Map<string, Promise<void>>()
  return async <T>(key: string, op: () => Promise<T>): Promise<T> => {
    const previous = queues.get(key) ?? Promise.resolve()
    const running = previous.then(op, op)
    const tail = running.then(() => undefined, () => undefined)
    queues.set(key, tail)
    try {
      return await running
    } finally {
      if (queues.get(key) === tail) queues.delete(key)
    }
  }
}
