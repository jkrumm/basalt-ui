// Blocks: a `// @valid` or `// @invalid` header starts one (see structure-rest/color-literal.tsx).
// Every invalid block reports `native-title` once unless `// @errors` says otherwise.

// @invalid
export const a = <button title="Save (S)">Save</button>

// @invalid
export const a = (
  <a href="/docs" title="Docs">
    Docs
  </a>
)

// @invalid
export const a = <input title="Name" />

// @invalid
export const a = <summary title="More">More</summary>

// @invalid
export const a = <div role="button" title="Open" />

// @invalid
import { Button } from 'basalt-ui/ui/button'
export const a = <Button shape="icon" aria-label="Save" title="Save" />

// @invalid
import { ToolbarButton as Tool } from 'basalt-ui/ui/toolbar'
export const a = <Tool shape="icon" aria-label={name} title={`${name} (${key})`} />

// @valid
import { Button } from 'basalt-ui/ui/button'
import { Tooltip } from 'basalt-ui/ui/tooltip'
export const a = (
  <Tooltip label="Save">
    <Button shape="icon" aria-label="Save" />
  </Tooltip>
)

// @valid
import { Alert } from 'basalt-ui/ui/alert'
export const a = <Alert tone="bad" title="Could not load" />

// @valid
import { PageBar } from 'basalt-ui/page'
export const a = <PageBar title="Orders" />

// @valid
export const a = (
  <svg>
    <title>Chart</title>
  </svg>
)

// @valid
export const a = <iframe title="Map" src="/map" />

// @valid
import { Button } from './my-button'
export const a = <Button title="Own part, not read" />

// @valid
export const a = <div title="Not interactive" />
