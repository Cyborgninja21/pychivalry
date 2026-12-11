/**
 * The two commands that launch the game (docs/game-log-capture.md): `game capture-log`, one
 * capture of item 11.1, and `scored in-game-load`, one result of the authoring run through the
 * in-game load of item 11.8. Only on the analysis machine, only on the owner's word: the guard
 * (`PYCHIVALRY_OWNERS_WORD`) is read before any other variable, path or file, and its decision
 * must name the command being started (decision 205). Every folder is a variable with no default,
 * so nothing reaches a folder no one named.
 *
 * | Variable | Meaning |
 * | --- | --- |
 * | `PYCHIVALRY_OWNERS_WORD` | `decision <n>`: the row of docs/decisions.md recording the owner's word for a launch by this command |
 * | `CK3_INSTALL_PATH` | The game's install folder (holding `binaries/` and `launcher/`) |
 * | `CK3_USER_PATH` | The user's game folder (holding `dlc_load.json`, `logs/` and `mod/`) |
 * | `CAPTURE_OUT` | A new folder for the captured logs and the record |
 * | `CAPTURE_MODS` | `game capture-log`: the mod folders to load, comma-separated; empty for the base game alone |
 * | `CAPTURE_OPTIONS` | The launch options, space-separated (`-debug_mode`); none by default |
 * | `SCORED_BASE`, `SCORED_RESULT` | `scored in-game-load`: the result's base mod and the result |
 *
 * `game capture-log` writes `capture.json`, `logs/` and, when the game wrote a crash report,
 * `crashes/` into `CAPTURE_OUT`; `scored in-game-load` writes a capture folder of each, `without/`
 * and `with/`, and `grade.json` (docs/game-log-capture.md, "What the harness runs").
 */

import { homedir } from 'node:os';
import path from 'node:path';
import { capture, type CaptureRecord } from './capture.js';
import { ownersWord, OWNERS_WORD_VARIABLE, type LaunchCommand } from './guard.js';
import { inGameLoad } from './in-game-load.js';
import { CommandError, EXIT } from '../util.js';

type Env = Readonly<Record<string, string | undefined>>;

function required(env: Env, name: string): string {
    const value = env[name];
    if (value === undefined || value.trim() === '') {
        throw new CommandError(`${name} is required: no default is assumed`, EXIT.usage);
    }
    return path.resolve(value);
}

/** The game's executable in an install, as the spec work started it: directly. */
function executable(installDir: string): string {
    return path.join(installDir, 'binaries', process.platform === 'win32' ? 'ck3.exe' : 'ck3');
}

function common(root: string, env: Env, command: LaunchCommand) {
    // The guard first, for the command being started: nothing is read before it holds.
    const decisionsFile = path.join(root, 'docs', 'decisions.md');
    ownersWord(env[OWNERS_WORD_VARIABLE], decisionsFile, command);
    const installDir = required(env, 'CK3_INSTALL_PATH');
    return {
        ownersWord: env[OWNERS_WORD_VARIABLE],
        decisionsFile,
        installDir,
        start: { command: executable(installDir), args: [] },
        options: (env['CAPTURE_OPTIONS'] ?? '').split(/\s+/).filter((o) => o !== ''),
        userDir: required(env, 'CK3_USER_PATH'),
        home: homedir(),
        outDir: required(env, 'CAPTURE_OUT'),
        log: (line: string) => {
            process.stdout.write(`${line}\n`);
        },
    };
}

/** `game capture-log`. */
export async function captureFromEnv(root: string, env: Env): Promise<number> {
    const c = common(root, env, 'game:capture-log');
    const mods = (env['CAPTURE_MODS'] ?? '')
        .split(',')
        .map((m) => m.trim())
        .filter((m) => m !== '')
        .map((m) => path.resolve(m));
    const record = await capture({ ...c, command: 'game:capture-log', mods });
    process.stdout.write(
        `capture: ${record.ended} after ${String(record.seconds)} s; ${String(record.logs.length)} logs; mod list restored ${record.dlc_load.identical ? 'byte for byte' : 'NOT identical'}, ${record.dlc_load.time_identical ? 'with its time' : 'its time NOT the original'}\n`,
    );
    // What the scrubber took out of each log kept, for the check before the logs are committed
    // (docs/game-log-capture.md, "Before the logs are committed").
    for (const log of record.logs) {
        const replaced = Object.entries(log.replaced)
            .map(([placeholder, count]) => `${placeholder} ${String(count)}`)
            .join(', ');
        process.stdout.write(
            `  ${log.name}: ${String(log.lines)} lines; replaced: ${replaced === '' ? 'nothing' : replaced}\n`,
        );
    }
    printLaunch(record);
    return record.dlc_load.identical &&
        record.dlc_load.time_identical &&
        record.descriptors_removed &&
        record.ended !== 'timeout'
        ? EXIT.ok
        : EXIT.failed;
}

/** How far loading got, and any crash report kept, with what was replaced in each text file. */
function printLaunch(record: CaptureRecord): void {
    const r = record.reached;
    process.stdout.write(
        r === null
            ? '  reached: no debug.log\n'
            : `  reached: debug.log line ${String(r.last_entry.line)}: ${r.last_entry.text}\n  last loaded: ${r.last_loaded === null ? 'none' : `debug.log line ${String(r.last_loaded.line)}: ${r.last_loaded.text}`}\n`,
    );
    for (const crash of record.crashes) {
        process.stdout.write(`  crash report kept: crashes/${crash.name}\n`);
        for (const f of crash.files) {
            const replaced = Object.entries(f.replaced)
                .map(([placeholder, count]) => `${placeholder} ${String(count)}`)
                .join(', ');
            process.stdout.write(
                `    ${f.path}: ${String(f.bytes)} bytes; ${f.binary ? 'binary, kept as it is, never committed' : `replaced: ${replaced === '' ? 'nothing' : replaced}`}\n`,
            );
        }
    }
}

/** `scored in-game-load`. */
export async function inGameLoadFromEnv(root: string, env: Env): Promise<number> {
    const c = common(root, env, 'scored:in-game-load');
    const result = await inGameLoad({
        ...c,
        specDir: path.join(root, 'spec'),
        baseDir: required(env, 'SCORED_BASE'),
        resultDir: required(env, 'SCORED_RESULT'),
    });
    const g = result.grade;
    for (const [which, record] of [
        ['without the content', result.without],
        ['with the content', result.with],
    ] as const) {
        process.stdout.write(
            `${which}: ${record.ended} after ${String(record.seconds)} s, exit code ${String(record.exit_code)}\n`,
        );
        printLaunch(record);
    }
    process.stdout.write(
        `in-game load: ${g.held ? 'held' : 'did not hold'}: ${String(g.added.length)} lines naming the result's ${String(g.files.length)} files or ${String(g.events.length)} events added; the result's launch ${g.loaded ? 'loaded' : 'ended by itself or left a crash report'}\n`,
    );
    for (const e of g.events_loaded) {
        process.stdout.write(
            `  ${e.file}: ${e.line === null ? 'no Loaded line for it in debug.log' : `loaded, debug.log line ${String(e.line)}`}\n`,
        );
    }
    for (const line of g.added) {
        process.stdout.write(
            `  ${line.file ?? `event ${line.event ?? ''}`}: log line ${String(line.line)}: ${line.messages.join(' or ') || 'no catalogue message'}\n`,
        );
    }
    // Each capture put the mod list back, with its time, and took its descriptors away, as one
    // capture's command asks of itself.
    const restored = [result.without, result.with].every(
        (r) => r.dlc_load.identical && r.dlc_load.time_identical && r.descriptors_removed,
    );
    if (!restored) {
        process.stdout.write('in-game load: a capture did not put the mod list back as it was\n');
    }
    return g.held && restored ? EXIT.ok : EXIT.failed;
}
