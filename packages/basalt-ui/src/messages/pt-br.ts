/**
 * The Brazilian Portuguese message pack. Its terms follow `GLOSSARY.md` beside it.
 */
import type { Format } from '../core/format'
import type { BasaltMessages } from '../core/messages'

/** A step's working time: round to the printed precision first, then pick the unit. */
function stepDuration(f: Format, ms: number): string {
  const whole = Math.round(ms)
  if (whole < 1000) return `${f.number(whole)} ms`
  const tenths = Math.round(ms / 100)
  if (tenths < 600) {
    return `${f.number(tenths / 10, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} s`
  }
  const minutes = Math.max(1, Math.floor(ms / 60_000))
  if (minutes < 60) return `${f.number(minutes)} min`
  const rest = minutes % 60
  const hours = f.number(Math.floor(minutes / 60))
  return rest === 0 ? `${hours} h` : `${hours} h ${f.number(rest)} min`
}

/** The seconds a reasoning trace took, when this client watched it run. */
const took = (f: Format, seconds: number | undefined): string =>
  seconds === undefined ? '' : ` · ${f.number(seconds)} s`

const STREAM_STATE: ReadonlyMap<string, string> = new Map([
  ['none', 'Sem transmissão'],
  ['idle', 'Em repouso'],
  ['connecting', 'Conectando'],
  ['live', 'Conectada'],
  ['retrying', 'Reconectando'],
  ['unauthorized', 'Não autorizada'],
  ['failed', 'Falhou'],
  ['done', 'Encerrada'],
])

/** Under a minute a run's time keeps a decimal, so a quick command does not read as zero. */
function runTime(f: Format, ms: number): string {
  return ms < 60_000
    ? f.number(ms / 1000, { style: 'unit', unit: 'second', maximumFractionDigits: 1 })
    : f.duration(ms, 'compact')
}

const COLOR_NAMES: ReadonlyMap<string, string> = new Map([
  ['neutral', 'Cinza'],
  ['brand', 'Marca'],
  ['good', 'Verde'],
  ['warn', 'Âmbar'],
  ['bad', 'Vermelho'],
  ['info', 'Azul'],
  ['chart-3', 'Verde-azulado'],
  ['chart-4', 'Violeta'],
])

const ACCENT_COLOR_NAMES: ReadonlyMap<string, string> = new Map([
  ['blue', 'Azul'],
  ['violet', 'Violeta'],
  ['rose', 'Rosa'],
  ['orange', 'Laranja'],
  ['green', 'Verde'],
  ['teal', 'Verde-azulado'],
])

const FILE_KINDS: ReadonlyMap<string, string> = new Map([
  ['image', 'imagens'],
  ['audio', 'arquivos de áudio'],
  ['video', 'vídeos'],
  ['text', 'arquivos de texto'],
])

/**
 * Every built-in string in Brazilian Portuguese. Pass it to the provider with its locale; spread it
 * under your own overrides to change a word.
 *
 * @useWhen the app's reader reads Brazilian Portuguese
 * @neverWhen the string is the app's own: a pack holds the parts' built-in strings only
 * @instead BasaltProvider
 *
 * @example
 * <BasaltProvider locale="pt-BR" messages={ptBR}>
 *   <App />
 * </BasaltProvider>
 */
export const ptBR: BasaltMessages = {
  // select
  'combobox.create': (_f, text) => `Criar “${text}”`,
  'select.empty': 'Nenhum resultado',
  'select.error': (_f, cause) =>
    cause === ''
      ? 'Não foi possível carregar as opções. Digite novamente para tentar de novo.'
      : `Não foi possível carregar as opções: ${cause}. Digite novamente para tentar de novo.`,

  // dialogs
  'toast.viewport': 'Notificações',
  'toast.undo': 'Desfazer',
  'toast.details': 'Detalhes',
  'lightbox.pictures': 'Imagens',
  'lightbox.position': (f, n, total) => `${f.number(n)} de ${f.number(total)}`,

  // photos
  'photos.stage': 'Visualizador de fotos',
  'photos.failed': 'Esta foto não foi carregada',

  // base
  'base.spinner.loading': 'Carregando',
  'base.password.show': 'Mostrar senha',
  'base.password.hide': 'Ocultar senha',
  'base.infoHint.label': (_f, term) => `O que significa “${term}”`,
  'base.number.decrease': 'Diminuir',
  'base.number.increase': 'Aumentar',
  'base.matrix.all': 'Tudo',
  'base.popup.list': 'Pop-up de lista',
  'base.matrix.allForRow': (_f, row) => `Tudo em ${row}`,
  'base.matrix.allForColumn': (_f, column) => `${column} em todas as linhas`,

  // date
  'date.rangePlaceholder': 'Escolher um período',
  'date.time': 'Hora',
  'date.previousMonth': 'Mês anterior',
  'date.nextMonth': 'Próximo mês',
  'date.busy': 'ocupado',
  'date.range': (f, from, to) => `${f.date(from)} – ${f.date(to)}`,
  'date.rangeStart': (f, from) => `${f.date(from)} –`,

  // cards
  'cards.status': 'Status',
  'cards.openNamed': (_f, name) => `Abrir ${name}`,
  'cards.doAction': (_f, action) => `Ação: ${action}`,

  // lists
  'lists.noItems': 'Ainda não há nada para comparar',
  'lists.noRows': 'Ainda não há nada para mostrar',
  'lists.noEvents': 'Nada aconteceu ainda',
  'lists.yesterday': 'Ontem',
  'lists.thisWeek': 'Esta semana',
  'lists.earlierThisMonth': 'Antes neste mês',
  'lists.collapseBody': 'Menos',
  'lists.showMore': (f, n) => `Mostrar mais (${f.number(n)})`,
  'lists.rowsShown': (f, shown, total) => `Mostrando ${f.number(shown)} de ${f.number(total)}`,
  'lists.eventCount': (f, n) => `${f.number(n)} ${f.plural(n) === 'one' ? 'evento' : 'eventos'}`,
  'lists.stepFailed': 'Falhou',
  'lists.stepColumn': 'Etapa',
  'lists.durationColumn': 'Duração',
  'lists.timeColumn': 'Horário',
  'lists.usualColumn': 'Duração habitual',
  'lists.stepUsualMark': 'Uma marca numa barra indica a duração habitual da etapa',
  'lists.detailColumn': 'Detalhe',
  'lists.noMail': 'Nenhum e-mail aqui',
  'lists.mailUnread': 'Não lido',
  'lists.mailStar': 'Marcar com estrela',
  'lists.mailUnstar': 'Remover estrela',
  'lists.mailActions': 'Ações do e-mail',
  'lists.mailAttachment': 'Com anexos',
  'lists.mailDownload': (_f, name) => `Baixar ${name}`,
  'lists.pictureFailed': 'Não carregada',
  'lists.stepDuration': stepDuration,
  'lists.stepScale': (f, longest) =>
    `Barras em escala pela etapa mais longa, ${stepDuration(f, longest)}`,
  'lists.stepScaleShared': (f, longest) =>
    `Barras em escala compartilhada, ${stepDuration(f, longest)}`,
  'lists.stepScaleUsual': (f, longest) =>
    `Barras em escala pela maior duração habitual, ${stepDuration(f, longest)}`,

  // chain
  'chain.blocks': 'Bloqueia',
  'chain.planned': 'Planejado',
  'chain.waitsOn': (_f, names) => `Aguarda ${names}`,
  'chain.alsoWaitsOn': (_f, names) => `Também aguarda ${names}`,
  'chain.fit': 'Ajustar à largura',
  'chain.zoomLevel': (f, scale) => f.number(scale, { style: 'percent' }),
  'chain.focus': (_f, name) => `Focar em ${name}`,
  'chain.focusNone': 'Aponte para um nó para focar nele',
  'chain.focusNoneTouch': 'Toque em um nó para focar nele',
  'chain.controls': 'Visualização da cadeia',

  // order
  'order.alone': 'Não esperam nada e não seguram nada',
  'order.decides': 'Decide o fim',
  'order.waitsOn': (_f, names) => `Aguarda ${names}`,
  'order.after': (_f, names) => `depois de ${names}`,
  'order.steps': (f, count) => (count === 1 ? '1 etapa' : `${f.number(count)} etapas`),
  'order.hangs': (f, name, more) =>
    more > 0
      ? `O fim depende de ${name} e de ${f.number(more)} depois`
      : `O fim depende de ${name}`,
  // change
  'change.shipped': 'entregue',
  'change.working': 'em andamento',
  'change.ready': 'pode começar',
  'change.blocked': 'ainda não pode começar',
  'change.stuck': 'travado',
  'change.asks': 'aguarda você',

  // flow
  'flow.tools': 'Ferramentas da tela',
  'flow.pointer': 'Ponteiro',
  'flow.hand': 'Mão',
  'flow.fit': 'Ajustar à tela',
  'flow.zoom': 'Zoom',
  'flow.zoomLevel': (f, scale) => f.number(scale, { style: 'percent' }),
  'flow.issues': (f, count) => (count === 1 ? '1 problema' : `${f.number(count)} problemas`),
  'flow.rowIssue': (_f, text) => `Problema: ${text}`,
  'flow.toFix': (f, count) =>
    count === 1
      ? 'Corrija isto antes de executar'
      : `Corrija estes ${f.number(count)} problemas antes de executar`,
  'flow.allSet': 'Tudo o que é preciso está aqui',

  // kanban
  'kanban.moveUp': 'Mover para cima',
  'kanban.moveDown': 'Mover para baixo',
  'kanban.moveTo': (_f, column) => `Mover para ${column}`,
  'kanban.actionFor': (_f, action, title) => `${action}: ${title}`,
  'kanban.moved': (_f, title, column, position, of) =>
    `${title} foi para ${column}, posição ${position} de ${of}`,
  'kanban.movedTo': (_f, title, column) => `${title} foi para ${column}`,
  'kanban.empty': 'Nenhum cartão',
  'kanban.addTo': (_f, place) => `Adicionar a ${place}`,

  // sortable
  'sortable.handle': (_f, name) => `Reordenar ${name}`,
  'sortable.hint': 'Arraste ou pressione as setas para cima e para baixo para mover',
  'sortable.moved': (_f, name, position, of) => `${name} foi para a posição ${position} de ${of}`,

  // tree
  'tree.newFile': 'Novo arquivo',
  'tree.newFolder': 'Nova pasta',
  'tree.move': 'Mover para…',
  'tree.copyPath': 'Copiar caminho',
  'tree.reveal': 'Mostrar na árvore',
  'tree.expandBelow': 'Expandir tudo a partir daqui',
  'tree.collapseBelow': 'Recolher tudo a partir daqui',
  'tree.unhide': 'Reexibir',
  'tree.customize': 'Ícone e cor…',
  'tree.empty': 'Ainda não há nada aqui',
  'tree.filter': 'Filtrar por nome',
  'tree.collapseAll': 'Recolher tudo',
  'tree.sortManual': 'Ordem manual',
  'tree.sortName': 'Nome, de A a Z',
  'tree.sortNameDesc': 'Nome, de Z a A',
  'tree.showHidden': 'Mostrar ocultos',
  'tree.revealActive': 'Mostrar o item aberto',
  'tree.moveHint': 'Escolha uma pasta com as setas, Enter para mover, Esc para cancelar',
  'tree.icon': 'Ícone',
  'tree.reset': 'Redefinir',
  'tree.noMatch': (_f, query) => `Nada corresponde a “${query}”`,
  'tree.moved': (_f, names, into) => `Agora em ${into}: ${names}`,
  'tree.colorName': (_f, token) => COLOR_NAMES.get(token) ?? String(token),

  // controls
  'controls.continue': 'Continuar',
  'controls.review': 'Revisão',
  'controls.reviewHelp': 'Confira cada resposta ou volte para alterá-la.',
  'controls.preview': 'Pré-visualização',
  'controls.appearance.scheme': 'Tema',
  'controls.appearance.light': 'Claro',
  'controls.appearance.dark': 'Escuro',
  'controls.appearance.system': 'Sistema',
  'controls.appearance.accent': 'Cor de destaque',
  'controls.appearance.density': 'Densidade',
  'controls.appearance.denseHelp': 'Controles de 28 px, o máximo de linhas.',
  'controls.appearance.normal': 'Normal',
  'controls.appearance.normalHelp': 'Controles de 32 px.',
  'controls.appearance.comfortableHelp': 'Controles de 40 px, fáceis de tocar.',
  'controls.appearance.panel': 'Com margem',
  'controls.appearance.panelHelp': 'A página fica sobre um painel arredondado.',
  'controls.appearance.flush': 'De borda a borda',
  'controls.appearance.flushHelp': 'A página vai até a borda da janela. No celular, sempre.',
  'controls.appearance.reset': 'Redefinir aparência',
  'controls.appearance.accentName': (_f, name) =>
    ACCENT_COLOR_NAMES.get(name) ?? String(name).charAt(0).toUpperCase() + String(name).slice(1),
  'controls.rangeFrom': (_f, name) => `${name}: de`,
  'controls.rangeTo': (_f, name) => `${name}: até`,
  'controls.typeToConfirm': (_f, word) => `Digite ${word} para confirmar`,
  'controls.stepOf': (f, n, total) => `Etapa ${f.number(n)} de ${f.number(total)}`,
  'controls.statusDone': 'concluída',
  'controls.statusCurrent': 'etapa atual',
  'controls.statusUpcoming': 'não iniciada',
  'controls.stepperProgress': 'Progresso',
  'controls.submitFailed': 'A solicitação falhou. Tente novamente.',

  // home
  'home.refreshFailed': 'Mostrando dados salvos. A última atualização falhou.',

  // filters
  'filters.showMore': 'Mais filtros',
  'filters.on': 'Ativado',
  'filters.off': 'Desativado',
  'filters.filter': 'Filtrar',
  'filters.triggerName': (f, word, n) => (n > 0 ? `${word} (${f.number(n)})` : word),
  'filters.showing': (f, shown, total) => `Mostrando ${f.number(shown)} de ${f.number(total)}`,
  'filters.moreFilters': (f, n) => `Mais filtros (${f.number(n)})`,

  // table
  'table.selectRow': 'Selecionar linha',
  'table.selectGroup': (_f, name) =>
    name === '' ? 'Selecionar o grupo' : `Selecionar todas as linhas de ${name}`,
  'table.selectAll': 'Selecionar todas as linhas desta página',
  'table.actions': 'Ações da linha',
  'table.empty': 'A fonte não retornou nenhuma linha.',
  'table.noMatches': 'Nenhuma linha corresponde à busca e aos filtros',
  'table.noMatchesFilters': 'Nenhuma linha corresponde aos filtros',
  'table.forbidden': 'Você não tem acesso a estas linhas',
  'table.notFound': 'Estas linhas não existem mais',
  'table.pager': 'Paginação',
  'table.pagePrev': 'Página anterior',
  'table.pageNext': 'Próxima página',
  'table.pageSize': 'Linhas por página',
  'table.pageNumber': (f, page) => `Página ${f.number(page)}`,
  'table.loadMore': 'Carregar mais',
  'table.rowRangeNone': 'Nenhuma linha nesta página',
  'table.rowRangeUnknown': 'Linhas exibidas',
  'table.rowRange': (f, from, to, total) =>
    `${f.number(from)}–${f.number(to)} de ${f.number(total)}`,
  'table.search': 'Buscar linhas',
  'table.filterAdd': '+ Filtro',
  'table.filterColumn': 'Filtrar por coluna',
  'table.filtersClear': 'Limpar todos os filtros',
  'table.filterValue': 'Contém',
  'table.filterNoOptions': 'Nenhum valor corresponde',
  'table.display': 'Exibição',
  'table.chips': 'Filtros ativos',
  'table.opContains': 'contém',
  'table.opAnyOf': 'é',
  'table.headerFilter': 'Filtrar coluna...',
  'table.rangeMin': 'Mín.',
  'table.rangeMax': 'Máx.',
  'table.optionSearch': 'Buscar valores',
  'table.presets': 'Períodos rápidos',
  'table.presetWeek': 'Últimos 7 dias',
  'table.presetMonth30': 'Últimos 30 dias',
  'table.presetThisMonth': 'Este mês',
  'table.presetThisYear': 'Este ano',
  'table.orderCategories': 'Ordenar categorias...',
  'table.orderReset': 'Voltar à ordem padrão',
  'table.orderHint': 'Arraste uma linha ou pressione Alt com uma seta',
  'table.bulk': 'Ações em massa',
  'table.bulkClear': 'Limpar seleção',
  'table.sortAsc': 'Ordem crescente',
  'table.sortDesc': 'Ordem decrescente',
  'table.sortClear': 'Sem ordenação',
  'table.hideColumn': 'Ocultar coluna',
  'table.resetColumn': 'Redefinir coluna',
  'table.moveStart': 'Mover para o extremo esquerdo',
  'table.moveEnd': 'Mover para o extremo direito',
  'table.sortedAsc': 'em ordem crescente',
  'table.sortedDesc': 'em ordem decrescente',
  'table.pinColumn': 'Fixar coluna',
  'table.unpinColumn': 'Desafixar coluna',
  'table.views': 'Visualizações',
  'table.viewNone': 'Todas as linhas',
  'table.viewNew': 'Nova visualização',
  'table.viewModified': 'alterada',
  'table.viewMenuSave': 'Salvar alterações',
  'table.viewMenuDiscard': 'Descartar alterações',
  'table.viewSetDefault': 'Definir como padrão',
  'table.viewUnsetDefault': 'Remover como padrão',
  'table.viewExport': 'Exportar',
  'table.viewAdd': 'Adicionar visualização',
  'table.viewAddShort': 'Visualização',
  'table.viewFailed': 'Não foi possível atualizar as visualizações',
  'table.panelWide': 'Larga',
  'table.panelCustom': 'Personalizada',
  'table.panelName': 'Nome',
  'table.panelSharing': 'Compartilhamento',
  'table.panelShared': 'Compartilhada',
  'table.panelPrivate': 'Privada',
  'table.panelDefaultView': 'Visualização padrão',
  'common.yes': 'Sim',
  'common.no': 'Não',
  'table.panelRowHeight': 'Altura da linha',
  'table.panelColumnWidth': 'Largura da coluna',
  'table.panelResetWidths': 'Redefinir larguras',
  'table.panelAllShown': 'Todas visíveis',
  'table.panelFilter': 'Filtro',
  'table.panelSortDefault': 'Ordenação padrão',
  'table.panelGroup': 'Agrupar',
  'table.panelDuplicate': 'Duplicar visualização',
  'table.panelExport': 'Exportar tabela',
  'table.panelRemove': 'Excluir visualização',
  'table.panelNameTaken': 'Outra visualização já usa este nome. Escolha outro.',
  'table.panelPrivateHint': 'Só você vê esta visualização',
  'table.panelSharedHint': 'Qualquer pessoa que possa abrir esta tabela a vê',
  'table.panelCompactRows': 'Mais linhas na tela',
  'table.panelDefaultRows': 'Equilibrada para leitura',
  'table.panelComfortableRows': 'Mais espaço em cada linha',
  'table.panelCompactWidth': 'Colunas mais estreitas, mais à vista',
  'table.panelDefaultWidth': 'Cada coluna na largura do seu tipo',
  'table.panelWideWidth': 'Colunas mais largas, menos texto cortado',
  'table.panelHideAll': 'Ocultar todas',
  'table.panelLocked': 'Sempre visível',
  'table.panelDirection': 'Direção',
  'table.panelAscending': 'Crescente',
  'table.panelDescending': 'Decrescente',
  'table.panelCancel': 'Cancelar',
  'table.details': 'Detalhes',
  'table.rowsBelow': 'Linhas subordinadas',
  'table.aggSum': 'Soma',
  'table.aggMean': 'Média',
  'table.aggMin': 'Mín.',
  'table.aggMax': 'Máx.',
  'table.aggCount': 'Contagem',
  'table.rowNumber': 'Linha',
  'table.resetWidth': 'Redefinir largura',
  'table.groupNone': 'Desagrupar',
  'table.layoutTable': 'Tabela',
  'table.layoutList': 'Lista',
  'table.layoutBoard': 'Quadro',
  'table.layoutGallery': 'Galeria',
  'table.layoutTableHint': 'Linhas e colunas para comparar',
  'table.layoutListHint': 'Uma linha por registro',
  'table.layoutBoardHint': 'Cartões arrastáveis em colunas',
  'table.layoutBoardStaticHint': 'Cartões em colunas por status',
  'table.layoutGalleryHint': 'Cartões em grade',
  'table.viewAddLayout': 'Adicionar uma visualização',
  'table.boardGroupBy': 'Agrupar por',
  'table.cardSelect': 'Selecionar',
  'table.cardDeselect': 'Desmarcar',
  'table.countdownLate': (f, days) =>
    `${f.number(days)} ${f.plural(days) === 'one' ? 'dia' : 'dias'} de atraso`,
  'table.countdownIn': (f, days) =>
    `em ${f.number(days)} ${f.plural(days) === 'one' ? 'dia' : 'dias'}`,
  'table.trendUp': (_f, before) => `alta em relação a ${before}`,
  'table.trendDown': (_f, before) => `queda em relação a ${before}`,
  'table.trendFlat': (_f, before) => `sem mudança em relação a ${before}`,
  'table.fraction': (f, part, whole) => `${f.number(part)} de ${f.number(whole)}`,
  'table.meterName': (_f, column, value, target) =>
    target === undefined ? `${column}: ${value}` : `${column}: ${value} para uma meta de ${target}`,
  'table.groupRows': (f, count) => (count === 1 ? '1 linha' : `${f.number(count)} linhas`),
  'table.allMatching': (f, count) => `Seleção: todas as linhas (${f.number(count)})`,
  'table.selectAllMatching': (f, count) => `Selecionar todas as linhas (${f.number(count)})`,
  'table.chipRemove': (_f, subject) => `Remover filtro: ${subject}`,
  'table.resizeColumn': (_f, header) => `Redimensionar ${header}`,
  'table.groupBy': (_f, header) => `Agrupar por ${header}`,
  'table.summaryOf': (_f, header) => `Resumo de ${header}`,
  'table.boardHint': (_f, header) => `Arraste um cartão para mudar o valor de “${header}”`,
  'table.boardFailed': (_f, title) => `Não foi possível mover ${title}. O cartão voltou ao lugar.`,
  'table.viewCopyOf': (_f, name) => `Cópia de ${name}`,
  'table.viewMenu': (_f, name) => `Ações da visualização ${name}`,
  'table.panelTitleOf': (_f, name) => `Editar visualização: ${name}`,
  'table.panelRemoveConfirm': (_f, name) =>
    `Excluir a visualização ${name}? Não será possível recuperá-la.`,
  'table.panelFilterOf': (_f, header) => `Filtro: ${header}`,
  'table.rangeBetween': (_f, from, to) => `${from} – ${to}`,
  'table.rangeFrom': (_f, value) => `≥ ${value}`,
  'table.rangeTo': (_f, value) => `≤ ${value}`,
  'table.dayFrom': (_f, value) => `a partir de ${value}`,
  'table.dayTo': (_f, value) => `até ${value}`,
  'table.filterOf': (_f, header) => `Filtrar ${header}`,
  'table.filteredBy': (_f, value) => `filtro: ${value}`,
  'table.orderOf': (_f, header) => `Ordem de ${header}`,
  'table.dateRange': (_f, header) => `Período de ${header}`,
  'table.optionsOf': (_f, header) => `Valores de ${header}`,
  'table.searchIn': (_f, label) => `Buscar ${label}`,
  'table.displayHidden': (f, hidden) => `Exibição (colunas ocultas: ${f.number(hidden)})`,
  'table.displayFrom': (f, px) => `Visível a partir de ${f.number(px)} px`,
  'table.displayNever': 'Não visível em nenhuma largura',
  'table.panelHidden': (f, count) => `Ocultas: ${f.number(count)}`,
  'table.panelActive': (f, count) => `Ativos: ${f.number(count)}`,
  'table.orderMoved': (f, label, at, of) =>
    `${label} foi para a posição ${f.number(at)} de ${f.number(of)}`,
  'table.orderHandle': (f, label, at, of) =>
    `Mover ${label}, posição ${f.number(at)} de ${f.number(of)}`,
  'table.actionsHeader': 'Ações',
  'table.boolTrue': 'verdadeiro',
  'table.boolFalse': 'falso',

  // live
  'live.connected': 'Ao vivo',
  'live.polling': 'Consultando',
  'live.reconnecting': 'Reconectando',
  'live.offline': 'Sem conexão',
  'live.unauthorized': 'Sessão encerrada',
  'live.name': 'Conexão',
  'live.stream': 'Transmissão',
  'live.lastEvent': 'Último evento',
  'live.dataAge': 'Dados',
  'live.never': 'Nada ainda',
  'live.refresh': 'Atualizar',
  'live.updated': (f, at) => `Atualizado: ${f.dateTime(at)}`,
  'live.streamState': (_f, stream) => STREAM_STATE.get(stream) ?? String(stream),

  // menu
  'menu.openInNewTab': 'Abrir em nova guia',
  'menu.copyValue': 'Copiar valor',
  'menu.pin': 'Fixar',
  'menu.unpin': 'Desafixar',
  'menu.closeOthers': 'Fechar as outras',
  'menu.removed': 'Removido',

  // mark
  'mark.chartRole': 'gráfico',
  'mark.noData': 'Sem medições',
  'mark.noValue': 'sem dados',
  'mark.warnMark': 'aviso',
  'mark.badMark': 'problema',
  'mark.openFrom': (_f, from) => `desde ${from}, ainda aberto`,
  'mark.rangeBetween': (_f, from, to) => `${from} a ${to}`,
  'mark.comparedWith': (_f, reading, other) => `${reading}, em comparação com ${other}`,
  'mark.summary': (_f, lo, hi, last) => `Mín. ${lo}, máx. ${hi}, último ${last}`,
  'mark.pastRuleFor': (_f, side, rule, spent) =>
    `${side === 'above' ? 'Acima de' : 'Abaixo de'} ${rule} por ${spent}`,
  'mark.pastRuleShare': (_f, side, rule, share) =>
    `${side === 'above' ? 'Acima de' : 'Abaixo de'} ${rule} em ${share} dos valores`,

  // charts
  'charts.expand': (_f, title) => (title === '' ? 'Ampliar' : `Ampliar ${title}`),
  'charts.csv': 'Baixar CSV',
  'charts.nothingPlotted': 'Não há dados para mostrar neste período.',
  'charts.loadingChart': 'Carregando gráfico',
  'charts.legend': 'Legenda',
  'charts.amount': 'Quantidade',
  'charts.extremeHigh': 'Máximo',
  'charts.extremeLow': 'Mínimo',
  'charts.runningTotal': 'Total acumulado',
  'charts.windowStart': 'Início do intervalo',
  'charts.windowEnd': 'Fim do intervalo',
  'charts.rangeStart': 'Início do trecho marcado',
  'charts.compare': 'Variação no trecho marcado',
  'charts.compareMean': (_f, value) => `média ${value}`,
  'charts.compareZoom': 'Ampliar',
  'charts.rangeEnd': 'Fim do trecho marcado',
  'charts.rangeSpan': (_f, from, to, length) => `de ${from} a ${to}, ${length}`,
  'charts.rangeStep': (_f, at, length) => `${at}, ${length}`,
  'charts.rangePoints': (f, n) => `${f.number(n)} ${f.plural(n) === 'one' ? 'ponto' : 'pontos'}`,
  'charts.windowOf': (_f, name) => `${name}: intervalo`,
  'charts.value': 'Valor',
  'charts.flowOf': (_f, from, to) => `${from} para ${to}`,
  'charts.shareOfSource': 'Parcela da origem',
  'charts.seriesSummary': (_f, name, lo, hi, last) =>
    `${name}: mín. ${lo}, máx. ${hi}, último ${last}`,
  'charts.seriesCategories': (_f, name, list) => `${name}: ${list}`,
  'charts.seriesNoData': (_f, name) => `${name}: sem dados`,
  'charts.xHeader': 'x',
  'charts.reduced': (f, points) =>
    `${f.number(points)} pontos, desenhados como o máximo e o mínimo de cada pixel`,

  // ai
  'ai.toolRunning': 'Em execução',
  'ai.toolAwaitingApproval': 'Aguardando aprovação',
  'ai.toolDenied': 'Negado',
  'ai.toolArguments': 'Argumentos',
  'ai.toolResult': 'Resultado',
  'ai.toolShowAll': 'Mostrar tudo',
  'ai.toolWaiting': 'Aguardando o resultado…',
  'ai.toolRetry': 'Tentar novamente',
  'ai.approve': 'Aprovar',
  'ai.deny': 'Negar',
  'ai.approved': 'Aprovado',
  'ai.questionProposed': 'proposta',
  'ai.questionOwn': 'Com suas palavras',
  'ai.questionAnswer': 'Responder',
  'ai.questionLater': 'Agora não',
  'ai.questionPrevious': 'Pergunta anterior',
  'ai.questionNext': 'Próxima pergunta',
  'ai.questionStep': (f, current, total) => `${f.number(current)} de ${f.number(total)}`,
  'ai.questionFailed': 'A resposta não chegou. Tente de novo.',
  'ai.blockUnavailable': 'Não foi possível mostrar este conteúdo.',
  'ai.steps': (f, n, seconds) =>
    `${f.number(n)} ${f.plural(n) === 'one' ? 'ferramenta usada' : 'ferramentas usadas'}${took(f, seconds)}`,
  'ai.stepsFailed': (f, n, failed, seconds) =>
    `${f.number(n)} ${f.plural(n) === 'one' ? 'ferramenta usada' : 'ferramentas usadas'}, ${f.number(failed)} com falha${took(f, seconds)}`,
  'ai.reasoned': (f, seconds) => `Raciocínio${took(f, seconds)}`,
  'ai.thinking': 'Pensando',
  'ai.composerSend': 'Enviar',
  'ai.composerStop': 'Parar',
  'ai.composerAdd': 'Adicionar',
  'ai.composerAttach': 'Anexar arquivos',
  'ai.composerMention': 'Mencionar',
  'ai.composerFiles': 'Arquivos anexados',
  'ai.composerRemoveFile': 'Remover',
  'ai.composerUploading': 'Enviando…',
  'ai.composerFailed': 'Falhou',
  'ai.composerAbout': 'Referências',
  'ai.mentions': 'Menções',
  'ai.modelSearch': 'Buscar modelos',
  'ai.modelsSelected': (f, n) =>
    `${f.number(n)} ${f.plural(n) === 'one' ? 'modelo selecionado' : 'modelos selecionados'}`,
  'ai.models': (f, n) => `${f.number(n)} ${f.plural(n) === 'one' ? 'modelo' : 'modelos'}`,
  'ai.actions': 'Ações da mensagem',
  'ai.actionCopy': 'mensagem',
  'ai.actionRegenerate': 'Gerar novamente',
  'ai.actionGood': 'Boa resposta',
  'ai.actionBad': 'Resposta ruim',
  'ai.conversationNewLine': 'Novas',
  'ai.conversationLatest': 'Mensagens mais recentes',
  'ai.conversationTurns': 'Turnos',
  'ai.conversationNew': (f, n) => `${f.number(n)} ${f.plural(n) === 'one' ? 'nova' : 'novas'}`,

  // page
  'page.kindInfo': 'Informação',
  'page.kindGood': 'Sucesso',
  'page.kindWarn': 'Atenção',
  'page.kindBad': 'Erro',
  'page.pinPanel': 'Ancorar painel',
  'page.resizeList': 'Redimensionar a lista',
  'page.openFullPage': 'Abrir em página inteira',
  'page.closeRecord': 'Fechar registro',
  'page.itemAttention': 'Requer atenção',
  'page.openAs': 'Abrir como',
  'page.presentPeek': 'Painel lateral',
  'page.presentWindow': 'Janela',
  'page.presentPage': 'Página inteira',
  'page.presentDrawer': 'Gaveta',
  'page.presentCorner': 'Painel de canto',
  'page.discardTitle': 'Descartar as alterações não salvas?',
  'page.discardDescription': 'Você ainda não salvou as alterações neste registro.',
  'page.keepEditing': 'Continuar editando',
  'page.presentSheet': 'Painel deslizante',
  'page.resizeDrawer': 'Redimensionar a gaveta',
  'page.minimise': 'Minimizar',
  'page.restore': 'Restaurar',
  'page.propertyEmpty': 'Não definido',
  'page.propertyInvalid': 'Erro: este valor não é válido.',
  'page.propertyRange': (f, min, max) =>
    `Erro: insira um número de ${f.number(min)} a ${f.number(max)}.`,
  'page.minRead': (f, minutes) => `${f.number(minutes)} min de leitura`,

  // runs
  'runs.list': 'Execuções',
  'runs.waiting': 'Na fila',
  'runs.running': 'Em execução',
  'runs.waitingHint': 'Aguardando o comando anterior.',
  'runs.stepOk': 'concluída',
  'runs.stepFailed': 'falhou',
  'runs.elapsed': (f, ms) => `Em execução há ${f.duration(ms, 'compact')}.`,
  'runs.finished': (f, ms) => `Concluído em ${runTime(f, ms)}.`,
  'runs.failed': (_f, label) => `${label}: falhou`,
  'runs.steps': (f, count) => `Etapas (${f.number(count)})`,

  // schedule
  'schedule.railContent': 'Ao lado da agenda',
  'schedule.period': 'Período',
  'common.view': 'Visualização',
  'schedule.day': 'Dia',
  'schedule.week': 'Semana',
  'schedule.month': 'Mês',
  'schedule.allDay': 'O dia todo',
  'schedule.upNext': 'A seguir',
  'schedule.nothingNext': 'Nada mais programado',
  'schedule.days': 'Dias da semana',
  'schedule.failed': 'Não foi possível carregar a agenda. A solicitação falhou.',
  'schedule.more': (f, n) => `Mais ${f.number(n)}`,
  'schedule.slot': (f, at) => `Novo evento: ${f.dateTime(at)}`,

  // common
  'common.dismiss': 'Fechar',
  'common.search': 'Buscar',
  'common.loading': 'Carregando…',
  'common.close': 'Fechar',
  'common.resizePanel': 'Redimensionar o painel',
  'common.done': 'Concluir',
  'common.copy': 'Copiar',
  'common.copyNamed': 'Copiar {label}',
  'common.copied': 'Copiado',
  'common.color': 'Cor',
  'common.pickDate': 'Escolher uma data',
  'common.retry': 'Tentar novamente',
  'common.clearFilters': 'Limpar filtros',
  'common.error.default': 'Não foi possível carregar. A solicitação falhou.',
  'common.error.forbidden': 'Você não tem acesso a isto.',
  'common.error.notFound': 'Isto não existe mais.',
  'common.unavailable': 'indisponível',
  'common.today': 'Hoje',
  'common.zoomIn': 'Aumentar zoom',
  'common.zoomOut': 'Diminuir zoom',
  'common.showAll': 'Mostrar tudo',
  'common.rename': 'Renomear',
  'common.duplicate': 'Duplicar',
  'common.delete': 'Excluir',
  'common.addFavorite': 'Adicionar aos favoritos',
  'common.removeFavorite': 'Remover dos favoritos',
  'common.hide': 'Ocultar',
  'common.sort': 'Ordenar',
  'common.default': 'Padrão',
  'common.local': 'Local',
  'common.useGlobal': 'Usar valor global',
  'common.clear': 'Limpar',
  'common.any': 'Qualquer',
  'common.back': 'Voltar',
  'common.edit': 'Editar',
  'common.previous': 'Anterior',
  'common.next': 'Próximo',
  'common.compact': 'Compacta',
  'common.comfortable': 'Confortável',
  'common.layout': 'Layout',
  'common.filters': 'Filtros',
  'common.resetAll': 'Redefinir tudo',
  'common.moveLeft': 'Mover para a esquerda',
  'common.moveRight': 'Mover para a direita',
  'common.columns': 'Colunas',
  'common.editView': 'Editar visualização',
  'common.copyLink': 'Copiar link',
  'common.discard': 'Descartar',
  'common.cancel': 'Cancelar',
  'common.confirm': 'Confirmar',
  'common.saveAsView': 'Salvar como visualização',
  'common.save': 'Salvar',
  'common.none': 'Nenhum',
  'common.summary': 'Resumo',
  'common.open': 'Abrir',
  'common.onThisPage': 'Nesta página',
  'common.moreActions': 'Mais ações',
  'common.sentToChat': 'Enviado para um chat',
  'common.closePanel': 'Fechar painel',
  'common.offline': 'Você está sem conexão. O carregamento acontece quando ela voltar.',
  'common.refreshFailed': 'Não foi possível atualizar. Mostrando dados anteriores.',
  'common.updating': 'Atualizando',
  'common.requestFailed': 'A solicitação falhou.',
  'common.remove': (_f, label) => `Remover ${label}`,
  'common.actionsFor': (_f, name) => `Ações de ${name}`,
  'common.editField': (_f, label) => `Editar ${label}`,
  'common.resetToGlobal': (_f, label) => `Redefinir ${label} para o valor global`,
  'common.overridesGlobal': (_f, value) => `Substitui o valor global: ${value}`,
  'common.selectNamed': (_f, name) => `Selecionar ${name}`,
  'common.filtersCount': (f, n) => (n > 0 ? `Filtros (${f.number(n)})` : 'Filtros'),
  'common.selectedCount': (f, n) => `Seleção: ${f.number(n)}`,
  'common.couldNotLoad': (_f, noun) => {
    // The noun stands alone in quotes, so its gender never has to agree.
    const label = String(noun).trim()
    return label ? `Não foi possível carregar “${label}”.` : 'Não foi possível carregar.'
  },
  'common.retryOn': (_f, noun) => {
    const label = String(noun).trim()
    return label
      ? `“Tentar novamente” está em “${label}”.`
      : '“Tentar novamente” está em outro lugar.'
  },
  'common.moreCount': (f, n) => `Mais ${f.number(n)}`,
  'common.favorites': 'Favoritos',
  'common.more': 'Mais',
  'common.unsavedChanges': 'Alterações não salvas',
  'common.previousRecord': 'Registro anterior',
  'common.nextRecord': 'Próximo registro',
  'common.primary': 'Principal',

  // shell
  'shell.resizeSidebar': 'Redimensionar a barra lateral',
  'shell.switchWorkspace': 'Trocar de espaço de trabalho',
  'shell.switchWorkspaceOf': (_f, name) => `Trocar de espaço de trabalho: ${name}`,
  'shell.expand': 'Expandir barra lateral',
  'shell.collapse': 'Recolher barra lateral',
  'shell.containsActive': 'Contém a página atual',
  'shell.removeFavorite': (_f, label) => `Remover ${label} dos favoritos`,
  'shell.skip': 'Pular para o conteúdo',
  'shell.notFound': 'Não encontrado',
  'shell.signIn': 'Entrar',
  'shell.signOut': 'Sair',
  'shell.accountMenu': 'menu da conta',
  'shell.settings': 'Configurações',
  'shell.paletteHint': 'Digite um comando ou uma página',
  'shell.searchCommands': 'Buscar comandos',
  'shell.preview': 'Pré-visualização do resultado',
  'shell.commandPalette': 'Paleta de comandos',
  'shell.keyboardShortcuts': 'Atalhos de teclado',
  'shell.pressToOpen': 'Pressione ? para abrir esta lista.',
  'shell.toggleSidebar': 'Mostrar ou ocultar a barra lateral',
  'shell.groupShell': 'Interface',
  'shell.groupRecord': 'Registro',
  'shell.groupNavigate': 'Navegação',
  'shell.groupGeneral': 'Geral',
  'shell.signBroken': 'com defeito',
  'shell.signNew': 'novo',
  'shell.signWork': 'em andamento',
  'shell.signAsks': 'pergunta',
  'shell.signStuck': 'travado',
  'shell.signWaits': 'aguarda',
  'shell.signQuiet': 'quieto',
  'shell.signEnded': 'encerrado',
  'shell.redo': 'Refazer',
  'shell.goTo': (_f, name) => `Ir para ${name}`,
  'shell.goToIn': (_f, name, section) => `Ir para ${name} · ${section}`,
  'shell.badgeNew': (_f, label) => `${label}, novidades`,
  'shell.badgeCount': (f, label, count) => `${label}, ${f.number(count)}`,

  // content
  'content.diagram': 'Diagrama',

  // diff
  'diff.binary': (_f, name) => `${name}: arquivo binário, não exibido.`,
  'diff.empty': (_f, name) => `${name}: nenhuma alteração para mostrar.`,
  'diff.tooLarge': (_f, name, size) => `${name}: o diff tem ${size}, grande demais para exibir.`,
  'diff.renamed': (_f, from, to) => `Renomeado de ${from} para ${to}, conteúdo inalterado.`,
  'diff.unmodified': '{count, plural, one {# linha inalterada} other {# linhas inalteradas}}',
  'diff.moreContext': 'Linhas inalteradas não exibidas',
  'diff.noNewline': 'Sem quebra de linha no fim do arquivo',
  'diff.file': 'Arquivo',

  // keys
  'keys.ctrl': 'Ctrl',
  'keys.alt': 'Alt',
  'keys.shift': 'Shift',
  'keys.win': 'Win',
  'keys.space': 'Espaço',
  'keys.esc': 'Esc',
  'keys.then': 'depois',

  // status
  'status.up': 'Alta: ',
  'status.upGood': 'Alta, favorável: ',
  'status.upBad': 'Alta, desfavorável: ',
  'status.down': 'Queda: ',
  'status.downGood': 'Queda, favorável: ',
  'status.downBad': 'Queda, desfavorável: ',
  'status.noChange': 'Sem mudança: ',

  // upload
  // The drop zone sets `browse` off inside the drop line, so it has to read as part of that sentence.
  'upload.browse': 'procure no computador',
  'upload.replace': 'Substituir arquivo',
  'upload.dropOr': (_f, action) => `Arraste arquivos para cá ou ${action}`,
  'upload.dropOneOr': (_f, action) => `Arraste um arquivo para cá ou ${action}`,
  'upload.limits': (f, type, size, each, count) => {
    const parts = [type]
    if (size !== undefined) parts.push(`até ${size}${each ? ' cada' : ''}`)
    if (count !== undefined)
      parts.push(
        f.plural(count) === 'one'
          ? `no máximo ${f.number(count)} arquivo`
          : `no máximo ${f.number(count)} arquivos`,
      )
    return parts.filter((part) => part !== '').join(', ')
  },
  'upload.onlyCount': (f, n) =>
    f.plural(n) === 'one'
      ? `Só é possível adicionar ${f.number(n)} arquivo.`
      : `Só é possível adicionar ${f.number(n)} arquivos.`,
  'upload.notAccepted': (_f, name, type) =>
    type === '' ? `${name} não é de um tipo aceito.` : `${name} não é de um tipo aceito (${type}).`,
  'upload.overSize': (_f, name, size) => `${name} ultrapassa ${size}.`,
  'upload.fileKind': (_f, kind) => FILE_KINDS.get(kind) ?? `arquivos ${kind}`,
  'upload.typeList': (_f, ...types) => `${types.slice(0, -1).join(', ')} ou ${types.at(-1)}`,
}
