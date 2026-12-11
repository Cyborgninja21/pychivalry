/**
 * Selection ranges (docs/PLAN.md item 12.3): the cases release 2.3.0's own test held for script
 * files, carried over as cases on the new syntax tree; and the fixture mod `selection-ranges`,
 * whose `expected.json` writes the whole chain at each place it names, in a script, a
 * localization and a GUI file, over a real round trip.
 */

import { catalogueFromSpec } from '@pychivalry/core';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import type { Position, Range, SelectionRange } from 'vscode-languageserver/node';
import { OpenDocument } from './documents.js';
import { selectionRanges } from './selection-ranges.js';
import { committedSpec, MODS, readDocument, serverInProcess } from './testing.js';

const catalogue = catalogueFromSpec(committedSpec().data);

/** The chain of one position, innermost first. */
function chainOf(range: SelectionRange | undefined): Range[] {
    const out: Range[] = [];
    for (let r = range; r !== undefined; r = r.parent) {
        out.push(r.range);
    }
    return out;
}

/** A range written as `line:character-line:character`, counted from 0 as the protocol does. */
function written(r: Range): string {
    return `${String(r.start.line)}:${String(r.start.character)}-${String(r.end.line)}:${String(r.end.character)}`;
}

/** The chain at each position of a script text, as written ranges. */
function chains(text: string, ...positions: Position[]): string[][] {
    const doc = new OpenDocument('file:///m/events/a.txt', 'events/a.txt', 1, text, catalogue);
    const ranges = selectionRanges(doc, positions);
    assert.ok(ranges !== null);
    assert.equal(ranges.length, positions.length, 'one chain for each position');
    return ranges.map((r) => chainOf(r).map(written));
}

function at(line: number, character: number): Position {
    return { line, character };
}

/** True when `outer` holds `inner` and is larger. */
function grows(inner: Range, outer: Range): boolean {
    const before = (a: Position, b: Position): boolean =>
        a.line < b.line || (a.line === b.line && a.character <= b.character);
    return (
        before(outer.start, inner.start) &&
        before(inner.end, outer.end) &&
        written(inner) !== written(outer)
    );
}

test('a value, then its statement, then the file; a key starts at its statement', () => {
    assert.deepEqual(chains('is_alive = yes', at(0, 11)), [['0:11-0:14', '0:0-0:14']]);
    assert.deepEqual(chains('is_alive = yes', at(0, 3)), [['0:0-0:8', '0:0-0:14']]);
});

test('a block: its statement, the inside of its braces, the block, the statement it is in', () => {
    const text = 'trigger = {\n\tis_alive = yes\n}';
    assert.deepEqual(chains(text, at(1, 12)), [
        ['1:12-1:15', '1:1-1:15', '0:11-2:0', '0:10-2:1', '0:0-2:1'],
    ]);
    // On the key: the key, then its statement; the inside of the braces is a level of its own.
    assert.deepEqual(chains(text, at(1, 2)), [
        ['1:1-1:9', '1:1-1:15', '0:11-2:0', '0:10-2:1', '0:0-2:1'],
    ]);
});

test('deep nesting: a level for each block, at least five', () => {
    const text = [
        'a = {',
        '\tb = {',
        '\t\tc = {',
        '\t\t\td = {',
        '\t\t\t\te = {',
        '\t\t\t\t\tis_alive = yes',
        '\t\t\t\t}',
        '\t\t\t}',
        '\t\t}',
        '\t}',
        '}',
    ].join('\n');
    const [chain] = chains(text, at(5, 17));
    assert.ok(chain !== undefined);
    // The word, its statement, then three levels for each of the five blocks.
    assert.equal(chain.length, 2 + 5 * 3);
    assert.equal(chain.at(-1), '0:0-10:1');
});

test('a comparison: the value, then the comparison', () => {
    assert.deepEqual(chains('trigger = {\n\tage >= 16\n}', at(1, 8)), [
        ['1:8-1:10', '1:1-1:10', '0:11-2:0', '0:10-2:1', '0:0-2:1'],
    ]);
});

test('a random_list: the weight, its block, the list', () => {
    const text = ['random_list = {', '\t50 = { add_gold = 5 }', '\t50 = {}', '}'].join('\n');
    // On the 5 of `add_gold = 5`: the value, its statement, the weight's block, the weight.
    assert.deepEqual(chains(text, at(1, 19)), [
        [
            '1:19-1:20',
            '1:8-1:20',
            '1:7-1:21',
            '1:6-1:22',
            '1:1-1:22',
            '0:15-3:0',
            '0:14-3:1',
            '0:0-3:1',
        ],
    ]);
});

test('an empty block: the block, then its statement', () => {
    assert.deepEqual(chains('trigger = { }', at(0, 12)), [['0:11-0:12', '0:10-0:13', '0:0-0:13']]);
    assert.deepEqual(chains('trigger = {}', at(0, 11)), [['0:10-0:12', '0:0-0:12']]);
});

test('a comment, alone and in a run of comments on the lines next to each other', () => {
    assert.deepEqual(chains('# This is a comment\nis_alive = yes', at(0, 5)), [
        ['0:0-0:19', '0:0-1:14'],
    ]);
    const text = ['# one', '# two', '# three', 'is_alive = yes', '', '# apart'].join('\n');
    assert.deepEqual(chains(text, at(1, 3)), [['1:0-1:5', '0:0-2:7', '0:0-5:7']]);
    // A blank line ends a run: the comment after it is alone.
    assert.deepEqual(chains(text, at(5, 3)), [['5:0-5:7', '0:0-5:7']]);
});

test('a scope chain: the segment, then the chain', () => {
    assert.deepEqual(chains('root.liege.primary_title = { }', at(0, 7)), [
        ['0:5-0:10', '0:0-0:24', '0:0-0:30'],
    ]);
    assert.deepEqual(chains('x = scope:actor.liege', at(0, 12)), [
        ['0:4-0:15', '0:4-0:21', '0:0-0:21'],
    ]);
});

test('one chain for each position asked about', () => {
    assert.deepEqual(chains('is_alive = yes\nage = 25', at(0, 11), at(1, 6)), [
        ['0:11-0:14', '0:0-0:14', '0:0-1:8'],
        ['1:6-1:8', '1:0-1:8', '0:0-1:8'],
    ]);
});

test('every chain grows strictly, with no range twice, at every place of a file', () => {
    const text = readDocument(
        path.join(MODS, 'selection-ranges', 'events', 'fixture_selection_events.txt'),
    );
    const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
    const positions = lines.flatMap((line, n) =>
        Array.from({ length: line.length + 1 }, (_, c) => at(n, c)),
    );
    const doc = new OpenDocument('file:///m/events/a.txt', 'events/a.txt', 1, text, catalogue);
    for (const [i, r] of (selectionRanges(doc, positions) ?? []).entries()) {
        const chain = chainOf(r);
        assert.ok(chain.length > 0);
        for (let n = 1; n < chain.length; n++) {
            const [inner, outer] = [chain[n - 1], chain[n]];
            assert.ok(inner !== undefined && outer !== undefined);
            assert.ok(
                grows(inner, outer),
                `${JSON.stringify(positions[i])}: ${chain.map(written).join(' ')}`,
            );
        }
    }
});

test('a file of no kind pychivalry reads has no selection ranges', () => {
    const doc = new OpenDocument('file:///m/gfx/a.dds', 'gfx/a.dds', 1, '', catalogue);
    assert.equal(selectionRanges(doc, [at(0, 0)]), null);
});

/** A place of `expected.json`: a file, a position counted from 1, and its chain. */
interface WrittenCase {
    readonly file: string;
    readonly line: number;
    readonly column: number;
    readonly on: string;
    readonly chain: readonly string[];
}

test('the selection-ranges fixture: the chain at each place expected.json names, over the protocol', async (t) => {
    const mod = path.join(MODS, 'selection-ranges');
    const { cases } = JSON.parse(readFileSync(path.join(mod, 'expected.json'), 'utf8')) as {
        cases: WrittenCase[];
    };
    const { client } = serverInProcess(t, { gamePath: '' });
    await client.start([mod]);
    await client.settled();
    const kinds = new Set<string>();
    for (const c of cases) {
        const file = path.join(mod, ...c.file.split('/'));
        const text = readDocument(file);
        const uri = await client.open(file, text);
        const position = at(c.line - 1, c.column - 1);
        const ranges = await client.connection.sendRequest<SelectionRange[] | null>(
            'textDocument/selectionRange',
            { textDocument: { uri }, positions: [position] },
        );
        assert.ok(ranges !== null && ranges.length === 1, c.file);
        const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
        const chain = chainOf(ranges[0]).map((r) =>
            r.start.line === r.end.line
                ? `${String(r.start.line + 1)}:${String(r.start.character + 1)}-${String(r.end.character + 1)} ${lines[r.start.line]?.slice(r.start.character, r.end.character) ?? ''}`
                : `${String(r.start.line + 1)}:${String(r.start.character + 1)}-${String(r.end.line + 1)}:${String(r.end.character + 1)}`,
        );
        assert.deepEqual(
            chain,
            c.chain,
            `${c.file} ${String(c.line)}:${String(c.column)} on ${c.on}`,
        );
        kinds.add(path.extname(c.file));
        await client.close(uri);
    }
    assert.deepEqual([...kinds].sort(), ['.gui', '.txt', '.yml']);
});
