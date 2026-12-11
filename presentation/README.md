# Presentation data

How the editor shows each kind of record: pychivalry's own data, read by the language server
only (docs/PLAN.md, item 8.8). It shapes the outline, completion, the inline hints and, since
build step 12, the CK3 Explorer's categories. It never
raises, changes or silences a finding: the core does not read these files and no check can be
given them, which a test holds (`packages/lsp/src/presentation.test.ts`).

**The field order is no longer here.** Since 2026-11-23 a check reads it (the best-practice rule
`style/unusual-field-order`, on the owner's word), and a check may not be handed these files, so
it moved, unchanged, into data the core reads:
[`packages/core/src/check/field-order.json`](../packages/core/src/check/field-order.json). The
language server's completion reads it there, so the editor, the command line and the agent
server all use the one copy. What it says and how completion uses it is below, under
[The field order](#the-field-order).

The entries were brought back from the 32 pre-2.0 schema files
([the reference](../docs/references/wiki-era-schemas.md)), written by hand in this format and
checked one by one against the 1.21.0.3 base game and the committed spec package. Some are new.
Nothing here is copied from the game.

## The files

One file per record kind, that is per game folder, at the folder's own path: `events.json` for
`events/`, `common/decisions.json` for `common/decisions/`,
`common/activities/activity_types.json` for `common/activities/activity_types/`. A file's
`folder` is that path. One more file, `_all.json`, holds what applies to every folder.
`presentation.schema.json` is the JSON Schema of both; a test validates every file against it
(`tools/src/presentation.test.ts`).

A folder file holds, each part optional:

| Key | What it says |
| --- | --- |
| `folder` | The game folder, as the spec package writes it |
| `from` | The pre-2.0 schema files the entries came from; empty for data written new |
| `outline` | The outline rule |
| `snippets` | Snippets with tab stops |
| `hints` | Inline hints |

`_all.json` holds `folder: "*"`, `hints` that apply in every folder, `language`, the
language localized hints are read in (`l_english`), and `explorer`, the CK3 Explorer's
categories ([below](#the-ck3-explorer)).

### The outline rule

A record is a top-level key whose value is a block. In a file of a folder with an outline rule,
each record is shown with the rule's `symbol` (a symbol kind of the language-server protocol, by
its protocol name: `Event`, `Function`, `EnumMember`) and its `detail`, and under it the fields
`blocks` lists, in the order the record writes them, each with its own `symbol` and `label`.
Every other top-level entry (an events file's `namespace`, an `@constant`), and every file of a
folder with no rule, keeps the plain outline: the top-level keys with the definitions the index
reads inside them. Those definitions stay under their record, under the listed field that holds
them where one does.

```json
"outline": {
    "symbol": "Event",
    "detail": "{type}",
    "blocks": [
        { "field": "immediate", "symbol": "Function" },
        { "field": "option", "symbol": "EnumMember", "label": "{name}", "fallback": "option {n}" }
    ]
}
```

A `label`, a `fallback` and a `detail` are templates: `{key}` is the field's key as written,
`{n}` its number among the fields of that key in the record (from 1), `{value}` its value when it
is plain text, and any other `{name}` the value the field `name` of its block holds when it is
written once as plain text (the record's own block, for `detail`). A template whose placeholder
has no value gives nothing: the label falls back to `fallback`, then to the key, and the detail
to the plain outline's. `"children": "blocks"` also lists the field's own keyed blocks under it
(an activity's phases).

### The field order

In the core's data file (above), by folder:

```json
"events": [{ "block": "", "fields": ["type", "title", "desc", "theme"] }]
```

`block` is the path of keys from the record's body to the block, joined by `.`; `""` is the
record's body. In that block, completion lists the fields it offers in this order, ahead of the
other fields and of everything else, and preselects the first field of the order not yet written
after the last one written before the cursor. The formatter may later read the same order.

The rule `style/unusual-field-order` reads the order of a record's body, in the folders whose
records the game reads field by field: the spec package gives the folder a record schema whose
body is no trigger or effect block and whose records are no script value. All eight folders of
the data are such folders. The evidence for each, beyond the schema (every key a record field
with its own kind, which the game reads by name):

| Folder | Evidence the order of its record fields has no meaning to the game |
| --- | --- |
| `events` | Part D4 gives the event's fields their roles by name (`trigger` the fire condition, `immediate` runs before the options, `option` an option, `after` after the chosen option); `events/_events.info` documents each field by name; where several copies of a field count in order (`option`, `override_background`: "the first one that fits"), their order is kept |
| `common/on_action` | Part D1, `on-action-field-outcomes` (the executable, rank 1): the reader takes each field by its token and says what a second copy does |
| `common/casus_belli_types` | Part D4: `on_victory`, `on_defeat`, `on_white_peace` are outcome effects by name; `_casus_belli.info` |
| `common/story_cycles` | Part D4: `effect_group` a periodic block by name; `_story_cycles.info` |
| `common/decisions`, `common/character_interactions`, `common/court_positions/types`, `common/schemes/scheme_types` | The record schema alone, and Paradox's `.info` file of the folder, which documents each field by name |

A copy of a field written more than once keeps its place among the copies; a field the order does
not name keeps its place. The base game's own rate of records in another order, per folder, is
counted by `pychivalry-tools advice proof`. All eight folders are judged (the data file's
`judged`), on the owner's word of 2026-11-23. Each order comes from evidence: the order of its
fields in the folder's own `.info` file first, the base game's most common relative order only
where no `.info` file orders them. `common/decisions` and `common/character_interactions` take
their `.info` files' order (the data file's `from_info`; a test holds it to the spec package's
companion `info_docs`), although the 1.21.0.3 base game writes most of their records in another
order (398 of 587 decisions, 492 of 650 interactions); the six others keep the base game's
majority order, which their records follow (a `.info` order there would flag most of them: 90.93%
of the base game's events).

### Snippets

```json
{
    "label": "option",
    "description": "An option the player can choose, with its localization key",
    "at": "field",
    "field": "option",
    "body": ["option = { name = ${1:my_namespace.1.a}$0 }"]
}
```

`body` is the snippet's lines in VS Code's snippet syntax: `$1`, `${1:default}`,
`${1|one,two|}`, `$0`. `at` says where completion offers it: `file`, the head of a new file of
the folder (an events file's `namespace`), and `record`, a new record, both at the top level of
a file; `field`, the field `field` in the block `block` (the record's body when absent), offered
only where completion offers that field, that is where the spec says it may be written.
Snippets are offered to an editor that says it takes them.

Every snippet is written in pychivalry's format, so that what completion inserts is already
formatted (the owner's word of 2026-11-23): expanded as the editor inserts it (each placeholder
its text, each choice its first option, every other tab stop empty), the formatter leaves it as
it is, which a test holds (`packages/lsp/src/snippets.test.ts`). A tab stop left empty sits at
the end of the token before it: an empty block is `{$0}`.

Every snippet must produce script pychivalry's own checks accept with no error and no warning:
a test writes each as a file of its folder (a field snippet inside the folder's first record
snippet) and checks it (`packages/lsp/src/snippets.test.ts`). A choice (`${1|a,b|}`) is written
only as the value of a record's field, and each of its options is a value the spec records the
base game writing in that field.

### Inline hints

| Hint | Shows |
| --- | --- |
| `{ "kind": "text", "field": "title" }` | Beside a record's key, the localized text of the key its `title` holds; where the record writes no `title`, of the key a confirmed row of the spec's part D5 says the record has in its place (a decision's own key) |
| `{ "kind": "text" }` | Beside a record's key, the localized text of the record's own name, as a confirmed row of part D5 gives it |
| `{ "kind": "text", "block": "option", "field": "name" }` | Beside each `option` of a record, the localized text of the key its `name` holds |
| `{ "kind": "scope" }` | After the key of a link, a chain or an iterator, the scope type it switches to, as the core's scope walk reads it |

A text is the copy in force by the override rules; where no rule says which copy is in force and
the copies differ, nothing is shown. Hints are read only for the lines the editor shows, at most
1,000 at a time, each text cut to 60 characters. The setting `pychivalry.inlayHints.enabled`
turns them off.

### The CK3 Explorer

`explorer` in `_all.json` lists the CK3 Explorer's categories (docs/PLAN.md, item 12.1), in the
order the view shows them. Each names a folder, as the spec package writes it, or
`localization`; the label the view shows; and the icon, a VS Code product icon by its name
(`symbol-event`, `globe`):

```json
"explorer": [
    { "folder": "events", "label": "Events", "icon": "symbol-event" },
    { "folder": "localization", "label": "Localization", "icon": "globe" }
]
```

What a category holds is the index's: every definition the mod's own files make in that folder's
database, or, for `localization`, every key of each language. A folder whose definitions have a
prefix the spec package declares (part D2's `namespace` in `events`, by part D4's role
`id_prefix`) is grouped by that prefix; the rest are listed by name. Nothing here decides what is
a definition. A test holds each folder to the spec package's folders, and refuses a category
without its three fields or a folder listed twice (`packages/lsp/src/presentation.test.ts`).

## Rules for the data

- Every field it names (an outline rule's, a hint's, a field snippet's, and the core's field
  order) is a field of that folder's record schema in the committed spec package; a test checks
  every name.
  This is presentation data about real names, not a vocabulary.
- A folder with no record schema in the spec, or a field the 1.21 base game no longer has, is
  left out rather than kept.
- Every snippet passes the two snippet tests above: in the format, and accepted by the checks.
