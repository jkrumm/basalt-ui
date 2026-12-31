/**
 * What runs only in the desktop shell; `main.tsx` imports it, and a browser does nothing here.
 *
 * Scaffold written by `basalt-ui init --tauri`. This file is yours.
 */
import { COMMANDS } from './commands'
import { installNativeMenu } from './native-menu'

// One entry per submenu, command ids in order, `'-'` for a separator. The system menus are added.
void installNativeMenu(COMMANDS, __MENUS__)
