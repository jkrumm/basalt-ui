// Fixture: old-anatomy/part-slot. Cases split on the @valid / @invalid marker lines.
// @invalid
import { Button } from 'basalt-ui/ui/button'
export const a = <Button data-slot="save">Save</Button>
// @invalid
import { SelectTrigger as Trigger } from 'basalt-ui/ui/select'
export const a = <Trigger data-slot={slot} />
// @invalid
import { PageBar } from 'basalt-ui/page'
export const a = <PageBar data-slot="bar" title="Team" />
// @valid
import { Button } from 'basalt-ui/ui/button'
export const a = <Button data-testid="save">Save</Button>
// @valid
import { Button } from 'basalt-ui/ui/button'
export const a = (
  <div data-slot="save">
    <Button>Save</Button>
  </div>
)
// @valid
import { Button } from './button'
export const a = <Button data-slot="save">Save</Button>
