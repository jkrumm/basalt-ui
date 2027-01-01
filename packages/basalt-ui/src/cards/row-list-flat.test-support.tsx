import { render } from '@testing-library/react'
import { RowList } from './row-list'

/**
 * A flat `RowList` draws its loading box until its chunk has arrived: call this before a test that
 * reads the rows in the same tick as its `render`.
 */
export async function loadFlatList(): Promise<void> {
  const list = render(<RowList size={32} items={[{ label: 'loaded' }]} />)
  await list.findByText('loaded')
  list.unmount()
}
