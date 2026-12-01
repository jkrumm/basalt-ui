// @invalid
import { format } from 'date-fns'
export const day = (d) => format(d, 'MMM d')
// @invalid
import { format as show } from 'date-fns'
export const clock = (d) => show(d, 'HH:mm')
// @invalid
import { formatDistanceToNow } from 'date-fns'
export const ago = (d) => formatDistanceToNow(d)
// @invalid
import format from 'date-fns/format'
export const day = (d) => format(d, 'PPP')
// @invalid
import { formatInTimeZone } from 'date-fns-tz'
export const at = (d) => formatInTimeZone(d, 'Europe/Berlin', 'd MMM yyyy')
// @invalid
import * as dates from 'date-fns'
export const day = (d) => dates.format(d, 'dd.MM.yyyy')
// @invalid
import dayjs from 'dayjs'
export const day = (d) => dayjs(d).format('D MMM')
// @invalid
import moment from 'moment'
export const ago = (d) => moment(d).fromNow()
// @invalid
import { DateTime } from 'luxon'
export const day = (d) => DateTime.fromJSDate(d).toFormat('d LLL')
// @invalid
import { format } from 'd3-format'
export const pct = format('.1%')
// @invalid
import { timeFormat } from 'd3-time-format'
export const tick = timeFormat('%b %d')
// @valid
import { format } from 'date-fns'
export const iso = (d) => [format(d, 'yyyy-MM-dd'), format(d, "yyyy-MM-dd'T'HH:mm:ssxxx"), format(d, 'yyyy-MM')]
// @valid
import { formatInTimeZone } from 'date-fns-tz'
export const iso = (d) => formatInTimeZone(d, 'UTC', 'yyyy-MM-dd')
// @valid
import { utcFormat } from 'd3-time-format'
export const iso = utcFormat('%Y-%m-%d')
// @valid
import dayjs from 'dayjs'
export const iso = (d) => [dayjs(d).format(), dayjs(d).format('YYYY-MM-DD'), message.format('hello {name}')]
// @valid
import { addDays, parseISO } from 'date-fns'
export const next = (d) => addDays(parseISO(d), 1)
// @valid
import { format } from './format'
export const day = (d) => format(d, 'MMM d')
// @valid
export const text = (m) => m.format('D MMM')
