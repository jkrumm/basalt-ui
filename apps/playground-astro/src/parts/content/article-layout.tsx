import { ArticleLayout, Prose } from 'basalt-ui/page'
import type { ReactElement } from 'react'

export function Demo(): ReactElement {
  return (
    <ArticleLayout
      meta={{
        title: 'Reading run charts',
        description: 'How to read a week of training in one pass.',
        date: '2026-11-13',
        readingTime: 4,
      }}
      toc
      tocItems={[
        { id: 'setup', label: 'Setup', level: 2 },
        { id: 'load', label: 'Training load', level: 2 },
      ]}
      readingProgress
      next={{ label: 'Training load', href: 'https://example.com/guides/load' }}
    >
      <Prose>
        <h2 id="setup">Setup</h2>
        <p>Pick a window first, then read the bars left to right.</p>
        <h2 id="load">Training load</h2>
        <p>Volume rises by at most ten percent a week.</p>
      </Prose>
    </ArticleLayout>
  )
}
