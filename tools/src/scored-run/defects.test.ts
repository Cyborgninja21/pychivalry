/**
 * The planted-defect fixture, `fixtures/defects/` (docs/PLAN.md item 6.7): its manifest
 * describes its mod line for line, and the checker, over the fixture's game stub, reports
 * exactly the planted defects on `mod/` and nothing at all on `reference/`.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { inventoryRows, openSpec } from '@pychivalry/core';
import { readGameBuild } from '../game.js';
import { repoRoot } from '../util.js';
import { checkMod, filesIn } from './graders.js';
import {
    committedManifest,
    DEFECTS_DIR,
    linesOf,
    manifestShapeProblems,
    reportedAt,
} from './manifest.js';

const root = repoRoot();
const manifest = committedManifest(root);
const spec = openSpec(path.join(root, 'spec'));
const modDir = path.join(root, DEFECTS_DIR, 'mod');
const referenceDir = path.join(root, DEFECTS_DIR, 'reference');
const gameDir = path.join(root, ...manifest.game.split('/'));

function modLines(file: string): string[] {
    return linesOf(readFileSync(path.join(modDir, ...file.split('/')), 'utf8')).map((l, i) =>
        i === 0 ? l.replace(/^\uFEFF/, '') : l,
    );
}

test('the manifest has the shape its reader states', () => {
    const value = JSON.parse(
        readFileSync(path.join(root, DEFECTS_DIR, 'manifest.json'), 'utf8'),
    ) as unknown;
    assert.deepEqual(manifestShapeProblems(value), []);
});

test('every error and warning code is planted at least once, and only codes of this build', () => {
    const codes = manifest.defects.map((d) => d.code);
    const rows = new Map(inventoryRows().map((r) => [r.code as string, r]));
    for (const code of codes) {
        assert.ok(rows.has(code), `${code} is a code of this build`);
    }
    const planted = new Set(codes);
    // The `style/` family's warnings too (the owner's word of 2026-11-23): a file not in the
    // format, and a file not UTF-8.
    const severe = [...rows.values()].filter(
        (r) => r.severity === 'error' || r.severity === 'warning',
    );
    assert.ok(severe.some((r) => r.code === 'style/not-formatted'));
    assert.ok(severe.some((r) => r.code === 'style/not-utf8'));
    assert.deepEqual(
        severe.filter((r) => !planted.has(r.code)).map((r) => r.code),
        [],
        'every error and warning code',
    );
    // Advice codes come in only once every error and warning code is planted (it is).
    assert.ok(codes.length >= severe.length);
});

test('the mod is hard enough to tell servers apart: defects that need a lookup, that interact, that are fixed elsewhere', () => {
    // tools/scored-run/README.md, proposal 1 of the first test sessions: every session fixed
    // every defect of the first mod in about a minute. The mod plants some codes more than
    // once, puts the fix of some defects in another file or on another line than the
    // finding, and has look-alikes close to the defects.
    const codes = manifest.defects.map((d) => d.code);
    const twice = [...new Set(codes)].filter((c) => codes.filter((x) => x === c).length > 1);
    assert.ok(twice.length >= 4, `codes planted more than once: ${twice.join(', ')}`);
    const elsewhere = manifest.defects.filter((d) =>
        d.fix.some((r) => r.file !== d.file || (r.lines !== undefined && r.lines[0] > d.line)),
    );
    assert.ok(elsewhere.length >= 5, `${String(elsewhere.length)} fixed elsewhere`);
    assert.ok(
        manifest.look_alikes.length >= 25,
        `${String(manifest.look_alikes.length)} look-alikes`,
    );
    const files = filesIn(modDir);
    const lines = files.reduce(
        (n, f) => n + linesOf(readFileSync(path.join(modDir, ...f.split('/')), 'utf8')).length,
        0,
    );
    assert.ok(
        files.length >= 15 && lines >= 500,
        `${String(files.length)} files, ${String(lines)} lines`,
    );
});

test("each defect's text and each look-alike's text is its line of mod/", () => {
    for (const d of manifest.defects) {
        assert.equal(
            modLines(d.file)[d.line - 1],
            d.text,
            `${d.code} at ${d.file}:${String(d.line)}`,
        );
        for (const r of d.fix) {
            const count = modLines(r.file).length;
            for (const n of [...(r.lines ?? []), ...(r.insert ?? [])]) {
                assert.ok(n <= count, `${d.code}: ${r.file} has no line ${String(n)}`);
            }
        }
    }
    for (const l of manifest.look_alikes) {
        assert.equal(
            modLines(l.file)[l.line - 1],
            l.text,
            `look-alike at ${l.file}:${String(l.line)}`,
        );
    }
    const places = manifest.look_alikes.map((l) => `${l.file}:${String(l.line)}`);
    assert.equal(new Set(places).size, places.length, 'each look-alike is listed once');
    for (const d of manifest.defects) {
        assert.ok(
            !places.includes(`${d.file}:${String(d.line)}`),
            `${d.code} is not on a look-alike line`,
        );
    }
});

test('some look-alikes sit inside a fix range, where only their own grader protects them', () => {
    const inside = manifest.look_alikes.filter((l) =>
        manifest.defects.some((d) =>
            d.fix.some(
                (r) =>
                    r.file === l.file &&
                    r.lines !== undefined &&
                    r.lines[0] <= l.line &&
                    l.line <= r.lines[1],
            ),
        ),
    );
    assert.ok(inside.length >= 1);
    assert.ok(inside.length < manifest.look_alikes.length);
});

test('mod/ and reference/ hold the same files', () => {
    assert.deepEqual(filesIn(referenceDir), filesIn(modDir));
});

test('the game stub states the build of the committed spec', () => {
    assert.equal(readGameBuild(gameDir), spec.version);
});

test('the checker reports exactly the planted defects on mod/, at every severity', () => {
    const found = checkMod(spec, gameDir, modDir)
        .map((f) => `${f.code} ${f.file}:${String(f.line)}`)
        .sort();
    const planted = manifest.defects
        .flatMap((d) => reportedAt(d).map((p) => `${d.code} ${p.file}:${String(p.line)}`))
        .sort();
    assert.deepEqual(found, planted);
});

test('the checker reports nothing on reference/, at any severity', () => {
    assert.deepEqual(checkMod(spec, gameDir, referenceDir), []);
});

test('with unused keys on or off, neither mod/ nor reference/ has one: the setting changes nothing', () => {
    // localization/unused-key is on by default in the one runner and in the agent server's
    // check since 2026-11-23 (replacing decision 76); the fixture means the same either way.
    for (const dir of [modDir, referenceDir]) {
        assert.deepEqual(
            checkMod(spec, gameDir, dir).filter((f) => f.code === 'localization/unused-key'),
            [],
        );
    }
    assert.equal(checkMod(spec, gameDir, referenceDir, { unusedKeys: false }).length, 0);
});

/**
 * The unflooded copy of the planted mod, `fixtures/defects/mod-unflooded/` (docs/decisions.md,
 * decision 211): the planted mod with only its flooding defect taken out, for the ninth capture of
 * item 11.1. The first planted capture's `error.log` stopped at 100,000 entries, 99,959 of them the
 * game's message for the condition written beside the `trigger` of a `triggered_desc`
 * (`structure/triggered-desc-other-field`, `events/harvest_faith_events.txt:24`). The copy keeps
 * every other byte of the mod, and that line is left empty, so that every other defect and
 * look-alike stays at the line the manifest gives it: its manifest is the planted mod's but for
 * that one defect, and these tests hold it so.
 */
const unfloodedDir = path.join(root, DEFECTS_DIR, 'mod-unflooded');
const FLOODING = {
    code: 'structure/triggered-desc-other-field',
    file: 'events/harvest_faith_events.txt',
};

test('the unflooded copy is the planted mod, byte for byte, but for its name and the flooding defect', () => {
    assert.deepEqual(filesIn(unfloodedDir), filesIn(modDir));
    const flooding = manifest.defects.filter(
        (d) => d.code === FLOODING.code && d.file === FLOODING.file,
    );
    assert.equal(flooding.length, 1, 'the flooding defect is planted once');
    const line = flooding[0]?.line ?? 0;
    for (const file of filesIn(modDir)) {
        const planted = readFileSync(path.join(modDir, ...file.split('/')));
        const copy = readFileSync(path.join(unfloodedDir, ...file.split('/')));
        if (file === 'descriptor.mod') {
            // Only its name: the game and the capture record tell the two mods apart by it.
            const a = planted.toString('utf8').split('\n');
            const b = copy.toString('utf8').split('\n');
            assert.deepEqual(
                a.map((l, i) => (l === b[i] ? null : [l, b[i]])).filter((d) => d !== null),
                [
                    [
                        'name="Fixture: planted defects (Harvest Festival)"',
                        'name="Fixture: planted defects, unflooded (Harvest Festival)"',
                    ],
                ],
            );
        } else if (file === FLOODING.file) {
            // The defect's line left empty, every other line as it is: the condition beside the
            // trigger dropped, so no line moves.
            const a = planted.toString('latin1').split('\r\n');
            const b = copy.toString('latin1').split('\r\n');
            assert.equal(b.length, a.length, file);
            assert.deepEqual(
                a.map((l, i) => (l === b[i] ? null : i + 1)).filter((n) => n !== null),
                [line],
            );
            assert.equal(b[line - 1], '');
        } else {
            assert.ok(planted.equals(copy), `${file} is the planted mod's`);
        }
    }
});

test('the checker reports on the unflooded copy exactly the planted defects but the flooding one', () => {
    const found = checkMod(spec, gameDir, unfloodedDir)
        .map((f) => `${f.code} ${f.file}:${String(f.line)}`)
        .sort();
    const planted = manifest.defects
        .filter((d) => !(d.code === FLOODING.code && d.file === FLOODING.file))
        .flatMap((d) => reportedAt(d).map((p) => `${d.code} ${p.file}:${String(p.line)}`))
        .sort();
    assert.equal(planted.length, found.length);
    assert.deepEqual(found, planted);
});

/**
 * The scripted-effect mod, `fixtures/defects/mod-scripted-gold/` (docs/decisions.md, decision
 * 223): a mod whose only fault is a negative `add_gold` in a scripted effect's body, called from a
 * hidden event that `on_game_start` runs, for one capture that shows whether the game refuses the
 * amount there as it refused it in a decision's effect and an event's option (the first planted
 * capture). Never handed to an agent. The checker reports on it that one finding and nothing else,
 * over the planted mod's game stub, so that the capture's log has one fault of the mod to show.
 */
const scriptedGoldDir = path.join(root, DEFECTS_DIR, 'mod-scripted-gold');

test('the scripted-effect mod has one fault: the negative add_gold in its scripted effect', () => {
    assert.deepEqual(filesIn(scriptedGoldDir), [
        'common/on_action/fixture_gold_on_actions.txt',
        'common/scripted_effects/fixture_gold_effects.txt',
        'descriptor.mod',
        'events/fixture_gold_events.txt',
    ]);
    const found = checkMod(spec, gameDir, scriptedGoldDir).map(
        (f) => `${f.severity} ${f.code} ${f.file}:${String(f.line)}`,
    );
    assert.deepEqual(found, [
        'error fields/negative-amount common/scripted_effects/fixture_gold_effects.txt:2',
    ]);
    assert.match(
        readFileSync(
            path.join(scriptedGoldDir, 'common', 'scripted_effects', 'fixture_gold_effects.txt'),
            'utf8',
        ),
        /^\uFEFF# .*\r\nfixture_gold_take_effect = \{ add_gold = -10 \}\r\n$/,
    );
    assert.match(
        readFileSync(path.join(scriptedGoldDir, 'descriptor.mod'), 'utf8'),
        /^name="Fixture: negative add_gold in a scripted effect"$/m,
    );
});
