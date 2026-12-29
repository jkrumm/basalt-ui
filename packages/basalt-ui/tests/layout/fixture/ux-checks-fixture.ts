/**
 * A page that saves one field over HTTP, for `ux.lastEditWins` and `ux.failedWriteShown`: the playground
 * mutates in memory and has no request to hold or fail. `?fault=race` sends both writes at once,
 * `?fault=silent` swallows a failed one; with no fault it queues its writes and reports failures.
 */
const PAGE = `<!doctype html>
<meta charset="utf-8">
<label>Name <input id="name"></label>
<p id="saved"></p>
<p id="error" role="alert"></p>
<script>
  const fault = new URLSearchParams(location.search).get('fault')
  const input = document.getElementById('name')
  const saved = document.getElementById('saved')
  const show = (name) => { input.value = name; saved.textContent = name }
  let queue = Promise.resolve()
  async function write(name) {
    const res = await fetch('/api/name', { method: 'PUT', body: name })
    if (res.ok) { saved.textContent = name; return }
    if (fault === 'silent') return
    document.getElementById('error').textContent = 'The name was not saved.'
  }
  input.addEventListener('change', () => {
    const name = input.value
    if (fault === 'race') void write(name)
    else queue = queue.then(() => write(name))
  })
  fetch('/api/name').then((r) => r.text()).then(show)
</script>`

export function serveUxFixture(): ReturnType<typeof Bun.serve> {
  let name = 'old name'
  return Bun.serve({
    port: 0,
    async fetch(request) {
      if (new URL(request.url).pathname !== '/api/name') {
        return new Response(PAGE, { headers: { 'content-type': 'text/html' } })
      }
      if (request.method === 'PUT') name = await request.text()
      return new Response(name)
    },
  })
}
