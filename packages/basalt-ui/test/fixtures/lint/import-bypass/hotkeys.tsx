// Fixture: import-boundary/hotkeys
// @invalid
import { useHotkey } from '@tanstack/react-hotkeys'
// @invalid
import { useHotkeys } from '@tanstack/react-hotkeys'
// @invalid
import { HotkeyManager } from '@tanstack/hotkeys'
// @valid
import { useHotkey as useAppKey } from 'basalt-ui/shell'
// @valid
import { hotkeys } from './hotkeys'
