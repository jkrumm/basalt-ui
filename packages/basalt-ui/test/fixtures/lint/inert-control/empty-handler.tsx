// Blocks: a `// @valid` or `// @invalid` header starts one (see structure-rest/color-literal.tsx).
// Every invalid block reports `empty-handler` once unless `// @errors` says otherwise.

// @invalid
export const a = <Button onClick={() => {}}>Save</Button>

// @invalid
export const a = <MenuItem onSelect={() => undefined}>Delete</MenuItem>

// @invalid
export const a = (
  <Button
    onClick={async function () {
      // TODO
      return
    }}
  >
    Save
  </Button>
)

// @invalid
export const items = [{ id: 'a', label: 'Archive', onSelect: () => null }]

// @invalid
export const item = { label: 'Run', onClick() {} }

// @invalid
const noop = () => {}
export const a = <Button onClick={noop}>Save</Button>

// @invalid
export const a = <Button onClick={ready ? save : () => void 0}>Save</Button>

// @valid
export const a = <Button onClick={() => save()}>Save</Button>

// @valid
export const a = <Button onClick={onSave ?? (() => {})}>Save</Button>

// @valid
export const Ctx = createContext({ onSelect: () => {} })

// @valid
export const a = <Video onEnded={() => {}} />

// @valid
export function Row({ onClick = () => {} }) {
  return <Button onClick={onClick}>Open</Button>
}

// @valid
// @filename src/menu.test.tsx
export const a = <Button onClick={() => {}}>Save</Button>
