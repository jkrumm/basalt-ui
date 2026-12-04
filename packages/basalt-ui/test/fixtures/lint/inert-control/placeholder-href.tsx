// Blocks: a `// @valid` or `// @invalid` header starts one (see structure-rest/color-literal.tsx).
// Every invalid block reports `placeholder-href` once unless `// @errors` says otherwise.

// @invalid
export const a = <Link href="#">Pricing</Link>

// @invalid
export const a = <Button href="">Docs</Button>

// @invalid
export const a = <CardLink href={'javascript:void(0)'} label="Open" />

// @invalid
export const links = [{ label: 'Pricing', href: '#' }]

// @valid
export const a = <Link href="#pricing">Pricing</Link>

// @valid
export const a = <a href="#">jsx-a11y/anchor-is-valid reports this one</a>

// @valid
export const form = { name: '', href: '' }

// @valid
// @filename src/nav.test.tsx
export const a = <Link href="#">Pricing</Link>
