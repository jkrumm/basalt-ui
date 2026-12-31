/**
 * The band under a page head (`PageSummary size="page"`, also inside a wrapper, or `underHead`'s
 * marker) on a padded page: it is no longer the
 * work surface's first line, so it keeps to the content's width, its tabs are underlined on the rule,
 * and the room under it does not follow the gutter: the page's own gap, or 16 px inside an app's
 * wrapper, where no gap applies.
 */
export const UNDER_HEAD = [
  '[[data-slot=page]:not([data-fill])_:is([data-size=page],:has([data-size=page]))~&]:mx-0 [[data-slot=page]:not([data-fill])_:is([data-size=page],:has([data-size=page]))~&]:mt-0 [[data-slot=page]:not([data-fill])_:is([data-size=page],:has([data-size=page]))~&]:mb-4 [[data-slot=page]:not([data-fill])_:is([data-size=page],:has([data-size=page]))~&]:px-0',
  '[[data-slot=page]:not([data-fill])>[data-slot=page-main]>:is([data-size=page],:has([data-size=page]))~&]:mb-0',
  '[[data-slot=page]:not([data-fill])_:is([data-size=page],:has([data-size=page]))~&_[data-slot=page-bar-tabs]]:-my-2',
  '[[data-slot=page]:not([data-fill])_:is([data-size=page],:has([data-size=page]))~&_[data-name=tabs-trigger]]:h-[calc(var(--tabs-h)+1rem)] [[data-slot=page]:not([data-fill])_:is([data-size=page],:has([data-size=page]))~&_[data-name=tabs-trigger]]:rounded-none [[data-slot=page]:not([data-fill])_:is([data-size=page],:has([data-size=page]))~&_[data-name=tabs-trigger]]:border-0 [[data-slot=page]:not([data-fill])_:is([data-size=page],:has([data-size=page]))~&_[data-name=tabs-trigger]]:border-b-2 [[data-slot=page]:not([data-fill])_:is([data-size=page],:has([data-size=page]))~&_[data-name=tabs-trigger]]:border-transparent [[data-slot=page]:not([data-fill])_:is([data-size=page],:has([data-size=page]))~&_[data-name=tabs-trigger]]:bg-transparent',
  '[[data-slot=page]:not([data-fill])_:is([data-size=page],:has([data-size=page]))~&_[data-name=tabs-trigger][aria-selected=true]]:border-foreground [[data-slot=page]:not([data-fill])_:is([data-size=page],:has([data-size=page]))~&_[data-name=tabs-trigger][aria-current=page]]:border-foreground',
]

/**
 * The phone search line under the band. After an `UNDER_HEAD` band it keeps the same 16 px below it
 * as above, inside an app's wrapper, and none where the page's gap applies.
 */
export const SEARCH_LINE = [
  'flex items-center gap-2 @wide:hidden in-data-fill:px-[max(var(--basalt-page-gutter,0px),--spacing(1))] in-data-fill:pt-2',
  '[[data-slot=page]:not([data-fill])_:is([data-size=page],:has([data-size=page]))~[data-slot=page-bar]+&]:mb-4',
  '[[data-slot=page]:not([data-fill])>[data-slot=page-main]>:is([data-size=page],:has([data-size=page]))~[data-slot=page-bar]+&]:mb-0',
]
