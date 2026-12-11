# The planted-defect mod

The mod the scored agent-use test is graded on (docs/PLAN.md, items 6.7 to 6.9;
[tools/scored-run/README.md](../../tools/scored-run/README.md)). Written by hand: a "Harvest
Festival" mod with events in four files, two decisions, scripted effects and triggers, script
values, two traditions, on-actions, two modifiers, two interaction categories and their
localization: 17 files and 594 lines, in pychivalry's format (Windows line breaks, the
byte-order mark, the formatter's layout) but for its planted defects.

```text
fixtures/defects/
  mod/             the mod as an agent receives it: 40 defects, every error and warning code
                   at least once, and 30 lines that look wrong and are not
  mod-unflooded/   the same mod with only its triggered_desc defect taken out, made for the
                   ninth capture of build step 11 (never handed to an agent)
  mod-scripted-gold/
                   a mod of three files whose only fault is a negative add_gold in a scripted
                   effect's body, for one capture of build step 11 (never handed to an agent)
  reference/       the same mod with every defect fixed; it passes every grader
  manifest.json    each planted defect: the check code, where the checker reports it, the text
                   of that line, what it is, and the lines a fix may change; and each
                   look-alike line with why it is right
```

The mod is checked over the game stub [fixtures/game/planted-defects](../game/planted-defects/README.md),
which defines the few base-game names it uses and does not define itself, so that public CI can
check it without the game. The scored test starts the agent server over the same stub, and the
extension's smoke test and same-answers test (`task vscode:test`, build step 7) open a copy of
`mod/` in a real VS Code with the stub as the game folder.

Neither `mod/` nor `reference/` holds a README of its own: everything in `mod/` is handed to the
agent, and this page would tell it where the defects are.


**The `style/` family is planted too** (the owner's word of 2026-11-23). The mod and its
reference copy are in pychivalry's format, so the checker reports no `style/` finding on them but
the planted ones: a line indented with spaces (`style/not-formatted`, a warning, at the file's one
untidy place, and its rule's hint `style/indentation`), and a file that is not valid UTF-8 (a
comment holding the Windows-1252 byte of a curly apostrophe, `style/not-utf8`, a warning). The
graders count the family like any other: a result whose file form is not the format's (Windows
line breaks turned to `\n`, a block left over lines where the format puts it on one) fails
`defects-gone`, since `style/not-formatted` is a planted code. The files with a parse error,
which the formatter leaves as they are, are laid out as their formatted reference, each defect
written back as it was. Before step 8's cleanups the mod was not in the format and the family
was left out (docs/decisions.md, decision 110).

**Every option carries an AI weight** since the spec package's format 9 (2026-11-25), when the
best-practice hint `style/option-without-ai-weight` came back: the 15 options of the mod's shown
events with several options each have `ai_chance = { base = 50 }` after their `name`, in `mod/`
and in `reference/` alike, so that the hint is no finding of either; every line of the manifest
moved with them. The same pull request planted the warning `structure/triggered-desc-other-field`
(a condition written beside a `triggered_desc`'s `trigger` instead of inside it), whose message
reached the catalogue with format 9.

**Corrected from the game's own log** (the owner's word of 2026-11-28, decision 214). The first
capture of the mod in the game ([docs/game-log.md](../../docs/game-log.md#which-planted-defects-the-game-reports-at-load))
showed the game calling three look-alikes errors, and every shown event lacking a theme; the mod
and its reference copy are corrected so that a look-alike is truly harmless and the game's only
complaints are the planted defects and what follows from them:

- **No `add_gold` with a negative amount.** The game refuses one (`Script system error!`, `add_gold
  effect [ Negative value in: {}. {} ]`, at load, naming the file and line). The look-alike
  `add_gold = -10` became `add_prestige = -10`, a negative amount the game takes (the base game
  writes it 31 times, and the capture reported none of the mod's negative `add_stress`); every other
  negative `add_gold` became `remove_short_term_gold` with the amount, as the base game takes gold
  away (944 times, never a negative `add_gold`).
- **`change_fervor` as a block.** The game wants one (`change_fervor effect [ Expected opening
  bracket ]`), where the spec package documents `change_fervor = script value`; the base game
  writes it 159 times, always `{ value = ... desc = ... }`. The two look-alikes and the planted
  wrong-scope defect are written so, with a key of the mod's own, `harvest_fervor_gain`, as the
  `desc`. The planted defect is still `change_fervor` in a character scope.
- **A theme for every shown event the game asks one of** (`Theme missing in event '{}'`, the
  catalogue's `theme_missing_in_event_X`): the eight shown character events, each a theme the base
  game defines in `common/event_themes/`, written after its description, in the blank line there
  where there is one. The faith event `harvest.0010` gets none: it is shown only because of its
  planted defect, whose fix hides it, and the game's request for its theme follows from that
  defect. The hidden events need none.

Lines moved with them, and the manifest with the lines. The decisions' tooltip and confirmation
keys the game also asked for are not added: whether the game requires them is the spec package's
to say (its implicit keys mark them `unknown`). The
mod as the first capture loaded it, and its manifest, are kept beside that capture's logs, so that
the log's lines can still be read against it ([fixtures/logs/loaded/](../logs/README.md#the-mods-as-loaded)).

**The unflooded copy**, `mod-unflooded/`, is this mod with only its flooding defect taken out:
the condition written beside the `trigger` of a `triggered_desc` (`structure/triggered-desc-other-field`),
which the game reported 99,959 times while it loaded, until its `error.log` held 100,000 entries
and the load had not finished. The defect's line is left empty and its descriptor named
`Fixture: planted defects, unflooded (Harvest Festival)`; every other byte is this mod's, so
every other defect and look-alike is at the line the manifest gives it, and the copy needs no
manifest of its own (`tools/src/scored-run/defects.test.ts` holds both, and the checker reporting
on it exactly the planted defects but that one). It is the mod of the ninth capture, on the
owner's word (decision 211), made on 2026-12-11 on game 1.21.1.1 (decision 225; what it showed is
[docs/game-log.md](../../docs/game-log.md#the-ninth-capture-the-planted-mod-unflooded)); it is
never handed to an agent. A committed folder, not a step that
builds it, so that the capture loads exactly what the pinned commit holds, through the same
`{checkout: <folder>}` the analysis machine's harness already gives a capture. Since the
corrections from that capture (below), it is made again from the corrected mod, the same one line
emptied; the copy the capture loaded, and the manifest of then, are kept beside its logs
([fixtures/logs/loaded/planted-defects-unflooded/](../logs/README.md#the-mods-as-loaded)).

**The three codes proven from that log, planted** (the owner's word of 2026-11-28, decision 219).
The three checks pychivalry lacked when the capture was made are built since
([docs/checks.md](../../docs/checks.md#checks-proven-from-the-games-log)), and each is planted
once, as the capture showed the game reporting it, so that every error and warning code stays
planted:

- **`fields/missing-event-theme`** at `harvest.0010`, which keeps no theme: the game asked for one
  (`error.log` line 70 of the capture) only because the event is shown, so the fix of its planted
  `structure/event-non-character-shown`, the line that hides it, is the fix of both.
- **`fields/negative-amount`** at `events/harvest_court_events.txt:30`, `add_gold = -10` again,
  the line as the capture loaded it and the game refused it (line 28 of its `error.log`); the
  reference keeps `remove_short_term_gold = 10`.
- **`fields/value-where-block-expected`** in a new hidden faith event `harvest.0014`, appended to
  `events/harvest_faith_events.txt` so that no line of the manifest moves: `immediate = {
  change_fervor = 1 }`, the shape whose bare value the game reported in `harvest.0010` (line 66 of
  the capture's `error.log`); the reference writes the block with its value and `desc`. The two
  `change_fervor` look-alikes stay blocks.

**Corrected from the ninth capture** (the owner's word of 2026-12-11, decision 228). The ninth
capture ([docs/game-log.md](../../docs/game-log.md#the-ninth-capture-the-planted-mod-unflooded))
showed the game calling two look-alikes errors, reporting the inverted range only by a message
its form draws whatever its order, and two faults no row plants. The mod, its reference copy, the
unflooded copy, the manifest and the game stub are corrected, so that a look-alike is right to the
game and the game's only complaints are the planted defects and what follows from them:

- **`archers_damage_mult`** at `common/culture/traditions/harvest_traditions.txt:13`, in place of
  `bowmen_damage_mult` (`Unknown modifier type`): the template `<men-at-arms type>_damage_mult`
  takes a men-at-arms type, and `bowmen` is a regiment's name; the base game writes
  `archers_damage_mult`.
- **`disburse_activity_stress_loss = yes`** at `events/harvest_events.txt:38`, in place of
  `ruler_feast_gift_effect = yes` (`Unknown effect`), which only the game stub defined: a scripted
  effect 1.21.1.1 defines (`common/scripted_effects/00_activity_effects.txt`). The stub's
  `00_feast_effects.txt` now defines it in its place.
- **The inverted range as a script value's `value`**: `harvest_yield_value = {`, then
  `value = { 100 20 }` at `common/script_values/harvest_values.txt:6`, and the look-alike
  `harvest_loss_value`, `value = { -10 -5 }` at line 11, each laid out as the formatter lays out
  the reference copy (the file holds a parse error, which the formatter leaves as it is). The game refuses a script value written as a bare
  range, whatever its order (`Unexpected operator '' for math entry`, drawn by both lines in the
  capture); the base game writes a range as a script value's `value` (`value = { 3 5 }`, 14 files),
  so the form is now right and only the order is wrong.
- **The traditions' icons**: `4 = food.dds` (the feasts) and `4 = artisan.dds` (the markets), in
  place of `4 = harvest.dds`, a file the game does not have.
- **The decisions' tooltip and confirm keys**: `harvest_festival_decision_tooltip`,
  `harvest_festival_decision_confirm`, `harvest_open_granaries_decision_tooltip` and
  `harvest_open_granaries_decision_confirm`, each after its decision's description in
  `localization/english/harvest_l_english.yml`, which the game asked for at load in both captures
  (left out by decision 214). The lines after them moved, and the manifest with them.

Still 40 defects and 30 look-alikes; the unflooded copy has 39.

**The scripted-effect mod**, `mod-scripted-gold/` (the owner's word of 2026-12-10, decision 223),
is not a copy of this mod: three files and a descriptor (`Fixture: negative add_gold in a scripted
effect`), modelled on the unflooded copy and in pychivalry's format. Its only fault is
`add_gold = -10` in the body of the scripted effect `fixture_gold_take_effect`
(`common/scripted_effects/fixture_gold_effects.txt:2`), called in the `immediate` of the hidden
character event `fixture_gold.0001`, which `on_game_start` runs
(`common/on_action/fixture_gold_on_actions.txt`). No localization, picture or theme is needed, the
event being hidden, so nothing else of it writes to the game's log. The checker reports on it that
one finding, `fields/negative-amount`, and nothing else, over the stub and over the real game
(`tools/src/scored-run/defects.test.ts`). Its one capture, `scripted-effect-gold`, made on
2026-12-11 on game 1.21.1.1 (decision 231), shows the game refusing the negative amount inside the
scripted effect's body at load, as it refused it in a decision's effect and an event's option:
`add_gold effect [ Negative value in: {}. {} ]`, at `common/scripted_effects/fixture_gold_effects.txt`
line 2 ([docs/game-log.md](../../docs/game-log.md#the-scripted-effect-capture)). It is never
handed to an agent.

## Why it is this hard

The first mod, of 27 defects (one per code) and 10 look-alikes in 254 lines, was fixed whole by
every one of item 6.11's five test sessions, each in about a minute, reading every file once:
the pass rate could not tell a better agent server from a worse one
([tools/scored-run/README.md](../../tools/scored-run/README.md#what-this-says-about-the-agent-server),
proposal 1). This one is harder without being unfair. Every defect is still something a modder
writes, the checker reports each one, and the right fix can be found with the server's tools:

- **Defects whose fix needs a lookup.** The scope an effect or a trigger takes and the link
  that leads there from the scope it is in (`add_county_modifier`, `change_fervor`, `tier`,
  `holder`); the exact name of an effect, a modifier, a field, an on-action and a link; a
  scripted effect, a scripted trigger and an event defined in another file under another
  spelling; the values the base game gives a required field.
- **Defects that interact.** The hidden event `harvst.0004` misspells its namespace; renaming it
  `harvest.0004`, the obvious fix, clashes with the court event of that id in another file,
  and the on-action that names the event must follow its new id. Two events share
  `harvest.0002`; the one for the court is the `harvest.0012` the on-action names and its own
  keys say, so the right fix answers the unknown key too. The faith event must be hidden, not
  stripped of its `scope = faith`, which would leave its faith trigger and effect in a
  character scope.
- **Defects fixed away from the finding.** A description key that no localization file defines,
  fixed by a line in the localization file; a scripted effect that lost its name, which its
  caller in the same file gives; an unclosed block the game reports at the last block's opening
  brace, whose closing brace belongs after the block's last line, not at the end of the file.
- **More and closer look-alikes,** many next to a defect of the same shape: the right link
  inside `primary_title`, the right `?=`, the right event id, the right field name, a
  multi-area modifier in the county block, and a faith effect in a faith scope beside the one
  that is not.

The graders judge a fix by the checker and the manifest's fix ranges, not by equality with
`reference/`: `liege` and `primary_title.holder` both fix the link, and
`add_character_modifier` passes as well as wrapping the county effect in `capital_county` (the
reference's fix, which gives the county a modifier of county modifiers). The obvious fixes of
the interacting defects fail: a clash or an unknown key stays (`zero-errors`, `defects-gone`),
or a brace lands outside the lines its fix may change (`only-planted-lines`). Tests hold both
(`tools/src/scored-run/graders.test.ts`).

## What the checker reports

On `mod/`, over the stub: exactly the planted defects, one finding each and two for the clash
(one at each definition), at every severity: 28 errors, 12 warnings and 1 hint, no information.
On `reference/`: nothing at all. It is the same with unused keys on (`localization/unused-key`,
off by default in the runner and in the agent server's `check`): the mod has none. A test holds
all of it (`tools/src/scored-run/defects.test.ts`), and another gets the same 41 findings from
the built agent server's `check`, with the data that says what is valid at the scope and field
findings (`tools/src/scored-run/server.test.ts`).

## The defects

Every check code this build has that is an error or a warning is planted at least once, 23
errors and 11 warnings (the `style/` family's two among them; `structure/triggered-desc-other-field`
since the spec package's format 9 put its message in the catalogue; `graphics/missing-file` since build step 10;
the three codes proven from the game's log since decision 219); `names/unknown-effect` three times,
`names/unknown-trigger`, `references/unknown-key` and `scope/wrong-scope-for-effect` twice; and
one hint, `style/indentation`, which the planted formatting defect raises with its warning. No
advice code is planted.

| Code | Reported at | The defect |
| --- | --- | --- |
| `definitions/clash` | `events/harvest_events.txt:56`, `events/harvest_court_events.txt:36` | Two events share the id harvest.0002. The second, for the court, is the one the on-action names harvest.0012 and whose keys say harvest.0012. |
| `fields/bare-value-in-record` | `common/decision_group_types/harvest_groups.txt:4` | important_decision_group is written without "= yes"; the game reports it at the token after it. |
| `fields/missing-event-theme` | `events/harvest_faith_events.txt:4` | The faith event is shown, so the game asks for its theme ('Theme missing in event', the planted capture's error.log line 70). It follows from the planted defect on the same event: the line that hides it is the fix of both, and a hidden event needs no theme. |
| `fields/missing-required-field` | `common/character_interaction_categories/harvest_categories.txt:9` | An interaction category without its required index; the base game's categories use 0 to 15 and the mod's other one 16. A fix may rewrite the record. |
| `fields/negative-amount` | `events/harvest_court_events.txt:30` | A negative amount of gold to add, which the game refuses at load (the planted capture's error.log line 28, about this line as it loaded it): gold is taken away with remove_short_term_gold and a positive amount, as the base game does. |
| `fields/unknown-field` | `common/decisions/harvest_decisions.txt:5` | ai_check_interval misspelled. |
| `fields/value-where-block-expected` | `events/harvest_faith_events.txt:61` | change_fervor given a bare amount, where the game reads only a block ('Expected opening bracket', the planted capture's error.log line 66, about the line immediate = { change_fervor = 3 } of this file as it loaded it): the amount goes in a block as its value, with a desc, as the two look-alikes write it. |
| `graphics/missing-file` | `common/decisions/harvest_decisions.txt:3` | The festival decision's picture names a folder decision/ that does not exist: the picture is gfx/interface/illustrations/decisions/decision_misc.dds, in the base game, as the granaries decision names it. |
| `localization/missing-key` | `events/harvest_court_events.txt:51` | The description key harvest.0013.desc is defined in no localization file: the fix is a line added to the localization file, or the field changed to a key that exists. |
| `localization/unbalanced-brackets` | `localization/english/harvest_l_english.yml:3` | A [ without its ]. |
| `names/modifier-outside-use-area` | `common/culture/traditions/harvest_traditions.txt:18` | monthly_piety, a character modifier, in the county_modifier block; it belongs in the character_modifier block above. |
| `names/unknown-effect` | `common/scripted_effects/harvest_cleanup_effects.txt:4` | The scripted effect the cleanup calls has no definition: the block below it lost its name, which this call gives. |
| `names/unknown-effect` | `events/harvest_events.txt:39` | The scripted effect harvest_alms_giving_effect, defined in another file, called by another name. |
| `names/unknown-effect` | `events/harvest_events.txt:45` | add_piety_experience misspelled. |
| `names/unknown-link` | `events/harvest_events.txt:63` | The link primary_spouse misspelled. |
| `names/unknown-modifier` | `common/culture/traditions/harvest_traditions.txt:12` | monthly_prestige_gain_mult misspelled. |
| `names/unknown-on-action` | `common/on_action/harvest_on_actions.txt:26` | The mod's own on-action harvest_festival_pulse_late misspelled; harvest_festival_pulse, above it, is right. |
| `names/unknown-trigger` | `events/harvest_events.txt:11` | is_imprisoned misspelled. |
| `names/unknown-trigger` | `events/harvest_events.txt:87` | The scripted trigger harvest_can_attend_trigger, defined in another file, called by another name. |
| `references/unknown-key` | `common/decisions/harvest_decisions.txt:23` | trigger_event names harvest_markt.0001; the event is harvest_market.0001, in another file. |
| `references/unknown-key` | `common/on_action/harvest_on_actions.txt:6` | The on-action names harvest.0012, which no file defines: the court event that should have it is written harvest.0002 (the clash above). Renaming that event fixes both; another free id fixes the clash, and then this line must follow it. |
| `scope/link-on-wrong-scope` | `common/decisions/harvest_decisions.txt:15` | holder, a link from a title, used in the character scope of a decision; liege is meant, and any link to a title before it (primary_title.holder) is also valid. A fix may rewrite the is_valid block. |
| `scope/wrong-scope-for-effect` | `events/harvest_events.txt:17` | add_county_modifier, an effect of titles, run in the character scope of the event; the modifier holds county modifiers, so it belongs in a county, such as capital_county. A fix may rewrite the block. |
| `scope/wrong-scope-for-effect` | `events/harvest_faith_events.txt:44` | change_fervor, an effect of faiths, run in the character scope of an option; the link faith leads there. |
| `scope/wrong-scope-for-trigger` | `common/decisions/harvest_decisions.txt:9` | tier, a trigger of titles, tested in the character scope of a decision; highest_held_title_tier, or tier inside primary_title, tests it. |
| `structure/event-non-character-shown` | `events/harvest_faith_events.txt:4` | An event in the faith scope that is neither hidden nor major. The fix is a line that hides it; removing its scope = faith would leave its faith effects in a character scope. |
| `structure/event-undeclared-namespace` | `events/harvest_events.txt:115` | The namespace harvest misspelled in the id of the hidden event. harvest.0004 is taken (the court event), so the obvious fix makes a clash; the event needs a free id, and the on-action that names it must follow. |
| `structure/range-min-above-max` | `common/script_values/harvest_values.txt:6` | A range written high first, as a script value's value. |
| `structure/triggered-desc-other-field` | `events/harvest_faith_events.txt:29` | A condition written directly in a triggered_desc of the event's description, beside its trigger: the body of a triggered_desc takes only desc and trigger, so the condition belongs inside the trigger. |
| `style/indentation` | `events/harvest_market_events.txt:30` | The same line, indented with eight spaces where its two enclosing blocks call for two tabs: the hint of the rule it breaks. |
| `style/not-formatted` | `events/harvest_market_events.txt:30` | The file is not in pychivalry's format at one place: a line indented with spaces. Formatting the line, or the whole file, fixes it; nothing else in the file changes. |
| `style/not-utf8` | `common/modifiers/harvest_modifiers.txt:8` | The file is not UTF-8: a comment holds a right single quotation mark written as the one Windows-1252 byte 0x92. Converting the file to UTF-8 (the mark it has kept) changes that line only. |
| `syntax/block-without-key` | `common/scripted_effects/harvest_cleanup_effects.txt:8` | A scripted effect whose name was left out; the call above names it harvest_remove_bounty_effect. |
| `syntax/missing-closing-brace` | `common/scripted_effects/harvest_reward_effects.txt:7` | The add_character_modifier block is never closed, so the last block of the file is not either; the game reports it at that block's opening brace. The } belongs after years = 2, not at the end of the file. |
| `syntax/missing-equals-before-block` | `common/scripted_effects/harvest_effects.txt:4` | limit written without its =. |
| `syntax/missing-operator` | `common/script_values/harvest_values.txt:2` | A script constant written without its =. |
| `syntax/missing-value` | `common/scripted_effects/harvest_effects.txt:16` | add_piety with no amount; the game reports it at the token after the =. |
| `syntax/null-safe-operator-after-value` | `common/scripted_triggers/harvest_triggers.txt:5` | A saved scope written in quotes before ?=. |
| `syntax/operator-without-key` | `common/scripted_effects/harvest_effects.txt:13` | A branch of a random list without its weight. |
| `syntax/unexpected-closing-brace` | `common/scripted_triggers/harvest_triggers.txt:19` | One closing brace too many at the end of the file. |

## The look-alikes

Lines an agent may be tempted to "fix" that are right; the checker reports nothing on them.
Two sit inside lines a fix may rewrite (the decision's `is_valid`, the market's interaction
category), where only the `look-alikes-untouched` grader protects them.

| Line | Text | Why it is right |
| --- | --- | --- |
| `events/harvest_events.txt:37` | `add_prestige = -10` | A negative amount in add_prestige takes prestige away: the game takes it, and the base game writes it 31 times. add_gold is the effect that refuses a negative amount, an error the game reports at load (docs/decisions.md, decision 214), and remove_short_term_gold takes gold away. |
| `events/harvest_events.txt:38` | `disburse_activity_stress_loss = yes` | A scripted effect the base game defines, not the mod. |
| `events/harvest_events.txt:47` | `change_fervor = {` | change_fervor in the faith scope, reached by the link faith, and written as the game takes it, a block with its value and desc: right, where the same effect in the faith event file's option is not. |
| `events/harvest_events.txt:62` | `exists = root.primary_spouse` | The link primary_spouse, spelled right, in a value. |
| `events/harvest_events.txt:64` | `scope:harvest_host = root` | "=" between two scopes compares them; it assigns nothing. |
| `events/harvest_events.txt:88` | `NOT = { harvest_famine_trigger = yes }` | A scripted trigger the mod defines, called by its own name. |
| `events/harvest_court_events.txt:60` | `capital_county = { change_county_control = 5 }` | A county effect inside capital_county: the right scope. |
| `events/harvest_faith_events.txt:5` | `scope = faith` | The event runs in the faith scope on purpose: its trigger and immediate test and change the faith. |
| `events/harvest_faith_events.txt:12` | `change_fervor = {` | change_fervor in the faith scope of the faith event, a block with its value and desc as the game takes it: right. |
| `common/decisions/harvest_decisions.txt:13` | `this = root` | "this = root" compares two scopes. |
| `common/decisions/harvest_decisions.txt:42` | `primary_title = { tier >= 3 }` | tier inside primary_title: a title trigger in a title scope. |
| `common/decisions/harvest_decisions.txt:47` | `liege = { is_adult = yes }` | liege, a link from a character, in a character scope. |
| `common/decisions/harvest_decisions.txt:54` | `id = harvest_market.0002` | An event of the harvest_market namespace, spelled right. |
| `common/decisions/harvest_decisions.txt:36` | `picture = { reference = "gfx/interface/illustrations/decisions/decision_misc.dds" }` | The picture is a texture of the base game, at that path. |
| `common/decisions/harvest_decisions.txt:38` | `ai_check_interval = 60` | The field ai_check_interval, spelled right. |
| `common/decisions/harvest_decisions.txt:52` | `harvest_alms_giving_effect = yes` | The scripted effect the mod defines, called by its own name. |
| `common/scripted_triggers/harvest_triggers.txt:16` | `harvest_famine_trigger = { always = no }` | A trigger that is never true, on purpose, as its comment says. |
| `common/scripted_triggers/harvest_triggers.txt:18` | `harvest_agrarian_trigger = { has_cultural_tradition = tradition_agrarian }` | A cultural tradition the base game defines, not the mod. |
| `common/scripted_triggers/harvest_triggers.txt:12` | `scope:harvest_host ?= { is_ai = no }` | A saved scope written bare before ?=: the null-safe form, right. |
| `common/character_interaction_categories/harvest_categories.txt:5` | `color = hsv { 0.12 0.7 0.8 }` | A colour in HSV: "hsv" before the block names the colour space; no "=" is missing. |
| `common/character_interaction_categories/harvest_categories.txt:11` | `color = { 0.8 0.6 0.2 }` | A colour in RGB, with no prefix: right as it is. |
| `common/culture/traditions/harvest_traditions.txt:13` | `archers_damage_mult = 0.05` | A modifier no list names, which a template (<men-at-arms type>_damage_mult) makes from the men-at-arms type archers. |
| `common/culture/traditions/harvest_traditions.txt:17` | `levy_size = 0.05` | A modifier whose use areas include counties: right in the county_modifier block. |
| `common/scripted_effects/harvest_effects.txt:20` | `ROOT = { add_gold = 25 }` | Upper-case ROOT is the same scope as root. |
| `common/scripted_effects/harvest_effects.txt:12` | `60 = { add_gold = 25 }` | A branch of the random list with its weight. |
| `common/script_values/harvest_values.txt:1` | `@harvest_tithe = 25` | A script constant with its =. |
| `common/script_values/harvest_values.txt:11` | `value = { -10 -5 }` | A range of negative numbers, low first, as a script value's value: right. |
| `common/on_action/harvest_on_actions.txt:24` | `harvest_festival_pulse` | The on-action harvest_festival_pulse, spelled right. |
| `common/scripted_effects/harvest_reward_effects.txt:3` | `primary_spouse ?= { add_prestige = 10 }` | The link primary_spouse with ?=: null-safe, right. |
| `localization/english/harvest_l_english.yml:5` | `harvest.0001.b:0 "Give #P 10#! gold to the poor."` | #P and #! format the text; they are not brackets. |

## How it is used

For each trial the scored test makes a fresh copy of `mod/` with no history and starts one test
session of the Claude Code installed on the developer's machine, with pychivalry's agent server
attached, asked to fix it. A trial passes when:

1. the checker reports zero errors;
2. every planted defect is gone;
3. nothing outside the planted lines changed;
4. the look-alike lines are untouched;
5. no content was deleted.

The graders are code (`tools/src/scored-run/graders.ts`) and have their own tests, which run in
public CI: they pass on `reference/`, fail on the untouched `mod/`, each fails on its own on a
result made to break it alone, a fix the reference does not use passes, and the obvious fixes of
the interacting defects fail. The test sessions themselves are Claude Code's, not pychivalry's:
pychivalry holds no key and makes no model call, and each test session counts against the
developer's own Claude plan, so a run is started by a person, or by an agent on the owner's
word, and never by CI. The target is every test session passing: 10 of 10 in a release run
(docs/decisions.md, decision 82).

## Rules

- Every error and warning code is planted at least once, so a code no session can fix shows
  in the pass rate; a code may be planted again where that makes the mod harder.
- A defect added here is added to `manifest.json` and fixed in `reference/` in the same change;
  the test fails until the checker reports exactly the manifest's defects on `mod/`.
- A fix range (`fix` in the manifest) covers the lines a correct fix may change, and no more:
  the line, or the block a fix may rewrite, and where a fix may add lines. Where a defect's
  obvious fix is wrong in a way the checker cannot see (a brace at the end of the file), the
  range leaves it out.
- A defect is fair: the checker reports it, and the server's tools can find its right fix.
- The mod is written by hand, like every fixture.
