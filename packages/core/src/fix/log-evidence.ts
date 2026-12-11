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
 *   the amount as the key the data names (`change_fervor = 5` gives
 *   `change_fervor = { value = 5 }`). The base game also writes a `desc` in every one, a
 *   localization key that is the author's to choose, so it is not written.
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

export function valueWhereBlockFix(finding: FixableFinding, file: FixFile): FindingFix | null {
    const effect = dataText(finding.data, 'effect');
    const key = dataText(finding.data, 'value_key');
    const pair = file.pairAt(finding.start);
    const value = pair?.value;
    if (effect === null || key === null || pair === undefined || value?.kind !== 'scalar') {
        return null;
    }
    return suggestion('log-evidence', [
        {
            title: `Write ${effect} = { ${key} = ${value.text} }, the block the base game writes`,
            edits: [file.replace(value.start, value.end, `{ ${key} = ${value.text} }`)],
        },
    ]);
}
