import type { ReactElement } from 'react'
import { SiteSplit, SiteStory, SiteStoryStep } from '../../../src/static'

const picture = (name: string): ReactElement => (
  <div data-stage={name} className="h-80 rounded-card bg-inset p-4">
    {name}
  </div>
)

const step = (name: string): ReactElement => (
  <SiteStoryStep key={name} title={name} text={`What happens when you ${name}.`}>
    {picture(name)}
  </SiteStoryStep>
)

/** A three-step story between two screens of prose, then a split on each side. */
export function Parts(): ReactElement {
  return (
    <main>
      <div className="h-[100vh]">before</div>
      <SiteStory title="Three steps">
        {step('open')}
        {step('vote')}
        {step('reveal')}
      </SiteStory>
      <SiteSplit title="End" text="The media bleeds off the end." media={picture('end')} bleed />
      <SiteSplit
        title="Start"
        text="The media bleeds off the start."
        points={['One', 'Two']}
        media={picture('start')}
        side="start"
        bleed
      />
      <div className="h-[100vh]">after</div>
    </main>
  )
}

/** Six steps: one more than the sticky stage pairs. */
export function TooMany(): ReactElement {
  return (
    <main>
      <SiteStory>{['a', 'b', 'c', 'd', 'e', 'f'].map((name) => step(name))}</SiteStory>
    </main>
  )
}
