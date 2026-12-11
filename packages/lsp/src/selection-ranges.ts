/**
 * Selection ranges (docs/PLAN.md item 12.3): what Expand Selection grows through, read from the
 * file's syntax tree. From the place each position is at, the chain runs outward, each range
 * strictly holding the one before it:
 *
 * - a script or GUI file: a segment of a scope chain (`liege` in `root.liege`), the word, the
 *   statement it is part of (`key = value`), the inside of the braces around it, the block with
 *   its braces, the statement the block is the value of, and so on out to the whole file. A
 *   comment grows to the run of comments on the lines next to it. GUI files read the same way
 *   through their own tree: a property, a named block, a type;
 * - a localization file: the key, or a `$name$` and then the text inside its quotes and the
 *   quoted text, then the entry's line, then its language's section, then the whole file.
 *
 * Release 2.3.0 grew the same way for script files (its `selection-range.ts`); this module is
 * written new on the core's trees. It is syntax only: no CK3 name has any meaning here.
 */

import {
    parseGui,
    parseLocalization,
    type Block,
    type Comment,
    type FileNode,
    type GuiBlock,
    type GuiFile,
    type GuiItem,
    type Item,
    type LineIndex,
    type LocalizationFile,
    type Node,
    type Scalar,
} from '@pychivalry/core';
import type { Position, SelectionRange } from 'vscode-languageserver/node';
import type { OpenDocument } from './documents.js';

/** A stretch of the text, by offsets. */
type Span = readonly [start: number, end: number];

/** A node of either tree. */
type TreeNode = Node | GuiFile | GuiItem;

/** Each position's chain of ranges, innermost first; a file of no kind pychivalry reads has none. */
export function selectionRanges(
    doc: OpenDocument,
    positions: readonly Position[],
): SelectionRange[] | null {
    let lines: LineIndex;
    let chainAt: (offset: number) => Span[];
    if (doc.kind === 'script') {
        const parsed = doc.script();
        lines = parsed.lines;
        chainAt = (p) => treeChain(parsed.file, parsed.text, p);
    } else if (doc.kind === 'gui') {
        const parsed = parseGui(doc.text);
        lines = parsed.lines;
        chainAt = (p) => treeChain(parsed.file, parsed.text, p);
    } else if (doc.kind === 'localization') {
        const file = parseLocalization(doc.text);
        lines = file.lines;
        chainAt = (p) => localizationChain(file, p);
    } else {
        return null;
    }
    return positions.map((position) => {
        const spans = growing(chainAt(lines.offsetAt(position)));
        let range: SelectionRange | undefined = undefined;
        for (const [start, end] of spans.reverse()) {
            const at = lines.rangeOf(start, end);
            range = range === undefined ? { range: at } : { range: at, parent: range };
        }
        return range ?? { range: lines.rangeOf(0, 0) };
    });
}

/**
 * The spans that each strictly hold the one before: no empty span (the inside of `{}`), no
 * repeat, and no span that does not grow.
 */
function growing(spans: readonly Span[]): Span[] {
    const out: Span[] = [];
    for (const span of spans) {
        if (span[1] <= span[0]) {
            continue;
        }
        const last = out.at(-1);
        if (
            last === undefined ||
            (span[0] <= last[0] && span[1] >= last[1] && (span[0] < last[0] || span[1] > last[1]))
        ) {
            out.push(span);
        }
    }
    return out;
}

/** True when the offset is in the node, or just after its end (the cursor after a word). */
function holds(node: { start: number; end: number }, p: number): boolean {
    return node.start <= p && p <= node.end;
}

/**
 * The one of `nodes` the offset is in: a node it is strictly inside before one it ends, so that
 * `a b` at the start of `b` is `b`.
 */
function pick<T extends { start: number; end: number }>(
    nodes: readonly (T | null | undefined)[],
    p: number,
): T | undefined {
    let ending: T | undefined;
    for (const node of nodes) {
        if (node === null || node === undefined || !holds(node, p)) {
            continue;
        }
        if (p < node.end) {
            return node;
        }
        ending ??= node;
    }
    return ending;
}

/** A script or GUI file's chain at an offset, out to the whole text. */
function treeChain(file: FileNode | GuiFile, text: string, p: number): Span[] {
    return [...itemsChain(file.items, text, p), [0, Math.max(text.length, file.end)]];
}

/** The chain inside a file's or a block's items; the container's own spans are its caller's. */
function itemsChain(items: readonly (Item | GuiItem)[], text: string, p: number): Span[] {
    // A comment is looked for first: one written between a pair's key and its value follows the
    // pair in the list, inside the pair's own span.
    const comments = items.filter((i): i is Comment => i.kind === 'comment');
    const comment = pick(comments, p);
    if (comment !== undefined) {
        return commentChain(items, comment, text);
    }
    const item = pick(items, p);
    return item === undefined ? [] : nodeChain(item, text, p);
}

/** A comment, then the run of comments on the lines next to it, when there is more than one. */
function commentChain(items: readonly (Item | GuiItem)[], comment: Comment, text: string): Span[] {
    const at = items.indexOf(comment);
    const next = (a: Item | GuiItem | undefined, b: Item | GuiItem | undefined): boolean =>
        a?.kind === 'comment' &&
        b?.kind === 'comment' &&
        /^[ \t]*(\r\n|\n|\r)[ \t]*$/.test(text.slice(a.end, b.start));
    let first = at;
    while (next(items[first - 1], items[first])) {
        first--;
    }
    let last = at;
    while (next(items[last], items[last + 1])) {
        last++;
    }
    const out: Span[] = [[comment.start, comment.end]];
    const from = items[first];
    const to = items[last];
    if (from !== undefined && to !== undefined) {
        out.push([from.start, to.end]);
    }
    return out;
}

/** A node's chain at an offset, innermost first, ending with the node itself. */
function nodeChain(node: TreeNode, text: string, p: number): Span[] {
    const self: Span = [node.start, node.end];
    switch (node.kind) {
        case 'scalar':
            return [...segmentChain(node, p), self];
        case 'operator':
        case 'comment':
            return [self];
        case 'block':
        case 'gui-block':
            return [...blockChain(node, text, p), self];
        case 'file':
        case 'gui-file':
            return [...itemsChain(node.items, text, p), self];
        case 'pair':
            return [
                ...partChain([node.prefix, node.key, node.operator, node.value], text, p),
                self,
            ];
        case 'tagged':
            return [...partChain([node.tag, node.body], text, p), self];
        case 'gui-property':
            return [...partChain([node.key, node.operator, node.value], text, p), self];
        case 'gui-named':
            return [
                ...partChain([node.keyword, node.operator, node.name, node.body], text, p),
                self,
            ];
        case 'gui-type':
            return [
                ...partChain(
                    [node.keyword, node.name, node.operator, node.base, node.body],
                    text,
                    p,
                ),
                self,
            ];
    }
}

/** The chain inside the part of a statement the offset is in. */
function partChain(parts: readonly (TreeNode | null)[], text: string, p: number): Span[] {
    const part = pick(parts, p);
    return part === undefined ? [] : nodeChain(part, text, p);
}

/** Inside a block: the chain of the item the offset is in, then the inside of the braces. */
function blockChain(block: Block | GuiBlock, text: string, p: number): Span[] {
    const inside: Span = [block.start + 1, block.closed ? block.end - 1 : block.end];
    if (p < inside[0] || p > inside[1]) {
        return [];
    }
    return [...itemsChain(block.items, text, p), inside];
}

/** The segment of a scope chain (`root.liege.primary_title`) the offset is in. */
function segmentChain(scalar: Scalar, p: number): Span[] {
    const segments = scalar.segments;
    if (segments === undefined || segments.length < 2 || scalar.text !== segments.join('.')) {
        return [];
    }
    let start = scalar.start;
    for (const segment of segments) {
        const end = start + segment.length;
        if (start <= p && p <= end) {
            return [[start, end]];
        }
        start = end + 1;
    }
    return [];
}

/** A localization file's chain at an offset. */
function localizationChain(file: LocalizationFile, p: number): Span[] {
    const whole: Span = [0, file.text.length];
    // Each language's section: its header to the end of the last entry under it.
    const sections = file.headers.map((h, n) => {
        const next = file.headers[n + 1]?.start ?? Infinity;
        const under = file.entries.filter((e) => e.start > h.start && e.start < next);
        return {
            header: h,
            span: [h.start, Math.max(h.end + 1, ...under.map((e) => e.lineEnd))] as Span,
            next,
        };
    });
    const sectionAt = (offset: number): Span[] => {
        const s = sections.find((x) => x.header.start <= offset && offset < x.next);
        return s === undefined ? [] : [s.span];
    };
    const header = file.headers.find((h) => h.start <= p && p <= h.end + 1);
    if (header !== undefined) {
        return [[header.start, header.end + 1], ...sectionAt(p), whole];
    }
    const entry = file.entries.find((e) => e.start <= p && p <= e.lineEnd);
    if (entry === undefined) {
        return [...sectionAt(p), whole];
    }
    const inner: Span[] = [];
    if (p <= entry.end) {
        inner.push([entry.start, entry.end]);
    } else if (entry.textStart <= p && p <= entry.textEnd) {
        const use = file.uses.find(
            (u) => u.start >= entry.textStart && u.start <= p && p <= u.start + u.name.length,
        );
        if (use !== undefined) {
            inner.push([use.start, use.start + use.name.length]);
            const close = file.text.indexOf('$', use.start);
            if (close >= 0 && close < entry.textEnd) {
                inner.push([use.start - 1, close + 1]);
            }
        }
        inner.push([entry.textStart, entry.textEnd]);
        inner.push([entry.textStart - 1, entry.terminated ? entry.textEnd + 1 : entry.textEnd]);
    }
    const quoteEnd = entry.terminated ? entry.textEnd + 1 : entry.lineEnd;
    return [
        ...inner,
        [entry.start, quoteEnd],
        [entry.start, entry.lineEnd],
        ...sectionAt(p),
        whole,
    ];
}
