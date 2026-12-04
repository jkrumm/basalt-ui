// expect: bg-clip-text bg-linear-to-r
// expect: bg-clip-text bg-gradient-to-br
// expect: md:bg-clip-text bg-radial
// expect: bg-clip-text bg-[linear-gradient(90deg,var(--a),var(--b))]
export const a = <h1 className="bg-linear-to-r from-brand to-foreground bg-clip-text text-transparent">Spend</h1>
export const b = <span className={cn('bg-clip-text', open && 'bg-gradient-to-br')} />
export const c = <span className="bg-radial md:bg-clip-text" />
export const d = <span className="bg-clip-text bg-[linear-gradient(90deg,var(--a),var(--b))]" />
