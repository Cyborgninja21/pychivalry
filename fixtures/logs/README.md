# Game logs

Test logs for the game-log analysis of build step 11 ([docs/game-log.md](../../docs/game-log.md)):
the game's real logs, captured, and logs written by hand.

| Folder | What it holds |
| --- | --- |
| [captured/](captured/) | **The game's real logs**: the eight captures of item 11.1, made on the analysis machine on 2026-11-28 on the owner's word (docs/decisions.md, decision 200), each with its capture record; committed after the check of each file for names and paths (decision 202; [docs/game-log-capture.md](../../docs/game-log-capture.md#before-the-logs-are-committed)), which found nothing but the game's own text |
| [loaded/](loaded/) | The repository's own mod a capture loaded, **as it was when the capture loaded it**: the planted-defect mod and its manifest at the first planted capture's commit, since the mod was corrected (decision 214) and its lines moved |
| [hand-made/](hand-made/) | Logs written by hand from the spec package's catalogue messages, before any capture: each line a catalogue template filled with names and files of the planted-defect mod (`fixtures/defects/mod/`, over the game stub `fixtures/game/planted-defects/`), or a catalogue text the matcher does not use |

## The captured logs

`captured/<name>/capture.json` is the record the capture wrote (format 2: the owner's decision,
the game build 1.21.0.3, the executable's SHA-256, the options, the mods, how the wait ended, each
log's size, SHA-256 and lines, what the scrubber replaced); `captured/<name>/logs/` holds the 16
logs it kept, **as it kept them**: never edited. A log larger than 64 KiB is committed gzipped
(`gzip -n -9`, named `<log>.gz`), every other as it is, the empty ones too (decision 206). Each
log's SHA-256, read decompressed, is its record's (`packages/core/src/log/captured.test.ts`).

| Capture | Options | Mods | Committed |
| --- | --- | --- | ---: |
| `base-game-no-debug` | none | none | 144 KB |
| `base-game` | `-debug_mode` | none | 145 KB |
| `planted-defects` | `-debug_mode` | the planted-defect mod | 292 KB |
| `corpus-balance-of-power-ui` | `-debug_mode` | Balance of Power UI | 154 KB |
| `corpus-divine-intervention` | `-debug_mode` | Divine Intervention Cheat Menu | 180 KB |
| `corpus-elf-destiny` | `-debug_mode` | Elf Destiny | 201 KB |
| `corpus-rice` | `-debug_mode` | RICE | 130 KB |
| `corpus-viet-events` | `-debug_mode` | VIET Events | 145 KB |

1.39 MB in all, 136 files, from 61.7 MB of logs as kept (the planted-defect capture's three main
logs are 53 MB, one message written 99,959 times). The game's folders are written `<game dir>`,
the mod's `<mod 0>`, as the capture's scrubber wrote them. What they show, each claim with its
line, is [docs/game-log.md](../../docs/game-log.md).

**Which tests read them**: `packages/core/src/log/captured.test.ts` (every test in it reads a real
log): the bytes against each record, the line prefix and the line breaks of every entry, what debug
mode adds, each capture's figures, the 55 entries that name no place, the planted defects the game
reported at load, tied to their files and lines (the two in messages the catalogue lacks by the
place they write), and, where the game and the corpus are, every capture's ties;
`tools/src/game-log/capture.test.ts` reads each `debug.log` for how far its load got.

## The mods as loaded

A captured log names lines of the mod it loaded, as the mod was then. `loaded/planted-defects/`
holds the planted-defect mod (`mod/`) and its manifest (`manifest.json`) exactly as
`fixtures/defects/` held them at pychivalry commit `57c48aa`, the commit the eight captures ran at
(decision 206): the mod was unchanged from that commit until the correction of decision 214, which
moved lines of three of its files. `captured.test.ts` ties the planted capture's log over this copy
and checks the defects it names against this manifest, and holds the copy's descriptor to the name
the capture record gives the mod. It is never handed to an agent, and nothing else reads it.

## The hand-made logs

Each was written by hand from catalogue templates before any capture. They hold what the matcher
does with a log the game's line prefix opens no entry of (each line read on its own), and with the
catalogue's three templates of several lines, which no real log has shown; they do **not** show
what the game writes, which the captured logs do. Wherever a template has an `at {}`, its value is
the bare path of the file, with no line.

| File | Lines | What it shows |
| --- | --- | --- |
| `planted-defects.log` | 18, Windows line breaks | Seventeen catalogue messages about the planted-defect mod and its game stub, one of them over two lines (a template whose text holds a newline). No line prefix. `packages/core/src/log/analyze.test.ts` holds each line to its message and to the places it ties to: 14 to the mod, 1 to the base game, 2 to nothing |
| `planted-defects-stand-in-prefix.log` | 18, Unix line breaks | The same lines, the first line of each message after a stand-in prefix, `hand-made line NN \| `, which no game writes. The same messages and places come out with that prefix not given (read line by line) and given as a pattern (read by entries) |
| `unmatched.log` | 3 | Lines the matcher must list as unmatched: a template with too little fixed text, filled (`ERROR: %s`); a text the package marks as no message (a line of the game's own documentation); and a catalogue message cut short |
| `unmatched-placed.log` | 3 | Lines the matcher lists as unmatched that write a place in the game's form (decision 215): the same template with too little fixed text, `ERROR: %s`, filled with a place in the mod (`common/decisions/harvest_decisions.txt line: 9`), a place in the game stub, and no place. The core, the command line, the agent server (the same answers) and the language server tie the first two to their places, the message still unmatched |

The test `every line of the hand-made logs is made from the catalogue` checks that the first two
match with no line left over, and what each line of the third and the fourth comes from. Their bytes are kept
exact on every platform (`.gitattributes`).
