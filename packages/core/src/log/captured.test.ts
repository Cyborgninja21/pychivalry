/**
 * The matcher on the game's real logs: the eight captures of item 11.1 (docs/decisions.md,
 * decision 200), committed in `fixtures/logs/captured/` (decision 202; fixtures/logs/README.md).
 * Every test here reads a real log. They hold what docs/game-log.md says the logs show (the line
 * prefix, one entry over several lines, the line breaks, what debug mode adds), each capture's
 * figures (entries matched, ambiguous and listed as unmatched: the unmatched count of "Done when"
 * 1 of step 11), and which planted defects of `fixtures/defects/` the game reported at load
 * (MVP.md, open question 2), each tied to its file and line over the planted mod and its game stub.
 */

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { gunzipSync } from 'node:zlib';
import { openWorkspace } from '../check/workspace.js';
import { committedSpec, REPO_ROOT } from '../spec/testing.js';
import { analyzeLog, type LogReport } from './analyze.js';
import { GAME_LINE_PREFIX } from './matcher.js';

const spec = committedSpec();
const CAPTURED = path.join(REPO_ROOT, 'fixtures', 'logs', 'captured');

/**
 * The planted-defect mod and its manifest as the planted capture loaded them, at the capture's
 * commit: the log's lines are that mod's (fixtures/logs/README.md, "The mods as loaded").
 */
const LOADED = path.join(REPO_ROOT, 'fixtures', 'logs', 'loaded', 'planted-defects');

/** The eight captures, in the order decision 200 names them. */
const CAPTURES = [
    'base-game-no-debug',
    'base-game',
    'planted-defects',
    'corpus-balance-of-power-ui',
    'corpus-divine-intervention',
    'corpus-elf-destiny',
    'corpus-rice',
    'corpus-viet-events',
] as const;

interface CaptureRecord {
    readonly capture_format: number;
    readonly owners_word: { readonly decision: number; readonly command: string };
    readonly game: { readonly build: string; readonly executable_sha256: string };
    readonly options: readonly string[];
    readonly mods: readonly { readonly name: string; readonly descriptor: string }[];
    readonly ended: string;
    readonly seconds: number;
    readonly exit_code: number | null;
    readonly logs: readonly {
        readonly name: string;
        readonly bytes: number;
        readonly sha256: string;
        readonly lines: number;
    }[];
    readonly dlc_load: { readonly restored: boolean; readonly identical: boolean };
    readonly descriptors_removed: boolean;
}

function recordOf(name: string): CaptureRecord {
    return JSON.parse(
        readFileSync(path.join(CAPTURED, name, 'capture.json'), 'utf8'),
    ) as CaptureRecord;
}

/** A log as the capture kept it: committed as it is, or gzipped when larger than 64 KiB. */
function logOf(name: string, log: string): Buffer {
    const plain = path.join(CAPTURED, name, 'logs', log);
    return existsSync(plain) ? readFileSync(plain) : gunzipSync(readFileSync(`${plain}.gz`));
}

test('each captured log is the bytes its capture record names, and the record names no folder', () => {
    for (const name of CAPTURES) {
        const raw = readFileSync(path.join(CAPTURED, name, 'capture.json'), 'utf8');
        assert.doesNotMatch(raw, /[A-Za-z]:[\\/]|"\/|\\\\/, name);
        const record = recordOf(name);
        assert.equal(record.capture_format, 2, name);
        assert.deepEqual(record.owners_word, { decision: 200, command: 'game:capture-log' });
        assert.equal(record.game.build, '1.21.0.3');
        assert.equal(
            record.game.executable_sha256,
            '859f0d380098adcb130eb9d453458222749fcdf6d46126ad0ed99d78f9a0aa28',
        );
        assert.equal(record.logs.length, 16, name);
        assert.ok(record.dlc_load.restored && record.dlc_load.identical, name);
        assert.ok(record.descriptors_removed, name);
        for (const log of record.logs) {
            const bytes = logOf(name, log.name);
            assert.equal(bytes.length, log.bytes, `${name}/${log.name}`);
            assert.equal(
                createHash('sha256').update(bytes).digest('hex'),
                log.sha256,
                `${name}/${log.name}`,
            );
        }
    }
    // How each launch ended: quiet logs, but rice's game ended by itself after 9 seconds.
    assert.deepEqual(
        CAPTURES.map((n) => [n, recordOf(n).ended, recordOf(n).exit_code]),
        CAPTURES.map((n) => [
            n,
            n === 'corpus-rice' ? 'exited' : 'quiet',
            n === 'corpus-rice' ? 1 : null,
        ]),
    );
    assert.deepEqual(recordOf('base-game-no-debug').options, []);
    assert.deepEqual(recordOf('base-game').options, ['-debug_mode']);
});

/** A log's entries: each line the game's prefix opens, with the lines after it that it does not. */
function entriesOf(bytes: Buffer): { lines: string[] }[] {
    const text = bytes.toString('latin1');
    const lines = text.split('\n');
    if (lines[lines.length - 1] === '') {
        lines.pop();
    }
    const out: { lines: string[] }[] = [];
    for (const line of lines) {
        if (GAME_LINE_PREFIX.test(line)) {
            out.push({ lines: [line] });
        } else {
            const last = out[out.length - 1];
            assert.ok(last !== undefined, 'a log starts with an entry');
            last.lines.push(line);
        }
    }
    return out;
}

test("every entry of error.log, game.log and debug.log starts with the game's prefix and ends with its only Windows line break", () => {
    for (const name of CAPTURES) {
        for (const log of ['error.log', 'game.log', 'debug.log']) {
            const bytes = logOf(name, log);
            // ASCII: no byte-order mark, no byte above 127.
            assert.ok(
                bytes.every((b) => b < 0x80),
                `${name}/${log}`,
            );
            for (const entry of entriesOf(bytes)) {
                const ends = entry.lines.map((l) => l.endsWith('\r'));
                assert.deepEqual(
                    ends,
                    entry.lines.map((_, i) => i === entry.lines.length - 1),
                    `${name}/${log}: ${entry.lines[0] ?? ''}`,
                );
            }
        }
    }
    // game.log alone writes a category before the level.
    assert.match(logOf('base-game', 'error.log').toString('latin1'), /^\[\d\d:\d\d:\d\d\]\[E\]\[/);
    assert.match(
        logOf('base-game', 'game.log').toString('latin1'),
        /^\[\d\d:\d\d:\d\d\]\[Clausewitz Error\]\[E\]\[/,
    );
});

test('debug mode adds two lines to debug.log at load and nothing to error.log or game.log', () => {
    const untimed = (name: string, log: string): string[] =>
        logOf(name, log)
            .toString('latin1')
            .split('\n')
            .map((l) => l.replace(/^\[\d\d:\d\d:\d\d\]/, ''));
    assert.deepEqual(untimed('base-game', 'error.log'), untimed('base-game-no-debug', 'error.log'));
    const numbersOut = (l: string): string => l.replace(/\d+(\.\d+)?/g, 'N');
    for (const log of ['game.log', 'debug.log']) {
        const a = untimed('base-game', log).map(numbersOut);
        const b = untimed('base-game-no-debug', log).map(numbersOut);
        const onlyDebug = a.filter((l) => !b.includes(l));
        const onlyPlain = b.filter((l) => !a.includes(l));
        // Beside the game's timing (how long the portraits took, whether a download came in).
        const timing = /main menu portraits|legal document/;
        assert.deepEqual(
            onlyDebug.filter((l) => !timing.test(l)).map((l) => l.trim()),
            log === 'debug.log'
                ? [
                      '[D][jomini_game_setup.cpp:N]: Feeding into checksum: BLOCK_MP_AND_IRONMAN',
                      '[D][jomini_game_setup.cpp:N]: Feeding game version into checksum: N.N',
                  ]
                : [],
            log,
        );
        assert.deepEqual(
            onlyPlain.filter((l) => !timing.test(l)),
            [],
            log,
        );
    }
});

/** Each capture's error.log read by the matcher with no index: lines, and entries by outcome. */
const FIGURES: Record<(typeof CAPTURES)[number], [number, number, number, number, number]> = {
    // [lines, empty lines, entries matched, of them ambiguous, entries unmatched]
    'base-game-no-debug': [275, 0, 3, 0, 0],
    'base-game': [275, 0, 3, 0, 0],
    'planted-defects': [100_029, 7, 99_995, 0, 5],
    'corpus-balance-of-power-ui': [303, 4, 3, 0, 24],
    'corpus-divine-intervention': [275, 0, 3, 0, 0],
    'corpus-elf-destiny': [3_515, 1, 431, 10, 2_811],
    'corpus-rice': [132, 0, 112, 0, 12],
    'corpus-viet-events': [271, 1, 7, 0, 1],
};

test("each capture's error.log: every entry a message or listed as unmatched, the figures game-log.md gives", () => {
    for (const name of CAPTURES) {
        const bytes = logOf(name, 'error.log');
        const report = analyzeLog({ spec, index: null, log: bytes });
        const t = report.totals;
        assert.deepEqual(
            [report.lines.total, report.lines.empty, t.matched, t.ambiguous, t.unmatched],
            FIGURES[name],
            name,
        );
        // Every entry is one or the other.
        assert.equal(t.matched + t.unmatched, entriesOf(bytes).length, name);
        assert.equal(report.lines.not_utf8, 0, name);
    }
});

/**
 * "Done when" 1 of step 11 (docs/decisions.md, decision 213): every entry of the eight `error.log`s
 * is tied to a file and line, listed as unmatched, or one of these **55 recognised entries that
 * name no place**: matched to their catalogue message, their values naming nothing a file holds,
 * so no place to tie them to. By capture, each message (its key) with the log lines its entries
 * start on; docs/game-log.md lists the same with why each names no place. That they are not tied
 * needs the base game and the corpus, measured locally (the local test below); that each is the
 * message named, at the line named, holds here with no index.
 */
const NAMING_NO_PLACE: Record<(typeof CAPTURES)[number], readonly [string, readonly number[]][]> = {
    // The game's own settings read against its game rules, `in file: ""`, in every capture that
    // loaded that far.
    'base-game-no-debug': [['error_X_in_file_X_near_line_X', [10, 143]]],
    'base-game': [['error_X_in_file_X_near_line_X', [10, 143]]],
    'planted-defects': [],
    'corpus-balance-of-power-ui': [['error_X_in_file_X_near_line_X', [38, 171]]],
    'corpus-divine-intervention': [['error_X_in_file_X_near_line_X', [10, 143]]],
    'corpus-elf-destiny': [
        // Flags and variables the mod sets and never uses: names the index places nowhere.
        [
            'X_X_is_set_but_is_never_used_note_that_use_in_localization_d',
            [
                3293, 3295, 3296, 3299, 3307, 3318, 3321, 3323, 3324, 3326, 3329, 3398, 3453, 3455,
                3456, 3459, 3467, 3478, 3481, 3483, 3484, 3486, 3489, 3508,
            ],
        ],
        // Game concepts' keys no localization file defines.
        ['key_is_missing_localization_X', [81, 82, 83, 84, 85, 86, 87, 88, 89]],
        // Keys no file defines, the place an activity's name at line 0, no file.
        ['unrecognized_loc_key_X_X', [3256, 3257, 3258, 3259, 3260]],
        ['error_X_in_file_X_near_line_X', [2990, 3123]],
        // A token the base game's own trigger already took: a name no file of the index defines.
        ['attempting_to_register_a_trigger_with_an_already_used_token', [3277, 3437]],
        // A scope chain read as a script value: no name, no file.
        ['cannot_read_X_as_a_script_value', [2983, 2986]],
    ],
    // A texture's path written without its extension: no file of that name.
    'corpus-rice': [['expected_more_data_in_the_texture_mipmaps_than_was_actually', [34]]],
    'corpus-viet-events': [['error_X_in_file_X_near_line_X', [10, 137]]],
};

test('"Done when" 1: the 55 recognised entries that name no place, each its message at its line', () => {
    let all = 0;
    for (const name of CAPTURES) {
        const report = analyzeLog({ spec, index: null, log: logOf(name, 'error.log') });
        for (const [key, lines] of NAMING_NO_PLACE[name]) {
            const at = new Set(
                (report.messages.find((m) => m.key === key)?.occurrences ?? []).map((o) => o.line),
            );
            for (const line of lines) {
                assert.ok(at.has(line), `${name}: ${key} at line ${String(line)}`);
            }
            all += lines.length;
        }
    }
    assert.equal(all, 55);
    // The game's settings read against its game rules: two entries in each of the six captures
    // that loaded that far, their file written empty.
    for (const name of CAPTURES.filter((n) => n !== 'planted-defects' && n !== 'corpus-rice')) {
        const report = analyzeLog({ spec, index: null, log: logOf(name, 'error.log') });
        const lines = NAMING_NO_PLACE[name].find(
            ([k]) => k === 'error_X_in_file_X_near_line_X',
        )?.[1];
        const occurrences = (
            report.messages.find((m) => m.key === 'error_X_in_file_X_near_line_X')?.occurrences ??
            []
        ).filter((o) => lines?.includes(o.line) === true);
        assert.deepEqual(
            occurrences.map((o) => o.values[1]),
            ['', ''],
            name,
        );
    }
});

/** Where a message ties in the mod: `file:line` of each place of each of its lines, from 1. */
function placesOf(report: LogReport, key: string): Set<string> {
    const out = new Set<string>();
    for (const o of report.messages.find((m) => m.key === key)?.occurrences ?? []) {
        for (const t of o.ties) {
            if (t.layer === 'mod') {
                out.add(`${t.file}:${String(t.range.start.line + 1)}`);
            }
        }
    }
    return out;
}

interface Defect {
    readonly code: string;
    readonly file: string;
    readonly line: number;
}

/**
 * The planted defects the game reported at load, by the manifest's code, file and line, with the
 * catalogue message the game reported each in and the line that message is tied to (docs/game-log.md,
 * "Which planted defects the game reports at load").
 */
const REPORTED_AND_TIED: readonly [string, string, number, string, number][] = [
    [
        'structure/event-undeclared-namespace',
        'events/harvest_events.txt',
        110,
        'namespace_X_used_in_event_X_file_X_is_not_defined_in_this_fi',
        110,
    ],
    [
        'localization/missing-key',
        'events/harvest_court_events.txt',
        50,
        'unrecognized_loc_key_X_X',
        50,
    ],
    [
        'localization/unbalanced-brackets',
        'localization/english/harvest_l_english.yml',
        3,
        'loc_key_X_unexpected_extra_at_position_X_file_X',
        3,
    ],
    [
        'names/modifier-outside-use-area',
        'common/culture/traditions/harvest_traditions.txt',
        18,
        'error_X_in_file_X_near_line_X',
        18,
    ],
    ['names/unknown-effect', 'events/harvest_events.txt', 45, 'error_X_in_file_X_near_line_X', 45],
    ['names/unknown-effect', 'events/harvest_events.txt', 39, 'error_X_in_file_X_near_line_X', 39],
    ['names/unknown-link', 'events/harvest_events.txt', 58, 'error_X_in_file_X_near_line_X', 58],
    ['names/unknown-trigger', 'events/harvest_events.txt', 11, 'error_X_in_file_X_near_line_X', 11],
    ['names/unknown-trigger', 'events/harvest_events.txt', 82, 'error_X_in_file_X_near_line_X', 82],
    [
        'scope/link-on-wrong-scope',
        'common/decisions/harvest_decisions.txt',
        15,
        'invalid_scope_types_for_event_target_link_link_X_at_X',
        15,
    ],
    [
        'structure/event-non-character-shown',
        'events/harvest_faith_events.txt',
        4,
        'error_in_event_X_non_character_events_must_be_hidden_or_be_n',
        4,
    ],
    [
        'structure/triggered-desc-other-field',
        'events/harvest_faith_events.txt',
        24,
        'the_body_of_triggered_desc_can_only_take_desc_and_or_trigger',
        24,
    ],
    [
        'syntax/missing-closing-brace',
        'common/scripted_effects/harvest_reward_effects.txt',
        7,
        'missing_closing_bracket_in_X_starting_at_line_X',
        7,
    ],
    // The extra closing brace of the file's last line: a block left open, at the line after.
    [
        'syntax/unexpected-closing-brace',
        'common/scripted_triggers/harvest_triggers.txt',
        19,
        'missing_closing_bracket_in_X_starting_at_line_X',
        20,
    ],
    [
        'syntax/missing-operator',
        'common/script_values/harvest_values.txt',
        2,
        'error_X_in_file_X_near_line_X',
        2,
    ],
    [
        'fields/unknown-field',
        'common/decisions/harvest_decisions.txt',
        5,
        'error_X_in_file_X_near_line_X',
        5,
    ],
];

test('the planted-defect capture: the defects the game reported at load, each tied to its file and line', () => {
    // The mod as the capture loaded it (fixtures/logs/loaded/): the planted mod has been corrected
    // since (decision 214), and the log names the lines it had then.
    const workspace = openWorkspace({
        spec,
        modDir: path.join(LOADED, 'mod'),
        gameDir: path.join(REPO_ROOT, 'fixtures', 'game', 'planted-defects', 'game'),
        cacheDir: null,
    });
    const report = analyzeLog({
        spec,
        index: workspace.index,
        log: logOf('planted-defects', 'error.log'),
    });
    const manifest = JSON.parse(readFileSync(path.join(LOADED, 'manifest.json'), 'utf8')) as {
        defects: Defect[];
    };
    // The copy is the mod the capture loaded: its descriptor's name is the one the record gives.
    const loadedName = recordOf('planted-defects').mods[0]?.name ?? '';
    assert.equal(loadedName, 'Fixture: planted defects (Harvest Festival)');
    assert.ok(
        readFileSync(path.join(LOADED, 'mod', 'descriptor.mod'), 'utf8')
            .split('\n')
            .includes(`name="${loadedName}"`),
    );
    for (const [code, file, line, key, tiedAt] of REPORTED_AND_TIED) {
        assert.ok(
            manifest.defects.some((d) => d.code === code && d.file === file && d.line === line),
            `${code} ${file}:${String(line)} is a planted defect`,
        );
        assert.ok(
            placesOf(report, key).has(`${file}:${String(tiedAt)}`),
            `${code} ${file}:${String(line)}: ${key} tied at ${String(tiedAt)}`,
        );
    }
    // Two more are reported in a message the catalogue lacks: listed as unmatched, and tied by
    // the place they write in the game's form (decision 215), their message still unmatched.
    const unmatched = report.unmatched.map((u) => u.text).join('\n');
    assert.match(
        unmatched,
        /Inconsistent effect scopes .* infile: events\/harvest_events.txt line: 17 /,
    );
    assert.match(
        unmatched,
        /Inconsistent trigger scopes .* in file: common\/decisions\/harvest_decisions.txt line: 9 /,
    );
    assert.deepEqual(
        report.unmatched.map((u) => [
            u.line,
            u.ties.map((t) => `${t.from} ${t.layer} ${t.file}:${String(t.range.start.line + 1)}`),
        ]),
        [
            [15, ['entry mod common/decisions/harvest_decisions.txt:9']],
            [19, []],
            [36, ['entry mod events/harvest_events.txt:17']],
            // The planted unknown link, also reported in a message the catalogue lacks.
            [49, ['entry mod events/harvest_events.txt:58']],
            [59, []],
        ],
    );
    assert.equal(report.totals.unmatched_tied_to_mod, 3);
    assert.equal(report.totals.unmatched_tied_to_game, 0);
    // The triggered_desc defect, written 99,959 times: the last thing the game logged.
    const desc = report.messages.find(
        (m) => m.key === 'the_body_of_triggered_desc_can_only_take_desc_and_or_trigger',
    );
    assert.equal(desc?.count, 99_959);
    assert.equal(report.totals.matched + report.totals.unmatched, 100_000);
    // A message whose detail is on its further lines is tied by the place written there.
    const script = report.messages.find((m) => m.key === 'script_system_error');
    const first = script?.occurrences[0];
    assert.deepEqual(first?.more, [
        '  Error: add_gold effect [ Negative value in: {}. {} ]',
        '  Script location: file: common/decisions/harvest_decisions.txt line: 51 (harvest_open_granaries_decision:effect)',
    ]);
    assert.deepEqual(
        first.ties.map((t) => [t.from, t.file, t.range.start.line + 1, t.line]),
        [['more', 'common/decisions/harvest_decisions.txt', 51, 'location']],
    );
    assert.equal(first.line, 20);
    assert.equal(first.end_line, 22);
});

/**
 * Each capture's ties over the real base game and, for a mod's capture, its mod (the corpus's
 * pinned copy, or the planted mod as the capture loaded it): the columns of docs/game-log.md's
 * table that need the game. [tied to the mod, to the base game only, not tied, unmatched placed
 * in the mod, unmatched placed in the base game only].
 */
const TIES: Record<(typeof CAPTURES)[number], [number, number, number, number, number]> = {
    'base-game-no-debug': [0, 1, 2, 0, 0],
    'base-game': [0, 1, 2, 0, 0],
    'planted-defects': [99_994, 1, 0, 3, 0],
    'corpus-balance-of-power-ui': [0, 1, 2, 0, 0],
    'corpus-divine-intervention': [0, 1, 2, 0, 0],
    'corpus-elf-destiny': [378, 9, 44, 407, 2_325],
    'corpus-rice': [110, 1, 1, 11, 0],
    'corpus-viet-events': [4, 1, 2, 1, 0],
};

test('each capture tied over the real game and its mod: the figures game-log.md gives, and the 55 that name no place (local: CK3_GAME_PATH, CK3_CORPUS)', (t) => {
    const gameDir = process.env['CK3_GAME_PATH'];
    const corpus = process.env['CK3_CORPUS'];
    if (gameDir === undefined || corpus === undefined || !existsSync(gameDir)) {
        t.skip(
            'needs the game and the test mods: CK3_GAME_PATH and CK3_CORPUS (a local game-file test)',
        );
        return;
    }
    const cacheDir = mkdtempSync(path.join(tmpdir(), 'pychivalry-captured-'));
    t.after(() => {
        rmSync(cacheDir, { recursive: true, force: true });
    });
    for (const name of CAPTURES) {
        const modDir = name.startsWith('corpus-')
            ? path.join(corpus, name.slice('corpus-'.length))
            : name === 'planted-defects'
              ? path.join(LOADED, 'mod')
              : null;
        const workspace = openWorkspace({ spec, modDir, gameDir, cacheDir });
        const report = analyzeLog({
            spec,
            index: workspace.index,
            log: logOf(name, 'error.log'),
        });
        const x = report.totals;
        assert.deepEqual(
            [
                x.tied_to_mod,
                x.tied_to_game,
                x.not_tied,
                x.unmatched_tied_to_mod,
                x.unmatched_tied_to_game,
            ],
            TIES[name],
            name,
        );
        // The entries tied to nothing are exactly the ones listed as naming no place.
        const notTied = report.messages
            .flatMap((m) =>
                m.occurrences
                    .filter((o) => o.ties.length === 0)
                    .map((o) => [m.key, o.line] as const),
            )
            .sort((a, b) => a[1] - b[1]);
        const listed = NAMING_NO_PLACE[name]
            .flatMap(([key, lines]) => lines.map((line) => [key, line] as const))
            .sort((a, b) => a[1] - b[1]);
        assert.deepEqual(notTied, listed, name);
    }
});

test("the base game's own entries: one over nine lines tied to its file and line, two naming no file", () => {
    const report = analyzeLog({ spec, index: null, log: logOf('base-game', 'error.log') });
    const occurrences = report.messages.flatMap((m) => m.occurrences);
    assert.deepEqual(
        occurrences.map((o) => [o.line, o.end_line, o.more.length]),
        [
            [1, 9, 0],
            [10, 142, 0],
            [143, 275, 0],
        ],
    );
    // The reader's message quoted over eight lines, its file and line after it.
    assert.equal(occurrences[0]?.values[1], 'gfx/map/map_object_data/great_wall_china_gate.txt');
    assert.equal(occurrences[0].values[2], '17');
    // The game's own settings read with no file named: `in file: ""`.
    assert.equal(occurrences[1]?.values[1], '');
});
