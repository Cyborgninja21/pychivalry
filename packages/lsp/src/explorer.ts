/**
 * The CK3 Explorer tree (docs/PLAN.md item 12.1): the mod's own definitions, by kind, answered
 * from the workspace index and never by reading a file. The editor's tree view asks one level
 * at a time (`pychivalry/explorer`):
 *
 * - no parameters: the categories, in the order the presentation data lists them
 *   (`presentation/_all.json`, `explorer`), each with how many definitions it holds; a category
 *   with none is left out;
 * - a category: its definitions, or its groups. A folder the spec package gives an id prefix
 *   (part D2's `namespace` declaration that part D4's role `id_prefix` confirms: in 1.21.0.3 the
 *   event namespace, an event id being `<namespace>.<number>`) is grouped by that prefix; a
 *   record whose key has none is in a group of its own. The localization folder is grouped by
 *   language (the database `localization:<language>`), then by file;
 * - a group: its definitions, or a language's files; a file: its keys.
 *
 * What a category lists is every definition the index holds of its folder's database in the
 * mod's layer, a name defined twice listed twice; for the localization folder, every key of a
 * localization database. Each definition is a node that opens its file at its key. The order is
 * for reading: names in natural order (`ns.2` before `ns.10`), then by file and place; a file's
 * keys in the order they are written.
 *
 * The categories are presentation data, pychivalry's own choice of what to show; which folder
 * groups by an id prefix, and where an id's prefix ends, is the spec package's. No CK3 name is
 * written here.
 */

import {
    idPrefixOf,
    languageOf,
    localizationDatabase,
    namespaceDeclarations,
    type Definition,
    type Spec,
    type WorkspaceIndex,
} from '@pychivalry/core';
import type { Location, Range } from 'vscode-languageserver/node';
import type { ExplorerCategory } from './presentation.js';

/** The request for one level of the tree. */
export const EXPLORER_REQUEST = 'pychivalry/explorer';

/** The notice that the tree may have changed: the index changed. */
export const EXPLORER_CHANGED = 'pychivalry/explorerChanged';

/** What `pychivalry/explorer` takes: the node whose children are asked for; none for the top. */
export interface ExplorerParams {
    /** A category, by its folder. */
    readonly category?: string | undefined;
    /** A group of the category: an id prefix, or a language. */
    readonly group?: string | undefined;
    /** A localization file of the language, by its path in the mod. */
    readonly file?: string | undefined;
}

/** One node of the tree. */
export interface ExplorerNode {
    /** Unique in the tree, and the same for the same node after a change. */
    readonly id: string;
    readonly kind: 'category' | 'group' | 'file' | 'definition';
    readonly label: string;
    /** Shown after the label: a count, or a definition's file and line. */
    readonly description: string;
    readonly tooltip: string;
    /** The category's icon (a VS Code product icon's id). */
    readonly icon: string;
    /** How many definitions are below it; for a definition, 1. */
    readonly count: number;
    /** Where it opens: a definition's key, a file's first line; null when it opens nothing. */
    readonly location: Location | null;
    /** The parameters that ask for its children; null for a leaf. */
    readonly children: ExplorerParams | null;
    /** For a definition: its name, database, file in the mod and key, as the index holds it. */
    readonly definition: {
        readonly name: string;
        readonly database: string;
        readonly file: string;
        readonly range: Range;
        readonly read: Definition['read'];
    } | null;
}

/** What the tree reads. */
export interface ExplorerContext {
    readonly spec: Spec;
    readonly index: WorkspaceIndex;
    /** The mod's layer in the index. */
    readonly layer: string;
    readonly categories: readonly ExplorerCategory[];
    /** Where a place of a layer is, for the editor; null when it has none. */
    location(item: {
        readonly layer: string;
        readonly file: string;
        readonly range: Range;
    }): Location | null;
}

/** Names compared in natural order: digit runs by their value, `ns.2` before `ns.10`. */
export function compareNames(a: string, b: string): number {
    const pa = a.split(/(\d+)/);
    const pb = b.split(/(\d+)/);
    for (let i = 0; i < Math.min(pa.length, pb.length); i++) {
        const x = pa[i] ?? '';
        const y = pb[i] ?? '';
        if (x === y) {
            continue;
        }
        if (i % 2 === 1) {
            const d = Number(x) - Number(y);
            if (d !== 0) {
                return d;
            }
        }
        return x < y ? -1 : 1;
    }
    return pa.length - pb.length;
}

function byPlace(a: Definition, b: Definition): number {
    return (a.file < b.file ? -1 : a.file > b.file ? 1 : 0) || a.start - b.start;
}

function byName(a: Definition, b: Definition): number {
    return compareNames(a.name, b.name) || byPlace(a, b);
}

function baseName(file: string): string {
    return file.slice(file.lastIndexOf('/') + 1);
}

function plural(n: number, one: string, many: string): string {
    return `${String(n)} ${n === 1 ? one : many}`;
}

/** The label of a group of records with no id prefix, and of keys under no language header. */
export const NO_PREFIX_LABEL = '(no namespace)';
export const NO_LANGUAGE_LABEL = '(no language)';

/** One category's definitions, read from the index. */
interface CategoryDefinitions {
    readonly category: ExplorerCategory;
    /** True for the localization folder. */
    readonly localization: boolean;
    /** True when the folder's records are grouped by their id prefix. */
    readonly prefixed: boolean;
    readonly definitions: readonly Definition[];
}

/**
 * The tree of the mod as the index holds it now. Made once per state of the index; each level
 * is answered from it.
 */
export class ExplorerTree {
    private readonly context: ExplorerContext;
    private readonly byCategory = new Map<string, CategoryDefinitions>();

    constructor(context: ExplorerContext) {
        this.context = context;
        const localization = localizationDatabase(null);
        const databases = new Map<string, ExplorerCategory>();
        for (const category of context.categories) {
            databases.set(category.folder, category);
        }
        const found = new Map<string, Definition[]>();
        for (const file of context.index.allFiles()) {
            if (file.layer !== context.layer) {
                continue;
            }
            for (const d of context.index.definitionsIn(file.layer, file.path)) {
                const folder = languageOf(d.database) !== null ? localization : d.database;
                if (databases.has(folder)) {
                    const list = found.get(folder);
                    if (list === undefined) {
                        found.set(folder, [d]);
                    } else {
                        list.push(d);
                    }
                }
            }
        }
        for (const category of context.categories) {
            const isLocalization = category.folder === localization;
            this.byCategory.set(category.folder, {
                category,
                localization: isLocalization,
                prefixed:
                    !isLocalization &&
                    namespaceDeclarations(context.spec, category.folder).length > 0,
                definitions: found.get(category.folder) ?? [],
            });
        }
    }

    /** Every definition the tree lists, by category folder, as the index holds them. */
    definitions(): ReadonlyMap<string, readonly Definition[]> {
        return new Map([...this.byCategory].map(([k, v]) => [k, v.definitions]));
    }

    /** The children of the node the parameters name. */
    children(params: ExplorerParams = {}): ExplorerNode[] {
        if (params.category === undefined) {
            return this.categories();
        }
        const c = this.byCategory.get(params.category);
        if (c === undefined) {
            return [];
        }
        if (c.localization) {
            if (params.group === undefined) {
                return this.languages(c);
            }
            return params.file === undefined
                ? this.languageFiles(c, params.group)
                : this.fileKeys(c, params.group, params.file);
        }
        if (c.prefixed) {
            return params.group === undefined
                ? this.prefixes(c)
                : this.definitionNodes(
                      c,
                      c.definitions.filter((d) => (idPrefixOf(d.name) ?? '') === params.group),
                      [params.group],
                      byName,
                  );
        }
        return params.group === undefined ? this.definitionNodes(c, c.definitions, [], byName) : [];
    }

    private categories(): ExplorerNode[] {
        const out: ExplorerNode[] = [];
        for (const c of this.byCategory.values()) {
            const n = c.definitions.length;
            if (n === 0) {
                continue;
            }
            const [one, many] = c.localization ? ['key', 'keys'] : ['definition', 'definitions'];
            out.push({
                id: JSON.stringify([c.category.folder]),
                kind: 'category',
                label: c.category.label,
                description: String(n),
                tooltip: `${c.category.label}: ${plural(n, one, many)} in the mod (${c.category.folder})`,
                icon: c.category.icon,
                count: n,
                location: null,
                children: { category: c.category.folder },
                definition: null,
            });
        }
        return out;
    }

    private group(
        c: CategoryDefinitions,
        group: string,
        label: string,
        n: number,
        what: [string, string],
    ): ExplorerNode {
        return {
            id: JSON.stringify([c.category.folder, group]),
            kind: 'group',
            label,
            description: String(n),
            tooltip: `${label}: ${plural(n, ...what)}`,
            icon: c.category.icon,
            count: n,
            location: null,
            children: { category: c.category.folder, group },
            definition: null,
        };
    }

    private prefixes(c: CategoryDefinitions): ExplorerNode[] {
        const counts = new Map<string, number>();
        for (const d of c.definitions) {
            const prefix = idPrefixOf(d.name) ?? '';
            counts.set(prefix, (counts.get(prefix) ?? 0) + 1);
        }
        return [...counts.keys()]
            .sort((a, b) => (a === '' ? 1 : b === '' ? -1 : compareNames(a, b)))
            .map((prefix) =>
                this.group(
                    c,
                    prefix,
                    prefix === '' ? NO_PREFIX_LABEL : prefix,
                    counts.get(prefix) ?? 0,
                    ['definition', 'definitions'],
                ),
            );
    }

    private definitionNodes(
        c: CategoryDefinitions,
        definitions: readonly Definition[],
        path: readonly string[],
        order: (a: Definition, b: Definition) => number,
    ): ExplorerNode[] {
        return [...definitions].sort(order).map((d) => {
            const line = d.range.start.line + 1;
            const unread =
                d.read === 'no'
                    ? ' · not read by the game'
                    : d.read === 'unknown'
                      ? ' · whether the game reads it is not known'
                      : '';
            return {
                id: JSON.stringify([c.category.folder, ...path, d.file, d.start]),
                kind: 'definition',
                label: d.name,
                description: `${baseName(d.file)}:${String(line)}${unread}`,
                tooltip: `${d.name}\n${d.database}\n${d.file}:${String(line)}${unread}`,
                icon: c.category.icon,
                count: 1,
                location: this.context.location({
                    layer: this.context.layer,
                    file: d.file,
                    range: d.range,
                }),
                children: null,
                definition: {
                    name: d.name,
                    database: d.database,
                    file: d.file,
                    range: d.range,
                    read: d.read,
                },
            };
        });
    }

    private languageOfDefinition(d: Definition): string {
        return languageOf(d.database) ?? '';
    }

    private languages(c: CategoryDefinitions): ExplorerNode[] {
        const counts = new Map<string, number>();
        for (const d of c.definitions) {
            const language = this.languageOfDefinition(d);
            counts.set(language, (counts.get(language) ?? 0) + 1);
        }
        return [...counts.keys()]
            .sort((a, b) => (a === '' ? 1 : b === '' ? -1 : compareNames(a, b)))
            .map((language) =>
                this.group(
                    c,
                    language,
                    language === '' ? NO_LANGUAGE_LABEL : language,
                    counts.get(language) ?? 0,
                    ['key', 'keys'],
                ),
            );
    }

    private languageFiles(c: CategoryDefinitions, language: string): ExplorerNode[] {
        const counts = new Map<string, number>();
        for (const d of c.definitions) {
            if (this.languageOfDefinition(d) === language) {
                counts.set(d.file, (counts.get(d.file) ?? 0) + 1);
            }
        }
        const start = { line: 0, character: 0 };
        return [...counts.keys()].sort(compareNames).map((file) => {
            const n = counts.get(file) ?? 0;
            return {
                id: JSON.stringify([c.category.folder, language, file]),
                kind: 'file',
                label: baseName(file),
                description: String(n),
                tooltip: `${file}: ${plural(n, 'key', 'keys')}`,
                icon: c.category.icon,
                count: n,
                location: this.context.location({
                    layer: this.context.layer,
                    file,
                    range: { start, end: start },
                }),
                children: { category: c.category.folder, group: language, file },
                definition: null,
            };
        });
    }

    private fileKeys(c: CategoryDefinitions, language: string, file: string): ExplorerNode[] {
        return this.definitionNodes(
            c,
            c.definitions.filter(
                (d) => d.file === file && this.languageOfDefinition(d) === language,
            ),
            [language],
            byPlace,
        );
    }
}
