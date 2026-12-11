# selection-ranges

A mod for the selection ranges of docs/PLAN.md item 12.3: what Expand Selection grows through in
a script file, a localization file and a GUI file. Read on its own, with no base game.

| File | What it holds |
| --- | --- |
| `events/fixture_selection_events.txt` | An event with a scope chain as a key (`root.liege`), a comparison (`age >= 16`), a `random_list` with a weight whose block is empty (`50 = {}`), and a comment over two lines |
| `localization/english/fixture_selection_l_english.yml` | A key whose text holds `$NAME$`, and a key whose line ends in a comment |
| `gui/fixture_selection.gui` | A window with quoted text and a list of numbers (`size = { 100 200 }`) |

`expected.json` names each place asked about by its file, its line and column (counted from 1)
and what is there (`on`), and writes the whole chain a correct language server answers,
innermost first. A range on one line is written `line:start-end` followed by the text it
selects; a range over several lines is written `line:column-line:column`. The test is
`packages/lsp/src/selection-ranges.test.ts`.

The chains follow these rules:

- In a script or GUI file: a segment of a scope chain, then the word, then its statement, then
  the inside of the braces around it, the block with its braces and the statement the block is
  the value of, and so on out to the whole file.
- A comment grows to the run of comments on the lines next to it.
- In a localization file: a `$name$` grows to the text inside the quotes, then the quoted text;
  a key and the text grow to the entry, then to its line with its comment, then to its
  language's section, then to the whole file.
- Each range strictly holds the one before it: a range the same as the one before is left out,
  and so is the empty inside of `{}`.
