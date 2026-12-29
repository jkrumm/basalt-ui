/**
 * `catalog.Block`: validate, then render inside a per-block error boundary. The phase reaches the
 * composite the block's `render` returns as its root (a `StatCard`, a `DataPanel`), so a loading or
 * failed block draws that composite's own skeleton or error arm at its final height. While loading,
 * a spec still streaming in borrows the block's first `sample` for the skeleton's shape. A spec the
 * validator refused, or a render that threw, prints one quiet line and reports through `onEvent`;
 * the blocks around it keep rendering.
 */
import { cloneElement, Fragment, isValidElement, useEffect, useRef } from 'react'
import type { FC, ReactElement, ReactNode } from 'react'
import { ai } from '../../core/messages/ai'
import { useMessages } from '../../core/messages/use-messages'
import { PhaseBoundary } from '../../core/phase-boundary'
import type { Box, Phase } from '../../core/ports'
import { Skeleton } from '../../ui/skeleton'
import type { Block, BlockComponentProps, BlockEvent } from '../contract'
import { check } from './validate'

const tagOf = (phase: Phase): string => (typeof phase === 'string' ? phase : phase.tag)

/** The composite at the root of a render takes `phase`; a DOM node or a fragment does not. */
function withPhase(node: ReactNode, phase: Phase): ReactNode | null {
  if (!isValidElement<{ phase?: Phase }>(node)) return null
  if (typeof node.type === 'string' || node.type === Fragment) return null
  if (node.props.phase !== undefined) return node
  return cloneElement(node, { phase })
}

function Unavailable({
  event,
  onEvent,
}: {
  event: BlockEvent
  onEvent?: ((e: BlockEvent) => void) | undefined
}): ReactElement {
  const t = useMessages(ai)
  const { block, type, payload } = event
  // A ref, so an inline handler's new identity on every render reports nothing again.
  const report = useRef(onEvent)
  useEffect(() => {
    report.current = onEvent
  })
  useEffect(() => {
    report.current?.({ block, type, payload })
  }, [block, type, payload])
  return (
    <div
      data-slot="ai-block"
      data-block={event.block}
      data-state="unavailable"
      className="text-xs text-muted-foreground"
    >
      {t('ai.blockUnavailable')}
    </div>
  )
}

function Placeholder({ height }: { height?: number }): ReactElement {
  const style = height === undefined ? undefined : { height }
  return <Skeleton className={height === undefined ? 'h-24 w-full' : 'w-full'} style={style} />
}

function Rendered({ def, props, phase }: { def: Block; props: unknown; phase: Phase }): ReactNode {
  const stale = tagOf(phase) === 'stale'
  const ready = phase === 'ready' || stale
  if (!ready && def.reserve !== undefined) return <Placeholder height={def.reserve} />
  const box: Box = { height: def.reserve ?? 'fill', phase: stale ? 'stale' : 'ready' }
  const node = def.render(props, box)
  const phased = withPhase(node, phase)
  if (phased !== null) return phased
  return ready ? node : <Placeholder />
}

export function createBlockView(
  byName: ReadonlyMap<string, Block>,
  discriminator: string,
): FC<BlockComponentProps> {
  function CatalogBlock({ spec, phase, onEvent }: BlockComponentProps): ReactElement {
    const checked = check(spec, byName, discriminator)
    const pending = tagOf(phase) !== 'ready' && tagOf(phase) !== 'stale'
    // the validated props, or while pending the block's first sample as the shape
    const { def } = checked
    const drawn = checked.ok
      ? { block: checked.def, props: checked.block.props }
      : pending && def !== undefined
        ? { block: def, props: def.sample[0] }
        : null
    if (drawn === null) {
      if (pending || checked.ok) return <Placeholder />
      const event = {
        block: checked.def?.name ?? 'unknown',
        type: 'invalid',
        payload: checked.error,
      }
      return <Unavailable event={event} onEvent={onEvent} />
    }
    const { block, props } = drawn
    return (
      <div data-slot="ai-block" data-block={block.name} data-phase={tagOf(phase)}>
        <PhaseBoundary
          key={checked.text ?? ''}
          fallback={({ error }) => (
            <Unavailable
              event={{
                block: block.name,
                type: 'error',
                payload: error instanceof Error ? error.message : String(error),
              }}
              onEvent={onEvent}
            />
          )}
        >
          <Rendered def={block} props={props} phase={phase} />
        </PhaseBoundary>
      </div>
    )
  }
  return CatalogBlock
}
