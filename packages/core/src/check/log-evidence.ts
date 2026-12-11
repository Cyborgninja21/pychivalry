/**
 * Facts three checks need that the spec package does not give, each proven by the game itself:
 * the evidence data beside this file (`log-evidence.json`). The spec package is silent on them
 * (docs/checks.md): which kinds of event the game reports without a theme, which effects it
 * refuses a negative amount for, and which it takes only as a block. Each fact is listed only
 * where a line of a captured game log (`fixtures/logs/captured/`) proves it, with the base game's
 * own files where it says what the base game does; the rest is asked of the spec work, never
 * guessed at. `log-evidence.test.ts` holds every entry to its log line and to the mod as the
 * capture loaded it (`fixtures/logs/loaded/`), and, where `CK3_GAME_PATH` is set, its base-game
 * counts to the base game.
 *
 * Read by `fields/missing-event-theme`, `fields/negative-amount` and
 * `fields/value-where-block-expected`, and by their fixes. Data, not code: the core writes no
 * keyword of its own (docs/MVP.md, definition of done 5), and a test holds that no name of this
 * file is written in a source file of the core.
 */

import data from './log-evidence.json' with { type: 'json' };

/** A line of a captured game log: `fixtures/logs/captured/<capture>/<log>:<line>`. */
export interface LogLine {
    readonly capture: string;
    readonly log: string;
    readonly line: number;
    /** The line as the game wrote it, without its line break. */
    readonly text: string;
    /** The mod's file and line the capture loaded and the line is about (`fixtures/logs/loaded/<capture>/mod/`). */
    readonly loaded: string;
    readonly loaded_line: number;
    /** For an effect's entry: the line after it that gives the place. */
    readonly place_line?: number;
    /** For an event's entry: the event the line names. */
    readonly event?: string;
}

/** The evidence data, as the checks read it. */
export interface LogEvidence {
    /** The kind an event with no type is, and the kinds the game reports shown without a theme. */
    readonly theme: {
        readonly defaultKind: string;
        readonly needsTheme: readonly string[];
        /** Kinds the base game shows without a theme and the game does not report. */
        readonly needsNoTheme: readonly string[];
        /** Kinds no evidence decides: not judged. */
        readonly notJudged: readonly string[];
    };
    /** The effects refusing a negative amount, each with what the base game writes instead. */
    readonly negativeAmount: ReadonlyMap<string, { readonly instead: string | null }>;
    /**
     * The effects the game takes only as a block, each with the key the amount is written as and,
     * where a captured line proves the game asks for one, the key of its description.
     */
    readonly blockOnly: ReadonlyMap<
        string,
        { readonly valueKey: string; readonly descKey?: string }
    >;
}

function fail(what: string): never {
    throw new Error(`log-evidence.json: ${what}`);
}

function object(value: unknown, what: string): Record<string, unknown> {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
        fail(`${what} is not an object`);
    }
    return value as Record<string, unknown>;
}

function list(value: unknown, what: string): unknown[] {
    if (!Array.isArray(value)) {
        fail(`${what} is not a list`);
    }
    return value as unknown[];
}

function text(value: unknown, what: string): string {
    if (typeof value !== 'string' || value === '') {
        fail(`${what} is not a word`);
    }
    return value;
}

/** Every entry proven: at least one evidence item. */
function proven(entry: Record<string, unknown>, what: string): void {
    if (list(entry['evidence'], `${what}.evidence`).length === 0) {
        fail(`${what} has no evidence`);
    }
}

/** The evidence data read from its file, checked for its shape. */
export function readLogEvidence(value: unknown): LogEvidence {
    const root = object(value, 'the file');
    if (root['format'] !== 1) {
        fail('format is not 1');
    }
    const theme = object(root['missing_event_theme'], 'missing_event_theme');
    const defaults = object(theme['default_kind'], 'missing_event_theme.default_kind');
    proven(defaults, 'missing_event_theme.default_kind');
    const kinds = (key: string, needsEvidence: boolean): string[] =>
        list(theme[key], `missing_event_theme.${key}`).map((e, i) => {
            const entry = object(e, `missing_event_theme.${key}[${String(i)}]`);
            if (needsEvidence) {
                proven(entry, `missing_event_theme.${key}[${String(i)}]`);
            } else {
                text(entry['why'], `missing_event_theme.${key}[${String(i)}].why`);
            }
            return text(entry['kind'], `missing_event_theme.${key}[${String(i)}].kind`);
        });
    const effects = (part: string): Record<string, unknown>[] =>
        list(object(root[part], part)['effects'], `${part}.effects`).map((e, i) => {
            const entry = object(e, `${part}.effects[${String(i)}]`);
            proven(entry, `${part}.effects[${String(i)}]`);
            return entry;
        });
    const negativeAmount = new Map<string, { instead: string | null }>();
    for (const entry of effects('negative_amount')) {
        const instead =
            entry['instead'] === undefined
                ? null
                : text(object(entry['instead'], 'instead')['effect'], 'instead.effect');
        negativeAmount.set(text(entry['effect'], 'negative_amount.effect'), { instead });
    }
    const blockOnly = new Map<string, { valueKey: string; descKey?: string }>();
    for (const entry of effects('block_only')) {
        const valueKey = text(entry['value_key'], 'block_only.value_key');
        if (entry['asked_field'] === undefined) {
            blockOnly.set(text(entry['effect'], 'block_only.effect'), { valueKey });
            continue;
        }
        const asked = object(entry['asked_field'], 'block_only.asked_field');
        proven(asked, 'block_only.asked_field');
        blockOnly.set(text(entry['effect'], 'block_only.effect'), {
            valueKey,
            descKey: text(asked['key'], 'block_only.asked_field.key'),
        });
    }
    return {
        theme: {
            defaultKind: text(defaults['kind'], 'missing_event_theme.default_kind.kind'),
            needsTheme: kinds('needs_theme', true),
            needsNoTheme: kinds('needs_no_theme', true),
            notJudged: kinds('not_judged', false),
        },
        negativeAmount,
        blockOnly,
    };
}

/** The committed evidence data. */
export const LOG_EVIDENCE: LogEvidence = readLogEvidence(data);
