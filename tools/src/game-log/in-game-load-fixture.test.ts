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
import { folderSha256 } from '../scored-run/authoring.js';
import { filesIn } from '../scored-run/graders.js';
import { repoRoot } from '../util.js';
import { contentFiles } from './in-game-load.js';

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
