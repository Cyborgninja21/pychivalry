/**
 * The capture and the in-game load (docs/PLAN.md items 11.1 and 11.8), prepared and never run on
 * the game: every test here starts a stand-in (`stand-in-game.ts`), in a temporary user folder,
 * under a temporary decisions page. The guard refuses without the owner's word recorded for a
 * launch, before anything is touched; a capture puts the mod list back byte for byte with its
 * time and removes its descriptors, whatever happened, and writes a record with no absolute path;
 * the in-game load grades a result by the lines its log adds that name its files.
 */

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
    existsSync,
    mkdirSync,
    mkdtempSync,
    readdirSync,
    readFileSync,
    rmSync,
    statSync,
    utimesSync,
    writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test, type TestContext } from 'node:test';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { openSpec } from '@pychivalry/core';
import { capture, descriptorName, HELD_MOD_LIST, reachedOf, scrub, scrubbed } from './capture.js';
import {
    LAUNCH_COMMANDS,
    LAUNCH_WORDS,
    launchNaming,
    LaunchRefused,
    ownersWord,
    type LaunchCommand,
} from './guard.js';
import { contentEvents, contentFiles, inGameLoad, inGameLoadGrade } from './in-game-load.js';
import { repoRoot } from '../util.js';

const STAND_IN = fileURLToPath(new URL('./stand-in-game.js', import.meta.url));
const SPEC = path.join(repoRoot(), 'spec');

function scratch(t: TestContext): string {
    const dir = mkdtempSync(path.join(tmpdir(), 'pychivalry-capture-'));
    t.after(() => {
        rmSync(dir, { recursive: true, force: true });
    });
    return dir;
}

/** A user folder, an install, a decisions page with a launch decision, and two mods. */
function setUp(t: TestContext) {
    const root = scratch(t);
    const user = path.join(root, 'user');
    mkdirSync(path.join(user, 'logs'), { recursive: true });
    const list = '{"disabled_dlcs":[],"enabled_mods":["mod/someone_else.mod"]}';
    writeFileSync(path.join(user, 'dlc_load.json'), list);
    // A time with a part under the millisecond, as a real file's has: a capture that wrote the
    // list back and set its time lost it (the first captures, decision 208).
    const then = 1_767_323_045.123_456_7;
    utimesSync(path.join(user, 'dlc_load.json'), then, then);
    const thenNs = statSync(path.join(user, 'dlc_load.json'), { bigint: true }).mtimeNs;
    const install = path.join(root, 'install');
    mkdirSync(path.join(install, 'launcher'), { recursive: true });
    writeFileSync(
        path.join(install, 'launcher', 'launcher-settings.json'),
        '{"rawVersion":"1.21.0.3"}',
    );
    const decisions = path.join(root, 'decisions.md');
    writeFileSync(
        decisions,
        [
            "| 1 | 2026-01-01 | Step 11 | On the owner's word, step 11 starts without launching the game. |",
            `| 2 | 2026-01-02 | Game launch | On the owner's word, ${LAUNCH_WORDS}: the captures of item 11.1, \`task game:capture-log\` with \`PYCHIVALRY_OWNERS_WORD=decision 2\`; not the in-game load, \`task scored:in-game-load\`. |`,
            `| 3 | 2026-01-02 | Game launches | The guard asks for ${LAUNCH_WORDS}, \`task game:capture-log\` with \`PYCHIVALRY_OWNERS_WORD=decision 3\`. |`,
            `| 4 | 2026-01-02 | Game launch | The guard asks for ${LAUNCH_WORDS}, \`task game:capture-log\` with \`PYCHIVALRY_OWNERS_WORD=decision 4\`. |`,
            `| 5 | 2026-01-02 | Game launch | On the owner's word, ${LAUNCH_WORDS}: the in-game load, \`task scored:in-game-load\` with \`PYCHIVALRY_OWNERS_WORD=decision 5\`. |`,
            `| 6 | 2026-01-02 | Game launch | On the owner's word, ${LAUNCH_WORDS}: \`task game:capture-log\` with \`PYCHIVALRY_OWNERS_WORD=decision 2\`. |`,
            `| 7 | 2026-01-02 | Game launch | On the owner's word, ${LAUNCH_WORDS}: the captures. |`,
            '',
        ].join('\n'),
    );
    const mod = (name: string, text: string): string => {
        const dir = path.join(root, 'mods', name);
        mkdirSync(path.join(dir, 'events'), { recursive: true });
        writeFileSync(path.join(dir, 'descriptor.mod'), `name="${name}"\n`);
        writeFileSync(path.join(dir, 'events', 'a.txt'), text);
        return dir;
    };
    const base = mod('base', 'namespace = a\n');
    const result = path.join(root, 'mods', 'result');
    mkdirSync(path.join(result, 'events'), { recursive: true });
    writeFileSync(path.join(result, 'descriptor.mod'), 'name="result"\n');
    writeFileSync(path.join(result, 'events', 'a.txt'), 'namespace = a\n');
    writeFileSync(
        path.join(result, 'events', 'b.txt'),
        'a.1 = { trigger = { stand_in_defect = yes } }\n',
    );
    return {
        root,
        user,
        install,
        decisions,
        base,
        result,
        list,
        thenNs,
        start: { command: process.execPath, args: [STAND_IN, user] },
    };
}

test("the guard: no launch without a decision recording the owner's word for one", (t) => {
    const s = setUp(t);
    for (const command of LAUNCH_COMMANDS) {
        assert.throws(() => ownersWord(undefined, s.decisions, command), LaunchRefused);
        assert.throws(() => ownersWord('', s.decisions, command), /set PYCHIVALRY_OWNERS_WORD/);
        assert.throws(() => ownersWord('yes', s.decisions, command), /must be "decision <n>"/);
        assert.throws(() => ownersWord('decision 9', s.decisions, command), /has no decision 9/);
        assert.throws(
            () => ownersWord('decision 1', s.decisions, command),
            /does not record the owner's word for a launch/,
        );
        // A row that only quotes the words, of another area or not the owner's word, lets
        // nothing run, though it names the command.
        assert.throws(() => ownersWord('decision 3', s.decisions, command), /does not record/);
        assert.throws(() => ownersWord('decision 4', s.decisions, command), /does not record/);
        // A launch row that names a command with another row's number, or names none, lets
        // nothing run.
        for (const n of [6, 7]) {
            assert.throws(
                () => ownersWord(`decision ${String(n)}`, s.decisions, command),
                new RegExp(`records the owner's word for a launch, but not of task ${command}`),
            );
        }
        // The repository's own page: decision 194 is the word to start step 11 without a launch,
        // decision 199 the guard's own description; neither lets a launch run.
        for (const n of [194, 199]) {
            assert.throws(
                () =>
                    ownersWord(
                        `decision ${String(n)}`,
                        path.join(repoRoot(), 'docs', 'decisions.md'),
                        command,
                    ),
                /does not record/,
            );
        }
    }
});

test('the guard: a launch command starts only on a Game launch row that names it with that row', (t) => {
    // Decision 205: a row lets start the commands it names as `task <command>` with
    // `PYCHIVALRY_OWNERS_WORD=decision <its number>`, and no other; a row that mentions another
    // command to leave it out (row 2 names the in-game load's task) does not let it start.
    const s = setUp(t);
    assert.deepEqual(ownersWord('decision 2', s.decisions, 'game:capture-log'), {
        decision: 2,
        row: readFileSync(s.decisions, 'utf8').split('\n')[1],
        command: 'game:capture-log',
    });
    assert.throws(
        () => ownersWord('decision 2', s.decisions, 'scored:in-game-load'),
        /records the owner's word for a launch, but not of task scored:in-game-load: a decision lets a command start only when it names it as `task scored:in-game-load` with `PYCHIVALRY_OWNERS_WORD=decision 2`/,
    );
    assert.equal(ownersWord('decision 5', s.decisions, 'scored:in-game-load').decision, 5);
    assert.throws(
        () => ownersWord('decision 5', s.decisions, 'game:capture-log'),
        /but not of task game:capture-log/,
    );
    assert.equal(
        launchNaming('game:capture-log', 200),
        '`task game:capture-log` with `PYCHIVALRY_OWNERS_WORD=decision 200`',
    );
    assert.deepEqual([...LAUNCH_COMMANDS], ['game:capture-log', 'scored:in-game-load']);
});

test("the guard lets the eight captures of item 11.1 run on the owner's word of decision 200, and nothing else", () => {
    // The owner's word of 2026-11-27: decision 200 records it for the eight captures of item 11.1
    // on the analysis machine, written so the guard accepts it for `task game:capture-log`, the
    // command it names (decision 205), and refuses it for `task scored:in-game-load`; rows 194 and
    // 199 still let nothing run. What else the row covers is held here.
    const page = path.join(repoRoot(), 'docs', 'decisions.md');
    const word = ownersWord('decision 200', page, 'game:capture-log');
    assert.equal(word.decision, 200);
    assert.equal(word.command, 'game:capture-log');
    assert.throws(
        () => ownersWord('decision 200', page, 'scored:in-game-load'),
        /records the owner's word for a launch, but not of task scored:in-game-load/,
    );
    assert.match(word.row, /^\| 200 \| 2026-11-27 \| Game launch \| On the owner's word, /);
    assert.ok(word.row.includes(LAUNCH_WORDS), "the guard's exact words");
    for (const named of [
        'the base game alone',
        'the base game with `-debug_mode`',
        'the planted-defect mod',
        '`balance-of-power-ui`',
        '`divine-intervention`',
        '`elf-destiny`',
        '`rice`',
        '`viet-events`',
    ]) {
        assert.ok(word.row.includes(named), `decision 200 names ${named}`);
    }
    assert.match(word.row, /these eight launches only/);
    assert.match(word.row, /not the in-game load of item 11\.8/);
    for (const command of LAUNCH_COMMANDS) {
        for (const n of [194, 199]) {
            assert.throws(
                () => ownersWord(`decision ${String(n)}`, page, command),
                /does not record/,
            );
        }
    }
});

/** The rows of the repository's page that let `command` start. */
function launchRows(page: string, command: LaunchCommand): string[] {
    return readFileSync(page, 'utf8')
        .split(/\r?\n/)
        .map((line) => /^\| (\d+) \|/.exec(line)?.[1])
        .filter((n): n is string => n !== undefined)
        .filter((n) => {
            try {
                ownersWord(`decision ${n}`, page, command);
                return true;
            } catch (err) {
                if (err instanceof LaunchRefused) {
                    return false;
                }
                throw err;
            }
        });
}

test("the owner's word of 2026-11-28: decision 211 starts the ninth capture alone, decision 212 the in-game load alone", () => {
    // Three more launches on the analysis machine: one capture (decision 211) and the two
    // captures of one in-game load (decision 212), each row written so the guard accepts it for
    // exactly its own command, with its own number, and refuses it for the other.
    const page = path.join(repoRoot(), 'docs', 'decisions.md');
    const ninth = ownersWord('decision 211', page, 'game:capture-log');
    assert.equal(ninth.decision, 211);
    assert.match(ninth.row, /^\| 211 \| 2026-11-28 \| Game launch \| On the owner's word, /);
    assert.ok(ninth.row.includes(LAUNCH_WORDS));
    assert.ok(ninth.row.includes(launchNaming('game:capture-log', 211)));
    assert.throws(
        () => ownersWord('decision 211', page, 'scored:in-game-load'),
        /records the owner's word for a launch, but not of task scored:in-game-load/,
    );
    for (const named of [
        'for one launch only',
        '`fixtures/defects/mod-unflooded/`',
        'with `-debug_mode`',
        'only its flooding `triggered_desc` defect taken out',
        'It covers that one launch and nothing else',
        'not the in-game load of item 11.8',
    ]) {
        assert.ok(ninth.row.includes(named), `decision 211 says ${named}`);
    }
    const load = ownersWord('decision 212', page, 'scored:in-game-load');
    assert.equal(load.decision, 212);
    assert.match(load.row, /^\| 212 \| 2026-11-28 \| Game launch \| On the owner's word, /);
    assert.ok(load.row.includes(LAUNCH_WORDS));
    assert.ok(load.row.includes(launchNaming('scored:in-game-load', 212)));
    assert.throws(
        () => ownersWord('decision 212', page, 'game:capture-log'),
        /records the owner's word for a launch, but not of task game:capture-log/,
    );
    for (const named of [
        'for two launches only',
        '`fixtures/requests/in-game-load/event-envoy-chain-1/base/` (`SCORED_BASE`)',
        '`fixtures/requests/in-game-load/event-envoy-chain-1/result/` (`SCORED_RESULT`)',
        'trial 1 of the expert request `event-envoy-chain`',
        'It covers those two launches and nothing else',
    ]) {
        assert.ok(load.row.includes(named), `decision 212 says ${named}`);
    }
    // The earlier rows keep their verdicts: decision 200 the eight captures, refused for the
    // in-game load; decisions 194 and 199 refused for both.
    assert.equal(ownersWord('decision 200', page, 'game:capture-log').decision, 200);
    assert.throws(
        () => ownersWord('decision 200', page, 'scored:in-game-load'),
        /but not of task scored:in-game-load/,
    );
    for (const command of LAUNCH_COMMANDS) {
        for (const n of [194, 199]) {
            assert.throws(
                () => ownersWord(`decision ${String(n)}`, page, command),
                /does not record/,
            );
        }
    }
    // No other row of the page lets a launch run: decisions 200, 211 and 223 the captures,
    // decision 212 the in-game load.
    assert.deepEqual(launchRows(page, 'game:capture-log'), ['200', '211', '223']);
    assert.deepEqual(launchRows(page, 'scored:in-game-load'), ['212']);
});

test("the owner's word of 2026-12-10: decision 223 starts the scripted-effect capture alone", () => {
    // One capture of a mod whose only fault is a negative add_gold in a scripted effect's body.
    const page = path.join(repoRoot(), 'docs', 'decisions.md');
    const word = ownersWord('decision 223', page, 'game:capture-log');
    assert.equal(word.decision, 223);
    assert.match(word.row, /^\| 223 \| 2026-12-10 \| Game launch \| On the owner's word, /);
    assert.ok(word.row.includes(LAUNCH_WORDS));
    assert.ok(word.row.includes(launchNaming('game:capture-log', 223)));
    assert.throws(
        () => ownersWord('decision 223', page, 'scored:in-game-load'),
        /records the owner's word for a launch, but not of task scored:in-game-load/,
    );
    for (const named of [
        'for one launch only',
        '`fixtures/defects/mod-scripted-gold/`',
        'with `-debug_mode`',
        'It covers that one launch and nothing else',
        'not the in-game load of item 11.8',
    ]) {
        assert.ok(word.row.includes(named), `decision 223 says ${named}`);
    }
    // The folder it names exists, with the descriptor name the row gives.
    assert.match(
        readFileSync(
            path.join(repoRoot(), 'fixtures', 'defects', 'mod-scripted-gold', 'descriptor.mod'),
            'utf8',
        ),
        /^name="Fixture: negative add_gold in a scripted effect"$/m,
    );
    assert.ok(word.row.includes('`Fixture: negative add_gold in a scripted effect`'));
});

test('a refused capture touches nothing: no mod list written, no descriptor, no folder', async (t) => {
    const s = setUp(t);
    const out = path.join(s.root, 'out');
    await assert.rejects(
        capture({
            ownersWord: 'decision 1',
            command: 'game:capture-log',
            decisionsFile: s.decisions,
            installDir: s.install,
            start: s.start,
            options: [],
            userDir: s.user,
            mods: [s.result],
            outDir: out,
        }),
        LaunchRefused,
    );
    assert.equal(readFileSync(path.join(s.user, 'dlc_load.json'), 'utf8'), s.list);
    assert.deepEqual(readdirSync(s.user).sort(), ['dlc_load.json', 'logs']);
    assert.ok(!readdirSync(s.root).includes('out'));
});

test('a capture: the mod list set, the game started, quiet logs awaited, stopped, the list put back', async (t) => {
    const s = setUp(t);
    const out = path.join(s.root, 'out');
    const record = await capture({
        ownersWord: 'decision 2',
        command: 'game:capture-log',
        decisionsFile: s.decisions,
        installDir: s.install,
        start: s.start,
        options: ['-debug_mode'],
        userDir: s.user,
        mods: [s.result],
        outDir: out,
        quietSeconds: 1,
        pollMs: 100,
        crashQuietSeconds: 0.3,
    });
    assert.equal(record.ended, 'quiet');
    assert.equal(record.game.build, '1.21.0.3');
    assert.deepEqual(record.options, ['-debug_mode']);
    assert.deepEqual(record.mods, [{ name: 'result', descriptor: `mod/${descriptorName(0)}` }]);
    assert.deepEqual(record.owners_word, { decision: 2, command: 'game:capture-log' });
    assert.deepEqual(record.dlc_load.restored && record.dlc_load.identical, true);
    assert.equal(record.dlc_load.time_identical, true);
    assert.equal(record.descriptors_removed, true);
    assert.equal(record.capture_format, 4);
    assert.deepEqual(
        record.logs.map((l) => [l.name, l.lines]),
        [
            ['debug.log', 4],
            ['error.log', 1],
        ],
    );
    // How far loading got, from the kept debug.log: its last entry, and its last Loaded entry
    // (decision 216). No crash report was written.
    assert.deepEqual(record.reached, {
        log: 'debug.log',
        last_entry: {
            line: 4,
            text: '[00:00:00][D][main.cpp:853]: Total startup duration: 0.1 seconds',
        },
        last_loaded: {
            line: 3,
            text: "[00:00:00][D][jomini_eventmanager.cpp:621]: Loaded [1] events from 'events/b.txt' ",
        },
    });
    assert.deepEqual(record.crashes, []);
    assert.ok(!existsSync(path.join(out, 'crashes')));
    // What the scrubber wrote in each log, every folder given listed: the stand-in's debug.log
    // names the user's folder once; its error.log names a file inside the mod, not a folder.
    assert.deepEqual(
        record.logs.map((l) => [l.name, l.replaced]),
        [
            ['debug.log', { '<user dir>': 1, '<game dir>': 0, '<mod 0>': 0 }],
            ['error.log', { '<user dir>': 0, '<game dir>': 0, '<mod 0>': 0 }],
        ],
    );
    assert.match(
        readFileSync(path.join(out, 'logs', 'error.log'), 'utf8'),
        /in file: "events\/b\.txt"/,
    );
    // The mod list back, byte for byte and with its time to the nanosecond; nothing left beside
    // it, no descriptor left.
    assert.equal(readFileSync(path.join(s.user, 'dlc_load.json'), 'utf8'), s.list);
    assert.equal(statSync(path.join(s.user, 'dlc_load.json'), { bigint: true }).mtimeNs, s.thenNs);
    assert.ok(!existsSync(path.join(s.user, HELD_MOD_LIST)));
    assert.deepEqual(readdirSync(path.join(s.user, 'mod')), []);
    // The record and the logs kept name no folder of this machine.
    const text = readFileSync(path.join(out, 'capture.json'), 'utf8');
    assert.ok(!text.includes(s.root), 'no absolute path in the record');
    const debug = readFileSync(path.join(out, 'logs', 'debug.log'), 'utf8');
    assert.ok(!debug.includes(s.root), debug);
    assert.match(debug, /reading <user dir>[\\/]dlc_load\.json/);
});

test('a game that ends by itself ends the wait; a descriptor of the same name already there is refused', async (t) => {
    const s = setUp(t);
    const record = await capture({
        ownersWord: 'decision 2',
        command: 'game:capture-log',
        decisionsFile: s.decisions,
        installDir: s.install,
        start: s.start,
        options: ['--exit'],
        userDir: s.user,
        mods: [s.base],
        outDir: path.join(s.root, 'out'),
        quietSeconds: 30,
        pollMs: 100,
        crashQuietSeconds: 0.3,
    });
    assert.equal(record.ended, 'exited');
    assert.equal(record.exit_code, 0);
    mkdirSync(path.join(s.user, 'mod'), { recursive: true });
    writeFileSync(path.join(s.user, 'mod', descriptorName(0)), 'theirs');
    await assert.rejects(
        capture({
            ownersWord: 'decision 2',
            command: 'game:capture-log',
            decisionsFile: s.decisions,
            installDir: s.install,
            start: s.start,
            options: [],
            userDir: s.user,
            mods: [s.base],
            outDir: path.join(s.root, 'out-2'),
        }),
        /already holds/,
    );
    assert.equal(readFileSync(path.join(s.user, 'mod', descriptorName(0)), 'utf8'), 'theirs');
    // An earlier capture's held mod list beside the user's: refused, neither touched.
    rmSync(path.join(s.user, 'mod', descriptorName(0)));
    writeFileSync(path.join(s.user, HELD_MOD_LIST), 'held');
    await assert.rejects(
        capture({
            ownersWord: 'decision 2',
            command: 'game:capture-log',
            decisionsFile: s.decisions,
            installDir: s.install,
            start: s.start,
            options: [],
            userDir: s.user,
            mods: [s.base],
            outDir: path.join(s.root, 'out-3'),
        }),
        /already holds dlc_load\.json\.pychivalry-capture/,
    );
    assert.equal(readFileSync(path.join(s.user, HELD_MOD_LIST), 'utf8'), 'held');
    assert.equal(readFileSync(path.join(s.user, 'dlc_load.json'), 'utf8'), s.list);
});

test('a game that crashes: its crash report kept, text scrubbed, the dump marked binary, an earlier report left out', async (t) => {
    // Decision 216: the capture keeps any crash report the game writes during it (the user's
    // crashes/ folder, as the 1.21.0.3 crash reporter writes one) and records how far loading got.
    const s = setUp(t);
    const earlier = path.join(s.user, 'crashes', 'ck3_old');
    mkdirSync(earlier, { recursive: true });
    writeFileSync(path.join(earlier, 'exception.txt'), 'an earlier crash\r\n');
    const out = path.join(s.root, 'out');
    const record = await capture({
        ownersWord: 'decision 2',
        command: 'game:capture-log',
        decisionsFile: s.decisions,
        installDir: s.install,
        start: s.start,
        options: ['--crash'],
        userDir: s.user,
        mods: [s.base],
        outDir: out,
        quietSeconds: 30,
        pollMs: 100,
        crashQuietSeconds: 0.3,
    });
    assert.equal(record.ended, 'exited');
    assert.equal(record.exit_code, 1);
    assert.deepEqual(
        record.crashes.map((c) => [c.name, c.files.map((f) => [f.path, f.binary])]),
        [
            [
                'ck3_0',
                [
                    ['dumps/minidump.dmp', true],
                    ['exception.txt', false],
                    ['meta.yml', false],
                ],
            ],
        ],
    );
    const exception = record.crashes[0]?.files.find((f) => f.path === 'exception.txt');
    assert.deepEqual(exception?.replaced, {
        '<user dir>': 1,
        '<game dir>': 0,
        '<mod 0>': 0,
    });
    const kept = path.join(out, 'crashes', 'ck3_0');
    assert.equal(
        readFileSync(path.join(kept, 'exception.txt'), 'utf8'),
        'Application: stand-in\r\nUnhandled exception while reading <user dir>' +
            `${path.sep}mod\r\n`,
    );
    // The dump as it was, its SHA-256 recorded; an earlier crash report not copied; the game's own
    // folder left where it wrote it.
    const dump = readFileSync(path.join(kept, 'dumps', 'minidump.dmp'));
    assert.deepEqual([...dump], [0x4d, 0x44, 0x4d, 0x50, 0x00, 0x01, 0x02, 0x00]);
    assert.equal(
        record.crashes[0]?.files.find((f) => f.binary)?.sha256,
        createHash('sha256').update(dump).digest('hex'),
    );
    assert.ok(!existsSync(path.join(out, 'crashes', 'ck3_old')));
    assert.ok(existsSync(path.join(s.user, 'crashes', 'ck3_0', 'exception.txt')));
    // How far it got: the stand-in loaded its one events file before it crashed.
    assert.equal(
        record.reached?.last_loaded?.text,
        "[00:00:00][D][jomini_eventmanager.cpp:621]: Loaded [1] events from 'events/a.txt' ",
    );
    const text = readFileSync(path.join(out, 'capture.json'), 'utf8');
    assert.ok(!text.includes(s.root), 'no absolute path in the record');
    assert.equal(readFileSync(path.join(s.user, 'dlc_load.json'), 'utf8'), s.list);
});

test('how far loading got: the last entry of debug.log and its last Loaded entry', () => {
    assert.equal(reachedOf(Buffer.from('')), null);
    assert.equal(reachedOf(Buffer.from('no prefixed line\r\n')), null);
    const log = Buffer.from(
        [
            "[16:45:19][D][jomini_eventmanager.cpp:621]: Loaded [152] events from 'events/a.txt' ",
            '[16:45:19][E][pdx_persistent_reader.cpp:216]: Error: "Unknown effect: x, near line: 2"',
            '  a further line',
            "[16:45:19][D][jomini_eventmanager.cpp:621]: Loaded [133] events from 'events/b.txt' ",
            '',
        ].join('\r\n'),
    );
    assert.deepEqual(reachedOf(log), {
        log: 'debug.log',
        last_entry: {
            line: 4,
            text: "[16:45:19][D][jomini_eventmanager.cpp:621]: Loaded [133] events from 'events/b.txt' ",
        },
        last_loaded: {
            line: 4,
            text: "[16:45:19][D][jomini_eventmanager.cpp:621]: Loaded [133] events from 'events/b.txt' ",
        },
    });
});

test("how far loading got, read from the eight captures' debug.logs: rice's game ended while loading its events", () => {
    // The motivating case of decision 216: rice's game ended by itself, exit code 1, and no line
    // of its logs says why; its debug.log shows how far it got. The planted capture's logs went
    // quiet before the main menu, the others reached it.
    const captured = path.join(repoRoot(), 'fixtures', 'logs', 'captured');
    const debugOf = (name: string): Buffer => {
        const plain = path.join(captured, name, 'logs', 'debug.log');
        return existsSync(plain) ? readFileSync(plain) : gunzipSync(readFileSync(`${plain}.gz`));
    };
    const at = (name: string): [number, string, number | null, string | null] => {
        const r = reachedOf(debugOf(name));
        assert.ok(r !== null, name);
        const message = (e: { text: string }): string =>
            e.text.replace(/^\[[^\]]*\](\[[^\]]*\])*: /, '');
        return [
            r.last_entry.line,
            message(r.last_entry),
            r.last_loaded?.line ?? null,
            r.last_loaded === null ? null : message(r.last_loaded),
        ];
    };
    assert.deepEqual(at('corpus-rice'), [
        4096,
        "Loaded [133] events from 'events/RICE_north_atlantic_events.txt' ",
        4096,
        "Loaded [133] events from 'events/RICE_north_atlantic_events.txt' ",
    ]);
    assert.deepEqual(at('planted-defects').slice(2), [
        10588,
        "Loaded [9] events from 'events/single_combat_events.txt' ",
    ]);
    assert.match(
        at('planted-defects')[1],
        /^The body of triggered_desc can only take desc and\/or trigger/,
    );
    assert.deepEqual(at('base-game').slice(0, 2), [
        4506,
        'Held the main menu 1886 ms for the characters, gave up: false',
    ]);
    assert.deepEqual(at('corpus-elf-destiny').slice(0, 2), [
        7892,
        'Requested 4 bookmark portraits',
    ]);
});

test("the in-game load grade: a result's log may add no line naming its files", (t) => {
    const s = setUp(t);
    const spec = openSpec(SPEC);
    assert.deepEqual(contentFiles(s.base, s.result), ['events/b.txt']);
    const without = Buffer.from(
        'Error: "Unknown trigger \'x\'" in file: "events/a.txt" near line: 1\n',
    );
    const added = Buffer.concat([
        without,
        Buffer.from(
            'Error: "Unknown trigger \'stand_in_defect\'" in file: "events\\B.txt" near line: 1\r\n',
        ),
    ]);
    const failed = inGameLoadGrade(spec, without, added, ['events/b.txt']);
    assert.equal(failed.held, false);
    assert.deepEqual(failed.counts, [{ file: 'events/b.txt', without: 0, with: 1, added: 1 }]);
    assert.deepEqual(failed.added[0]?.messages, ['error_X_in_file_X_near_line_X']);
    assert.equal(failed.added[0].line, 2);
    // A file named as often without the content adds nothing.
    assert.equal(inGameLoadGrade(spec, without, without, ['events/a.txt']).held, true);
});

test("the in-game load grade: a result's log may add no line naming its events (decision 230)", (t) => {
    const s = setUp(t);
    const spec = openSpec(SPEC);
    writeFileSync(path.join(s.result, 'events', 'b.txt'), 'namespace = b\nb.1 = { }\nb.2 = { }\n');
    const events = contentEvents(spec, s.result, ['events/b.txt']);
    assert.deepEqual(events, ['b.1', 'b.2']);
    const without = Buffer.from('[jomini_eventmanager.cpp:369]: Event b.10 is orphaned\n');
    const orphaned = Buffer.concat([
        without,
        Buffer.from('[jomini_eventmanager.cpp:369]: Event b.1 is orphaned\r\n'),
        Buffer.from('[x.cpp:1]: Event xb.2 and b.2a and b.2.1 are other names\n'),
    ]);
    const failed = inGameLoadGrade(
        spec,
        without,
        orphaned,
        ['events/b.txt'],
        undefined,
        undefined,
        events,
    );
    assert.equal(failed.held, false);
    assert.deepEqual(failed.counts, [{ file: 'events/b.txt', without: 0, with: 0, added: 0 }]);
    assert.deepEqual(failed.event_counts, [
        { event: 'b.1', without: 0, with: 1, added: 1 },
        { event: 'b.2', without: 0, with: 0, added: 0 },
    ]);
    assert.deepEqual(
        failed.added.map((l) => [l.event, l.line]),
        [['b.1', 2]],
    );
    // Without the events, the same logs grade as the files alone do.
    assert.equal(inGameLoadGrade(spec, without, orphaned, ['events/b.txt']).held, true);
});

test('the in-game load end to end on the stand-in: two captures, the grade', async (t) => {
    const s = setUp(t);
    const options = {
        ownersWord: 'decision 5',
        decisionsFile: s.decisions,
        specDir: SPEC,
        installDir: s.install,
        start: s.start,
        options: [],
        userDir: s.user,
        baseDir: s.base,
        quietSeconds: 1,
        pollMs: 100,
        crashQuietSeconds: 0.3,
    };
    const bad = await inGameLoad({
        ...options,
        resultDir: s.result,
        outDir: path.join(s.root, 'bad'),
    });
    assert.equal(bad.grade.held, false);
    assert.deepEqual(bad.grade.files, ['events/b.txt']);
    // Both captures ran on the in-game load's own decision, as its command (decision 205).
    for (const record of [bad.without, bad.with]) {
        assert.deepEqual(record.owners_word, { decision: 5, command: 'scored:in-game-load' });
    }
    writeFileSync(path.join(s.result, 'events', 'b.txt'), 'a.1 = { }\n');
    const good = await inGameLoad({
        ...options,
        resultDir: s.result,
        outDir: path.join(s.root, 'good'),
    });
    assert.equal(good.grade.held, true);
    assert.equal(good.grade.loaded, true);
    // The event manager's line for the content's events file, in the result's debug.log.
    assert.deepEqual(good.grade.events_loaded, [{ file: 'events/b.txt', line: 3 }]);
    // The grade written for the harness to bring home, with both launches summed up, no path.
    const written = readFileSync(path.join(s.root, 'good', 'grade.json'), 'utf8');
    assert.ok(!written.includes(s.root));
    const graded = JSON.parse(written) as {
        owners_word: { decision: number; command: string };
        without: { mods: string[]; ended: string };
        with: { mods: string[]; ended: string; crashes: string[] };
        grade: { held: boolean };
    };
    assert.deepEqual(graded.owners_word, { decision: 5, command: 'scored:in-game-load' });
    assert.deepEqual(
        [graded.without.mods, graded.with.mods, graded.with.crashes, graded.grade.held],
        [['base'], ['result'], [], true],
    );
    // A result whose launch crashes adds no line, having stopped: the grade does not hold on it
    // (decision 216).
    writeFileSync(path.join(s.result, 'events', 'b.txt'), 'a.1 = { } # stand_in_crash\n');
    const crashed = await inGameLoad({
        ...options,
        resultDir: s.result,
        outDir: path.join(s.root, 'crashed'),
    });
    assert.deepEqual(crashed.grade.added, []);
    assert.equal(crashed.grade.loaded, false);
    assert.equal(crashed.grade.held, false);
    assert.equal(crashed.without.crashes.length, 0);
    assert.equal(crashed.with.crashes.length, 1);
    await assert.rejects(
        inGameLoad({
            ...options,
            ownersWord: undefined,
            resultDir: s.result,
            outDir: path.join(s.root, 'no'),
        }),
        LaunchRefused,
    );
    // The captures' decision does not name the in-game load: refused before anything is touched.
    await assert.rejects(
        inGameLoad({
            ...options,
            ownersWord: 'decision 2',
            resultDir: s.result,
            outDir: path.join(s.root, 'not-its-decision'),
        }),
        /but not of task scored:in-game-load/,
    );
    assert.ok(!readdirSync(s.root).includes('not-its-decision'));
    assert.equal(readFileSync(path.join(s.user, 'dlc_load.json'), 'utf8'), s.list);
});

test("the tools refuse both launch commands without the owner's word for them, before reading anything else", (t) => {
    const s = setUp(t);
    const cli = fileURLToPath(new URL('../cli.js', import.meta.url));
    for (const [group, command] of [
        ['game', 'capture-log'],
        ['scored', 'in-game-load'],
    ] as const) {
        // Decisions 200 and 211, the repository's words for captures, do not name the in-game
        // load; decision 212, its word for the in-game load, does not name the capture.
        const words =
            group === 'scored'
                ? [undefined, 'decision 194', 'decision 199', 'decision 200', 'decision 211']
                : [undefined, 'decision 194', 'decision 199', 'decision 212'];
        for (const word of words) {
            const env: Record<string, string | undefined> = {
                ...process.env,
                PYCHIVALRY_OWNERS_WORD: undefined,
                CK3_INSTALL_PATH: s.install,
                CK3_USER_PATH: s.user,
                CAPTURE_OUT: path.join(s.root, 'out'),
            };
            if (word !== undefined) {
                env['PYCHIVALRY_OWNERS_WORD'] = word;
            }
            const r = spawnSync(process.execPath, [cli, group, command], { encoding: 'utf8', env });
            assert.equal(r.status, 2, r.stderr);
            assert.match(
                r.stderr,
                word === undefined
                    ? /no launch without the owner's word/
                    : word === 'decision 200' || word === 'decision 211'
                      ? new RegExp(
                            `${word} records the owner's word for a launch, but not of task scored:in-game-load`,
                        )
                      : word === 'decision 212'
                        ? /decision 212 records the owner's word for a launch, but not of task game:capture-log/
                        : /does not record/,
            );
        }
    }
    assert.equal(readFileSync(path.join(s.user, 'dlc_load.json'), 'utf8'), s.list);
    assert.ok(!readdirSync(s.root).includes('out'));
});

test('a log kept names no folder of this machine: each written as its placeholder, any separator, any case', () => {
    const out = scrubbed(
        Buffer.from(
            'C:\\Users\\Someone\\Documents\\x.txt and c:/users/someone/mods/a/events/b.txt\n',
        ),
        [
            ['C:\\Users\\Someone\\Documents', '<user dir>'],
            ['C:\\Users\\Someone\\mods\\a', '<mod 0>'],
            ['C:\\Users\\Someone', '<home>'],
        ],
    ).toString('latin1');
    assert.equal(out, '<user dir>\\x.txt and <mod 0>/events/b.txt\n');
});

test('the scrubber lists what it replaced: each folder given by its placeholder, with its count', () => {
    // Decision 202: the logs kept may be committed after a check of each file, which starts from
    // what the scrubber took out of it.
    const { bytes, replaced } = scrub(
        Buffer.from(
            [
                'C:\\Users\\Someone\\Documents\\x.txt',
                'c:/users/someone/documents/y.txt',
                'C:\\USERS\\SOMEONE\\mods\\a\\events\\b.txt',
                'C:\\Users\\Someone\\AppData\\z.txt',
                'D:\\Games\\elsewhere.txt',
                '',
            ].join('\r\n'),
        ),
        [
            ['C:\\Users\\Someone\\Documents', '<user dir>'],
            ['C:\\Program Files\\Game', '<game dir>'],
            ['C:\\Users\\Someone\\mods\\a', '<mod 0>'],
            ['', '<mod 1>'],
            ['C:\\Users\\Someone', '<home>'],
        ],
    );
    assert.equal(
        bytes.toString('latin1'),
        [
            '<user dir>\\x.txt',
            '<user dir>/y.txt',
            '<mod 0>\\events\\b.txt',
            '<home>\\AppData\\z.txt',
            'D:\\Games\\elsewhere.txt',
            '',
        ].join('\r\n'),
    );
    // In the order given; a folder never found counts 0; a folder not given is not listed. A path
    // of no folder given is left as it is, and so is not counted: the check before committing is
    // what finds it.
    assert.deepEqual(Object.entries(replaced), [
        ['<user dir>', 2],
        ['<game dir>', 0],
        ['<mod 0>', 1],
        ['<home>', 1],
    ]);
    // The bytes the record's SHA-256 is of are those scrubbed alone.
    assert.deepEqual(
        scrubbed(Buffer.from('C:\\Users\\Someone\\x'), [['C:\\Users\\Someone', '<home>']]),
        Buffer.from('<home>\\x'),
    );
});
