/**
 * Result-header grammar shared by the ACP run path (producer) and the web
 * panel (consumer). Pure functions only: no node, host or Remote imports, so
 * the client bundle can import this module directly.
 *
 * Grammar (§2.2): `[agy · <model> · <elapsed>s · <thinking|default> · <tokens> tokens · <toolCalls> tool calls]`
 * Segments 4-6 are optional and may be missing independently of each other.
 *
 * @module acp/result-header
 */
import { AGY_THINKING_TIERS } from '../shared.ts';
/** Thinking tiers agy confirms plus `default` for the unset case. */
export type AgyThinkingLevel = (typeof AGY_THINKING_TIERS)[number] | 'default';
export declare const AGY_THINKING_LEVELS: readonly AgyThinkingLevel[];
/** Producer input; the last three fields are optional and independently skippable. */
export interface AgyResultHeaderInput {
    readonly model: string;
    /** Seconds, rendered with one decimal to match the existing run.ts output. */
    readonly elapsedSeconds: number;
    readonly thinking?: AgyThinkingLevel | string;
    readonly tokens?: number;
    readonly toolCalls?: number;
}
/** Consumer view of one header; every absent segment is `null`. */
export interface ParsedAgyResultHeader {
    readonly model: string | null;
    readonly elapsedSeconds: number | null;
    readonly thinking: string | null;
    readonly tokens: number | null;
    readonly toolCalls: number | null;
}
/**
 * Build the header line. A thinking value outside the confirmed tiers and a
 * non-integer/negative token or tool-call count are dropped rather than
 * producing a segment the parser cannot recognise.
 */
export declare function formatAgyResultHeader(input: AgyResultHeaderInput): string;
/**
 * Parse the first line of a text block. Segments are recognised by lexical
 * shape, so any of the last three may be absent without shifting the others.
 * Unknown segments after the model are ignored (§2.2 is append-only: an old
 * panel must keep the fields it knows when a newer producer appends one);
 * duplicated or displaced known segments, a missing model and a missing
 * elapsed value still reject the whole line. Malformed input returns `null`;
 * it never throws.
 *
 * Known limitation: a model name equal to a thinking tier is consumed as the
 * thinking segment, and a model name containing `]` is kept verbatim (the
 * parser splits on ` · ` rather than matching a bracketed group).
 */
export declare function parseAgyResultHeader(text: string): ParsedAgyResultHeader | null;
/**
 * Whether a text block is only a result header: first line parses, everything
 * after it is blank. Used by the foreground settle path to avoid counting a
 * bare header as partial output.
 */
export declare function isPureResultHeader(text: string): boolean;
/** Split a text block into its parsed header (if any) and the remaining text. */
export declare function stripResultHeader(text: string): {
    header: ParsedAgyResultHeader | null;
    rest: string;
};
