/**
 * The app's commands, declared once: the native menu (`desktop.ts`) reads them, and
 * `<CommandPalette commands={COMMANDS} />` inside `AppShell` binds their keys and lists them.
 *
 * Scaffold written by `basalt-ui init --tauri`. This file is yours.
 */
import { defineCommands } from 'basalt-ui/shell'

export const COMMANDS = defineCommands({
  'app.reload': { label: 'Reload', chord: 'Mod+R', run: () => window.location.reload() },
})
