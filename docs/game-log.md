# The game's log

How pychivalry reads the game's own error log and ties its messages to a mod's files (build
step 11 of [PLAN.md](PLAN.md)), and what the game's real logs show: the eight captures of item
11.1, made on the analysis machine on 2026-11-28 on the owner's word (decision 200) and committed
as fixtures after the check of each file for names and paths (decision 202;
[fixtures/logs/](../fixtures/logs/README.md)); and a ninth capture, the planted mod without its
flooding defect, made on 2026-12-11 on the owner's word (decision 211) and committed the same way
(decision 225).

**Every claim about the log below names a line of a committed capture**, written
`<capture>/logs/<log>:<line>`, inside `fixtures/logs/captured/`. A log larger than 64 KiB is
committed gzipped (`<log>.gz`, read with `gzip -dc`); its line numbers are those of the log as the
capture kept it. One build of the game was captured, 1.21.0.3, on one Windows machine, each
capture once: what holds for every capture is written so; what one capture showed says which.
**The ninth capture and the in-game load were made on game 1.21.1.1**, the build Steam had moved
the analysis machine to by then (decision 222): their figures are that build's, and are not
compared line for line with the eight's.

## The captures

| Capture | Options | Mods | How the wait ended | `error.log` | What the game reached |
| --- | --- | --- | --- | --- | --- |
| `base-game-no-debug` | none | none | Quiet logs, 49 s | 275 lines, 3 entries | The main menu (`debug.log:4503`, "Held the main menu") |
| `base-game` | `-debug_mode` | none | Quiet logs, 107 s | 275 lines, 3 entries | The main menu (`debug.log:4506`) |
| `planted-defects` | `-debug_mode` | the planted-defect mod, `fixtures/defects/mod/` | Quiet logs, 40 s | 100,029 lines, 100,000 entries | **Not the main menu**: every log stops at 16:38:10 while the game loads its events (`error.log:100029`, `debug.log:103421`), and nothing more is written for 30 s |
| `corpus-balance-of-power-ui` | `-debug_mode` | Balance of Power UI | Quiet logs, 47 s | 303 lines, 27 entries | The main menu (`debug.log:4528`) |
| `corpus-divine-intervention` | `-debug_mode` | Divine Intervention Cheat Menu | Quiet logs, 48 s | 275 lines, 3 entries | The main menu (`debug.log:4692`) |
| `corpus-elf-destiny` | `-debug_mode` | Elf Destiny | Quiet logs, 54 s | 3,515 lines, 3,242 entries | The end of start-up (`debug.log:7870`, "Total startup duration"), not yet the main menu's line |
| `corpus-rice` | `-debug_mode` | Regional Immersion and Cultural Enrichment (RICE) | **The game ended by itself**, after 9 s, exit code 1 | 132 lines, 124 entries | Its events, part loaded ([Why rice's game ended](#why-rices-game-ended)) |
| `corpus-viet-events` | `-debug_mode` | VIET Events | Quiet logs, 48 s | 271 lines, 8 entries | The main menu (`debug.log:4523`) |

Each record (`capture.json`) names decision 200, the build and the executable's SHA-256; every
capture kept the same 16 logs, ten of them empty in all eight. The waits are the capture's
own (30 s of quiet logs, 480 s at most); "what the game reached" is read from the last lines of its
`debug.log`, which a capture records itself since decision 216 (`reached`: the last entry and the
last `Loaded ...` entry, held on these eight by `tools/src/game-log/capture.test.ts`).

**The ninth capture**, on game 1.21.1.1 (decision 211, 2026-12-11;
[game-log-capture.md](game-log-capture.md#the-captures-of-item-111)):

| Capture | Options | Mods | How the wait ended | `error.log` | What the game reached |
| --- | --- | --- | --- | --- | --- |
| `planted-defects-unflooded` | `-debug_mode` | the planted mod without its flooding defect, `fixtures/defects/mod-unflooded/` | Quiet logs, 102 s | 340 lines, 64 entries | The main menu (`debug.log:4575`) |

What it shows is [below](#the-ninth-capture-the-planted-mod-unflooded). The in-game load's two
launches (decision 212), on the same build, are [at the end](#the-captures-and-the-in-game-load).

**The scripted-effect capture**, on game 1.21.1.1 (decision 223, 2026-12-11):

| Capture | Options | Mods | How the wait ended | `error.log` | What the game reached |
| --- | --- | --- | --- | --- | --- |
| `scripted-effect-gold` | `-debug_mode` | the scripted-effect mod, `fixtures/defects/mod-scripted-gold/` | Quiet logs, 93 s | 270 lines, 3 entries | The main menu (`debug.log:4505`) |

What it shows is [below](#the-scripted-effect-capture).

## What the captures show

### The logs, and when they are cleared

The game writes 16 logs into its logs folder at every launch (each record's `logs`):
`error.log`, `debug.log`, `game.log` and `setup.log` in every capture; `database_conflicts.log` and
`gui_warnings.log` when a mod gives them something; the other ten were empty in all eight.

**Every log is written anew at each start.** Each capture's logs begin at that launch
(`base-game-no-debug/logs/debug.log:1`, "Log system initialized.", at 16:36:07, after the
`base-game` capture's last line at 16:34:32), and a log the previous launch filled is empty when a
launch does not write it: `gui_warnings.log` held 768 bytes after `corpus-balance-of-power-ui`
and none after `corpus-divine-intervention`, the next; `database_conflicts.log` 770,048 bytes
after `corpus-divine-intervention`, 32,768 after `corpus-elf-destiny`, none after `corpus-rice`.

**Which log holds what**, on every capture: `error.log` holds every entry of level `E`, in time
order. `debug.log` holds every entry of every level (`D`, `I`, `W`, `E`) but the errors of the GUI
reader, which go to `gui_warnings.log` as well (`corpus-balance-of-power-ui/logs/error.log:13` is in
`gui_warnings.log:1`, not in `debug.log`). `game.log` holds most of the errors, each with a
category, and the game's own information lines (`[Game]`). `database_conflicts.log` holds the
definitions a mod replaces ("Overriding entry ... in 'file: ... line: 2008'",
`corpus-divine-intervention/logs/database_conflicts.log.gz:183`), and `setup.log` the base game's
own map warnings ("Province 8840 has no pixels!", `base-game/logs/setup.log:1`). **`error.log` is
the log to read**, and the one every surface reads by default.

**Two logs lose their end when the game is stopped.** `setup.log` is 36,864 bytes, nine blocks of
4 KiB, in all eight captures, its last line cut short (`base-game/logs/setup.log:513`, `[16:33:34][W`);
`database_conflicts.log` is a whole number of 4 KiB blocks too, its last line cut. Both are
written by blocks. `error.log`, `debug.log` and `game.log` end on a whole line in every capture.

### The line prefix

**Every entry starts with a time, a level and the executable's source file and line**:

```text
[16:33:51][E][pdx_persistent_reader.cpp:216]: Error: "Reading Generated Map Objects Error: ...
```

(`base-game/logs/error.log:1`). The time is the time of day on the machine's clock, with no date
(the capture of that line started at 21:33 UTC on a machine five hours behind it); the level is one
of `E`, `W`, `D` and `I`; the source file is the executable's own (`pdx_persistent_reader.cpp`,
`jomini_eventmanager.cpp`, 68 of them across the captures); then `: ` and the message. `game.log`
writes a category before the level, `Clausewitz Error`, `Game` or `Error`
(`base-game/logs/game.log:1`, `[16:33:51][Clausewitz Error][E][pdx_persistent_reader.cpp:216]: `).
The matcher takes this form as the game's line prefix (`GAME_LINE_PREFIX`,
`packages/core/src/log/matcher.ts`), a test holding it to every entry of every capture's
`error.log`, `debug.log` and `game.log` (`captured.test.ts`).

### One entry, one line or several

**An entry is the line its prefix opens and the lines after it that have none.** The line breaks
mark the same boundaries: **the game ends each entry with a Windows line break (CRLF), and a
message's own line breaks are bare (LF)**, on every entry of `error.log`, `debug.log` and
`game.log` of all eight captures (the same test). Three kinds of entry take more than one line:

1. **The script reader's message, quoted whole**, when it holds line breaks: `Error: "<message>"
   in file: "<file>" near line: <n>`, the quoted message over as many lines as it has. The base
   game's map-object message takes nine lines (`base-game/logs/error.log:1` to `:9`), the game's
   settings read against its game rules two lists of 133 lines (`:10` to `:142`, `:143` to `:275`).
2. **`Script system error!`**, then two lines indented by two spaces, what failed and where, then
   an empty line (`planted-defects/logs/error.log.gz:20` to `:23`):

   ```text
   [16:38:08][E][jomini_script_system.cpp:307]: Script system error!
     Error: add_gold effect [ Negative value in: {}. {} ]
     Script location: file: common/decisions/harvest_decisions.txt line: 51 (harvest_open_granaries_decision:effect)
   ```

   The `{}` are the game's own, written so.
3. **A GUI error, then an empty line** (`corpus-balance-of-power-ui/logs/gui_warnings.log:1` and
   `:2`; in `error.log` too, `:13` and `:14`).

No other entry takes more than one line in the eight captures.

### The encoding

**Every log is ASCII**: no byte-order mark, no byte above 127, in all 128 logs kept (the same
test holds it for `error.log`, `debug.log` and `game.log`). The reader's handling of a line that is
not UTF-8 (read as Windows-1252, counted) stays, though no captured log has one.

### What debug mode adds

At load, **nothing to `error.log` or `game.log`, and two lines to `debug.log`**. With the times
taken out, `base-game/logs/error.log` and `base-game-no-debug/logs/error.log` are the same 275 lines;
`game.log` and `debug.log` differ only in numbers (times taken) and in two lines that only the debug
launch writes: `Feeding into checksum: BLOCK_MP_AND_IRONMAN` and `Feeding game version into
checksum: 1.21.0.3` (`base-game/logs/debug.log.gz:4477` and `:4478`), debug mode blocking
multiplayer and ironman. (`Received text for legal document` came in the debug launch only: a
download that finished in time, `:4503`; the main menu's portraits were ready in one launch and not
the other.) The other captures all ran with `-debug_mode`. What debug mode changes once a game
runs, no capture shows.

### Ordering and repetition

Within each log, **entries are in time order** in every capture. The game loads on several threads
(`base-game/logs/debug.log.gz:4`, "Spawning 13 worker threads"), so entries of one second come in
the order the threads wrote them, not by file. **A message is written each time it happens**, not
once: the planted mod's `triggered_desc` error 99,959 times in under three seconds
(`planted-defects/logs/error.log.gz:71` to `:100029`), Balance of Power UI's GUI error four times
(`corpus-balance-of-power-ui/logs/gui_warnings.log:1`, `:3`, `:5`, `:7`), the base game's
game-rule list twice (`base-game/logs/error.log:10`, `:143`).

**The planted-defect capture's `error.log` holds exactly 100,000 entries**, and every log stops at
the same moment (16:38:10). The game was still running 30 s later, when the capture stopped it, and
had not reached the main menu: no on-actions loaded (the base game writes them after its events,
`base-game/logs/debug.log.gz:3395`), no start-up time. Whether the game stops writing its logs at
100,000 errors, or stopped loading at the description it reported 99,959 times, the logs do not
say.

### How a place is written

| Form | Example | Seen at |
| --- | --- | --- |
| After the reader's quoted message: `in file: "<path>" near line: <n>` | `in file: "events/harvest_events.txt" near line: 12` | `planted-defects/logs/error.log.gz:35` |
| Inside the quoted message: `<message>, near line: <n>` | `Unknown trigger: is_imprisonned, near line: 11` | the same line |
| `file: <path> line: <n>`, often followed by the object and block in brackets, after `at`, `in`, `Script location:` or a `{}` | `at file: common/decisions/harvest_decisions.txt line: 15 (harvest_festival_decision:is_valid)` | `:16`, `:22`, `:33`, `:71` |
| The same, run together with the word before it | `infile: events/harvest_events.txt line: 17 (harvest.0001:immediate)` | `:36` |
| The same inside quotes | `in 'file: common/buildings/zz_di_duchy_office_buildings_248295281b.txt line: 2008'` | `corpus-divine-intervention/logs/database_conflicts.log.gz:183` |
| A file with no line | `(file: events/harvest_events.txt)`, `` file `localization/english/harvest_l_english.yml` ``, `Missing closing bracket in <file> starting at line <n>` | `planted-defects/logs/error.log.gz:58`, `:1`, `:13` |
| The GUI reader: `<file>:<line> - <message>`, and `'<file>'(<n>)` | `gui/frontend_bookmarks.gui:4450 - Type 'dlc_button' already registered at 'gui/OVERRIDES_types.gui'(3)` | `corpus-elf-destiny/logs/gui_warnings.log:1` |

Every path is inside the game's or the mod's folder, written with `/`. **The quoted message's line
is the defect's; the outer line is where the reader stood when it reported, the same or later**:
the planted unknown trigger at line 11 is reported `near line: 11` inside, `near line: 12` outside
(`:35`), the planted missing operator at line 2 `near line: 2` inside, `near line: 15` outside
(`:11`). The matcher reads `file: <path> line: <n>` as the game's place format (`GAME_PLACE`) and the
quoted line before the outer one (`GAME_QUOTED_LINE`, `matcher.ts`).

### What a line number counts from

**From 1.** The planted `triggered_desc` defect at line 24 of `events/harvest_faith_events.txt` is
reported `line: 24` (`planted-defects/logs/error.log.gz:71`), the planted unknown trigger at line 11
of `events/harvest_events.txt` `near line: 11` (`:35`): every one of the sixteen planted defects the
matcher ties is at the line the game names ([below](#which-planted-defects-the-game-reports-at-load)).

## What the captures settled, and what needs more

The list that was here before any capture, item by item:

1. **The line prefix**: settled, above. Every entry has it; a line that continues an entry has
   none.
2. **One line or several per message**: settled. Three kinds of entry span lines, told apart by
   the prefix and by the line breaks.
3. **When the log is cleared**: settled. At every start, every log.
4. **What debug mode adds**: settled for the load. Nothing to `error.log`; two lines to
   `debug.log`. What it changes in a running game is not shown.
5. **How a place in a script file is written**: settled for the forms the captures hold, above.
   An `at {}` place is written `file: <path> line: <n> (<object>:<block>)`.
6. **What a line number counts from**: settled. From 1.
7. **Which message the game writes for which defect, and which it reports at load**: answered for
   the planted-defect mod as far as its load went (below). Still open: the four defects whose files
   the game had not read when its logs stopped, and whether the fifteen it read without reporting
   are reported when its database's load ends. **Answered by the ninth capture** (decision 211,
   made on game 1.21.1.1): with the flooding defect taken out the load reached the main menu, and
   33 of the 39 planted defects it holds are reported
   ([below](#the-ninth-capture-the-planted-mod-unflooded)).
8. **The log's encoding**: settled for these logs. ASCII.
9. **Once or each time, and in what order**: settled. Each time; time order within a log, thread
   order within a second.

What the captures raised:

- **Quiet logs are not always the main menu.** The planted-defect capture went quiet at 100,000
  entries without the main menu. These eight records say how the wait ended, not what the game
  reached; this page reads that from `debug.log`, and since decision 216 a capture's record says
  it (`reached`).
- **The catalogue lacks messages the game writes.** 2,853 entries of the eight `error.log`s match no
  template: every one is a message whose text the spec package's catalogue does not hold (none of
  their 56 distinct openings is in its texts)
  (`Inconsistent trigger scopes (%s vs. %s) in file: ...`, `Failed to find a valid event target
  link '%s' at ...`, `'%s' does not have a valid namespace`, `Persistent portrait info missing gene
  %s! at '%s'`, `Unlocalized text '%s' at ...` and others), listed as unmatched, never guessed at;
  since decision 215 an unmatched entry that writes a place in the game's form is tied to it
  ([below](#the-matcher-on-the-captures)).
- **Why rice's game ended** is not in its logs (below).

## Which planted defects the game reports at load

MVP.md's open question 2, from the planted-defect capture (`planted-defects/logs/error.log.gz`),
each of the 37 defects of `fixtures/defects/manifest.json` against what the game wrote. **The files
and lines below are the mod's as that capture loaded it**, kept with its manifest in
`fixtures/logs/loaded/planted-defects/`: the mod was corrected after it (decision 214, below), and
lines of three of its files moved. None of the
mod's content ran: the game never left its loading, and a defect it reported was found by reading
the mod's files. "Read" below means the capture shows the game read the defect's file before its
logs stopped: a message about another line of it, the event manager's "Loaded [n] events from" it
(`debug.log.gz:2737`, `:2767`, `:2811`), or the names it defines known to the content that uses
them.

**Reported at load: 18 defects**, each in its own file, 17 at its own line:

| Defect | Where | The game's message | Line of `error.log` |
| --- | --- | --- | --- |
| `structure/event-undeclared-namespace` | `events/harvest_events.txt:110` | `Namespace 'harvst' used in event 'harvst.0004' (file: ...) is not defined in this file`, and `'harvst.0004' does not have a valid namespace` | `:58`, `:59` |
| `localization/missing-key` | `events/harvest_court_events.txt:50` | `Unrecognized loc key harvest.0013.desc. file: ... line: 50 (harvest.0013)` | `:33` |
| `localization/unbalanced-brackets` | `localization/english/harvest_l_english.yml:3` | ``Loc key `harvest.0001.desc`: Unexpected extra `[` at position 51 - file `...` `` | `:1` |
| `names/modifier-outside-use-area` | `common/culture/traditions/harvest_traditions.txt:18` | `Modifier type 'monthly_piety' cannot be used in a 'county' modifier: 0.1, near line: 18` | `:26` |
| `names/unknown-effect` | `events/harvest_events.txt:45` | `Unknown effect: add_piety_experiance, near line: 45` | `:43` |
| `names/unknown-effect` | `events/harvest_events.txt:39` | `Unknown effect: harvest_give_alms_effect, near line: 39` | `:42` |
| `names/unknown-link` | `events/harvest_events.txt:58` | `Failed to find a valid event target link 'primary_spose' at file: ... line: 58`, and `Unknown trigger: root.primary_spose, near line: 58` | `:49`, `:50` |
| `names/unknown-trigger` | `events/harvest_events.txt:11` | `Unknown trigger: is_imprisonned, near line: 11` | `:35` |
| `names/unknown-trigger` | `events/harvest_events.txt:82` | `Unknown trigger: harvest_can_attend, near line: 82` | `:52` |
| `scope/link-on-wrong-scope` | `common/decisions/harvest_decisions.txt:15` | `Invalid scope types for event target link, link: holder at file: ... line: 15` | `:16` |
| `scope/wrong-scope-for-effect` | `events/harvest_events.txt:17` | `Inconsistent effect scopes (character vs. landed_title) infile: ... line: 17` | `:36` |
| `scope/wrong-scope-for-trigger` | `common/decisions/harvest_decisions.txt:9` | `Inconsistent trigger scopes (character vs. landed_title) in file: ... line: 9` | `:15` |
| `structure/event-non-character-shown` | `events/harvest_faith_events.txt:4` | `Error in event 'harvest.0010'. Non-character events must be hidden, or be narrative events` | `:69` |
| `structure/triggered-desc-other-field` | `events/harvest_faith_events.txt:24` | `The body of triggered_desc can only take desc and/or trigger. file: ... line: 24 (harvest.0011)`, 99,959 times | `:71` to `:100029` |
| `syntax/missing-closing-brace` | `common/scripted_effects/harvest_reward_effects.txt:7` | `Missing closing bracket in ... starting at line 7` | `:13` |
| `syntax/missing-operator` | `common/script_values/harvest_values.txt:2` | `No equals following variable name: , near line: 2` | `:11` |
| `fields/unknown-field` | `common/decisions/harvest_decisions.txt:5` | `Unexpected token: ai_check_inteval, near line: 5`, and the decision's interval then unset | `:14`, `:19` |
| `syntax/unexpected-closing-brace` | `common/scripted_triggers/harvest_triggers.txt:19` | `Missing closing bracket in ... starting at line 20`: the file's 19th and last line closes a block that was not open, and the game reports a block left open at the line after | `:12` |

Two of the 18 (`Inconsistent effect scopes`, `Inconsistent trigger scopes`) are in messages the
catalogue lacks: they are listed as unmatched, and since decision 215 tied by the place they write
in the game's form to the defect's file and line.
The matcher ties the other sixteen to the defect's file and line (`captured.test.ts`), the last at
line 20, where the game puts it.

**Not reported, though the game read the file: 15 defects.** Whether a check at the end of a
database's load would report them, the capture does not show, since the load never ended.

| Defect | Where | Why the file is known to have been read |
| --- | --- | --- |
| `definitions/clash` | `events/harvest_events.txt:51`, `events/harvest_court_events.txt:36` | Both files loaded (`debug.log.gz:2737`, `:2767`); both events reported for their theme (`error.log:32`, `:51`), not as a clash |
| `names/unknown-modifier` | `common/culture/traditions/harvest_traditions.txt:12` | The same file reported at line 18 (`:26`) |
| `references/unknown-key` | `common/decisions/harvest_decisions.txt:23` | The same file reported at lines 5, 9, 15 and 51 |
| `graphics/missing-file` | `common/decisions/harvest_decisions.txt:3` | The same; a decision's picture is read when it is shown |
| `structure/range-min-above-max` | `common/script_values/harvest_values.txt:5` | The same file reported at line 2 (`:11`) |
| `syntax/null-safe-operator-after-value` | `common/scripted_triggers/harvest_triggers.txt:5` | The same file reported (`:12`) |
| `syntax/missing-equals-before-block` | `common/scripted_effects/harvest_effects.txt:4` | Its effects known to the decisions and events that call them: no unknown-effect message for `harvest_feast_effect` or `harvest_tithe_effect` |
| `syntax/operator-without-key` | `common/scripted_effects/harvest_effects.txt:13` | The same |
| `syntax/missing-value` | `common/scripted_effects/harvest_effects.txt:16` | The same |
| `names/unknown-effect` | `common/scripted_effects/harvest_cleanup_effects.txt:4` | Its folder read (the two files beside it, above); its effect is called only from the event whose namespace the game refused |
| `syntax/block-without-key` | `common/scripted_effects/harvest_cleanup_effects.txt:8` | The same |
| `fields/bare-value-in-record` | `common/decision_group_types/harvest_groups.txt:4` | Its group known to the decisions that name it: no message |
| `style/not-formatted`, `style/indentation` | `events/harvest_market_events.txt:30` | Loaded (`debug.log.gz:2811`); the game does not judge layout |
| `style/not-utf8` | `common/modifiers/harvest_modifiers.txt:8` | Its modifiers known to the events that add them: no message (the byte is in a comment) |

**Not shown: 4 defects**, in files the game had not read when its logs stopped:
`references/unknown-key` and `names/unknown-on-action` (`common/on_action/harvest_on_actions.txt:6`
and `:26`: no on-action was loaded), `scope/wrong-scope-for-effect`
(`events/harvest_faith_events.txt:39`, in the event after line 24, where the logs stopped; that
file's "Loaded" line never came), `fields/missing-required-field`
(`common/character_interaction_categories/harvest_categories.txt:9`: nothing loaded names its
categories).

**The game's errors at load about the mod that no planted defect accounts for**, all in
`error.log.gz`:

- **Three look-alikes of the manifest are errors to the game.** `add_gold = -10`
  (`events/harvest_events.txt:37`, "a negative amount in an add effect is how gold is taken away"):
  `Script system error! Error: add_gold effect [ Negative value in: {}. {} ]` (`:37` to `:39`), as
  for every negative `add_gold` of the mod (`:20`, `:27`, `:53`, `:60`). `faith = { change_fervor =
  5 }` (`events/harvest_events.txt:46`) and `immediate = { change_fervor = 3 }`
  (`events/harvest_faith_events.txt:11`): `change_fervor effect [ Expected opening bracket ]`
  (`:44` to `:46`, `:65` to `:67`): the game takes `change_fervor` only with a block.
- **Every shown event has no theme**: `Theme missing in event '<id>'`, for each of the eight
  shown events the game loaded, two of them `harvest.0002` (`:31`, `:32`, `:34`, `:48`, `:51`,
  `:57`, `:64`, `:70`).
- **The decisions' tooltip and confirm keys**: `Unrecognized loc key harvest_festival_decision_tooltip`
  and its `_confirm`, and the same for the granaries decision (`:17`, `:18`, `:24`, `:25`).
- **Follow-ons of planted defects**: `Unknown effect: ruler_feast_gift_effect` (`:41`), the effect
  after the unclosed `harvest_reward_effect`, lost with it; the decision's AI interval unset (`:19`),
  after its misspelled field.

**The mod is corrected since** (decision 214, [fixtures/defects/](../fixtures/defects/README.md)):
it writes no negative `add_gold` (the look-alike is `add_prestige = -10`, a negative amount the
game takes, and the rest `remove_short_term_gold`), `change_fervor` as the block the game takes
(`{ value = <n> desc = <key> }`, as the base game writes it all 158 times by a count of its text,
159 by the parser's), and a theme for each shown event but `harvest.0010`, whose planted defect is
that it is shown. The decisions' tooltip and confirmation keys are left, the spec package marking
those keys neither required nor optional. No pychivalry check found the first three; a check row
for each was proposed (decision 214), and each is built since for exactly what this capture and
the base game prove (decision 219; [checks.md](checks.md#checks-proven-from-the-games-log)):
`fields/missing-event-theme` for shown character events, `fields/negative-amount` for `add_gold`
and `fields/value-where-block-expected` for `change_fervor`. Each is planted once again in the mod
since, as this capture showed the game reporting it, in the unflooded copy too: the ninth
capture loaded them with the rest, and reported each
([below](#the-ninth-capture-the-planted-mod-unflooded)).

So **the game does report, at load, defects in content that never runs**: 18 of the 37, among them
every kind of unknown name, wrong scope and bad syntax the capture reached, and the planted mod's
reader-level errors at their exact lines. It did not report, in files it read, a duplicate event,
an unknown modifier, an unknown event in a trigger, an inverted range, five syntax forms the
checker raises (`limit { }` with no `=`, a block with no key, an operator with no key, a value
missing, `?=` after a value), a bare value in a record, a missing picture, and anything of layout or
encoding. Which of those it reports when the content runs, or at the end of its load, no capture
shows from this capture; the ninth, which reached the main menu, shows the end of the load
([below](#the-ninth-capture-the-planted-mod-unflooded)). What pychivalry's in-game load can prove
is named for that ([game-log-capture.md](game-log-capture.md#the-in-game-load)).

## The ninth capture: the planted mod unflooded

The capture of decision 211, made on the analysis machine on 2026-12-11 and committed after the
same check as the eight (decision 225): `planted-defects-unflooded`, the planted mod with only its
flooding `triggered_desc` defect taken out (`fixtures/defects/mod-unflooded/`), at pychivalry
commit `1824be3`, `-debug_mode`, **on game 1.21.1.1** (its record's `game.build`; the eight were
made on 1.21.0.3). **The files and lines below are those of the copy it loaded**, kept with the
manifest of then in `fixtures/logs/loaded/planted-defects-unflooded/`: the mod was corrected from
this capture since (decision 228), and `fixtures/defects/mod-unflooded/` made again from it. Its logs went quiet after 102 s **at the main menu**
(`planted-defects-unflooded/logs/debug.log.gz:4575`, "Held the main menu"), with no crash report
and the mod list put back as it was: the load the first planted capture never finished. Its
`error.log` holds 340 lines, 64 entries; every line number below is of it.

The mod plants 40 defects now: the 37 of the first capture and the three of decision 219
(`fields/missing-event-theme`, `fields/negative-amount`, `fields/value-where-block-expected`). The
unflooded copy holds 39 of them. **The game reported 33 of the 39 at load**, where the first
capture reported 18 of 37 before its logs stopped in the events folder. `captured.test.ts` holds
each of the 33 to its message, and the matcher ties each to the defect's file and line but one,
which the game names by its event alone:

| Defect | Where | The game's message | Line of `error.log` |
| --- | --- | --- | --- |
| `definitions/clash` | `events/harvest_events.txt:56`, `events/harvest_court_events.txt:36` | `Duplicated event ID harvest.0002 with the same override priority 0 found`, with both places | `:36` to `:38` |
| `references/unknown-key` | `common/on_action/harvest_on_actions.txt:6` | `OnAction harvest_festival_pulse is trying to add unknown random event with ID [harvest.0012] at: file: ... line: 6` | `:40` |
| `references/unknown-key` | `common/decisions/harvest_decisions.txt:23` | `'harvest_markt.0001' does not have a valid namespace`: the event the decision triggers, named with no place, so **not tied** to the line | `:332` |
| `structure/event-undeclared-namespace` | `events/harvest_events.txt:115` | `Namespace 'harvst' used in event 'harvst.0004' ... is not defined in this file`, and `'harvst.0004' does not have a valid namespace` | `:22`, `:23`, `:41` |
| `localization/missing-key` | `events/harvest_court_events.txt:51` | `Unrecognized loc key harvest.0013.desc. file: ... line: 51 (harvest.0013)` | `:28` |
| `localization/unbalanced-brackets` | `localization/english/harvest_l_english.yml:3` | ``Loc key `harvest.0001.desc`: Unexpected extra `[` at position 51`` | `:1` |
| `names/modifier-outside-use-area` | `common/culture/traditions/harvest_traditions.txt:18` | `Modifier type 'monthly_piety' cannot be used in a 'county' modifier: 0.1, near line: 18` | `:13` |
| `names/unknown-modifier` | `common/culture/traditions/harvest_traditions.txt:12` | `Unknown modifier type 'monthly_prestige_gain_multi' at file: ... line: 12` | `:330` |
| `names/unknown-effect` | `events/harvest_events.txt:39` | `Unknown effect: harvest_give_alms_effect, near line: 39` | `:17` |
| `names/unknown-effect` | `events/harvest_events.txt:45` | `Unknown effect: add_piety_experiance, near line: 45` | `:18` |
| `names/unknown-effect` | `common/scripted_effects/harvest_cleanup_effects.txt:4` | `Unknown effect: harvest_remove_bounty_effect, near line: 4` | `:315` |
| `syntax/block-without-key` | `common/scripted_effects/harvest_cleanup_effects.txt:8` | `Missing operator, '=' expected before 'harvest_bounty_modifier': =, near line: 8` | `:316` |
| `names/unknown-link` | `events/harvest_events.txt:63` | `Failed to find a valid event target link 'primary_spose' at file: ... line: 63`, and `Unknown trigger: root.primary_spose` | `:19`, `:20` |
| `names/unknown-on-action` | `common/on_action/harvest_on_actions.txt:26` | `No on_action scripted with tag harvest_festival_puls_late cannot link` | `:323` |
| `names/unknown-trigger` | `events/harvest_events.txt:11` | `Unknown trigger: is_imprisonned, near line: 11` | `:14` |
| `names/unknown-trigger` | `events/harvest_events.txt:87` | `Unknown trigger: harvest_can_attend, near line: 87` | `:21` |
| `scope/link-on-wrong-scope` | `common/decisions/harvest_decisions.txt:15` | `Invalid scope types for event target link, link: holder at file: ... line: 15` | `:7` |
| `scope/wrong-scope-for-effect` | `events/harvest_events.txt:17` | `Inconsistent effect scopes (character vs. landed_title) infile: ... line: 17` | `:15` |
| `scope/wrong-scope-for-effect` | `events/harvest_faith_events.txt:44` | `Inconsistent effect scopes (character vs. faith) infile: ... line: 44` | `:31` |
| `scope/wrong-scope-for-trigger` | `common/decisions/harvest_decisions.txt:9` | `Inconsistent trigger scopes (character vs. landed_title) in file: ... line: 9` | `:6` |
| `structure/event-non-character-shown` | `events/harvest_faith_events.txt:4` | `Error in event 'harvest.0010'. Non-character events must be hidden, or be narrative events` | `:29` |
| `structure/range-min-above-max` | `common/script_values/harvest_values.txt:5` | `Unexpected operator '' for math entry '100' at file: ... line: 5`: **not for the inversion** (below) | `:42` |
| `syntax/missing-closing-brace` | `common/scripted_effects/harvest_reward_effects.txt:7` | `Missing closing bracket in ... starting at line 7` | `:4` |
| `syntax/missing-equals-before-block` | `common/scripted_effects/harvest_effects.txt:4` | `Missing operator, '=' expected before '{': limit, near line: 4` | `:317` |
| `syntax/missing-operator` | `common/script_values/harvest_values.txt:2` | `No equals following variable name: , near line: 2` | `:2`, `:43` |
| `syntax/missing-value` | `common/scripted_effects/harvest_effects.txt:16` | `Failed to find a valid event target link '=' at file: ... line: 15` and `Badly read script value = at ... line: 15`: at the line of the `=`, the one before | `:319`, `:321` |
| `syntax/operator-without-key` | `common/scripted_effects/harvest_effects.txt:13` | `Missing operator, '=' expected before '{': =, near line: 13` | `:318` |
| `syntax/unexpected-closing-brace` | `common/scripted_triggers/harvest_triggers.txt:19` | `Missing closing bracket in ... starting at line 20`, as in the first capture | `:3` |
| `fields/missing-required-field` | `common/character_interaction_categories/harvest_categories.txt:9` | `Invalid or undefined index for character interaction category 'interaction_category_harvest_market'` | `:48` |
| `fields/unknown-field` | `common/decisions/harvest_decisions.txt:5` | `Unexpected token: ai_check_inteval, near line: 5`, and the decision's interval then unset | `:5`, `:10` |
| `fields/missing-event-theme` | `events/harvest_faith_events.txt:4` | `Theme missing in event 'harvest.0010'` | `:30` |
| `fields/negative-amount` | `events/harvest_court_events.txt:30` | `Script system error! Error: add_gold effect [ Negative value in: {}. {} ]` | `:24` to `:26` |
| `fields/value-where-block-expected` | `events/harvest_faith_events.txt:61` | `Script system error! Error: change_fervor effect [ Expected opening bracket ]` | `:32` to `:34` |

Against the first capture: **every one of the four it never reached is reported** (the on-action
file's two, the faith event's wrong scope at line 44, the missing required field); **nine of the
fifteen it read without reporting are reported now**, most of them in a pass after the files are
read (20:31:31 to 20:31:33: the script values, the scripted effects' bodies, the modifiers, the
clash); and the three of decision 219 are reported, each at its line.

**Not reported, the whole load read: 6 defects**, each in a file the game loaded:

| Defect | Where |
| --- | --- |
| `syntax/null-safe-operator-after-value` | `common/scripted_triggers/harvest_triggers.txt:5` |
| `fields/bare-value-in-record` | `common/decision_group_types/harvest_groups.txt:4` |
| `graphics/missing-file` | `common/decisions/harvest_decisions.txt:3`: a decision's picture, read when it is shown |
| `style/not-formatted`, `style/indentation` | `events/harvest_market_events.txt:30`: the game does not judge layout |
| `style/not-utf8` | `common/modifiers/harvest_modifiers.txt:8`: the byte is in a comment |

**What the game reports that no planted defect accounts for**:

- **Two look-alikes of the manifest are errors to the game.** `bowmen_damage_mult = 0.05`
  (`common/culture/traditions/harvest_traditions.txt:13`, "a modifier no list names, which a
  template makes"): `Unknown modifier type 'bowmen_damage_mult'` (`:331`); the base game's
  `bowmen` is a men-at-arms regiment of `type = archers`, and the template is written with the
  type (`archers_damage_mult`, in the base game's modifier formats), not the regiment's name.
  `ruler_feast_gift_effect
  = yes` (`events/harvest_events.txt:38`, "a scripted effect the base game defines"):
  `Unknown effect: ruler_feast_gift_effect, near line: 38` (`:16`); only the planted-defects
  stand-in of the base game (`fixtures/game/planted-defects/`) defines it, and no file of the base
  game 1.21.1.1 names it. The first capture showed the second too, read then as a follow-on of the
  unclosed effect before it. **Corrected since** (decision 228): `archers_damage_mult`, and
  `disburse_activity_stress_loss`, a scripted effect 1.21.1.1 defines, which the stub now defines
  in place of the other.
- **The range-min-above-max defect is reported, but not for its inversion**: the game writes the
  same message for the range in order at line 8 (`:44`), one of the manifest's look-alikes ("a
  range of negative numbers, low first: right"). No script value of the base game is written as a
  bare range; whether the form, or the missing `=` of line 2 before it, draws the message, the
  capture does not tell. **Corrected since** (decision 228): both ranges are now a script value's
  `value` (`value = { 100 20 }` at line 6, the look-alike `value = { -10 -5 }` at line 11), the
  form the base game writes a range in, so that only the order is wrong.
- **The traditions' icon** `4 = harvest.dds` (`harvest_traditions.txt:6`, `:29`), a file neither
  the mod nor the base game holds: `Missing on demand texture
  'gfx/interface/icons/culture_tradition/4-items/harvest.dds'` and `Failed to load file ... in
  object tradition_harvest_feasts` (`:326` to `:329`), for both traditions. Not planted, and no
  check reports it. **Corrected since** (decision 228): `food.dds` and `artisan.dds`, icons the
  base game has.
- **The decisions' tooltip and confirm keys**, as in the first capture (`:8`, `:9`, `:11`, `:12`).
  **Added since** (decision 228).
- **The bare `change_fervor` of line 61** draws two more: `change_fervor effect [ No desc field ]`
  (`:333` to `:335`), and `PostValidate of effect 'change_fervor' returned false` (`:337`). The
  game wants its `desc` as well as its block. `fields/value-where-block-expected`'s suggested fix
  writes one since (decision 229), on this line as its evidence.
- **Three events no content calls**: `Event harvest.0010 is orphaned`, and `harvest.0011`,
  `harvest.0014` (`:338` to `:340`), written as the load ends. The in-game load's result draws the
  same message, which its grade counts since (decision 230; [below](#the-captures-and-the-in-game-load)).
- **Follow-ons of planted defects**: the unset AI interval (`:10`); the values file's line 12,
  whose `@harvest_bonus` line 2 never defined (`:45` to `:47`); `Failed to read 'add_gold' for
  'add_character_modifier'` in the unclosed reward effect (`:322`); the interaction category with no
  interactions, and the gap at its index (`:324`, `:325`).

The base game's own two entries (`:49`, `:182`, its game rules read with no file named) are those
of every capture.

**The matcher on it**, over the real base game 1.21.1.1 and the unflooded mod as it loaded it
(`pychivalry log ... --vanilla <game> --mod <the copy, then fixtures/defects/mod-unflooded> --json`,
measured on 2026-12-11; a test
holds the same figures over the planted-defects stand-in, `captured.test.ts`): 340 lines, 3 empty,
64 entries; **46 matched, 0 ambiguous, 18 unmatched**; 41 matched tied to the mod, none to the base
game only, 5 matched with no place (the two game-rules entries, `Cannot read [=] as a script value`
and the two missing textures, whose path names no file the index holds); of the 18 unmatched, 9
tied to the mod by the place they write, 9 with none (among them the namespace, orphan and
interaction-category messages, which name an event or a category and no file).

So **the game, at the end of its load, reports almost everything the checker plants that is not
layout or encoding**: 33 of 39, every unknown name, wrong scope, syntax fault, duplicate and missing
field, and each of the three checks of decision 219. It does not report a `?=` after a value, a
bare value in a record or a missing picture, at load. What the checker plants that the game takes
(two look-alikes) and what the game reports that the checker does not (the icon, the `desc` of
`change_fervor`, the orphaned events) were put to the owner, and are answered: the mod corrected
(decision 228), the fix writing a `desc` (decision 229), the in-game load's grade counting a line
that names an event of the content (decision 230).

## The scripted-effect capture

The capture of decision 223, made on the analysis machine on 2026-12-11 and committed after the
same check (decision 231): `scripted-effect-gold`, the mod `fixtures/defects/mod-scripted-gold/`
alone, at pychivalry commit `ba9410f`, `-debug_mode`, **on game 1.21.1.1**, one launch. Its logs
went quiet after 93 s at the main menu (`scripted-effect-gold/logs/debug.log.gz:4505`), with no
crash report and the mod list put back as it was; the twelve empty logs are empty on the machine
too. The copy it loaded is kept in `fixtures/logs/loaded/scripted-effect-gold/`, byte for byte the
mod as committed. The mod's only fault is `add_gold = -10` in the body of the scripted effect
`fixture_gold_take_effect` (`common/scripted_effects/fixture_gold_effects.txt:2`), called by the
hidden event `fixture_gold.0001`, which `on_game_start` runs.

**The game refuses it**. The event manager read the event (`debug.log.gz:2903`, `Loaded [1] events
from 'events/fixture_gold_events.txt'`), and `error.log`, 270 lines, holds three entries: the base
game's two game-rules entries of every capture (`:1`, `:134`), and

```text
[21:41:09][E][jomini_script_system.cpp:307]: Script system error!
  Error: add_gold effect [ Negative value in: {}. {} ]
  Script location: file: common/scripted_effects/fixture_gold_effects.txt line: 2 (fixture_gold_take_effect)
```

(`:267` to `:269`), the message of the planted captures' negative `add_gold` in a decision's
effect and an event's option, now with the scripted effect's file, line and name (`debug.log.gz`
repeats it, `:3737`). So **a negative `add_gold` in a scripted effect's body is refused at load**,
as `fields/negative-amount` judges it (decision 219, Awaiting confirmation, now proven): the 40
results of the regrade whose only negative `add_gold` was the `granary` base's
`granary_pay_effect` were judged right (decision 220). The planted mod's two negative `add_gold`
in `harvest_effects.txt` drew no line in the first capture, its load stopped before that pass; they
are `remove_short_term_gold` since decision 214. The evidence file cites the line
(`log-evidence.json`), and `captured.test.ts` ties it to the scripted effect's line over the copy
it loaded (the matcher: 270 lines, 3 matched, 1 tied to the mod, 2 with no place, none unmatched).

## Why rice's game ended

The game ended by itself with exit code 1, eight seconds after its log began
(`corpus-rice/logs/debug.log.gz:1`, 16:45:11, to `:4096`, 16:45:19), while it loaded the events
folder: its last line is the event manager's `Loaded [133] events from
'events/RICE_north_atlantic_events.txt'` (`debug.log.gz:4096`), and the last entry of its
`error.log` is an unknown effect in that file (`corpus-rice/logs/error.log:132`). The base game, at
that point, goes on to its on-actions (`base-game/logs/debug.log.gz:3395`). **No line of any of its
16 logs says why**: no crash, no fatal error, nothing written after that event file. What the
logs do show is a mod written for another build: rice declares `supported_version` `1.19.*`
([records/corpus/MANIFEST.tsv](../records/corpus/MANIFEST.tsv)), the game is 1.21.0.3: 68 of its
124 errors name effects, triggers and script values 1.21.0.3 does not have
(`change_development_level`, `change_development_progress_with_overflow`, `development_level`,
`has_special_building`), 25 a field 1.21.0.3 does not take in its doctrine groups
(`doctrine_types`), 23 duplicate localization keys (`error.log:1` to `:132`). A crash report, if
the game wrote one, would be outside the logs folder, which is all these captures kept: in
`crashes/` of the user's game folder, a folder starting `ck3_` with `exception.txt`, `meta.yml` and
a minidump (Paradox's support asks players for that folder; the 1.21.0.3 executable's own strings
name its parts). Whether rice's launch wrote one is not known. **Since decision 216 a capture keeps
any crash report the game writes during it** and records how far loading got; for rice that is the
last line above, its last `Loaded` entry ([game-log-capture.md](game-log-capture.md#one-capture)).

## How a log is read

`packages/core/src/log/`, one reading for every surface:

- **Entries.** A line that starts with the game's line prefix (`GAME_LINE_PREFIX`, read from the
  captures) opens an entry, and the lines after it that do not start with it are that entry's own;
  empty lines at its end are counted as empty. A prefix of the user's (`--prefix`, `line_prefix`,
  `pychivalry.log.linePrefix`) stands for the game's. A line before the first that has the prefix,
  or every line of a log with none (the hand-made logs), is read on its own: a template then
  matches the end of the line, its message starting anywhere in it.
- **The templates.** Each catalogue entry is a template: its fixed text, and a value for each
  placeholder. What a printf placeholder may print is fixed by the C standard (`%d` a whole number,
  `%x` hexadecimal digits, `%f` a decimal number, `%c` one character, `%s` any text); `{}` may print
  any text. A template's leading and trailing whitespace is not matched.
- **An entry's message.** Its prefix taken off, the entry is matched whole against every template,
  its lines joined; a template of one line takes the entry's further lines inside a text value (the
  reader's message quoted whole). Failing a template that accounts for the whole entry, or when one
  accounts for its first line with more fixed text, the first line alone is the message and the
  further lines are kept with it as they are (`more`: `Script system error!`'s detail). Failing that
  too, the message may start later on the first line, and what comes before it is kept (`before`).
- **What a value stands for**, read from the message's own words: a whole number after `line` is a
  line, after `column` or `col` a column; a whole number after `<value>:` is the line of the file
  that value names. Every other value is text.
- **Which templates are matched.** Not the 520 the package marks as no message at all, and not the
  43 whose fixed text holds fewer than two words of three letters or more (`ERROR: %s`, ` errors`):
  both kinds are listed below.
- **The best match.** Of the templates that match, the one that accounts for most of the entry
  (the most fixed characters) is the message; templates as good as it are all named, and the entry
  is **ambiguous**: none is picked.
- **A line that splits two ways.** Where a text value could end at more than one place, or two
  values sit side by side, the values are marked **unsure**.
- **A message inside a message.** A text value that is itself a whole message of the catalogue is
  matched too, and named. The reader's own composition of a message, a catalogue text and `: <token>`
  (`Unknown trigger: is_imprisonned`), is not a whole catalogue message and is not named; the quoted
  message's line still ties the entry ([below](#what-a-message-is-tied-to)).
- **What no template matches is listed**, entry by entry, as written, never guessed at; a line
  longer than 8,000 characters, or an entry longer than 65,536, is listed as too long to match.
  An entry listed so is read for the places its own lines write in the place format (the game's,
  `file: <path> line: <n>`, unless another is given), and tied to each (decision 215): the place is
  the game's own, its message still no catalogue message.
- **Lines**: `\n` ends a line, a `\r` before it is part of the break, a byte-order mark at the start
  is no text, a line not valid UTF-8 is read as Windows-1252 and counted (no captured log holds one).

## The matcher on the captures

Each capture's `error.log`, its messages tied over the real base game (1.21.0.3) and, for a mod's
capture, the mod (the corpus's pinned copy, or `fixtures/defects/mod/`): `pychivalry log <log>
--vanilla <game dir> [--mod <mod>] --json`, measured on 2026-11-28. A test holds the first five
columns to every capture with no index (`captured.test.ts`, which public CI runs); the ties need
the base game and the corpus, which CI has not.

| Capture | Lines | Entries | Matched | Ambiguous | Unmatched | Tied to the mod | To the base game only | Matched, not tied | Unmatched, placed in the mod | Placed in the base game only |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `base-game-no-debug` | 275 | 3 | 3 | 0 | 0 | 0 | 1 | 2 | 0 | 0 |
| `base-game` | 275 | 3 | 3 | 0 | 0 | 0 | 1 | 2 | 0 | 0 |
| `planted-defects` | 100,029 | 100,000 | 99,995 | 0 | 5 | 99,994 | 1 | 0 | 3 | 0 |
| `corpus-balance-of-power-ui` | 303 | 27 | 3 | 0 | 24 | 0 | 1 | 2 | 0 | 0 |
| `corpus-divine-intervention` | 275 | 3 | 3 | 0 | 0 | 0 | 1 | 2 | 0 | 0 |
| `corpus-elf-destiny` | 3,515 | 3,242 | 431 | 10 | 2,811 | 378 | 9 | 44 | 407 | 2,325 |
| `corpus-rice` | 132 | 124 | 112 | 0 | 12 | 110 | 1 | 1 | 11 | 0 |
| `corpus-viet-events` | 271 | 8 | 7 | 0 | 1 | 4 | 1 | 2 | 1 | 0 |
| **All eight** | 105,075 | 103,410 | 100,557 | 10 | **2,853** | 100,486 | 16 | 55 | 422 | 2,325 |

Every tie is to a file and a line. **The unmatched count is 2,853**, every one a message the
catalogue does not hold (above). **Of them, 422 are tied by the place they write to a file and line
of the mod** (decision 215; the planted mod's 3: the two scope defects of
[above](#which-planted-defects-the-game-reports-at-load) and its unknown link, also reported in a
message the catalogue lacks; Elf Destiny's 407, most of them portrait genes and portrait modifiers
its own files name; RICE's 11; VIET Events' 1), 2,325 to the base game only (all Elf Destiny's,
portrait genes its characters lack, at the base game's files), and 106 write no place the index
holds. Their messages stay unmatched. The 10 ambiguous are Elf Destiny's `Failed to read key
reference %s from database %s`, which the catalogue holds twice (once with `%s`, once with `{}`).

**"Done when" 1 of step 11 is met** (decision 213): every entry is tied to a file and line,
listed as unmatched, or one of **the 55 recognised entries that name no place**, matched to their
message with values that name nothing a file holds. They are, by capture (`captured.test.ts` holds
each to its message at its line, and, with the game and the corpus, that these are exactly the
entries tied to nothing):

| Capture | Message (catalogue entry) | Lines of `error.log` | Why it names no place |
| --- | --- | --- | --- |
| `base-game-no-debug`, `base-game`, `corpus-divine-intervention` | `error_X_in_file_X_near_line_X` | `:10`, `:143` | The game's own settings read against its game rules: `in file: ""` |
| `corpus-balance-of-power-ui` | `error_X_in_file_X_near_line_X` | `:38`, `:171` | The same |
| `corpus-elf-destiny` | `error_X_in_file_X_near_line_X` | `:2990`, `:3123` | The same |
| `corpus-viet-events` | `error_X_in_file_X_near_line_X` | `:10`, `:137` | The same |
| `corpus-elf-destiny` | `X_X_is_set_but_is_never_used_note_that_use_in_localization_d` | `:3293` to `:3508`, 24 entries | A flag (22) or a variable (2) the mod sets and never uses, which the index places nowhere |
| `corpus-elf-destiny` | `key_is_missing_localization_X` | `:81` to `:89`, 9 entries | A game concept's key no localization file defines |
| `corpus-elf-destiny` | `unrecognized_loc_key_X_X` | `:3256` to `:3260`, 5 entries | A key no file defines; its place an activity's name at line 0, no file |
| `corpus-elf-destiny` | `attempting_to_register_a_trigger_with_an_already_used_token` | `:3277`, `:3437` | A token the base game's own trigger already took, which no file of the index defines |
| `corpus-elf-destiny` | `cannot_read_X_as_a_script_value` | `:2983`, `:2986` | A scope chain read as a script value: no name, no file |
| `corpus-rice` | `expected_more_data_in_the_texture_mipmaps_than_was_actually` | `:34` | A texture's path written without its extension, which names no file |

12 + 24 + 9 + 5 + 2 + 2 + 1 = 55; with the 100,502 tied and the 2,853 listed as unmatched, the
103,410 entries of the eight. The ninth capture, made on another build, is measured in
[its own section](#the-ninth-capture-the-planted-mod-unflooded) and not added to these totals.

Before the captures the matcher matched none of the base game's three entries: it read each line
alone, and no line of a quoted message of several lines is a message.

## The matcher on the catalogue

Measured from the committed package by the matcher itself; `task docs:game-log` writes this part,
and a test holds it to the code. `pychivalry log --catalogue` prints the same, and with `--json`
every list, the 520 entries that are no message among them.

<!-- written by task docs:game-log: start -->

The catalogue of the committed spec package (game 1.21.0.3) holds 2,671 messages. The matcher matches 2,108 of them; it leaves out 520 the package marks as no message at all (subject `not_a_message`: C++ type names, paths, identifiers, lines of the game's own documentation) and 43 whose fixed text holds fewer than two words of three letters or more, which would match lines that are not them. On a line made from each matched template (its values filled with stand-ins, after a stand-in prefix no game writes), 2,074 are found alone, 34 in 17 groups whose members match one another's lines equally well, 0 are beaten by another template, and 0 are not found. 3 templates span more than one line.

| Family (`subject`) | Entries | Matched | With a line | With a text value | Give a place | No value | What a message can be tied to |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| `unknown` | 606 | 568 | 0 | 274 | 0 | 276 | 274 a value that may name a file, a definition, or a name the mod writes; 276 no value: nothing to tie |
| `not_a_message` | 520 | 0 | 0 | 0 | 0 | 0 | Not matched: the package marks every entry as no message |
| `game_object` | 233 | 233 | 0 | 149 | 0 | 79 | 149 a value that may name a file, a definition, or a name the mod writes; 79 no value: nothing to tie |
| `script_file` | 181 | 180 | 19 | 180 | 180 | 0 | 19 a file and line their own text names (`line %d`, `<file>:%d`); 180 a place as the script reader prints it (`at {}`): the file and line read from it in the game's place form (`file: <path> line: <n>`), else the file found in it; 180 a value that may name a file, a definition, or a name the mod writes |
| `graphics` | 138 | 135 | 0 | 15 | 0 | 99 | 15 a value that may name a file, a definition, or a name the mod writes; 99 no value: nothing to tie |
| `file_io` | 97 | 97 | 1 | 38 | 0 | 55 | 1 a file and line their own text names (`line %d`, `<file>:%d`); 38 a value that may name a file, a definition, or a name the mod writes; 55 no value: nothing to tie |
| `modifier` | 81 | 81 | 0 | 77 | 23 | 4 | 23 a place as the script reader prints it (`at {}`): the file and line read from it in the game's place form (`file: <path> line: <n>`), else the file found in it; 77 a value that may name a file, a definition, or a name the mod writes; 4 no value: nothing to tie |
| `history` | 77 | 77 | 0 | 74 | 23 | 3 | 23 a place as the script reader prints it (`at {}`): the file and line read from it in the game's place form (`file: <path> line: <n>`), else the file found in it; 74 a value that may name a file, a definition, or a name the mod writes; 3 no value: nothing to tie |
| `scope` | 71 | 71 | 0 | 70 | 16 | 1 | 16 a place as the script reader prints it (`at {}`): the file and line read from it in the game's place form (`file: <path> line: <n>`), else the file found in it; 70 a value that may name a file, a definition, or a name the mod writes; 1 no value: nothing to tie |
| `effect` | 64 | 64 | 0 | 56 | 2 | 8 | 2 a place as the script reader prints it (`at {}`): the file and line read from it in the game's place form (`file: <path> line: <n>`), else the file found in it; 56 a value that may name a file, a definition, or a name the mod writes; 8 no value: nothing to tie |
| `trigger` | 58 | 58 | 0 | 53 | 5 | 4 | 5 a place as the script reader prints it (`at {}`): the file and line read from it in the game's place form (`file: <path> line: <n>`), else the file found in it; 53 a value that may name a file, a definition, or a name the mod writes; 4 no value: nothing to tie |
| `gui` | 57 | 57 | 0 | 55 | 0 | 1 | 55 a value that may name a file, a definition, or a name the mod writes; 1 no value: nothing to tie |
| `event` | 53 | 53 | 0 | 49 | 12 | 4 | 12 a place as the script reader prints it (`at {}`): the file and line read from it in the game's place form (`file: <path> line: <n>`), else the file found in it; 49 a value that may name a file, a definition, or a name the mod writes; 4 no value: nothing to tie |
| `localization` | 53 | 53 | 4 | 53 | 6 | 0 | 4 a file and line their own text names (`line %d`, `<file>:%d`); 6 a place as the script reader prints it (`at {}`): the file and line read from it in the game's place form (`file: <path> line: <n>`), else the file found in it; 53 a value that may name a file, a definition, or a name the mod writes |
| `audio` | 47 | 47 | 0 | 11 | 0 | 30 | 11 a value that may name a file, a definition, or a name the mod writes; 30 no value: nothing to tie |
| `os_runtime` | 44 | 43 | 0 | 2 | 0 | 34 | 2 a value that may name a file, a definition, or a name the mod writes; 34 no value: nothing to tie |
| `asset` | 40 | 40 | 0 | 23 | 0 | 17 | 23 a value that may name a file, a definition, or a name the mod writes; 17 no value: nothing to tie |
| `online_platform` | 34 | 34 | 0 | 5 | 0 | 26 | 5 a value that may name a file, a definition, or a name the mod writes; 26 no value: nothing to tie |
| `dev_tools` | 32 | 32 | 0 | 21 | 0 | 10 | 21 a value that may name a file, a definition, or a name the mod writes; 10 no value: nothing to tie |
| `input_display` | 31 | 31 | 0 | 3 | 0 | 22 | 3 a value that may name a file, a definition, or a name the mod writes; 22 no value: nothing to tie |
| `database` | 22 | 22 | 0 | 20 | 4 | 2 | 4 a place as the script reader prints it (`at {}`): the file and line read from it in the game's place form (`file: <path> line: <n>`), else the file found in it; 20 a value that may name a file, a definition, or a name the mod writes; 2 no value: nothing to tie |
| `compression` | 17 | 17 | 0 | 0 | 0 | 16 | 16 no value: nothing to tie |
| `variable` | 17 | 17 | 0 | 16 | 0 | 1 | 16 a value that may name a file, a definition, or a name the mod writes; 1 no value: nothing to tie |
| `data_system` | 13 | 13 | 0 | 13 | 0 | 0 | 13 a value that may name a file, a definition, or a name the mod writes |
| `casus_belli` | 12 | 12 | 0 | 12 | 1 | 0 | 1 a place as the script reader prints it (`at {}`): the file and line read from it in the game's place form (`file: <path> line: <n>`), else the file found in it; 12 a value that may name a file, a definition, or a name the mod writes |
| `character_interaction` | 12 | 12 | 0 | 10 | 0 | 2 | 10 a value that may name a file, a definition, or a name the mod writes; 2 no value: nothing to tie |
| `on_action` | 11 | 11 | 0 | 10 | 4 | 1 | 4 a place as the script reader prints it (`at {}`): the file and line read from it in the game's place form (`file: <path> line: <n>`), else the file found in it; 10 a value that may name a file, a definition, or a name the mod writes; 1 no value: nothing to tie |
| `settings_file` | 10 | 10 | 1 | 3 | 0 | 6 | 1 a file and line their own text names (`line %d`, `<file>:%d`); 3 a value that may name a file, a definition, or a name the mod writes; 6 no value: nothing to tie |
| `console` | 8 | 8 | 0 | 0 | 0 | 8 | 8 no value: nothing to tie |
| `link` | 8 | 8 | 0 | 7 | 0 | 1 | 7 a value that may name a file, a definition, or a name the mod writes; 1 no value: nothing to tie |
| `script_value` | 8 | 8 | 0 | 8 | 1 | 0 | 1 a place as the script reader prints it (`at {}`): the file and line read from it in the game's place form (`file: <path> line: <n>`), else the file found in it; 8 a value that may name a file, a definition, or a name the mod writes |
| `saved_game` | 5 | 5 | 0 | 3 | 0 | 2 | 3 a value that may name a file, a definition, or a name the mod writes; 2 no value: nothing to tie |
| `trigger_cache` | 5 | 5 | 0 | 2 | 0 | 3 | 2 a value that may name a file, a definition, or a name the mod writes; 3 no value: nothing to tie |
| `json` | 3 | 3 | 1 | 2 | 0 | 0 | 1 a file and line their own text names (`line %d`, `<file>:%d`); 2 a value that may name a file, a definition, or a name the mod writes |
| `list` | 3 | 3 | 0 | 3 | 0 | 0 | 3 a value that may name a file, a definition, or a name the mod writes |

"With a line": a value the message's own text says is a line number. "Give a place": the package's reason for the entry is `script_position`, "the message gives the place in a script file the game read, as the script reader prints it". A message can fall in several columns.

**Ambiguous** (several entries match one line equally well; a line they match names them all and picks none):

- `X_missing_exact_perspective_X_at_X_using_X_instead`, `X_missing_exact_perspective_X_at_X_using_X_instead_2`
- `cannot_find_X_in_modifier_database`, `cannot_find_X_in_modifier_database_2`
- `cannot_get_modifier_value_because_X_is_not_a_modifier_type`, `cannot_get_modifier_value_because_X_is_not_a_modifier_type_2`
- `duplicate_landed_title_name_X`, `duplicate_landed_title_name_X_2`
- `expected_X_but_got_X_X_X`, `expected_X_but_got_X_X_X_2`
- `failed_to_load_global_statistics_error_no`, `failed_to_load_global_statistics_error_no_2`
- `failed_to_load_user_statistics_and_achievements_error_no`, `failed_to_load_user_statistics_and_achievements_error_no_2`
- `failed_to_parse_date_due_to`, `failed_to_parse_date_due_to_2`
- `failed_to_parse_log_settings_file`, `failed_to_parse_log_settings_file_2`
- `failed_to_read_key_reference_X_from_database_X`, `failed_to_read_key_reference_X_from_database_X_2`
- `failed_to_read_key_reference_X_from_database_atX`, `failed_to_read_key_reference_X_from_database_at_X`
- `invalid_script_name_X_was_used`, `invalid_script_name_X_was_used_2`
- `missing_loc_key_for_X`, `missing_loc_key_for_XX`
- `modifier_X_doesn_t_match_expected_type_X_due_to_X_2`, `modifier_X_doesn_t_match_expected_type_X_due_to_X_3`
- `referencing_a_named_script_value_that_does_not_exist_X`, `referencing_a_named_script_value_that_does_not_exist_X_2`
- `unexpected_characters_found_at_end_of_statement_X_X`, `unexpected_characters_found_at_end_of_statement_X_X_2`
- `unknown_gfx_culture_flag_X`, `unknown_gfx_culture_flag_X_2`

**Too little fixed text** (not matched):

`error`, `error_2`, `errors`, `errors_2`, `expected`, `unknown`, `error_3`, `unknown_2`, `d3d_error`, `driverinternalerror`, `driverinvalidcall`, `error_4`, `error_X`, `error_5`, `error_6`, `errormsg_X`, `errors_3`, `expected_2`, `expected_at_X_in_X`, `expected_3`, `expected_4`, `expected_5`, `expected_6`, `expected_7`, `expected_8`, `invalidcall`, `invaliddevice`, `no_errors`, `unknown_3`, `undefined`, `unknown_4`, `unknown_X_in_X`, `vk_unknown`, `error_7`, `expected_9`, `expected_10`, `i_o_error`, `invalid`, `invalid_2`, `invalidate`, `invalidated`, `io_error`, `no_error`

**More than one line:** `assertion_failure_at_X_X_X_triggered_X_X_X`, `effect_X_at_X_no_seed_set_in_top_scope_caller_should_seed_to`, `failed_to_pick_default_activity_option_for_category_X_for_sc`.

<!-- written by task docs:game-log: end -->

## What a message is tied to

Each matched message's values are read three ways, in this order (`tie.ts`):

1. **A file it names.** A text value that holds the path of a file the index read (with `/` or `\`,
   on its own or inside a longer path: the longest end of it the index knows). Its line is the
   message's own (`line %d`, `<file>:%d`, `near line: %d`), or the one the place format reads in a
   value (`file: <path> line: <n>`, the game's own unless another is given). **A message that quotes
   the script reader's gives the quoted line** (`Error: "Unknown trigger: is_imprisonned, near
   line: 11" in file: "events/harvest_events.txt" near line: 12` is at line 11), since the outer
   line is where the reader stood. Otherwise the line is not known, and the file's first line
   stands for the file.
2. **A definition it names.** A value that is one name and that the mod or the base game defines:
   each definition, the mod's first.
3. **Where the mod writes it.** The same, for a name nothing defines: each place in the mod that
   writes it. An unknown trigger is where the mod wrote it.

**An entry's further lines** that its message does not account for (`more`) tie it by the places
written in them in the place format: `Script system error!` is tied to its `Script location: file:
<path> line: <n>` (`from: "more"`). **An entry no message matches** is tied the same way by the
places its own lines write (`from: "entry"`, decision 215): `Inconsistent trigger scopes (character
vs. landed_title) in file: common/decisions/harvest_decisions.txt line: 9` is at that file and line,
its message still unmatched.

A message that names its file says where its names are: they are looked for in that file, at its
line when the message gives one. A scope type's name (`character`, and part O2's `none`) and a
folder's (`events`, `common/traits`) are no names a file defines and are not looked up; a number
is not either. Each matched message also carries the pychivalry codes whose evidence is its
catalogue entry (`names/unknown-trigger` for `Unknown trigger '%s'`): the checks that find the same
thing before the game is run. What each family of messages can be tied to is in the table above.

## Where the logs are

`logFolders` (`packages/core/src/log/folders.ts`) gives the folders that exist, in this order;
nothing there is ever written.

| System | Folder | Basis |
| --- | --- | --- |
| Windows | `Paradox Interactive/Crusader Kings III/logs` in the Documents folder Windows names (the `Personal` shell folder of the user's registry, which follows a move to OneDrive) | Seen on the analysis machine (Documents in the home folder): the eight captures were read from there |
| Windows | The same in `Documents` of the home folder | Seen |
| Windows | The same in `Documents` of each OneDrive folder the environment names (`OneDrive`, `OneDriveConsumer`, `OneDriveCommercial`), and of `OneDrive` in the home folder | Windows' and OneDrive's convention, not seen with the game |
| Linux | `$XDG_DATA_HOME/Paradox Interactive/Crusader Kings III/logs`, when the variable is set | Convention; whether the game reads the variable is not known |
| Linux | `~/.local/share/Paradox Interactive/Crusader Kings III/logs` | PLAN.md item 11.7; not seen on a machine of this project |
| Linux, the Windows build under Proton | `steamapps/compatdata/<app id>/pfx/drive_c/users/steamuser/Documents/Paradox Interactive/Crusader Kings III/logs` (and `My Documents`, older prefixes), in the Steam library the game is installed in; the app id is the one Steam's own `appmanifest_<id>.acf` gives the game's install folder | Valve's Proton FAQ for the prefix's place; `steamuser` and `Documents` the prefix's convention; not seen with the game |
| macOS | `~/Documents/Paradox Interactive/Crusader Kings III/logs` | Untested |

## On every surface

The command line, the agent server and the editor give the same report, the core's `LogReport`;
a test holds the first two to one answer on every hand-made log, with and without a prefix given,
and the language server's test holds the editor's diagnostics to the same report.

- **Command line**: `pychivalry log [<log>] [--mod <mod>] [--vanilla <game> | --no-vanilla]
  [--prefix <pattern>] [--location <pattern>] [--json]`, and `pychivalry log --catalogue`
  ([guide/commands.md](guide/commands.md#options-of-log)). An entry's further lines are printed
  under it, each after `| `.
- **Agent server**: the tool `analyze_log`, tool schema version 8 since the captures (an
  occurrence's `more`, a place `from: "more"`, an unmatched entry's `end_line`) and 9 since an
  unmatched entry is tied by the place it writes (its `ties`, `from: "entry"`, and the totals
  `unmatched_tied_to_mod` and `unmatched_tied_to_game`), answered whole by message as `lookup` is
  by name; it reads a log only in the game's log folders, a folder it was
  given (`--logs`), or the mod's own folder ([guide/agent-server.md](guide/agent-server.md#the-games-log)).
- **Editor**: "Show the game's log against the mod", "Watch the game's log" and "Clear the game's
  log findings", in a diagnostics collection of their own (source `CK3 game log`), apart from
  pychivalry's own findings, an entry's further lines after its message, and an unmatched entry
  at each place in the mod it writes (code `unmatched`); the settings
  `pychivalry.log.file`, `pychivalry.log.linePrefix` and `pychivalry.log.location`
  ([guide/settings.md](guide/settings.md)).

## The captures and the in-game load

The procedure, its guard and the check before the logs are committed are in
[game-log-capture.md](game-log-capture.md). The eight captures of decision 200 were made on
2026-11-28 and are committed (decision 206); every launch decision 200 covers is used. **The ninth
capture** of the planted-defect mod without its flooding defect (decision 211) was made on
2026-12-11 on game 1.21.1.1 and is committed (decision 225; [above](#the-ninth-capture-the-planted-mod-unflooded)).

**The in-game load of item 11.8** (decision 212), on trial 1 of the expert request
`event-envoy-chain`, was run on 2026-12-11, **on game 1.21.1.1** with `-debug_mode`: two launches,
the base mod alone and then the result, both ending on quiet logs at the main menu (74 s and 63 s,
`without/logs/debug.log.gz:4499`, `with/logs/debug.log.gz:4502`), no crash report. Committed in
`fixtures/logs/captured/in-game-load-event-envoy-chain-1/` (decision 226): `grade.json`, and
`without/` and `with/`, each a capture record and its logs. **The grade holds**: the result's four
files are named by no line of either `error.log`, the launch loaded, and the event manager read the
events file (`with/logs/debug.log.gz:2915`). The base mod's `error.log` on 1.21.1.1 holds only the
base game's two game-rules entries; the result's adds one, `Event authoring_envoy.0001 is orphaned`
(`with/logs/error.log:267`), which names the event and no file, so the grade as it was run did not
count it: the same message the ninth capture writes for the planted mod's three uncalled events.
**Since decision 230 the grade counts a line that names one of the content's events** (the events
its `events/` files define, as the index reads them) as it counts one naming its files, so counted
again from the committed logs **the grade does not hold**: 1 line added, naming
`authoring_envoy.0001`, and none naming a file; the launch loaded. `grade.json` is kept as the run
wrote it; `in-game-load-fixture.test.ts` holds both. **Its result was
recovered by a fetch-only run** of the analysis machine's harness, with no launch more: the first
fetch was cut when the controlling workstation went down, and the files were fetched again and
checked by size and SHA-256 against the machine's copy. `in-game-load-fixture.test.ts` holds each
log to its record and computes the grade again from the committed files. "Done when" 3 of step 11
is met by it.

The scripted-effect capture of decision 223 (`scripted-effect-gold`, the mod
`fixtures/defects/mod-scripted-gold/`) was made on 2026-12-11 on game 1.21.1.1 and is committed
(decision 231; [above](#the-scripted-effect-capture)); every launch decision 223 covers is used. The spec work is asked for the source file of the
executable each catalogue message is written from (decision 204): every captured entry names the
source file and line it was written from in its prefix, so with that data the 17 ambiguous groups
could be told apart by it.
