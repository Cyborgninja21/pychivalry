# fields-missing-event-theme-bad

The fixture pair of `fields/missing-event-theme` ([docs/checks.md](../../../docs/checks.md#checks-proven-from-the-games-log)),
with `fields-missing-event-theme-good`, from which it differs only in the defect: two shown
character events with no `theme`, one written `type = character_event` and one with no type,
which is a character event too. The game reported both kinds at load
(`fixtures/logs/captured/planted-defects/logs/error.log.gz:31` and `:70`).

A correct tool reports two warnings with the game's message "Theme missing in event '{}'". A
hidden event, a letter event (the base game shows 705 without a theme, and its load reports
none) and a court event (no capture shows one without a theme: not judged) are not reported.
`expected.json` holds the findings.
