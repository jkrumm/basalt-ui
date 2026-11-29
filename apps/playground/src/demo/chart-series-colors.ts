/**
 * What the chart-series recipe pages share: the series pairs, the rule ink and the fixtures, wired once
 * so each page (`/recipes/chart-series` and one page per recipe) renders a recipe as it ships.
 */
import { BASALT } from 'basalt-ui/tokens'
import { REACH_SERIES } from './series'

/** The ink a reference rule takes: a threshold, not a series. */
export const RULE = { light: BASALT.inkMuted, dark: BASALT.inkMuted }

export const REACH = { ...REACH_SERIES, rule: RULE }
