---
name: optimistic-list
use-when: a list adds and removes a row at once, and the delete undoes itself from its toast
---

Both mutations share the `tags` key and run in order; a refused save restores the list.
The row leaves at once. The toast follows when the server accepts the delete, and offers `notify`'s undo. This stand-in server keeps no undo, so the revert creates the tag again under a new id.
The query and the stand-in server are in `src/queries/tags.ts`.

```tsx
import { useMutation, useQuery } from '@tanstack/react-query'
import { notify } from 'basalt-ui'
import { optimistic } from 'basalt-ui/data'
import { useAppForm } from 'basalt-ui/form'
import { Button } from 'basalt-ui/ui/button'
import { Input } from 'basalt-ui/ui/input'
import { type Tag, tagsApi, tagsKey, tagsQuery } from '../queries/tags'

// Both writes patch the list before the server answers and roll back when it refuses.
const writes = <V,>(apply: (prev: Tag[], value: V) => Tag[]) =>
  optimistic<V, Tag[]>({ key: tagsKey, targets: [{ queryKey: tagsKey, apply }] })

export function Tags() {
  const tags = useQuery(tagsQuery)
  const create = useMutation({
    mutationFn: (name: string) => tagsApi.create(name),
    ...writes<string>((prev, name) => [...prev, { id: 'pending', name }]),
  })
  const remove = useMutation({
    mutationFn: (tag: Tag) => tagsApi.remove(tag.id),
    ...writes<Tag>((prev, gone) => prev.filter((tag) => tag.id !== gone.id)),
    // The toast waits for the server: Undo after a refused delete would create the tag twice.
    onSuccess: (_data, tag) =>
      notify('success', {
        message: 'Tag deleted',
        undo: { revert: () => create.mutate(tag.name) },
      }),
  })
  const form = useAppForm({
    defaultValues: { name: '' },
    onSubmit: ({ value }) => create.mutate(value.name),
  })
  return (
    <>
      <form.AppForm>
        <form.Form>
          <form.AppField name="name">
            {(f) => <f.FormField label="Tag name">{(bind) => <Input {...bind} />}</f.FormField>}
          </form.AppField>
          <Button type="submit">Add tag</Button>
        </form.Form>
      </form.AppForm>
      <ul>
        {tags.data?.map((tag) => (
          <li key={tag.id}>
            {tag.name} <Button onClick={() => remove.mutate(tag)}>Delete</Button>
          </li>
        ))}
      </ul>
    </>
  )
}
```
