# Records

A record is the committed result of one run of a suite that needs game files: the base-game
suites, the real-mod suite, the benchmarks and the 2.3.0 baselines. Those suites run on a
machine that has the game and the mod corpus, never in public CI. Their records are committed,
and public CI checks them (`task records:check`, part of `task ci`).

The machine-readable form of this format is [record.schema.json](record.schema.json) (JSON
Schema 2020-12). Where this page and the schema disagree, the schema is what the check
enforces and this page is fixed.

## Where records live

| File | Written by |
| --- | --- |
| `game/parse.json` | `task game:parse` |
| `game/index.json` | `task game:index` |
| `game/check.json` | `task game:check` |
| `game/mods.json` | `task game:mods` |
| `game/bench.json` | `task game:bench` |
| `baseline-2.3.0/speed-mods.json`, `speed-base-game.json`, `speed-editor.json` | `task baseline:speed` |
| `baseline-2.3.0/results-base-game.json`, `results-mods.json` | `task baseline:results` |
| `scored/agent-use.json` | `task scored:agent-use`, a scored test run in test sessions of the developer's own Claude Code ([below](#scored-records)) |
| `scored/authoring.json` | `task scored:authoring`, the scored authoring test, in test sessions of the developer's own Claude Code: the latest run of the whole request list, since 2026-11-26 the third preview's release run ([below](#authoring-records-scoredauthoring)) |
| `scored/authoring-run-<n>.json` | An earlier authoring run's record, kept unchanged when a later run replaced `authoring.json`: `authoring-run-1.json` is the first run's, `authoring-run-2.json` the second's ([below](#authoring-records-scoredauthoring)) |
| `scored/authoring-<set>-run-<n>.json` | A run of some requests only, filed beside `authoring.json`: `authoring-expert-run-1.json` is the expert requests' first development run, `authoring-expert-run-2.json` their second, the first made on tool schema version 5; `authoring-gold-run-1.json` the development run of the ten requests the regrade found an error in, the first made on tool schema version 9 and on Claude Code 2.1.341 (decisions 227 and 234) ([below](#authoring-records-scoredauthoring)) |
| `scored/<record>-judge-<version>.json` | `task scored:rejudge`: an authoring record's kept results judged again with version `<version>` of the judge's prompt, written beside the record, never over it ([below](#authoring-records-scoredauthoring)) |
| `scored/<record>-regrade-<n>.json` | `task scored:regrade`: an authoring record's kept results graded again by a later checker (grade one and the expectations), starting no test session, written beside the record, never over it ([below](#authoring-records-scoredauthoring)). `authoring-regrade-1.json` is the release run graded with the three checks proven from the game's log (decision 220) |
| `scored/calibration.json`, or the file of `scored/` that `SCORED_RECORD` names | `task scored:calibrate`, the judge's calibration against hand grades, in test sessions of the same; one record per sheet graded (`calibration-hand-made.json`, `calibration-run-2.json`) ([below](#calibration-records-scoredcalibration)) |
| `corpus/MANIFEST.tsv` | `task corpus:manifest`; the pinned corpus, not a record ([corpus/README.md](corpus/README.md)) |

Each run overwrites its suite's record; the history is git's. Records are written only by the
tasks, never by hand. One exception keeps a scored run's measures readable without git: when a
new authoring run replaces `scored/authoring.json`, the record it replaces is kept beside it as
`scored/authoring-run-<n>.json`, byte for byte as its run wrote it, `<n>` its run's number. A
calibration writes the record `SCORED_RECORD` names, so that each sheet graded has its own.

## The format

Every record is one JSON object, four-space indented, with a final newline.

| Field | What it states |
| --- | --- |
| `record_format` | The version of this format: `1`. |
| `suite` | Which suite: `game:parse`, `game:index`, `game:check`, `game:mods`, `game:bench`, `baseline:speed`, `baseline:results`, `scored:agent-use`, `scored:authoring` or `scored:calibration`. |
| `command` | The command that made it, with `<game dir>`, `<corpus dir>` and `<legacy build>` for local paths. |
| `made_at` | When it was made, ISO 8601 in UTC. |
| `tool` | The build that made it: `name` (`pychivalry`), `version`, the git `commit`, and `dirty`, true when tracked files outside `records/` differed from that commit. A 2.3.0 baseline names release 2.3.0 and the commit that last changed `legacy/`; its `dirty` is true when the build copy differs from `legacy/` in a file other than those the baseline writes on purpose (the export's `spec.config.json`, and the records 2.3.0's own tools write into their tree). |
| `machine` | The machine, generically: `os` (family), `arch`, `logical_cpus`, `memory_gib`, `node`. Nothing that identifies it or its owner. |
| `game` | The installed game: `build` (from the launcher's settings file, `rawVersion`), `manifest_sha256` (below), `files`, `content_hashed_files`. The judge's calibration states the game its checker read each result over, as the authoring run does (until 2026-11-25 it read none and wrote `null`; no calibration record was made then). |
| `spec` | The spec package the run used: `version`, `sha256` (of the uncompressed bytes), `package_format`. For a 2.3.0 baseline, the format 4 copy it ran on ([Baselines](#baselines)). |
| `corpus` | `null` for a suite that reads no mods; otherwise `manifest_sha256`, the SHA-256 of `corpus/MANIFEST.tsv` as committed, and `slugs`, the mods it read. |
| `notes` | Optional sentences a reader needs to interpret the results. Required on a speed record. |
| `results` | The results. Each suite's shape is defined, in the schema and here, by the step that builds the suite. A step 1 stub writes `{}`. |

### The game's file manifest

`game.manifest_sha256` identifies the game files a run read, so that a patch that changes
script files without changing the executable still changes the record (docs/MVP.md, "Speed").

The manifest lists every regular file under `<game dir>`, one line each:
`<path> TAB <size in bytes> TAB <sha256 or ->`, LF line endings, the path relative to the game
folder with `/`, the lines sorted by the UTF-8 bytes of the path. The content hash is taken for
the files the game itself checksums, as its `checksum_manifest.txt` lists them (in 1.21:
`common`, `events`, `history`, `map_data`, `gui`, `localization`, `data_binding`,
`gfx/court_scene/scene_settings` and `paths_checksummed.settings`); every other file is listed
with its size and `-`. `manifest_sha256` is the SHA-256 of that text. A change to a file outside
the checksummed folders that keeps its size is not seen; hashing the whole 20 GB install on
every run is the price that would avoid it.

### A mod's hash

The same manifest of the mod's folder, with every file hashed. The corpus manifest states it
per mod; a suite that reads the corpus recomputes it and fails (exit 1) when a mod on disk is
not the pinned copy.

## What `task records:check` enforces

For every `*.json` under `records/` except the `*.schema.json` files:

1. It is valid against [record.schema.json](record.schema.json): every field present, nothing
   unknown.
2. Its `spec` is the committed spec: the same version and the same SHA-256 as `spec/`. **A
   record made on another spec fails**, so a spec change forces the suites to be re-run. A
   2.3.0 baseline is tied to the committed format 4 copy instead, by the rule in
   [Baselines](#baselines). A scored record is not tied to it at all
   ([Scored records](#scored-records)).
3. If it read the corpus, its `corpus.manifest_sha256` is the SHA-256 of the committed
   `corpus/MANIFEST.tsv`, so a corpus refresh forces them to be re-run too.
4. No string in it is an absolute or home-relative path.
5. A speed record's statistics agree with its own values.
6. A parse record's totals agree with its folders, its error count with its error list, and
   `passed` with its failures; a passing parse record holds only errors classified
   `game-defect`.
7. An index record was made on the committed rules table (`results.rules.sha256` is the core's
   digest of the spec package's override rules, part D1), so a changed table forces the suite to
   be re-run; its
   base-game totals agree with its layers; `passed` agrees with its failures; and its mods are
   the corpus slugs it names.
8. A results baseline's counts agree with each other: the parse's files with its folders and
   its errors with its error list; per check and per mod, the totals by severity with the
   counts by code, and the error count with the error list and the total of errors; and its
   mods are the corpus slugs it names.
9. A check record (`game:check`, and each mod of `game:mods`) agrees with itself: the totals by
   severity with the counts by code, the error and warning counts with their lists and their
   severity's total, the findings the per-file cap dropped with their codes, `passed` with its
   failures, the base game's files with its layers, and a `game:mods` record's mods with the
   corpus slugs it names; a passing record holds no finding classified `unclassified` or
   `pychivalry-fault`.
10. A scored record agrees with itself: each trial's `passed` with its graders and its harness
    problems, its graders the five in order, each grader's `passed` with its problems, the
    trials numbered from 1, and each task's trial and pass counts, pass rate and target with
    the trials.
11. An authoring record valid against the schema agrees with itself: each trial's validity
    with its counts by code (no error, no warning, in the format), each expectation's `met`
    with its problem and the trial's `expectations_met` with them, the judge's state with its
    answers (one per dimension its request asks, in order, when answered) and why, the trial's
    `harness_held` with its two lists of harness problems, the trials numbered from 1 within
    each request, and the measures per request and over all with the trials.
12. A calibration record valid against the schema agrees with itself: its items numbered from
    1, each item's agreement with its hand grades and the judge's answers, the judge's state
    with its answers, the count of items, and the agreement per dimension and over all with the
    items.

## Baselines

The 2.3.0 baselines (`baseline:speed`, `baseline:results`) are made by release 2.3.0, which
reads only package format 4. They cannot be made on the committed package, which is format 5,
so they are tied to the committed **format 4 copy of the same game version**,
`spec/legacy/ck3-spec-<version>.format4.json.gz` ([spec/README.md](../spec/README.md#the-format-4-copy)).
`task records:check` fails a baseline unless:

- its `spec` is that copy: the same version, the same SHA-256 of the uncompressed bytes, and
  `package_format` 4;
- its `game.build` is that copy's game version, which `task spec:check` makes the package's
  too: the baseline read the game build the spec was derived for;
- its `corpus`, if it read the corpus, is the committed `corpus/MANIFEST.tsv` (check 3, as for
  every record).

A new package or a new corpus therefore fails the baselines too, until they are re-run. The
tests are in `tools/src/records-check.test.ts`.

`task baseline:prepare` makes the run use that copy: it exports `legacy/` to a folder outside
the repository, copies the format 4 copy and its checksum into the export's
`packages/engine/spec/`, rewrites the export's `packages/engine/spec.config.json` (the one
place 2.3.0 reads to know which package to bundle) to name them, and builds the export. Each
baseline task then checks that the spec the build bundles, in the engine and in the
extension, is that copy byte for byte before it runs anything.

## Speed records (`baseline:speed`)

`results.series` is a list of series. A series is repeated runs of one measurement on one input:

| Field | What it states |
| --- | --- |
| `name` | What was measured, in words. |
| `method` | How (below). |
| `mod` | The corpus slug, or `null` for the base game alone. |
| `runs` | How many runs were made, the first included: at least 6. |
| `measures` | Per measure: `unit` (`ms` or `KiB`), `first`, and `later`. |
| `context` | Facts that are not measures: file counts, the editor version, the load average before each run, exit codes. |

`first` is the first run of the series, made in a fresh process. **It is not a cold start**: the
operating system's file cache cannot be dropped without administrator rights, and earlier work
had usually read the same files, so they were most likely cached. `later` gives, for the runs
after the first, `n` (at least 5), `median` (of an even count, the mean of the middle two),
`min`, `max`, `spread` (max minus min) and every value in order.

The methods, each a tool of release 2.3.0 run unchanged from a build outside the repository:

| Method | What one run is |
| --- | --- |
| `corpus-acceptance` | `packages/engine/scripts/corpus-acceptance.js <corpus dir> <game dir> <slug>`: `load_ms`, the workspace load (the mod and the base game) before any mod file is checked; `whole_mod_check_ms`, the load plus the check of every script file; `peak_rss_kib`, the peak resident memory of the process that did both. |
| `vanilla-acceptance` | `packages/engine/scripts/vanilla-acceptance.js <game dir> <out>`: `parse_ms`, every `.txt` under `common/`, `events/`, `history/` parsed; `check_ms`, the same tree loaded and checked; `peak_rss_kib` of the whole process, read at exit. A heap limit set with `BASELINE_NODE_HEAP` is stated in `context.node_flags` and the record's notes. |
| `editor` | The extension's integration harness under `xvfb-run`, a real VS Code per mod: `time_to_first_full_result_ms`, from activation to the language server's first full background pass; `server_peak_rss_kib`, the language server's peak memory. |

## Result baselines (`baseline:results`)

`task baseline:results` runs release 2.3.0's own tools once each, from the same build as the
speed baselines, and records what 2.3.0 found. Messages are 2.3.0's own, as it wrote them.

`results-base-game.json` (method `vanilla-acceptance`, `corpus` null): `results.base_game` has

| Field | What it states |
| --- | --- |
| `parse` | `files` (every `.txt` under `common/`, `events/`, `history/`), `by_folder`, `files_with_bom`, `errors` and `error_list` (`file`, `line`, `column`, `code`, `message`) |
| `check` | The same tree loaded and run through 2.3.0's registry, schema and scope checks: `by_severity`, `by_code` (`code`, `severity`, `count`, most first within a severity), `errors` and `error_list` (`file`, `line`, `code`, `message`) |
| `scope` | How much the scope check could judge: `keyword_uses`, `keyword_uses_known_scope`, `keyword_uses_judged`, `link_steps_judged`, `findings`, and the known uses by scope type |

`results-mods.json` (method `corpus-acceptance`): `results.mods` has per mod `slug`, `files`
(script files checked), `by_severity`, `by_code`, `errors` and `error_list` (`file` relative
to the mod, `line`, `code`, `message`, and `classification`, what 2.3.0's own classification
file says of the error, with its `reason` where it gives one). That file was written for the
corpus copy and spec of 2026-10, so `unclassified` means only that it does not cover the
error. `results.context` states the load average before each run and the exit codes.

## Parse records (`game:parse`)

`task game:parse` (build step 2) parses every script file of the base game in an explicit list
of folders and extensions, and measures the encoding of every text file of the game
([docs/encoding.md](../docs/encoding.md)). Since build step 10 it also parses every GUI file of
the install and of each corpus mod ([docs/gui-syntax.md](../docs/gui-syntax.md)), so it reads the
corpus and its `corpus` names it. Its `notes` are required. `results`:

| Field | What it states |
| --- | --- |
| `passed`, `failures` | Whether the run passed, and each failed pass condition in words |
| `files`, `trees`, `parse_ms` | Script files read, files that yielded a tree, and the time to decode and parse them all, in one process |
| `folders` | Per folder and extension: `expected_files` and `files`, `trees`, `bom`, `not_utf8`, `errors`, `parse_ms`, `why` (the evidence it holds script), and the `excluded` files with why |
| `errors` | Every parse error: `file`, `line` and `column` (from 1), the finding's `id`, its `catalogue` entry, the `message`, and its `classification` (`game-defect`, `pychivalry-fault` or `unclassified`) with the `reason` |
| `notes` | Every information finding of the parse, such as quoted text left open (a file that is not valid UTF-8 is counted in `folders`, `not_utf8`, and gives no finding since the note `encoding/not-utf8` was retired on 2026-11-23) |
| `not_read` | The text files the suite does not parse, and why |
| `encoding` | Over every text file of the game: `files`, `bom`, `utf16_bom`, `not_utf8`, `line_endings`, the same `by_folder`, and per file that is not valid UTF-8 its `invalid_bytes`, `first_line`, where the bytes sit (`in_comments`, `in_strings`, `elsewhere`) and its `valid_multibyte_sequences` |
| `round_trip` | The formatter's round trip over every file parsed (build step 8, item 8.3; [docs/formatting.md](../docs/formatting.md)): the `rules` used; `files`, `formatted`, `left` (each with a parse error: `file`, `id`, `line`), `changed`; `trees_equal`, `tokens_equal`, `second_format_unchanged`; `comments_before`, `comments_after`, `comments_moved`; `lines_before`, `lines_after`, `lines_changed` (the lines its edits touch); `blocks_written_on_one_line_broken` and `blocks` (by kind: one simple pair, plain values, empty, other; written on one line or several, laid out on one or several); `by_rule` (each `style/` hint's `files`, `places` and `lines`); `width` (the 120-column rule: lines over it before, formatted without it and with it, and the files it changes alone); `format_ms` and the `largest_file`; its `failures` |
| `round_trip_localization` | The same over the game's `localization/` `.yml` files, their reading by the index's localization reader compared |
| `gui` | The GUI parse suite (build step 10): `passed`, `failures`; `files`, `trees`, `parse_ms`; per folder of the install (`layer` `game`, `jomini` or `clausewitz`, and the `folder` inside it) `expected_files`, `files`, `trees`, `bom`, `not_utf8`, `findings`, `parse_ms` and `why`; every `finding` with its `layer`, `file`, `line`, `column`, `id`, `message`, `classification` and `reason`; `forms`, each form of GUI syntax by name with its `count`, `files`, `by_layer` and first place (`example`); and `mods`, per corpus mod its GUI `files`, `trees`, `parse_ms` and every finding, unclassified |

The run passes when every folder holds the files expected, every file yields a tree, every
file formatted keeps its tree, tokens and comments (none moved) and a second format changes
nothing, and every
error matches an entry of `tools/data/parse-classifications.json` (by file, finding and line)
classified `game-defect`. An error without an entry, an entry without an error, and a
`pychivalry-fault` each fail it. Its GUI part passes on the same terms: every folder holds the
GUI files expected, every one yields a tree, and every GUI finding, though each is information,
matches an entry of `tools/data/gui-parse-classifications.json` (by layer, file, finding and
line) classified `game-defect`; each GUI failure is among the record's own, written
`gui: <failure>`. A failed run still writes its record, and exits 1.

## Index records (`game:index`)

`task game:index` (build step 3) indexes the whole base game with the committed spec and its
override rules (part D1), saves the index to a cache in a temporary folder, reloads it, and indexes
each corpus mod over the base game. The fresh build, the reload and each mod run one at a time,
each in a fresh process, so the time and peak memory each reports are its own. Its `notes` are
required, and state the load average before the run. `results`:

| Field | What it states |
| --- | --- |
| `passed`, `failures` | Whether the run passed: the reloaded index answers as the fresh one (equal digests) and came from the cache, and every mod indexed |
| `platform`, `rules.sha256` | The platform whose rules applied, and the digest of the rules table used |
| `base_game.layers` | Per layer (`clausewitz`, `jomini`, `game`, `dlc`): files, definitions, uses, and the uses of a name something in the index defines |
| `base_game.files`, `lines`, `definitions`, `uses`, `uses_of_defined_names`, `names` | Totals over the layers; `names` counts every distinct string the index holds |
| `base_game.definitions_by_form` | Definitions by how they are written: `record`, `value`, `prefixed`, `constant`, `container`, `entry`, `key`, `file` |
| `base_game.folders` | Per folder of the spec that holds a file: its files, definitions, definitions by form, and the spec's own count of its files and records in the base game it was derived from |
| `base_game.spec_folders_without_files`, `not_described`, `not_read` | The spec's folders that hold no file read; the `.txt` and `.yml` files in folders the spec does not describe, by folder (`beside_spec_folders` when its first folder also holds listed ones); every other file, by extension |
| `base_game.defined_more_than_once` | The names of a database defined more than once: their count, how each resolves (`all`, `statements`, `clash`, `winner`, `single`, `not-read`, `unknown`), the unknown ones by the open rule of docs/overrides.md that leaves each open (a name can count under more than one), by reason (`unknown_by_reason`: `no-rule`, `not-settled:<row>` for a partial or open row, `no-order`, `file-unknown:<question>`) and by database |
| `base_game.time_ms`, `peak_rss_kib`, `heap_used_after_build_mib` | Listing, building, saving and reporting times; the build process's peak resident memory, read right after the build and the save; its heap in use then |
| `base_game.cache` | The cache file's bytes, the reload's time and peak memory, and whether the reloaded index answers as the fresh one |
| `mods` | Per corpus mod indexed over the base game: its files, definitions, uses, `replace_path` values, the game files it replaces or hides or makes uncertain, its own files whose read status is unknown, its files not described or not read, the names defined more than once that it takes part in, its times and peak memory |

A definition is a top-level key of a file in a folder the spec lists, a key whose text is a name,
a whole number or an `@constant`, less the top-level forms the package's part D2 confirms declare
no name (`namespace`, settings), and with the nested definitions and file-named records its part
D3 confirms; a use is a word written anywhere else, or a `$name$` in a localization entry
([packages/core/src/index/extract.ts](../packages/core/src/index/extract.ts)).

## Check records (`game:check`, `game:mods`)

`task game:check` (item 4.10) runs every check on the base game's own files and `task
game:mods` on each corpus mod over the base game, both through the core's one runner,
`checkWorkspace`, the code path of the command line's `check`, so a record holds what the
command line reports. Each check runs in a fresh process: `game:check` builds the base game's
index in it; `game:mods` builds the index once into a cache in a temporary folder, deleted after
the run, and checks each mod in a process that loads it. Their `notes` are required and state the
load average before the run. `results` of `game:check`:

| Field | What it states |
| --- | --- |
| `passed`, `failures` | Whether the run passed: every error and warning has a classification, none is a pychivalry fault, and every classification matches a finding |
| `files`, `files_by_layer` | The files checked (the `.txt` and `.yml` files of the folders the spec lists), by layer (`game`, `jomini`, `clausewitz`, `dlc`) |
| `by_severity`, `by_code` | Every finding the run reports, by severity and by code and severity, most first within a severity |
| `errors`, `error_list`, `warnings`, `warning_list` | Every error and every warning: `file` (inside its layer), `layer`, `line` and `column` (from 1), `code`, `message`, and its `classification` (`game-defect`, `spec-package-fault`, `pychivalry-fault` or `unclassified`) with the `reason`, from `tools/data/check-classifications.json` |
| `classified` | How many errors and warnings have each classification |
| `capped` | The per-file cap: `max_per_file`, the `files` it shortened, the findings it `dropped`, and those `dropped_by_code` |
| `scope` | What the scope checks judged: `keyword_uses` (triggers, effects and iterators in trigger and effect blocks), `keyword_uses_known_scope`, `keyword_uses_judged`, `findings`, the uses not judged by why (`unjudged_by_reason`), `link_steps_judged` and `link_findings` |
| `baseline_2_3_0` | Release 2.3.0 on the same game, from `baseline-2.3.0/results-base-game.json`: its errors, how many are at a file and line this run also reports an error at, how many only one of the two reports, and its scope check's `keyword_uses` and `keyword_uses_judged` |
| `time_ms`, `peak_rss_kib` | Listing the files, building the index, checking every file, in all; the process's peak resident memory |

`results` of `game:mods`: `passed`, `failures`, `base_game_cache` (the build's time and peak
memory) and per mod `slug`, `files`, `not_checked` (files in folders the spec does not list, by
folder), `by_severity`, `by_code`, `errors` and `error_list` (each classified, from
`tools/data/mods-classifications.json`: `real-defect`, `spec-package-fault`, `pychivalry-fault` or
`unclassified`, with the reason), `warnings` and `warning_list`, `classified`, `capped`, `scope`,
`baseline_2_3_0` (release 2.3.0's files, counts and errors on the mod from
`baseline-2.3.0/results-mods.json`, compared by file and line; null for a mod it did not run), and
`time_ms` (`load_base`: listing the base game and loading its index from the cache; `check`:
indexing and checking the mod; `total`) with the process's `peak_rss_kib`.

The `style/` family (build step 8, [docs/formatting.md](../docs/formatting.md)) rests on
pychivalry's own formatting and best-practice rules, not on the game: its findings are counted in `by_severity` and
`by_code` and never listed or classified; `warnings` and `warning_list` are the other warnings,
so `warnings` is `by_severity.warning` less the `style/` warnings.

A run passes when every finding it must classify has an entry, every entry matches a finding,
none is a pychivalry fault, and, for the mods, none is `unclassified`. A failed run still writes
its record, and exits 1.

## Scored records

Three suites are scored test runs, made in test sessions of the developer's own Claude Code:
the agent-use test (`scored:agent-use`), the authoring test (`scored:authoring`) and the judge's
calibration (`scored:calibration`). None is tied to the committed spec: each states the spec it
was made on, and a later spec does not fail it, because making it again means new test sessions,
which start only on the owner's word. Their `corpus` is null and their `notes` are required.
Nothing from a session is kept beyond their fields: not its text, not the tools' inputs or
results, not its id, no figure Claude Code reports about the session's use of the developer's
plan, nothing about how Claude Code runs as the developer.

Since 2026-11-25 the committed package is format 9 (docs/decisions.md, row 147); every committed
scored record names format 8 (`sha256` `b72678cc...`) and stays as made. A record names its spec
by that checksum, so a record made on format 8 and one made on format 9 are told apart without
git; what the tools answer changed with the package (lookup's modifier keys, the roots of laws
and of title history, the saves of a value), so the two are not compared without saying so. A
run continuing a record, and a re-judging of its kept results, refuse a record made on another
spec ([tools/scored-run/README.md](../tools/scored-run/README.md#the-spec-package-in-format-9-2026-11-25)).

### Agent-use records (`scored:agent-use`)

`task scored:agent-use` (build step 6, items 6.8 and 6.10) is a developer's test script, never
run by CI. pychivalry holds no key and makes no model call: the script starts the Claude Code
already installed on the developer's machine once per trial, as a separate test session confined
to pychivalry's agent server plus file read and edit, asks it to fix the planted-defect mod
`fixtures/defects/mod/`, and grades each result in code
([tools/scored-run/README.md](../tools/scored-run/README.md)). Each test session counts against
the developer's own Claude plan, so a run is started only on the owner's word.

Its `game` is the game stub the agent server and the graders read
(`fixtures/game/planted-defects`), not an installed game; its `corpus` is null; its `notes` are
required. **It is not tied to the committed spec**: it states the spec it was made on, and a
later spec does not fail it, because making it again means new test sessions, which start only
on the owner's word. `results`:

| Field | What it states |
| --- | --- |
| `task` | The task: `name` (`agent-use`), the `prompt_file` and its `prompt_sha256`, the `fixture` and its `manifest_sha256`, the `game` stub, the numbers of `defects` and `look_alikes`, and the `graders` |
| `harness` | `name` (`claude-code`) and `version`, from `claude --version` |
| `model` | The model, by its full name |
| `session_limit`, `timeout_minutes` | The session limit each test session was given (`SCORED_SESSION_LIMIT`, at which Claude Code ends the session), and the time limit after which the run stops one |
| `arguments` | Claude Code's arguments, with the prompt file and the agent-server configuration named instead of given |
| `server` | The agent server's `entry` point, from the repository root, its `arguments` with `<trial mod>` and `<game stub>`, and `schema_version`, its tool schema version (since version 4; absent before) |
| `trials` | Per trial: `task`, `trial` (from 1), `passed`, `stopped` (`finished`, `session-limit`, `turns`, `error`, `timeout`, `no-result`), `harness_problems`, the five `graders` each with `passed` and its `problems`, `tool_calls` (per tool: `calls` and `errors`), `tool_errors` (the tool and its text, folders named, no other path), `permission_denials`, `session` (what the session was offered: the harness version, the model, the permission mode, the tools, the agent servers with their status, the skills, and the plugins by their source, of which only Claude Code's own, `<name>@builtin`, may be there; null when the stream had no start), `turns`, `duration_ms`, `exit_code`, and `findings_left` (what the checker still reports, by severity) |
| `tasks` | Per task: `trials`, `passed`, `pass_rate` (passed / trials, to 4 places), and `target`, the owner's target and whether the run met it (decision 82): `run` (`release` for 10 trials or more, else `development`), `needs` (the trials that must pass: all of them) and `met`. A record made before the target was set, item 6.11's, has none |

A trial passes when all five graders pass and it has no harness problem. Nothing from the
session is kept beyond these fields: not its text, not the tools' inputs or results, not its id,
no figure Claude Code reports about the session's use of the developer's plan, nothing about how
Claude Code is signed in.

A record may hold the trials of more than one run: `SCORED_CONTINUE=true` adds a run's trials
to the record already written, numbered after its own, only when that record was made at the
same commit with the same task, Claude Code version, model, session limit, time limit, arguments
and agent server, and a note says which trials each run added. The first record, of item 6.11,
is one session and then four more, made that way.

### Authoring records (`scored:authoring`)

`task scored:authoring` (build step 9, items 9.4 and 9.5): for each content request of
`fixtures/requests/` and each of its trials, one authoring test session in a fresh copy of the
request's base mod, with the agent server over the installed game and the skills, then one judge
test session on what it wrote ([tools/scored-run/README.md](../tools/scored-run/README.md#the-scored-authoring-test)).
Its `game` is the installed game the sessions, the checker and the expectations read. The record
is written again after every trial. `results`:

| Field | What it states |
| --- | --- |
| `task` | `name` (`authoring`); the `requests_file`, both prompts (`prompt_file`, `judge_prompt_file`) and the `judge_schema_file`, each with its SHA-256; the `bases` and the `skills`, each by name and the SHA-256 of its files; `skills_in`, where each session was given the skills (`project` or `config`); the closed sets of `dimensions` and `answers` |
| `harness` | `name` (`claude-code`) and `version` |
| `model`, `judge_model` | The authoring sessions' model and the judge's, by their full names |
| `session_limit`, `judge_session_limit`, `timeout_minutes`, `judge_timeout_minutes` | The session limit and the time limit of each kind of session |
| `arguments`, `judge_arguments` | Claude Code's arguments for each, the prompt and the agent-server configuration named instead of given |
| `server` | The agent server's `entry` and `arguments`, with `<trial mod>` and `<game dir>`, and `schema_version`, its tool schema version (since version 4; absent before) |
| `trials` | Per trial: `task` (the request's id), `content_type`, `difficulty`, `trial` (from 1 within its request), `harness_held`, then what an agent-use trial keeps of the session (`stopped`, `harness_problems`, `tool_calls`, `tool_errors`, `permission_denials`, `session`, `turns`, `duration_ms`, `exit_code`); `validity`, grade one: the `errors`, `warnings`, `information` and `hints`, `zero_errors`, `no_warnings`, `in_format` (no `style/` warning) and the errors and warnings `by_code`; `expectations`, each `expectation` in words, `met` and its `problem`, and `expectations_met`; `judge`: its `state` (`answered`, `malformed` or `not-judged`), `why` when not answered, its session's `stopped`, `harness_problems`, `turns`, `duration_ms` and `exit_code`, and its `answers`, one per dimension the request asks (`yes`, `no` or `cannot-tell`) |
| `tasks` | Per request run: its `name`, `content_type` and `difficulty`, its `trials` and those whose harness `held`, and of those the counts with `zero_errors`, `no_warnings`, `in_format` and `expectations_met`, and per dimension `judged` the counts of `yes`, `no`, `cannot_tell` and `unanswered` |
| `overall` | The same counts over every trial |

A trial whose harness did not hold is listed with its reasons, its grades and, when its authoring
session ended by itself, its judge's answers, and is counted in `trials` only. The record states
measures only, no target: the owner's targets (docs/decisions.md, decision 127) are read from its
measures and its trials by the run when it ends and by `task scored:targets`, which starts no
session ([tools/scored-run/README.md](../tools/scored-run/README.md#the-targets-item-98)), so a
record made before the targets were set is read the same way as one made after. A trial that did
not hold is never counted as a success there: when its session ended by itself it counts against
each target its own result fails.

A record may hold the trials of more than one run: `SCORED_CONTINUE=true` adds a run's trials to
it only when it was made the same way, at the same commit or at an earlier one with nothing a
trial is made or graded with changed since
([tools/scored-run/README.md](../tools/scored-run/README.md#continuing-a-run)). It keeps the
`tool` it was first made with, and a note names the commit of each run that added trials and the
files of code that changed since the record's own.

**Which file.** `authoring.json` is always the latest run of the whole request list; when a run of
the whole list replaces it, the record it replaces is kept beside it, unchanged, as
`authoring-run-<n>.json`, `<n>` its run's number: the first run's is `authoring-run-1.json`, the
second's `authoring-run-2.json`, and the third, the third preview's release run (decision 132), is
`authoring.json`. That run was given `SCORED_RECORD` naming `authoring-release-run-1.json`, so that
it wrote beside the committed record rather than over it while it ran; being a run of the whole
list, it is filed as `authoring.json`, byte for byte as the run wrote it (its `command` still names
the file it was written to), the second run's record moved to `authoring-run-2.json` with `git mv`
in a commit of its own, so that git's history follows it. **A run of some requests only** (`SCORED_REQUESTS` naming fewer than
every request) never replaces `authoring.json`. It is filed beside it, as the run wrote it, as
`authoring-<set>-run-<n>.json`: `<set>` a word for the requests it covers, `expert` for the twelve
expert requests, and `<n>` the number of that set's runs, from 1. A run given `SCORED_RECORD` with
that name writes it there itself; one that wrote `authoring.json` is filed by copying that file to
the name, byte for byte, and giving `authoring.json` back as committed (`git restore`), in the same
commit. `task records:check` checks every one of them like any record, and `task scored:targets`
reads one with `SCORED_RECORD`. The expert requests' development run (decision 134), continued
from the record its first part wrote into `authoring.json`, finished on 2026-11-25 and is filed so,
as `authoring-expert-run-1.json`; `authoring.json` was then the second run's, as committed. Their second
development run (decision 165), given `SCORED_RECORD`, wrote `authoring-expert-run-2.json` itself
on 2026-11-26, and it is committed as the run wrote it. The development run of decisions 224 and
227, the ten requests the regrade found an error in (the set named `gold`), given `SCORED_RECORD`, wrote `authoring-gold-run-1.json` itself on 2026-12-11,
and it is committed as the run wrote it (decision 234).

**A re-judged record** (`task scored:rejudge`) is an authoring record whose kept results were
judged again, with no authoring session, by a later version of the judge's prompt: written beside
the record it read, never over it, as `<record>-judge-<version>.json` (or the file `SCORED_RECORD`
names). Its trials are the record's (sessions, results and grades, checked to the letter against
the kept trials before any session) with a new judge; its `tool` and `made_at` are the record's,
and a note says when, at which commit and with which version of the judge's prompt it was judged
again ([tools/scored-run/README.md](../tools/scored-run/README.md#re-judging-kept-results)). Every
record names the judge's prompt it was judged with by its hash (`judge_prompt_sha256`), and
`task scored:targets` names its version. The first is `authoring-expert-run-1-judge-2.json`: the
expert requests' development run judged again with version 2 (decision 139).

**A re-graded record** (`task scored:regrade`) is an authoring record whose kept results were
graded again by a later checker, starting no test session at all: written beside the record it
read, never over it, as `<record>-regrade-<n>.json`, `<n>` the first number not taken (or the file
`SCORED_RECORD` names). Its trials keep the record's sessions, harness and judge's answers, with
each validity, expectations and `expectations_met` anew and the measures summed again; its `tool`
and `made_at` are the record's, and a note says when, at which commit, and which trials were
graded otherwise, by code ([tools/scored-run/README.md](../tools/scored-run/README.md#re-grading-kept-results)).
The judge is not run again, so its answers were given on the record's own checker report. The
first is `authoring-regrade-1.json`: the release run graded with the three checks proven from the
game's log (decision 220).

**The agent server a record's sessions were given.** Since tool schema version 4 (decision 140) a
scored record names the agent server's tool schema version in `server.schema_version`; a record
without it, every one committed before, was made with version 3 or earlier (no `source`, `lookup`
in pages, game places that did not say how they are read). `task scored:targets` says which a
record's sessions were given and that records of different versions are not comparable without
saying so, and a run refuses to continue a record of another version. The first record of version
5 is `authoring-expert-run-2.json`, and the second the release run's, `authoring.json` (no record
was made on version 4). The first of version 9 is `authoring-gold-run-1.json` (no committed record is of
versions 6 to 8).

**The Claude Code a record's sessions ran on.** Every scored record names it
(`results.harness.version`). Every record committed
before `authoring-gold-run-1.json` ran on 2.1.330, the copy VS Code's Claude Code extension had
installed; that run ran on 2.1.341, the extension having updated itself and 2.1.330 being gone, on
the owner's word of 2026-12-10 (decision 234). The documents do not compare records of two
harness versions without saying so.

### Calibration records (`scored:calibration`)

`task scored:calibrate` (build step 9, item 9.6): one judge test session on each result a person
graded by hand ([tools/scored-run/README.md](../tools/scored-run/README.md#calibrating-the-judge-item-96)).
Its `game` is the installed game its checker read each result over, so that the judge is given
what an authoring run's judge is given (the checker's report and the game's own description of
each keyword). `results`:

| Field | What it states |
| --- | --- |
| `grades` | The grades file, by its path inside the repository or `<grades file>`, its SHA-256 and the number of `items` judged |
| `requests_file`, `judge_prompt_file`, `judge_schema_file` | Each with its SHA-256 |
| `answers` | The judge's closed set |
| `harness`, `judge_model`, `judge_session_limit`, `judge_timeout_minutes`, `judge_arguments` | As in an authoring record |
| `items` | Per graded result: `item` (from 1), `request`, the `hand` grades per dimension, the `judge` as in an authoring trial, and `agrees` per dimension (null where the judge did not answer) |
| `dimensions` | Per dimension, and `overall` over all: the `grades`, those the judge answered (`judged`), those it answered as the person did (`agree`), the `agreement` (agree over judged, to 4 places, null when none was judged), `hand_cannot_tell`, `judge_cannot_tell` and its rate over judged, and the `matrix` of hand answer against judge answer |
