/**
 * The authored result the in-game load of item 11.8 is run on (docs/decisions.md, decision 212),
 * committed in `fixtures/requests/in-game-load/` with its base mod and its provenance: each file
 * the bytes the provenance gives, the result the trial its record names as the run kept it (its
 * skills folder taken out), the base the run's own base by the hash the record holds, and the
 * record's trial one with no finding, every expectation met and every judged answer yes.
 */

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { gunzipSync } from 'node:zlib';
import { openSpec } from '@pychivalry/core';
import { folderSha256 } from '../scored-run/authoring.js';
import { filesIn } from '../scored-run/graders.js';
import { repoRoot } from '../util.js';
import { contentEvents, contentFiles, inGameLoadGrade, type LoadGrade } from './in-game-load.js';

const root = repoRoot();
const FIXTURE = path.join(root, 'fixtures', 'requests', 'in-game-load');

interface Provenance {
    readonly results: readonly {
        readonly name: string;
        readonly decision: number;
        readonly request: string;
        readonly difficulty: string;
        readonly trial: number;
        readonly record: string;
        readonly base: string;
        readonly base_sha256: string;
        readonly files: readonly { readonly path: string; readonly sha256: string }[];
    }[];
}

interface Trial {
    readonly task: string;
    readonly difficulty: string;
    readonly trial: number;
    readonly harness_held: boolean;
    readonly validity: {
        readonly errors: number;
        readonly warnings: number;
        readonly information: number;
        readonly hints: number;
        readonly in_format: boolean;
    };
    readonly expectations_met: boolean;
    readonly judge: { readonly answers: readonly { readonly answer: string }[] };
}

interface AuthoringRecord {
    readonly results: {
        readonly task: {
            readonly bases: readonly { readonly name: string; readonly sha256: string }[];
        };
        readonly trials: readonly Trial[];
    };
}

const provenance = JSON.parse(
    readFileSync(path.join(FIXTURE, 'provenance.json'), 'utf8'),
) as Provenance;

function sha256(file: string): string {
    return createHash('sha256').update(readFileSync(file)).digest('hex');
}

test('each in-game load result is the trial its record names, with the base its run used', () => {
    assert.deepEqual(
        provenance.results.map((r) => r.name),
        ['event-envoy-chain-1'],
    );
    for (const r of provenance.results) {
        const dir = path.join(FIXTURE, r.name);
        const result = path.join(dir, 'result');
        const base = path.join(dir, 'base');
        // The result's files, byte for byte; no skills folder, nothing of the trial but its mod.
        assert.deepEqual(
            filesIn(result),
            r.files.map((f) => f.path),
        );
        assert.ok(!existsSync(path.join(result, '.claude')));
        for (const f of r.files) {
            assert.equal(sha256(path.join(result, ...f.path.split('/'))), f.sha256, f.path);
        }
        // The base: the run's own by the record's hash, and the committed base of that name today.
        const record = JSON.parse(
            readFileSync(path.join(root, ...r.record.split('/')), 'utf8'),
        ) as AuthoringRecord;
        const runBase = record.results.task.bases.find((b) => b.name === r.base);
        assert.equal(runBase?.sha256, r.base_sha256);
        assert.equal(folderSha256(base), r.base_sha256);
        assert.equal(
            folderSha256(path.join(root, 'fixtures', 'requests', 'bases', r.base)),
            r.base_sha256,
        );
        // The trial: held, with no finding at any severity, in the format, every expectation met
        // and every judged answer yes.
        const trial = record.results.trials.find(
            (t) => t.task === r.request && t.trial === r.trial,
        );
        assert.ok(trial !== undefined, `${r.request} trial ${String(r.trial)} is in ${r.record}`);
        assert.equal(trial.difficulty, r.difficulty);
        assert.equal(trial.harness_held, true);
        assert.deepEqual(
            [
                trial.validity.errors,
                trial.validity.warnings,
                trial.validity.information,
                trial.validity.hints,
            ],
            [0, 0, 0, 0],
        );
        assert.equal(trial.validity.in_format, true);
        assert.equal(trial.expectations_met, true);
        assert.ok(trial.judge.answers.length > 0);
        assert.ok(trial.judge.answers.every((a) => a.answer === 'yes'));
        // What the grade reads: the files the session wrote, its base's descriptor left as it was.
        assert.deepEqual(contentFiles(base, result), [
            'common/scripted_effects/authoring_envoy_effects.txt',
            'common/scripted_triggers/authoring_envoy_triggers.txt',
            'events/authoring_envoy_events.txt',
            'localization/english/authoring_envoy_l_english.yml',
        ]);
    }
});

test('the result writes none of what the planted-defect capture shows the game reports at load', () => {
    // Read from the capture (docs/game-log.md): add_gold given a negative amount, change_fervor
    // given a number, a shown event without a theme. The grade itself is the game's; this only
    // says the result was not picked to fail on what is already known.
    const events = readFileSync(
        path.join(FIXTURE, 'event-envoy-chain-1', 'result', 'events', 'authoring_envoy_events.txt'),
        'utf8',
    );
    const text = filesIn(path.join(FIXTURE, 'event-envoy-chain-1', 'result'))
        .map((f) =>
            readFileSync(
                path.join(FIXTURE, 'event-envoy-chain-1', 'result', ...f.split('/')),
                'utf8',
            ),
        )
        .join('\n');
    assert.doesNotMatch(text, /add_gold = -/);
    assert.doesNotMatch(text, /change_fervor = -?\d/);
    const ids = [...events.matchAll(/^authoring_envoy\.\d{4} = \{/gm)].length;
    assert.equal(ids, 2);
    assert.equal([...events.matchAll(/^\ttheme = /gm)].length, ids);
    assert.doesNotMatch(events, /hidden = yes/);
});

/**
 * The in-game load itself, run once on the owner's word (decision 212) on the analysis machine on
 * 2026-12-11, on game **1.21.1.1**, and committed in
 * `fixtures/logs/captured/in-game-load-event-envoy-chain-1/` (decision 226): `without/` (the base
 * mod alone), `with/` (the result) and `grade.json`. Its result came home by a fetch-only run of
 * the analysis machine's harness, after the first fetch was cut, with no launch more. Every log is
 * the bytes its capture's record names. `grade.json` is kept as the run wrote it: the grade held,
 * counting only lines that name the content's files. The grade is computed again here from the two
 * committed `error.log`s and the result's `debug.log` over the committed result, as it now counts
 * (decision 230): a line that names one of the content's events counts too, so the entry the
 * result's log adds, `Event authoring_envoy.0001 is orphaned`, counts, and the grade does not hold.
 */
const LOADED = path.join(root, 'fixtures', 'logs', 'captured', 'in-game-load-event-envoy-chain-1');

interface LoadRecord {
    readonly capture_format: number;
    readonly owners_word: { readonly decision: number; readonly command: string };
    readonly game: { readonly build: string; readonly executable_sha256: string };
    readonly options: readonly string[];
    readonly mods: readonly { readonly name: string }[];
    readonly ended: string;
    readonly exit_code: number | null;
    readonly crashes: readonly unknown[];
    readonly logs: readonly {
        readonly name: string;
        readonly bytes: number;
        readonly sha256: string;
    }[];
    readonly dlc_load: { readonly identical: boolean; readonly time_identical: boolean };
    readonly descriptors_removed: boolean;
}

function loadLog(side: string, log: string): Buffer {
    const plain = path.join(LOADED, side, 'logs', log);
    return existsSync(plain) ? readFileSync(plain) : gunzipSync(readFileSync(`${plain}.gz`));
}

test('the in-game load of decision 212: both launches the bytes their records name, on 1.21.1.1; the grade, counted again, does not hold', () => {
    for (const side of ['without', 'with']) {
        const raw = readFileSync(path.join(LOADED, side, 'capture.json'), 'utf8');
        assert.doesNotMatch(raw, /[A-Za-z]:[\\/]|"\/|\\\\/, side);
        const record = JSON.parse(raw) as LoadRecord;
        assert.equal(record.capture_format, 4, side);
        assert.deepEqual(record.owners_word, { decision: 212, command: 'scored:in-game-load' });
        assert.equal(record.game.build, '1.21.1.1');
        assert.deepEqual(record.options, ['-debug_mode']);
        assert.deepEqual(
            record.mods.map((m) => m.name),
            ['Fixture: authoring request (empty mod)'],
        );
        assert.equal(record.ended, 'quiet', side);
        assert.equal(record.exit_code, null, side);
        assert.deepEqual(record.crashes, [], side);
        assert.ok(record.dlc_load.identical && record.dlc_load.time_identical, side);
        assert.ok(record.descriptors_removed, side);
        assert.equal(record.logs.length, 16, side);
        for (const log of record.logs) {
            const bytes = loadLog(side, log.name);
            assert.equal(bytes.length, log.bytes, `${side}/${log.name}`);
            assert.equal(
                createHash('sha256').update(bytes).digest('hex'),
                log.sha256,
                `${side}/${log.name}`,
            );
        }
    }
    const grade = JSON.parse(readFileSync(path.join(LOADED, 'grade.json'), 'utf8')) as {
        readonly owners_word: { readonly decision: number };
        readonly game: { readonly build: string };
        readonly grade: LoadGrade;
    };
    assert.equal(grade.owners_word.decision, 212);
    assert.equal(grade.game.build, '1.21.1.1');
    const result = path.join(FIXTURE, 'event-envoy-chain-1');
    const files = contentFiles(path.join(result, 'base'), path.join(result, 'result'));
    const spec = openSpec(path.join(root, 'spec'));
    const events = contentEvents(spec, path.join(result, 'result'), files);
    assert.deepEqual(events, ['authoring_envoy.0001', 'authoring_envoy.0002']);
    const again = inGameLoadGrade(
        spec,
        loadLog('without', 'error.log'),
        loadLog('with', 'error.log'),
        files,
        { ended: 'quiet', exit_code: null, crashes: 0 },
        loadLog('with', 'debug.log'),
        events,
    );
    // What the run wrote: it held, no line naming a file added. Counted by files alone, the same.
    assert.equal(grade.grade.held, true);
    assert.deepEqual(grade.grade.added, []);
    assert.deepEqual(
        [again.loaded, again.files, again.counts, again.events_loaded],
        [grade.grade.loaded, grade.grade.files, grade.grade.counts, grade.grade.events_loaded],
    );
    assert.ok(again.counts.every((c) => c.added === 0));
    // Counted as the grade now counts (decision 230): the orphaned first event counts, and the
    // grade does not hold.
    assert.deepEqual(again.event_counts, [
        { event: 'authoring_envoy.0001', without: 0, with: 1, added: 1 },
        { event: 'authoring_envoy.0002', without: 0, with: 0, added: 0 },
    ]);
    assert.equal(again.added.length, 1);
    assert.equal(again.added[0]?.event, 'authoring_envoy.0001');
    assert.equal(again.added[0].file, undefined);
    assert.match(again.added[0].text, /Event authoring_envoy\.0001 is orphaned$/);
    assert.equal(again.held, false);
    assert.equal(again.loaded, true);
    assert.deepEqual(again.events_loaded, [
        { file: 'events/authoring_envoy_events.txt', line: 2915 },
    ]);
    // The one entry the result's log adds names its first event, not a file: the game finds
    // nothing that fires it. The grade counts it (decision 230).
    const entries = (side: string): string[] =>
        loadLog(side, 'error.log')
            .toString('latin1')
            .split('\r\n')
            .map((l) => l.replace(/^\[\d\d:\d\d:\d\d\]/, ''));
    const added = entries('with').filter((l) => !entries('without').includes(l));
    assert.deepEqual(added, [
        '[E][jomini_eventmanager.cpp:369]: Event authoring_envoy.0001 is orphaned',
    ]);
});
