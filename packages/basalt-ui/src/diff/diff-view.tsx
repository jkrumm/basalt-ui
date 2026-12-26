import { Suspense, lazy, useEffect, useState, useSyncExternalStore } from 'react'
import type { ReactElement } from 'react'
import { cn } from '../core/cn'
import { diff } from '../core/messages/diff'
import { useMessages } from '../core/messages/use-messages'
import { useFormat } from '../core/format'
import { PhaseBoundary } from '../core/phase-boundary'
import { patchKind } from './patch-kind'

/** Two columns need this width of the view itself; below it there is one. */
const SPLIT_MIN_WIDTH = 840
/** A patch with more lines than this is drawn a window at a time, in a scroll box of its own. */
const VIRTUAL_LINES = 400

const Body = lazy(async () => ({ default: (await import('./diff-body')).DiffBody }))

const never = (): (() => void) => () => {}
const inBrowser = (): boolean => true
const onServer = (): boolean => false

export type DiffViewProps = {
  /** The unified diff of one file, as `git diff` prints it. */
  patch: string
  /** `split` puts old and new side by side, in a view at least 840 px wide. Default `unified`. */
  layout?: 'unified' | 'split'
  /** Long lines wrap, or with `false` scroll inside the view. Default `true`. */
  wrap?: boolean
  className?: string
}

/**
 * The patch as text: in the server render, while the renderer loads and where it cannot draw. Never
 * cut, since a part of a diff reads as the whole; `patchKind` caps it at 200 KB.
 */
function Plain({ patch }: { patch: string }): ReactElement {
  return (
    // a scroll box must be reachable by keyboard
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
    <pre tabIndex={0} className="m-0 max-h-[70vh] overflow-auto p-3 font-mono text-sm focus-ring">
      {patch}
    </pre>
  )
}

function useWide(): [(node: HTMLDivElement | null) => void, boolean] {
  const [node, setNode] = useState<HTMLDivElement | null>(null)
  const [wide, setWide] = useState(false)
  useEffect(() => {
    if (node === null) return
    const observer = new ResizeObserver(([entry]) =>
      setWide((entry?.contentRect.width ?? 0) >= SPLIT_MIN_WIDTH),
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [node])
  return [setNode, wide]
}

/**
 * The changes of one file, from its unified diff: old and new line numbers, the changed words marked,
 * unchanged stretches folded, `+` and `-` beside the color. One column below 840 px of its own
 * width. A binary, empty, over-200-KB or only-renamed file says so in one line. The renderer loads
 * when a diff is first shown; on the server and until then the patch stands as text.
 *
 * @useWhen the change of a file is read: a commit, a pull request, an agent's edit
 * @neverWhen a block of source is shown with no before and after (use CodeBlock)
 * @instead CodeBlock
 *
 * @example
 * <DiffView patch={file.patch} layout="split" />
 */
export function DiffView({
  patch,
  layout = 'unified',
  wrap = true,
  className,
}: DiffViewProps): ReactElement {
  const t = useMessages(diff)
  const format = useFormat()
  const [ref, wide] = useWide()
  // the renderer draws into a shadow root: the server render and hydration show the text
  const mounted = useSyncExternalStore(never, inBrowser, onServer)

  const info = patchKind(patch)
  const frame = cn('min-w-0 overflow-hidden rounded-inset bg-inset', className)
  if (info.kind !== 'diff') {
    const name = info.kind === 'renamed' ? '' : info.name || t('diff.file')
    const line =
      info.kind === 'renamed'
        ? t('diff.renamed', info.from, info.to)
        : info.kind === 'too-large'
          ? t('diff.tooLarge', name, format.bytes(info.bytes))
          : t(info.kind === 'binary' ? 'diff.binary' : 'diff.empty', name)
    return (
      <div data-slot="diff-view" data-kind={info.kind} className={cn(frame, 'p-3')}>
        <p className="m-0 text-sm break-words text-muted-foreground">{line}</p>
      </div>
    )
  }

  const plain = <Plain patch={patch} />
  return (
    <div ref={ref} data-slot="diff-view" data-kind="diff" className={frame}>
      {/* the renderer's shadow root is its own: `shot` reads nothing in there, or calls it empty */}
      {mounted ? (
        <div data-shot-exclude="diff">
          {/* a renderer that failed to load, or cannot read the text, leaves the patch readable */}
          <PhaseBoundary key={patch} fallback={() => plain}>
            <Suspense fallback={plain}>
              <Body
                patch={patch}
                split={layout === 'split' && wide}
                wrap={wrap}
                virtual={info.lines > VIRTUAL_LINES}
              />
            </Suspense>
          </PhaseBoundary>
        </div>
      ) : (
        plain
      )}
    </div>
  )
}
