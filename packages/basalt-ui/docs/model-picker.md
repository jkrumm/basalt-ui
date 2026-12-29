---
name: ModelPicker
use when: 'a person picks the model, or several to compare, that answers a prompt; it sits in the Composer''s footer through `model`'
never when: 'the choice is no model (use Select or Combobox from basalt-ui/ui)'
instead: [Select, Combobox]
subpath: basalt-ui/ai
peers: []
slots: [model-picker-count, model-picker-note, model-picker-proposed]
---

# ModelPicker

A model picker: a quiet trigger naming the choice, a popup with a search, the models in their
groups with a check, and with `multiple` a footer counting the choice ("3 models selected"). Each
row draws the option's name and its `description`; `proposed` marks one and `note` sits at the
foot. With `effort` it is one menu of the models and how long they think, and the trigger reads
"Opus, medium".

## Signature

```ts
ModelPicker(props: ModelPickerProps): ReactElement
  // either rank, multiple or effort
  aria-label: string
  placeholder?: string  // Shown in the trigger while nothing is chosen
  disabled?: boolean
  proposed?: ModelProposal  // Marks one model as the proposed one
  note?: string  // One line under the list: what a change of choice does
  className?: string  // Layout only (`ml-auto`)
  multiple?: false | true
  value?: string | null | readonly string[]
  defaultValue?: string | null | readonly string[]
  onValueChange?: (value: string | null) => void | (value: string[]) => void
  options: ListSource<string> | ListItems<string>  // The models as options, grouped by provider or family (`{ label, options }`), or a loader
  rank?: RankFn<ListOption<string>>  // Orders and filters the models for the search text
  effort?: ModelEffort  // A second choice in the same popup, named in the trigger beside the model
```

`ModelPickerProps` import from `basalt-ui/ai`: `import type { ModelPickerProps } from 'basalt-ui/ai'`.

## Example

```tsx
<ModelPicker
  aria-label="Model"
  options={[{ value: 'opus', label: 'Opus', description: 'Plans and hard causes' }]}
  value={model}
  onValueChange={setModel}
  effort={{ label: 'How long it thinks', options: efforts, value: effort, onValueChange: setEffort }}
  proposed={{ value: 'opus', label: 'Proposed' }}
  note="From your next message on"
/>
```
