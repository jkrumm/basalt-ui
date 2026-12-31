---
name: SLOTS
use when: 'a test or a browser-lane assertion selects a part, or checks that a module renders the parts it declares'
never when: 'the selector should be a role or an accessible name (prefer `getByRole`), or the code runs in an app bundle'
instead: [quality]
subpath: basalt-ui/testing
peers: ['@axe-core/playwright']
slots: []
---

# SLOTS

Every `data-slot` each `basalt-ui/ui/*` module renders, keyed by module name: the selectors a
test uses instead of class names. It is the table `src/ui/slots.ts` generates, re-exported by
value (the same object, never a copy), so a new part shows up here with no edit.

## Signature

```ts
SLOTS: { full key list below }
  accordion,
  alert,
  avatar,
  badge,
  belt,
  button,
  calendar,
  card,
  change-mark,
  checkbox-matrix,
  checkbox,
  choice-card,
  collapsible,
  combobox,
  confirm-dialog,
  context-menu,
  control-group,
  copy-button,
  date-picker,
  dialog,
  document-list,
  document-tabs,
  entity,
  field,
  file-upload,
  info-hint,
  input,
  kbd,
  lightbox,
  menu,
  meter,
  native-select,
  num,
  number-field,
  one-time-code,
  password-input,
  photo,
  popover,
  progress,
  quick-picks,
  radio-group,
  remote-pad,
  resizable,
  scroll-area,
  segmented,
  select,
  separator,
  sheet,
  skeleton,
  slider,
  smart-input,
  sortable-list,
  status,
  suggest-input,
  swatch-picker,
  switch,
  table,
  tabs,
  tag-input,
  textarea,
  toast,
  toolbar,
  tooltip,
  tree,
  virtual-list,
```

## Example

```tsx
document.querySelector(`[data-slot="${SLOTS.dialog[1]}"]`) // the dialog's content part
```
