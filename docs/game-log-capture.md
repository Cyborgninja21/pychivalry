# Capturing the game's logs, and the in-game load

The procedure for build step 11's captures (item 11.1 of [PLAN.md](PLAN.md)) and for the
authoring run's third grade, the in-game load (item 11.8), with the tooling that runs them.
Both launch the game, which happens only on the analysis machine and only on the owner's word
(AGENTS.md, rule 9). **The owner gave it for the eight captures of item 11.1** (decision 200,
2026-11-27). **The eight were made on 2026-11-28** on the analysis machine, each once, at pychivalry
commit `57c48aa`, and all passed; their logs are committed after the check below
(`fixtures/logs/captured/`, decision 206), and what they show is [game-log.md](game-log.md). No
launch of decision 200 is left. **On 2026-11-28 he gave it for three more launches** in two rows:
**a ninth capture**, the planted-defect mod without its flooding defect (decision 211,
`task game:capture-log`), and **the in-game load of item 11.8** on one authored result, two
launches of one command (decision 212, `task scored:in-game-load`). **Both were made on
2026-12-11, on game 1.21.1.1**, and are committed after the check below: the ninth capture in
`fixtures/logs/captured/planted-defects-unflooded/` (decision 225), the in-game load, its grade
held as then counted, in `fixtures/logs/captured/in-game-load-event-envoy-chain-1/` (decision 226), its result
recovered by a fetch-only run of the harness with no launch more. **On 2026-12-10 he gave it for
one more**: a capture of the scripted-effect mod `fixtures/defects/mod-scripted-gold/` (decision
223, `task game:capture-log`), made on 2026-12-11 on game 1.21.1.1 and committed in
`fixtures/logs/captured/scripted-effect-gold/` (decision 231). What the analysis machine's harness runs for them is
[below](#what-the-harness-runs). The tooling refuses to start without a recorded word, and its
tests run a stand-in, never the game.

The procedure is the one the spec work used for its documentation dumps (`pdx-parser-re`,
`research/oracle/1.21.0.3/README.md`, which launched the game twice on the analysis machine on
2026-11-21), adapted to a mod list and to keeping the logs.

## The guard

Every command here reads the variable `PYCHIVALRY_OWNERS_WORD` before anything else: it must be
`decision <n>`, and row `<n>` of [decisions.md](decisions.md) must be a decision of the area
`Game launch` whose text opens with "On the owner's word", holds the words the guard asks for
(`LAUNCH_WORDS` in `tools/src/game-log/guard.ts`: his word for a launch of the game, on the
analysis machine), and **names the command being started**, its task with the variable set to that
very row: `task game:capture-log` with `PYCHIVALRY_OWNERS_WORD=decision <n>`, or the same for
`task scored:in-game-load` (`launchNaming`; decision 205). A row that mentions a command only to
leave it out, or names it with another row's number, does not let it start. No variable, a value
of another form, a number with no row, a row of another area or one that only describes the guard
(decisions 194 and 199 among them), a row that does not name the command, and the command stops
with exit code 2 before it reads a folder, writes a file or starts a program. Recording the
word is the owner's, or done on his word, as for every decision.

**Decision 200** is that word for the eight captures below: `PYCHIVALRY_OWNERS_WORD=decision 200`,
which names `task game:capture-log`. **Decision 211** is it for the ninth capture alone,
`PYCHIVALRY_OWNERS_WORD=decision 211` with `task game:capture-log`, and **decision 212** for the
in-game load alone, `PYCHIVALRY_OWNERS_WORD=decision 212` with `task scored:in-game-load`.
**Decision 223** is it for the scripted-effect capture alone, `PYCHIVALRY_OWNERS_WORD=decision 223`
with `task game:capture-log`. Tests hold that each is accepted for its own command and refused for
the other, that each names its launches and says it covers nothing else, that decisions 200, 211
and 223 are the only rows of the page that start the capture and decision 212 the only one that
starts the in-game load, and that
decisions 194 and 199 are refused for both (`capture.test.ts`, through the tools' command line
too). Each capture record names the decision and the command it ran for (`owners_word`).

**The guard does not count launches** (decision 205): nothing durable that every launch sees
records them where it runs (each record goes to a new `CAPTURE_OUT` folder, and reaches the
repository only after the check below, if at all), a count in the user's game folder would leave a
file of pychivalry's there, and a count does not say which capture is which. The agent running the
captures makes each launch once; the committed records show afterwards what ran.

## Before a launch

On the analysis machine, as the spec work's launches had it:

1. The owner's word is recorded (above), for the launches named.
2. Steam is running and signed in; the desktop session is unlocked by the owner (no agent types a
   password); the machine is kept awake for the run.
3. The game build: the capture records the launcher's `rawVersion` and the executable's SHA-256,
   and a capture of another build is not compared with one of this line for line. The eight were
   made on the spec package's build, 1.21.0.3; Steam moved the analysis machine to 1.21.1.1 on
   2026-12-10, and the ninth capture and the in-game load were made on that (decision 222).
4. The repository is checked out there and built (`task build`): the tooling runs with Node
   (decision 201). Node 24 was installed there for the captures of 2026-11-28. If it is not, the
   agent coordinating the work comes back to the owner before any capture, and no agent installs
   it there on its own; nothing of the tooling is rewritten for PowerShell.
5. The launch runs in the logged-on user's desktop session, as the spec work's did: started over
   SSH through a one-shot scheduled task with interactive logon, so the game opens its window on
   that desktop.

## One capture

`task game:capture-log` (`tools/src/game-log/capture.ts`), every folder named, none assumed:

| Variable | Meaning |
| --- | --- |
| `PYCHIVALRY_OWNERS_WORD` | The guard, above |
| `CK3_INSTALL_PATH` | The game's install folder, holding `binaries/` and `launcher/` |
| `CK3_USER_PATH` | The user's game folder, holding `dlc_load.json`, `logs/` and `mod/` |
| `CAPTURE_MODS` | The mod folders to load, comma-separated, in order; empty for the base game alone |
| `CAPTURE_OPTIONS` | The launch options, space-separated: `-debug_mode` or none |
| `CAPTURE_OUT` | A new folder for the logs kept and the record |

1. **The mod list.** `dlc_load.json` is moved aside, untouched, as `dlc_load.json.pychivalry-capture`
   beside it (a byte copy is kept in `CAPTURE_OUT` as well), and a list of the capture's own is
   written in its place: its `enabled_mods` set to the capture's descriptors, the file's other keys
   kept. A file of that name already there stops the capture, nothing touched. Each mod gets a
   descriptor of its own in the user's `mod/` folder, `pychivalry_capture_<n>.mod`, whose `path`
   is the mod's folder; a file of that name already there stops the capture, unchanged.
2. **The launch.** `binaries/ck3.exe` (`binaries/ck3` elsewhere) started directly with the options,
   not through the launcher.
3. **The wait.** It ends when the logs go quiet: none of `error.log`, `debug.log` and `game.log`
   changes for 30 seconds after the first change since the launch, the measure of the spec work's
   1.20.0.2 launch. The game ending by itself ends the wait too. After 480 seconds the capture
   stops and records that it timed out. **Quiet logs are not always the main menu**: six of the
   eight captures of 2026-11-28 went quiet at the main menu or the end of start-up, but the
   planted-defect capture's logs stopped at 100,000 entries while the game was still loading
   ([game-log.md](game-log.md#the-captures)). The record says how the wait ended; what the game
   reached is read from its `debug.log`.
4. **The game is stopped**, and every log it wrote or changed since the launch is copied out, each
   folder of the machine in it written as a placeholder (`<user dir>`, `<game dir>`, `<mod n>`,
   `<home>`), so that what is kept may be committed: no home folder, no absolute path (AGENTS.md).
   How many times each placeholder was written in each log is counted, printed when the capture
   ends, and kept in the record (`scrub` in `capture.ts`).
5. **Any crash report is kept** (decision 216). Once the game is stopped, the capture waits until
   the user's `crashes/` folder has not changed for 5 seconds (60 at most), and copies every
   folder of it new or changed since the launch into its own `crashes/`: a text file scrubbed as
   the logs are, with its counts; a binary file, one holding a zero byte (the minidump), copied
   as it is and marked `binary`, never to be committed: it is the game's memory, which no scrub
   can check. The game's own folder stays where it wrote it. Where 1.21.0.3 writes a crash
   report: a folder of `crashes/` in the user's game folder, on Windows
   `Documents/Paradox Interactive/Crusader Kings III/crashes/`, the folder Paradox's support asks
   players for; the strings of the 1.21.0.3 executable name its parts beside its crash reporter
   (`pdx_crashreport.cpp`): a name starting `ck3_`, `exception.txt`, `meta.yml`,
   `dumps/minidump.dmp`, and the files it copies, `logs/debug.log`, `logs/error.log`,
   `logs/system.log`, `logs/game.log`, `pdx_settings.txt` and `last_save.ck3`. No captured log
   names a crash report, and none of the eight captures could have kept one: they kept `logs/`
   only. *Rice's game ended by itself with exit code 1 while it loaded its events, and no line of
   its logs says why ([game-log.md](game-log.md#why-rices-game-ended)): the case this is for.*
6. **How far loading got** is read from the `debug.log` kept: its last entry and its last
   `Loaded ...` entry (the event manager's `Loaded [<n>] events from '<file>'`, the only form of
   that word in the captures' `debug.log`s), each with its line (`reached`). For rice that is
   `Loaded [133] events from 'events/RICE_north_atlantic_events.txt'`, line 4,096, its last line;
   for the base game, the main menu (`Held the main menu`, line 4,506). The wait's end alone does
   not say it: quiet logs were not the main menu once.
7. **The mod list is put back**, whatever happened: the descriptors removed, and the original
   `dlc_load.json` moved back over the capture's list, the same file, so its bytes and its time are
   the original's. Its SHA-256 and its modified time, to the nanosecond the system gives, are
   compared with the original's; a capture whose list is not byte for byte the original, or whose
   time is not the original's, fails. *The captures of 2026-11-28 wrote the list back and set its
   time from Node's millisecond time: the bytes came back identical every time, but the analysis
   machine's harness, which compares the time to the file system's 100 ns, found it changed
   (decision 208). Moving the file aside and back keeps the time exactly, on every system.*
8. **The record**, `capture.json` (`capture_format` 4; the eight of 2026-11-28 are format 2): the
   owner's decision, the game build, the executable's SHA-256, the options, the mods by name, how
   the wait ended and after how long, the exit code, each log's size, SHA-256 and lines as kept,
   what was replaced in it (`replaced`: each placeholder of a folder given, with its count, 0 when
   never written), the mod list restored (`identical`, and since format 3 `time_identical`), and
   since format 4 the crash reports kept (`crashes`: each folder's name, and each file's path,
   size, SHA-256, `binary` and `replaced`) and how far loading got (`reached`). It names no folder
   of the machine.

## The captures of item 11.1

The eight launches decision 200 gives the owner's word for, each a capture as above, made on
2026-11-28 and kept under `fixtures/logs/captured/<name>/` with its record, after the check below:

| Name | Mods | Options | For |
| --- | --- | --- | --- |
| `base-game` | none | `-debug_mode` | The base game's own lines: what every other capture is read against |
| `base-game-no-debug` | none | none | What debug mode adds (MVP.md, open question 3) |
| `planted-defects` | the planted-defect mod, `fixtures/defects/mod/` | `-debug_mode` | Which of its 37 planted defects the game reports at load, at which line, in which message (item 11.5, open question 2) |
| `corpus-<slug>` | each of the five test mods of the corpus, one capture each | `-debug_mode` | Real mods' messages, matched and tied, the unmatched counted |

**The ninth capture**, on decision 211, made on 2026-12-11 on game 1.21.1.1 and committed
(decision 225; what it shows is
[game-log.md](game-log.md#the-ninth-capture-the-planted-mod-unflooded)):

| Name | Mods | Options | For |
| --- | --- | --- | --- |
| `planted-defects-unflooded` | the planted-defect mod with only its flooding `triggered_desc` defect taken out, `fixtures/defects/mod-unflooded/` | `-debug_mode` | The rest of the planted mod's load, which the first stopped at 100,000 entries: the four defects whose files it never reached, and whether the fifteen it read without reporting are reported when a database's load ends (item 11.5); and, since the mod's correction (decision 214), whether its look-alikes and themes now draw nothing |

**The scripted-effect capture**, on decision 223, made on 2026-12-11 (decision 231: the game
refuses it, [game-log.md](game-log.md#the-scripted-effect-capture)):

| Name | Mods | Options | For |
| --- | --- | --- | --- |
| `scripted-effect-gold` | `fixtures/defects/mod-scripted-gold/`: one scripted effect whose body is `add_gold = -10`, called from a hidden event that `on_game_start` runs, and nothing else | `-debug_mode` | Whether the game refuses a negative `add_gold` inside a scripted effect's body at load, as it did in a decision's effect and an event's option: 40 of the regrade's 100 errors rest on it (decisions 219, 220) |

## Before the logs are committed

On the owner's word (decision 202), the logs a capture keeps may be committed to this public
repository as test fixtures, in `fixtures/logs/captured/<name>/` beside their `capture.json`, **after
a check of each file for names and paths** by the agent that commits them. The scrubber writes as a
placeholder only the folders it was given; this check is what finds anything else.

1. **Start from what the scrubber replaced.** `task game:capture-log` prints, and `capture.json`
   holds (`replaced` of each log), each placeholder with the number of times it was written in each
   log. They say which logs named the machine's folders, and so which to read most closely. A
   count of 0 is no proof that a log names nothing of the machine.
2. **Search every file kept**, each log and `capture.json`, in any letter case, and look at every
   hit:
   - a path of the machine left: a drive letter and a separator (`C:\`, `c:/`), a network path (two
     backslashes and a name), a user's or home folder (`Users` and a separator, `/home/`,
     `AppData`, `OneDrive`), a short folder name (`~1`);
   - the user name the game ran under, the machine's own name, the Steam name the game ran under,
     and its 17-digit Steam ID (it starts `7656119`);
   - an e-mail address.

   The names of the second point are given to the search on its command line on the machine, and
   never written into a file of the repository, a commit message or a pull request.
3. **What a hit means.** A hit that is the game's own text (a catalogue message, a path inside the
   game's folders after `<game dir>`) may stay, and the pull request says which hits were the
   game's. Any other hit, and the file is **not committed**, nor edited by hand to take the hit out
   (the record holds the SHA-256 of the file the capture kept): it is left out, and the agent
   coordinating the work comes back to the owner.
4. **The bytes as kept.** Each log's SHA-256 in the repository is compared with its record before
   the commit (`captured.test.ts` holds it since); `fixtures/logs/** -text` in `.gitattributes`
   keeps their line breaks. **A log larger than 64 KiB is committed gzipped** (`gzip -n -9`,
   `<log>.gz`; decision 206), every other as it is, an empty one too.

The first and third points' search, with GNU `grep` (Git for Windows' shell has it), the names of
the second point in place of the three placeholders, over the logs as the capture kept them,
before any is gzipped (`-a`, so that a log `grep` takes for binary is still read; a committed
`.gz` is searched with `zgrep -a` the same way):

```sh
grep -rainE '\b[a-z]:[\\/]|\\\\[a-z0-9]|users[\\/]|/home/|appdata|onedrive|~1|7656119[0-9]{10}|[a-z0-9._%+-]+@[a-z0-9-]+\.[a-z]' fixtures/logs/captured/<name>/
grep -rainF -e '<user name>' -e '<machine name>' -e '<Steam name>' fixtures/logs/captured/<name>/
```

**The check of 2026-11-28**, on all 136 files of the eight captures (128 logs, eight records),
the gzipped ones read decompressed: the replaced counts named `<game dir>` 23 times in each
`debug.log` (the game's own folders, `Mounted Data: <game dir>/game/dlc/...`) and `<mod 0>` once in
each mod's `debug.log`, nothing else; **the search found no path of the machine, no e-mail and no
Steam ID, and neither the user name the game ran under nor the machine's name**, both read from the
run's own record on the machine that made the check. The Steam name is not in that record; no log
holds the word Steam, a Steam ID, or a line of the game's account code but its start
(`Starting up PDX SDK`). The words a wider search also found are the game's and the mods' own
(`window_personal_beliefs.gui`, `ducal_chase_01`, `pdx_account.cpp`). Nothing was left out. Two
things the check does not ask about, both the game's own text: `debug.log` names the machine's
graphics adapters, as the game lists them at start, and `error.log` the game rules of other mods
the user's own settings hold (`base-game/logs/error.log:10`); both are committed, and the owner
confirmed both stay as they are (decision 210).

**A crash report** a capture kept (decision 216) is checked the same way, file by file: each text
file of it after the same search, from what the scrubber replaced in it (`crashes` in the record);
**a binary file of it, the minidump, is never committed**, whatever the search says, since no scrub
or search can tell what memory of the machine it holds. It stays with the run's kept folders.

## What the captures answer

Then docs/game-log.md is written again from them (item 11.2): every question of its list
"What only a capture can settle" answered from what the logs show, and the matcher's line prefix
and place format set if the logs show one. "Done when" 1 of step 11 is read off the captures:
every message tied to a file and line or listed as unmatched, the unmatched count on record.

## The in-game load

The authoring run's third grade (MVP.md, "AI first": "loads in the game"),
`task scored:in-game-load` (`tools/src/game-log/in-game-load.ts`), for one result the authoring run
kept (`SCORED_KEEP`). **Decision 212 is the owner's word for it**, once, on one result: trial 1 of
the expert request `event-envoy-chain` of the release run, committed with its base mod in
`fixtures/requests/in-game-load/event-envoy-chain-1/` with its provenance
([fixtures/requests/in-game-load/](../fixtures/requests/in-game-load/README.md)): a scripted
trigger, a scripted effect, two events and their localization, all of it read at start, on the
empty base.

| Variable | Meaning |
| --- | --- |
| `PYCHIVALRY_OWNERS_WORD`, `CK3_INSTALL_PATH`, `CK3_USER_PATH`, `CAPTURE_OPTIONS`, `CAPTURE_OUT` | As for one capture |
| `SCORED_BASE` | The result's base mod: for decision 212, `fixtures/requests/in-game-load/event-envoy-chain-1/base/` |
| `SCORED_RESULT` | The result, the trial's mod folder as the run kept it: for decision 212, `fixtures/requests/in-game-load/event-envoy-chain-1/result/` |

1. The guard, then a capture of the base mod alone (`without/`), then of the result (`with/`):
   the same build, the same options.
2. **The content's files**: the result's files that are new or changed against its base mod.
3. **The grade holds when the result's `error.log` adds no line that names one of them, or one of
   the content's events** (decision 230; the events its `events/` files define, as the index reads
   them): for each file, the lines of the result's log naming it (its path inside the mod, either
   separator, any letter case) less the lines of the base mod's log naming it, and for each event
   the same with its id, as written and not inside a longer name. A file at a path the base mod or
   the base game also has is named in both, and only the lines more count. **And the result's
   launch must have loaded** (decision 216): one that ended by itself, or left a crash report,
   adds no line because it stopped, and does not hold.
4. Each added line is read against the catalogue, to say which message it is; each of the
   content's events files is given the line of the result's `debug.log` where the event manager
   says it read it (`events_loaded`), or none.
5. **`grade.json`** in `CAPTURE_OUT`, beside the two capture folders: the owner's decision, the
   build, the options, each launch summed up (mods, how it ended, exit code, crash reports, how far
   it got) and the grade. The command exits 0 when the grade holds and both captures put the mod
   list back as it was, 1 otherwise, 2 on bad usage or a refusal.

What the grade proves is "no new error at load that names the content's files or events". Whether the game
reports at load a defect in content that never runs is what the planted-defect captures show (item
11.5): the ninth, which reached the main menu, reported 33 of its 39 planted defects, none of them
layout or encoding ([game-log.md](game-log.md#the-ninth-capture-the-planted-mod-unflooded)). So
the grade is evidence that the content has none of the kinds the game reports at load, not that it
is right when it runs. Its place in the authoring record (a third measure beside validity and the
match to the request) was to be set once a real in-game load had run. **It has run** (decision 226,
2026-12-11, on game 1.21.1.1): the grade held, "Done when" 3 of step 11 is met, and the result is
committed with its two captures and `grade.json` in
`fixtures/logs/captured/in-game-load-event-envoy-chain-1/`
([game-log.md](game-log.md#the-captures-and-the-in-game-load)). Its result came home by a
fetch-only run of the harness, with no launch more. Counted as the grade counts since decision 230,
a line naming one of the content's events too, the one result's grade does not hold: its `error.log`
adds `Event authoring_envoy.0001 is orphaned`. Where the grade goes in the authoring record is
asked of the owner (docs/decisions.md, Asked).

## What the harness runs

The launches run on the analysis machine through the fleet's harness, as the eight captures of
2026-11-28 did. This is what that harness must run and bring home for decisions 211, 212, 216
and 223, written for the agent that builds it; nothing of the harness is in this repository, and
nothing here changes it.

**For every launch, as before.** The checkout at the pinned commit (one that holds decisions 211
to 216, and 223 for its capture, so the guard finds them in its own `docs/decisions.md`), built (`npm ci`, `npm run build`:
what `task build` runs), with Node as `package.json` asks; the command started in the signed-in
owner's desktop session, with only the variables below set; the harness's own checks before and
after (the session, Steam, the blocking games, the user's `dlc_load.json` and `mod/` folder) around
each command. A harness that reads the row itself before it touches the machine looks for the
command's own naming in it: `` `task game:capture-log` with `PYCHIVALRY_OWNERS_WORD=decision 211` ``,
`` `task scored:in-game-load` with `PYCHIVALRY_OWNERS_WORD=decision 212` `` (`launchNaming` in
`tools/src/game-log/guard.ts`).

### 1. The ninth capture (decision 211)

Made on 2026-12-11 (decision 225). One more entry of the capture list, like `planted-defects`, run as every capture is:

| Field | Value |
| --- | --- |
| Name | `planted-defects-unflooded` |
| Mods | one folder of the checkout: `fixtures/defects/mod-unflooded` (nothing copied from the controller) |
| Options | `-debug_mode` |
| Decision | `211` |

The command, from the checkout: `node tools/dist/cli.js game capture-log`, with
`PYCHIVALRY_OWNERS_WORD=decision 211`, `CK3_INSTALL_PATH`, `CK3_USER_PATH`,
`CAPTURE_MODS=<checkout>\fixtures\defects\mod-unflooded`, `CAPTURE_OPTIONS=-debug_mode` and
`CAPTURE_OUT` a new, empty folder. It prints `launch:` once, then what each log kept had replaced,
how far loading got and any crash report kept. Exit code 0 when it passed, 1 when a pass condition
failed (the mod list not put back with its time, a descriptor left, the wait timed out), 2 when it
was refused or misused.

**Bring home** everything `CAPTURE_OUT` holds but `dlc_load.json.backup`: `capture.json` (format
4), `logs/`, and **`crashes/` when it is there** (one folder per crash report, as the record's
`crashes` lists it). Check each log against `logs[].sha256` and each crash file against
`crashes[].files[].sha256`, its path `crashes/<name>/<path>`.

### 2. The in-game load (decision 212)

Run on 2026-12-11 (decision 226); its result came home by a second, fetch-only run, the first fetch
having been cut, with no launch more. A second command, not an entry of the capture list:

| Variable | Value |
| --- | --- |
| `PYCHIVALRY_OWNERS_WORD` | `decision 212` |
| `CK3_INSTALL_PATH`, `CK3_USER_PATH` | as for a capture |
| `CAPTURE_OPTIONS` | `-debug_mode` |
| `CAPTURE_OUT` | a new, empty folder |
| `SCORED_BASE` | `<checkout>\fixtures\requests\in-game-load\event-envoy-chain-1\base` |
| `SCORED_RESULT` | `<checkout>\fixtures\requests\in-game-load\event-envoy-chain-1\result` |

The command, from the checkout: `node tools/dist/cli.js scored in-game-load` (what
`task scored:in-game-load` runs after its build). No `CAPTURE_MODS`: it loads `SCORED_BASE` alone,
then `SCORED_RESULT` alone (which holds the base's descriptor and the content), each a whole
capture. **It launches the game twice, one after the other, in one process**: it prints `launch:`
twice, and each launch takes as long as a capture (480 s at most for the wait, then the stop and up
to 60 s for the crash folder), so its time limit is two captures'. Between the two pychivalry puts
the mod list back itself, and refuses to start the second launch if its held list is still there.
Exit code 0 when the grade held and both captures put the mod list back as it was, 1 otherwise, 2
when it was refused or misused.

**`CAPTURE_OUT` after it** holds `without/` and `with/`, each a capture folder (`capture.json` format
4, `logs/`, `crashes/` when written, and its own `dlc_load.json.backup`), and `grade.json`. **Bring
home everything but every `dlc_load.json.backup`, at any depth** (a pack that leaves out only the one
at the top would bring two home), as `in-game-load-event-envoy-chain-1`, and check each capture's
logs and crash files against its own `capture.json`.

### 3. Crash reports (decision 216)

pychivalry finds and copies the crash reports itself, from the user's `crashes/` folder: the harness
need not read that folder, only bring `crashes/` home as above. **A binary file of it (each record
marks it `binary`; the minidump) is never committed or published**, and stays with the run's kept
folders. After a launch whose game ended by itself (`ended: "exited"` in its record), the game's crash
reporter may still be open on the owner's desktop (the install's `binaries/crash_reporter/`, a
process named `CrashReporter`): the harness reports it, and starts no launch while one runs (it
belongs among the blocking processes); closing it is the owner's.

### 4. The scripted-effect capture (decision 223)

One more entry of the capture list, run as the ninth was:

| Field | Value |
| --- | --- |
| Name | `scripted-effect-gold` |
| Mods | one folder of the checkout: `fixtures/defects/mod-scripted-gold` |
| Options | `-debug_mode` |
| Decision | `223` |

The command, from a checkout at a commit that holds decision 223: `node tools/dist/cli.js game
capture-log`, with `PYCHIVALRY_OWNERS_WORD=decision 223`, `CK3_INSTALL_PATH`, `CK3_USER_PATH`,
`CAPTURE_MODS=<checkout>\fixtures\defects\mod-scripted-gold`, `CAPTURE_OPTIONS=-debug_mode` and
`CAPTURE_OUT` a new, empty folder; one launch. Bring home what the ninth's run brings home, as
`scripted-effect-gold`. A harness that reads the row looks for `` `task game:capture-log` with
`PYCHIVALRY_OWNERS_WORD=decision 223` ``.

## Tested on a stand-in only

`tools/src/game-log/capture.test.ts` runs the whole procedure on a stand-in for the game
(`stand-in-game.ts`: a script that reads the mod list it was given and writes logs from catalogue
templates), in a temporary user folder: the guard refusing before anything is touched, a capture
ending on quiet logs and one ending by itself, the mod list put back byte for byte with its time
to the nanosecond (a time with a part under the millisecond, as a real file's has), nothing left
beside it, no descriptor left, a descriptor of the same name and a mod list held by an earlier
capture refused, the logs kept naming no folder of the
machine and each log's count of what was replaced, a game that crashes (its crash report kept, its
text files scrubbed and counted, its dump copied as it is and marked binary, an earlier report left
out, the game's own folder left in place) and how far loading got, and the in-game load failing a
result whose log names its file, passing one whose log does not, and failing one whose launch
crashed; how far loading got is also read from each committed capture's `debug.log`, rice's ending on
its events. Both commands are refused through the tools' own
command line without the owner's word for them; the guard accepts decisions 200 and 211 for the
capture alone and decision 212 for the in-game load alone, each refused for the other command, and
still refuses decisions 194 and 199 for both.
