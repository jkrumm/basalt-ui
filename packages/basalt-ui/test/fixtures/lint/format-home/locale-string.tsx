// @invalid
export const a = (n) => n.toLocaleString()
// @invalid
export const b = (d) => d.toLocaleDateString('de')
// @invalid
export const c = (d) => d['toLocaleTimeString']()
// @invalid
export const A = ({ at }) => <p>{at?.toLocaleString()}</p>
// @valid
export const u = (s) => s.toLocaleUpperCase()
// @valid
export const f = (d) => d.toISOString()
