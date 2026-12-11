/**
 * Re-grading kept results (`regrade.ts`): an authoring run kept with `SCORED_KEEP=true`, driven
 * against the stand-in for Claude Code (`fake-claude.ts`), its record made to say what a checker
 * without the three checks proven from the game's log said of it (decision 219), then graded
 * again with this checkout's checker, starting no session at all. No model, key, network or
 * display.
 */

import assert from 'node:assert/strict';
import { cpSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { test, type TestContext } from 'node:test';
import { fileURLToPath } from 'node:url';
import { checkRecord, compileRecordSchema } from '../records-check.js';
import { fixtureGame, tempDir } from '../testing.js';
import { CommandError } from '../util.js';
import { summarize, type AuthoringRecord } from './authoring-record.js';
import { readTargets } from './authoring-targets.js';
import { measuredRequests, runAuthoring } from './authoring.js';
import {
    authoringStream,
    emptyGame,
    exampleDir,
    judgeAnswer,
    judgeStream,
    root,
    skillsFolder,
    textFile,
} from './authoring-testing.js';
import { regradeRecordFile, runRegrade } from './regrade.js';
import { committedRequests, type ContentRequest } from './requests.js';

const fake = fileURLToPath(new URL('./fake-claude.js', import.meta.url));
const validate = compileRecordSchema(path.join(root, 'records', 'record.schema.json'));
const expected = {
    spec: { version: '0', sha256: '0'.repeat(64) },
    corpusManifestSha256: undefined,
};
const list = committedRequests(root);

function request(id: string): ContentRequest {
    const found = list.requests.find((r) => r.id === id);
    assert.ok(found !== undefined, id);
    return found;
}

/**
 * A request whose text asks for gold taken with add_gold. Its example takes it with
 * `remove_short_term_gold = 100` since decision 227; the results here write `add_gold = -100` in
 * its place, as the release run's did.
 */
const r = request('decision-give-alms');

/** The request's example as the release run's results wrote it: the gold taken by `add_gold = -100`. */
function releaseResult(t: TestContext): string {
    const dir = path.join(tempDir(t), 'result');
    cpSync(exampleDir(r.id), dir, { recursive: true });
    const file = path.join(dir, 'common', 'decisions', 'authoring_alms_decisions.txt');
    const text = readFileSync(file, 'utf8');
    assert.ok(text.includes('remove_short_term_gold = 100'));
    writeFileSync(file, text.replace('remove_short_term_gold = 100', 'add_gold = -100'));
    return dir;
}

interface Kept {
    readonly game: string;
    readonly record: string;
    readonly kept: string;
}

/**
 * An authoring run of `decision-give-alms`, two trials writing the release run's result, kept, its
 * record then given the grades a checker without `fields/negative-amount` gave the release run:
 * no error, no warning, the measures summed again so that its figures agree.
 */
function keptRun(t: TestContext): Kept {
    const game = emptyGame(t);
    const record = path.join(tempDir(t), 'authoring.json');
    const log: string[] = [];
    runAuthoring(
        root,
        {
            SCORED_SESSION_LIMIT: '2',
            SCORED_TRIALS: '2',
            SCORED_REQUESTS: r.id,
            SCORED_CLAUDE: fake,
            SCORED_SERVER: fake,
            SCORED_SKILLS: skillsFolder(t),
            SCORED_KEEP: 'true',
            CK3_GAME_PATH: game,
            FAKE_CLAUDE_APPLY: releaseResult(t),
            FAKE_CLAUDE_STREAM: textFile(
                t,
                'stream.jsonl',
                authoringStream({ files: ['common/decisions/x.txt'] }),
            ),
            FAKE_CLAUDE_JUDGE_STREAM: textFile(
                t,
                'judge.jsonl',
                judgeStream(judgeAnswer(r, ['yes', 'yes', 'yes'])),
            ),
        },
        (line) => log.push(line),
        record,
    );
    const kept = /the trials are kept in (.+)$/.exec(
        log.find((l) => l.includes('the trials are kept in')) ?? '',
    )?.[1];
    assert.ok(kept !== undefined && existsSync(kept), 'the run kept its trials');
    // The grades of a checker before decision 219.
    const made = JSON.parse(readFileSync(record, 'utf8')) as AuthoringRecord;
    for (const trial of made.results.trials) {
        assert.deepEqual(
            trial.validity.by_code.map((c) => c.code),
            ['fields/negative-amount'],
            'this checkout finds the negative add_gold',
        );
    }
    const trials = made.results.trials.map((trial) => ({
        ...trial,
        validity: {
            ...trial.validity,
            errors: 0,
            zero_errors: true,
            by_code: [],
        },
    }));
    const summary = summarize(trials, measuredRequests(list));
    writeFileSync(
        record,
        `${JSON.stringify(
            {
                ...made,
                results: {
                    ...made.results,
                    trials,
                    tasks: summary.tasks,
                    overall: summary.overall,
                },
            },
            null,
            4,
        )}\n`,
    );
    return { game, record, kept };
}

function regrade(
    t: TestContext,
    from: Kept,
    env: Record<string, string> = {},
): { readonly result: ReturnType<typeof runRegrade>; readonly log: string[] } {
    const log: string[] = [];
    const result = runRegrade(
        root,
        {
            SCORED_FROM: 'records/scored/authoring.json',
            SCORED_KEPT: from.kept,
            CK3_GAME_PATH: from.game,
            ...env,
        },
        (line) => log.push(line),
        { from: from.record, record: path.join(tempDir(t), 'regraded.json') },
    );
    return { result, log };
}

test("re-grading kept results: no session, grade one and the expectations made again, everything else the record's", (t) => {
    const from = keptRun(t);
    const source = JSON.parse(readFileSync(from.record, 'utf8')) as AuthoringRecord;
    assert.equal(source.results.overall.zero_errors, 2);
    const argv = path.join(tempDir(t), 'argv.jsonl');
    const { result, log } = regrade(t, from, { FAKE_CLAUDE_ARGV: argv });
    // Nothing was started: no authoring session and no judge.
    assert.ok(!existsSync(argv), 'Claude Code was never started');
    const record = result.record;
    assert.deepEqual(
        checkRecord(JSON.parse(JSON.stringify(record)) as unknown, validate, expected),
        [],
    );
    // Each trial graded anew: the negative add_gold is an error now.
    assert.deepEqual(
        record.results.trials.map((x) => [
            x.validity.errors,
            x.validity.zero_errors,
            x.validity.by_code.map((c) => c.code),
        ]),
        [
            [1, false, ['fields/negative-amount']],
            [1, false, ['fields/negative-amount']],
        ],
    );
    assert.deepEqual(
        result.changed.map((c) => [c.task, c.trial, c.what]),
        [
            [r.id, 1, ['validity']],
            [r.id, 2, ['validity']],
        ],
    );
    // The sessions, the harness and the judge's answers are the record's.
    for (const [i, trial] of record.results.trials.entries()) {
        const before = source.results.trials[i];
        assert.ok(before !== undefined);
        assert.deepEqual(
            { ...trial, validity: null, expectations: null, expectations_met: null },
            { ...before, validity: null, expectations: null, expectations_met: null },
        );
        assert.deepEqual(trial.expectations, before.expectations);
    }
    assert.deepEqual(record.tool, source.tool);
    assert.equal(record.made_at, source.made_at);
    assert.deepEqual(record.game, source.game);
    assert.deepEqual(record.results.task, source.results.task);
    // The measures summed again: no trial without an error now; the rest unchanged.
    assert.equal(record.results.overall.trials, 2);
    assert.equal(record.results.overall.zero_errors, 0);
    assert.equal(record.results.overall.no_warnings, 2);
    assert.equal(record.results.overall.expectations_met, 2);
    assert.deepEqual(record.results.overall.judged, source.results.overall.judged);
    const reading = readTargets(record.results);
    assert.ok(reading.targets.some((x) => !x.met));
    // The note says what was done, and what changed.
    assert.deepEqual(record.notes.slice(0, source.notes.length), source.notes);
    const note = record.notes.at(-1) ?? '';
    assert.match(
        note,
        /^Re-graded on \d{4}-\d{2}-\d{2} by task scored:regrade at commit [0-9a-f]+/,
    );
    assert.match(note, /starting no test session/);
    assert.match(note, /The judge was not run again/);
    assert.ok(
        note.includes(
            `2 of 2 trials were graded otherwise: ${r.id} 1, ${r.id} 2 (validity: none before, 1 fields/negative-amount now).`,
        ),
        note,
    );
    assert.equal(
        record.command,
        'SCORED_FROM=<record file> SCORED_KEPT=<kept folders> CK3_GAME_PATH=<game dir> task scored:regrade',
    );
    assert.ok(
        log.some((l) => l.includes('2 trials graded again, 2 otherwise than the record')),
        log.join('\n'),
    );
    // Graded again, the re-graded record is graded as it says.
    const again = JSON.parse(JSON.stringify(record)) as AuthoringRecord;
    const recordFile = path.join(tempDir(t), 'authoring-regrade-1.json');
    writeFileSync(recordFile, JSON.stringify(again));
    const second = regrade(t, { ...from, record: recordFile }).result;
    assert.deepEqual(second.changed, []);
    assert.match(second.record.notes.at(-1) ?? '', /No trial was graded otherwise\.$/);
});

test('refused before anything is graded: another game, a trial with no kept folder, a kept stream not the session, another request list', (t) => {
    const from = keptRun(t);
    const refused = (env: Record<string, string>, pattern: RegExp, at = from): void => {
        const out = path.join(tempDir(t), 'regraded.json');
        assert.throws(
            () =>
                runRegrade(
                    root,
                    {
                        SCORED_FROM: 'records/scored/authoring.json',
                        SCORED_KEPT: at.kept,
                        CK3_GAME_PATH: at.game,
                        ...env,
                    },
                    () => undefined,
                    { from: at.record, record: out },
                ),
            (e: unknown) =>
                e instanceof CommandError &&
                e.message.includes('so nothing was graded') &&
                pattern.test(e.message),
            pattern.source,
        );
        assert.ok(!existsSync(out), 'no record was written');
    };
    // Another game: its manifest differs.
    refused(
        { CK3_GAME_PATH: fixtureGame(tempDir(t), '1.22.0.0') },
        /CK3_GAME_PATH is not the game the record read/,
    );
    // A trial's kept folder is not there.
    refused(
        { SCORED_KEPT: tempDir(t) },
        /decision-give-alms trial 1: no kept folder decision-give-alms-1\//,
    );
    // The record names another request list.
    const other = JSON.parse(readFileSync(from.record, 'utf8')) as AuthoringRecord;
    const otherFile = path.join(tempDir(t), 'other.json');
    writeFileSync(
        otherFile,
        JSON.stringify({
            ...other,
            results: {
                ...other.results,
                task: { ...other.results.task, requests_sha256: '0'.repeat(64) },
            },
        }),
    );
    refused(
        {},
        /the request list \(fixtures\/requests\/requests\.json\) is not the one the record was made with/,
        {
            ...from,
            record: otherFile,
        },
    );
    // A kept stream that is not the record's session: its session took one more turn.
    const stream = path.join(from.kept, 'decision-give-alms-2', 'stream.jsonl');
    writeFileSync(
        stream,
        readFileSync(stream, 'utf8')
            .split('\n')
            .map((line) => {
                if (line === '') {
                    return line;
                }
                const event = JSON.parse(line) as Record<string, unknown>;
                return event['type'] === 'result'
                    ? JSON.stringify({ ...event, num_turns: Number(event['num_turns']) + 1 })
                    : line;
            })
            .join('\n'),
    );
    refused({}, /decision-give-alms trial 2: the kept stream is not the record's session/);
});

test('where the re-graded record goes: beside the record read, numbered, never over it', () => {
    const env = { SCORED_FROM: 'records/scored/authoring.json' };
    const from = path.join(root, 'records', 'scored', 'authoring.json');
    const first = regradeRecordFile(root, env, from);
    assert.match(path.basename(first), /^authoring-regrade-\d+\.json$/);
    assert.equal(path.dirname(first), path.join(root, 'records', 'scored'));
    assert.ok(!existsSync(first), 'the first number not taken');
    assert.throws(
        () =>
            regradeRecordFile(
                root,
                { ...env, SCORED_RECORD: 'records/scored/authoring.json' },
                from,
            ),
        (e: unknown) => e instanceof CommandError && /never over it/.test(e.message),
    );
    assert.throws(
        () => regradeRecordFile(root, { ...env, SCORED_RECORD: 'regraded.json' }, from),
        (e: unknown) =>
            e instanceof CommandError &&
            /SCORED_RECORD must name a \.json file directly in records\/scored\//.test(e.message),
    );
    assert.equal(
        regradeRecordFile(root, { ...env, SCORED_RECORD: 'records/scored/other.json' }, from),
        path.join(root, 'records', 'scored', 'other.json'),
    );
    // The variables it needs, each refused before anything is read.
    for (const [given, pattern] of [
        [{}, /SCORED_FROM must name the authoring record/],
        [
            { SCORED_FROM: 'elsewhere.json' },
            /SCORED_FROM must name a \.json file directly in records\/scored\//,
        ],
        [env, /SCORED_KEPT must name the folders/],
        [
            { ...env, SCORED_KEPT: '/no/such/folder' },
            /SCORED_KEPT names a folder that does not exist/,
        ],
        [{ ...env, SCORED_KEPT: root }, /CK3_GAME_PATH is not set/],
    ] as const) {
        assert.throws(
            () => runRegrade(root, given, () => undefined),
            (e: unknown) => e instanceof CommandError && pattern.test(e.message),
            pattern.source,
        );
    }
});
