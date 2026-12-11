/**
 * The names the manifest and the code share, with no VS Code import so the manifest test reads
 * them too: the extension's id, its agent-server provider, its commands, its three languages, its
 * settings, and the language server's own requests the extension listens to.
 */

/** The extension, as VS Code names it: `<publisher>.<name>`. */
export const EXTENSION_ID = 'cyborgninja21.pychivalry';

/** The agent-server provider, as `contributes.mcpServerDefinitionProviders` states it. */
export const PROVIDER_ID = 'pychivalry.agentServer';

/** The command "pychivalry: Set up for Claude Code". */
export const SET_UP_CLAUDE_CODE = 'pychivalry.setUpClaudeCode';

/** The command "pychivalry: Remove from Claude Code". */
export const REMOVE_FROM_CLAUDE_CODE = 'pychivalry.removeFromClaudeCode';

/** The command "pychivalry: Show the game's log against the mod" (build step 11). */
export const SHOW_GAME_LOG = 'pychivalry.showGameLog';

/** The command "pychivalry: Watch the game's log". */
export const WATCH_GAME_LOG = 'pychivalry.watchGameLog';

/** The command "pychivalry: Clear the game's log findings". */
export const CLEAR_GAME_LOG = 'pychivalry.clearGameLog';

/** The command "pychivalry: Refresh the CK3 Explorer" (build step 12). */
export const REFRESH_EXPLORER = 'pychivalry.refreshExplorer';

/** The CK3 Explorer view, in VS Code's Explorer (`contributes.views`, build step 12). */
export const EXPLORER_VIEW = 'pychivalry.explorer';

/** The context key that shows the view once the extension is active (its `when`). */
export const EXPLORER_CONTEXT = 'pychivalry.explorer.enabled';

/**
 * The languages of script files, of localization files and, since build step 10, of GUI files
 * (`contributes.languages`).
 */
export const LANGUAGES = ['ck3', 'ck3-localization', 'ck3-gui'] as const;

/** The section of the settings, the language server's own (`@pychivalry/lsp`, `settings.ts`). */
export const SETTINGS_SECTION = 'pychivalry';

/** The setting that names the game's `game` folder, inside the section. */
export const GAME_PATH_SETTING = 'gamePath';

/** The language server's request for a file's findings (`@pychivalry/lsp`, `server.ts`). */
export const FINDINGS_REQUEST = 'pychivalry/findings';

/** The language server's notice that a background pass ended (`@pychivalry/lsp`, `server.ts`). */
export const BACKGROUND_DONE = 'pychivalry/backgroundDone';

/** The language server's request for what it lends (`@pychivalry/lsp`, `lend.ts`). */
export const SHARING_REQUEST = 'pychivalry/sharing';

/** The language server's requests for the game's log and its folders (`@pychivalry/lsp`, `log.ts`). */
export const LOG_REQUEST = 'pychivalry/log';
export const LOG_FOLDERS_REQUEST = 'pychivalry/logFolders';

/** The language server's request for a level of the CK3 Explorer tree, and its notice that the tree changed (`@pychivalry/lsp`, `explorer.ts`). */
export const EXPLORER_REQUEST = 'pychivalry/explorer';
export const EXPLORER_CHANGED = 'pychivalry/explorerChanged';
