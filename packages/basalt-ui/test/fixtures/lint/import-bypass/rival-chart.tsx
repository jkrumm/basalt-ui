// Fixture: import-boundary/rival-chart. A chart package on no ban row, outside the stack.
// @invalid
import { createChart } from 'lightweight-charts'
// @invalid
import { ResponsiveFunnelChart } from 'some-chart-kit'
// @valid
import { PieChart } from 'react-feather'
// @valid
import { Lines } from 'basalt-ui/charts'
// @valid
import { rechartsLike } from 'recharts-like'
// @valid
import { Chart as ChartIcon } from 'iconsax-react'
// @invalid
import { createChart } from 'lightweight-charts'
export const draw = (el) => createChart(el)
// @invalid
import { DrawingManager } from 'lightweight-charts-drawing'
// @invalid
import 'some-charts/style.css'
