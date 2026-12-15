/** The built playground for the gallery's `page-bar-tabs` port, served as the layout suite serves it. */
import { servePlayground } from '../layout/playground-dist'
import { PLAYGROUND_PORT } from './shared'

const server = servePlayground('spike')
const front = Bun.serve({
  port: PLAYGROUND_PORT,
  hostname: '127.0.0.1',
  fetch: (request) => {
    const { pathname, search } = new URL(request.url)
    return fetch(new URL(`${pathname}${search}`, server.url))
  },
})
console.log(front.url.href)
