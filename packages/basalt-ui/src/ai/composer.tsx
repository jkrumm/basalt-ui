/**
 * `Composer`: the message box of a chat, and of anything else that sends a written message. Plain
 * text, no editor: the draft is a textarea that grows to a cap and then scrolls, and a mention is a
 * typed token over a range of that text (`mention-text.ts`), returned beside it on send.
 *
 * Enter sends and Shift+Enter breaks the line; the Enter that confirms an IME candidate never sends.
 * The draft clears at once and comes back when `onSend` throws or rejects, unless the person has
 * typed something newer. While `status` is `submitted` or `streaming` the send button is a stop
 * button calling `onStop`, and Enter sends nothing. It owns no chat: `status` and `onStop` are the
 * app's `useChat` values, passed in.
 *
 * The draft is the composer's own and `defaultValue` only starts it: `onDraftChange` gives it out,
 * so an app that keeps one draft per chat keys the composer by the chat.
 *
 * With `files` set, a file pasted or dropped on the box is taken like one of the add menu: the same
 * limits, chips and refusal sentences. A clipboard that also holds text pastes the text alone.
 *
 * With `files.value` the list is the app's, for files that upload before the send: the box gives
 * each new `File` to `onFiles`, draws every entry with its state, and holds the send while one is
 * uploading or has failed. The entries are plain data, so they persist beside the draft; one with a
 * `preview` URL draws it as a thumbnail. It uploads nothing itself.
 *
 * Mentions: `@` typed at a word start (or the `@` button) opens the list engine's rows for the text
 * after it, grouped and from a loader alike, in a popover at the caret. Focus stays in the textarea:
 * arrows move the highlight (`aria-activedescendant`), Enter or Tab picks, Escape closes the list
 * and nothing else. With no option to pick, Enter sends, and does nothing while the list loads.
 */
import { useEffect, useEffectEvent, useId, useLayoutEffect, useRef, useState } from 'react'
import type { ClipboardEvent, DragEvent, KeyboardEvent, ReactElement, ReactNode } from 'react'
import { cn } from '../core/cn'
import { acceptTokens, describeRejection, sortFiles } from '../core/file-rules'
import type { FileRejection, Limits } from '../core/file-rules'
import { useFormat } from '../core/format'
import { useOptionList } from '../core/list/engine'
import {
  ListStatusRow,
  OptionRowBody,
  groupLabelVariants,
  optionRowVariants,
} from '../core/list/option-row'
import type { ListOption, ListRow, ListSource } from '../core/list/options'
import { defaultRank } from '../core/list/rank'
import type { RankFn } from '../core/list/rank'
import { ai } from '../core/messages/ai'
import { common } from '../core/messages/common'
import { upload } from '../core/messages/upload'
import { useMessages } from '../core/messages/use-messages'
import { ControlScopeProvider } from '../core/control-scope'
import type { ControlScope } from '../core/control-scope'
import type { IconComponent } from '../core/ports'
import { Button } from '../ui/button'
import { FileUpload } from '../ui/file-upload'
import { Photo } from '../ui/photo'
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover'
import { caretRect } from './caret'
import {
  AtGlyph,
  ClockGlyph,
  CloseGlyph,
  FileGlyph,
  PlusGlyph,
  RegenerateGlyph,
  SendGlyph,
  StopGlyph,
} from './glyphs'
import { insertMention, mentionQuery, rebaseMentions } from './mention-text'
import type { Mention, MentionQuery } from './mention-text'
import { ChoiceCombobox, ModelPicker } from './model-picker'
import type { ModelPickerProps } from './model-picker'

export type { Mention } from './mention-text'

/** The chat's state as `useChat` reports it; `submitted` and `streaming` show the stop button. */
export type ComposerStatus = 'ready' | 'submitted' | 'streaming' | 'error'

/** What a send hands the app: the trimmed text, its mentions (ranges in that text) and the files. */
export type ComposerMessage<Value = unknown> = {
  text: string
  mentions: readonly Mention<Value>[]
  files: readonly File[]
  /** What the message is about: the `about` chips at the send, in their order. */
  about: readonly Pick<ComposerAbout, 'id' | 'label'>[]
}

/** A thing the message is about, shown as a chip above the text. The list is the app's. */
export type ComposerAbout = {
  id: string
  label: string
  /** Takes it off the list: the chip's button, or Backspace in an empty box for the last one. */
  onRemove: () => void
}

/** One entry of the add menu: typed data, like a page action. */
export type ComposerAddItem = {
  id: string
  label: string
  icon?: IconComponent | undefined
  onSelect: () => void
}

/** A choice made at the foot beside the model: what the message is for. */
export type ComposerPicker = {
  /** Names the trigger: "Product". */
  'aria-label': string
  /** A quiet word before the choice ("For"). */
  prefix?: string | undefined
  /** Options, groups or a loader. */
  options: ListSource<string>
  value?: string | null
  defaultValue?: string | null
  onValueChange?: (value: string | null) => void
  /** Shown while nothing is chosen. */
  placeholder?: string | undefined
}

/** What the chat waits for, said in one line over the box. */
export type ComposerWaiting = {
  /** "Waits for 2 builds, 14 min". */
  label: string
  /** The one thing a person can do about it. */
  action?: { label: string; onSelect: () => void } | undefined
}

/** What `@` lists: options and groups (`{ label, options }`) or a loader `(query, { signal })`. */
export type ComposerMentions<Value = unknown> = {
  source: ListSource<Value>
  /** Orders and filters a static list for the typed text. Default `defaultRank`. */
  rank?: RankFn<ListOption<Value>> | undefined
}

/** One attached file of a list the app keeps: plain data, never the `File` itself. */
export type ComposerAttachment = {
  id: string
  name: string
  /** `uploading` and `failed` hold the send. Default `ready`. */
  status?: 'uploading' | 'ready' | 'failed'
  /** Why it failed, printed under the chips. */
  error?: string
  /** A picture's URL, drawn as a thumbnail in its chip; the file glyph stands in if it fails to load. */
  preview?: string
}

type ComposerFileLimits = {
  accept?: string
  maxSize?: number
  maxFiles?: number
}

/**
 * Files the add menu takes through `FileUpload`, and a paste or a drop; the limits are its own.
 * Without `value` the composer holds the files and `onSend` gets them. With `value` the app holds
 * the list: `onSend`'s `files` is empty, and the app clears its list once the message went.
 */
export type ComposerFiles = ComposerFileLimits &
  (
    | { value?: never; onFiles?: never; onRemove?: never; onRetry?: never; onPreviewError?: never }
    | {
        value: readonly ComposerAttachment[]
        /** New files that passed the limits; a second copy of a listed one is not recognized. */
        onFiles: (files: readonly File[]) => void
        onRemove: (id: string) => void
        /** Turns on the retry button of a failed file. */
        onRetry?: (id: string) => void
        /** A `preview` did not load, as an expired URL: give the entry a new one to try again. */
        onPreviewError?: (id: string) => void
      }
  )

export type ComposerProps<Value = unknown> = {
  /** Names the text box: "Message". */
  'aria-label': string
  /** Sends the message. A throw or a rejection gives the draft back. */
  onSend: (message: ComposerMessage<Value>) => unknown
  /** `useChat`'s status; `submitted` and `streaming` turn send into stop. Default `ready`. */
  status?: ComposerStatus
  /** `useChat`'s `stop`. */
  onStop?: () => void
  placeholder?: string
  /** The draft at mount. */
  defaultValue?: string
  /** The draft after every change, so a box that remounts reads the latest; throttle a slow write in the app. */
  onDraftChange?: (text: string) => void
  /** What the message is about, as chips above the text; they come back in `onSend`. */
  about?: readonly ComposerAbout[]
  /** Starts the box three lines high instead of two, for a message that invites long text. */
  tall?: boolean
  /**
   * Rests on one line of 48 px and opens on focus or with anything in it (text, a file, a chip), for
   * a box docked under a page. It folds again on a press or a focus elsewhere.
   */
  collapse?: boolean
  /**
   * The app's own control at the foot before the model, for a choice `pickers` cannot make: several
   * at once, a word per row, a footer act (`Combobox` with `trigger="button"`). It is drawn at the
   * foot's small size, a `Combobox` trigger without its field box, and folds with `pickers`.
   * Disabling it is the app's.
   */
  choices?: ReactNode
  /** Choices at the foot before the model, as "For Argo". */
  pickers?: readonly ComposerPicker[]
  /** A line over the box: what the chat waits for, with one act. */
  waiting?: ComposerWaiting | undefined
  /** Turns on `@` mentions over these options. */
  mentions?: ComposerMentions<Value>
  /** The add menu's entries. */
  add?: readonly ComposerAddItem[]
  /** Turns on attachments (add menu, paste, drop); with `value`, `onRemove` and `onRetry` the app keeps the list. */
  files?: ComposerFiles
  /** A model picker in the footer. */
  model?: ModelPickerProps
  disabled?: boolean
  /** Layout only (`w-full`, `max-w-3xl`). */
  className?: string
}

type Draft<Value> = { text: string; tokens: readonly Mention<Value>[] }

const CHIP =
  'flex h-6 max-w-56 items-center gap-1 rounded-chip border border-border bg-inset pl-1.5 text-xs'

// What a control of the app takes from the foot: the size of its neighbours, and no field box.
const FOOT_SCOPE: ControlScope = { size: 'sm', variant: 'ghost', fill: false }
const QUIET_TRIGGER =
  'flex min-w-0 shrink items-center **:data-[name=combobox-trigger]:border-transparent **:data-[name=combobox-trigger]:bg-transparent **:data-[name=combobox-trigger]:hover:bg-accent'

const isPromise = (value: unknown): value is PromiseLike<unknown> =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as { then?: unknown }).then === 'function'

/** The engine's option rows a key can reach: never a header, never a disabled option. */
function pickable<Value>(rows: readonly ListRow<Value>[]): ListOption<Value>[] {
  return rows.flatMap((row) =>
    row.kind === 'option' && row.option.disabled !== true ? [row.option] : [],
  )
}

/**
 * A message box: a growing textarea over a footer of add, mention, model and send. With `collapse`
 * it rests on one line until it is focused or holds something; `pickers` adds other choices beside
 * the model, `choices` takes the app's own control for one of several, and `waiting` a line over the box. Text, mentions
 * and files come back to `onSend` as data. With `files.value` the app keeps the file list instead,
 * takes new files through `onFiles` (with `onRemove` and `onRetry`), and `onSend`'s `files` is empty.
 * An entry's `preview` URL is drawn as a thumbnail; `onPreviewError` names one that did not load.
 *
 * @useWhen a person writes a message that is sent: a chat prompt, a reply, a mail body
 * @neverWhen the text is a field of a form that saves with the form (use Textarea), or a search box (use Input)
 * @instead Textarea, Input
 *
 * @example
 * const { status, stop, sendMessage } = useChat({ chat })
 * <Composer
 *   key={chat.id}
 *   aria-label="Message"
 *   status={status}
 *   onStop={stop}
 *   defaultValue={drafts.read(chat.id)}
 *   onDraftChange={(text) => drafts.write(chat.id, text)}
 *   about={picked.map((f) => ({ id: f.id, label: f.name, onRemove: () => unpick(f.id) }))}
 *   files={{ accept: 'image/*', maxSize: 5_000_000 }}
 *   tall
 *   onSend={async ({ text, files, about }) => {
 *     await sendMessage({ text, metadata: { about: about.map((a) => a.id) } })
 *     clearPicked() // only once it went: a failed send keeps the chips beside the text
 *   }}
 * />
 */
export function Composer<Value = unknown>({
  'aria-label': label,
  onSend,
  status = 'ready',
  onStop,
  placeholder,
  defaultValue = '',
  onDraftChange,
  about = [],
  tall = false,
  collapse = false,
  pickers,
  choices,
  waiting,
  mentions,
  add,
  files: fileRules,
  model,
  disabled = false,
  className,
}: ComposerProps<Value>): ReactElement {
  const t = useMessages(ai)
  const listId = useId()
  const area = useRef<HTMLTextAreaElement | null>(null)
  const [draft, setDraft] = useState<Draft<Value>>({ text: defaultValue, tokens: [] })
  const [files, setFiles] = useState<readonly File[]>([])
  const [refused, setRefused] = useState<readonly FileRejection[]>([])
  const [dragging, setDragging] = useState(false)
  const format = useFormat()
  const fileText = useMessages(upload, common)
  // Out with every change, never later: a box that remounts reads the store before the old one could flush.
  const reported = useRef(defaultValue)
  const report = (text: string): void => {
    reported.current = text
    onDraftChange?.(text)
  }
  const changed = useEffectEvent((text: string) => {
    if (reported.current !== text) report(text)
  })
  useEffect(() => changed(draft.text), [draft.text])
  const [caret, setCaret] = useState(defaultValue.length)
  const [dismissed, setDismissed] = useState<number | undefined>(undefined)
  const [active, setActive] = useState(0)
  const nextCaret = useRef<number | null>(null)
  const busy = status === 'submitted' || status === 'streaming'
  const { engaged, engage, mark } = useEngaged(collapse)
  const limits: Limits = {
    tokens: acceptTokens(fileRules?.accept),
    multiple: true,
    maxSize: fileRules?.maxSize,
    maxFiles: fileRules?.maxFiles,
  }

  const attached = fileRules?.value
  const held =
    attached?.some((file) => file.status === 'uploading' || file.status === 'failed') === true
  // The composer's own files as entries of the same shape, so one list draws both.
  const chips: readonly ComposerAttachment[] =
    attached ?? files.map((file, at) => ({ id: `${file.name}-${at}`, name: file.name }))
  const count = chips.length
  const sendable = !disabled && !held && (draft.text.trim() !== '' || count > 0)
  const failures = (attached ?? []).flatMap((file) =>
    file.status === 'failed' && file.error !== undefined ? [`${file.name}: ${file.error}`] : [],
  )
  const notices = [
    ...new Set([
      ...refused.map((rejection) => describeRejection(rejection, limits, format, fileText)),
      ...failures,
    ]),
  ]

  const folded =
    collapse &&
    !engaged &&
    !dragging &&
    draft.text === '' &&
    count === 0 &&
    about.length === 0 &&
    notices.length === 0
  // The choices stand by the send button where the box follows the drawing with other pickers.
  const own = choices !== undefined && (
    <ControlScopeProvider value={FOOT_SCOPE}>
      <span data-slot="composer-choices" className={QUIET_TRIGGER}>
        {choices}
      </span>
    </ControlScopeProvider>
  )
  const chooses = pickers !== undefined || choices !== undefined
  const trailing = collapse || chooses

  const found = mentions === undefined ? undefined : mentionQuery(draft.text, caret, draft.tokens)
  const query: MentionQuery | undefined = found?.start === dismissed ? undefined : found
  const open = query !== undefined
  const list = useOptionList<Value>({
    source: mentions?.source ?? [],
    query: query?.query ?? '',
    open,
    rank: mentions?.rank ?? defaultRank,
  })
  const options = pickable(list.rows)
  const highlighted = options.length === 0 ? -1 : Math.min(active, options.length - 1)

  useLayoutEffect(() => {
    const at = nextCaret.current
    if (at === null || area.current === null) return
    nextCaret.current = null
    area.current.setSelectionRange(at, at)
    area.current.focus()
  })

  /** `end` is the selection's end: past what the edit wrote, also when it left that selected. */
  const edit = (text: string, at: number, end = at): void => {
    setDraft((before) => ({ text, tokens: rebaseMentions(before.tokens, before.text, text, end) }))
    setCaret(at)
    setActive(0)
    if (dismissed !== undefined && (text[dismissed] !== '@' || at <= dismissed))
      setDismissed(undefined)
  }

  const pick = (option: ListOption<Value>): void => {
    if (query === undefined) return
    const next = insertMention({
      text: draft.text,
      tokens: draft.tokens,
      start: query.start,
      caret,
      value: option.value,
      label: list.textOf(option.value),
    })
    setDraft({ text: next.text, tokens: next.tokens })
    setCaret(next.caret)
    nextCaret.current = next.caret
  }

  const send = (): void => {
    const text = draft.text.trim()
    if (busy || !sendable) return
    const lead = draft.text.length - draft.text.trimStart().length
    const message: ComposerMessage<Value> = {
      text,
      mentions: draft.tokens.map((token) => ({
        ...token,
        start: token.start - lead,
        end: token.end - lead,
      })),
      files,
      about: about.map(({ id, label }) => ({ id, label })),
    }
    const kept = { draft, files }
    setDraft({ text: '', tokens: [] })
    setFiles([])
    setRefused([])
    // Here and not only from the effect: `onSend` may unmount the box before it runs.
    report('')
    setCaret(0)
    setDismissed(undefined)
    // A newer edit wins over the stale restore.
    const restore = (): void => {
      setDraft((now) => (now.text === '' ? kept.draft : now))
      setFiles((now) => (now.length === 0 ? kept.files : now))
    }
    try {
      const result = onSend(message)
      if (isPromise(result)) result.then(undefined, restore)
    } catch {
      restore()
      report(kept.draft.text)
    }
  }

  /** Pasted and dropped files, checked as the add menu's are. */
  const take = (incoming: readonly File[]): void => {
    if (disabled || incoming.length === 0) return
    const { accepted, rejected } = sortFiles(incoming, files, limits, attached?.length)
    setRefused(rejected)
    if (accepted.length === 0) return
    if (fileRules?.value !== undefined) fileRules.onFiles(accepted)
    else setFiles([...files, ...accepted])
  }

  const removeFile = (id: string, at: number): void => {
    setRefused([])
    if (fileRules?.value !== undefined) fileRules.onRemove(id)
    else setFiles((now) => now.filter((_, i) => i !== at))
    // The pressed button goes with its chip.
    area.current?.focus()
  }

  // `contains`: an event from a popover of the box bubbles here through its portal.
  const onPaste = (event: ClipboardEvent<HTMLDivElement>): void => {
    if (fileRules === undefined || !event.currentTarget.contains(event.target as Node)) return
    const { clipboardData } = event
    if (clipboardData.files.length === 0 || clipboardData.getData('text/plain') !== '') return
    event.preventDefault()
    take(Array.from(clipboardData.files))
  }

  const isFileDrag = (event: DragEvent<HTMLDivElement>): boolean =>
    fileRules !== undefined &&
    event.currentTarget.contains(event.target as Node) &&
    event.dataTransfer.types.includes('Files')

  const onDragOver = (event: DragEvent<HTMLDivElement>): void => {
    if (!isFileDrag(event)) return
    // Without this the browser opens the dropped file.
    event.preventDefault()
    if (disabled) event.dataTransfer.dropEffect = 'none'
    else setDragging(true)
  }

  const onDrop = (event: DragEvent<HTMLDivElement>): void => {
    if (!isFileDrag(event)) return
    event.preventDefault()
    setDragging(false)
    take(Array.from(event.dataTransfer.files))
  }

  const removeAbout = (item: ComposerAbout): void => {
    item.onRemove()
    // The pressed button goes with its chip.
    area.current?.focus()
  }

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>): void => {
    // An IME's confirming Enter: `isComposing`, and 229 where Safari ends composition first.
    if (event.nativeEvent.isComposing || event.keyCode === 229) return
    if (open) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault()
        if (options.length === 0) return
        const step = event.key === 'ArrowDown' ? 1 : -1
        setActive((highlighted + step + options.length) % options.length)
        return
      }
      if ((event.key === 'Enter' || event.key === 'Tab') && !event.shiftKey) {
        const option = options[highlighted]
        if (option !== undefined) {
          event.preventDefault()
          pick(option)
          return
        }
        if (event.key === 'Tab') return
        // A half-typed mention is not sent while its options are still on the way.
        if (list.status === 'loading') {
          event.preventDefault()
          return
        }
      }
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        setDismissed(query.start)
        return
      }
    }
    const last = about.at(-1)
    // A held Backspace that empties the text stops there.
    if (event.key === 'Backspace' && !event.repeat && draft.text === '' && last !== undefined) {
      event.preventDefault()
      last.onRemove()
      return
    }
    if (event.key !== 'Enter' || event.shiftKey || event.altKey || event.metaKey || event.ctrlKey) {
      return
    }
    event.preventDefault()
    send()
  }

  const openMention = (): void => {
    const el = area.current
    if (el === null) return
    const at = el.selectionStart
    const before = draft.text.slice(0, at)
    const insert = before === '' || /\s$/.test(before) ? '@' : ' @'
    const text = `${before}${insert}${draft.text.slice(el.selectionEnd)}`
    edit(text, at + insert.length)
    nextCaret.current = at + insert.length
    // Before the list opens: focus arriving in the box afterwards closes it as a focus-out.
    el.focus()
  }

  const anchor = {
    getBoundingClientRect: (): DOMRect =>
      area.current === null || query === undefined
        ? new DOMRect()
        : caretRect(area.current, query.start),
  }
  const optionId = (at: number): string => `${listId}-${at}`
  const hasFiles = fileRules !== undefined
  const hasAdd = (add !== undefined && add.length > 0) || hasFiles

  const box = (
    <div
      data-slot="composer"
      data-status={status}
      data-folded={folded ? '' : undefined}
      data-dragging={dragging ? '' : undefined}
      // Seen here first, popups included: the document listeners then know the event was the box's.
      onClickCapture={mark}
      onFocusCapture={mark}
      onPaste={onPaste}
      onDragEnter={onDragOver}
      onDragOver={onDragOver}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false)
      }}
      onDrop={onDrop}
      className={cn(
        // The box draws the one ring of its text box, as a combobox draws the ring of its input.
        'rounded-card border border-border bg-field has-[>textarea:focus-visible]:outline-2 has-[>textarea:focus-visible]:outline-offset-2 has-[>textarea:focus-visible]:outline-brand has-[>textarea:focus-visible]:outline-solid data-dragging:border-brand data-dragging:bg-accent',
        folded ? 'flex min-h-12 items-center gap-1 px-2.5' : 'flex flex-col gap-2 p-2.5',
        // The narrow box drops the pickers at rest and their prefixes.
        collapse && '@container',
        disabled && 'opacity-50',
        waiting === undefined && className,
      )}
    >
      {about.length > 0 && (
        <ul
          data-slot="composer-about"
          aria-label={t('ai.composerAbout')}
          className="flex flex-wrap gap-1.5"
        >
          {about.map((item) => (
            <li key={item.id} className={CHIP}>
              <span className="min-w-0 truncate">{item.label}</span>
              <Button
                variant="ghost"
                size="sm"
                shape="icon"
                disabled={disabled}
                aria-label={`${t('ai.composerRemoveFile')} ${item.label}`}
                onClick={() => removeAbout(item)}
              >
                <CloseGlyph />
              </Button>
            </li>
          ))}
        </ul>
      )}
      {chips.length > 0 && (
        <ul
          data-slot="composer-files"
          aria-label={t('ai.composerFiles')}
          className="flex flex-wrap gap-1.5"
        >
          {chips.map((file, at) => (
            <li
              key={file.id}
              data-state={file.status ?? 'ready'}
              className={cn(
                CHIP,
                attached && 'max-w-72 data-[state=failed]:border-bad',
                file.preview && 'h-10 pl-1',
              )}
            >
              {file.preview ? (
                <Photo
                  src={file.preview}
                  alt=""
                  loading="eager"
                  fallback={<FileGlyph />}
                  className="size-8 shrink-0 rounded-chip"
                  onFail={() => fileRules?.onPreviewError?.(file.id)}
                />
              ) : (
                <FileGlyph />
              )}
              <span className="min-w-0 truncate">{file.name}</span>
              {file.status === 'uploading' && (
                <span className="shrink-0 text-muted-foreground">{t('ai.composerUploading')}</span>
              )}
              {file.status === 'failed' && (
                <span className="shrink-0 text-bad">{t('ai.composerFailed')}</span>
              )}
              {file.status === 'failed' && fileRules?.onRetry !== undefined && (
                <Button
                  variant="ghost"
                  size="sm"
                  shape="icon"
                  disabled={disabled}
                  aria-label={`${fileText('common.retry')} ${file.name}`}
                  onClick={() => {
                    fileRules.onRetry?.(file.id)
                    area.current?.focus()
                  }}
                >
                  <RegenerateGlyph />
                </Button>
              )}
              <Button
                variant="ghost"
                size="sm"
                shape="icon"
                disabled={disabled}
                aria-label={`${t('ai.composerRemoveFile')} ${file.name}`}
                onClick={() => removeFile(file.id, at)}
              >
                <CloseGlyph />
              </Button>
            </li>
          ))}
        </ul>
      )}
      {fileRules !== undefined && (
        // Always mounted: a live region that appears with its text is not announced.
        <output
          data-slot="composer-refused"
          className={notices.length === 0 ? 'sr-only' : 'flex flex-col px-1 text-xs text-bad'}
        >
          {notices.map((message) => (
            <span key={message}>{message}</span>
          ))}
        </output>
      )}
      <textarea
        ref={area}
        data-slot="composer-input"
        aria-label={label}
        aria-autocomplete={mentions === undefined ? undefined : 'list'}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open && highlighted >= 0 ? optionId(highlighted) : undefined}
        rows={1}
        value={draft.text}
        placeholder={placeholder}
        disabled={disabled}
        onChange={({ currentTarget: el }) => edit(el.value, el.selectionStart, el.selectionEnd)}
        onSelect={(event) => setCaret(event.currentTarget.selectionStart)}
        onFocus={engage}
        onKeyDown={onKeyDown}
        className={cn(
          'block max-h-50 resize-none bg-transparent px-1 text-sm leading-6 text-foreground outline-none placeholder:text-faint',
          folded
            ? // The box keeps no padding above or below it: the line's own padding takes the tap.
              'h-11 min-w-0 flex-1 overflow-hidden whitespace-nowrap py-2.5'
            : cn('field-sizing-content w-full overflow-y-auto', tall ? 'min-h-18' : 'min-h-12'),
        )}
      />
      <div
        data-slot="composer-footer"
        className={folded ? 'contents' : 'flex min-h-8 items-center gap-1'}
      >
        <span
          className={
            folded && (hasAdd || mentions !== undefined) ? 'order-first flex gap-1' : 'contents'
          }
        >
          {hasAdd && (
            <AddMenu
              items={add ?? []}
              files={fileRules}
              attached={files}
              onFiles={(next) => {
                if (attached !== undefined) return take(next)
                setRefused([])
                setFiles(next)
              }}
            />
          )}
          {mentions !== undefined && (
            <Button
              variant="ghost"
              shape="icon"
              aria-label={t('ai.composerMention')}
              disabled={disabled}
              onClick={openMention}
            >
              <AtGlyph />
            </Button>
          )}
        </span>
        {!trailing && model !== undefined && <ModelPicker {...model} />}
        <span className={folded ? 'contents' : 'ml-auto'} />
        <span className={folded ? 'flex min-w-0 items-center gap-1' : 'contents'}>
          {chooses && (
            <span className={folded ? 'hidden @regular:contents' : 'contents'}>
              {own}
              {pickers?.map((picker) => (
                <ChoiceCombobox
                  key={picker['aria-label']}
                  {...picker}
                  disabled={disabled}
                  className="min-w-0 shrink"
                  searchLabel={fileText('common.search')}
                />
              ))}
            </span>
          )}
          {trailing && model !== undefined && (
            <ModelPicker {...model} className={cn('min-w-0 shrink', model.className)} />
          )}
          {busy ? (
            <Button
              variant="secondary"
              shape="icon"
              aria-label={t('ai.composerStop')}
              onClick={() => onStop?.()}
            >
              <StopGlyph />
            </Button>
          ) : (
            <Button
              variant="primary"
              shape="icon"
              aria-label={t('ai.composerSend')}
              disabled={!sendable}
              onClick={send}
            >
              <SendGlyph />
            </Button>
          )}
        </span>
      </div>
      {mentions !== undefined && (
        <Popover
          open={open}
          onOpenChange={(next) => {
            if (!next && query !== undefined) setDismissed(query.start)
          }}
        >
          <PopoverContent
            aria-label={t('ai.mentions')}
            anchor={anchor}
            side="top"
            align="start"
            initialFocus={false}
            finalFocus={false}
            className="w-64 p-1"
          >
            <MentionRows
              id={listId}
              rows={list.rows}
              status={list.status}
              error={list.error}
              highlighted={highlighted}
              optionId={optionId}
              onHighlight={setActive}
              onPick={pick}
            />
          </PopoverContent>
        </Popover>
      )}
    </div>
  )

  // The wrapper is always there, so a line that comes or goes never remounts the box under the caret.
  return (
    <div
      data-slot="composer-frame"
      className={waiting === undefined ? 'contents' : cn('flex flex-col gap-1', className)}
    >
      {waiting !== undefined && (
        <div
          data-slot="composer-waiting"
          className="flex min-h-8 items-center gap-2 px-2.5 text-xs text-muted-foreground"
        >
          <ClockGlyph />
          <span className="min-w-0 truncate">{waiting.label}</span>
          {waiting.action !== undefined && (
            <Button variant="ghost" size="sm" className="ml-auto" onClick={waiting.action.onSelect}>
              {waiting.action.label}
            </Button>
          )}
        </div>
      )}
      {box}
    </div>
  )
}

/**
 * Whether a collapsing box is in use: from the focus of its text box until a press or a focus
 * elsewhere. Not `:focus-within`: a press on a picker would fold the box under the pointer, a popup
 * holds the focus outside the box, and Safari focuses no button. A focus that a press brings waits
 * for the click, so the page under the pointer never moves between press and release. A mouse press
 * ends at `pointerup`; a touch or pen press at its click, because its focus comes after `pointerup`.
 */
function useEngaged(collapse: boolean) {
  const [engaged, setEngaged] = useState(false)
  const own = useRef<Event | null>(null)
  useEffect(() => {
    if (!collapse || !engaged) return
    let pressed = false
    const down = (): void => {
      pressed = true
    }
    // A long press may get no click: its context menu or the next key ends it.
    const release = (): void => {
      pressed = false
    }
    const up = (event: PointerEvent): void => {
      if (event.pointerType === 'mouse') release()
    }
    const focus = (event: Event): void => {
      if (!pressed && event !== own.current) setEngaged(false)
    }
    const click = (event: Event): void => {
      if (event !== own.current) setEngaged(false)
    }
    document.addEventListener('pointerdown', down, true)
    document.addEventListener('pointerup', up, true)
    document.addEventListener('pointercancel', release, true)
    // key-listener: any key ends a pointer press, it runs no action
    document.addEventListener('keydown', release, true)
    document.addEventListener('click', release, true)
    document.addEventListener('contextmenu', release, true)
    document.addEventListener('focusin', focus)
    document.addEventListener('click', click)
    return () => {
      document.removeEventListener('pointerdown', down, true)
      document.removeEventListener('pointerup', up, true)
      document.removeEventListener('pointercancel', release, true)
      document.removeEventListener('keydown', release, true)
      document.removeEventListener('click', release, true)
      document.removeEventListener('contextmenu', release, true)
      document.removeEventListener('focusin', focus)
      document.removeEventListener('click', click)
    }
  }, [collapse, engaged])
  return {
    engaged,
    engage: (): void => setEngaged(true),
    mark: (event: { nativeEvent: Event }): void => {
      own.current = event.nativeEvent
    },
  }
}

function MentionRows<Value>({
  id,
  rows,
  status,
  error,
  highlighted,
  optionId,
  onHighlight,
  onPick,
}: {
  id: string
  rows: readonly ListRow<Value>[]
  status: 'ready' | 'loading' | 'error'
  error: unknown
  highlighted: number
  optionId: (at: number) => string
  onHighlight: (at: number) => void
  onPick: (option: ListOption<Value>) => void
}): ReactElement {
  const pickIndex = new Map<string, number>()
  for (const row of rows) {
    if (row.kind === 'option' && row.option.disabled !== true)
      pickIndex.set(row.key, pickIndex.size)
  }
  const body: ReactNode[] = rows.map((row) => {
    if (row.kind === 'header') {
      return (
        <div key={row.key} role="presentation" className={groupLabelVariants({ size: 'md' })}>
          {row.label}
        </div>
      )
    }
    if (row.kind !== 'option') return null
    const { option } = row
    const disabled = option.disabled === true
    const index = pickIndex.get(row.key) ?? -1
    return (
      // The keys live on the textarea (`aria-activedescendant`), so a row is never focused and
      // carries no key handler of its own (ARIA APG combobox).
      // oxlint-disable-next-line jsx-a11y/click-events-have-key-events -- the keys live on the textarea
      <div
        key={row.key}
        id={index >= 0 ? optionId(index) : undefined}
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- an activedescendant option, which a native option cannot be
        role="option"
        tabIndex={-1}
        aria-selected={index === highlighted}
        aria-disabled={disabled || undefined}
        data-highlighted={index === highlighted ? '' : undefined}
        data-disabled={disabled ? '' : undefined}
        className={optionRowVariants({ size: 'md' })}
        // The textarea keeps focus: a press on a row picks it without blurring the draft.
        onMouseDown={(event) => event.preventDefault()}
        onMouseMove={() => index >= 0 && index !== highlighted && onHighlight(index)}
        onClick={() => !disabled && onPick(option)}
      >
        <OptionRowBody option={option} size="md" />
      </div>
    )
  })
  return (
    <div data-slot="composer-mentions" className="flex max-h-96 flex-col overflow-y-auto">
      <ListStatusRow status={status} error={error} hasRows={rows.length > 0} size="md" />
      {/* oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- the popup of a textarea combobox, which a select or datalist cannot be */}
      <div id={id} role="listbox" className="flex flex-col">
        {body}
      </div>
    </div>
  )
}

function AddMenu({
  items,
  files,
  attached,
  onFiles,
}: {
  items: readonly ComposerAddItem[]
  files: ComposerFiles | undefined
  /** The files already attached: `FileUpload` checks the count and duplicates against them. */
  attached: readonly File[]
  onFiles: (files: readonly File[]) => void
}): ReactElement {
  const t = useMessages(ai)
  const [open, setOpen] = useState(false)
  // The app's list is not `File`s: the picker starts empty and `Composer` counts for itself.
  const controlled = files?.value !== undefined
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={<Button variant="ghost" shape="icon" aria-label={t('ai.composerAdd')} />}
      >
        <PlusGlyph />
      </PopoverTrigger>
      <PopoverContent
        aria-label={t('ai.composerAdd')}
        side="top"
        align="start"
        className="flex w-72 flex-col gap-1 p-1"
      >
        {items.map(({ id, label, icon: Icon, onSelect }) => (
          <Button
            key={id}
            variant="ghost"
            className="w-full justify-start"
            onClick={() => {
              setOpen(false)
              onSelect()
            }}
          >
            {Icon !== undefined && (
              <Icon className="size-icon shrink-0 text-muted-foreground" aria-hidden="true" />
            )}
            {label}
          </Button>
        ))}
        {files !== undefined && (
          <FileUpload
            aria-label={t('ai.composerAttach')}
            multiple
            value={controlled ? [] : attached}
            {...(files.accept !== undefined && { accept: files.accept })}
            {...(files.maxSize !== undefined && { maxSize: files.maxSize })}
            {...(!controlled && files.maxFiles !== undefined && { maxFiles: files.maxFiles })}
            onValueChange={(next) => {
              const added = next.length > (controlled ? 0 : attached.length)
              onFiles(next)
              if (added) setOpen(false)
            }}
          />
        )}
      </PopoverContent>
    </Popover>
  )
}
