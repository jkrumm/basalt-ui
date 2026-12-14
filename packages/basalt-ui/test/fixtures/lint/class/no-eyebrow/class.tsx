// expect: uppercase tracking-wider
// expect: uppercase tracking-widest
// expect: @wide:uppercase tracking-wide
// expect: uppercase tracking-[0.2em]
export const a = <p className="font-mono text-xs tracking-wider text-brand uppercase">Pricing</p>
export const b = <p class="text-micro uppercase tracking-widest">Pricing</p>
export const c = <p className={cn('@wide:uppercase', open && 'tracking-wide')}>Pricing</p>
export const d = <p className="tracking-[0.2em] uppercase">Pricing</p>
