// @invalid
export const km = (v) => `${v.toFixed(1)} km`
// @invalid
export const bare = (v) => v.toFixed(0)
// @invalid
export const A = ({ v }) => <p>{v.toPrecision(3)}</p>
// @invalid
export const B = ({ v }) => <Stat value={v.toFixed(2)} />
// @invalid
export const row = (v) => ({ label: 'Total', value: v.toFixed(2) })
// @invalid
export const chart = { y: { format: (v) => v.toFixed(1) } }
// @invalid
export const comma = (v) => v.toFixed(2).replace('.', ',')
// @invalid
export const C = ({ v }) => <rect x={describe(v.toFixed(1))} />
// @invalid
export const rate = (v) => `${v.toFixed(1)}/s`
// @invalid
export const score = (v) => `${v.toFixed(1)}/10`
// @invalid
export const used = (a, b) => `${a.toFixed(1)}/s of ${b}`
// @invalid
export const event = (r) => ({ id: r.id, body: `${r.mb.toFixed(1)} MB` })
// @invalid
export const events = (r) => <EventList items={[{ id: r.id, body: `${r.mb.toFixed(1)} MB` }]} />
// @invalid
export const grade = (v) => `A ${v.toFixed(1)}`
// @invalid
export const hours = (h, m) => `${h.toFixed(0)}h ${m}m`
// @invalid
export const files = (rows) => <List items={rows.map((r) => ({ title: r.name, url: r.url, body: `${r.mb.toFixed(1)} MB` }))} />
// @invalid
export const card = (r) => ({ to: r.to, body: `${r.mb.toFixed(1)} MB` })
// @invalid
export const hit = (r) => ({ url: r.url, query: `${r.score.toFixed(1)} points` })
// @invalid
export const saved = (mutate, vars) => mutate(vars, { onSuccess: (d) => notify('success', { message: `${d.mb.toFixed(1)} MB` }) })
// @invalid
export const then = (v) => fetch(url).then(() => show(v.toFixed(1)))
// @invalid
export const labels = (rows) => rows.map((row) => row.amount.toFixed(2))
// @valid
export const sentFlat = (axios, v) => axios.post(url, { lat: v.toFixed(4) })
// @valid
export const sentJson = (ky, v) => ky.post(url, { json: { lat: v.toFixed(4) } })
// @valid
export const sentForm = (v) => { const form = new FormData(); form.append('lat', v.toFixed(4)) }
// @valid
export const sentRows = (rows) => fetch(url, { method: 'POST', body: JSON.stringify(rows.map((row) => ({ id: row.id, amount: row.amount.toFixed(2) }))) })
// @valid
export const sentBlock = (api, rows) => api.post(url, rows.map((row) => { return { amount: row.amount.toFixed(2) } }))
// @valid
export const sentVars = (mutateAsync, v) => mutateAsync({ amount: v.toFixed(2) })
// @invalid
export const sum = (v) => 'Total ' + v.toFixed(1)
// @invalid
export const per = (v) => v.toFixed(1) + '/s'
// @valid
export const concat = (lat) => { const target = '/near?lat=' + lat.toFixed(5); return target }
// @valid
export const concatBase = (base, lat) => { const target = base + '/near/' + lat.toFixed(5) + '.json'; return target }
// @valid
export const tile = (z, x) => `/tiles/${z}/${x.toFixed(0)}.png`
// @valid
export const under = (base, v) => `${base}/near/${v.toFixed(4)}`
// @valid
export const post = (v) => fetch(url, { method: 'POST', body: { lat: v.toFixed(4) } })
// @valid
export const init = (v) => ({ method: 'POST', body: v.toFixed(4) })
// @valid
export const ask = (api, v) => api.get('/near', { params: { lat: v.toFixed(4) } })
// @valid
export const go = (navigate, v) => navigate({ search: { lat: v.toFixed(4) } })
// @valid
export const E = ({ v }) => <Link to="/map" search={{ lat: v.toFixed(4) }} />
// @valid
export const poly = (pts) => <path d={pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')} />
// @valid
export const segment = (p) => `L ${p.x.toFixed(1)} ${p.y.toFixed(1)}`
// @valid
export const curve = (a, b, c) => `C ${a.toFixed(1)} ${b.toFixed(1)}, ${c}`
// @valid
export const rounded = (v) => Number(v.toFixed(2))
// @valid
export const parsed = (v) => [parseFloat(v.toFixed(2)), +v.toFixed(1), v.toFixed(1) * 2]
// @valid
export const same = (v) => v.toFixed(1) === '0.0'
// @valid
export const set = (url, v) => url.searchParams.set('lat', v.toFixed(4))
// @valid
export const body = (v) => JSON.stringify({ lat: v.toFixed(4) })
// @valid
export const href = (v) => `/map?lat=${v.toFixed(4)}`
// @valid
export const api = (v) => fetch(`${base}/near?lat=${v.toFixed(4)}`)
// @valid
export const link = (v) => ({ to: '/map', search: { lat: v.toFixed(4) } })
// @valid
export const path = (x, y) => `M ${x.toFixed(1)} ${y.toFixed(1)}`
// @valid
export const move = (x) => `translate(${x.toFixed(2)}, 0)`
// @valid
export const D = ({ v }) => <rect x={v.toFixed(1)} data-v={v.toFixed(2)} style={{ width: `${v.toFixed(1)}%`, '--w': v.toFixed(3) }} />
// @valid
// @filename src/a.test.tsx
export const km = (v) => `${v.toFixed(1)} km`
