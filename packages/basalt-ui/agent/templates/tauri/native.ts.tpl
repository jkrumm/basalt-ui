/**
 * The page's side of the shell. The commands and their types are generated (`./bindings`): call one through
 * `call`, which also answers in a plain browser, where there is no shell.
 *
 * ```ts
 * const token = await call(() => commands.keychainGet('token'))
 * ```
 *
 * Scaffold written by `basalt-ui init --tauri`. This file is yours.
 */
import { isTauri } from '@tauri-apps/api/core'

import type { Error as NativeError } from './bindings'

export type { ErrorCode } from './bindings'
export type { NativeError }

/** Whether the page runs in the desktop shell. */
export const isNative = (): boolean => isTauri()

export type NativeResult<T> =
  | { status: 'ok'; data: T }
  | { status: 'error'; error: NativeError }
  | { status: 'unavailable' }

const isNativeError = (error: unknown): error is NativeError =>
  typeof error === 'object' && error !== null && 'code' in error && 'message' in error

/** Runs a command. What is no error of the shell's own, such as a command no capability grants, throws. */
export async function call<T>(command: () => Promise<T>): Promise<NativeResult<T>> {
  if (!isNative()) return { status: 'unavailable' }
  try {
    return { status: 'ok', data: await command() }
  } catch (error) {
    if (isNativeError(error)) return { status: 'error', error }
    throw error
  }
}
