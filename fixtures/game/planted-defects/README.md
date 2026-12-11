# planted-defects

The base game of the planted-defect mod, [fixtures/defects](../../defects/README.md), written by
hand for build step 6 (items 6.7 to 6.9). The graders check the mod over it, and the scored run
starts the agent server over it, so both see the same base game and neither needs the game
installed. The extension's editor tests (build step 7) name it in `pychivalry.gamePath`.

It holds only what the mod uses and does not define itself, each a look-alike of the mod:

- `game/common/culture/traditions/00_traditions.txt` defines the tradition `tradition_agrarian`,
  which the mod's scripted trigger tests for;
- `game/common/scripted_effects/00_feast_effects.txt` defines the scripted effect
  `disburse_activity_stress_loss`, which one of the mod's events calls, as the real game does in
  `common/scripted_effects/00_activity_effects.txt` (until decision 228 it defined
  `ruler_feast_gift_effect`, which the real game does not have).
- `game/gfx/interface/illustrations/decisions/decision_misc.dds`, a placeholder of the texture both of the mod's decisions show (the festival decision's misspelled folder is a planted defect).

`launcher/launcher-settings.json` states the build, `1.21.0.3`.
