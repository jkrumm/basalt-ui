// Fixture: import-boundary/base-ui. Cases split on the @valid / @invalid marker lines.
// @invalid
import { Dialog } from '@base-ui/react/dialog'
// @invalid
import * as BaseUi from '@base-ui/react'
// @invalid
const mod = await import('@base-ui/react/menu')
// @invalid
export { Tabs } from '@base-ui/react/tabs'
// @valid
import { Dialog } from 'basalt-ui/ui/dialog'
// @valid
import { base } from '@base-ui-kit/other'
// @invalid
import { Select } from '@ui-sdk/react/select'
// @invalid
import { bindPersistentLayer } from '@ui-sdk/core/overlays'
// @valid
import { base } from '@ui-sdk-kit/other'
// @invalid
import { DayPicker } from 'react-day-picker'
// @invalid
import { useVirtualizer } from '@tanstack/react-virtual'
// @valid
import { DatePicker } from 'basalt-ui/ui/date-picker'
// @invalid
import { Virtualizer } from '@tanstack/virtual-core'
// @invalid
import { Virtuoso } from 'react-virtuoso'
// @valid
import { VirtualList } from 'basalt-ui/ui/virtual-list'
// @invalid
import { FixedSizeList } from 'react-window'
// @invalid
import DatePicker from 'react-datepicker'
// @invalid
import { Group, Panel } from 'react-resizable-panels'
// @valid
import { ResizablePanelGroup } from 'basalt-ui/ui/resizable'
