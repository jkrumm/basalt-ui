import type { ReactElement } from 'react'
import { cn } from '../core/cn'
import { DIAGRAM_WIDTH, diagramMarkup, diagramPictureCss } from './diagram-model'
import type { DiagramStory } from './diagram-model'

const mix = (token: string, share: number, over: string): string =>
  `color-mix(in srgb, var(--basalt-${token}) ${share}%, ${over})`

const ROOT = '[data-slot=site-diagram]'
const HERE = `${ROOT} [data-step][data-here]`
const LIVE = `${ROOT}[data-live]`

/**
 * The part's own sheet, carried by the part, so a site without a diagram pays nothing for it. Tall
 * steps and dimmed titles start when the script marks the root `data-live`; without it every step reads.
 */
const CSS =
  diagramPictureCss(
    `${ROOT} svg`,
    {
      ground: 'var(--basalt-card)',
      box: 'var(--basalt-canvas)',
      line: 'var(--basalt-hairline)',
      zone: mix('ink', 4, 'transparent'),
      ink: 'var(--basalt-ink)',
      muted: 'var(--basalt-ink-muted)',
      faint: 'var(--basalt-ink-faint)',
      accent: 'var(--basalt-brand-fill)',
      onAccent: 'var(--basalt-on-brand)',
      good: mix('good', 18, 'var(--basalt-canvas)'),
      goodLine: mix('good', 60, 'transparent'),
    },
    'var(--basalt-font-sans)',
  ) +
  `${ROOT}{container-type:inline-size}` +
  `${ROOT}>div{display:grid;grid-template-columns:minmax(0,1.75fr) minmax(0,1fr);gap:calc(var(--basalt-space) * 10)}` +
  `${ROOT} [data-stage]{position:sticky;top:calc(var(--basalt-space) * 20);align-self:start}` +
  `${ROOT} svg{display:block;width:100%;height:auto;max-height:75svh;border-radius:var(--basalt-radius-card);background:var(--basalt-card)}` +
  `${ROOT} ol{margin:0;padding:0;list-style:none}` +
  `${ROOT} [data-step]{display:flex;flex-direction:column;justify-content:center;gap:calc(var(--basalt-space) * 2);margin:0;padding-block:calc(var(--basalt-space) * 6);color:var(--basalt-ink-muted)}` +
  `${ROOT} [data-step] p{margin:0}` +
  `${ROOT} [data-step] p:first-child{font-family:var(--basalt-font-head);font-weight:600;color:var(--basalt-ink)}` +
  `${LIVE} [data-step]{min-height:70svh}` +
  `${LIVE} [data-step] p:first-child{color:var(--basalt-ink-muted);transition:color var(--basalt-dur-fast) var(--basalt-ease)}` +
  `${LIVE} [data-step][data-here] p:first-child{color:var(--basalt-ink)}` +
  `${HERE}{color:var(--basalt-ink)}` +
  `@container (width < 48rem){${ROOT}>div{display:block}` +
  `${ROOT} [data-stage]{top:0;z-index:1;padding-block:calc(var(--basalt-space) * 2);background:var(--basalt-canvas)}` +
  `${ROOT} svg{max-height:55svh}` +
  `${LIVE} [data-step]{min-height:45svh;justify-content:start}}` +
  `@media (prefers-reduced-motion:no-preference){${ROOT}:where(:not([data-motion=reduced] *)) .edge{animation:basalt-diagram-flow calc(var(--basalt-dur-slow) * 3) linear infinite}}` +
  '@keyframes basalt-diagram-flow{to{stroke-dashoffset:-9}}'

export type SiteDiagramProps = {
  /** The nodes and the scenes, positions written by hand on a 480 wide canvas. */
  story: DiagramStory
  className?: string
}

/**
 * One picture that changes from scene to scene while the page scrolls: it stays in view, the steps
 * scroll past, and a node that is in two scenes travels and grows from one to the next.
 * `siteScript()` moves it (`basaltAstro()` inlines it); under reduced motion it cuts from scene to
 * scene, and without a script the first scene and every step show. `basalt-ui diagram` writes the same
 * scenes as SVG files for a README. A spec that names a missing node or leaves the canvas throws with
 * the scene's number and the node.
 *
 * @useWhen a text explains a system whose parts move, join or appear step by step
 * @neverWhen each step has its own picture (use `SiteStory`), or the reader edits the graph (use `FlowCanvas`)
 * @instead SiteStory, SiteSplit
 *
 * @example
 * <SiteDiagram
 *   story={{
 *     id: 'deploy',
 *     title: 'From a push to live',
 *     height: 200,
 *     nodes: { push: { label: 'Push' }, live: { label: 'Live', tone: 'good' } },
 *     scenes: [
 *       { title: 'Push', text: 'A commit lands.', at: { push: [180, 70, 120, 56] } },
 *       { title: 'Live', text: 'It serves.', at: { push: [40, 70, 120, 56], live: [320, 70, 120, 56] }, edges: ['push>live'] },
 *     ],
 *   }}
 * />
 */
export function SiteDiagram({ story, className }: SiteDiagramProps): ReactElement {
  return (
    <section
      data-slot="site-diagram"
      data-basalt-diagram=""
      aria-label={story.title}
      className={cn(className)}
    >
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div>
        <div data-stage="">
          <svg
            viewBox={`0 0 ${DIAGRAM_WIDTH} ${story.height}`}
            // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- the script moves this svg's nodes; an <img> cannot
            role="img"
            aria-label={story.title}
            dangerouslySetInnerHTML={{ __html: diagramMarkup(story, 0, true) }}
          />
        </div>
        <ol>
          {story.scenes.map((scene, i) => (
            <li key={scene.title} data-step="" data-here={i === 0 ? '' : undefined}>
              <p>{scene.title}</p>
              <p>{scene.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
