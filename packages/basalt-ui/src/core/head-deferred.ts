/**
 * `CardBand`'s chunk of `head-parts`. Only ever imported dynamically: a bundler warns about a module
 * that is imported both ways, and `head-parts` is also the other frames' static import.
 */
export { HeadInfo, HeadMenu, HeadTool } from './head-parts'
