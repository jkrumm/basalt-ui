---
name: optimistic-list
use-when: a list adds and removes a row at once, and the delete undoes itself from its toast
---

Both mutations share the `tags` key and run in order. The row leaves at once, and a refused save restores the list. The delete toast, with `notify`'s undo, waits for the server: after a refused delete, Undo would add the tag twice. The stand-in server in `src/queries/tags.ts` keeps no undo, so the revert creates the tag under a new id.

```tsx
import { useMutation, useQuery } from '@tanstack/react-query'
import { notify } from 'basalt-ui'
import { optimistic } from 'basalt-ui/data'
import { useAppForm } from 'basalt-ui/form'
import { Button } from 'basalt-ui/ui/button'
import { Input } from 'basalt-ui/ui/input'
import { type Tag, tagsApi, tagsKey, tagsQuery } from '../queries/tags'

const writes = <V,>(apply: (prev: Tag[], value: V) => Tag[]) =>
  optimistic<V, Tag[]>({ key: tagsKey, targets: [{ queryKey: tagsKey, apply }] })

const deleted = (revert: () => void) => notify('success', { message: 'Deleted', undo: { revert } })

export function Tags() {
  const tags = useQuery(tagsQuery)
  const create = useMutation({
    mutationFn: (name: string) => tagsApi.create(name),
    ...writes<string>((prev, name) => [...prev, { id: `pending-${crypto.randomUUID()}`, name }]),
  })
  const remove = useMutation({
    mutationFn: (tag: Tag) => tagsApi.remove(tag.id),
    ...writes<Tag>((prev, gone) => prev.filter((tag) => tag.id !== gone.id)),
    onSuccess: (_data, tag) => deleted(() => create.mutate(tag.name)),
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
            {tag.name}
            <Button disabled={tag.id.startsWith('pending')} onClick={() => remove.mutate(tag)}>
              {'Delete'}
            </Button>
          </li>
        ))}
      </ul>
    </>
  )
}
```
