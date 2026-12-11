/**
 * `fields/negative-amount` (docs/checks.md, built on the owner's word of 2026-11-28): an effect
 * given a negative amount, written as a number, where the game refuses one. An error on the
 * game's own output: at load the game wrote `Script system error!`, then
 * `<effect> effect [ Negative value in: {}. {} ]` and the place, for every negative `add_gold`
 * of the planted-defect mod's events and decisions
 * (`fixtures/logs/captured/planted-defects/logs/error.log.gz:20` to `:22` and four more). The
 * catalogue holds the entry's first line (`script_system_error`), not its detail.
 *
 * Which effects: the evidence data (`log-evidence.json`), since the spec package documents none
 * as refusing a negative amount; an effect is listed only where a captured line proves it
 * (`add_gold` alone in the eight captures), so the check is built in part, and the rest is asked
 * of the spec work. Where the effect is: every key the context reader (`context.ts`) reads, in an
 * effect block, as that effect of the package's effects (a key in other letter case as the
 * effect it folds to), a scripted effect's body among them: the game's message is the effect's
 * own, written for it in an event's option, an event's `immediate` and a decision's `effect`
 * alike, and in a scripted effect's body too, which the capture `scripted-effect-gold` proves
 * (`fixtures/logs/captured/scripted-effect-gold/logs/error.log:267` to `:269`, decision 231). The amount: a value written as a number below zero (`-10`, `-0.5`); a script value, a
 * constant, a parameter or a block is not judged, since what it amounts to is not written.
 */

import type { FileReading, JudgedKey } from './context.js';
import type { CheckFinding } from './finding.js';
import { LOG_EVIDENCE } from './log-evidence.js';
import { finding, type CheckContext } from './report.js';

export const CODE = 'fields/negative-amount';

/** The effects of the context reader's reading that are listed in `effects`, with their name. */
export function effectKeys(
    reading: FileReading,
    effects: ReadonlyMap<string, unknown>,
): { readonly judged: JudgedKey; readonly effect: string }[] {
    const out: { judged: JudgedKey; effect: string }[] = [];
    for (const judged of reading.keys) {
        if (
            judged.context !== 'effect' ||
            judged.reading.kind !== 'keyword' ||
            judged.reading.bucket !== 'effects'
        ) {
            continue;
        }
        const effect = judged.folded ?? judged.pair.key.text;
        if (effects.has(effect)) {
            out.push({ judged, effect });
        }
    }
    return out;
}

export function negativeAmounts(reading: FileReading, context: CheckContext): CheckFinding[] {
    const out: CheckFinding[] = [];
    for (const { judged, effect } of effectKeys(reading, LOG_EVIDENCE.negativeAmount)) {
        const value = judged.pair.value;
        if (value?.kind !== 'scalar' || value.type !== 'number') {
            continue;
        }
        const amount = Number(value.text);
        if (!Number.isFinite(amount) || amount >= 0) {
            continue;
        }
        const instead = LOG_EVIDENCE.negativeAmount.get(effect)?.instead ?? null;
        out.push(
            finding(
                CODE,
                judged.pair.key,
                [effect, value.text],
                {
                    effect,
                    amount: value.text,
                    ...(instead === null ? {} : { base_game_writes: instead }),
                },
                context,
            ),
        );
    }
    return out;
}
