# fields-negative-amount-bad

The fixture pair of `fields/negative-amount` ([docs/checks.md](../../../docs/checks.md#checks-proven-from-the-games-log)),
with `fields-negative-amount-good`, from which it differs only in the defect: `add_gold` given a
negative amount, in an event's option and in a scripted effect. The game refuses one at load
(`fixtures/logs/captured/planted-defects/logs/error.log.gz:20` to `:22`: `add_gold effect [ Negative
value in: {}. {} ]`).

A correct tool reports two errors. `add_prestige = -10` and `add_stress = -5` are not reported:
the game takes a negative amount for them (the base game writes them so). A positive `add_gold`
is not reported. `expected.json` holds the findings. The fix, a suggestion, writes
`remove_short_term_gold` with the amount made positive, as the good half does and as the base
game takes gold away.
