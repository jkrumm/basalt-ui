// src/queries/tags.ts: the tag list, and the stand-in server its writes go to.
import { queryOptions } from '@tanstack/react-query'

export type Tag = { id: string; name: string }
export const tagsKey = ['tags'] as const

const server: Tag[] = [{ id: 't-1', name: 'release' }]
export const tagsApi = {
  list: async (): Promise<Tag[]> => [...server],
  create: async (name: string): Promise<Tag> => {
    const tag = { id: `t-${server.length + 1}`, name }
    server.push(tag)
    return tag
  },
  remove: async (id: string): Promise<void> => {
    const at = server.findIndex((tag) => tag.id === id)
    if (at >= 0) server.splice(at, 1)
  },
}

export const tagsQuery = queryOptions({ queryKey: tagsKey, queryFn: tagsApi.list })
