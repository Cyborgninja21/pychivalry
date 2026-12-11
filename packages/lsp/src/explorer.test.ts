/**
 * The CK3 Explorer tree (docs/PLAN.md item 12.1; docs/MVP.md, "CK3 Explorer tree"), over a real
 * round trip, on the fixture mod `explorer-tree` (its README says what a correct tree shows):
 *
 * - the tree, every level asked as the editor asks it, is the one `expected.json` writes;
 * - its definitions are the index's: every definition the core's own index holds of a listed
 *   folder's database in the mod, and of its localization databases, once each, none invented;
 * - each node opens its file at its line: the text at a definition's place is its name;
 * - a change to a file is in the tree once the server says the tree changed.
 *
 * The same comparison runs on the five test mods over the real base game, as a local game-file
 * test that runs only where `CK3_GAME_PATH` and `CK3_CORPUS` are set: the tree's definitions are
 * the mod-layer definitions of the core's own index, and each opens at its name.
 */

import { openWorkspace, languageOf, type Definition } from '@pychivalry/core';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import type { ExplorerNode, ExplorerParams } from './explorer.js';
import { loadPresentation } from './presentation.js';
import { uriToPath, THIS_SYSTEM } from './paths.js';
import {
    committedSpec,
    MODS,
    modCopy,
    readDocument,
    scratch,
    serverInProcess,
    type TestClient,
} from './testing.js';

const MOD = path.join(MODS, 'explorer-tree');

/** A node as `expected.json` writes it: a definition's place counted from 1. */
interface Written {
    readonly label: string;
    readonly count?: number;
    readonly file?: string;
    readonly line?: number;
    readonly column?: number;
    readonly children?: readonly Written[];
}

/** Every level of the tree, asked one at a time, with each node. */
async function walk(
    client: TestClient,
    params: ExplorerParams = {},
): Promise<{ node: ExplorerNode; children: unknown }[]> {
    const nodes = await client.explorer(params);
    const out: { node: ExplorerNode; children: unknown }[] = [];
    for (const node of nodes) {
        out.push({
            node,
            children: node.children === null ? null : await walk(client, node.children),
        });
    }
    return out;
}

function written(level: { node: ExplorerNode; children: unknown }[]): Written[] {
    return level.map(({ node, children }) => {
        if (node.definition !== null) {
            return {
                label: node.label,
                file: node.definition.file,
                line: node.definition.range.start.line + 1,
                column: node.definition.range.start.character + 1,
            };
        }
        return {
            label: node.label,
            count: node.count,
            children: written(children as { node: ExplorerNode; children: unknown }[]),
        };
    });
}

function leaves(level: { node: ExplorerNode; children: unknown }[]): ExplorerNode[] {
    return level.flatMap(({ node, children }) =>
        children === null
            ? [node]
            : leaves(children as { node: ExplorerNode; children: unknown }[]),
    );
}

/** A definition as the comparison reads it: its database, name, file and key. */
function placeOf(d: {
    readonly database: string;
    readonly name: string;
    readonly file: string;
    readonly range: { readonly start: { readonly line: number; readonly character: number } };
}): string {
    return `${d.database} ${d.name} @ ${d.file}:${String(d.range.start.line)}:${String(d.range.start.character)}`;
}

/** The mod's definitions the core's own index holds of the tree's folders. */
function indexedDefinitions(
    definitions: readonly Definition[],
    folders: ReadonlySet<string>,
    localizationFolder: string,
): string[] {
    return definitions
        .filter(
            (d) =>
                d.layer === 'mod' &&
                (folders.has(d.database) ||
                    (folders.has(localizationFolder) && languageOf(d.database) !== null)),
        )
        .map(placeOf)
        .sort();
}

test('the explorer-tree fixture: the tree, its definitions the index, each opening its place', async (t) => {
    const { client } = serverInProcess(t, { gamePath: '' });
    await client.start([MOD]);
    await client.settled();
    const tree = await walk(client);

    await t.test('the tree is the one expected.json writes', () => {
        const expected = JSON.parse(readFileSync(path.join(MOD, 'expected.json'), 'utf8')) as {
            tree: Written[];
        };
        assert.deepEqual(written(tree), expected.tree);
    });

    await t.test("its definitions are the index's, each once, none invented", () => {
        const spec = committedSpec();
        const { index } = openWorkspace({ spec, gameDir: null, cacheDir: null, modDir: MOD });
        const all = index.allFiles().flatMap((f) => index.definitionsIn(f.layer, f.path));
        const categories = loadPresentation().every.explorer;
        const folders = new Set(categories.map((c) => c.folder));
        const expected = indexedDefinitions(all, folders, 'localization');
        const shown = leaves(tree)
            .map((n) => {
                assert.ok(n.definition !== null, `${n.label} is a definition`);
                return placeOf(n.definition);
            })
            .sort();
        assert.deepEqual(shown, expected);
        assert.equal(new Set(shown).size, shown.length, 'each once');
        // What the tree leaves out: a constant, a definition written after a word, a folder
        // no category lists.
        const left = all.filter((d) => !expected.includes(placeOf(d))).map((d) => d.name);
        assert.deepEqual(left.sort(), [
            '@fixture_tree_cost',
            'fixture_tree_inline_trigger',
            'fixture_tree_trait',
        ]);
    });

    await t.test('each node opens its file at its line', () => {
        let opened = 0;
        const visit = (level: { node: ExplorerNode; children: unknown }[]): void => {
            for (const { node, children } of level) {
                if (node.kind === 'category' || node.kind === 'group') {
                    assert.equal(node.location, null, `${node.label} opens nothing`);
                } else {
                    assert.ok(node.location !== null, `${node.label} opens a place`);
                    const disk = uriToPath(node.location.uri, THIS_SYSTEM);
                    assert.ok(disk !== null);
                    const text = readDocument(disk);
                    const lines = text.split(/\r?\n/);
                    const { start, end } = node.location.range;
                    if (node.kind === 'definition') {
                        assert.equal(start.line, end.line);
                        assert.equal(
                            lines[start.line]?.slice(start.character, end.character),
                            node.label,
                            `${node.label} at ${disk}:${String(start.line + 1)}`,
                        );
                        assert.equal(
                            path.relative(MOD, disk).split(path.sep).join('/'),
                            node.definition?.file,
                        );
                    } else {
                        assert.deepEqual(start, { line: 0, character: 0 });
                        assert.equal(path.basename(disk), node.label);
                    }
                    opened++;
                }
                if (children !== null) {
                    visit(children as { node: ExplorerNode; children: unknown }[]);
                }
            }
        };
        visit(tree);
        assert.equal(opened, leaves(tree).length + 3, 'every definition and the 3 files');
    });

    await t.test('every node is named once in the tree, and a leaf asks for nothing', () => {
        const ids: string[] = [];
        const visit = (level: { node: ExplorerNode; children: unknown }[]): void => {
            for (const { node, children } of level) {
                ids.push(node.id);
                assert.equal(node.children === null, node.kind === 'definition');
                if (children !== null) {
                    visit(children as { node: ExplorerNode; children: unknown }[]);
                }
            }
        };
        visit(tree);
        assert.equal(new Set(ids).size, ids.length);
    });

    await t.test('an unknown category or group has no children', async () => {
        assert.deepEqual(await client.explorer({ category: 'no/such/folder' }), []);
        assert.deepEqual(await client.explorer({ category: 'events', group: 'nothing' }), []);
    });
});

test('a change to the mod is in the tree once the server says the tree changed', async (t) => {
    const mod = modCopy(t, 'explorer-tree');
    const { client } = serverInProcess(t, { gamePath: '' });
    await client.start([mod]);
    await client.settled();
    const before = client.explorerChanges;
    const file = path.join(mod, 'common', 'scripted_triggers', 'fixture_tree_triggers.txt');
    const text = readDocument(file);
    const uri = await client.open(file, text);
    const added = '\r\nfixture_tree_new_trigger = { is_adult = yes }\r\n';
    const lines = text.split('\n');
    const end = { line: lines.length - 1, character: lines.at(-1)?.length ?? 0 };
    await client.change(uri, [{ range: { start: end, end }, text: added }]);
    await client.until(() => client.explorerChanges > before, 'the tree to change');
    const triggers = await client.explorer({ category: 'common/scripted_triggers' });
    assert.deepEqual(
        triggers.map((n) => n.label),
        ['fixture_tree_new_trigger', 'fixture_tree_trigger'],
    );
    const top = await client.explorer();
    assert.equal(top.find((n) => n.children?.category === 'common/scripted_triggers')?.count, 2);
});

test('with no mod open the tree is empty', async (t) => {
    const { client } = serverInProcess(t, { gamePath: '' });
    await client.start([]);
    await client.until(() => client.explorerChanges > 0, 'the first notice');
    assert.deepEqual(await client.explorer(), []);
});

/** The test mods of the real-mod suite (`task game:mods`), in the corpus folder by their slugs. */
const CORPUS_SLUGS = [
    'balance-of-power-ui',
    'divine-intervention',
    'elf-destiny',
    'rice',
    'viet-events',
];

test('on the five test mods over the real game, the tree is the index (local: CK3_GAME_PATH, CK3_CORPUS)', async (t) => {
    const gameDir = process.env['CK3_GAME_PATH'];
    const corpus = process.env['CK3_CORPUS'];
    if (gameDir === undefined || corpus === undefined || !existsSync(gameDir)) {
        t.skip(
            'needs the game and the test mods: CK3_GAME_PATH and CK3_CORPUS (a local game-file test)',
        );
        return;
    }
    const spec = committedSpec();
    const folders = new Set(loadPresentation().every.explorer.map((c) => c.folder));
    // One cache for every mod and for the core's own index, so the base game is read once.
    const cache = path.join(scratch(t), 'cache');
    for (const slug of CORPUS_SLUGS) {
        await t.test(slug, async (st) => {
            const mod = path.join(corpus, slug);
            assert.ok(existsSync(mod), mod);
            // The core's own answer first, so that its index is let go before the server's is
            // built: the two together, each over the base game, outgrow Node's default heap on
            // rice.
            const expected = ((): string[] => {
                const { index } = openWorkspace({
                    spec,
                    gameDir,
                    cacheDir: path.join(cache, 'pychivalry', 'index'),
                    modDir: mod,
                });
                const all = index.allFiles().flatMap((f) => index.definitionsIn(f.layer, f.path));
                return indexedDefinitions(all, folders, 'localization');
            })();
            // No background check: the tree is answered from the index, not from findings.
            const { client } = serverInProcess(
                st,
                { gamePath: gameDir, background: { fileLimit: 0 } },
                { cache },
            );
            await client.start([mod]);
            await client.settled();
            const tree = await walk(client);
            const found = leaves(tree);
            const shown = found
                .map((n) => {
                    assert.ok(n.definition !== null, `${n.label} is a definition`);
                    return placeOf(n.definition);
                })
                .sort();
            assert.deepEqual(shown, expected);
            const texts = new Map<string, string[]>();
            for (const n of found) {
                assert.ok(n.location !== null && n.definition !== null);
                const disk = uriToPath(n.location.uri, THIS_SYSTEM);
                assert.ok(disk !== null);
                assert.equal(path.relative(mod, disk).split(path.sep).join('/'), n.definition.file);
                assert.deepEqual(n.location.range, n.definition.range);
                let lines = texts.get(disk);
                if (lines === undefined) {
                    lines = readDocument(disk).split(/\r?\n/);
                    texts.set(disk, lines);
                }
                const { start, end } = n.location.range;
                assert.equal(
                    lines[start.line]?.slice(start.character, end.character),
                    n.label,
                    `${n.label} at ${disk}:${String(start.line + 1)}`,
                );
            }
            const top = await client.explorer();
            st.diagnostic(
                `${slug}: ${String(shown.length)} definitions; ` +
                    top.map((c) => `${c.label} ${String(c.count)}`).join(', '),
            );
        });
    }
});
