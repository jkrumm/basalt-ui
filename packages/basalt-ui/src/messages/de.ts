/**
 * The German message pack. Its terms follow `GLOSSARY.md` beside it.
 */
import type { Format } from '../core/format'
import type { BasaltMessages } from '../core/messages'

/** A step's working time, not the clock form of `Format.duration`: sub-second steps read in ms. */
function stepDuration(f: Format, ms: number): string {
  // Round to the printed precision first, then pick the unit, so 59 980 ms never reads "60,0 s".
  const whole = Math.round(ms)
  if (whole < 1000) return `${f.number(whole)} ms`
  const tenths = Math.round(ms / 100)
  if (tenths < 600) {
    return `${f.number(tenths / 10, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} s`
  }
  const minutes = Math.max(1, Math.floor(ms / 60_000))
  if (minutes < 60) return `${f.number(minutes)} Min.`
  const rest = minutes % 60
  const hours = f.number(Math.floor(minutes / 60))
  return rest === 0 ? `${hours} Std.` : `${hours} Std. ${f.number(rest)} Min.`
}

/** Under a minute a run's time keeps a decimal, so a quick command does not read as zero. */
function runTime(f: Format, ms: number): string {
  return ms < 60_000
    ? f.number(ms / 1000, { style: 'unit', unit: 'second', maximumFractionDigits: 1 })
    : f.duration(ms, 'compact')
}

const COLOR_NAMES: ReadonlyMap<string, string> = new Map([
  ['neutral', 'Grau'],
  ['brand', 'Markenfarbe'],
  ['good', 'Grün'],
  ['warn', 'Bernstein'],
  ['bad', 'Rot'],
  ['info', 'Blau'],
  ['chart-3', 'Türkis'],
  ['chart-4', 'Violett'],
])

const ACCENT_LABELS: ReadonlyMap<string, string> = new Map([
  ['blue', 'Blau'],
  ['violet', 'Violett'],
  ['rose', 'Rosé'],
  ['orange', 'Orange'],
  ['green', 'Grün'],
  ['teal', 'Türkis'],
])

const STREAM_STATE: ReadonlyMap<string, string> = new Map([
  ['none', 'Kein Stream'],
  ['idle', 'Inaktiv'],
  ['connecting', 'Verbindet'],
  ['live', 'Verbunden'],
  ['retrying', 'Verbindet neu'],
  ['unauthorized', 'Nicht autorisiert'],
  ['failed', 'Fehlgeschlagen'],
  ['done', 'Beendet'],
])

const FILE_KINDS: ReadonlyMap<string, string> = new Map([
  ['image', 'Bilder'],
  ['audio', 'Audiodateien'],
  ['video', 'Videos'],
  ['text', 'Textdateien'],
])

const took = (f: Format, seconds: number | undefined): string =>
  seconds === undefined ? '' : ` · ${f.number(seconds)} s`

/**
 * Every built-in string in German. Pass it to the provider with its locale; spread it under your own
 * overrides to change a word.
 *
 * @useWhen the app's reader reads German
 * @neverWhen the string is the app's own: a pack holds the parts' built-in strings only
 * @instead BasaltProvider
 *
 * @example
 * <BasaltProvider locale="de" messages={de}>
 *   <App />
 * </BasaltProvider>
 */
export const de: BasaltMessages = {
  // select
  'combobox.create': (_f, text) => `„${text}“ erstellen`,
  'select.empty': 'Kein Treffer',
  'select.error': (_f, cause) =>
    cause === ''
      ? 'Optionen nicht geladen. Zum Wiederholen erneut tippen.'
      : `Optionen nicht geladen: ${cause}. Zum Wiederholen erneut tippen.`,

  // dialogs
  'toast.viewport': 'Benachrichtigungen',
  'toast.undo': 'Rückgängig',
  'toast.details': 'Details',
  'lightbox.pictures': 'Bilder',
  'lightbox.position': (f, n, total) => `${f.number(n)} von ${f.number(total)}`,

  // photos
  'photos.stage': 'Fotoansicht',
  'photos.failed': 'Dieses Foto wurde nicht geladen',

  // base
  'base.spinner.loading': 'Lädt',
  'base.password.show': 'Passwort anzeigen',
  'base.password.hide': 'Passwort verbergen',
  'base.infoHint.label': (_f, term) => `Was „${term}“ bedeutet`,
  'base.number.decrease': 'Verringern',
  'base.number.increase': 'Erhöhen',
  'base.matrix.all': 'Alle',
  'base.popup.list': 'Listen-Popup',
  'base.matrix.allForRow': (_f, row) => `Alle für ${row}`,
  'base.matrix.allForColumn': (_f, column) => `${column} für alle Zeilen`,

  // date
  'date.rangePlaceholder': 'Datumsbereich wählen',
  'date.time': 'Uhrzeit',
  'date.previousMonth': 'Vorheriger Monat',
  'date.nextMonth': 'Nächster Monat',
  'date.busy': 'belegt',
  'date.range': (f, from, to) => `${f.date(from)} – ${f.date(to)}`,
  'date.rangeStart': (f, from) => `${f.date(from)} –`,

  // cards
  'cards.status': 'Status',
  'cards.openNamed': (_f, name) => `${name} öffnen`,
  'cards.doAction': (_f, action) => `Aktion: ${action}`,

  // lists
  'lists.noItems': 'Noch nichts zu vergleichen',
  'lists.noRows': 'Noch keine Einträge',
  'lists.noEvents': 'Noch ist nichts passiert',
  'lists.yesterday': 'Gestern',
  'lists.thisWeek': 'Diese Woche',
  'lists.earlierThisMonth': 'Früher in diesem Monat',
  'lists.collapseBody': 'Weniger',
  'lists.showMore': (f, n) => `Mehr anzeigen (${f.number(n)})`,
  'lists.rowsShown': (f, shown, total) => `${f.number(shown)} von ${f.number(total)} angezeigt`,
  'lists.eventCount': (f, n) =>
    `${f.number(n)} ${f.plural(n) === 'one' ? 'Ereignis' : 'Ereignisse'}`,
  'lists.stepFailed': 'Fehlgeschlagen',
  'lists.stepColumn': 'Schritt',
  'lists.durationColumn': 'Dauer',
  'lists.timeColumn': 'Zeit',
  'lists.usualColumn': 'Übliche Dauer',
  'lists.stepUsualMark': 'Eine Markierung auf einem Balken zeigt die übliche Dauer des Schritts',
  'lists.detailColumn': 'Details',
  'lists.noMail': 'Keine E-Mails vorhanden',
  'lists.mailUnread': 'Ungelesen',
  'lists.mailStar': 'Mit Stern markieren',
  'lists.mailUnstar': 'Stern entfernen',
  'lists.mailActions': 'E-Mail-Aktionen',
  'lists.mailAttachment': 'Mit Anhang',
  'lists.mailDownload': (_f, name) => `${name} herunterladen`,
  'lists.pictureFailed': 'Nicht geladen',
  'lists.stepDuration': stepDuration,
  'lists.stepScale': (f, longest) =>
    `Balken relativ zum längsten Schritt: ${stepDuration(f, longest)}`,
  'lists.stepScaleShared': (f, longest) =>
    `Balken relativ zu einer gemeinsamen Skala: ${stepDuration(f, longest)}`,
  'lists.stepScaleUsual': (f, longest) =>
    `Balken relativ zur längsten üblichen Dauer: ${stepDuration(f, longest)}`,

  // chain
  'chain.blocks': 'Blockierend',
  'chain.planned': 'Geplant',
  'chain.waitsOn': (_f, names) => `Wartet auf ${names}`,
  'chain.alsoWaitsOn': (_f, names) => `Wartet außerdem auf ${names}`,
  'chain.fit': 'An Breite anpassen',
  'chain.zoomLevel': (f, scale) => f.number(scale, { style: 'percent' }),
  'chain.focus': (_f, name) => `${name} fokussieren`,
  'chain.focusNone': 'Auf einen Knoten zeigen, um ihn zu fokussieren',
  'chain.focusNoneTouch': 'Auf einen Knoten tippen, um ihn zu fokussieren',
  'chain.controls': 'Kettenansicht',

  // order
  'order.alone': 'Warten auf nichts und halten nichts auf',
  'order.decides': 'Entscheidet das Ende',
  'order.waitsOn': (_f, names) => `Wartet auf ${names}`,
  'order.after': (_f, names) => `nach ${names}`,
  'order.steps': (f, count) => (count === 1 ? '1 Schritt' : `${f.number(count)} Schritte`),
  'order.hangs': (f, name, more) =>
    more > 0
      ? `Das Ende hängt an ${name} und ${f.number(more)} danach`
      : `Das Ende hängt an ${name}`,
  // change
  'change.shipped': 'ausgeliefert',
  'change.working': 'in Arbeit',
  'change.ready': 'kann starten',
  'change.blocked': 'kann noch nicht starten',
  'change.stuck': 'hängt',
  'change.asks': 'fragt dich',

  // flow
  'flow.tools': 'Canvas-Werkzeuge',
  'flow.pointer': 'Zeiger',
  'flow.hand': 'Hand',
  'flow.fit': 'Alles einpassen',
  'flow.zoom': 'Zoom',
  'flow.zoomLevel': (f, scale) => f.number(scale, { style: 'percent' }),
  'flow.issues': (f, count) => (count === 1 ? '1 Problem' : `${f.number(count)} Probleme`),
  'flow.rowIssue': (_f, text) => `Problem: ${text}`,
  'flow.toFix': (f, count) =>
    count === 1
      ? 'Vor der Ausführung beheben'
      : `Diese ${f.number(count)} Probleme vor der Ausführung beheben`,
  'flow.allSet': 'Alles Nötige ist vorhanden',

  // kanban
  'kanban.moveUp': 'Nach oben verschieben',
  'kanban.moveDown': 'Nach unten verschieben',
  'kanban.moveTo': (_f, column) => `Verschieben nach „${column}“`,
  'kanban.actionFor': (_f, action, title) => `${action}: ${title}`,
  'kanban.moved': (_f, title, column, position, of) =>
    `${title} nach „${column}“ verschoben, Position ${position} von ${of}`,
  'kanban.movedTo': (_f, title, column) => `${title} nach „${column}“ verschoben`,
  'kanban.empty': 'Keine Karten',
  'kanban.addTo': (_f, place) => `Hinzufügen zu „${place}“`,

  // sortable
  'sortable.handle': (_f, name) => `${name} neu anordnen`,
  'sortable.hint': 'Ziehen oder mit den Pfeiltasten nach oben und unten verschieben',
  'sortable.moved': (_f, name, position, of) =>
    `${name} an Position ${position} von ${of} verschoben`,

  // tree
  'tree.newFile': 'Neue Datei',
  'tree.newFolder': 'Neuer Ordner',
  'tree.move': 'Verschieben nach…',
  'tree.copyPath': 'Pfad kopieren',
  'tree.reveal': 'Im Baum anzeigen',
  'tree.expandBelow': 'Alle darunter ausklappen',
  'tree.collapseBelow': 'Alle darunter einklappen',
  'tree.unhide': 'Einblenden',
  'tree.customize': 'Symbol und Farbe…',
  'tree.empty': 'Noch nichts vorhanden',
  'tree.filter': 'Nach Name filtern',
  'tree.collapseAll': 'Alle einklappen',
  'tree.sortManual': 'Eigene Reihenfolge',
  'tree.sortName': 'Name, A bis Z',
  'tree.sortNameDesc': 'Name, Z bis A',
  'tree.showHidden': 'Ausgeblendete anzeigen',
  'tree.revealActive': 'Geöffnetes Element anzeigen',
  'tree.moveHint': 'Ordner mit Pfeiltasten wählen, Enter verschiebt, Esc bricht ab',
  'tree.icon': 'Symbol',
  'tree.reset': 'Zurücksetzen',
  'tree.noMatch': (_f, query) => `Keine Treffer für „${query}“`,
  'tree.moved': (_f, names, into) => `${names} nach „${into}“ verschoben`,
  'tree.colorName': (_f, token) => COLOR_NAMES.get(token) ?? String(token),

  // controls
  'controls.continue': 'Weiter',
  'controls.review': 'Überprüfung',
  'controls.reviewHelp': 'Prüfe alle Antworten oder geh zurück, um eine zu ändern.',
  'controls.preview': 'Vorschau',
  'controls.appearance.scheme': 'Design',
  'controls.appearance.light': 'Hell',
  'controls.appearance.dark': 'Dunkel',
  'controls.appearance.system': 'System',
  'controls.appearance.accent': 'Akzentfarbe',
  'controls.appearance.density': 'Dichte',
  'controls.appearance.denseHelp': '28 px hohe Bedienelemente, die meisten Zeilen.',
  'controls.appearance.normal': 'Normal',
  'controls.appearance.normalHelp': '32 px hohe Bedienelemente.',
  'controls.appearance.comfortableHelp': '40 px hohe Bedienelemente, Platz zum Tippen.',
  'controls.appearance.panel': 'Eingerückt',
  'controls.appearance.panelHelp': 'Die Seite liegt auf einer abgerundeten Fläche.',
  'controls.appearance.flush': 'Randlos',
  'controls.appearance.flushHelp': 'Die Seite reicht bis zum Fensterrand. Auf Handys immer.',
  'controls.appearance.reset': 'Darstellung zurücksetzen',
  'controls.appearance.accentName': (_f, name) =>
    ACCENT_LABELS.get(name) ?? String(name).charAt(0).toUpperCase() + String(name).slice(1),
  'controls.rangeFrom': (_f, name) => `${name}: von`,
  'controls.rangeTo': (_f, name) => `${name}: bis`,
  'controls.typeToConfirm': (_f, word) => `Zum Bestätigen ${word} eingeben`,
  'controls.stepOf': (f, n, total) => `Schritt ${f.number(n)} von ${f.number(total)}`,
  'controls.statusDone': 'erledigt',
  'controls.statusCurrent': 'aktueller Schritt',
  'controls.statusUpcoming': 'nicht begonnen',
  'controls.stepperProgress': 'Fortschritt',
  'controls.submitFailed': 'Anfrage fehlgeschlagen. Bitte erneut versuchen.',

  // home
  'home.refreshFailed': 'Gespeicherte Daten. Letzte Aktualisierung fehlgeschlagen.',

  // filters
  'filters.showMore': 'Weitere Filter',
  'filters.on': 'An',
  'filters.off': 'Aus',
  'filters.filter': 'Filtern',
  'filters.triggerName': (f, word, n) => (n > 0 ? `${word} (${f.number(n)})` : word),
  'filters.showing': (f, shown, total) => `${f.number(shown)} von ${f.number(total)} angezeigt`,
  'filters.moreFilters': (f, n) => `Weitere Filter: ${f.number(n)}`,

  // table
  'table.selectRow': 'Zeile auswählen',
  'table.selectGroup': (_f, name) =>
    name === '' ? 'Gruppe auswählen' : `Alle Zeilen in ${name} auswählen`,
  'table.selectAll': 'Alle Zeilen dieser Seite auswählen',
  'table.actions': 'Zeilenaktionen',
  'table.empty': 'Die Quelle hat keine Zeilen geliefert.',
  'table.noMatches': 'Keine Zeilen passen zu Suche und Filtern',
  'table.noMatchesFilters': 'Keine Zeilen passen zu den Filtern',
  'table.forbidden': 'Du hast keinen Zugriff auf diese Zeilen',
  'table.notFound': 'Diese Zeilen gibt es nicht mehr',
  'table.pager': 'Seitennavigation',
  'table.pagePrev': 'Vorherige Seite',
  'table.pageNext': 'Nächste Seite',
  'table.pageSize': 'Zeilen pro Seite',
  'table.pageNumber': (f, page) => `Seite ${f.number(page)}`,
  'table.loadMore': 'Mehr laden',
  'table.rowRangeNone': 'Keine Zeilen auf dieser Seite',
  'table.rowRangeUnknown': 'Angezeigte Zeilen',
  'table.rowRange': (f, from, to, total) =>
    `${f.number(from)}–${f.number(to)} von ${f.number(total)}`,
  'table.search': 'Zeilen durchsuchen',
  'table.filterAdd': '+ Filter',
  'table.filterColumn': 'Nach Spalte filtern',
  'table.filtersClear': 'Alle Filter entfernen',
  'table.filterValue': 'Enthält',
  'table.filterNoOptions': 'Kein passender Wert',
  'table.display': 'Anzeige',
  'table.chips': 'Aktive Filter',
  'table.opContains': 'enthält',
  'table.opAnyOf': 'ist',
  'table.headerFilter': 'Spalte filtern…',
  'table.rangeMin': 'Min.',
  'table.rangeMax': 'Max.',
  'table.optionSearch': 'Werte suchen',
  'table.presets': 'Schnellbereiche',
  'table.presetWeek': 'Letzte 7 Tage',
  'table.presetMonth30': 'Letzte 30 Tage',
  'table.presetThisMonth': 'Dieser Monat',
  'table.presetThisYear': 'Dieses Jahr',
  'table.orderCategories': 'Kategorien ordnen…',
  'table.orderReset': 'Auf Standard zurücksetzen',
  'table.orderHint': 'Zeile ziehen oder Alt + Pfeiltaste drücken',
  'table.bulk': 'Sammelaktionen',
  'table.bulkClear': 'Auswahl aufheben',
  'table.sortAsc': 'Aufsteigend sortieren',
  'table.sortDesc': 'Absteigend sortieren',
  'table.sortClear': 'Keine Sortierung',
  'table.hideColumn': 'Spalte ausblenden',
  'table.resetColumn': 'Spalte zurücksetzen',
  'table.moveStart': 'Ganz nach links',
  'table.moveEnd': 'Ganz nach rechts',
  'table.sortedAsc': 'aufsteigend sortiert',
  'table.sortedDesc': 'absteigend sortiert',
  'table.pinColumn': 'Spalte anheften',
  'table.unpinColumn': 'Spalte lösen',
  'table.views': 'Ansichten',
  'table.viewNone': 'Alle Zeilen',
  'table.viewNew': 'Neue Ansicht',
  'table.viewModified': 'geändert',
  'table.viewMenuSave': 'Änderungen speichern',
  'table.viewMenuDiscard': 'Änderungen verwerfen',
  'table.viewSetDefault': 'Als Standard festlegen',
  'table.viewUnsetDefault': 'Nicht mehr als Standard verwenden',
  'table.viewExport': 'Exportieren',
  'table.viewAdd': 'Ansicht hinzufügen',
  'table.viewAddShort': 'Ansicht',
  'table.viewFailed': 'Ansichten konnten nicht aktualisiert werden',
  'table.panelWide': 'Breit',
  'table.panelCustom': 'Angepasst',
  'table.panelName': 'Name',
  'table.panelSharing': 'Freigabe',
  'table.panelShared': 'Geteilt',
  'table.panelPrivate': 'Privat',
  'table.panelDefaultView': 'Standardansicht',
  'common.yes': 'Ja',
  'common.no': 'Nein',
  'table.panelRowHeight': 'Zeilenhöhe',
  'table.panelColumnWidth': 'Spaltenbreite',
  'table.panelResetWidths': 'Spaltenbreiten zurücksetzen',
  'table.panelAllShown': 'Alle sichtbar',
  'table.panelFilter': 'Filter',
  'table.panelSortDefault': 'Standardreihenfolge',
  'table.panelGroup': 'Gruppierung',
  'table.panelDuplicate': 'Ansicht duplizieren',
  'table.panelExport': 'Tabelle exportieren',
  'table.panelRemove': 'Ansicht löschen',
  'table.panelNameTaken': 'Der Name ist schon vergeben. Wähle einen anderen.',
  'table.panelPrivateHint': 'Nur du siehst diese Ansicht',
  'table.panelSharedHint': 'Alle mit Zugriff auf die Tabelle sehen sie',
  'table.panelCompactRows': 'Mehr Zeilen auf dem Bildschirm',
  'table.panelDefaultRows': 'Ausgewogen zum Lesen',
  'table.panelComfortableRows': 'Mehr Platz um jede Zeile',
  'table.panelCompactWidth': 'Schmalere Spalten, mehr davon sichtbar',
  'table.panelDefaultWidth': 'Jede Spalte so breit, wie ihr Typ es vorgibt',
  'table.panelWideWidth': 'Breitere Spalten, weniger abgeschnitten',
  'table.panelHideAll': 'Alle ausblenden',
  'table.panelLocked': 'Immer sichtbar',
  'table.panelDirection': 'Richtung',
  'table.panelAscending': 'Aufsteigend',
  'table.panelDescending': 'Absteigend',
  'table.panelCancel': 'Abbrechen',
  'table.details': 'Details',
  'table.rowsBelow': 'Unterzeilen',
  'table.aggSum': 'Summe',
  'table.aggMean': 'Durchschnitt',
  'table.aggMin': 'Min.',
  'table.aggMax': 'Max.',
  'table.aggCount': 'Anzahl',
  'table.rowNumber': 'Zeile',
  'table.resetWidth': 'Breite zurücksetzen',
  'table.groupNone': 'Gruppierung aufheben',
  'table.layoutTable': 'Tabelle',
  'table.layoutList': 'Liste',
  'table.layoutBoard': 'Board',
  'table.layoutGallery': 'Galerie',
  'table.layoutTableHint': 'Zeilen und Spalten zum Vergleichen',
  'table.layoutListHint': 'Eine Zeile pro Datensatz',
  'table.layoutBoardHint': 'Karten in Spalten, per Ziehen verschieben',
  'table.layoutBoardStaticHint': 'Karten in Spalten nach Status',
  'table.layoutGalleryHint': 'Karten in einem Raster',
  'table.viewAddLayout': 'Ansicht hinzufügen',
  'table.boardGroupBy': 'Gruppieren nach',
  'table.cardSelect': 'Auswählen',
  'table.cardDeselect': 'Abwählen',
  'table.countdownLate': (f, days) =>
    `${f.number(days)} ${f.plural(days) === 'one' ? 'Tag' : 'Tage'} überfällig`,
  'table.countdownIn': (f, days) =>
    `in ${f.number(days)} ${f.plural(days) === 'one' ? 'Tag' : 'Tagen'}`,
  'table.trendUp': (_f, before) => `gestiegen von ${before}`,
  'table.trendDown': (_f, before) => `gesunken von ${before}`,
  'table.trendFlat': (_f, before) => `unverändert gegenüber ${before}`,
  'table.fraction': (f, part, whole) => `${f.number(part)} von ${f.number(whole)}`,
  'table.meterName': (_f, column, value, target) =>
    target === undefined ? `${column}: ${value}` : `${column}: ${value}, Ziel: ${target}`,
  'table.groupRows': (f, count) => (count === 1 ? '1 Zeile' : `${f.number(count)} Zeilen`),
  'table.allMatching': (f, count) => `Alle ${f.number(count)} Zeilen ausgewählt`,
  'table.selectAllMatching': (f, count) => `Alle ${f.number(count)} Zeilen auswählen`,
  'table.chipRemove': (_f, subject) => `Filter entfernen: ${subject}`,
  'table.resizeColumn': (_f, header) => `Breite ändern: ${header}`,
  'table.groupBy': (_f, header) => `Nach ${header} gruppieren`,
  'table.summaryOf': (_f, header) => `Zusammenfassung: ${header}`,
  'table.boardHint': (_f, header) => `Karte ziehen, um „${header}“ zu ändern`,
  'table.boardFailed': (_f, title) =>
    `${title} ließ sich nicht verschieben und ist wieder am alten Platz.`,
  'table.viewCopyOf': (_f, name) => `${name} (Kopie)`,
  'table.viewMenu': (_f, name) => `Aktionen für Ansicht ${name}`,
  'table.panelTitleOf': (_f, name) => `Ansicht bearbeiten: ${name}`,
  'table.panelRemoveConfirm': (_f, name) =>
    `Ansicht „${name}“ löschen? Sie lässt sich nicht wiederherstellen.`,
  'table.panelFilterOf': (_f, header) => `Filter: ${header}`,
  'table.rangeBetween': (_f, from, to) => `${from} – ${to}`,
  'table.rangeFrom': (_f, value) => `≥ ${value}`,
  'table.rangeTo': (_f, value) => `≤ ${value}`,
  'table.dayFrom': (_f, value) => `ab ${value}`,
  'table.dayTo': (_f, value) => `bis ${value}`,
  'table.filterOf': (_f, header) => `${header} filtern`,
  'table.filteredBy': (_f, value) => `gefiltert: ${value}`,
  'table.orderOf': (_f, header) => `Reihenfolge: ${header}`,
  'table.dateRange': (_f, header) => `Bereich: ${header}`,
  'table.optionsOf': (_f, header) => `Werte: ${header}`,
  'table.searchIn': (_f, label) => `${label} durchsuchen`,
  'table.displayHidden': (f, hidden) => `Anzeige, ${f.number(hidden)} ausgeblendet`,
  'table.displayFrom': (f, px) => `ab ${f.number(px)} px sichtbar`,
  'table.displayNever': 'In keiner Breite sichtbar',
  'table.panelHidden': (f, count) => `${f.number(count)} ausgeblendet`,
  'table.panelActive': (f, count) => `${f.number(count)} aktiv`,
  'table.orderMoved': (f, label, at, of) =>
    `${label} an Position ${f.number(at)} von ${f.number(of)} verschoben`,
  'table.orderHandle': (f, label, at, of) =>
    `${label} verschieben, Position ${f.number(at)} von ${f.number(of)}`,
  'table.actionsHeader': 'Aktionen',
  'table.boolTrue': 'Ja',
  'table.boolFalse': 'Nein',

  // live
  'live.connected': 'Live',
  'live.polling': 'Regelmäßige Abfrage',
  'live.reconnecting': 'Verbindet neu',
  'live.offline': 'Offline',
  'live.unauthorized': 'Abgemeldet',
  'live.name': 'Verbindung',
  'live.stream': 'Stream',
  'live.lastEvent': 'Letztes Ereignis',
  'live.dataAge': 'Daten',
  'live.never': 'Noch nichts',
  'live.refresh': 'Aktualisieren',
  'live.updated': (f, at) => `Aktualisiert: ${f.dateTime(at)}`,
  'live.streamState': (_f, stream) => STREAM_STATE.get(stream) ?? String(stream),

  // menu
  'menu.openInNewTab': 'In neuem Tab öffnen',
  'menu.copyValue': 'Wert kopieren',
  'menu.pin': 'Anheften',
  'menu.unpin': 'Lösen',
  'menu.closeOthers': 'Andere schließen',
  'menu.removed': 'Entfernt',

  // mark
  'mark.chartRole': 'Diagramm',
  'mark.noData': 'Nichts gemessen',
  'mark.noValue': 'keine Daten',
  'mark.warnMark': 'Warnung',
  'mark.badMark': 'Problem',
  'mark.openFrom': (_f, from) => `ab ${from}, noch offen`,
  'mark.rangeBetween': (_f, from, to) => `${from} bis ${to}`,
  'mark.comparedWith': (_f, reading, other) => `${reading}, im Vergleich zu ${other}`,
  'mark.summary': (_f, lo, hi, last) => `Min. ${lo}, Max. ${hi}, zuletzt ${last}`,
  'mark.pastRuleFor': (_f, side, rule, spent) =>
    `${side === 'above' ? 'Über' : 'Unter'} ${rule} für ${spent}`,
  'mark.pastRuleShare': (_f, side, rule, share) =>
    `${side === 'above' ? 'Über' : 'Unter'} ${rule} bei ${share} der Messwerte`,

  // charts
  'charts.expand': (_f, title) => (title === '' ? 'Vergrößern' : `${title} vergrößern`),
  'charts.csv': 'CSV herunterladen',
  'charts.nothingPlotted': 'In diesem Bereich gibt es nichts darzustellen.',
  'charts.loadingChart': 'Diagramm wird geladen',
  'charts.legend': 'Legende',
  'charts.amount': 'Betrag',
  'charts.extremeHigh': 'Hoch',
  'charts.extremeLow': 'Tief',
  'charts.runningTotal': 'Laufende Summe',
  'charts.windowStart': 'Beginn des Bereichs',
  'charts.windowEnd': 'Ende des Bereichs',
  'charts.rangeStart': 'Beginn der Markierung',
  'charts.compare': 'Änderung im markierten Abschnitt',
  'charts.compareMean': (_f, value) => `Ø ${value}`,
  'charts.compareZoom': 'Zoomen',
  'charts.rangeEnd': 'Ende der Markierung',
  'charts.rangeSpan': (_f, from, to, length) => `${from} bis ${to}, ${length}`,
  'charts.rangeStep': (_f, at, length) => `${at}, ${length}`,
  'charts.rangePoints': (f, n) => `${f.number(n)} ${f.plural(n) === 'one' ? 'Punkt' : 'Punkte'}`,
  'charts.windowOf': (_f, name) => `${name}: Bereich`,
  'charts.value': 'Wert',
  'charts.flowOf': (_f, from, to) => `${from} nach ${to}`,
  'charts.shareOfSource': 'Anteil an der Quelle',
  'charts.seriesSummary': (_f, name, lo, hi, last) =>
    `${name}: Min. ${lo}, Max. ${hi}, zuletzt ${last}`,
  'charts.seriesCategories': (_f, name, list) => `${name}: ${list}`,
  'charts.seriesNoData': (_f, name) => `${name}: keine Daten`,
  'charts.xHeader': 'x',
  'charts.reduced': (f, points) =>
    `${f.number(points)} Punkte, gezeichnet als Höchst- und Tiefstwert je Pixel`,

  // ai
  'ai.toolRunning': 'Läuft',
  'ai.toolAwaitingApproval': 'Wartet auf Freigabe',
  'ai.toolDenied': 'Abgelehnt',
  'ai.toolArguments': 'Argumente',
  'ai.toolResult': 'Ergebnis',
  'ai.toolShowAll': 'Alles anzeigen',
  'ai.toolWaiting': 'Warte auf Ergebnis…',
  'ai.toolRetry': 'Erneut versuchen',
  'ai.approve': 'Freigeben',
  'ai.deny': 'Ablehnen',
  'ai.approved': 'Freigegeben',
  'ai.questionProposed': 'vorgeschlagen',
  'ai.questionOwn': 'In eigenen Worten',
  'ai.questionAnswer': 'Antworten',
  'ai.questionLater': 'Jetzt nicht',
  'ai.questionPrevious': 'Vorherige Frage',
  'ai.questionNext': 'Nächste Frage',
  'ai.questionStep': (f, current, total) => `${f.number(current)} von ${f.number(total)}`,
  'ai.questionFailed': 'Die Antwort ist nicht angekommen. Bitte versuchen Sie es noch einmal.',
  'ai.blockUnavailable': 'Das konnte nicht angezeigt werden.',
  'ai.steps': (f, n, seconds) =>
    `${f.number(n)} ${f.plural(n) === 'one' ? 'Tool' : 'Tools'} genutzt${took(f, seconds)}`,
  'ai.stepsFailed': (f, n, failed, seconds) =>
    `${f.number(n)} ${f.plural(n) === 'one' ? 'Tool' : 'Tools'} genutzt, ${f.number(failed)} fehlgeschlagen${took(f, seconds)}`,
  'ai.reasoned': (f, seconds) => `Nachgedacht${took(f, seconds)}`,
  'ai.thinking': 'Denkt nach',
  'ai.composerSend': 'Senden',
  'ai.composerStop': 'Stoppen',
  'ai.composerAdd': 'Hinzufügen',
  'ai.composerAttach': 'Dateien anhängen',
  'ai.composerMention': 'Erwähnen',
  'ai.composerFiles': 'Angehängte Dateien',
  'ai.composerRemoveFile': 'Entfernen',
  'ai.composerUploading': 'Wird hochgeladen…',
  'ai.composerFailed': 'Fehlgeschlagen',
  'ai.composerAbout': 'Bezug',
  'ai.mentions': 'Erwähnungen',
  'ai.modelSearch': 'Modelle suchen',
  'ai.modelsSelected': (f, n) =>
    `${f.number(n)} ${f.plural(n) === 'one' ? 'Modell' : 'Modelle'} ausgewählt`,
  'ai.models': (f, n) => `${f.number(n)} ${f.plural(n) === 'one' ? 'Modell' : 'Modelle'}`,
  'ai.actions': 'Nachrichtenaktionen',
  'ai.actionCopy': 'Nachricht',
  'ai.actionRegenerate': 'Neu generieren',
  'ai.actionGood': 'Gute Antwort',
  'ai.actionBad': 'Schlechte Antwort',
  'ai.conversationNewLine': 'Neu',
  'ai.conversationLatest': 'Neueste Nachrichten',
  'ai.conversationTurns': 'Beiträge',
  'ai.conversationNew': (f, n) => `${f.number(n)} neu`,

  // page
  'page.kindInfo': 'Info',
  'page.kindGood': 'Erfolg',
  'page.kindWarn': 'Warnung',
  'page.kindBad': 'Fehler',
  'page.pinPanel': 'Bereich andocken',
  'page.resizeList': 'Listenbreite ändern',
  'page.openFullPage': 'Als ganze Seite öffnen',
  'page.closeRecord': 'Datensatz schließen',
  'page.itemAttention': 'Erfordert Aufmerksamkeit',
  'page.openAs': 'Öffnen als',
  'page.presentPeek': 'Seitenbereich',
  'page.presentWindow': 'Fenster',
  'page.presentPage': 'Ganze Seite',
  'page.presentDrawer': 'Schublade',
  'page.presentCorner': 'Eckbereich',
  'page.discardTitle': 'Ungespeicherte Änderungen verwerfen?',
  'page.discardDescription': 'Deine Änderungen an diesem Datensatz sind noch nicht gespeichert.',
  'page.keepEditing': 'Weiter bearbeiten',
  'page.presentSheet': 'Überlagerung',
  'page.resizeDrawer': 'Größe der Schublade ändern',
  'page.minimise': 'Minimieren',
  'page.restore': 'Wiederherstellen',
  'page.propertyEmpty': 'Nicht festgelegt',
  'page.propertyInvalid': 'Fehler: Dieser Wert ist ungültig.',
  'page.propertyRange': (f, min, max) =>
    `Fehler: Gib eine Zahl von ${f.number(min)} bis ${f.number(max)} ein.`,
  'page.minRead': (f, minutes) => `${f.number(minutes)} Min. Lesezeit`,

  // runs
  'runs.list': 'Läufe',
  'runs.waiting': 'Wartet',
  'runs.running': 'Läuft',
  'runs.waitingHint': 'Wartet auf den Befehl davor.',
  'runs.stepOk': 'ok',
  'runs.stepFailed': 'fehlgeschlagen',
  'runs.elapsed': (f, ms) => `Läuft seit ${f.duration(ms, 'compact')}.`,
  'runs.finished': (f, ms) => `Fertig nach ${runTime(f, ms)}.`,
  'runs.failed': (_f, label) => `${label}: fehlgeschlagen`,
  'runs.steps': (f, count) => `Schritte (${f.number(count)})`,

  // schedule
  'schedule.railContent': 'Neben dem Zeitplan',
  'schedule.period': 'Zeitraum',
  'common.view': 'Ansicht',
  'schedule.day': 'Tag',
  'schedule.week': 'Woche',
  'schedule.month': 'Monat',
  'schedule.allDay': 'Ganztägig',
  'schedule.upNext': 'Als Nächstes',
  'schedule.nothingNext': 'Sonst ist nichts geplant',
  'schedule.days': 'Wochentage',
  'schedule.failed': 'Zeitplan nicht geladen. Die Anfrage ist fehlgeschlagen.',
  'schedule.more': (f, n) => `+${f.number(n)} weitere`,
  'schedule.slot': (f, at) => `Neuer Termin: ${f.dateTime(at)}`,

  // common
  'common.dismiss': 'Schließen',
  'common.search': 'Suchen',
  'common.loading': 'Lädt…',
  'common.close': 'Schließen',
  'common.resizePanel': 'Bereichsgröße ändern',
  'common.done': 'Fertig',
  'common.copy': 'Kopieren',
  'common.copyNamed': '{label} kopieren',
  'common.copied': 'Kopiert',
  'common.color': 'Farbe',
  'common.pickDate': 'Datum wählen',
  'common.retry': 'Erneut versuchen',
  'common.clearFilters': 'Filter entfernen',
  'common.error.default': 'Laden nicht möglich. Die Anfrage ist fehlgeschlagen.',
  'common.error.forbidden': 'Du hast darauf keinen Zugriff.',
  'common.error.notFound': 'Das gibt es nicht mehr.',
  'common.unavailable': 'nicht verfügbar',
  'common.today': 'Heute',
  'common.zoomIn': 'Vergrößern',
  'common.zoomOut': 'Verkleinern',
  'common.showAll': 'Alle anzeigen',
  'common.rename': 'Umbenennen',
  'common.duplicate': 'Duplizieren',
  'common.delete': 'Löschen',
  'common.addFavorite': 'Zu Favoriten hinzufügen',
  'common.removeFavorite': 'Aus Favoriten entfernen',
  'common.hide': 'Ausblenden',
  'common.sort': 'Sortierung',
  'common.default': 'Standard',
  'common.local': 'Lokal',
  'common.useGlobal': 'Globalen Wert verwenden',
  'common.clear': 'Leeren',
  'common.any': 'Beliebig',
  'common.back': 'Zurück',
  'common.edit': 'Bearbeiten',
  'common.previous': 'Zurück',
  'common.next': 'Weiter',
  'common.compact': 'Kompakt',
  'common.comfortable': 'Komfortabel',
  'common.layout': 'Layout',
  'common.filters': 'Filter',
  'common.resetAll': 'Alle zurücksetzen',
  'common.moveLeft': 'Nach links verschieben',
  'common.moveRight': 'Nach rechts verschieben',
  'common.columns': 'Spalten',
  'common.editView': 'Ansicht bearbeiten',
  'common.copyLink': 'Link kopieren',
  'common.discard': 'Verwerfen',
  'common.cancel': 'Abbrechen',
  'common.confirm': 'Bestätigen',
  'common.saveAsView': 'Als Ansicht speichern',
  'common.save': 'Speichern',
  'common.none': 'Keine',
  'common.summary': 'Zusammenfassung',
  'common.open': 'Öffnen',
  'common.onThisPage': 'Auf dieser Seite',
  'common.moreActions': 'Weitere Aktionen',
  'common.sentToChat': 'Wird an einen Chat gesendet',
  'common.closePanel': 'Bereich schließen',
  'common.offline': 'Du bist offline. Sobald die Verbindung zurück ist, wird geladen.',
  'common.refreshFailed': 'Nicht aktualisiert. Ältere Daten werden angezeigt.',
  'common.updating': 'Wird aktualisiert',
  'common.requestFailed': 'Die Anfrage ist fehlgeschlagen.',
  'common.remove': (_f, label) => `${label} entfernen`,
  'common.actionsFor': (_f, name) => `Aktionen für ${name}`,
  'common.editField': (_f, label) => `${label} bearbeiten`,
  'common.resetToGlobal': (_f, label) => `${label} auf globalen Wert zurücksetzen`,
  'common.overridesGlobal': (_f, value) => `Überschreibt den globalen Wert: ${value}`,
  'common.selectNamed': (_f, name) => `${name} auswählen`,
  'common.filtersCount': (f, n) => (n > 0 ? `Filter (${f.number(n)})` : 'Filter'),
  'common.selectedCount': (f, n) => `${f.number(n)} ausgewählt`,
  'common.couldNotLoad': (_f, noun) => {
    // The noun stands alone in quotes: German needs no article or case for it.
    const label = String(noun).trim()
    return label ? `„${label}“ konnte nicht geladen werden.` : 'Laden fehlgeschlagen.'
  },
  'common.retryOn': (_f, noun) => {
    const label = String(noun).trim()
    return label
      ? `„Erneut versuchen“ steht bei „${label}“.`
      : '„Erneut versuchen“ steht bei einem anderen Teil.'
  },
  'common.moreCount': (f, n) => `${f.number(n)} weitere`,
  'common.favorites': 'Favoriten',
  'common.more': 'Mehr',
  'common.unsavedChanges': 'Ungespeicherte Änderungen',
  'common.previousRecord': 'Vorheriger Datensatz',
  'common.nextRecord': 'Nächster Datensatz',
  'common.primary': 'Hauptmenü',

  // shell
  'shell.resizeSidebar': 'Breite der Seitenleiste ändern',
  'shell.switchWorkspace': 'Arbeitsbereich wechseln',
  'shell.switchWorkspaceOf': (_f, name) => `Arbeitsbereich wechseln: ${name}`,
  'shell.expand': 'Seitenleiste ausklappen',
  'shell.collapse': 'Seitenleiste einklappen',
  'shell.containsActive': 'Enthält die aktuelle Seite',
  'shell.removeFavorite': (_f, label) => `${label} aus Favoriten entfernen`,
  'shell.skip': 'Zum Inhalt springen',
  'shell.notFound': 'Nicht gefunden',
  'shell.signIn': 'Anmelden',
  'shell.signOut': 'Abmelden',
  'shell.accountMenu': 'Kontomenü',
  'shell.settings': 'Einstellungen',
  'shell.paletteHint': 'Befehl oder Seite eingeben',
  'shell.searchCommands': 'Befehle suchen',
  'shell.preview': 'Ergebnisvorschau',
  'shell.commandPalette': 'Befehlspalette',
  'shell.keyboardShortcuts': 'Tastenkürzel',
  'shell.pressToOpen': 'Drücke ?, um diese Liste zu öffnen.',
  'shell.toggleSidebar': 'Seitenleiste ein-/ausblenden',
  'shell.groupShell': 'Oberfläche',
  'shell.groupRecord': 'Datensatz',
  'shell.groupNavigate': 'Navigation',
  'shell.groupGeneral': 'Allgemein',
  'shell.signBroken': 'defekt',
  'shell.signNew': 'neu',
  'shell.signWork': 'in Arbeit',
  'shell.signAsks': 'fragt',
  'shell.signStuck': 'hängt',
  'shell.signWaits': 'wartet',
  'shell.signQuiet': 'ruhig',
  'shell.signEnded': 'beendet',
  'shell.redo': 'Wiederholen',
  'shell.goTo': (_f, name) => `Zu ${name} wechseln`,
  'shell.goToIn': (_f, name, section) => `Zu ${name} wechseln · ${section}`,
  'shell.badgeNew': (_f, label) => `${label}, neu`,
  'shell.badgeCount': (f, label, count) => `${label}, ${f.number(count)}`,

  // content
  'content.diagram': 'Diagramm',

  // diff
  'diff.binary': (_f, name) => `${name}: Binärdatei, wird nicht angezeigt.`,
  'diff.empty': (_f, name) => `${name}: keine Änderungen.`,
  'diff.tooLarge': (_f, name, size) =>
    `${name}: Der Diff ist ${size} groß und wird nicht angezeigt.`,
  'diff.renamed': (_f, from, to) => `Von ${from} nach ${to} umbenannt, Inhalt unverändert.`,
  'diff.unmodified': '{count, plural, one {# unveränderte Zeile} other {# unveränderte Zeilen}}',
  'diff.moreContext': 'Unveränderte Zeilen nicht angezeigt',
  'diff.noNewline': 'Kein Zeilenumbruch am Dateiende',
  'diff.file': 'Datei',

  // keys
  'keys.ctrl': 'Strg',
  'keys.alt': 'Alt',
  'keys.shift': 'Umschalt',
  'keys.win': 'Win',
  'keys.space': 'Leertaste',
  'keys.esc': 'Esc',
  'keys.then': 'dann',

  // status
  'status.up': 'Gestiegen: ',
  'status.upGood': 'Gestiegen, günstig: ',
  'status.upBad': 'Gestiegen, ungünstig: ',
  'status.down': 'Gesunken: ',
  'status.downGood': 'Gesunken, günstig: ',
  'status.downBad': 'Gesunken, ungünstig: ',
  'status.noChange': 'Unverändert: ',

  // upload
  'upload.browse': 'auswählen',
  'upload.replace': 'Datei ersetzen',
  'upload.dropOr': (_f, action) => `Dateien hier ablegen oder ${action}`,
  'upload.dropOneOr': (_f, action) => `Datei hier ablegen oder ${action}`,
  'upload.limits': (f, type, size, each, count) => {
    const parts = [type]
    if (size !== undefined) parts.push(`bis ${size}${each ? ' pro Datei' : ''}`)
    if (count !== undefined)
      parts.push(
        f.plural(count) === 'one'
          ? `höchstens ${f.number(count)} Datei`
          : `höchstens ${f.number(count)} Dateien`,
      )
    return parts.filter((part) => part !== '').join(', ')
  },
  'upload.onlyCount': (f, n) =>
    f.plural(n) === 'one'
      ? `Nur ${f.number(n)} Datei kann hinzugefügt werden.`
      : `Nur ${f.number(n)} Dateien können hinzugefügt werden.`,
  'upload.notAccepted': (_f, name, type) =>
    type === ''
      ? `${name} hat keinen zulässigen Typ.`
      : `${name} hat keinen zulässigen Typ (${type}).`,
  'upload.overSize': (_f, name, size) => `${name} ist größer als ${size}.`,
  'upload.fileKind': (_f, kind) => FILE_KINDS.get(kind) ?? `${kind}-Dateien`,
  'upload.typeList': (_f, ...types) => `${types.slice(0, -1).join(', ')} oder ${types.at(-1)}`,
}
