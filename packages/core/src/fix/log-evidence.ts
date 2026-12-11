/**
 * The fixes of the checks proven from the game's own log, from their evidence data
 * (`check/log-evidence.json`, basis `log-evidence`). Both are suggestions: the data shows what
 * the base game writes in their place, not that the two do the same.
 *
 * - `fields/negative-amount`: the effect the base game takes the amount away with, written with
 *   the amount made positive (`add_gold = -50` gives `remove_short_term_gold = 50`), where the
 *   data names one. The spec package documents that effect as taking from a budget first, which
 *   the refused one does not say, so the change is the author's to accept.
 * - `fields/value-where-block-expected`: the value written as the block the base game writes,
 *   the amount as the key the data names, and beside it the description the game also asks for
 *   where the data names its key (`change_fervor effect [ No desc field ]`, the ninth capture):
 *   `change_fervor = 5` in the event `x.0001` gives
 *   `change_fervor = { value = 5 desc = x.0001_change_fervor }`, on the owner's word
 *   (docs/decisions.md, decision 229). The description is a localization key; the one written
 *   is named after the definition it is in and the effect, for the author to localize or change.
 */

import { dataText, type FixableFinding, type FixFile } from './file.js';
import { suggestion, type FindingFix } from './fix.js';

export function negativeAmountFix(finding: FixableFinding, file: FixFile): FindingFix | null {
    const effect = dataText(finding.data, 'effect');
    const instead = dataText(finding.data, 'base_game_writes');
    const pair = file.pairAt(finding.start);
    const value = pair?.value;
    if (
        effect === null ||
        instead === null ||
        pair === undefined ||
        value?.kind !== 'scalar' ||
        !value.text.startsWith('-')
    ) {
        return null;
    }
    const amount = value.text.slice(1);
    return suggestion('log-evidence', [
        {
            title: `Write ${instead} = ${amount}, as the base game takes it away`,
            edits: [
                file.replace(pair.key.start, pair.key.end, instead),
                file.replace(value.start, value.end, amount),
            ],
        },
    ]);
}

/** The name of the top-level definition the offset is in, or null when it is in none. */
function definitionAt(file: FixFile, offset: number): string | null {
    for (const item of file.tree?.items ?? []) {
        if (item.kind === 'pair' && item.start <= offset && offset < item.end) {
            return item.key.text;
        }
    }
    return null;
}

export function valueWhereBlockFix(finding: FixableFinding, file: FixFile): FindingFix | null {
    const effect = dataText(finding.data, 'effect');
    const key = dataText(finding.data, 'value_key');
    const descKey = dataText(finding.data, 'desc_key');
    const pair = file.pairAt(finding.start);
    const value = pair?.value;
    if (effect === null || key === null || pair === undefined || value?.kind !== 'scalar') {
        return null;
    }
    // The description the game asks for beside the amount: a localization key, named after the
    // definition the effect is written in and the effect, for the author to localize.
    const definition = definitionAt(file, pair.start);
    const desc =
        descKey === null
            ? ''
            : ` ${descKey} = ${definition === null ? effect : `${definition}_${effect}`}`;
    return suggestion('log-evidence', [
        {
            title: `Write ${effect} = { ${key} = ${value.text}${desc} }, the block the base game writes${desc === '' ? '' : `, and localize its ${descKey ?? ''}`}`,
            edits: [file.replace(value.start, value.end, `{ ${key} = ${value.text}${desc} }`)],
        },
    ]);
}
