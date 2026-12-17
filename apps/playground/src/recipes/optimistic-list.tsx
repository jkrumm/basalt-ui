// A recipe file the playground typecheck compiles; gen-recipes copies the region into the doc.
// #region recipe:optimistic-list
import { useMutation, useQuery } from '@tanstack/react-query'
import { notify } from 'basalt-ui'
import { optimistic } from 'basalt-ui/data'
import { useAppForm } from 'basalt-ui/form'
import { Button } from 'basalt-ui/ui/button'
import { Input } from 'basalt-ui/ui/input'
import { type Tag, tagsApi, tagsKey, tagsQuery } from '../queries/tags'

const writes = <V,>(apply: (prev: Tag[], value: V) => Tag[]) =>
  optimistic<V, Tag[]>({ key: tagsKey, targets: [{ queryKey: tagsKey, apply }] })

// oxlint-disable-next-line basalt/label-literal -- recipe code the package docs print; it binds no catalogue; no basalt-ui gap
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
            {/* oxlint-disable-next-line react/jsx-no-literals -- recipe code the package docs print; it binds no catalogue */}
            {(f) => <f.FormField label="Tag name">{(bind) => <Input {...bind} />}</f.FormField>}
          </form.AppField>
          {/* oxlint-disable-next-line react/jsx-no-literals -- recipe code the package docs print; it binds no catalogue */}
          <Button type="submit">Add tag</Button>
        </form.Form>
      </form.AppForm>
      <ul>
        {tags.data?.map((tag) => (
          <li key={tag.id}>
            {tag.name}
            <Button disabled={tag.id.startsWith('pending')} onClick={() => remove.mutate(tag)}>
              {/* oxlint-disable-next-line react/jsx-no-literals -- recipe code the package docs print; it binds no catalogue */}
              {'Delete'}
            </Button>
          </li>
        ))}
      </ul>
    </>
  )
}
// #endregion
