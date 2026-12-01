/**
 * commands.ts — the playground's one command set, read by the root's `CommandPalette`.
 *
 * `defineCommands` (basalt-ui/shell) is pure data: it binds no key and registers nothing. The palette
 * mounted inside `AppShell` (`routes/__root.tsx`) lists these beside every `defineNav` item and
 * binds their chords. `Mod+K` and `Mod+B` are the shell's own.
 */
import { i18n } from '@lingui/core'
import { msg } from '@lingui/core/macro'
import { setScheme } from 'basalt-ui'
import { defineCommands } from 'basalt-ui/shell'
import { Hand, Monitor, Moon, Sun, Terminal, Timer } from 'lucide-react'
import { label } from './i18n'

export const COMMANDS = defineCommands({
  'appearance:light': {
    label: label(msg`Switch to light theme`),
    group: label(msg`Appearance`),
    icon: Sun,
    run: () => setScheme('light'),
  },
  'appearance:dark': {
    label: label(msg`Switch to dark theme`),
    group: label(msg`Appearance`),
    icon: Moon,
    run: () => setScheme('dark'),
  },
  'appearance:system': {
    label: label(msg`Match system theme`),
    group: label(msg`Appearance`),
    icon: Monitor,
    run: () => setScheme('auto'),
  },
  'demo:greet': {
    label: label(msg`Greet user`),
    group: label(msg`Demo`),
    icon: Hand,
    chord: 'Mod+G',
    run: () => {
      alert(i18n._(msg`Hello from the command bus!`))
    },
  },
  'demo:log': {
    label: label(msg`Log to console`),
    group: label(msg`Demo`),
    icon: Terminal,
    chord: 'Mod+L',
    run: () => {
      console.log('[basalt commands] command triggered')
    },
  },
  'demo:sequence': {
    label: label(msg`Greet user (sequence)`),
    group: label(msg`Demo`),
    chord: 'g h',
    run: () => {
      alert(i18n._(msg`Hello from a sequence!`))
    },
  },
  'demo:async': {
    label: label(msg`Async command (1s delay)`),
    group: label(msg`Demo`),
    icon: Timer,
    run: async () => {
      await new Promise((resolve) => setTimeout(resolve, 1000))
      console.log('[basalt commands] async command finished')
    },
  },
})
