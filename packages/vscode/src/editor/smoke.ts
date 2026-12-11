/**
 * The `smoke` editor suite (docs/PLAN.md, items 7.9 and 7.11): the packaged extension, the
 * `.vsix` `task vscode:package` writes, installed by VS Code's own installer into a clean
 * extensions folder, on a copy of the planted-defect mod read over its game stub, which the
 * setting `pychivalry.gamePath` names. It activates; the language server's diagnostics appear;
 * hover and completion answer; the agent server's definition is given to VS Code's AI with the
 * game folder; the command line runs from the terminal's path; the editor, the command line
 * and the agent server give the same findings, and go to the same definitions of a GUI file's
 * names (item 10.4); VS Code lists the three skills it holds (item 9.1); and the game's log is
 * shown against the mod, apart from pychivalry's own findings, and read again when it changes
 * (item 11.7, on a hand-made log); and the editor views of build step 12 answer as the core
 * does (`views.ts`).
 */

import { openSpec } from '@pychivalry/core';
import assert from 'node:assert/strict';
import { appendFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import * as vscode from 'vscode';
import type { PychivalryApi } from '../extension.js';
import { CLEAR_GAME_LOG, EXTENSION_ID, SHOW_GAME_LOG, WATCH_GAME_LOG } from '../ids.js';
import { LOG_SOURCE, type ShownLog } from '../log.js';
import { CLI_FILE, LSP_FILE, LSP_FOLDER, SERVER_FILE, SPEC_FOLDER } from '../launch.js';
import { SKILL_FILE, SKILLS_FOLDER } from '../skills.js';
import { BIN_FOLDER } from '../terminal.js';
import { GUI_FILE, isInside, sameFile, samePath } from './fixture.js';
import { given, type EditorCase } from './harness.js';
import { activeExtension, contributedSkills, displayCase } from './main.js';
import {
    assertSameAnswers,
    assertSameDefinitions,
    assertSameFormatting,
    pychivalryInTerminal,
} from './same.js';
import { assertCallHierarchy, assertExplorerIsIndex, assertSelectionRanges } from './views.js';

/** Every file below `dir`, relative to it and written with `/`. */
function filesUnder(dir: string, base = dir): string[] {
    return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
        const full = path.join(dir, e.name);
        return e.isDirectory()
            ? filesUnder(full, base)
            : [path.relative(base, full).split(path.sep).join('/')];
    });
}

/** The line and character of the first `needle` in a file's text, plus `shift` characters. */
function at(text: string, needle: string, shift = 0): vscode.Position {
    const offset = text.indexOf(needle);
    assert.ok(offset >= 0, needle);
    const before = text.slice(0, offset + shift);
    const line = before.split('\n').length - 1;
    return new vscode.Position(line, before.length - before.lastIndexOf('\n') - 1);
}

function labelOf(item: vscode.CompletionItem): string {
    return typeof item.label === 'string' ? item.label : item.label.label;
}

export function smokeCases(): readonly EditorCase[] {
    const mod = given('PYCHIVALRY_TEST_MOD');
    const game = given('PYCHIVALRY_TEST_GAME');
    const work = given('PYCHIVALRY_TEST_WORK');
    const extensionsDir = given('PYCHIVALRY_TEST_EXTENSIONS');
    const version = given('PYCHIVALRY_TEST_VERSION');
    let ext: vscode.Extension<PychivalryApi> | undefined;
    const theExt = (): vscode.Extension<PychivalryApi> => {
        assert.ok(ext !== undefined, 'the extension did not activate');
        return ext;
    };
    const spec = (): ReturnType<typeof openSpec> =>
        openSpec(path.join(theExt().extensionPath, 'dist', 'bundle', 'server', SPEC_FOLDER));

    return [
        displayCase(),
        {
            name: '7.11: the packaged extension, installed from its .vsix, activates on its own on the mod',
            run: async () => {
                ext = await activeExtension();
                assert.equal((ext.packageJSON as { version: string }).version, version);
                assert.equal(
                    path.relative(extensionsDir, ext.extensionPath),
                    `${EXTENSION_ID}-${version}`,
                );
                const files = filesUnder(ext.extensionPath);
                for (const want of [
                    'package.json',
                    'dist/bundle/extension.cjs',
                    `dist/bundle/${LSP_FOLDER}/${LSP_FILE}`,
                    `dist/bundle/server/${SERVER_FILE}`,
                    `dist/bundle/server/${CLI_FILE}`,
                    'dist/bundle/server/manifest.json',
                    ...(
                        ext.packageJSON as { contributes: { chatSkills: { path: string }[] } }
                    ).contributes.chatSkills.map((c) => c.path.replace(/^\.\//, '')),
                ]) {
                    assert.ok(files.includes(want), `${want} is in the installed extension`);
                }
                assert.ok(files.some((f) => f.startsWith(`dist/bundle/server/${SPEC_FOLDER}/`)));
                const unwanted = files.filter((f) =>
                    /(^|\/)(src|legacy|fixtures|test-bundle|node_modules)\/|\.(ts|map)$|\.test\./.test(
                        f,
                    ),
                );
                assert.deepEqual(unwanted, [], 'no source, test, fixture or source map');
                const folders = vscode.workspace.workspaceFolders ?? [];
                assert.ok(samePath(folders[0]?.uri.fsPath ?? '', mod));
            },
        },
        {
            name: '9.1: VS Code lists the three skills of the packaged extension, from its versioned folder',
            run: async () => {
                const bundled = path.join(theExt().extensionPath, 'dist', 'bundle', SKILLS_FOLDER);
                const listed = await contributedSkills();
                assert.equal(listed.length, 3, listed.join(', '));
                for (const file of listed) {
                    assert.ok(isInside(file, bundled), `${file} is not in ${bundled}`);
                    assert.equal(path.basename(file), SKILL_FILE);
                }
            },
        },
        {
            name: '7.11: the language server checks the whole mod and its diagnostics appear',
            run: async () => {
                const full = await theExt().exports.language.firstFullResult;
                assert.ok(full.done.complete, JSON.stringify(full.done));
                assert.ok(
                    full.done.checked === full.done.total && full.done.total > 0,
                    JSON.stringify(full.done),
                );
                const shown = vscode.languages
                    .getDiagnostics()
                    .filter(([uri]) => isInside(uri.fsPath, mod))
                    .flatMap(([, ds]) => ds.filter((d) => d.source === 'pychivalry'));
                const codes = new Set(
                    shown.map((d) => (typeof d.code === 'object' ? String(d.code.value) : '')),
                );
                assert.ok(codes.has('syntax/missing-closing-brace'), [...codes].join(', '));
                assert.ok(
                    shown.some((d) => d.severity === vscode.DiagnosticSeverity.Error) &&
                        shown.some((d) => d.severity === vscode.DiagnosticSeverity.Warning),
                    'errors and warnings',
                );
            },
        },
        {
            name: "7.11: hover answers with the spec's description",
            run: async () => {
                const file = path.join(mod, 'events', 'harvest_events.txt');
                const text = readFileSync(file, 'utf8');
                const hovers = await vscode.commands.executeCommand<vscode.Hover[]>(
                    'vscode.executeHoverProvider',
                    vscode.Uri.file(file),
                    at(text, 'is_adult', 3),
                );
                const value = hovers
                    .flatMap((h) => h.contents)
                    .map((c) => (c instanceof vscode.MarkdownString ? c.value : ''))
                    .join('\n');
                const doc = spec().data.buckets.triggers['is_adult']?.doc ?? '';
                assert.ok(doc !== '', 'the spec describes is_adult');
                // The hover escapes Markdown; its text without the escapes is the spec's own.
                assert.ok(value.replace(/\\(.)/g, '$1').includes(doc), `${value}\n---\n${doc}`);
                assert.match(value, /is_adult/);
            },
        },
        {
            name: '7.11: completion answers with what is valid at the place',
            run: async () => {
                const file = path.join(mod, 'events', 'harvest_events.txt');
                const text = readFileSync(file, 'utf8');
                const buckets = spec().data.buckets;
                const triggerOnly = Object.keys(buckets.triggers).filter(
                    (n) => !(n in buckets.effects) && !(n in buckets.links),
                );
                const effectOnly = Object.keys(buckets.effects).filter(
                    (n) => !(n in buckets.triggers) && !(n in buckets.links),
                );
                const list = await vscode.commands.executeCommand<vscode.CompletionList>(
                    'vscode.executeCompletionItemProvider',
                    vscode.Uri.file(file),
                    at(text, 'save_scope_as = harvest_host'),
                );
                const offered = new Set(list.items.map(labelOf));
                assert.ok(
                    effectOnly.some((n) => offered.has(n)),
                    'an effect in the immediate block',
                );
                assert.deepEqual(
                    triggerOnly.filter((n) => offered.has(n)),
                    [],
                    'no trigger in an effect block',
                );
            },
        },
        {
            name: "7.11: the agent server's definition is given to VS Code's AI, with the game folder",
            run: async () => {
                const definitions = await theExt().exports.definitions();
                assert.equal(definitions.length, 1);
                const installed = await theExt().exports.agentServer;
                assert.ok(!isInside(installed.dir, theExt().extensionPath), installed.dir);
                assert.deepEqual(definitions[0]?.args.slice(-2), ['--vanilla', game]);
            },
        },
        {
            name: "7.7, 7.11: the command line runs from the terminal's path",
            run: async () => {
                const launcher = await theExt().exports.commandLine;
                const run = await pychivalryInTerminal(path.join(work, 'version'), ['--version']);
                assert.equal(run.code, 0, run.stderr);
                assert.match(run.stdout, /^pychivalry \d+\.\d+\.\d+\r?\n$/);
                // The `pychivalry` the terminal found is the launcher in global storage.
                const found = run.found.split(/\r?\n/)[0] ?? '';
                assert.ok(sameFile(found, launcher), `${found} is not ${launcher}`);
                assert.equal(path.basename(path.dirname(found)), BIN_FOLDER);
            },
        },
        {
            name: '7.9: the editor, the command line and the agent server give the same findings',
            run: async () => {
                const report = await assertSameAnswers(theExt().exports, mod, game, work);
                console.log(`  same answers: ${JSON.stringify(report)}`);
                assert.ok(report.bySeverity.error > 0 && report.bySeverity.warning > 0);
            },
        },
        {
            name: '10.4: the editor, the command line and the agent server go to the same GUI definitions',
            run: async () => {
                // The copy's GUI file (run.ts): a template, and a type written in other letter
                // case than its definition, which the game compares in lower case (part D1).
                const compared = await assertSameDefinitions(
                    theExt().exports,
                    mod,
                    game,
                    work,
                    GUI_FILE,
                    ['Harvest_Gui_Background', 'Harvest_Gui_Button'],
                );
                assert.equal(compared, 2);
            },
        },
        {
            name: '8.9: the editor, the command line and the agent server format alike',
            run: async () => {
                const report = await assertSameFormatting(theExt().exports, mod, work);
                console.log(`  same formatting: ${JSON.stringify(report)}`);
                // The planted mod is in the format but for its formatting defect; the copy's one
                // file written with `\n` breaks (run.ts) is the other file each surface changes.
                assert.ok(report.changed >= 2, 'files the formatter changes');
                assert.ok(report.left > 0, 'files with a parse error, left as they are');
            },
        },
        {
            name: "11.7: the game's log against the mod: its findings apart from pychivalry's own, read again when it changes",
            run: async () => {
                const logs = path.join(work, 'game logs');
                mkdirSync(logs, { recursive: true });
                const log = path.join(logs, 'error.log');
                const original = readFileSync(given('PYCHIVALRY_TEST_LOG'));
                writeFileSync(log, original);
                const fromLog = (): { uri: vscode.Uri; d: vscode.Diagnostic }[] =>
                    vscode.languages
                        .getDiagnostics()
                        .filter(([uri]) => isInside(uri.fsPath, mod))
                        .flatMap(([uri, ds]) =>
                            ds.filter((d) => d.source === LOG_SOURCE).map((d) => ({ uri, d })),
                        );
                const shown = await vscode.commands.executeCommand<ShownLog | undefined>(
                    SHOW_GAME_LOG,
                    vscode.Uri.file(log),
                );
                assert.ok(shown !== undefined, 'the command answered');
                assert.equal(shown.answer.error, null);
                assert.ok(shown.shown > 0);
                assert.equal(fromLog().length, shown.shown);
                const trigger = fromLog().find((x) => x.d.code === 'unknown_trigger_X');
                assert.ok(trigger !== undefined, 'the unknown trigger is shown');
                assert.ok(
                    sameFile(trigger.uri.fsPath, path.join(mod, 'events', 'harvest_events.txt')),
                );
                assert.equal(trigger.d.range.start.line, 10);
                assert.match(
                    trigger.d.message,
                    /^error\.log line 1: Unknown trigger 'is_imprisonned'/,
                );
                // pychivalry's own findings are still there, apart.
                assert.ok(
                    vscode.languages
                        .getDiagnostics()
                        .some(
                            ([uri, ds]) =>
                                isInside(uri.fsPath, mod) &&
                                ds.some((d) => d.source === 'pychivalry'),
                        ),
                );
                // Watched: a line the game would add is read again, with nothing written by pychivalry.
                const api = theExt().exports;
                const more = new Promise<ShownLog>((resolve, reject) => {
                    const timer = setTimeout(() => {
                        reject(new Error('the watched log was not read again'));
                    }, 60_000);
                    const listening = api.gameLog.onShown((s) => {
                        if (s.shown > shown.shown) {
                            clearTimeout(timer);
                            listening.dispose();
                            resolve(s);
                        }
                    });
                });
                await vscode.commands.executeCommand(WATCH_GAME_LOG, vscode.Uri.file(log));
                const added = "Unknown effect 'add_piety_experiance'\r\n";
                appendFileSync(log, added);
                const again = await more;
                assert.equal(again.shown, shown.shown + 1);
                assert.deepEqual(readFileSync(log), Buffer.concat([original, Buffer.from(added)]));
                await vscode.commands.executeCommand(CLEAR_GAME_LOG);
                assert.equal(fromLog().length, 0);
            },
        },
        {
            name: '8.5: on-type formatting answers in the editor: a } typed first on its line',
            run: async () => {
                const file = path.join(work, 'on-type', 'common', 'scripted_effects', 'typed.txt');
                mkdirSync(path.dirname(file), { recursive: true });
                writeFileSync(file, 'typed_effect = {\n\tadd_gold = 1\n\t\t}\n');
                const uri = vscode.Uri.file(file);
                await vscode.workspace.openTextDocument(uri);
                const edits = await vscode.commands.executeCommand<vscode.TextEdit[]>(
                    'vscode.executeFormatOnTypeProvider',
                    uri,
                    new vscode.Position(2, 3),
                    '}',
                    { tabSize: 4, insertSpaces: true },
                );
                assert.equal(edits.length, 1);
                assert.equal(edits[0]?.newText, '');
            },
        },
        // Build step 12's views last: the call hierarchy opens every file of the mod that defines
        // something in the editor, and the cases before compare answers for files not open.
        {
            name: '12.1: the CK3 Explorer holds the definitions of the index, each opening at its key',
            run: async () => {
                const report = await assertExplorerIsIndex(
                    theExt().exports,
                    theExt().extensionPath,
                    spec(),
                    mod,
                    game,
                );
                console.log(`  CK3 Explorer: ${JSON.stringify(report)}`);
            },
        },
        {
            name: "12.2: VS Code's call hierarchy is the core's call graph, for every definition of the mod",
            run: async () => {
                const report = await assertCallHierarchy(spec(), mod, game);
                console.log(`  call hierarchy: ${JSON.stringify(report)}`);
            },
        },
        {
            name: '12.3: Expand Selection grows through the syntax tree, in a script and a localization file',
            run: async () => {
                await assertSelectionRanges(mod);
            },
        },
    ];
}
