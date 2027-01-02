/**
 * The `tile-words` fixture: a German page with three tiles in one row at a phone card's 333 px.
 * Entry of `tile-words-webkit.layout.test.ts`, which bundles it in memory.
 */
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { StatCell } from '../../../src/cards/stat-cell'
import { StatGroup } from '../../../src/cards/stat-group'

// A soft hyphen is a break point in every engine, with or without a hyphenation dictionary.
const SOFT = 'laufen ge\u00ADrade'

function Fixture(): ReactElement {
  return (
    <main lang="de" data-testid="tiles" style={{ width: 333 }}>
      <StatGroup variant="tiles" label="Maschinen">
        <StatCell title="laufen gerade" subtitle={SOFT} value={3} sub={SOFT} />
        <StatCell
          title={SOFT}
          value={4}
          status={{ tone: 'good', label: SOFT }}
          delta={{ value: '+1', polarity: 'up-good', label: SOFT }}
        />
        <StatCell
          title="Wiederherstellungszeit"
          value={5}
          delta={{ value: '+1', polarity: 'up-good', label: 'XXXXXXXXXXXXXXXXXXXX' }}
          sub="Die Wiederherstellungszeit"
        />
      </StatGroup>
    </main>
  )
}

createRoot(document.getElementById('root')!).render(<Fixture />)
