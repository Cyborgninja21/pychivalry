/**
 * A stand-in for the game, for the capture's tests only: never the game, and nothing like it but
 * what the capture watches. Started as `node stand-in-game.js <user dir> [--exit] [--crash]
 * [options]`, it reads `dlc_load.json` and the descriptors it names, writes `logs/error.log` (a
 * line for each file of an enabled mod that holds the word `stand_in_defect`, written from the
 * catalogue's `Error: "%s" in file: "%s" near line: %d` with the message `Unknown trigger '%s'`)
 * and `logs/debug.log` (each line after the game's line prefix: its start, the event manager's
 * `Loaded [<n>] events from '<file>'` for each file of an enabled mod's `events/`, and a last
 * line), then waits to be stopped; with `--exit` it ends by itself; with `--crash`, or when a file
 * of an enabled mod holds the word `stand_in_crash`, it writes a crash report as the game's crash
 * reporter does (`crashes/ck3_<n>/` with `exception.txt`, which
 * names the user's folder, `meta.yml` and a binary `dumps/minidump.dmp`) and ends by itself with
 * exit code 1.
 */

import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';

function filesUnder(dir: string, rel = ''): string[] {
    return readdirSync(path.join(dir, rel), { withFileTypes: true }).flatMap((e) => {
        const r = rel === '' ? e.name : `${rel}/${e.name}`;
        return e.isDirectory() ? filesUnder(dir, r) : [r];
    });
}

/** A line as the game writes one into `debug.log`: its prefix, then the message. */
function debugLine(source: string, message: string): string {
    return `[00:00:00][D][${source}]: ${message}\r\n`;
}

function main(): void {
    const [userDir, ...rest] = process.argv.slice(2);
    if (userDir === undefined) {
        process.exit(2);
    }
    const list = JSON.parse(readFileSync(path.join(userDir, 'dlc_load.json'), 'utf8')) as {
        enabled_mods?: string[];
    };
    const errors: string[] = [];
    const loaded: string[] = [];
    let crash = rest.includes('--crash');
    for (const descriptor of list.enabled_mods ?? []) {
        const text = readFileSync(path.join(userDir, descriptor), 'utf8');
        const dir = /^path="([^"]*)"/m.exec(text)?.[1];
        if (dir === undefined || !statSync(dir).isDirectory()) {
            continue;
        }
        for (const file of filesUnder(dir)) {
            if (readFileSync(path.join(dir, file), 'utf8').includes('stand_in_defect')) {
                errors.push(
                    `Error: "Unknown trigger 'stand_in_defect'" in file: "${file}" near line: 1`,
                );
            }
            if (readFileSync(path.join(dir, file), 'utf8').includes('stand_in_crash')) {
                crash = true;
            }
            if (file.startsWith('events/')) {
                loaded.push(
                    debugLine('jomini_eventmanager.cpp:621', `Loaded [1] events from '${file}' `),
                );
            }
        }
    }
    const logs = path.join(userDir, 'logs');
    mkdirSync(logs, { recursive: true });
    writeFileSync(path.join(logs, 'error.log'), errors.map((e) => `${e}\n`).join(''));
    writeFileSync(
        path.join(logs, 'debug.log'),
        [
            debugLine(
                'jomini_game_setup.cpp:351',
                `stand-in started with ${rest.join(' ')}, reading ${path.join(userDir, 'dlc_load.json')}`,
            ),
            ...loaded,
            debugLine('main.cpp:853', 'Total startup duration: 0.1 seconds'),
        ].join(''),
    );
    if (crash) {
        const crashes = path.join(userDir, 'crashes');
        let n = 0;
        while (existsSync(path.join(crashes, `ck3_${String(n)}`))) {
            n++;
        }
        const report = path.join(crashes, `ck3_${String(n)}`);
        mkdirSync(path.join(report, 'dumps'), { recursive: true });
        writeFileSync(
            path.join(report, 'exception.txt'),
            `Application: stand-in\r\nUnhandled exception while reading ${path.join(userDir, 'mod')}\r\n`,
        );
        writeFileSync(path.join(report, 'meta.yml'), 'version: stand-in\r\n');
        writeFileSync(
            path.join(report, 'dumps', 'minidump.dmp'),
            Buffer.from([0x4d, 0x44, 0x4d, 0x50, 0x00, 0x01, 0x02, 0x00]),
        );
        process.exit(1);
    }
    if (rest.includes('--exit')) {
        return;
    }
    setInterval(() => undefined, 1000);
}

main();
