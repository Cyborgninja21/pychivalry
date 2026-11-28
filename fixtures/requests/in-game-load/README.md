# The in-game load's result

**A real result of a test session, not hand-made**: the authored result the in-game load of build
step 11's item 11.8 is run on, on the owner's word ([docs/decisions.md](../../../docs/decisions.md),
decision 212; [docs/game-log-capture.md](../../../docs/game-log-capture.md#the-in-game-load)).

```text
fixtures/requests/in-game-load/
  provenance.json             each result: its request, trial and record, the base and its hash,
                              each file's SHA-256, and why it was chosen
  event-envoy-chain-1/
    base/                     the result's base mod, the run's `empty` (a descriptor only)
    result/                   the trial's mod as the run kept it, its skills folder taken out
```

`event-envoy-chain-1` is **trial 1 of the expert request `event-envoy-chain`** of the third
preview's release run ([records/scored/authoring.json](../../../records/scored/authoring.json),
decisions 178 and 179): a scripted trigger, a scripted effect, two events that pass a saved
courtier from one to the other, and their English localization. That trial has no finding of the
checker at any severity, is in the format, meets every expectation, and the judge answered yes to
all four of its questions.

**Why this one.** The in-game load compares the game's `error.log` with and without the content,
so the content must be what the game reads at start: events, scripted effects and triggers and
localization are read while it loads, where a decision's effect or an event's option only runs in
play. The request was chosen first, among the expert ones of that kind, from what the planted-defect
capture shows the game reports at load ([docs/game-log.md](../../../docs/game-log.md#which-planted-defects-the-game-reports-at-load)):
every result of `event-county-unrest` writes `add_gold` with a negative amount, as the request
asks, and every result of `event-granary-inspection` keeps the one its base mod writes, which the
game reports as an error naming the file; that request's events, its base's among them, also lack
the theme the game asks of every shown event. `event-envoy-chain`'s results write neither, and nine
of its ten give each event a theme. Its base is the empty mod, so the launch without the content is
the base game's own. The trial was then taken by its number, the first, as the calibration's real
results were ([calibration/run-2/](../calibration/run-2/README.md)), not by what it holds.

The files were checked before they were committed as the captured logs are
([docs/game-log-capture.md](../../../docs/game-log-capture.md#before-the-logs-are-committed)): no
path of a machine, no user or machine name, no Steam name or ID, no e-mail address. The run's
descriptor names the base mod, `Fixture: authoring request (empty mod)`, in both folders: the
grade counts the files the session added or changed, and `descriptor.mod` is not one of them.
`tools/src/game-log/in-game-load-fixture.test.ts` holds every file to `provenance.json`, the base
to the hash the record gives the run's `empty`, and the trial to its record.
