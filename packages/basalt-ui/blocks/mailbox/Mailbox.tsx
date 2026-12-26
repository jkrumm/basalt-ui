import { notify, persisted, useFormat, useControl } from 'basalt-ui'
import { Composer } from 'basalt-ui/ai'
import { MailList, MailThread } from 'basalt-ui/cards'
import type { MailItem, MailMessage, QueryStateLike } from 'basalt-ui/cards'
import { FormRow, useFormDraft } from 'basalt-ui/controls'
import type { NavTarget } from 'basalt-ui'
import { useAppForm } from 'basalt-ui/form'
import { EmptyState, Page, PageBar, Peek, SplitPage, useQueue, useSizeClass } from 'basalt-ui/page'
import { Card } from 'basalt-ui/ui/card'
import { Skeleton } from 'basalt-ui/ui/skeleton'
import { defineControls, field } from 'basalt-ui/router'
import { useHotkey } from 'basalt-ui/shell'
import { BulkBar } from 'basalt-ui/table'
import { Button } from 'basalt-ui/ui/button'
import { EntityChip, EntityTitle } from 'basalt-ui/ui/entity'
import { Input } from 'basalt-ui/ui/input'
import { ScrollArea } from 'basalt-ui/ui/scroll-area'
import { RichTooltip } from 'basalt-ui/ui/tooltip'
import { VirtualList } from 'basalt-ui/ui/virtual-list'
import {
  Archive,
  Factory,
  FileText,
  Forward,
  Mail,
  MailOpen,
  Maximize2,
  Reply,
  Rows3,
  SquarePen,
  Star,
  Trash2,
} from 'lucide-react'
import { useRef, useState } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { z } from 'zod'
import { MAIL_FOLDERS } from './model'
import type {
  Attachment,
  Conversation,
  Draft,
  MailFolder,
  Message,
  Outgoing,
  Person,
} from './model'
import { MAILBOX_WORDS } from './words'
import type { MailboxWords } from './words'

/** The mail protocol's own subject prefixes: read by every mail client in any language. */
const REPLY_PREFIX = 'Re: '
const FORWARD_PREFIX = 'Fwd: '

/** The reader's loaded shape while the mailbox loads: the subject, the chips, three message rows. */
function ReaderSkeleton(): ReactElement {
  return (
    <div aria-busy="true" className="flex flex-col gap-4 p-6">
      <div className="flex flex-col gap-1">
        <div className="text-lg">
          <Skeleton className="w-96 max-w-full" />
        </div>
        <div className="text-xs">
          <Skeleton className="w-48" />
        </div>
      </div>
      <div className="flex gap-2 text-sm">
        <Skeleton className="w-40" />
        <Skeleton className="w-28" />
      </div>
      <Card>
        <div className="flex flex-col gap-4 p-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex flex-col gap-1">
              <div className="text-sm">
                <Skeleton className="w-40" />
              </div>
              <div className="text-xs">
                <Skeleton className="w-2/3" />
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  )
}

/** The folder, the search, the open conversation and the open composer live in the address. The route wires it. */
export const mailControls = defineControls({
  id: 'ref-mail',
  scope: 'page',
  fields: {
    folder: field.enum(MAIL_FOLDERS, 'inbox').labels(MAILBOX_WORDS.folders),
    search: field.string(''),
    mail: field.string('', { history: 'push' }),
    compose: field.enum(['none', 'new', 'reply', 'forward'], 'none'),
  },
})

type ComposeKind = 'new' | 'reply' | 'forward'

/**
 * Where a reply opens: under the thread, or on the record surface, where `Peek` remembers the
 * panel, the window or the page for the `compose` kind. A new mail always opens on the surface.
 */
const composerHome = persisted<'inline' | 'surface'>('ref-mail:composer', {
  version: 1,
  initial: 'inline',
  schema: z.enum(['inline', 'surface']),
})

const valuesOf = (w: MailboxWords['validation']) =>
  z.object({
    to: z.string().trim().min(1, w.recipient),
    cc: z.string(),
    subject: z.string().trim().min(1, w.subject),
    body: z.string(),
  })

/** A draft is any half-written mail: the checks of `Values` apply at send, never to what is kept. */
const DraftSchema = z.object({
  to: z.string(),
  cc: z.string(),
  subject: z.string(),
  body: z.string(),
})

type Patch = Partial<Pick<Conversation, 'unread' | 'starred' | 'folder'>> & { deleted?: boolean }

const latest = (c: Conversation): number => Date.parse(c.messages.at(-1)?.at ?? '')

/** The other party of a thread: the supplier contact, else whoever wrote last. */
const contactOf = (c: Conversation): Person | undefined =>
  c.messages.find((m) => m.from.org !== undefined)?.from ?? c.messages.at(-1)?.from

/** The first line of a body that says something: past the greeting. */
const snippetOf = (body: string): string =>
  body
    .split('\n')
    .map((line) => line.trim())
    .find((line) => line !== '' && !line.endsWith(',')) ?? ''

/** A message as the thread draws it, each file linked where the app serves it. */
const threadMessage = (m: Message, attachmentHref: (file: Attachment) => string): MailMessage => ({
  id: m.id,
  from: { name: m.from.name, address: m.from.address },
  to: m.to,
  at: Date.parse(m.at),
  body: m.body,
  preview: snippetOf(m.body),
  attachments: m.attachments.map((a) => ({ ...a, href: attachmentHref(a) })),
})

const quote = (m: Message | undefined, words: MailboxWords): string =>
  m === undefined ? '' : `\n\n${words.quoteLead(m.from.name)}\n${m.body.replace(/^/gm, '> ')}`

export type MailboxProps = {
  /** The conversations query state: its rows and its phase. */
  conversations: QueryStateLike & { data?: readonly Conversation[] | undefined }
  /** The reading time in ms, for the day groups and the times. */
  now: number
  /** The link to a supplier's record. */
  supplierHref: (supplierId: string) => NavTarget
  /** Hands a written mail to the transport. */
  onSend: (mail: Outgoing) => unknown
  /** Where an attached file opens. */
  attachmentHref: (file: Attachment) => string
  /** The words the page writes; the English default when none is passed. */
  words?: MailboxWords
}

/** To, Cc and Subject over the shared composer; the draft is kept on the device until it is sent or discarded. */
function ComposeForm({
  draftKey,
  start,
  onSend,
  onDone,
  lead,
  aside,
  words,
}: {
  draftKey: string
  start: Draft
  onSend: (mail: Outgoing) => unknown
  onDone: () => void
  lead?: ReactNode
  /** What sits under the form on the record surface: the message replied to, or contacts that fill To. */
  aside?: ((fillTo: (address: string) => void) => ReactNode) | undefined
  words: MailboxWords
}): ReactElement {
  const w = words.compose
  const schema = valuesOf(words.validation)
  // The first values only: a fresh object each render would read to the form as new defaults and wipe a restored draft.
  const [initial] = useState(start)
  // The files ride beside the form: a File is no form value, and a draft cannot keep one.
  const files = useRef<readonly File[]>([])
  const form = useAppForm({
    defaultValues: initial,
    onSubmit: async ({ value }) => {
      await onSend({ ...value, attachments: files.current })
      onDone()
    },
  })
  const draft = useFormDraft(form, { key: draftKey, version: 1, owner: null, schema: DraftSchema })
  return (
    <div data-shot="composer" className="flex flex-col gap-3">
      {lead}
      <form.AppForm>
        <form.Form>
          <FormRow>
            <form.AppField name="to" validators={{ onBlur: schema.shape.to }}>
              {(f) => (
                <f.FormField label={w.to} required>
                  {(bind) => <Input {...bind} type="email" multiple autoComplete="email" />}
                </f.FormField>
              )}
            </form.AppField>
            <form.AppField name="cc">
              {(f) => (
                <f.FormField label={w.cc}>
                  {(bind) => <Input {...bind} type="email" multiple autoComplete="email" />}
                </f.FormField>
              )}
            </form.AppField>
          </FormRow>
          <form.AppField name="subject" validators={{ onBlur: schema.shape.subject }}>
            {(f) => (
              <f.FormField label={w.subject} required>
                {(bind) => <Input {...bind} autoComplete="off" />}
              </f.FormField>
            )}
          </form.AppField>
        </form.Form>
      </form.AppForm>
      {/* The composer keeps its own text; its input event carries the text into the form, so the draft holds it. */}
      <div
        onInput={(event) => {
          if (event.target instanceof HTMLTextAreaElement)
            form.setFieldValue('body', event.target.value)
        }}
      >
        <Composer
          key={draft.status}
          aria-label={w.message}
          placeholder={w.placeholder}
          defaultValue={form.state.values.body}
          files={{ accept: '.pdf,.xlsx,.csv,image/*', maxSize: 20_000_000, maxFiles: 5 }}
          onSend={async ({ text, files: attached }) => {
            files.current = attached
            form.setFieldValue('body', text)
            await form.handleSubmit()
            if (!form.state.isSubmitSuccessful) throw new Error(w.incomplete)
          }}
        />
      </div>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-muted-foreground">
          {draft.status === 'restored' ? w.draftRestored : w.draftKept}
        </span>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            draft.clear()
            onDone()
          }}
        >
          {w.discard}
        </Button>
      </div>
      {aside?.((address) => form.setFieldValue('to', address))}
    </div>
  )
}

/** One conversation in the reader: its subject and actions, the supplier and the order, the thread and the reply. */
function Reader({
  conversation: c,
  supplierHref,
  attachmentHref,
  onPatch,
  onArchive,
  onDelete,
  reply,
  words,
}: {
  conversation: Conversation
  supplierHref: (supplierId: string) => NavTarget
  attachmentHref: (file: Attachment) => string
  onPatch: (patch: Patch) => void
  onArchive: () => void
  onDelete: () => void
  reply: ReactNode
  words: MailboxWords
}): ReactElement {
  const people = [...new Set(c.messages.map((m) => m.from.name))].join(', ')
  const count = c.messages.length
  return (
    <div className="grid min-h-0 flex-1 grid-rows-1">
      <ScrollArea aria-label={words.reader.subtitle(people, count)}>
        <div data-shot="reader" className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-6 py-5">
          <EntityTitle
            size="lg"
            level={2}
            title={c.subject}
            subtitle={words.reader.subtitle(people, count)}
          />
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex min-w-0 flex-1 basis-64 flex-wrap gap-2">
              <EntityChip
                label={c.supplier}
                href={supplierHref(c.supplierId)}
                avatar={{ shape: 'object', icon: Factory }}
              />
              {c.order !== undefined && (
                <EntityChip label={c.order} avatar={{ shape: 'object', icon: FileText }} />
              )}
            </div>
            <div className="flex shrink-0 gap-0.5">
              <RichTooltip
                title={words.reader.archive}
                {...(c.folder !== 'archive' && { shortcut: 'E' })}
              >
                <Button
                  variant="ghost"
                  size="sm"
                  shape="icon"
                  aria-label={words.reader.archive}
                  onClick={onArchive}
                >
                  <Archive aria-hidden="true" />
                </Button>
              </RichTooltip>
              <Button
                variant="ghost"
                size="sm"
                shape="icon"
                aria-label={words.reader.markUnread}
                onClick={() => onPatch({ unread: true })}
              >
                <Mail aria-hidden="true" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                shape="icon"
                aria-label={c.starred ? words.reader.removeStar : words.reader.star}
                aria-pressed={c.starred}
                onClick={() => onPatch({ starred: !c.starred })}
              >
                <Star aria-hidden="true" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                shape="icon"
                aria-label={words.reader.delete}
                onClick={onDelete}
              >
                <Trash2 aria-hidden="true" />
              </Button>
            </div>
          </div>
          <MailThread
            key={c.id}
            label={c.subject}
            messages={c.messages.map((m) => threadMessage(m, attachmentHref))}
            reply={reply}
          />
        </div>
      </ScrollArea>
    </div>
  )
}

/**
 * The reference mailbox: supplier correspondence about purchase orders. Folders as counted tabs, a
 * list of mail under day groups beside a reader the reader can widen, a thread whose latest message
 * is open, and a composer that opens under the thread, as a side panel, a window or the page.
 */
export function Mailbox({
  conversations: query,
  now,
  supplierHref,
  onSend,
  attachmentHref,
  words = MAILBOX_WORDS,
}: MailboxProps): ReactElement {
  const values = mailControls.useValues()
  const { mail, compose: composeField } = mailControls.field
  const folderLabel = words.folders[values.folder]
  const f = useFormat()
  const compact = useSizeClass() === 'compact'
  const [home, setHome] = useControl(composerHome)
  const [selected, setSelected] = useState<readonly string[]>([])
  const [patches, setPatches] = useState<Readonly<Record<string, Patch>>>({})
  const patch = (ids: readonly string[], next: Patch): void =>
    setPatches((before) => ({
      ...before,
      ...Object.fromEntries(ids.map((id) => [id, { ...before[id], ...next }])),
    }))

  const all = (query.data ?? [])
    .map((c) => ({ ...c, ...patches[c.id] }))
    .filter((c) => c.deleted !== true)
  const needle = values.search.trim().toLowerCase()
  const inFolder = (c: Conversation): boolean =>
    values.folder === 'starred' ? c.starred && c.folder !== 'archive' : c.folder === values.folder
  const found = all
    .filter(
      (c) =>
        needle === '' ||
        c.subject.toLowerCase().includes(needle) ||
        c.supplier.toLowerCase().includes(needle) ||
        (c.order ?? '').toLowerCase().includes(needle) ||
        c.messages.some((m) => m.from.name.toLowerCase().includes(needle)),
    )
    .toSorted((a, b) => latest(b) - latest(a))
  const shown = found.filter(inFolder)
  const open = all.find((c) => c.id === values.mail)
  const contacts = [
    ...new Map(
      all
        .flatMap((c) => c.messages.map((m) => m.from))
        .filter((p) => p.org !== undefined)
        .map((p) => [p.address, p]),
    ).values(),
  ]
  const count = (folder: MailFolder): number =>
    all.filter((c) => c.folder === folder && c.unread).length

  const items: MailItem[] = shown.map((c) => {
    const last = c.messages.at(-1)
    const contact = contactOf(c)
    return {
      id: c.id,
      from: {
        name: contact?.name ?? c.supplier,
        org: { name: c.supplier, icon: Factory },
      },
      subject: c.subject,
      snippet: snippetOf(last?.body ?? ''),
      at: latest(c),
      unread: c.unread,
      starred: c.starred,
      count: c.messages.length,
      attachments: c.messages.some((m) => m.attachments.length > 0),
      ...(c.order !== undefined && {
        entity: {
          label: c.order,
          href: supplierHref(c.supplierId),
          avatar: { shape: 'object' as const, icon: FileText },
        },
      }),
    }
  })

  // A reply or a forward needs the conversation it answers: with none open (a stale link) nothing opens.
  const kind: ComposeKind | null =
    values.compose === 'none' ||
    query.data === undefined ||
    (values.compose !== 'new' && open === undefined)
      ? null
      : values.compose
  const other = open === undefined ? undefined : contactOf(open)
  const bare = open?.subject.replace(/^(Re|Fwd): /, '') ?? ''
  const start: Draft =
    kind === 'reply'
      ? { to: other?.address ?? '', cc: '', subject: `${REPLY_PREFIX}${bare}`, body: '' }
      : kind === 'forward'
        ? {
            to: '',
            cc: '',
            subject: `${FORWARD_PREFIX}${bare}`,
            body: quote(open?.messages.at(-1), words),
          }
        : { to: '', cc: '', subject: '', body: '' }
  const draftKey = `ref-mail:${kind ?? 'none'}:${kind === 'new' ? 'new' : (open?.id ?? '')}`
  const inline = kind !== null && kind !== 'new' && home === 'inline' && !compact
  const close = (): void => composeField.clear()

  const openMail = (id: string): void => {
    patch([id], { unread: false })
    if (id !== open?.id) composeField.clear()
    mail.choose(id)
  }
  useQueue({
    // Unstarring has no Undo, so the open conversation keeps its place in Starred until the reader moves on.
    ids:
      query.data &&
      found
        .filter(
          (c) =>
            inFolder(c) ||
            (values.folder === 'starred' && c.id === values.mail && c.folder !== 'archive'),
        )
        .map((c) => c.id),
    open: values.mail === '' ? null : values.mail,
    onOpen: (id) => (id === null ? mail.clear() : openMail(id)),
    view: `${values.folder}\n${needle}`,
  })

  /** Archive and delete, from the reader, a row or the bulk bar: each one says what happened and offers Undo. */
  const lastToast = useRef<string | null>(null)
  const act = (ids: readonly string[], kind: 'archive' | 'delete'): void => {
    const moved = all
      .filter((c) => ids.includes(c.id) && (kind === 'delete' || c.folder !== 'archive'))
      .map((c) => c.id)
    if (moved.length === 0) return
    const before = patches
    const reopen = moved.includes(values.mail) ? values.mail : null
    patch(moved, kind === 'delete' ? { deleted: true } : { folder: 'archive' })
    const done =
      kind === 'delete' ? words.toast.deleted(moved.length) : words.toast.archived(moved.length)
    lastToast.current = notify('success', {
      // A phone has no Z key to name.
      message: compact ? done : `${done} ${words.toast.undoKey}`,
      undo: {
        revert: () => {
          setPatches((now) => ({
            ...now,
            ...Object.fromEntries(
              moved.map((id) => {
                // Only what the act changed goes back: a star set since stays.
                const { folder: _folder, deleted: _deleted, ...rest } = now[id] ?? {}
                const { folder, deleted } = before[id] ?? {}
                return [id, { ...rest, ...(folder && { folder }), ...(deleted && { deleted }) }]
              }),
            ),
          }))
          if (reopen !== null) mail.choose(reopen)
        },
      },
    })
  }
  useHotkey(
    'E',
    () => {
      if (open !== undefined) act([open.id], 'archive')
    },
    {
      enabled: open !== undefined && open.folder !== 'archive' && kind === null,
      meta: { name: words.reader.archive },
    },
  )
  useHotkey(
    'Z',
    () => {
      if (lastToast.current !== null) notify.undo(lastToast.current)
    },
    { enabled: kind === null, meta: { name: words.toast.undo } },
  )

  const reply = inline ? (
    <ComposeForm
      key={draftKey}
      draftKey={draftKey}
      start={start}
      onSend={onSend}
      onDone={close}
      words={words}
      lead={
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-medium">
            {kind === 'reply' ? words.compose.replyTo(other?.name ?? '') : words.compose.forward}
          </span>
          <Button variant="ghost" size="sm" onClick={() => setHome('surface')}>
            <Maximize2 aria-hidden="true" />
            {words.compose.popOut}
          </Button>
        </div>
      }
    />
  ) : (
    <div className="flex flex-wrap gap-2">
      <Button variant="secondary" size="sm" onClick={() => composeField.choose('reply')}>
        <Reply aria-hidden="true" />
        {words.compose.reply}
      </Button>
      <Button variant="secondary" size="sm" onClick={() => composeField.choose('forward')}>
        <Forward aria-hidden="true" />
        {words.compose.forward}
      </Button>
    </div>
  )

  return (
    <Page area="ref-mail" fill>
      <PageBar
        tabs={{
          state: mailControls.field.folder,
          label: words.folderTabs,
          labels: words.folders,
          badges:
            query.data === undefined
              ? {}
              : {
                  inbox: { count: count('inbox') },
                  starred: { count: all.filter((c) => c.starred && c.folder !== 'archive').length },
                },
        }}
        search={{
          state: mailControls.field.search,
          label: words.search.label,
          placeholder: words.search.placeholder,
        }}
        actions={[
          {
            id: 'new',
            label: words.newEmail,
            icon: SquarePen,
            primary: true,
            onClick: () => composeField.choose('new'),
          },
        ]}
      />
      <div data-shot="mailbox" className="flex min-h-0 flex-1 flex-col">
        <SplitPage
          selected={mail.useIsSet() && open !== undefined}
          onBack={mail.clear}
          backLabel={folderLabel}
          scroll="panes"
          resize={{ id: 'ref-mail', initial: 440, min: 320, max: 640 }}
          list={() => (
            <MailList
              label={folderLabel}
              items={items}
              now={now}
              phase={query}
              {...(items.length === 0 &&
                (needle === ''
                  ? {
                      empty: {
                        cause: words.list.nothingIn(folderLabel),
                        action: {
                          label: words.newEmail,
                          onClick: () => composeField.choose('new'),
                        },
                      },
                    }
                  : {
                      empty: {
                        cause: words.list.noMatch(values.search),
                        filtered: { reset: () => mailControls.field.search.clear() },
                      },
                    }))}
              active={open?.id ?? null}
              onActiveChange={openMail}
              selected={selected}
              onSelectedChange={setSelected}
              virtual={VirtualList}
              onStar={(item, starred) => patch([item.id], { starred })}
              actions={[
                {
                  id: 'archive',
                  label: words.bulk.archive,
                  icon: Archive,
                  run: (item) => act([item.id], 'archive'),
                },
                {
                  id: 'unread',
                  label: words.bulk.markUnread,
                  icon: Mail,
                  run: (item) => patch([item.id], { unread: true }),
                },
              ]}
              bulk={
                <BulkBar
                  count={selected.length}
                  onClear={() => setSelected([])}
                  actions={[
                    {
                      id: 'archive',
                      label: words.bulk.archive,
                      icon: Archive,
                      run: () => {
                        act(selected, 'archive')
                        setSelected([])
                      },
                    },
                    {
                      id: 'read',
                      label: words.bulk.markRead,
                      icon: MailOpen,
                      run: () => patch(selected, { unread: false }),
                    },
                    {
                      id: 'delete',
                      label: words.bulk.delete,
                      icon: Trash2,
                      destructive: true,
                      run: () => {
                        act(selected, 'delete')
                        setSelected([])
                      },
                    },
                  ]}
                />
              }
            />
          )}
          detail={() =>
            query.data === undefined ? (
              query.isError ? (
                <p className="m-auto max-w-80 p-4 text-center text-sm text-muted-foreground">
                  {words.inboxDidNotLoad}
                </p>
              ) : (
                <ReaderSkeleton />
              )
            ) : items.length === 0 ? (
              <p className="m-auto p-4 text-sm text-muted-foreground">{words.nothingToRead}</p>
            ) : open === undefined ? (
              <div className="flex flex-1 items-center justify-center">
                <EmptyState
                  tier="section"
                  icon={Mail}
                  cause={words.unreadInInbox(f.number(count('inbox')))}
                />
              </div>
            ) : (
              <Reader
                conversation={open}
                supplierHref={supplierHref}
                attachmentHref={attachmentHref}
                onPatch={(next) => patch([open.id], next)}
                onArchive={() => act([open.id], 'archive')}
                onDelete={() => act([open.id], 'delete')}
                reply={reply}
                words={words}
              />
            )
          }
        />
      </div>
      {kind !== null && !inline && (
        <Peek
          kind="compose"
          defaultPresent="window"
          title={kind === 'new' ? words.newEmail : start.subject}
          icon={SquarePen}
          onClose={close}
          {...(kind !== 'new' &&
            !compact && {
              actions: [
                {
                  id: 'inline',
                  label: words.compose.replyUnderThread,
                  icon: Rows3,
                  onClick: () => setHome('inline'),
                },
              ],
            })}
        >
          <ComposeForm
            key={draftKey}
            draftKey={draftKey}
            start={start}
            onSend={onSend}
            onDone={close}
            words={words}
            aside={(fillTo) => {
              if (kind !== 'new' && open !== undefined) {
                return (
                  <div className="flex flex-col gap-4">
                    {open.messages.toReversed().map((m) => (
                      <figure
                        key={m.id}
                        className="m-0 flex flex-col gap-2 border-s-2 border-border ps-3"
                      >
                        <figcaption className="text-xs text-muted-foreground">
                          {words.compose.wroteOn(m.from.name, f.date(Date.parse(m.at), 'day'))}
                        </figcaption>
                        <blockquote className="m-0 text-sm whitespace-pre-line text-muted-foreground">
                          {m.body}
                        </blockquote>
                      </figure>
                    ))}
                  </div>
                )
              }
              if (contacts.length === 0) return null
              return (
                <div className="flex flex-col gap-2">
                  <span className="text-xs text-muted-foreground">
                    {words.compose.supplierContacts}
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {contacts.map((p) => (
                      <Button
                        key={p.address}
                        variant="ghost"
                        size="sm"
                        onClick={() => fillTo(p.address)}
                      >
                        <Factory aria-hidden="true" />
                        {[p.name, p.org ?? ''].join(', ')}
                      </Button>
                    ))}
                  </div>
                </div>
              )
            }}
          />
        </Peek>
      )}
    </Page>
  )
}
