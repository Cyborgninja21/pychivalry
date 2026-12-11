/**
 * The evidence data of the checks proven from the game's log (`log-evidence.json`): every entry
 * held to its line of a captured log and to the mod as that capture loaded it, the checks
 * reporting on that mod what the log reports, no name of the data written in a source file of
 * the core, and (locally, where `CK3_GAME_PATH` is set) every count it gives of the base game.
 */

import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { gunzipSync } from 'node:zlib';
import { folderTableFromSpec } from '../index/folders.js';
import { committedSpec, REPO_ROOT } from '../spec/testing.js';
import { readScript } from '../syntax/read.js';
import { blockOf, type Block, type FileNode, type Pair } from '../syntax/tree.js';
import { eventModelOf, eventsOf, isHidden } from './advice-events.js';
import { walkPairs } from './advice.js';
import { themeRuleOf } from './fields-missing-event-theme.js';
import { childPairs } from './keyword-roles.js';
import { LOG_EVIDENCE, readLogEvidence, type LogLine } from './log-evidence.js';
import data from './log-evidence.json' with { type: 'json' };
import { checkFixture } from './testing.js';

const CAPTURED = path.join(REPO_ROOT, 'fixtures', 'logs', 'captured');
const LOADED = path.join(REPO_ROOT, 'fixtures', 'logs', 'loaded');

/** The lines of a captured log, read decompressed where it is committed gzipped. */
function logLines(capture: string, log: string): string[] {
    const file = path.join(CAPTURED, capture, log);
    const bytes = log.endsWith('.gz') ? gunzipSync(readFileSync(file)) : readFileSync(file);
    return bytes
        .toString('latin1')
        .split('\n')
        .map((l) => l.replace(/\r$/, ''));
}

/** A line of the mod as the capture loaded it, counted from 1. */
function loadedLine(capture: string, file: string, line: number): string {
    const text = readFileSync(path.join(LOADED, capture, 'mod', file), 'utf8');
    return (text.split(/\r?\n/)[line - 1] ?? '').trim();
}

interface Items {
    readonly missing_event_theme: {
        readonly default_kind: { readonly evidence: readonly Record<string, unknown>[] };
        readonly needs_theme: readonly { readonly evidence: readonly Record<string, unknown>[] }[];
        readonly needs_no_theme: readonly {
            readonly evidence: readonly Record<string, unknown>[];
        }[];
    };
    readonly negative_amount: {
        readonly effects: readonly {
            readonly effect: string;
            readonly evidence: readonly LogLine[];
            readonly base_game: { readonly negative: number };
            readonly instead: { readonly effect: string; readonly base_game_uses: number };
        }[];
    };
    readonly block_only: {
        readonly effects: readonly {
            readonly effect: string;
            readonly evidence: readonly LogLine[];
            readonly base_game: { readonly uses: number; readonly blocks: number };
            readonly asked_field?: { readonly key: string; readonly evidence: readonly LogLine[] };
        }[];
    };
}

const items = data as unknown as Items;

/** Every evidence item that is a line of a captured log. */
function logItems(): LogLine[] {
    const theme = items.missing_event_theme;
    const all = [
        ...theme.default_kind.evidence,
        ...theme.needs_theme.flatMap((k) => k.evidence),
        ...items.negative_amount.effects.flatMap((e) => e.evidence),
        ...items.block_only.effects.flatMap((e) => e.evidence),
        ...items.block_only.effects.flatMap((e) => e.asked_field?.evidence ?? []),
    ] as unknown as Record<string, unknown>[];
    return all.filter(
        (e) => typeof e['capture'] === 'string' && typeof e['line'] === 'number',
    ) as unknown as LogLine[];
}

test('the evidence data reads, each entry proven, and lists exactly the facts the eight captures prove', () => {
    assert.deepEqual(LOG_EVIDENCE, readLogEvidence(data));
    assert.deepEqual(LOG_EVIDENCE.theme, {
        defaultKind: 'character_event',
        needsTheme: ['character_event'],
        needsNoTheme: ['letter_event'],
        notJudged: ['court_event', 'activity_event'],
    });
    assert.deepEqual(
        [...LOG_EVIDENCE.negativeAmount],
        [['add_gold', { instead: 'remove_short_term_gold' }]],
    );
    // Since decision 229 the block's desc too, which the ninth capture shows the game asking for.
    assert.deepEqual(
        [...LOG_EVIDENCE.blockOnly],
        [['change_fervor', { valueKey: 'value', descKey: 'desc' }]],
    );
    assert.throws(() => readLogEvidence({ ...data, format: 2 }), /format/);
    assert.throws(
        () =>
            readLogEvidence({
                ...data,
                negative_amount: { effects: [{ effect: 'add_gold', evidence: [] }] },
            }),
        /no evidence/,
    );
});

test('every log line the data cites is the line the capture wrote, about the line of the mod it loaded', () => {
    const lines = logItems();
    // The fifteen of the eight captures, the ninth capture's missing desc (decision 229) and the
    // scripted-effect capture's negative amount in a scripted effect's body (decision 231).
    assert.equal(lines.length, 17);
    for (const item of lines) {
        const log = logLines(item.capture, item.log);
        assert.equal(
            log[item.line - 1],
            item.text,
            `${item.capture}/${item.log}:${String(item.line)}`,
        );
        assert.ok(existsSync(path.join(LOADED, item.capture, 'mod', item.loaded)), item.loaded);
        const written = loadedLine(item.capture, item.loaded, item.loaded_line);
        if (item.event !== undefined) {
            // An event's line: the message names it, and the loaded mod's line opens it.
            assert.ok(item.text.endsWith(`'${item.event}'`), item.text);
            assert.equal(written, `${item.event} = {`);
        } else {
            // An effect's line: the next one says where, and the loaded mod's line writes it.
            assert.ok(item.place_line !== undefined);
            assert.ok(
                (log[item.place_line - 1] ?? '').includes(
                    `file: ${item.loaded} line: ${String(item.loaded_line)} (`,
                ),
                `${String(item.place_line)}: ${log[item.place_line - 1] ?? ''}`,
            );
            const effect = /\s([a-z_]+) effect \[/.exec(item.text)?.[1];
            assert.ok(effect !== undefined && written.includes(`${effect} = `), written);
        }
    }
    for (const effect of items.negative_amount.effects) {
        for (const item of effect.evidence) {
            const written = loadedLine(item.capture, item.loaded, item.loaded_line);
            assert.match(written, new RegExp(`(^|[{ ])${effect.effect} = -\\d`));
        }
    }
    for (const effect of items.block_only.effects) {
        for (const item of [...effect.evidence, ...(effect.asked_field?.evidence ?? [])]) {
            const written = loadedLine(item.capture, item.loaded, item.loaded_line);
            assert.match(written, new RegExp(`(^|[{ ])${effect.effect} = [^{\\s]`));
        }
    }
});

test("the base game's load reports no event's theme, which the data's letter events rest on", () => {
    const log = logLines('base-game', 'logs/error.log');
    assert.equal(log.filter((l) => l !== '').length, 275);
    assert.equal(log.filter((l) => l.includes('Theme missing in event')).length, 0);
    const debug = logLines('base-game', 'logs/debug.log.gz');
    assert.equal(debug.filter((l) => / Loaded \[\d+\] events from '/.test(l)).length, 610);
});

test('on the mod the planted capture loaded, the three checks report every place its log names, and the places it never reached', () => {
    // The loaded copy is not a fixture of fixtures/mods; checkFixture reads a folder under it.
    const found = checkFixture(path.join('..', 'logs', 'loaded', 'planted-defects', 'mod'));
    const of = (code: string): string[] =>
        found.filter((f) => f.code === code).map((f) => `${f.file}:${String(f.line)}`);
    const logged = (lines: readonly LogLine[]): string[] =>
        lines.map((l) => `${l.loaded}:${String(l.loaded_line)}`);
    const themes = [
        ...items.missing_event_theme.needs_theme.flatMap((k) => k.evidence),
        ...items.missing_event_theme.default_kind.evidence.filter((e) => 'capture' in e),
    ] as unknown as LogLine[];
    // harvest.0011: its file's read stopped at line 24, where the log filled (decision 209).
    assert.deepEqual(
        of('fields/missing-event-theme').sort(),
        [...logged(themes), 'events/harvest_faith_events.txt:17'].sort(),
    );
    // The two in scripted effects: no line of this log is about a scripted effect's body (the
    // scripted-effect capture's line, decision 231, is of another mod).
    assert.deepEqual(
        of('fields/negative-amount').sort(),
        [
            ...logged(
                items.negative_amount.effects
                    .flatMap((e) => e.evidence)
                    .filter((l) => l.capture === 'planted-defects'),
            ),
            'common/scripted_effects/harvest_effects.txt:9',
            'common/scripted_effects/harvest_effects.txt:25',
        ].sort(),
    );
    // harvest.0011's, at line 39: past line 24, where the log filled.
    assert.deepEqual(
        of('fields/value-where-block-expected').sort(),
        [
            ...logged(items.block_only.effects.flatMap((e) => e.evidence)),
            'events/harvest_faith_events.txt:39',
        ].sort(),
    );
});

/** Every string of the data that names something: effects, kinds and the keys they are written with. */
function dataNames(): Set<string> {
    const names = new Set<string>([
        LOG_EVIDENCE.theme.defaultKind,
        ...LOG_EVIDENCE.theme.needsTheme,
        ...LOG_EVIDENCE.theme.needsNoTheme,
        ...LOG_EVIDENCE.theme.notJudged,
    ]);
    for (const [effect, { instead }] of LOG_EVIDENCE.negativeAmount) {
        names.add(effect);
        if (instead !== null) {
            names.add(instead);
        }
    }
    for (const effect of LOG_EVIDENCE.blockOnly.keys()) {
        names.add(effect);
    }
    return names;
}

function sources(dir: string): string[] {
    return readdirSync(dir)
        .sort()
        .flatMap((name) => {
            const full = path.join(dir, name);
            if (statSync(full).isDirectory()) {
                return sources(full);
            }
            return name.endsWith('.ts') && !name.endsWith('.test.ts') && name !== 'testing.ts'
                ? [full]
                : [];
        });
}

test('no source file of the core writes a name of the evidence data as a string', () => {
    const names = dataNames();
    const found: string[] = [];
    for (const file of sources(path.join(REPO_ROOT, 'packages', 'core', 'src'))) {
        const text = readFileSync(file, 'utf8')
            .replace(/\/\*[\s\S]*?\*\//g, '')
            .replace(/(^|\s)\/\/.*$/gm, '$1');
        for (const m of text.matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"/g)) {
            const value = m[1] ?? m[2] ?? '';
            if (names.has(value)) {
                found.push(`${path.relative(REPO_ROOT, file)}: '${value}'`);
            }
        }
    }
    assert.deepEqual(found, []);
});

/** Every script file under a folder of the game. */
function scriptFiles(dir: string): string[] {
    if (!existsSync(dir)) {
        return [];
    }
    return readdirSync(dir, { withFileTypes: true })
        .sort((a, b) => (a.name < b.name ? -1 : 1))
        .flatMap((e) => {
            const full = path.join(dir, e.name);
            return e.isDirectory() ? scriptFiles(full) : e.name.endsWith('.txt') ? [full] : [];
        });
}

test("every count the data gives of the base game is the base game's (local: CK3_GAME_PATH)", (t) => {
    const gameDir = process.env['CK3_GAME_PATH'];
    if (gameDir === undefined || gameDir === '') {
        t.skip('needs the game: CK3_GAME_PATH (a local game-file test)');
        return;
    }
    const spec = committedSpec();
    const folders = folderTableFromSpec(spec.data);
    const model = eventModelOf(spec);
    const rule = themeRuleOf(spec);
    assert.ok(rule !== null);
    // Events: every shown one without a theme is of a kind the data says needs none.
    const shownWithout = new Map<string, number>();
    const shown = new Map<string, number>();
    for (const file of scriptFiles(path.join(gameDir, 'events'))) {
        const read = readScript(readFileSync(file));
        const input = {
            spec,
            folders,
            file: path.relative(gameDir, file).split(path.sep).join('/'),
            tree: read.file,
            names: { isDefined: () => true },
            context: { lines: read.lines },
        };
        for (const event of eventsOf(input, model)) {
            if (isHidden(model, event.body) !== false) {
                continue;
            }
            const kinds = childPairs(event.body, rule.kindKey);
            const kind = kinds.at(-1)?.value;
            const name =
                kinds.length === 0
                    ? rule.defaultKind
                    : kind?.kind === 'scalar'
                      ? kind.text
                      : '<other>';
            shown.set(name, (shown.get(name) ?? 0) + 1);
            if (childPairs(event.body, rule.theme).length === 0) {
                shownWithout.set(name, (shownWithout.get(name) ?? 0) + 1);
            }
        }
    }
    const letters = items.missing_event_theme.needs_no_theme[0]?.evidence[0];
    assert.deepEqual([...shownWithout], [['letter_event', letters?.['shown_without_theme']]]);
    assert.equal(shown.get('court_event'), 193);
    assert.equal(shown.get('activity_event'), 1573);
    // Effects: no negative amount, every use a block, and what the base game writes instead.
    const counts = new Map<string, number>();
    const add = (key: string): void => {
        counts.set(key, (counts.get(key) ?? 0) + 1);
    };
    const negative = items.negative_amount.effects[0];
    const block = items.block_only.effects[0];
    assert.ok(negative !== undefined && block !== undefined);
    for (const top of ['common', 'events', 'history']) {
        for (const file of scriptFiles(path.join(gameDir, top))) {
            const tree: FileNode = readScript(readFileSync(file)).file;
            walkPairs(tree, (pair: Pair) => {
                const key = pair.key.text;
                const value = pair.value;
                if (
                    key === negative.effect &&
                    value?.kind === 'scalar' &&
                    /^-\d/.test(value.text)
                ) {
                    add('negative');
                } else if (key === negative.instead.effect) {
                    add('instead');
                } else if (key === block.effect) {
                    add('uses');
                    const body: Block | undefined = blockOf(value);
                    if (body !== undefined) {
                        add('blocks');
                    }
                }
            });
        }
    }
    assert.equal(counts.get('negative') ?? 0, negative.base_game.negative);
    assert.equal(counts.get('instead'), negative.instead.base_game_uses);
    assert.equal(counts.get('uses'), block.base_game.uses);
    assert.equal(counts.get('blocks'), block.base_game.blocks);
});
