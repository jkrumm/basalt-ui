/**
 * The Simplified Chinese message pack. Its terms follow `GLOSSARY.md` beside it.
 */
import type { Format } from '../core/format'
import type { BasaltMessages } from '../core/messages'

/** A step's working time. Rounded to the printed precision before the unit is picked, as in English. */
function stepDuration(f: Format, ms: number): string {
  const whole = Math.round(ms)
  if (whole < 1000) return `${f.number(whole)} 毫秒`
  const tenths = Math.round(ms / 100)
  if (tenths < 600) {
    return `${f.number(tenths / 10, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} 秒`
  }
  const minutes = Math.max(1, Math.floor(ms / 60_000))
  if (minutes < 60) return `${f.number(minutes)} 分钟`
  const rest = minutes % 60
  const hours = f.number(Math.floor(minutes / 60))
  return rest === 0 ? `${hours} 小时` : `${hours} 小时 ${f.number(rest)} 分钟`
}

/** Under a minute a run's time keeps a decimal, so a quick command does not read as zero. */
function runTime(f: Format, ms: number): string {
  return ms < 60_000
    ? f.number(ms / 1000, { style: 'unit', unit: 'second', maximumFractionDigits: 1 })
    : f.duration(ms, 'compact')
}

const COLOR_NAMES: ReadonlyMap<string, string> = new Map([
  ['neutral', '灰色'],
  ['brand', '品牌色'],
  ['good', '绿色'],
  ['warn', '琥珀色'],
  ['bad', '红色'],
  ['info', '蓝色'],
  ['chart-3', '青色'],
  ['chart-4', '紫色'],
])

const ACCENT_NAMES: ReadonlyMap<string, string> = new Map([
  ['blue', '蓝色'],
  ['violet', '紫色'],
  ['rose', '玫红色'],
  ['orange', '橙色'],
  ['green', '绿色'],
  ['teal', '青色'],
])

const STREAM_STATE: ReadonlyMap<string, string> = new Map([
  ['none', '无数据流'],
  ['idle', '空闲'],
  ['connecting', '连接中'],
  ['live', '已连接'],
  ['retrying', '重新连接中'],
  ['unauthorized', '未授权'],
  ['failed', '失败'],
  ['done', '已结束'],
])

const FILE_KINDS: ReadonlyMap<string, string> = new Map([
  ['image', '图片'],
  ['audio', '音频'],
  ['video', '视频'],
  ['text', '文本'],
])

const took = (f: Format, seconds: number | undefined): string =>
  seconds === undefined ? '' : ` · ${f.number(seconds)} 秒`

/**
 * Every built-in string in Simplified Chinese. Pass it to the provider with its locale; spread it under your own
 * overrides to change a word.
 *
 * @useWhen the app's reader reads Simplified Chinese
 * @neverWhen the string is the app's own: a pack holds the parts' built-in strings only
 * @instead BasaltProvider
 *
 * @example
 * <BasaltProvider locale="zh-Hans" messages={zhHans}>
 *   <App />
 * </BasaltProvider>
 */
export const zhHans: BasaltMessages = {
  // select
  'combobox.create': (_f, text) => `创建“${text}”`,
  'select.empty': '无匹配项',
  'select.error': (_f, cause) =>
    cause === ''
      ? '选项加载失败。重新输入即可重试。'
      : `选项加载失败：${cause}。重新输入即可重试。`,

  // dialogs
  'toast.viewport': '通知',
  'toast.undo': '撤销',
  'toast.details': '详情',
  'lightbox.pictures': '图片',
  'lightbox.position': (f, n, total) => `第 ${f.number(n)} 张，共 ${f.number(total)} 张`,

  // base
  'base.spinner.loading': '加载中',
  'base.password.show': '显示密码',
  'base.password.hide': '隐藏密码',
  'base.infoHint.label': (_f, term) => `“${term}”的含义`,
  'base.number.decrease': '减少',
  'base.number.increase': '增加',
  'base.matrix.all': '全部',
  'base.popup.list': '列表弹出层',
  'base.matrix.allForRow': (_f, row) => `“${row}”的全部项`,
  'base.matrix.allForColumn': (_f, column) => `所有行的“${column}”`,

  // date
  'date.rangePlaceholder': '选择日期范围',
  'date.time': '时间',
  'date.previousMonth': '上个月',
  'date.nextMonth': '下个月',
  'date.busy': '有安排',
  'date.range': (f, from, to) => `${f.date(from)} – ${f.date(to)}`,
  'date.rangeStart': (f, from) => `${f.date(from)} –`,

  // cards
  'cards.status': '状态',
  'cards.openNamed': (_f, name) => `打开“${name}”`,
  'cards.doAction': (_f, action) => `行动：${action}`,

  // lists
  'lists.noItems': '暂无可比较的项目',
  'lists.noRows': '暂无可列出的内容',
  'lists.noEvents': '暂无任何动态',
  'lists.yesterday': '昨天',
  'lists.thisWeek': '本周',
  'lists.earlierThisMonth': '本月更早',
  'lists.collapseBody': '收起',
  'lists.showMore': (f, n) => `显示更多（${f.number(n)}）`,
  'lists.rowsShown': (f, shown, total) => `已显示 ${f.number(shown)} 项，共 ${f.number(total)} 项`,
  'lists.eventCount': (f, n) => `${f.number(n)} 个事件`,
  'lists.stepFailed': '失败',
  'lists.stepColumn': '步骤',
  'lists.durationColumn': '耗时',
  'lists.timeColumn': '时间',
  'lists.detailColumn': '详情',
  'lists.noMail': '这里没有邮件',
  'lists.mailUnread': '未读',
  'lists.mailStar': '加星标',
  'lists.mailUnstar': '取消星标',
  'lists.mailActions': '邮件操作',
  'lists.mailAttachment': '有附件',
  'lists.mailDownload': (_f, name) => `下载“${name}”`,
  'lists.stepDuration': stepDuration,
  'lists.stepScale': (f, longest) => `条形长度以最长步骤（${stepDuration(f, longest)}）为基准`,
  'lists.stepScaleShared': (f, longest) => `条形长度以共享基准（${stepDuration(f, longest)}）为准`,

  // chain
  'chain.blocks': '阻塞',
  'chain.planned': '计划中',
  'chain.waitsOn': (_f, names) => `等待：${names}`,
  'chain.alsoWaitsOn': (_f, names) => `还在等待：${names}`,
  'chain.fit': '适应宽度',
  'chain.zoomLevel': (f, scale) => f.number(scale, { style: 'percent' }),
  'chain.focus': (_f, name) => `聚焦“${name}”`,
  'chain.focusNone': '指向某个节点即可聚焦',
  'chain.focusNoneTouch': '点按某个节点即可聚焦',
  'chain.controls': '链路视图',

  // order
  'order.alone': '不等待任何步骤，也不阻塞任何步骤',
  'order.decides': '决定结束时间',
  'order.waitsOn': (_f, names) => `等待 ${names}`,
  'order.after': (_f, names) => `在 ${names} 之后`,
  'order.steps': (f, count) => (count === 1 ? '1 个步骤' : `${f.number(count)} 个步骤`),
  'order.hangs': (f, name, more) =>
    more > 0 ? `结束时间取决于 ${name} 及其后的 ${f.number(more)} 步` : `结束时间取决于 ${name}`,

  // flow
  'flow.tools': '画布工具',
  'flow.pointer': '指针',
  'flow.hand': '抓手',
  'flow.fit': '缩放至适合大小',
  'flow.zoom': '缩放',
  'flow.zoomLevel': (f, scale) => f.number(scale, { style: 'percent' }),
  'flow.issues': (f, count) => `${f.number(count)} 个问题`,
  'flow.rowIssue': (_f, text) => `问题：${text}`,
  'flow.toFix': (f, count) =>
    count === 1 ? '运行前请修复此问题' : `运行前请修复这 ${f.number(count)} 个问题`,
  'flow.allSet': '所需内容已全部就绪',

  // kanban
  'kanban.moveUp': '上移',
  'kanban.moveDown': '下移',
  'kanban.moveTo': (_f, column) => `移至“${column}”`,
  'kanban.actionFor': (_f, action, title) => `${action}：${title}`,
  'kanban.moved': (_f, title, column, position, of) =>
    `“${title}”已移至“${column}”，第 ${position} 位，共 ${of} 位`,
  'kanban.movedTo': (_f, title, column) => `“${title}”已移至“${column}”`,
  'kanban.empty': '没有卡片',
  'kanban.addTo': (_f, place) => `添加到“${place}”`,

  // sortable
  'sortable.handle': (_f, name) => `调整“${name}”的顺序`,
  'sortable.hint': '拖动，或按上下方向键移动',
  'sortable.moved': (_f, name, position, of) => `“${name}”已移至第 ${position} 位，共 ${of} 位`,

  // tree
  'tree.newFile': '新建文件',
  'tree.newFolder': '新建文件夹',
  'tree.move': '移至…',
  'tree.copyPath': '复制路径',
  'tree.reveal': '在树中定位',
  'tree.expandBelow': '展开所有下级',
  'tree.collapseBelow': '折叠所有下级',
  'tree.unhide': '显示',
  'tree.customize': '图标和颜色…',
  'tree.empty': '这里还没有内容',
  'tree.filter': '按名称筛选',
  'tree.collapseAll': '全部折叠',
  'tree.sortManual': '手动顺序',
  'tree.sortName': '名称，A 到 Z',
  'tree.sortNameDesc': '名称，Z 到 A',
  'tree.showHidden': '显示隐藏项',
  'tree.revealActive': '定位到已打开的项目',
  'tree.moveHint': '用方向键选择文件夹，按 Enter 移动，按 Esc 取消',
  'tree.icon': '图标',
  'tree.reset': '重置',
  'tree.noMatch': (_f, query) => `没有与“${query}”匹配的内容`,
  'tree.moved': (_f, names, into) => `已将 ${names} 移至“${into}”`,
  'tree.colorName': (_f, token) => COLOR_NAMES.get(token) ?? String(token),

  // controls
  'controls.continue': '继续',
  'controls.review': '核对',
  'controls.reviewHelp': '请核对所有回答，或返回修改。',
  'controls.preview': '预览',
  'controls.appearance.scheme': '主题',
  'controls.appearance.light': '浅色',
  'controls.appearance.dark': '深色',
  'controls.appearance.system': '跟随系统',
  'controls.appearance.accent': '强调色',
  'controls.appearance.density': '密度',
  'controls.appearance.denseHelp': '控件高 28 px，显示的行最多。',
  'controls.appearance.normal': '常规',
  'controls.appearance.normalHelp': '控件高 32 px。',
  'controls.appearance.comfortableHelp': '控件高 40 px，便于点按。',
  'controls.appearance.panel': '内嵌',
  'controls.appearance.panelHelp': '页面位于圆角面板上。',
  'controls.appearance.flush': '铺满',
  'controls.appearance.flushHelp': '页面紧贴窗口边缘。手机上始终如此。',
  'controls.appearance.reset': '重置外观',
  'controls.appearance.accentName': (_f, name) => ACCENT_NAMES.get(name) ?? String(name),
  'controls.rangeFrom': (_f, name) => `${name}：起始值`,
  'controls.rangeTo': (_f, name) => `${name}：结束值`,
  'controls.typeToConfirm': (_f, word) => `输入“${word}”以确认`,
  'controls.stepOf': (f, n, total) => `第 ${f.number(n)} 步，共 ${f.number(total)} 步`,
  'controls.statusDone': '已完成',
  'controls.statusCurrent': '当前步骤',
  'controls.statusUpcoming': '未开始',
  'controls.stepperProgress': '进度',
  'controls.submitFailed': '请求失败，请重试。',

  // home
  'home.refreshFailed': '上次刷新失败，当前显示已保存的数据。',

  // filters
  'filters.showMore': '更多筛选条件',
  'filters.on': '开',
  'filters.off': '关',
  'filters.filter': '筛选',
  'filters.triggerName': (f, word, n) => (n > 0 ? `${word}（${f.number(n)}）` : word),
  'filters.showing': (f, shown, total) => `显示 ${f.number(shown)} 项，共 ${f.number(total)} 项`,
  'filters.moreFilters': (f, n) => `另外 ${f.number(n)} 个筛选条件`,

  // table
  'table.selectRow': '选择行',
  'table.selectGroup': (_f, name) => (name === '' ? '选择该分组' : `选择 ${name} 中的所有行`),
  'table.selectAll': '选择本页所有行',
  'table.actions': '行操作',
  'table.empty': '数据源未返回任何行。',
  'table.noMatches': '没有符合当前搜索和筛选条件的行',
  'table.noMatchesFilters': '没有符合当前筛选条件的行',
  'table.forbidden': '你无权访问这些行',
  'table.notFound': '这些行已不存在',
  'table.pager': '分页',
  'table.pagePrev': '上一页',
  'table.pageNext': '下一页',
  'table.pageSize': '每页行数',
  'table.pageNumber': (f, page) => `第 ${f.number(page)} 页`,
  'table.loadMore': '加载更多',
  'table.rowRangeNone': '本页没有行',
  'table.rowRangeUnknown': '当前显示的行',
  'table.rowRange': (f, from, to, total) =>
    `第 ${f.number(from)}–${f.number(to)} 行，共 ${f.number(total)} 行`,
  'table.search': '搜索行',
  'table.filterAdd': '+ 筛选条件',
  'table.filterColumn': '按列筛选',
  'table.filtersClear': '清除所有筛选条件',
  'table.filterValue': '包含',
  'table.filterNoOptions': '没有匹配的值',
  'table.display': '显示设置',
  'table.chips': '已应用的筛选条件',
  'table.opContains': '包含',
  'table.opAnyOf': '为',
  'table.headerFilter': '筛选此列…',
  'table.rangeMin': '最小值',
  'table.rangeMax': '最大值',
  'table.optionSearch': '搜索值',
  'table.presets': '快捷范围',
  'table.presetWeek': '最近 7 天',
  'table.presetMonth30': '最近 30 天',
  'table.presetThisMonth': '本月',
  'table.presetThisYear': '今年',
  'table.orderCategories': '调整类别顺序…',
  'table.orderReset': '恢复默认',
  'table.orderHint': '拖动某一行，或按 Alt 加方向键',
  'table.bulk': '批量操作',
  'table.bulkClear': '清除选择',
  'table.sortAsc': '升序排序',
  'table.sortDesc': '降序排序',
  'table.sortClear': '取消排序',
  'table.hideColumn': '隐藏列',
  'table.resetColumn': '重置此列',
  'table.moveStart': '移到最左侧',
  'table.moveEnd': '移到最右侧',
  'table.sortedAsc': '已升序排列',
  'table.sortedDesc': '已降序排列',
  'table.pinColumn': '固定列',
  'table.unpinColumn': '取消固定列',
  'table.views': '视图',
  'table.viewNone': '所有行',
  'table.viewNew': '新视图',
  'table.viewModified': '已修改',
  'table.viewMenuSave': '保存更改',
  'table.viewMenuDiscard': '放弃更改',
  'table.viewSetDefault': '设为默认',
  'table.viewUnsetDefault': '取消默认',
  'table.viewExport': '导出',
  'table.viewAdd': '添加视图',
  'table.viewAddShort': '视图',
  'table.viewFailed': '无法更新视图',
  'table.panelWide': '宽',
  'table.panelCustom': '自定义',
  'table.panelName': '名称',
  'table.panelSharing': '共享设置',
  'table.panelShared': '共享',
  'table.panelPrivate': '私有',
  'table.panelDefaultView': '默认视图',
  'common.yes': '是',
  'common.no': '否',
  'table.panelRowHeight': '行高',
  'table.panelColumnWidth': '列宽',
  'table.panelResetWidths': '重置列宽',
  'table.panelAllShown': '已全部显示',
  'table.panelFilter': '筛选条件',
  'table.panelSortDefault': '默认顺序',
  'table.panelGroup': '分组',
  'table.panelDuplicate': '创建视图副本',
  'table.panelExport': '导出表格',
  'table.panelRemove': '删除视图',
  'table.panelNameTaken': '已有同名视图，请换一个名称。',
  'table.panelPrivateHint': '仅你可见',
  'table.panelSharedHint': '能打开此表格的人都可见',
  'table.panelCompactRows': '屏幕上显示更多行',
  'table.panelDefaultRows': '疏密适中，便于阅读',
  'table.panelComfortableRows': '每行留白更多',
  'table.panelCompactWidth': '列更窄，可同时看到更多列',
  'table.panelDefaultWidth': '各列按其类型使用默认宽度',
  'table.panelWideWidth': '列更宽，内容截断更少',
  'table.panelHideAll': '全部隐藏',
  'table.panelLocked': '始终显示',
  'table.panelDirection': '排序方向',
  'table.panelAscending': '升序',
  'table.panelDescending': '降序',
  'table.panelCancel': '取消',
  'table.details': '详情',
  'table.rowsBelow': '下级行',
  'table.aggSum': '求和',
  'table.aggMean': '平均值',
  'table.aggMin': '最小值',
  'table.aggMax': '最大值',
  'table.aggCount': '计数',
  'table.rowNumber': '行号',
  'table.resetWidth': '重置宽度',
  'table.groupNone': '取消分组',
  'table.layoutTable': '表格',
  'table.layoutList': '列表',
  'table.layoutBoard': '看板',
  'table.layoutGallery': '画廊',
  'table.layoutTableHint': '用行和列进行比较',
  'table.layoutListHint': '每条记录一行',
  'table.layoutBoardHint': '分列排布卡片，拖动即可移动',
  'table.layoutBoardStaticHint': '按状态分列排布卡片',
  'table.layoutGalleryHint': '以网格排布卡片',
  'table.viewAddLayout': '添加视图',
  'table.boardGroupBy': '分组依据',
  'table.cardSelect': '选择',
  'table.cardDeselect': '取消选择',
  'table.countdownLate': (f, days) => `逾期 ${f.number(days)} 天`,
  'table.countdownIn': (f, days) => `${f.number(days)} 天后`,
  'table.trendUp': (_f, before) => `较 ${before} 上升`,
  'table.trendDown': (_f, before) => `较 ${before} 下降`,
  'table.trendFlat': (_f, before) => `与 ${before} 持平`,
  'table.fraction': (f, part, whole) => `${f.number(whole)} 中的 ${f.number(part)}`,
  'table.meterName': (_f, column, value, target) =>
    target === undefined ? `${column}：${value}` : `${column}：${value}，目标为 ${target}`,
  'table.groupRows': (f, count) => `${f.number(count)} 行`,
  'table.allMatching': (f, count) => `已选择全部 ${f.number(count)} 行`,
  'table.selectAllMatching': (f, count) => `选择全部 ${f.number(count)} 行`,
  'table.chipRemove': (_f, subject) => `移除筛选条件“${subject}”`,
  'table.resizeColumn': (_f, header) => `调整“${header}”列宽`,
  'table.groupBy': (_f, header) => `按“${header}”分组`,
  'table.summaryOf': (_f, header) => `“${header}”的汇总`,
  'table.boardHint': (_f, header) => `拖动卡片即可更改其“${header}”`,
  'table.boardFailed': (_f, title) => `无法移动“${title}”，它已回到原位。`,
  'table.viewCopyOf': (_f, name) => `${name} 副本`,
  'table.viewMenu': (_f, name) => `“${name}”视图操作`,
  'table.panelTitleOf': (_f, name) => `编辑视图：${name}`,
  'table.panelRemoveConfirm': (_f, name) => `要删除视图“${name}”吗？删除后无法恢复。`,
  'table.panelFilterOf': (_f, header) => `筛选条件：${header}`,
  'table.rangeBetween': (_f, from, to) => `${from} – ${to}`,
  'table.rangeFrom': (_f, value) => `≥ ${value}`,
  'table.rangeTo': (_f, value) => `≤ ${value}`,
  'table.dayFrom': (_f, value) => `${value} 起`,
  'table.dayTo': (_f, value) => `截至 ${value}`,
  'table.filterOf': (_f, header) => `筛选“${header}”`,
  'table.filteredBy': (_f, value) => `已筛选：${value}`,
  'table.orderOf': (_f, header) => `“${header}”的顺序`,
  'table.dateRange': (_f, header) => `“${header}”范围`,
  'table.optionsOf': (_f, header) => `“${header}”的值`,
  'table.searchIn': (_f, label) => `搜索“${label}”`,
  'table.displayHidden': (f, hidden) => `显示设置，已隐藏 ${f.number(hidden)} 项`,
  'table.displayFrom': (f, px) => `宽度达到 ${f.number(px)} px 时显示`,
  'table.displayNever': '任何宽度都不显示',
  'table.panelHidden': (f, count) => `已隐藏 ${f.number(count)} 项`,
  'table.panelActive': (f, count) => `已应用 ${f.number(count)} 个`,
  'table.orderMoved': (f, label, at, of) =>
    `“${label}”已移至第 ${f.number(at)} 位，共 ${f.number(of)} 位`,
  'table.orderHandle': (f, label, at, of) =>
    `移动“${label}”，当前第 ${f.number(at)} 位，共 ${f.number(of)} 位`,
  'table.actionsHeader': '操作',
  'table.boolTrue': '是',
  'table.boolFalse': '否',

  // live
  'live.connected': '实时',
  'live.polling': '轮询中',
  'live.reconnecting': '重新连接中',
  'live.offline': '离线',
  'live.unauthorized': '已退出登录',
  'live.name': '连接',
  'live.stream': '数据流',
  'live.lastEvent': '最近事件',
  'live.dataAge': '数据',
  'live.never': '暂无',
  'live.refresh': '刷新',
  'live.updated': (f, at) => `更新于 ${f.dateTime(at)}`,
  'live.streamState': (_f, stream) => STREAM_STATE.get(stream) ?? String(stream),

  // menu
  'menu.openInNewTab': '在新标签页中打开',
  'menu.copyValue': '复制值',
  'menu.pin': '固定',
  'menu.unpin': '取消固定',
  'menu.closeOthers': '关闭其他',
  'menu.removed': '已移除',

  // mark
  'mark.chartRole': '图表',
  'mark.noData': '没有测量值',
  'mark.noValue': '无数据',
  'mark.warnMark': '警告',
  'mark.badMark': '问题',
  'mark.openFrom': (_f, from) => `自 ${from} 起，尚未结束`,
  'mark.rangeBetween': (_f, from, to) => `${from} 至 ${to}`,
  'mark.comparedWith': (_f, reading, other) => `${reading}，对比值 ${other}`,
  'mark.summary': (_f, lo, hi, last) => `最小值 ${lo}，最大值 ${hi}，最新值 ${last}`,
  'mark.pastRuleFor': (_f, side, rule, spent) =>
    `${side === 'above' ? '高于' : '低于'} ${rule}，持续 ${spent}`,
  'mark.pastRuleShare': (_f, side, rule, share) =>
    `${side === 'above' ? '高于' : '低于'} ${rule}，占数据点的 ${share}`,

  // charts
  'charts.expand': (_f, title) => (title === '' ? '展开' : `展开“${title}”`),
  'charts.csv': '下载 CSV',
  'charts.nothingPlotted': '此范围内没有可绘制的数据。',
  'charts.loadingChart': '图表加载中',
  'charts.legend': '图例',
  'charts.amount': '数值',
  'charts.extremeHigh': '最高',
  'charts.extremeLow': '最低',
  'charts.runningTotal': '累计值',
  'charts.windowStart': '范围起点',
  'charts.windowEnd': '范围终点',
  'charts.rangeStart': '选区起点',
  'charts.compare': '所选区间的变化',
  'charts.compareMean': (_f, value) => `平均 ${value}`,
  'charts.compareZoom': '缩放',
  'charts.rangeEnd': '选区终点',
  'charts.rangeSpan': (_f, from, to, length) => `${from}至${to}，${length}`,
  'charts.rangeStep': (_f, at, length) => `${at}，${length}`,
  'charts.rangePoints': (f, n) => `${f.number(n)} 个数据点`,
  'charts.windowOf': (_f, name) => `${name}：范围`,
  'charts.value': '数值',
  'charts.flowOf': (_f, from, to) => `${from}至${to}`,
  'charts.shareOfSource': '占来源的比例',
  'charts.seriesSummary': (_f, name, lo, hi, last) =>
    `${name}：最小值 ${lo}，最大值 ${hi}，最新值 ${last}`,
  'charts.seriesCategories': (_f, name, list) => `${name}：${list}`,
  'charts.seriesNoData': (_f, name) => `${name}：无数据`,
  'charts.xHeader': 'x',
  'charts.reduced': (f, points) => `${f.number(points)} 个数据点，按每个像素的最高值和最低值绘制`,

  // ai
  'ai.toolRunning': '运行中',
  'ai.toolAwaitingApproval': '等待批准',
  'ai.toolDenied': '已拒绝',
  'ai.toolArguments': '参数',
  'ai.toolResult': '结果',
  'ai.toolShowAll': '显示全部',
  'ai.toolWaiting': '等待结果…',
  'ai.toolRetry': '重试',
  'ai.approve': '批准',
  'ai.deny': '拒绝',
  'ai.approved': '已批准',
  'ai.blockUnavailable': '无法显示此内容。',
  'ai.steps': (f, n, seconds) => `使用了 ${f.number(n)} 个工具${took(f, seconds)}`,
  'ai.stepsFailed': (f, n, failed, seconds) =>
    `使用了 ${f.number(n)} 个工具，${f.number(failed)} 个失败${took(f, seconds)}`,
  'ai.reasoned': (f, seconds) => `已完成推理${took(f, seconds)}`,
  'ai.thinking': '思考中',
  'ai.composerSend': '发送',
  'ai.composerStop': '停止',
  'ai.composerAdd': '添加',
  'ai.composerAttach': '添加附件',
  'ai.composerMention': '提及',
  'ai.composerFiles': '已添加的附件',
  'ai.composerRemoveFile': '移除',
  'ai.composerUploading': '上传中…',
  'ai.composerFailed': '失败',
  'ai.composerAbout': '引用内容',
  'ai.mentions': '可提及项',
  'ai.modelSearch': '搜索模型',
  'ai.modelsSelected': (f, n) => `已选 ${f.number(n)} 个模型`,
  'ai.models': (f, n) => `${f.number(n)} 个模型`,
  'ai.actions': '消息操作',
  'ai.actionCopy': '消息',
  'ai.actionRegenerate': '重新生成',
  'ai.actionGood': '回答得好',
  'ai.actionBad': '回答得不好',
  'ai.conversationLatest': '最新消息',
  'ai.conversationNew': (f, n) => `${f.number(n)} 条新消息`,

  // page
  'page.kindInfo': '提示',
  'page.kindGood': '成功',
  'page.kindWarn': '警告',
  'page.kindBad': '错误',
  'page.pinPanel': '停靠面板',
  'page.resizeList': '调整列表大小',
  'page.openFullPage': '打开完整页面',
  'page.closeRecord': '关闭记录',
  'page.itemAttention': '需要关注',
  'page.openAs': '打开方式',
  'page.presentPeek': '侧边面板',
  'page.presentWindow': '窗口',
  'page.presentPage': '完整页面',
  'page.presentDrawer': '抽屉',
  'page.presentCorner': '角落面板',
  'page.discardTitle': '放弃未保存的更改？',
  'page.discardDescription': '你对此记录的修改尚未保存。',
  'page.keepEditing': '继续编辑',
  'page.presentSheet': '抽屉面板',
  'page.resizeDrawer': '调整抽屉大小',
  'page.minimise': '最小化',
  'page.restore': '还原',
  'page.propertyEmpty': '未设置',
  'page.propertyInvalid': '错误：此值无效。',
  'page.propertyRange': (f, min, max) =>
    `错误：请输入 ${f.number(min)} 到 ${f.number(max)} 之间的数字。`,
  'page.minRead': (f, minutes) => `阅读约 ${f.number(minutes)} 分钟`,

  // runs
  'runs.list': '运行记录',
  'runs.waiting': '等待中',
  'runs.running': '运行中',
  'runs.waitingHint': '正在等待前一个命令。',
  'runs.stepOk': '成功',
  'runs.stepFailed': '失败',
  'runs.elapsed': (f, ms) => `已运行 ${f.duration(ms, 'compact')}。`,
  'runs.finished': (f, ms) => `用时 ${runTime(f, ms)}。`,
  'runs.failed': (_f, label) => `${label}：失败`,
  'runs.steps': (f, count) => `步骤（${f.number(count)}）`,

  // schedule
  'schedule.railContent': '日程旁的内容',
  'schedule.period': '时间段',
  'common.view': '视图',
  'schedule.day': '日',
  'schedule.week': '周',
  'schedule.month': '月',
  'schedule.allDay': '全天',
  'schedule.upNext': '接下来',
  'schedule.nothingNext': '没有其他安排',
  'schedule.days': '星期',
  'schedule.failed': '无法加载日程：请求失败。',
  'schedule.more': (f, n) => `还有 ${f.number(n)} 项`,
  'schedule.slot': (f, at) => `新建日程：${f.dateTime(at)}`,

  // common
  'common.dismiss': '关闭',
  'common.search': '搜索',
  'common.loading': '加载中…',
  'common.close': '关闭',
  'common.resizePanel': '调整面板大小',
  'common.done': '完成',
  'common.copy': '复制',
  'common.copyNamed': '复制 {label}',
  'common.copied': '已复制',
  'common.color': '颜色',
  'common.pickDate': '选择日期',
  'common.retry': '重试',
  'common.clearFilters': '清除筛选条件',
  'common.error.default': '无法加载此内容：请求失败。',
  'common.error.forbidden': '你无权访问此内容。',
  'common.error.notFound': '此内容已不存在。',
  'common.unavailable': '不可用',
  'common.today': '今天',
  'common.zoomIn': '放大',
  'common.zoomOut': '缩小',
  'common.showAll': '显示全部',
  'common.rename': '重命名',
  'common.duplicate': '创建副本',
  'common.delete': '删除',
  'common.addFavorite': '添加到收藏',
  'common.removeFavorite': '从收藏中移除',
  'common.hide': '隐藏',
  'common.sort': '排序',
  'common.default': '默认',
  'common.local': '局部',
  'common.useGlobal': '使用全局设置',
  'common.clear': '清除',
  'common.any': '不限',
  'common.back': '返回',
  'common.edit': '编辑',
  'common.previous': '上一个',
  'common.next': '下一个',
  'common.compact': '紧凑',
  'common.comfortable': '宽松',
  'common.layout': '布局',
  'common.filters': '筛选条件',
  'common.resetAll': '全部重置',
  'common.moveLeft': '左移',
  'common.moveRight': '右移',
  'common.columns': '列',
  'common.editView': '编辑视图',
  'common.copyLink': '复制链接',
  'common.discard': '放弃',
  'common.cancel': '取消',
  'common.confirm': '确认',
  'common.saveAsView': '另存为视图',
  'common.save': '保存',
  'common.none': '无',
  'common.summary': '汇总',
  'common.open': '打开',
  'common.onThisPage': '本页内容',
  'common.moreActions': '更多操作',
  'common.sentToChat': '发送到聊天',
  'common.closePanel': '关闭面板',
  'common.offline': '你已离线。网络恢复后将继续加载。',
  'common.refreshFailed': '刷新失败，当前显示之前的数据。',
  'common.updating': '更新中',
  'common.requestFailed': '请求失败。',
  'common.remove': (_f, label) => `移除“${label}”`,
  'common.actionsFor': (_f, name) => `“${name}”的操作`,
  'common.editField': (_f, label) => `编辑“${label}”`,
  'common.resetToGlobal': (_f, label) => `将“${label}”重置为全局设置`,
  'common.overridesGlobal': (_f, value) => `覆盖全局设置：${value}`,
  'common.selectNamed': (_f, name) => `选择“${name}”`,
  'common.filtersCount': (f, n) => (n > 0 ? `筛选条件（${f.number(n)}）` : '筛选条件'),
  'common.selectedCount': (f, n) => `已选 ${f.number(n)} 项`,
  'common.couldNotLoad': (_f, noun) => {
    const label = String(noun).trim()
    return label ? `无法加载“${label}”。` : '无法加载。'
  },
  'common.retryOn': (_f, noun) => {
    const label = String(noun).trim()
    return label ? `“重试”在“${label}”上。` : '“重试”在另一部分上。'
  },
  'common.moreCount': (f, n) => `另外 ${f.number(n)} 项`,
  'common.favorites': '收藏',
  'common.more': '更多',
  'common.unsavedChanges': '未保存的更改',
  'common.previousRecord': '上一条记录',
  'common.nextRecord': '下一条记录',
  'common.primary': '主要',

  // shell
  'shell.resizeSidebar': '调整侧边栏大小',
  'shell.switchWorkspace': '切换工作区',
  'shell.switchWorkspaceOf': (_f, name) => `切换工作区：${name}`,
  'shell.expand': '展开侧边栏',
  'shell.collapse': '收起侧边栏',
  'shell.containsActive': '包含当前页面',
  'shell.removeFavorite': (_f, label) => `将“${label}”从收藏中移除`,
  'shell.skip': '跳到主要内容',
  'shell.notFound': '未找到',
  'shell.signIn': '登录',
  'shell.signOut': '退出登录',
  'shell.accountMenu': '账户菜单',
  'shell.settings': '设置',
  'shell.paletteHint': '输入命令或页面名称',
  'shell.searchCommands': '搜索命令',
  'shell.preview': '结果预览',
  'shell.commandPalette': '命令面板',
  'shell.keyboardShortcuts': '键盘快捷键',
  'shell.pressToOpen': '按 ? 打开此列表。',
  'shell.toggleSidebar': '显示或隐藏侧边栏',
  'shell.groupShell': '界面',
  'shell.groupRecord': '记录',
  'shell.groupNavigate': '导航',
  'shell.groupGeneral': '通用',
  'shell.signBroken': '故障',
  'shell.signNew': '新',
  'shell.signWork': '进行中',
  'shell.goTo': (_f, name) => `前往“${name}”`,
  'shell.goToIn': (_f, name, section) => `前往“${name}” · ${section}`,
  'shell.badgeNew': (_f, label) => `${label}，有新内容`,
  'shell.badgeCount': (f, label, count) => `${label}，${f.number(count)}`,

  // content
  'content.diagram': '示意图',

  // diff
  'diff.binary': (_f, name) => `${name}：二进制文件，不显示。`,
  'diff.empty': (_f, name) => `${name}：没有可显示的更改。`,
  'diff.tooLarge': (_f, name, size) => `${name}：差异大小为 ${size}，过大，无法显示。`,
  'diff.renamed': (_f, from, to) => `已从 ${from} 重命名为 ${to}，内容未变。`,
  'diff.unmodified': '{count, plural, other {# 行未更改}}',
  'diff.moreContext': '未更改的行未显示',
  'diff.noNewline': '文件末尾没有换行符',
  'diff.file': '文件',

  // keys
  'keys.ctrl': 'Ctrl',
  'keys.alt': 'Alt',
  'keys.shift': 'Shift',
  'keys.win': 'Win',
  'keys.space': '空格',
  'keys.esc': 'Esc',
  'keys.then': '然后',

  // status
  'status.up': '上升：',
  'status.upGood': '上升（有利）：',
  'status.upBad': '上升（不利）：',
  'status.down': '下降：',
  'status.downGood': '下降（有利）：',
  'status.downBad': '下降（不利）：',
  'status.noChange': '无变化：',

  // upload
  'upload.browse': '浏览',
  'upload.replace': '替换文件',
  'upload.dropOr': (_f, action) => `将文件拖到此处，或${action}`,
  'upload.dropOneOr': (_f, action) => `将一个文件拖到此处，或${action}`,
  'upload.limits': (f, type, size, each, count) => {
    const parts = [type]
    if (size !== undefined) parts.push(`${each ? '单个' : ''}不超过 ${size}`)
    if (count !== undefined) parts.push(`最多 ${f.number(count)} 个文件`)
    return parts.filter((part) => part !== '').join('，')
  },
  'upload.onlyCount': (f, n) => `最多只能添加 ${f.number(n)} 个文件。`,
  'upload.notAccepted': (_f, name, type) =>
    type === '' ? `不支持“${name}”的文件类型。` : `不支持“${name}”的文件类型（仅支持 ${type}）。`,
  'upload.overSize': (_f, name, size) => `“${name}”超过 ${size}。`,
  'upload.fileKind': (_f, kind) => {
    const name = FILE_KINDS.get(kind)
    return name === undefined ? `${kind} 文件` : `${name}文件`
  },
  // A space separates "或" from a Latin or digit neighbour, never from a Han one.
  'upload.typeList': (_f, ...types) => {
    const head = types.slice(0, -1).join('、')
    const last = types.at(-1) ?? ''
    const before = /\p{Script=Han}$/u.test(head) ? '' : ' '
    const after = /^\p{Script=Han}/u.test(last) ? '' : ' '
    return `${head}${before}或${after}${last}`
  },
}
