/**
 * The engine's mark constructors a `marks` function or a custom series' `draw` returns, so an app
 * draws its own marks from `basalt-ui/charts` alone. Each is the engine's function as it is.
 */
import { areaY as engineAreaY } from '@tanstack/charts/area'
import { dot as engineDot } from '@tanstack/charts/dot'
import { lineY as engineLineY } from '@tanstack/charts/line'
import { link as engineLink } from '@tanstack/charts/link'
import { rect as engineRect } from '@tanstack/charts/rect'
import { text as engineText } from '@tanstack/charts/text'

/**
 * A filled area from a baseline up to y, over the x of each datum.
 *
 * @useWhen a custom series or `marks` shades a region under values of its own
 * @neverWhen a metric is a series (`mark: 'line'` with `area`)
 * @instead lineY, CartesianChart
 *
 * @example
 * areaY(rows, { x: (d) => d.at, y: (d) => d.forecast, fill: ink(), opacity: 0.15 })
 */
export const areaY: typeof engineAreaY = engineAreaY

/**
 * One dot per datum.
 *
 * @useWhen a custom series or `marks` places points the kit draws no series for (a stem's head, an outlier ring)
 * @neverWhen the points are a metric (`mark: 'dot'`) or a line's own `getMarker`
 * @instead Lines, CartesianChart
 *
 * @example
 * dot(rows, { x: (d) => d.at, y: (d) => d.v, r: 3, fill: ink() })
 */
export const dot: typeof engineDot = engineDot

/**
 * A line through y over the x of each datum.
 *
 * @useWhen a custom series draws a line of its own: a fitted trend, a forecast segment
 * @neverWhen the line is a metric (`mark: 'line'`)
 * @instead Lines, CartesianChart
 *
 * @example
 * lineY(rows, { x: (d) => d.at, y: fit, stroke: ink(), strokeDasharray: '4 4' })
 */
export const lineY: typeof engineLineY = engineLineY

/**
 * A segment from one point to another per datum.
 *
 * @useWhen a custom series or `marks` joins two values: lollipop stems, a before and after
 * @neverWhen the two values are the edges of a range (`mark: 'band'`)
 * @instead CartesianChart
 *
 * @example
 * link(rows, { x1: (d) => d.name, x2: (d) => d.name, y1: () => 0, y2: (d) => d.left, stroke: ink() })
 */
export const link: typeof engineLink = engineLink

/**
 * A rectangle per datum between two x and two y values.
 *
 * @useWhen `marks` draws a cell or a span with data on all four edges
 * @neverWhen it is a bar (`mark: 'bar'` or `Bars`) or a named region of the plot (`zones`)
 * @instead Bars, CartesianChart
 *
 * @example
 * rect(rows, { x1: (d) => d.from, x2: (d) => d.to, y1: (d) => d.low, y2: (d) => d.high, fill: ink() })
 */
export const rect: typeof engineRect = engineRect

/**
 * A word per datum, placed at a point.
 *
 * @useWhen a mark needs its value or name written beside it; place it with `chartLabels`
 * @neverWhen a bar prints its own value (`values` on the bar series)
 * @instead Bars, chartLabels
 *
 * @example
 * text(placed, { x: (l) => l.x, y: (l) => l.y, text: (l) => l.text, fill: BASALT.ink, fontSize: BASALT.text.micro })
 */
export const text: typeof engineText = engineText
