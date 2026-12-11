/**
 * The in-game load, the authoring run's third grade (docs/MVP.md, "AI first", 4; docs/PLAN.md
 * item 11.8; docs/game-log-capture.md, "The in-game load"): designed and built, never run
 * without the owner's word (`guard.ts`, checked first). It sits beside the capture, not in
 * `scored-run/`, whose scripts start no program but Claude Code; the tools' `scored in-game-load`
 * runs it over a result the authoring run kept.
 *
 * For a result of the authoring run: its base mod is loaded in the game on the analysis machine
 * and the log captured (`capture.ts`); then the result, the same build, the same options; and the
 * two logs are compared. **The grade holds when the result's log adds no line that names one of
 * its files or one of its events** (decision 230): for each file the session added or changed,
 * and for each event the content's `events/` files define (as the index reads them, with the
 * spec package's folders), the lines of the result's log that name it are counted, less those of
 * the base mod's log that name it (a file at the same path in the base mod or the base game is
 * named in both). A line names a file when it holds the file's path inside the mod, written with
 * `/` or `\`, in any letter case (the analysis machine is Windows, whose paths fold case); it
 * names an event when it holds the event's id as written, not inside a longer name. The game
 * names an event, not its file, when it finds nothing that fires it (`Event <id> is orphaned`,
 * the first in-game load's one added entry). The added lines are kept, and each is read against
 * the catalogue (`analyzeLog`) to say which message it is.
 *
 * **And the result's launch must have loaded** (decision 216): a launch that ended by itself or
 * left a crash report adds no line because it stopped, not because the content is sound, so the
 * grade does not hold on it. Which of the content's events files the game's event manager says it
 * read (`Loaded [<n>] events from '<file>'`, in the result's `debug.log`) is listed beside it.
 *
 * What the grade proves is "no new error at load that names the content's files"; whether the
 * game reports, at load, a defect in content that never runs is MVP.md's open question 2, which
 * the planted-defect capture answers (item 11.5): the measure is named for what that shows. The
 * grade and both captures' summaries are written to `<out>/grade.json`.
 */

import {
    analyzeLog,
    folderTableFromSpec,
    openSpec,
    rulesFromSpec,
    WorkspaceIndex,
    type Spec,
} from '@pychivalry/core';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { capture, type CaptureRecord, type Ended, type Start } from './capture.js';
import { ownersWord, type LaunchCommand } from './guard.js';

/** The command the in-game load is started by: its decision must name it (decision 205). */
const IN_GAME_LOAD: LaunchCommand = 'scored:in-game-load';

/** The files of a result the session added or changed against its base mod, with `/`. */
export function contentFiles(baseDir: string, resultDir: string): string[] {
    const files = (dir: string, rel = ''): string[] =>
        readdirSync(path.join(dir, rel), { withFileTypes: true }).flatMap((e) => {
            const r = rel === '' ? e.name : `${rel}/${e.name}`;
            if (e.isDirectory()) {
                return e.name === '.claude' ? [] : files(dir, r);
            }
            return [r];
        });
    const digest = (file: string): string =>
        createHash('sha256').update(readFileSync(file)).digest('hex');
    return files(resultDir)
        .filter((r) => r !== 'descriptor.mod')
        .filter((r) => {
            const base = path.join(baseDir, ...r.split('/'));
            return (
                !existsSync(base) ||
                !statSync(base).isFile() ||
                digest(base) !== digest(path.join(resultDir, ...r.split('/')))
            );
        })
        .sort();
}

/**
 * The events the content's files in `events/` define, in the order written: the index's
 * definitions of each such file, read with the spec package's folders, the mod alone.
 */
export function contentEvents(spec: Spec, resultDir: string, files: readonly string[]): string[] {
    const index = new WorkspaceIndex({
        folders: folderTableFromSpec(spec.data),
        rules: rulesFromSpec(spec),
        platform: undefined,
    });
    const events: string[] = [];
    for (const file of files.filter((f) => f.startsWith('events/'))) {
        index.addFile('mod', file, readFileSync(path.join(resultDir, ...file.split('/'))));
        for (const d of index.definitionsIn('mod', file)) {
            if (!events.includes(d.name)) {
                events.push(d.name);
            }
        }
    }
    return events;
}

/** A line of a log that names a file of the content, or one of its events. */
export interface NamingLine {
    /** The file it names, or the event (decision 230): one of the two. */
    readonly file?: string;
    readonly event?: string;
    /** Its line in the log, counted from 1. */
    readonly line: number;
    readonly text: string;
    /** The catalogue messages it is: one, several equally good, or none. */
    readonly messages: readonly string[];
}

/** How the result's launch went, as its capture recorded it. */
export interface ResultLaunch {
    readonly ended: Ended;
    readonly exit_code: number | null;
    /** How many crash reports it left. */
    readonly crashes: number;
}

/** The in-game load grade of one result. */
export interface LoadGrade {
    /**
     * True when the result's log adds no line naming one of its files or events and its launch
     * loaded: it did not end by itself and left no crash report.
     */
    readonly held: boolean;
    /** True when the result's launch neither ended by itself nor left a crash report. */
    readonly loaded: boolean;
    readonly files: readonly string[];
    /** Per file: lines naming it in the base mod's log and in the result's, and how many more. */
    readonly counts: readonly {
        readonly file: string;
        readonly without: number;
        readonly with: number;
        readonly added: number;
    }[];
    /** The events the content's `events/` files define (decision 230). */
    readonly events: readonly string[];
    /** Per event: lines naming it in the base mod's log and in the result's, and how many more. */
    readonly event_counts: readonly {
        readonly event: string;
        readonly without: number;
        readonly with: number;
        readonly added: number;
    }[];
    /**
     * The result's lines naming a file, or an event, that the base mod's log names fewer times:
     * the files' first, then the events'.
     */
    readonly added: readonly NamingLine[];
    /**
     * Each of the content's files in `events/`, with the line of the result's `debug.log` where the
     * event manager says it read it, or null when it says nothing of it.
     */
    readonly events_loaded: readonly { readonly file: string; readonly line: number | null }[];
}

/** The lines of a log, as text: Windows line breaks and a byte-order mark set aside. */
function lines(log: Uint8Array): string[] {
    const text = Buffer.from(log)
        .toString('utf8')
        .replace(/^\uFEFF/, '');
    const out = text.split('\n').map((l) => l.replace(/\r$/, ''));
    if (out[out.length - 1] === '') {
        out.pop();
    }
    return out;
}

/** Whether a line names a file: its path, either separator, any letter case. */
function names(line: string, file: string): boolean {
    return line.replaceAll('\\', '/').toLowerCase().includes(file.toLowerCase());
}

/**
 * Whether a line names an event: its id as written, not inside a longer name (a letter, digit,
 * `_` or `.` before it; a letter, digit or `_` after it, or a `.` that one follows).
 */
function namesEvent(line: string, event: string): boolean {
    const word = /[\p{L}\p{N}_]/u;
    for (let at = line.indexOf(event); at >= 0; at = line.indexOf(event, at + 1)) {
        const before = line.charAt(at - 1);
        const after = line.slice(at + event.length, at + event.length + 2);
        const longer =
            word.test(before) ||
            before === '.' ||
            word.test(after.charAt(0)) ||
            (after.charAt(0) === '.' && word.test(after.charAt(1)));
        if (!longer) {
            return true;
        }
    }
    return false;
}

/**
 * The grade, from the base mod's log, the result's log, the result's files and the events they
 * define (`contentEvents`).
 */
export function inGameLoadGrade(
    spec: Spec,
    without: Uint8Array,
    withContent: Uint8Array,
    files: readonly string[],
    launch: ResultLaunch = { ended: 'quiet', exit_code: null, crashes: 0 },
    debugLog: Uint8Array = new Uint8Array(),
    events: readonly string[] = [],
): LoadGrade {
    const before = lines(without);
    const after = lines(withContent);
    const report = analyzeLog({ spec, index: null, log: withContent });
    const messagesAt = new Map<number, string[]>();
    for (const m of report.messages) {
        for (const o of m.occurrences) {
            for (let l = o.line; l <= o.end_line; l++) {
                messagesAt.set(l, [...m.ids]);
            }
        }
    }
    const counts = files.map((file) => {
        const w = before.filter((l) => names(l, file)).length;
        const r = after.filter((l) => names(l, file)).length;
        return { file, without: w, with: r, added: Math.max(0, r - w) };
    });
    const added: NamingLine[] = [];
    for (const c of counts) {
        if (c.added === 0) {
            continue;
        }
        after.forEach((text, i) => {
            if (names(text, c.file)) {
                added.push({
                    file: c.file,
                    line: i + 1,
                    text,
                    messages: messagesAt.get(i + 1) ?? [],
                });
            }
        });
    }
    const event_counts = events.map((event) => {
        const w = before.filter((l) => namesEvent(l, event)).length;
        const r = after.filter((l) => namesEvent(l, event)).length;
        return { event, without: w, with: r, added: Math.max(0, r - w) };
    });
    for (const c of event_counts) {
        if (c.added === 0) {
            continue;
        }
        after.forEach((text, i) => {
            if (namesEvent(text, c.event)) {
                added.push({
                    event: c.event,
                    line: i + 1,
                    text,
                    messages: messagesAt.get(i + 1) ?? [],
                });
            }
        });
    }
    const loaded = launch.ended !== 'exited' && launch.crashes === 0;
    const debug = lines(debugLog);
    const events_loaded = files
        .filter((f) => f.startsWith('events/'))
        .map((file) => {
            const at = debug.findIndex((l) => /\]: Loaded\b/.test(l) && names(l, `'${file}'`));
            return { file, line: at < 0 ? null : at + 1 };
        });
    return {
        held:
            counts.every((c) => c.added === 0) &&
            event_counts.every((c) => c.added === 0) &&
            loaded,
        loaded,
        files: [...files],
        counts,
        events: [...events],
        event_counts,
        added,
        events_loaded,
    };
}

export interface InGameLoadOptions {
    readonly ownersWord: string | undefined;
    readonly decisionsFile: string;
    readonly specDir: string;
    readonly installDir: string;
    readonly start: Start;
    readonly options: readonly string[];
    readonly userDir: string;
    /** The result's base mod and the result itself. */
    readonly baseDir: string;
    readonly resultDir: string;
    /** A new folder: the two captures go in `without/` and `with/`. */
    readonly outDir: string;
    readonly quietSeconds?: number;
    readonly timeoutSeconds?: number;
    readonly pollMs?: number;
    readonly crashQuietSeconds?: number;
    readonly crashWaitSeconds?: number;
    readonly log?: (line: string) => void;
}

/** One result through the in-game load: two captures, then the grade. */
export async function inGameLoad(options: InGameLoadOptions): Promise<{
    readonly grade: LoadGrade;
    readonly without: CaptureRecord;
    readonly with: CaptureRecord;
}> {
    // The guard first, before the two captures check it again: for this command, whose decision
    // must name it (decision 205).
    ownersWord(options.ownersWord, options.decisionsFile, IN_GAME_LOAD);
    const shared = {
        ownersWord: options.ownersWord,
        command: IN_GAME_LOAD,
        decisionsFile: options.decisionsFile,
        installDir: options.installDir,
        start: options.start,
        options: options.options,
        userDir: options.userDir,
        ...(options.quietSeconds === undefined ? {} : { quietSeconds: options.quietSeconds }),
        ...(options.timeoutSeconds === undefined ? {} : { timeoutSeconds: options.timeoutSeconds }),
        ...(options.pollMs === undefined ? {} : { pollMs: options.pollMs }),
        ...(options.crashQuietSeconds === undefined
            ? {}
            : { crashQuietSeconds: options.crashQuietSeconds }),
        ...(options.crashWaitSeconds === undefined
            ? {}
            : { crashWaitSeconds: options.crashWaitSeconds }),
        ...(options.log === undefined ? {} : { log: options.log }),
    };
    const without = await capture({
        ...shared,
        mods: [options.baseDir],
        outDir: path.join(options.outDir, 'without'),
    });
    const withContent = await capture({
        ...shared,
        mods: [options.resultDir],
        outDir: path.join(options.outDir, 'with'),
    });
    const read = (dir: string, log = 'error.log'): Uint8Array => {
        const file = path.join(options.outDir, dir, 'logs', log);
        return existsSync(file) ? readFileSync(file) : new Uint8Array();
    };
    const spec = openSpec(options.specDir);
    const files = contentFiles(options.baseDir, options.resultDir);
    const grade = inGameLoadGrade(
        spec,
        read('without'),
        read('with'),
        files,
        {
            ended: withContent.ended,
            exit_code: withContent.exit_code,
            crashes: withContent.crashes.length,
        },
        read('with', 'debug.log'),
        contentEvents(spec, options.resultDir, files),
    );
    // What the harness brings home with the two capture folders (docs/game-log-capture.md, "What
    // the harness runs"): the grade, and each launch as its record sums it up. No path.
    const summary = (r: CaptureRecord) => ({
        mods: r.mods.map((m) => m.name),
        ended: r.ended,
        seconds: r.seconds,
        exit_code: r.exit_code,
        crashes: r.crashes.map((c) => c.name),
        reached: r.reached,
    });
    writeFileSync(
        path.join(options.outDir, 'grade.json'),
        `${JSON.stringify(
            {
                owners_word: withContent.owners_word,
                game: withContent.game,
                options: withContent.options,
                without: summary(without),
                with: summary(withContent),
                grade,
            },
            null,
            4,
        )}\n`,
    );
    return { grade, without, with: withContent };
}
