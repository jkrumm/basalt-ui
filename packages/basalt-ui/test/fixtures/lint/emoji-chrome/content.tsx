// Blocks: a `// @valid` or `// @invalid` header starts one (see structure-rest/color-literal.tsx).
// Every invalid block reports `content` once unless `// @errors` says otherwise.

// @invalid
export const a = <Button>🚀 Launch</Button>

// @invalid
export const a = <h2>New ✨</h2>

// @invalid
export const a = <TabsTrigger value="a">⚙ Settings</TabsTrigger>

// @invalid
export const a = (
  <nav>
    <a href="/home">
      <span aria-hidden="true">🏠</span> Home
    </a>
  </nav>
)

// @invalid
export const a = <DialogTitle>{done ? '✅ Done' : 'Working'}</DialogTitle>

// @invalid
const LABEL = '★ Favorite'
export const a = <ToolbarButton>{LABEL}</ToolbarButton>

// @valid
export const a = <p>We shipped it 🚀</p>

// @valid
export const a = (
  <Button icon={Rocket}>
    Launch
  </Button>
)

// @valid
export const a = <h2>Acme® Cloud™ © 2026 → 4 × 5</h2>

// @valid
export const a = <Button>Open docs ↗ ↔ ↩ ➡ ⬅ ⤴</Button>

// @valid
export const a = <Button onClick={() => send('🚀')} aria-label="Send">{label}</Button>

// @valid
// @filename src/chat.test.tsx
export const a = <Button>🚀 Launch</Button>
