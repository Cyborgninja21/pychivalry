/**
 * The editor views of build step 12, held in the editor to the core's own answers on the
 * planted-defect mod over its game stub (the `smoke` suite):
 *
 * - 12.1, the CK3 Explorer: the tree the extension shows, walked level by level through its own
 *   tree provider, holds exactly the mod-layer definitions the core's index holds of the folders
 *   the installed presentation data lists, and choosing a definition opens it at its key;
 * - 12.2, the call hierarchy: for every script definition of the mod, VS Code's own call
 *   hierarchy commands give the callers and callees of the core's call graph, each at its place;
 * - 12.3, selection ranges: Expand Selection grows from a word through its statement and the
 *   blocks around it to the whole file, each range strictly holding the one before.
 */

import {
    CallGraph,
    diskFileSource,
    languageOf,
    openWorkspace,
    type SourceListing,
    type Spec,
} from '@pychivalry/core';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import * as vscode from 'vscode';
import type { ExplorerNode } from '../explorer.js';
import type { PychivalryApi } from '../extension.js';
import { LSP_FOLDER } from '../launch.js';
import { samePath } from './fixture.js';

/** A place as both sides write it: its file on disk, its line and its column, from 0. */
function place(file: string, line: number, character: number): string {
    return `${path.normalize(file)}:${String(line)}:${String(character)}`;
}

/** The folders the installed extension's presentation data lists in the CK3 Explorer. */
function explorerFolders(extensionPath: string): string[] {
    const all = JSON.parse(
        readFileSync(
            path.join(extensionPath, 'dist', 'bundle', LSP_FOLDER, 'presentation', '_all.json'),
            'utf8',
        ),
    ) as { explorer?: { folder: string }[] };
    return (all.explorer ?? []).map((c) => c.folder);
}

/** Every node of the tree, as VS Code asks for it: one level at a time. */
async function treeNodes(api: PychivalryApi, node?: ExplorerNode): Promise<ExplorerNode[]> {
    const out: ExplorerNode[] = [];
    for (const child of await api.explorer.getChildren(node)) {
        out.push(child, ...(await treeNodes(api, child)));
    }
    return out;
}

/**
 * 12.1: the tree's definitions are the index's, and a chosen definition opens at its key. Gives
 * the number of definitions and of nodes.
 */
export async function assertExplorerIsIndex(
    api: PychivalryApi,
    extensionPath: string,
    spec: Spec,
    mod: string,
    game: string,
): Promise<{ definitions: number; nodes: number }> {
    const folders = new Set(explorerFolders(extensionPath));
    assert.ok(folders.has('events') && folders.has('localization'), [...folders].join(', '));
    const { index } = openWorkspace({ spec, gameDir: game, cacheDir: null, modDir: mod });
    const key = (d: {
        database: string;
        name: string;
        file: string;
        range: { start: { line: number; character: number } };
    }): string =>
        `${d.database} ${d.name} ${place(path.join(mod, ...d.file.split('/')), d.range.start.line, d.range.start.character)}`;
    const expected = index
        .allFiles()
        .filter((f) => f.layer === 'mod')
        .flatMap((f) => index.definitionsIn(f.layer, f.path))
        .filter(
            (d) =>
                folders.has(d.database) ||
                (folders.has('localization') && languageOf(d.database) !== null),
        )
        .map(key)
        .sort();
    assert.ok(expected.length > 0, 'the planted mod defines something the tree lists');
    const nodes = await treeNodes(api);
    const definitions = nodes.filter((n) => n.kind === 'definition');
    assert.deepEqual(
        definitions
            .map((n) => {
                assert.ok(n.definition !== null);
                return key(n.definition);
            })
            .sort(),
        expected,
    );
    // Choosing a definition runs the command its tree item carries: the file opens at its key.
    const chosen = definitions.find((n) => n.definition?.database === 'events');
    assert.ok(chosen?.definition !== undefined && chosen.definition !== null);
    const item = api.explorer.getTreeItem(chosen);
    assert.equal(item.command?.command, 'vscode.open');
    await vscode.commands.executeCommand(
        item.command.command,
        ...((item.command.arguments ?? []) as unknown[]),
    );
    const editor = vscode.window.activeTextEditor;
    assert.ok(editor !== undefined, 'an editor opened');
    assert.ok(
        samePath(editor.document.uri.fsPath, path.join(mod, ...chosen.definition.file.split('/'))),
        editor.document.uri.fsPath,
    );
    assert.equal(editor.selection.start.line, chosen.definition.range.start.line);
    assert.equal(editor.document.getText(editor.selection), chosen.label);
    // The view and its refresh command are VS Code's.
    const commands = await vscode.commands.getCommands(true);
    assert.ok(commands.includes('pychivalry.explorer.focus'), 'the view is contributed');
    return { definitions: definitions.length, nodes: nodes.length };
}

/** A name's callers and callees as places, the other end first. */
interface Sides {
    callers: string[];
    callees: string[];
}

/**
 * 12.2: for every script definition of the mod, VS Code's call hierarchy gives the core call
 * graph's links. Gives the number of definitions asked about and of links compared.
 */
export async function assertCallHierarchy(
    spec: Spec,
    mod: string,
    game: string,
): Promise<{ definitions: number; links: number }> {
    const workspace = openWorkspace({ spec, gameDir: game, cacheDir: null, modDir: mod });
    const listings: SourceListing[] = [];
    if (workspace.game !== null) {
        listings.push(workspace.game.listing);
    }
    if (workspace.mod !== null) {
        listings.push(workspace.mod);
    }
    const graph = new CallGraph({ spec, index: workspace.index, files: diskFileSource(listings) });
    const rootOf = (layer: string): string => (layer === 'mod' ? mod : game);
    const onDisk = (layer: string, file: string): string =>
        path.join(rootOf(layer), ...file.split('/'));
    const index = workspace.index;
    const names = [
        ...new Set(
            index
                .allFiles()
                .filter((f) => f.layer === 'mod' && f.kind === 'script')
                .flatMap((f) => index.definitionsIn(f.layer, f.path))
                .filter((d) => graph.definitionsOf(d.name).length > 0)
                .map((d) => d.name),
        ),
    ].sort();
    assert.ok(names.length > 0);
    let links = 0;
    for (const name of names) {
        const core: Sides = {
            callers: graph
                .callers(name)
                .map(
                    (l) =>
                        `${l.from.name} @ ${place(onDisk(l.at.layer, l.at.file), l.at.range.start.line, l.at.range.start.character)}`,
                ),
            callees: graph
                .callees(name)
                .filter((l) => graph.definitionsOf(l.to.name).length > 0)
                .map(
                    (l) =>
                        `${l.to.name} @ ${place(onDisk(l.at.layer, l.at.file), l.at.range.start.line, l.at.range.start.character)}`,
                ),
        };
        const shown: Sides = { callers: [], callees: [] };
        const seen = new Set<string>();
        for (const d of graph.definitionsOf(name)) {
            const uri = vscode.Uri.file(onDisk(d.layer, d.file));
            const items = await vscode.commands.executeCommand<vscode.CallHierarchyItem[]>(
                'vscode.prepareCallHierarchy',
                uri,
                new vscode.Position(d.range.start.line, d.range.start.character),
            );
            assert.equal(items.length, 1, `${name}: one item at its key`);
            const [item] = items;
            assert.ok(item !== undefined);
            assert.equal(item.name, name);
            const incoming = await vscode.commands.executeCommand<
                vscode.CallHierarchyIncomingCall[]
            >('vscode.provideIncomingCalls', item);
            for (const call of incoming) {
                for (const range of call.fromRanges) {
                    const k = `${call.from.name} @ ${place(call.from.uri.fsPath, range.start.line, range.start.character)}`;
                    if (!seen.has(k)) {
                        seen.add(k);
                        shown.callers.push(k);
                    }
                }
            }
            const outgoing = await vscode.commands.executeCommand<
                vscode.CallHierarchyOutgoingCall[]
            >('vscode.provideOutgoingCalls', item);
            for (const call of outgoing) {
                for (const range of call.fromRanges) {
                    shown.callees.push(
                        `${call.to.name} @ ${place(item.uri.fsPath, range.start.line, range.start.character)}`,
                    );
                }
            }
        }
        const sorted = (s: Sides): Sides => ({
            callers: [...s.callers].sort(),
            callees: [...s.callees].sort(),
        });
        assert.deepEqual(sorted(shown), sorted(core), name);
        links += core.callers.length + core.callees.length;
    }
    assert.ok(links > 0, 'the planted mod has calls');
    return { definitions: names.length, links };
}

/** Expand Selection's chain at a place of a file, as written ranges. */
async function selectionChain(file: string, position: vscode.Position): Promise<string[]> {
    const ranges = await vscode.commands.executeCommand<vscode.SelectionRange[]>(
        'vscode.executeSelectionRangeProvider',
        vscode.Uri.file(file),
        [position],
    );
    assert.equal(ranges.length, 1);
    const out: vscode.Range[] = [];
    for (let r: vscode.SelectionRange | undefined = ranges[0]; r !== undefined; r = r.parent) {
        out.push(r.range);
    }
    for (let n = 1; n < out.length; n++) {
        const [inner, outer] = [out[n - 1], out[n]];
        assert.ok(inner !== undefined && outer !== undefined);
        assert.ok(outer.contains(inner) && !outer.isEqual(inner), 'each range grows');
    }
    return out.map(
        (r) =>
            `${String(r.start.line)}:${String(r.start.character)}-${String(r.end.line)}:${String(r.end.character)}`,
    );
}

/** 12.3: Expand Selection in a script and a localization file of the planted mod. */
export async function assertSelectionRanges(mod: string): Promise<void> {
    // `is_adult` in the first event's trigger (line 10 of the file).
    const events = path.join(mod, 'events', 'harvest_events.txt');
    const document = await vscode.workspace.openTextDocument(events);
    assert.equal(document.lineAt(9).text, '\t\tis_adult = yes');
    const chain = await selectionChain(events, new vscode.Position(9, 4));
    // VS Code adds its own word-part and line ranges to the language server's: the server's chain
    // is in it, in order.
    const server = ['9:2-9:10', '9:2-9:16', '8:12-12:1', '8:11-12:2', '8:1-12:2'];
    let at = 0;
    for (const range of chain) {
        if (range === server[at]) {
            at++;
        }
    }
    assert.equal(at, server.length, chain.join(' '));
    const end = document.lineAt(document.lineCount - 1).range.end;
    assert.equal(chain.at(-1), `0:0-${String(end.line)}:${String(end.character)}`);
    // A localization key: the key, its entry, its language's section, the file.
    const localization = path.join(mod, 'localization', 'english', 'harvest_l_english.yml');
    const yml = await vscode.workspace.openTextDocument(localization);
    const line = [...Array(yml.lineCount).keys()].find((n) =>
        /^ \S+:\d* "/.test(yml.lineAt(n).text),
    );
    assert.ok(line !== undefined, 'an entry');
    const key = /^ (\S+?):/.exec(yml.lineAt(line).text)?.[1] ?? '';
    const keys = await selectionChain(localization, new vscode.Position(line, 2));
    assert.ok(
        keys.includes(`${String(line)}:1-${String(line)}:${String(1 + key.length)}`),
        keys.join(' '),
    );
    assert.ok(keys.length >= 3, keys.join(' '));
}
