// expect: backgroundClip: 'text'
// expect: backgroundClip: 'text'
// expect: backgroundClip: 'text'
// expect: bg-clip-text
const FILL = 'linear-gradient(90deg, var(--a), var(--b))'
export const a = (
  <h1 style={{ backgroundImage: 'linear-gradient(90deg, var(--a), var(--b))', backgroundClip: 'text' }} />
)
export const heading = { background: FILL, WebkitBackgroundClip: 'text' }
export const b = <h1 className="bg-linear-to-r" style={{ WebkitBackgroundClip: 'text' }} />
export const c = <h1 className="bg-clip-text" style={{ backgroundImage: FILL }} />
