/**
 * `fields/value-where-block-expected` (docs/checks.md, built on the owner's word of 2026-11-28):
 * an effect written with a value where the game takes only a block. An error on the game's own
 * output: at load the game wrote `Script system error!`, then
 * `change_fervor effect [ Expected opening bracket ]` (the detail is the catalogue's
 * `expected_opening_bracket`) and the place, for both of the planted-defect mod's
 * `change_fervor = <number>` (`fixtures/logs/captured/planted-defects/logs/error.log.gz:44` to
 * `:46`, `:65` to `:67`).
 *
 * Which effects: the evidence data (`log-evidence.json`), since the spec package documents
 * `change_fervor = script value` (its `takes`: a value), which the game's own reading
 * contradicts; an effect is listed only where a captured line proves it (`change_fervor` alone
 * in the eight captures), with the base game's own use (every one a block), so the check is
 * built in part and the rest is asked of the spec work. Where the effect is: as for
 * `fields/negative-amount`, every key the context reader reads in an effect block as that effect.
 * Any value that is not a block is reported: a number, a script value's name, a constant or a
 * parameter is a value all the same, and the game asks for an opening bracket.
 */

import type { FileReading } from './context.js';
import { effectKeys } from './fields-negative-amount.js';
import type { CheckFinding } from './finding.js';
import { LOG_EVIDENCE } from './log-evidence.js';
import { finding, type CheckContext } from './report.js';

export const CODE = 'fields/value-where-block-expected';

export function valuesWhereBlockExpected(
    reading: FileReading,
    context: CheckContext,
): CheckFinding[] {
    const out: CheckFinding[] = [];
    for (const { judged, effect } of effectKeys(reading, LOG_EVIDENCE.blockOnly)) {
        const value = judged.pair.value;
        if (value?.kind !== 'scalar') {
            continue;
        }
        const only = LOG_EVIDENCE.blockOnly.get(effect);
        out.push(
            finding(
                CODE,
                judged.pair.key,
                [effect, value.text],
                {
                    effect,
                    value: value.text,
                    ...(only === undefined ? {} : { value_key: only.valueKey }),
                    ...(only?.descKey === undefined ? {} : { desc_key: only.descKey }),
                },
                context,
            ),
        );
    }
    return out;
}
