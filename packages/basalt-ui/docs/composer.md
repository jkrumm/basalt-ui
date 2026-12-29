---
name: Composer
use when: 'a person writes a message that is sent: a chat prompt, a reply, a mail body'
never when: 'the text is a field of a form that saves with the form (use Textarea), or a search box (use Input)'
instead: [Textarea, Input]
subpath: basalt-ui/ai
peers: []
slots: [composer, composer-about, composer-choices, composer-files, composer-footer, composer-frame, composer-input, composer-mentions, composer-refused, composer-waiting]
---

# Composer

A message box: a growing textarea over a footer of add, mention, model and send. With `collapse`
it rests on one line until it is focused or holds something; `pickers` adds other choices beside
the model, `choices` takes the app's own control for one of several, and `waiting` a line over the box. Text, mentions
and files come back to `onSend` as data. With `files.value` the app keeps the file list instead,
takes new files through `onFiles` (with `onRemove` and `onRetry`), and `onSend`'s `files` is empty.
An entry's `preview` URL is drawn as a thumbnail; `onPreviewError` names one that did not load.

## Signature

```ts
Composer<Value = unknown>({ "aria-label": label, onSend, status, onStop, placeholder, defaultValue, onDraftChange, about, tall, collapse, pickers, choices, waiting, mentions, add, files: fileRules, model, disabled, className, }: ComposerProps<Value>): ReactElement
  aria-label: string
  onSend: (message: ComposerMessage<Value>) => unknown  // Sends the message
  status?: ComposerStatus  // `useChat`'s status; `submitted` and `streaming` turn send into stop
  onStop?: () => void  // `useChat`'s `stop`
  placeholder?: string
  defaultValue?: string  // The draft at mount
  onDraftChange?: (text: string) => void  // The draft after every change, so a box that remounts reads the latest; throttle a slow write in the app
  about?: readonly ComposerAbout[]  // What the message is about, as chips above the text; they come back in `onSend`
  tall?: boolean  // Starts the box three lines high instead of two, for a message that invites long text
  collapse?: boolean  // Rests on one line of 48 px and opens on focus or with anything in it (text, a file, a chip), for a box docked under a page
  choices?: ReactNode  // The app's own control at the foot before the model, for a choice `pickers` cannot make: several at once, a word per row, a footer act (`Combobox` with `trigger="button"`)
  pickers?: readonly ComposerPicker[]  // Choices at the foot before the model, as "For Argo"
  waiting?: ComposerWaiting  // A line over the box: what the chat waits for, with one act
  mentions?: ComposerMentions<Value>  // Turns on `@` mentions over these options
  add?: readonly ComposerAddItem[]  // The add menu's entries
  files?: ComposerFiles  // Turns on attachments (add menu, paste, drop); with `value`, `onRemove` and `onRetry` the app keeps the list
  model?: ModelPickerProps  // A model picker in the footer
  disabled?: boolean
  className?: string  // Layout only (`w-full`, `max-w-3xl`)
```

`ComposerFiles`, `ComposerMessage`, `ComposerProps`, `ComposerStatus`, `ModelPickerProps` import from `basalt-ui/ai`: `import type { ComposerFiles, ComposerMessage, ComposerProps, ComposerStatus, ModelPickerProps } from 'basalt-ui/ai'`.

## Example

```tsx
const { status, stop, sendMessage } = useChat({ chat })
<Composer
  key={chat.id}
  aria-label="Message"
  status={status}
  onStop={stop}
  defaultValue={drafts.read(chat.id)}
  onDraftChange={(text) => drafts.write(chat.id, text)}
  about={picked.map((f) => ({ id: f.id, label: f.name, onRemove: () => unpick(f.id) }))}
  files={{ accept: 'image/*', maxSize: 5_000_000 }}
  tall
  onSend={async ({ text, files, about }) => {
    await sendMessage({ text, metadata: { about: about.map((a) => a.id) } })
    clearPicked() // only once it went: a failed send keeps the chips beside the text
  }}
/>
```
