import type { Format } from '../format'
import type { BasaltMessages } from './index'

/**
 * The strings of the table parts (docs/v3/concepts/data-table.md section 6, i18n). Keys carry the
 * area prefix; each is referenced from exactly one file, which `messages.coverage.test.ts` holds.
 * The footer, filter and view strings join this list with the Issues that render them.
 */
export type TableMessages = Record<
  | 'table.selectRow'
  | 'table.selectAll'
  | 'table.actions'
  | 'table.empty'
  | 'table.noMatches'
  | 'table.noMatchesFilters'
  | 'table.forbidden'
  | 'table.notFound'
  | 'table.pager'
  | 'table.pagePrev'
  | 'table.pageNext'
  | 'table.pageSize'
  | 'table.loadMore'
  | 'table.rowRangeNone'
  | 'table.rowRangeUnknown'
  | 'table.search'
  | 'table.filterAdd'
  | 'table.filterColumn'
  | 'table.filtersClear'
  | 'table.filterValue'
  | 'table.filterNoOptions'
  | 'table.display'
  | 'table.chips'
  | 'table.opContains'
  | 'table.opAnyOf'
  | 'table.headerFilter'
  | 'table.rangeMin'
  | 'table.rangeMax'
  | 'table.optionSearch'
  | 'table.presets'
  | 'table.presetWeek'
  | 'table.presetMonth30'
  | 'table.presetThisMonth'
  | 'table.presetThisYear'
  | 'table.orderCategories'
  | 'table.orderReset'
  | 'table.orderHint'
  | 'table.bulk'
  | 'table.bulkClear'
  | 'table.sortAsc'
  | 'table.sortDesc'
  | 'table.sortClear'
  | 'table.hideColumn'
  | 'table.resetColumn'
  | 'table.moveStart'
  | 'table.moveEnd'
  | 'table.sortedAsc'
  | 'table.sortedDesc'
  | 'table.pinColumn'
  | 'table.unpinColumn'
  | 'table.views'
  | 'table.viewNone'
  | 'table.viewNew'
  | 'table.viewModified'
  | 'table.viewMenuSave'
  | 'table.viewMenuDiscard'
  | 'table.viewSetDefault'
  | 'table.viewUnsetDefault'
  | 'table.viewExport'
  | 'table.viewAdd'
  | 'table.viewAddShort'
  | 'table.viewFailed'
  | 'table.panelWide'
  | 'table.panelCustom'
  | 'table.panelName'
  | 'table.panelSharing'
  | 'table.panelShared'
  | 'table.panelPrivate'
  | 'table.panelDefaultView'
  | 'table.panelRowHeight'
  | 'table.panelColumnWidth'
  | 'table.panelResetWidths'
  | 'table.panelAllShown'
  | 'table.panelFilter'
  | 'table.panelSortDefault'
  | 'table.panelGroup'
  | 'table.panelDuplicate'
  | 'table.panelExport'
  | 'table.panelRemove'
  | 'table.panelNameTaken'
  | 'table.panelPrivateHint'
  | 'table.panelSharedHint'
  | 'table.panelCompactRows'
  | 'table.panelDefaultRows'
  | 'table.panelComfortableRows'
  | 'table.panelCompactWidth'
  | 'table.panelDefaultWidth'
  | 'table.panelWideWidth'
  | 'table.panelHideAll'
  | 'table.panelLocked'
  | 'table.panelDirection'
  | 'table.panelAscending'
  | 'table.panelDescending'
  | 'table.panelCancel'
  | 'table.details'
  | 'table.rowsBelow'
  | 'table.aggSum'
  | 'table.aggMean'
  | 'table.aggMin'
  | 'table.aggMax'
  | 'table.aggCount'
  | 'table.rowNumber'
  | 'table.resetWidth'
  | 'table.groupNone'
  | 'table.layoutTable'
  | 'table.layoutList'
  | 'table.layoutBoard'
  | 'table.layoutGallery'
  | 'table.layoutTableHint'
  | 'table.layoutListHint'
  | 'table.layoutBoardHint'
  | 'table.layoutBoardStaticHint'
  | 'table.layoutGalleryHint'
  | 'table.viewAddLayout'
  | 'table.boardGroupBy'
  | 'table.cardSelect'
  | 'table.cardDeselect',
  string
> &
  Record<
    'table.groupRows' | 'table.allMatching' | 'table.selectAllMatching',
    (f: Format, count: number) => string
  > &
  Record<'table.rowRange', (f: Format, from: number, to: number, total: number) => string> &
  Record<
    | 'table.chipRemove'
    | 'table.columnActions'
    | 'table.viewCopyOf'
    | 'table.viewMenu'
    | 'table.panelTitleOf'
    | 'table.panelRemoveConfirm'
    | 'table.panelFilterOf'
    | 'table.resizeColumn'
    | 'table.groupBy'
    | 'table.summaryOf'
    | 'table.boardHint'
    | 'table.boardFailed'
    | 'table.selectGroup',
    (f: Format, name: string) => string
  > &
  Record<'table.cellFilter', (f: Format, header: string, value: string) => string> &
  Record<'table.rangeBetween', (f: Format, a: string, b: string) => string> &
  Record<
    | 'table.rangeFrom'
    | 'table.rangeTo'
    | 'table.dayFrom'
    | 'table.dayTo'
    | 'table.filterOf'
    | 'table.filteredBy'
    | 'table.orderOf'
    | 'table.dateRange'
    | 'table.optionsOf'
    | 'table.searchIn',
    (f: Format, value: string) => string
  > &
  Record<
    'table.trendUp' | 'table.trendDown' | 'table.trendFlat',
    (f: Format, before: string) => string
  > &
  Record<'table.fraction', (f: Format, part: number, whole: number) => string> &
  Record<
    'table.meterName',
    (f: Format, column: string, value: string, target: string | undefined) => string
  > &
  Record<'table.pageNumber', (f: Format, page: number) => string> &
  Record<'table.countdownLate' | 'table.countdownIn', (f: Format, days: number) => string> &
  Record<'table.displayHidden' | 'table.displayFrom', (f: Format, count: number) => string> &
  Record<'table.displayNever', string> &
  Record<'table.panelHidden' | 'table.panelActive', (f: Format, count: number) => string> &
  Record<'table.orderMoved', (f: Format, label: string, at: number, of: number) => string> &
  Record<'table.orderHandle', (f: Format, label: string, at: number, of: number) => string> &
  Record<'table.actionsHeader', string> &
  Record<'table.boolTrue', string> &
  Record<'table.boolFalse', string>

export const table = {
  'table.selectRow': 'Select row',
  'table.selectAll': 'Select all rows on this page',
  'table.selectGroup': (_f, name) =>
    name === '' ? 'Select the group' : `Select all rows in ${name}`,
  'table.actions': 'Row actions',
  'table.empty': 'The source returned no rows.',
  'table.noMatches': 'No rows match the current search and filters',
  'table.noMatchesFilters': 'No rows match the current filters',
  'table.forbidden': 'You do not have access to these rows',
  'table.notFound': 'These rows no longer exist',
  'table.pager': 'Pagination',
  'table.pagePrev': 'Previous page',
  'table.pageNext': 'Next page',
  'table.pageSize': 'Rows per page',
  'table.pageNumber': (f, page) => `Page ${f.number(page)}`,
  'table.loadMore': 'Load more',
  'table.rowRangeNone': 'No rows on this page',
  'table.rowRangeUnknown': 'Rows shown',
  'table.rowRange': (f, from, to, total) =>
    `${f.number(from)}–${f.number(to)} of ${f.number(total)}`,
  'table.search': 'Search rows',
  'table.filterAdd': '+ Filter',
  'table.filterColumn': 'Filter by column',
  'table.filtersClear': 'Clear all filters',
  'table.filterValue': 'Contains',
  'table.filterNoOptions': 'No matching value',
  'table.display': 'Display',
  'table.chips': 'Active filters',
  'table.opContains': 'contains',
  'table.opAnyOf': 'is',
  'table.headerFilter': 'Filter column...',
  'table.rangeMin': 'Min',
  'table.rangeMax': 'Max',
  'table.optionSearch': 'Search values',
  'table.presets': 'Quick ranges',
  'table.presetWeek': 'Last 7 days',
  'table.presetMonth30': 'Last 30 days',
  'table.presetThisMonth': 'This month',
  'table.presetThisYear': 'This year',
  'table.orderCategories': 'Order categories...',
  'table.orderReset': 'Reset to default',
  'table.orderHint': 'Drag a row, or press Alt with an arrow key',
  'table.bulk': 'Bulk actions',
  'table.bulkClear': 'Clear selection',
  'table.sortAsc': 'Sort ascending',
  'table.sortDesc': 'Sort descending',
  'table.sortClear': 'No sorting',
  'table.hideColumn': 'Hide column',
  'table.resetColumn': 'Reset column',
  'table.moveStart': 'Move to left end',
  'table.moveEnd': 'Move to right end',
  'table.sortedAsc': 'sorted ascending',
  'table.sortedDesc': 'sorted descending',
  'table.pinColumn': 'Pin column',
  'table.unpinColumn': 'Unpin column',
  'table.views': 'Views',
  'table.viewNone': 'All rows',
  'table.viewNew': 'New view',
  'table.viewModified': 'modified',
  'table.viewMenuSave': 'Save changes',
  'table.viewMenuDiscard': 'Discard changes',
  'table.viewSetDefault': 'Set as default',
  'table.viewUnsetDefault': 'Remove as default',
  'table.viewExport': 'Export',
  'table.viewAdd': 'Add view',
  'table.viewAddShort': 'View',
  'table.viewFailed': 'The views could not be updated',
  'table.panelWide': 'Wide',
  'table.panelCustom': 'Custom',
  'table.panelName': 'Name',
  'table.panelSharing': 'Sharing',
  'table.panelShared': 'Shared',
  'table.panelPrivate': 'Private',
  'table.panelDefaultView': 'Default view',
  'table.panelRowHeight': 'Row height',
  'table.panelColumnWidth': 'Column width',
  'table.panelResetWidths': 'Reset column widths',
  'table.panelAllShown': 'All shown',
  'table.panelFilter': 'Filter',
  'table.panelSortDefault': 'Default order',
  'table.panelGroup': 'Group',
  'table.panelDuplicate': 'Duplicate view',
  'table.panelExport': 'Export table',
  'table.panelRemove': 'Delete view',
  'table.panelNameTaken': 'Another view has this name. Pick another.',
  'table.panelPrivateHint': 'Only you see this view',
  'table.panelSharedHint': 'Everyone who can open this table sees it',
  'table.panelCompactRows': 'More rows on screen',
  'table.panelDefaultRows': 'Balanced for reading',
  'table.panelComfortableRows': 'Extra room around each row',
  'table.panelCompactWidth': 'Narrower columns, more of them in sight',
  'table.panelDefaultWidth': "Each column at its kind's width",
  'table.panelWideWidth': 'Wider columns, less truncation',
  'table.panelHideAll': 'Hide all',
  'table.panelLocked': 'Always shown',
  'table.panelDirection': 'Direction',
  'table.panelAscending': 'Ascending',
  'table.panelDescending': 'Descending',
  'table.panelCancel': 'Cancel',
  'table.details': 'Details',
  'table.rowsBelow': 'Rows below',
  'table.aggSum': 'Sum',
  'table.aggMean': 'Average',
  'table.aggMin': 'Min',
  'table.aggMax': 'Max',
  'table.aggCount': 'Count',
  'table.rowNumber': 'Row',
  'table.resetWidth': 'Reset width',
  'table.groupNone': 'Remove grouping',
  'table.layoutTable': 'Table',
  'table.layoutList': 'List',
  'table.layoutBoard': 'Board',
  'table.layoutGallery': 'Gallery',
  'table.layoutTableHint': 'Rows and columns to compare',
  'table.layoutListHint': 'One line per record',
  'table.layoutBoardHint': 'Cards in columns, moved by drag',
  'table.layoutBoardStaticHint': 'Cards in columns by state',
  'table.layoutGalleryHint': 'Cards in a grid',
  'table.viewAddLayout': 'Add a view',
  'table.boardGroupBy': 'Group by',
  'table.cardSelect': 'Select',
  'table.cardDeselect': 'Deselect',
  'table.countdownLate': (f, days) =>
    `${f.number(days)} ${f.plural(days) === 'one' ? 'day' : 'days'} late`,
  'table.countdownIn': (f, days) =>
    `in ${f.number(days)} ${f.plural(days) === 'one' ? 'day' : 'days'}`,
  'table.trendUp': (_f, before) => `up from ${before}`,
  'table.trendDown': (_f, before) => `down from ${before}`,
  'table.trendFlat': (_f, before) => `unchanged from ${before}`,
  'table.fraction': (f, part, whole) => `${f.number(part)} of ${f.number(whole)}`,
  'table.meterName': (_f, column, value, target) =>
    target === undefined
      ? `${column}: ${value}`
      : `${column}: ${value} against a target of ${target}`,
  'table.groupRows': (f, count) => (count === 1 ? '1 row' : `${f.number(count)} rows`),
  'table.allMatching': (f, count) => `All ${f.number(count)} rows selected`,
  'table.selectAllMatching': (f, count) => `Select all ${f.number(count)} rows`,
  'table.chipRemove': (_f, subject) => `Remove filter ${subject}`,
  'table.columnActions': (_f, header) => `${header} column actions`,
  'table.resizeColumn': (_f, header) => `Resize ${header}`,
  'table.groupBy': (_f, header) => `Group by ${header}`,
  'table.summaryOf': (_f, header) => `Summary of ${header}`,
  'table.boardHint': (f, header) =>
    `Drag a card to change its ${String(header).toLocaleLowerCase(f.locale)}`,
  'table.boardFailed': (_f, title) => `${title} could not move. It is back where it was.`,
  'table.viewCopyOf': (_f, name) => `${name} copy`,
  'table.viewMenu': (_f, name) => `${name} view actions`,
  'table.panelTitleOf': (_f, name) => `Edit view: ${name}`,
  'table.panelRemoveConfirm': (_f, name) => `Delete the view ${name}? It cannot be restored.`,
  'table.panelFilterOf': (_f, header) => `Filter: ${header}`,
  'table.cellFilter': (_f, header, value) => `Filter ${header} by ${value}`,
  'table.rangeBetween': (_f, from, to) => `${from} – ${to}`,
  'table.rangeFrom': (_f, value) => `≥ ${value}`,
  'table.rangeTo': (_f, value) => `≤ ${value}`,
  'table.dayFrom': (_f, value) => `from ${value}`,
  'table.dayTo': (_f, value) => `until ${value}`,
  'table.filterOf': (_f, header) => `Filter ${header}`,
  'table.filteredBy': (_f, value) => `filtered: ${value}`,
  'table.orderOf': (_f, header) => `Order of ${header}`,
  'table.dateRange': (_f, header) => `${header} range`,
  'table.optionsOf': (_f, header) => `${header} values`,
  'table.searchIn': (_f, label) => `Search ${label}`,
  'table.displayHidden': (f, hidden) => `Display, ${f.number(hidden)} hidden`,
  'table.displayFrom': (f, px) => `From ${f.number(px)} px`,
  'table.displayNever': 'Never shown',
  'table.panelHidden': (f, count) => `${f.number(count)} hidden`,
  'table.panelActive': (f, count) => `${f.number(count)} active`,
  'table.orderMoved': (f, label, at, of) =>
    `${label} moved to position ${f.number(at)} of ${f.number(of)}`,
  'table.orderHandle': (f, label, at, of) =>
    `Move ${label}, position ${f.number(at)} of ${f.number(of)}`,
  'table.actionsHeader': 'Actions',
  'table.boolTrue': 'true',
  'table.boolFalse': 'false',
} satisfies Partial<BasaltMessages>
