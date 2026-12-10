# fields-value-where-block-expected-bad

The fixture pair of `fields/value-where-block-expected` ([docs/checks.md](../../../docs/checks.md#checks-proven-from-the-games-log)),
with `fields-value-where-block-expected-good`, from which it differs only in the defect:
`change_fervor = 5`, a value where the game takes only a block. The game reports it at load
(`fixtures/logs/captured/planted-defects/logs/error.log.gz:44` to `:46`: `change_fervor effect [
Expected opening bracket ]`).

A correct tool reports one error. The block form the base game writes, `{ value = 2 desc = ... }`,
is not reported. `expected.json` holds the finding. The fix, a suggestion, writes the value as
the block's `value`, as the good half does.
