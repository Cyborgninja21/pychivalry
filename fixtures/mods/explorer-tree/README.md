# explorer-tree

A mod for the CK3 Explorer tree of docs/PLAN.md item 12.1. Read on its own, with no base game.
It holds a definition in every category the tree lists, and the cases that decide its shape:

| Case | Where |
| --- | --- |
| Events grouped by their namespace, the spec package's id prefix, in natural order (`.1`, `.2`, `.10`) although the file writes them `.10`, `.2`, `.1` | `events/fixture_tree_events.txt` |
| A second namespace, and an event whose name has no namespace prefix, listed under `(no namespace)` after the namespaces | `events/fixture_other_events.txt` |
| One decision defined in two files: both definitions are listed, in file order | `common/decisions/` |
| A flat category listed by name, not in file order | `common/script_values/fixture_tree_values.txt` |
| Localization by language, then file, then key in file order | `localization/english/`, `localization/french/` |
| What the tree leaves out: a constant (`@fixture_tree_cost`), an inline scripted trigger declared in an event file (`fixture_tree_inline_trigger`), and a trait, whose folder is not one of the tree's categories | `common/scripted_effects/`, `events/fixture_tree_events.txt`, `common/traits/` |

`expected.json` holds the whole tree a correct language server answers: each category, group and
file node with its label and count, and each definition with its label, its file and the line and
column it starts at (counted from 1). The test, `packages/lsp/src/explorer.test.ts`, also holds
the tree's definitions to the mod-layer definitions the index holds of the same databases.
