import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ReactElement, RefObject } from 'react'
import type { PDFDocumentProxy, PDFPageProxy, RenderTask } from 'pdfjs-dist'
import { cn } from '../core/cn'
import { commitsDraft } from '../core/commit-key'
import { useFormat } from '../core/format'
import { common } from '../core/messages/common'
import { lightbox } from '../core/messages/lightbox'
import { useMessages } from '../core/messages/use-messages'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { Skeleton } from '../ui/skeleton'
import { loadPdfjs } from './pdfjs-peer'

/** Every `data-slot` this module renders. */
export const documentViewerParts = [
  'document-viewer',
  'document-viewer-bar',
  'document-viewer-page',
] as const

/** The zoom steps, each a multiple of the fit-to-width size. */
const ZOOM = [0.5, 0.75, 1, 1.5, 2, 3] as const
const FIT = ZOOM.indexOf(1)

const PERCENT = { style: 'percent' } as const

/** A canvas is never drawn wider than this: iOS caps the memory all canvases of a page may hold. */
const MAX_CANVAS_PX = 1600

export type DocumentViewerProps = {
  /** The file: `application/pdf` or `image/*`, told by its `type`. Hold one object per file. */
  blob: Blob
  /** What the file is: the name of the viewer's pages. */
  title: string
  /**
   * The URL of `pdfjs-dist/legacy/build/pdf.worker.min.mjs`, the app's bundler import (`?url` under
   * Vite). It must be the same `pdfjs-dist` version basalt-ui resolves, or pdf.js refuses the file.
   * A PDF needs it; a picture does not.
   */
  workerSrc?: string
  /**
   * The URL, ending in `/`, that serves the `wasm/`, `cmaps/`, `standard_fonts/` and `iccs/` folders of
   * `pdfjs-dist`. A PDF needs it; a picture does not.
   */
  assetsUrl?: string
  /** The page shown, from 1. Controlled when given, else the viewer keeps it. */
  page?: number
  /** The reader moved to a page, by the bar or by scrolling. */
  onPageChange?: (page: number) => void
  /** Layout only. */
  className?: string
}

/** The cause of an error the reader only sees as the default text, for the app's developer. */
function warn(what: string, error: unknown): void {
  if (process.env['NODE_ENV'] === 'production') return
  console.warn(
    `[basalt] DocumentViewer: ${what} (${error instanceof Error ? error.message : String(error)}). ` +
      'Check that workerSrc is the worker of the pdfjs-dist version basalt-ui resolves, and that assetsUrl ends in "/"',
  )
}

/** What a PDF blob turned into. No `pdf`: it could not be read. */
type Opened = {
  blob: Blob
  pdf?: PDFDocumentProxy
  /** Height over width of the first page: it holds the place of every page until it is drawn. */
  ratio: number
}

/** The opened PDF; `null` while it loads. A blob that cannot be a PDF here is never loaded. */
function useOpened({ blob, workerSrc, assetsUrl }: DocumentViewerProps): Opened | null {
  const [opened, setOpened] = useState<Opened | null>(null)
  const readable =
    blob.type === 'application/pdf' && workerSrc !== undefined && assetsUrl !== undefined

  useEffect(() => {
    if (!readable) {
      if (blob.type === 'application/pdf') warn('a PDF needs both URLs', 'one is missing')
      return
    }
    let stopped = false
    let destroy: (() => Promise<void>) | undefined
    const failed = (): void => {
      if (!stopped) setOpened({ blob, ratio: 1 })
    }
    void (async () => {
      try {
        const pdfjs = await loadPdfjs()
        if (pdfjs === null) return failed()
        const data = new Uint8Array(await blob.arrayBuffer())
        if (stopped) return
        pdfjs.GlobalWorkerOptions.workerSrc = workerSrc
        const task = pdfjs.getDocument({
          data,
          wasmUrl: `${assetsUrl}wasm/`,
          cMapUrl: `${assetsUrl}cmaps/`,
          standardFontDataUrl: `${assetsUrl}standard_fonts/`,
          iccUrl: `${assetsUrl}iccs/`,
        })
        destroy = () => task.destroy()
        const pdf = await task.promise
        const first = (await pdf.getPage(1)).getViewport({ scale: 1 })
        if (!stopped) setOpened({ blob, pdf, ratio: first.height / first.width })
      } catch (error) {
        if (stopped) return
        warn('the file did not open', error)
        failed()
      }
    })()
    return () => {
      stopped = true
      void destroy?.()
      // The document goes with its task: nothing may show it again.
      setOpened(null)
    }
  }, [blob, workerSrc, assetsUrl, readable])

  if (!readable) return { blob, ratio: 1 }
  // What an earlier blob left behind never shows under a new one.
  return opened?.blob === blob ? opened : null
}

/** A picture, from an object URL that lives as long as the element shows this blob. */
function Picture({
  blob,
  title,
  onBroken,
}: {
  blob: Blob
  title: string
  onBroken: () => void
}): ReactElement {
  const image = useRef<HTMLImageElement>(null)
  useEffect(() => {
    const node = image.current
    if (!node) return
    const url = URL.createObjectURL(blob)
    node.src = url
    return () => URL.revokeObjectURL(url)
  }, [blob])
  return <img ref={image} alt={title} className="block h-auto w-full" onError={onBroken} />
}

/** One PDF page: drawn while it is near the scrolled view, its pixels released when it is far from it. */
function PdfPage({
  pdf,
  number,
  ratio,
  label,
  scroller,
}: {
  pdf: PDFDocumentProxy
  number: number
  ratio: number
  label: string
  scroller: RefObject<HTMLDivElement | null>
}): ReactElement {
  const canvas = useRef<HTMLCanvasElement>(null)
  /** The page last drawn: its decoded pictures are dropped with its pixels. */
  const held = useRef<PDFPageProxy | null>(null)
  const [near, setNear] = useState(false)
  const [width, setWidth] = useState(0)
  const [shape, setShape] = useState(ratio)
  const [broken, setBroken] = useState(false)

  useEffect(() => {
    const node = canvas.current
    if (!node) return
    const sized = new ResizeObserver(([entry]) => setWidth(entry?.contentRect.width ?? 0))
    sized.observe(node)
    const seen = new IntersectionObserver(
      (entries) => setNear(entries.some((entry) => entry.isIntersecting)),
      { root: scroller.current, rootMargin: '100% 0px' },
    )
    seen.observe(node)
    return () => {
      sized.disconnect()
      seen.disconnect()
    }
  }, [scroller])

  useEffect(() => {
    const target = canvas.current
    if (!target) return
    if (!near || width === 0) {
      target.width = 0
      target.height = 0
      held.current?.cleanup()
      held.current = null
      return
    }
    let stopped = false
    let render: RenderTask | undefined
    void (async () => {
      try {
        const page = await pdf.getPage(number)
        if (stopped) return
        held.current = page
        const natural = page.getViewport({ scale: 1 })
        const pixels = Math.min(width * window.devicePixelRatio, MAX_CANVAS_PX)
        const viewport = page.getViewport({ scale: pixels / natural.width })
        target.width = Math.floor(viewport.width)
        target.height = Math.floor(viewport.height)
        setShape(natural.height / natural.width)
        render = page.render({ canvas: target, viewport })
        await render.promise
        setBroken(false)
      } catch (error) {
        // A render cancelled by a resize or by leaving the page is not a failure: the next one draws it.
        if (!stopped && (error as Error).name !== 'RenderingCancelledException') {
          warn(`page ${number} did not draw`, error)
          setBroken(true)
        }
      }
    })()
    return () => {
      stopped = true
      render?.cancel()
    }
  }, [near, width, pdf, number])

  return (
    <>
      {broken && <PageError />}
      <canvas
        ref={canvas}
        className="block w-full bg-card"
        style={{ aspectRatio: 1 / shape }}
        // the drawn page is the picture, no img element holds it
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
        role="img"
        aria-label={label}
      />
    </>
  )
}

function PageError(): ReactElement {
  const t = useMessages(common)
  return <p className="m-0 p-3 text-sm text-muted-foreground">{t('common.error.default')}</p>
}

const pagesIn = (node: HTMLElement): NodeListOf<HTMLElement> =>
  node.querySelectorAll<HTMLElement>('[data-slot="document-viewer-page"]')

/** Brings a page's top to the top of the viewer's own scroll box, and moves nothing around the viewer. */
function scrollToPage(scroller: HTMLElement, page: number): void {
  const node = pagesIn(scroller)[page - 1]
  if (!node) return
  const delta = node.getBoundingClientRect().top - scroller.getBoundingClientRect().top
  scroller.scrollTo({ top: scroller.scrollTop + delta })
}

/** Where a reader is: how far down the current page the view starts, and the middle across. */
type Spot = { page: number; into: number; middle: number; scale: number }

function readSpot(box: HTMLElement, page: number, scale: number): Spot | null {
  const rect = pagesIn(box)[page - 1]?.getBoundingClientRect()
  if (!rect || rect.height === 0) return null
  // A page that starts below the top of the view (a last page) is held at the top, so it stays current.
  const into = Math.max(0, (box.getBoundingClientRect().top - rect.top) / rect.height)
  return { page, into, middle: box.scrollLeft + box.clientWidth / 2, scale }
}

function restoreSpot(box: HTMLElement, { page, into, middle }: Spot, ratio: number): void {
  const rect = pagesIn(box)[page - 1]?.getBoundingClientRect()
  if (!rect) return
  const delta = rect.top + into * rect.height - box.getBoundingClientRect().top
  box.scrollTo({ top: box.scrollTop + delta, left: middle * ratio - box.clientWidth / 2 })
}

/**
 * The page the reader is on, from the pages' boxes: the one that shows most of what it could show, so
 * a page far larger than the view counts as much as a small one. The current page keeps its place on
 * a tie, so a jump to a last page that cannot reach the top stays on it.
 */
function pageInView(box: HTMLElement, current: number): number {
  const view = box.getBoundingClientRect()
  const shares = Array.from(pagesIn(box), (node) => {
    const rect = node.getBoundingClientRect()
    const seen = Math.min(rect.bottom, view.bottom) - Math.max(rect.top, view.top)
    const most = Math.min(rect.height, view.height)
    return most > 0 ? Math.max(0, seen) / most : 0
  })
  const best = Math.max(0, ...shares)
  if (best === 0 || (shares[current - 1] ?? 0) >= best - 0.01) return current
  return shares.indexOf(best) + 1
}

function Glyph({ d, className }: { d: string; className?: string }): ReactElement {
  return (
    <svg
      viewBox="0 0 16 16"
      className={cn('size-icon', className)}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  )
}

/** The page field: a draft while it is typed in, a jump on Enter or on leaving it. */
function PageField({
  page,
  total,
  onJump,
}: {
  page: number
  total: number
  onJump: (page: number) => void
}): ReactElement {
  const t = useMessages(lightbox)
  const f = useFormat()
  const [draft, setDraft] = useState<string | null>(null)
  const commit = (): void => {
    if (draft === null) return
    setDraft(null)
    const typed = Math.round(Number(draft))
    if (draft.trim() !== '' && Number.isFinite(typed)) onJump(typed)
  }
  return (
    <div className="flex items-center gap-1.5 text-sm text-muted-foreground tabular-nums">
      <Input
        type="number"
        inputMode="numeric"
        autoComplete="off"
        className="w-16 text-center"
        min={1}
        max={Math.max(total, 1)}
        disabled={total === 0}
        aria-label={t('lightbox.position', total === 0 ? 0 : page, total)}
        value={total === 0 ? '' : (draft ?? String(page))}
        onValueChange={setDraft}
        onBlur={commit}
        onKeyDown={(event) => {
          if (commitsDraft(event)) commit()
          else if (event.key === 'Escape') setDraft(null)
        }}
      />
      {/* its room is held while the count is unknown, so the bar does not move */}
      <span aria-hidden="true" className={cn('min-w-8', total === 0 && 'invisible')}>
        / {f.number(total)}
      </span>
    </div>
  )
}

/**
 * A PDF or a picture read in the page: a bar with previous, next, a page number to type and zoom,
 * over pages that scroll inside the height the parent gives the viewer. Zoom 100 % is fit to width.
 * The current page follows the scroll. pdf.js is loaded on first use, so a page that shows no PDF
 * pays nothing for it; the app serves its worker and asset folders and passes their URLs
 * (`workerSrc`, `assetsUrl`), with `pdfjs-dist` in its own dependencies for the import. A PDF is
 * drawn as pictures of its pages: no text selection or search.
 *
 * @useWhen a PDF or a scanned page is read beside other content, with a page number, a jump and a zoom
 * @neverWhen several pictures open full screen from a grid (use `Lightbox`) or the text is written in the page (use `Prose`)
 * @instead Lightbox, Prose
 * @example
 * import workerSrc from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'
 *
 * <DocumentViewer blob={file} title="Invoice 12" workerSrc={workerSrc} assetsUrl="/pdfjs/" />
 */
export function DocumentViewer(props: DocumentViewerProps): ReactElement {
  const { blob, title, page, onPageChange, className } = props
  const t = useMessages(lightbox, common)
  const f = useFormat()
  const scroller = useRef<HTMLDivElement>(null)
  const opened = useOpened(props)
  /** The picture the browser could not decode. */
  const [bad, setBad] = useState<Blob>()
  const [seen, setSeen] = useState(blob)
  const [own, setOwn] = useState(1)
  const [zoom, setZoom] = useState<number>(FIT)
  if (seen !== blob) {
    setSeen(blob)
    setOwn(1)
    setZoom(FIT)
  }

  const picture = blob.type.startsWith('image/')
  const pdf = opened?.pdf
  const shown = picture && bad !== blob
  const total = shown ? 1 : (pdf?.numPages ?? 0)
  const clamp = (n: number): number => Math.min(Math.max(n, 1), Math.max(total, 1))
  const current = clamp(page ?? own)
  const scale = ZOOM[zoom] ?? 1

  /** The page the scroll box was last put on or last reported. */
  const at = useRef(1)
  const report = (next: number): void => {
    setOwn(next)
    onPageChange?.(next)
  }

  /** The current page follows the scroll. */
  const follow = (): void => {
    const box = scroller.current
    if (!box || total < 2) return
    const next = pageInView(box, at.current)
    if (next === at.current) return
    at.current = next
    report(next)
  }

  const go = (to: number): void => {
    const next = clamp(to)
    at.current = next
    if (scroller.current) scrollToPage(scroller.current, next)
    if (next !== current) report(next)
  }

  // A page set from outside (the prop, or the one the viewer opens on) is scrolled to.
  useEffect(() => {
    // Between two documents there are no pages: the next one starts at the top.
    if (total === 0) at.current = 1
    if (total === 0 || at.current === current || !scroller.current) return
    at.current = current
    scrollToPage(scroller.current, current)
  }, [current, total])

  // A zoom keeps the reader on the same spot of the current page. The spot is read before the zoom:
  // after it, the browser has already clamped the scroll position to the smaller content.
  const spot = useRef<Spot | null>(null)
  const zoomTo = (next: number): void => {
    const box = scroller.current
    if (box) spot.current = readSpot(box, current, scale)
    setZoom(next)
  }
  useLayoutEffect(() => {
    const from = spot.current
    spot.current = null
    if (scroller.current && from) restoreSpot(scroller.current, from, scale / from.scale)
  }, [scale])

  const name = (n: number): string => `${title}, ${t('lightbox.position', n, total)}`
  const width = { width: `${scale * 100}%` }

  return (
    <div
      data-slot="document-viewer"
      className={cn('flex h-full max-h-dvh min-h-0 flex-col gap-2', className)}
    >
      <div
        data-slot="document-viewer-bar"
        className="flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-2"
      >
        {!picture && (
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              shape="icon"
              aria-label={t('common.previous')}
              disabled={total === 0 || current === 1}
              onClick={() => go(current - 1)}
            >
              <Glyph d="M10 3 5 8l5 5" className="rtl:rotate-180" />
            </Button>
            <PageField page={current} total={total} onJump={go} />
            <Button
              variant="ghost"
              shape="icon"
              aria-label={t('common.next')}
              disabled={total === 0 || current === total}
              onClick={() => go(current + 1)}
            >
              <Glyph d="M6 3l5 5-5 5" className="rtl:rotate-180" />
            </Button>
          </div>
        )}
        <div className="ms-auto flex items-center gap-1">
          <Button
            variant="ghost"
            shape="icon"
            aria-label={t('common.zoomOut')}
            disabled={total === 0 || zoom === 0}
            onClick={() => zoomTo(zoom - 1)}
          >
            <Glyph d="M3.5 8h9" />
          </Button>
          <output className="w-12 text-center text-sm text-muted-foreground tabular-nums">
            {f.number(scale, PERCENT)}
          </output>
          <Button
            variant="ghost"
            shape="icon"
            aria-label={t('common.zoomIn')}
            disabled={total === 0 || zoom === ZOOM.length - 1}
            onClick={() => zoomTo(zoom + 1)}
          >
            <Glyph d="M3.5 8h9M8 3.5v9" />
          </Button>
        </div>
      </div>
      {/* a scroll box must be reachable by keyboard */}
      <div
        ref={scroller}
        onScroll={follow}
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
        tabIndex={0}
        className="min-h-0 flex-auto overflow-auto rounded-inset bg-inset p-2 focus-ring [scrollbar-gutter:stable]"
      >
        {shown ? (
          <div data-slot="document-viewer-page" data-page={1} className="mx-auto" style={width}>
            <Picture blob={blob} title={title} onBroken={() => setBad(blob)} />
          </div>
        ) : !picture && opened === null ? (
          <output className="block h-full" aria-label={t('common.loading')}>
            <Skeleton className="h-full min-h-60" />
          </output>
        ) : pdf !== undefined ? (
          <div className="flex flex-col gap-2">
            {Array.from({ length: total }, (_, index) => (
              <div
                // the pages of one document never reorder
                key={index}
                data-slot="document-viewer-page"
                data-page={index + 1}
                className="mx-auto shrink-0"
                style={width}
              >
                <PdfPage
                  pdf={pdf}
                  number={index + 1}
                  ratio={opened?.ratio ?? 1}
                  label={name(index + 1)}
                  scroller={scroller}
                />
              </div>
            ))}
          </div>
        ) : (
          <PageError />
        )}
      </div>
    </div>
  )
}
