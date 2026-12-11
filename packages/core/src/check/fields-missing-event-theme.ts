/**
 * `fields/missing-event-theme` (docs/checks.md, built on the owner's word of 2026-11-28): a shown
 * event of a kind the game reports without a theme, that writes none. A warning on the
 * catalogue's `theme_missing_in_event_X` ("Theme missing in event '{}'"), which the game wrote at
 * load for every shown character event of the planted-defect mod it read and for none of the
 * base game's (`fixtures/logs/captured/planted-defects/logs/error.log.gz`, `base-game/logs/error.log`);
 * it logs it as an error and shows the event all the same.
 *
 * What it reads:
 *
 * - From part D4 (`advice-events.ts`, confirmed roles only): the folders that hold events, an
 *   event's records, whether one is hidden (`hides_from_player`, with the value its measurement
 *   counts hidden events by), the keyword that picks its kind (`selects_kind`), and the theme: the
 *   event row whose evidence quotes this check's own catalogue message.
 * - From the evidence data (`log-evidence.json`), since the package does not say which events
 *   need a theme: the kinds the captured log shows reported without one (a character event), the
 *   kind an event with no type is (a character event: `events/_events.info` line 11, and the
 *   capture's `harvest.0010`, with no type and reported), the kinds the base game shows without one
 *   and the game does not report (a letter event, 705 of them), and the kinds no evidence decides
 *   (court and activity events), which are not judged.
 *
 * An event is judged when D4 says it is not hidden and its kind, written as a plain name or left
 * out, is one the data says needs a theme; it is reported at its key when it writes no theme. A
 * theme counts as written whatever its value, so the check can miss an event but never reports
 * one the game accepts. A kind written as a parameter or any other value is not judged.
 */

import type { FolderTable } from '../index/folders.js';
import type { Spec } from '../spec/reader.js';
import type { FileNode } from '../syntax/tree.js';
import { eventModelOf, eventRow, eventsOf, isHidden, type EventModel } from './advice-events.js';
import type { DefinedNames } from './context.js';
import { CHECK_KINDS, type CheckFinding } from './finding.js';
import { childPairs, type RoleRow } from './keyword-roles.js';
import { LOG_EVIDENCE, type LogEvidence } from './log-evidence.js';
import { finding, type CheckContext } from './report.js';

export const CODE = 'fields/missing-event-theme';

/** What the check reads. */
export interface MissingThemeInput {
    readonly spec: Spec;
    readonly folders: FolderTable;
    readonly file: string;
    readonly tree: FileNode;
    readonly names: DefinedNames;
}

/** The keywords and kinds the check reads, or null when the package does not give them. */
export interface ThemeRule {
    /** The event's theme. */
    readonly theme: string;
    /** The keyword that picks an event's kind. */
    readonly kindKey: string;
    /** The kinds that need a theme when shown. */
    readonly needs: readonly string[];
    /** The kind an event with no `kindKey` is. */
    readonly defaultKind: string;
}

/** The event row whose evidence is the check's own catalogue message, by its id or its text. */
function themeRow(model: EventModel, spec: Spec): RoleRow | undefined {
    const id = CHECK_KINDS[CODE].catalogue;
    const message = spec.data.errors.find((e) => e.id === id)?.text;
    const rows = model.rows.filter(
        (r) =>
            r.row.status === 'confirmed' &&
            r.row.evidence.some(
                (e) => e['id'] === id || (message !== undefined && e['string'] === message),
            ),
    );
    return rows.length === 1 ? rows[0] : undefined;
}

const rules = new WeakMap<Spec, ThemeRule | null>();

/** The rule of the check (see the head of this file), or null; read once per package. */
export function themeRuleOf(spec: Spec, evidence: LogEvidence = LOG_EVIDENCE): ThemeRule | null {
    if (evidence === LOG_EVIDENCE) {
        const known = rules.get(spec);
        if (known !== undefined) {
            return known;
        }
        const rule = readRule(spec, evidence);
        rules.set(spec, rule);
        return rule;
    }
    return readRule(spec, evidence);
}

function readRule(spec: Spec, evidence: LogEvidence): ThemeRule | null {
    const model = eventModelOf(spec);
    const theme = themeRow(model, spec);
    const kind = eventRow(model, 'selects_kind');
    if (theme === undefined || kind === undefined || evidence.theme.needsTheme.length === 0) {
        return null;
    }
    return {
        theme: theme.keyword,
        kindKey: kind.keyword,
        needs: evidence.theme.needsTheme,
        defaultKind: evidence.theme.defaultKind,
    };
}

export function missingEventThemes(
    context: CheckContext,
    input: MissingThemeInput,
): CheckFinding[] {
    const rule = themeRuleOf(input.spec);
    if (rule === null) {
        return [];
    }
    const model = eventModelOf(input.spec);
    const out: CheckFinding[] = [];
    for (const event of eventsOf({ ...input, context }, model)) {
        if (isHidden(model, event.body) !== false) {
            continue;
        }
        const kinds = childPairs(event.body, rule.kindKey);
        const last = kinds[kinds.length - 1];
        const written = last?.value;
        let kind: string | null;
        if (last === undefined) {
            kind = rule.defaultKind;
        } else if (
            written?.kind === 'scalar' &&
            written.type === 'name' &&
            !written.text.includes('$')
        ) {
            kind = written.text;
        } else {
            kind = null;
        }
        if (kind === null || !rule.needs.includes(kind)) {
            continue;
        }
        if (childPairs(event.body, rule.theme).length > 0) {
            continue;
        }
        const id = event.pair.key.text;
        out.push(
            finding(
                CODE,
                event.pair.key,
                [id],
                { event: id, kind, theme_key: rule.theme, kinds_judged: rule.needs },
                context,
            ),
        );
    }
    return out;
}
