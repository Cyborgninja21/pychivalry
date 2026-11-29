/**
 * A game log analysed (docs/PLAN.md items 11.3 and 11.4; docs/game-log.md): each entry matched to
 * the catalogue's messages (`matcher.ts`), each message tied to the files of the mod and the base
 * game (`tie.ts`), and every entry no message matches listed as it is, never guessed at. The one
 * report every surface shows: the command line's `log`, the agent server's `analyze_log`, the
 * editor's log diagnostics.
 *
 * **Entries.** The game writes each entry on a line that starts with its line prefix, and a
 * message of several lines on the lines after it, which have none (docs/game-log.md, "One entry,
 * one line or several", from the captures of item 11.1). So a line that starts with the prefix
 * opens an entry, and the lines after it that do not belong to it; empty lines at its end are
 * counted as empty. An entry is matched whole first: its lines, joined, against every template.
 * Failing a template that accounts for the whole entry, its first line is matched alone, and the
 * lines after it are kept with the message as they are (`more`), a place written in them in the
 * game's place format tying the message too. A line before the first that starts with the prefix,
 * or every line of a log with none, is read on its own, as before any real log was read.
 *
 * Messages are grouped by catalogue entry (or, where several entries match equally well, by all
 * of them together), each with the pychivalry codes whose evidence is that entry. The messages
 * about the mod come first. An entry no message matches is listed as it is, and tied by the
 * places its own lines write in the place format (the game's `file: <path> line: <n>`): its
 * message stays unmatched, never guessed at; its place is the game's own (docs/decisions.md,
 * decision 215).
 */

import { CHECK_KINDS } from '../check/finding.js';
import type { WorkspaceIndex } from '../index/workspace.js';
import type { Spec } from '../spec/reader.js';
import { FINDING_KINDS } from '../syntax/findings.js';
import {
    GAME_SHAPE,
    logMatcher,
    type LineMatch,
    type LogMatcher,
    type LogShape,
    type TemplateMatch,
} from './matcher.js';
import { logLines, type LogLine } from './read.js';
import type { LogTemplate } from './templates.js';
import { placeTies, tiesOf, type LogTie } from './tie.js';

/** The most places listed for one line's message; the rest are counted. */
export const TIES_PER_LINE = 10;

/** The longest line matched; a longer one is listed as unmatched, with why. */
export const LONGEST_LINE = 8_000;

/**
 * The longest entry matched, in characters, its lines joined; a longer one is listed as
 * unmatched, with why. The longest of the eight captures is about 21,000 (an entry of 266 lines).
 */
export const LONGEST_ENTRY = 65_536;

/** A message found inside another one's value. */
export interface LogInner {
    /** The outer message's value it fills, counted from 0. */
    readonly value: number;
    /** Its catalogue entries: one, or every one that matches it equally well. */
    readonly ids: readonly string[];
    readonly values: readonly string[];
}

/** One entry (or line, or span of lines) of the log that is a message. */
export interface LogOccurrence {
    /** The line it starts on, counted from 1, and its last line (empty lines at its end left out). */
    readonly line: number;
    readonly end_line: number;
    /**
     * What is on its first line before the message: the line prefix taken off (the game's, or
     * the one given), with any text between it and the message; on a line with no prefix,
     * whatever text precedes the message.
     */
    readonly before: string;
    readonly values: readonly string[];
    /** `unsure` when the line can be split into the template's values in more than one way. */
    readonly split: 'one' | 'unsure';
    /**
     * True when the message starts with a text value and no line prefix was given: the first value
     * then holds whatever the game wrote before the message on its line, which is not known.
     */
    readonly starts_with_value: boolean;
    readonly inner: LogInner | null;
    /**
     * The entry's lines after its first that the message does not account for (it was matched on
     * its first line alone), as written; empty when the message accounts for every line.
     */
    readonly more: readonly string[];
    readonly ties: readonly LogTie[];
    readonly ties_not_listed: number;
}

/** Every line of one catalogue message (or one set of equally good ones). */
export interface LogMessage {
    /** The entry's id, or the ids of equally good entries joined by `|`. */
    readonly key: string;
    readonly ids: readonly string[];
    /** The first entry's text, as the catalogue gives it. */
    readonly text: string;
    readonly subject: string;
    readonly script_facing: string;
    readonly category: string;
    /** The pychivalry codes whose evidence is one of its entries: the checks that find it. */
    readonly checks: readonly string[];
    readonly count: number;
    readonly occurrences: readonly LogOccurrence[];
}

/** An entry (or a line) no message of the catalogue matches. */
export interface UnmatchedLine {
    /** Its first line, counted from 1, and its last (the same for a line alone). */
    readonly line: number;
    readonly end_line: number;
    /** Its text as written, its lines joined by `\n`, the line prefix kept. */
    readonly text: string;
    /** Why it was not matched: no template matches it, or it is too long to try. */
    readonly why: 'no-message' | 'too-long';
    /**
     * The places its own lines write in the place format (the game's `file: <path> line: <n>`
     * unless another is given), each a file and line of the mod or the base game (`from:
     * "entry"`): the place is the game's own though its message is no catalogue message, which
     * stays unmatched. Empty when it writes none the index holds, or with no index.
     */
    readonly ties: readonly LogTie[];
    readonly ties_not_listed: number;
}

/** A log analysed. */
export interface LogReport {
    readonly spec: { readonly version: string; readonly sha256: string };
    /**
     * The line prefix and place format the analysis read the log with, as regular expressions:
     * the game's own (`GAME_SHAPE`) unless others were given; null for none.
     */
    readonly shape: { readonly prefix: string | null; readonly location: string | null };
    readonly lines: {
        readonly total: number;
        readonly empty: number;
        /** Lines not valid UTF-8, read as Windows-1252. */
        readonly not_utf8: number;
    };
    readonly totals: {
        /** Entries (or lines, or spans) that are a message, every one of which is in `messages`. */
        readonly matched: number;
        /** Of them, those several entries match equally well. */
        readonly ambiguous: number;
        readonly unmatched: number;
        /** Matched lines tied to a file of the mod (they may tie to the base game as well). */
        readonly tied_to_mod: number;
        /** Matched lines tied to the base game only. */
        readonly tied_to_game: number;
        readonly not_tied: number;
        /** Unmatched entries tied by the place they write to a file of the mod. */
        readonly unmatched_tied_to_mod: number;
        /** Unmatched entries tied by the place they write to the base game only. */
        readonly unmatched_tied_to_game: number;
    };
    readonly messages: readonly LogMessage[];
    readonly unmatched: readonly UnmatchedLine[];
}

/** What a log is analysed with. */
export interface AnalyzeOptions {
    readonly spec: Spec;
    /** The workspace index ties are read from; null to match without tying. */
    readonly index: WorkspaceIndex | null;
    readonly log: Uint8Array | string;
    readonly shape?: LogShape | undefined;
}

const codesByEntry = new Map<string, string[]>();

/** The pychivalry codes whose evidence is a catalogue entry (docs/checks.md). */
export function codesOfEntry(id: string): readonly string[] {
    if (codesByEntry.size === 0) {
        const add = (entry: string, code: string): void => {
            const list = codesByEntry.get(entry) ?? [];
            if (!list.includes(code)) {
                list.push(code);
            }
            codesByEntry.set(entry, list);
        };
        for (const [code, kind] of Object.entries(FINDING_KINDS)) {
            if (kind.catalogue !== null) {
                add(kind.catalogue, code);
            }
        }
        for (const [code, kind] of Object.entries(CHECK_KINDS)) {
            if (kind.catalogue !== null) {
                add(kind.catalogue, code);
            }
            for (const also of kind.alsoCatalogue ?? []) {
                add(also, code);
            }
        }
        for (const list of codesByEntry.values()) {
            list.sort();
        }
    }
    return codesByEntry.get(id) ?? [];
}

function sourceOf(re: RegExp | null): string | null {
    return re === null ? null : re.source;
}

interface Found {
    readonly first: LogLine;
    readonly last: LogLine;
    readonly match: Extract<LineMatch, { kind: 'matched' }>;
    readonly prefix: string | null;
    /** The entry's further lines the message does not account for. */
    readonly more: readonly string[];
}

function occurrenceOf(
    found: Found,
    spec: Spec,
    index: WorkspaceIndex | null,
    shape: LogShape,
): LogOccurrence {
    const best: TemplateMatch = found.match.best;
    const inner = found.match.inner;
    const innerBest = inner?.match.kind === 'matched' ? inner.match : null;
    const context = { spec, index, shape, limit: TIES_PER_LINE };
    const ties = tiesOf(
        best,
        inner !== null && innerBest !== null ? { value: inner.value, match: innerBest.best } : null,
        context,
    );
    const more = found.more.length === 0 ? null : placeTies(found.more, context);
    const all = [...ties.ties, ...(more?.ties ?? [])];
    return {
        line: found.first.number,
        end_line: found.last.number,
        before: (found.prefix ?? '') + best.before,
        values: best.values,
        split: best.split,
        starts_with_value: best.startsWithValue,
        inner:
            inner !== null && innerBest !== null
                ? {
                      value: inner.value,
                      ids: innerBest.candidates.map((c) => c.template.id),
                      values: innerBest.best.values,
                  }
                : null,
        more: found.more,
        ties: all.slice(0, TIES_PER_LINE),
        ties_not_listed:
            ties.notListed + (more?.notListed ?? 0) + Math.max(0, all.length - TIES_PER_LINE),
    };
}

function compare(a: string, b: string): number {
    return a < b ? -1 : a > b ? 1 : 0;
}

/** True when a line starts with the prefix: it opens an entry. */
function opens(shape: LogShape, line: LogLine): string | null {
    if (shape.prefix === null) {
        return null;
    }
    const p = shape.prefix.exec(line.text);
    return p?.index === 0 && p[0] !== '' ? p[0] : null;
}

type Matched = Extract<LineMatch, { kind: 'matched' }>;

function fixedOf(m: Matched): number {
    return m.best.template.fixed;
}

/**
 * The message of one entry, its prefix taken off: the template that accounts for the whole
 * entry, unless one that accounts for its first line alone has more fixed text; then a message
 * that starts later on its first line (`before` keeps what precedes it).
 */
function entryMatch(
    matcher: LogMatcher,
    head: string,
    further: readonly string[],
): { match: Matched; whole: boolean; before: string } | null {
    const first = matcher.match(head, true);
    if (further.length > 0) {
        const whole = matcher.matchEntry([head, ...further].join('\n'));
        if (
            whole.kind === 'matched' &&
            (first.kind !== 'matched' || fixedOf(whole) >= fixedOf(first))
        ) {
            return { match: whole, whole: true, before: '' };
        }
    }
    if (first.kind === 'matched') {
        return { match: first, whole: further.length === 0, before: '' };
    }
    const later = matcher.match(head, false);
    if (later.kind === 'matched') {
        return { match: later, whole: further.length === 0, before: later.best.before };
    }
    return null;
}

/** A log analysed: every entry a message, tied where it can be, or listed as unmatched. */
export function analyzeLog(options: AnalyzeOptions): LogReport {
    const shape = options.shape ?? GAME_SHAPE;
    const matcher = logMatcher(options.spec);
    const lines = logLines(options.log);
    const groups = new Map<string, { templates: LogTemplate[]; occurrences: LogOccurrence[] }>();
    const unmatched: UnmatchedLine[] = [];
    const placed = { mod: 0, game: 0 };
    const context = { spec: options.spec, index: options.index, shape, limit: TIES_PER_LINE };
    /** An entry no message matches, tied by the places its own lines write. */
    const unmatchedEntry = (
        first: LogLine,
        last: LogLine,
        texts: readonly string[],
        why: UnmatchedLine['why'],
    ): void => {
        // A line too long to match is not read for a place either.
        const ties =
            why === 'too-long' ? { ties: [], notListed: 0 } : placeTies(texts, context, 'entry');
        if (ties.ties.some((t) => t.layer === 'mod')) {
            placed.mod++;
        } else if (ties.ties.length > 0) {
            placed.game++;
        }
        unmatched.push({
            line: first.number,
            end_line: last.number,
            text: texts.join('\n'),
            why,
            ties: ties.ties,
            ties_not_listed: ties.notListed,
        });
    };
    let empty = 0;
    let ambiguous = 0;
    let matched = 0;
    let toMod = 0;
    let toGame = 0;
    let notTied = 0;
    const record = (found: Found): void => {
        matched++;
        const templates = found.match.candidates.map((c) => c.template);
        if (templates.length > 1) {
            ambiguous++;
        }
        const occurrence = occurrenceOf(found, options.spec, options.index, shape);
        if (occurrence.ties.some((t) => t.layer === 'mod')) {
            toMod++;
        } else if (occurrence.ties.length > 0) {
            toGame++;
        } else {
            notTied++;
        }
        const key = templates.map((t) => t.id).join('|');
        const group = groups.get(key) ?? { templates, occurrences: [] };
        group.occurrences.push(occurrence);
        groups.set(key, group);
    };
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (line === undefined) {
            continue;
        }
        if (line.text.trim() === '') {
            empty++;
            continue;
        }
        const prefix = opens(shape, line);
        if (prefix !== null) {
            // An entry: this line and the lines after it that do not start with the prefix.
            let j = i + 1;
            while (j < lines.length && opens(shape, lines[j] as LogLine) === null) {
                j++;
            }
            let k = j;
            while (k > i + 1 && (lines[k - 1] as LogLine).text.trim() === '') {
                k--;
            }
            empty += j - k;
            const rest = lines.slice(i + 1, k);
            const last = lines[k - 1] as LogLine;
            i = j - 1;
            const texts = [line.text, ...rest.map((l) => l.text)];
            const length = texts.reduce((n, t) => n + t.length + 1, 0);
            if (texts.some((t) => t.length > LONGEST_LINE) || length > LONGEST_ENTRY) {
                unmatchedEntry(line, last, texts, 'too-long');
                continue;
            }
            const further = rest.map((l) => l.text);
            const m = entryMatch(matcher, line.text.slice(prefix.length), further);
            if (m === null) {
                unmatchedEntry(line, last, texts, 'no-message');
                continue;
            }
            const best = { ...m.match.best, before: m.before };
            record({
                first: line,
                last,
                match: { ...m.match, best },
                prefix,
                more: m.whole ? [] : further,
            });
            continue;
        }
        if (line.text.length > LONGEST_LINE) {
            unmatchedEntry(line, line, [line.text], 'too-long');
            continue;
        }
        let found: Found | null = null;
        // A message of several lines, when one of the catalogue's spans starts here.
        for (const span of matcher.spansStartingIn(line.text)) {
            const window = lines.slice(i, i + span);
            if (window.length < span || window.slice(1).some((l) => opens(shape, l) !== null)) {
                continue;
            }
            const m = matcher.matchSpan(
                window.map((l) => l.text),
                false,
            );
            const last = window[window.length - 1];
            if (m.kind === 'matched' && last !== undefined) {
                found = { first: line, last, match: m, prefix: null, more: [] };
                i += span - 1;
                break;
            }
        }
        if (found === null) {
            const match = matcher.match(line.text, false);
            if (match.kind === 'matched') {
                found = { first: line, last: line, match, prefix: null, more: [] };
            }
        }
        if (found === null) {
            unmatchedEntry(line, line, [line.text], 'no-message');
            continue;
        }
        record(found);
    }
    const messages: LogMessage[] = [...groups.entries()].map(([key, g]) => {
        const first = g.templates[0];
        const checks = [...new Set(g.templates.flatMap((t) => codesOfEntry(t.id)))].sort();
        return {
            key,
            ids: g.templates.map((t) => t.id),
            text: first?.text ?? '',
            subject: first?.subject ?? '',
            script_facing: first?.scriptFacing ?? 'unknown',
            category: first?.category ?? '',
            checks,
            count: g.occurrences.length,
            occurrences: g.occurrences,
        };
    });
    const modCount = (m: LogMessage): number =>
        m.occurrences.filter((o) => o.ties.some((t) => t.layer === 'mod')).length;
    messages.sort(
        (a, b) => modCount(b) - modCount(a) || b.count - a.count || compare(a.key, b.key),
    );
    return {
        spec: { version: options.spec.version, sha256: options.spec.sha256 },
        shape: { prefix: sourceOf(shape.prefix), location: sourceOf(shape.location) },
        lines: {
            total: lines.length,
            empty,
            not_utf8: lines.filter((l) => l.notUtf8).length,
        },
        totals: {
            matched,
            ambiguous,
            unmatched: unmatched.length,
            tied_to_mod: toMod,
            tied_to_game: toGame,
            not_tied: notTied,
            unmatched_tied_to_mod: placed.mod,
            unmatched_tied_to_game: placed.game,
        },
        messages,
        unmatched,
    };
}

/** Why a shape cannot be used. */
export class LogShapeError extends Error {
    constructor(message: string) {
        super(message);
        this.name = 'LogShapeError';
    }
}

/** The longest prefix or place format accepted, in characters. */
export const LONGEST_SHAPE = 200;

/**
 * A shape from what the user wrote: the line prefix and the place format, each a regular
 * expression, or nothing for the game's own (`GAME_SHAPE`, read from the captures of item 11.1).
 * A place format must name the group `file`; `line` and `column` may be named too. Throws
 * `LogShapeError` on one that cannot be used.
 */
export function logShape(given: {
    readonly prefix?: string | null;
    readonly location?: string | null;
}): LogShape {
    const compile = (what: string, source: string | null | undefined): RegExp | null => {
        if (source === undefined || source === null || source === '') {
            return null;
        }
        if (source.length > LONGEST_SHAPE) {
            throw new LogShapeError(`${what}: longer than ${String(LONGEST_SHAPE)} characters`);
        }
        try {
            return new RegExp(source);
        } catch (err) {
            throw new LogShapeError(`${what}: not a regular expression: ${(err as Error).message}`);
        }
    };
    const prefix = compile('the line prefix', given.prefix) ?? GAME_SHAPE.prefix;
    const location = compile('the place format', given.location) ?? GAME_SHAPE.location;
    if (location !== null && !location.source.includes('(?<file>')) {
        throw new LogShapeError(
            'the place format: it must name the group file, as (?<file>...), and may name line and column',
        );
    }
    return { prefix, location };
}
