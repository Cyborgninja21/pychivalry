/**
 * Re-grading kept results (behind `task scored:regrade`): grade one (the checker's validity) and
 * the expectations checked in code made again, by this checkout's checker, over the results an
 * authoring record's run kept (`SCORED_KEEP=true`), **starting no test session**: no authoring
 * session and no judge. When the checker gains checks, the results already made need not be made
 * again to see what it now says of them. It reads the game, so it runs only where the game is,
 * never in CI; it makes no model call and needs no word of the owner's, since it starts nothing.
 *
 * **What it may re-grade.** Before grading it refuses, naming every reason, unless the record
 * (`SCORED_FROM`, a file of `records/scored/`) is an authoring record whose figures agree; the
 * request list, the base mods and the spec package are the ones it was made with, by their hashes;
 * the game (`CK3_GAME_PATH`) is the one it read, by its manifest; and every trial of it has its
 * kept folder (`<request>-<n>/` under one of the folders `SCORED_KEPT` names, with its `mod/` and
 * its `stream.jsonl`), whose stream is the record's session (the same tool calls, turns, time and
 * start). So the results graded are the record's results.
 *
 * **The record**, `SCORED_RECORD` or `records/scored/<record>-regrade-<n>.json` beside the one it
 * read (`<n>` the first number not taken), never over it: the record read, with each trial's
 * validity, expectations and `expectations_met` anew, its session, `harness_held` and judge's
 * answers unchanged (the judge was given the checker's report of then, and is not run again), the
 * measures summed again, the command of this run, and a note saying what was re-graded, when, at
 * which commit, and which trials' grades changed, by code. Its `tool` and `made_at` stay the
 * record's: they say what made the sessions and the results, as a re-judged record's do.
 */

import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { checkWorkspace, defaultCacheDir, openSpec, openWorkspace } from '@pychivalry/core';
import { gameInfo, requireGameDir } from '../game.js';
import { committedSpec, now, toolInfo } from '../record.js';
import { CommandError, EXIT, relativePosix, sha256OfFile, writeJson } from '../util.js';
import {
    summarize,
    type AuthoringRecord,
    type AuthoringTrial,
    type Validity,
} from './authoring-record.js';
import { readAuthoringRecord } from './authoring-targets.js';
import { folderSha256, measuredRequests, validityOf } from './authoring.js';
import { checkExpectations } from './expectations.js';
import { keptTrial } from './rejudge.js';
import { baseDir, committedRequests, REQUESTS_FILE } from './requests.js';
import { inRepository, sanitize, sessionRecord, stoppedBy } from './run.js';
import { readStream } from './stream.js';

/** The re-grading's parameters, from the environment. */
export interface RegradeOptions {
    /** The authoring record whose kept results are graded again. */
    readonly fromFile: string;
    /** The folders the record's run kept its trials in. */
    readonly keptDirs: readonly string[];
    readonly gameDir: string;
}

/** A `.json` file directly in `records/scored/`, named from the repository root, or why not. */
function scoredFile(root: string, variable: string, named: string): string {
    const file = path.resolve(root, named);
    const folder = path.join(root, 'records', 'scored');
    if (path.dirname(file) !== folder || !file.endsWith('.json') || file.endsWith('.schema.json')) {
        throw new CommandError(
            `${variable} must name a .json file directly in records/scored/ (from the repository root), such as records/scored/authoring.json; not ${named}`,
            EXIT.usage,
        );
    }
    return file;
}

export function regradeOptions(
    root: string,
    env: Readonly<Record<string, string | undefined>>,
): RegradeOptions {
    const from = env['SCORED_FROM'];
    if (from === undefined || from === '') {
        throw new CommandError(
            'SCORED_FROM must name the authoring record whose kept results are graded again, a .json file of records/scored/ (tools/scored-run/README.md, "Re-grading kept results")',
            EXIT.usage,
        );
    }
    const fromFile = scoredFile(root, 'SCORED_FROM', from);
    const kept = env['SCORED_KEPT'];
    if (kept === undefined || kept === '') {
        throw new CommandError(
            `SCORED_KEPT must name the folders the record's run kept its trials in (the folder a run made with SCORED_KEEP=true printed), separated by "${path.delimiter}"`,
            EXIT.usage,
        );
    }
    const keptDirs = kept
        .split(path.delimiter)
        .filter((d) => d !== '')
        .map((d) => path.resolve(root, d));
    const missing = keptDirs.filter((d) => !existsSync(d));
    if (missing.length > 0) {
        throw new CommandError(
            `SCORED_KEPT names a folder that does not exist: ${missing.join(', ')}`,
            EXIT.usage,
        );
    }
    return { fromFile, keptDirs, gameDir: requireGameDir(env['CK3_GAME_PATH']) };
}

/**
 * Where the re-graded record is written: `SCORED_RECORD`, or `<record>-regrade-<n>.json` beside
 * the record read, `<n>` the first number from 1 that no file there has; never over the record
 * read.
 */
export function regradeRecordFile(
    root: string,
    env: Readonly<Record<string, string | undefined>>,
    fromFile: string,
): string {
    const named = env['SCORED_RECORD'];
    let file: string;
    if (named === undefined || named === '') {
        const stem = path.join(path.dirname(fromFile), path.basename(fromFile, '.json'));
        let n = 1;
        while (existsSync(`${stem}-regrade-${String(n)}.json`)) {
            n++;
        }
        file = `${stem}-regrade-${String(n)}.json`;
    } else {
        file = scoredFile(root, 'SCORED_RECORD', named);
    }
    if (path.resolve(file) === path.resolve(fromFile)) {
        throw new CommandError(
            `SCORED_RECORD names the record that is read (${relativePosix(root, fromFile)}): a re-graded record is written beside it, never over it`,
            EXIT.usage,
        );
    }
    return file;
}

/** The errors and warnings of a validity, by code, as `count code` in its order. */
function codes(validity: Validity): string {
    return validity.by_code.map((c) => `${String(c.count)} ${c.code}`).join(', ') || 'none';
}

/** One trial whose grades changed. */
export interface Changed {
    readonly task: string;
    readonly trial: number;
    /** What changed: `validity`, `expectations`, or both. */
    readonly what: readonly string[];
    readonly before: Validity;
    readonly after: Validity;
}

/** What the re-grading did. */
export interface Regraded {
    readonly file: string;
    readonly record: AuthoringRecord;
    /** The trials whose grades changed, in the record's order. */
    readonly changed: readonly Changed[];
}

/**
 * Grade an authoring record's kept results again with this checkout's checker and write the
 * record (`recordFile`, `regradeRecordFile` by default; a test writes elsewhere).
 */
export function runRegrade(
    root: string,
    env: Readonly<Record<string, string | undefined>>,
    log: (line: string) => void,
    files: { readonly from?: string; readonly record?: string } = {},
): Regraded {
    const options = regradeOptions(root, env);
    const fromFile = files.from ?? options.fromFile;
    const recordFile = files.record ?? regradeRecordFile(root, env, fromFile);
    const source = readAuthoringRecord(root, fromFile);
    const results = source.results;
    const spec = openSpec(path.join(root, 'spec'));
    const list = committedRequests(root);
    const game = gameInfo(options.gameDir);

    // What the record was made with, against what this checkout and machine have.
    const problems: string[] = [];
    if (sha256OfFile(path.join(root, REQUESTS_FILE)) !== results.task.requests_sha256) {
        problems.push(
            `the request list (${REQUESTS_FILE}) is not the one the record was made with: its expectations would not be the record's`,
        );
    }
    for (const base of results.task.bases) {
        if (folderSha256(baseDir(root, base.name)) !== base.sha256) {
            problems.push(`the base mod ${base.name} is not the one the record was made with`);
        }
    }
    if (committedSpec(root).sha256 !== source.spec.sha256) {
        problems.push(
            `the spec package is not the one the record was made with (${source.spec.version}): the checker reads it`,
        );
    }
    if (game.build !== source.game.build || game.manifest_sha256 !== source.game.manifest_sha256) {
        problems.push(
            `CK3_GAME_PATH is not the game the record read (build ${source.game.build}, its manifest ${source.game.manifest_sha256.slice(0, 12)}…; here build ${game.build}, ${game.manifest_sha256.slice(0, 12)}…)`,
        );
    }
    const planned: { readonly trial: AuthoringTrial; readonly dir: string }[] = [];
    for (const trial of results.trials) {
        const kept = keptTrial(options.keptDirs, trial.task, trial.trial);
        if ('problem' in kept) {
            problems.push(kept.problem);
            continue;
        }
        const summary = readStream(readFileSync(path.join(kept.dir, 'stream.jsonl'), 'utf8'));
        const recorded = {
            tool_calls: trial.tool_calls,
            permission_denials: trial.permission_denials,
            session: trial.session,
            turns: trial.turns,
            duration_ms: trial.duration_ms,
        };
        if (
            !isDeepStrictEqual(JSON.parse(JSON.stringify(sessionRecord(summary))), recorded) ||
            stoppedBy(summary, trial.stopped === 'timeout') !== trial.stopped
        ) {
            problems.push(
                `${trial.task} trial ${String(trial.trial)}: the kept stream is not the record's session (its tool calls, turns, time, start or end differ)`,
            );
            continue;
        }
        planned.push({ trial, dir: kept.dir });
    }
    if (problems.length > 0) {
        throw new CommandError(
            `the kept results cannot be graded again as ${relativePosix(root, fromFile)}'s, so nothing was graded:\n  ${problems.join('\n  ')}`,
            EXIT.usage,
        );
    }

    const runDir = realpathSync(mkdtempSync(path.join(tmpdir(), 'pychivalry-regrade-')));
    const cacheDir = path.join(runDir, 'cache');
    const indexCache = defaultCacheDir({ XDG_CACHE_HOME: cacheDir, LOCALAPPDATA: cacheDir });
    const trials: AuthoringTrial[] = [];
    const changed: Changed[] = [];
    try {
        openWorkspace({ spec, gameDir: options.gameDir, cacheDir: indexCache, modDir: null });
        for (const { trial, dir } of planned) {
            const modDir = path.join(dir, 'mod');
            const request = list.requests.find((r) => r.id === trial.task);
            if (request === undefined) {
                throw new CommandError(`${trial.task}: no request of that id`, EXIT.usage);
            }
            const folders = [
                { path: modDir, name: '<trial mod>' },
                { path: path.dirname(dir), name: '<run dir>' },
                { path: options.gameDir, name: '<game dir>' },
                { path: root, name: '<repository>' },
                { path: homedir(), name: '<home>' },
            ];
            const check = checkWorkspace({
                spec,
                gameDir: options.gameDir,
                cacheDir: indexCache,
                modDir,
            });
            const validity = validityOf(check.findings);
            const expectations = JSON.parse(
                JSON.stringify(
                    checkExpectations(
                        { index: check.index, modDir, givenDir: baseDir(root, request.base) },
                        request.expect,
                    ).map((e) => ({
                        ...e,
                        problem: e.problem === null ? null : sanitize(e.problem, folders),
                    })),
                ),
            ) as AuthoringTrial['expectations'];
            const what = [
                ...(isDeepStrictEqual(validity, trial.validity) ? [] : ['validity']),
                ...(isDeepStrictEqual(expectations, trial.expectations) ? [] : ['expectations']),
            ];
            if (what.length > 0) {
                changed.push({
                    task: trial.task,
                    trial: trial.trial,
                    what,
                    before: trial.validity,
                    after: validity,
                });
            }
            trials.push({
                ...trial,
                validity,
                expectations,
                expectations_met: expectations.every((e) => e.met),
            });
            log(
                `${trial.task} trial ${String(trial.trial)}: ${what.length === 0 ? 'graded as the record graded it' : `its ${what.join(' and ')} changed`}: ${String(validity.errors)} errors, ${String(validity.warnings)} warnings (${codes(validity)})`,
            );
        }
    } finally {
        rmSync(runDir, { recursive: true, force: true });
    }
    const summary = summarize(trials, measuredRequests(list));
    const tool = toolInfo(root);
    const named = env['SCORED_RECORD'];
    // The trials whose grades changed, grouped by what they now have, for the note.
    const groups = new Map<string, string[]>();
    for (const c of changed) {
        const key = `${c.what.join(' and ')}: ${codes(c.before)} before, ${codes(c.after)} now`;
        groups.set(key, [...(groups.get(key) ?? []), `${c.task} ${String(c.trial)}`]);
    }
    const record: AuthoringRecord = {
        ...source,
        command: `SCORED_FROM=${inRepository(root, fromFile, '<record file>')} SCORED_KEPT=<kept folders>${named === undefined || named === '' ? '' : ` SCORED_RECORD=${inRepository(root, recordFile, '<record file>')}`} CK3_GAME_PATH=<game dir> task scored:regrade`,
        notes: [
            ...source.notes,
            `Re-graded on ${now().slice(0, 10)} by task scored:regrade at commit ${tool.commit}${tool.dirty ? ' (with uncommitted changes)' : ''}, starting no test session: the trials' sessions, harness and judge's answers are those of ${inRepository(root, fromFile, '<record file>')} (its tool, time and notes above), each result read from its run's kept trial folder; grade one (the checker's validity) and the expectations were made again by this checkout's checker over the same game and spec package. The judge was not run again: its answers were given on the checker's report of the record's own run. ${changed.length === 0 ? 'No trial was graded otherwise.' : `${String(changed.length)} of ${String(trials.length)} trials were graded otherwise: ${[...groups].map(([what, which]) => `${which.join(', ')} (${what})`).join('; ')}.`}`,
        ],
        results: {
            ...results,
            trials,
            tasks: summary.tasks,
            overall: summary.overall,
        },
    };
    writeJson(recordFile, record);
    log(
        `scored:regrade: ${String(trials.length)} trials graded again, ${String(changed.length)} otherwise than the record; record written to ${relativePosix(root, recordFile)}`,
    );
    return { file: recordFile, record, changed };
}
