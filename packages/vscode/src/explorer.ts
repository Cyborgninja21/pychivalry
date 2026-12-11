/**
 * The CK3 Explorer view (docs/PLAN.md item 12.1): a tree in VS Code's Explorer of the mod's own
 * events by namespace, decisions, character interactions, scripted effects and triggers, script
 * values, on-actions and localization keys by language and file. Every node is the language
 * server's (`pychivalry/explorer`, answered from its index): this file asks for one level when
 * VS Code opens it, shows each node as the server describes it, and opens a definition at its
 * key when it is chosen. When the server says the index changed (`pychivalry/explorerChanged`),
 * the view asks again. No CK3 logic lives here.
 */

import type { ExplorerNode, ExplorerParams } from '@pychivalry/lsp';
import * as vscode from 'vscode';
import {
    EXPLORER_CHANGED,
    EXPLORER_CONTEXT,
    EXPLORER_REQUEST,
    EXPLORER_VIEW,
    REFRESH_EXPLORER,
} from './ids.js';
import type { LanguageServer } from './language.js';

export type { ExplorerNode, ExplorerParams };

/** The tree's data, from the language server. */
export class ExplorerView implements vscode.TreeDataProvider<ExplorerNode>, vscode.Disposable {
    private readonly changed = new vscode.EventEmitter<ExplorerNode | undefined>();
    readonly onDidChangeTreeData = this.changed.event;
    private readonly subscriptions: vscode.Disposable[] = [];

    constructor(private readonly language: LanguageServer) {
        void language.started.then(
            () => {
                this.subscriptions.push(
                    language.client.onNotification(EXPLORER_CHANGED, () => {
                        this.refresh();
                    }),
                );
                this.refresh();
            },
            () => undefined,
        );
    }

    /** Ask the server for the whole tree again. */
    refresh(): void {
        this.changed.fire(undefined);
    }

    /** One level of the tree: the categories, or a node's children. */
    async getChildren(node?: ExplorerNode): Promise<ExplorerNode[]> {
        if (node !== undefined && node.children === null) {
            return [];
        }
        const params: ExplorerParams = node?.children ?? {};
        await this.language.started;
        return this.language.client.sendRequest<ExplorerNode[]>(EXPLORER_REQUEST, params);
    }

    getTreeItem(node: ExplorerNode): vscode.TreeItem {
        const item = new vscode.TreeItem(
            node.label,
            node.children === null
                ? vscode.TreeItemCollapsibleState.None
                : vscode.TreeItemCollapsibleState.Collapsed,
        );
        item.id = node.id;
        item.description = node.description;
        item.tooltip = node.tooltip;
        item.iconPath = new vscode.ThemeIcon(node.icon);
        item.contextValue = `pychivalry.explorer.${node.kind}`;
        const at = node.location;
        if (at !== null) {
            const converter = this.language.client.protocol2CodeConverter;
            const uri = converter.asUri(at.uri);
            item.command = {
                command: 'vscode.open',
                title: 'Open',
                arguments: [uri, { selection: converter.asRange(at.range) }],
            };
        }
        return item;
    }

    /** The view, its refresh command, and the context key that shows it. */
    register(): vscode.Disposable[] {
        void vscode.commands.executeCommand('setContext', EXPLORER_CONTEXT, true);
        return [
            vscode.window.registerTreeDataProvider(EXPLORER_VIEW, this),
            vscode.commands.registerCommand(REFRESH_EXPLORER, () => {
                this.refresh();
            }),
        ];
    }

    dispose(): void {
        for (const s of this.subscriptions.splice(0)) {
            s.dispose();
        }
        this.changed.dispose();
    }
}
