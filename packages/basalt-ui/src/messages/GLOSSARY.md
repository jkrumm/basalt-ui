# Glossary of the message packs

The recurring terms of `basalt-ui/messages/*`. A pack uses these words everywhere the English term
appears in that sense, so one thing has one name. Change a term here and in the pack together.

## Register

- **German:** informal "du", as free-planning-poker writes it. Buttons and menu items are
  infinitives ("Erneut versuchen", "Speichern"), not imperatives with an address. Sentence case, no
  title case. Typographic quotes „…“ and the ellipsis "…" with no space before it.
- **Spanish:** neutral international Spanish, informal "tú". Buttons are infinitives ("Guardar").
- **French:** "vous". Buttons are infinitives ("Enregistrer"). A narrow no-break space (U+202F)
  before ":" is not needed in UI labels; write ":" as French software does, with a no-break space
  (U+00A0) before it. Typographic apostrophe ’.
- **Chinese (Simplified):** concise software Chinese, no pronoun where none is needed, "您" never,
  "你" only where a sentence needs an address. Full-width punctuation （，。：？）, a space between
  Han and Latin letters or digits ("已选 3 项" keeps the digit spaced). No plural forms.

## Terms

| English           | Meaning here                           | de               | es                 | fr                     | zh-Hans    |
| ----------------- | -------------------------------------- | ---------------- | ------------------ | ---------------------- | ---------- |
| view              | a saved table or schedule view         | Ansicht          | vista              | vue                    | 视图       |
| filter (noun)     | a filter on rows                       | Filter           | filtro             | filtre                 | 筛选条件   |
| filter (verb)     | apply a filter                         | filtern          | filtrar            | filtrer                | 筛选       |
| row               | a table row                            | Zeile            | fila               | ligne                  | 行         |
| column            | a table column                         | Spalte           | columna            | colonne                | 列         |
| record            | one object a panel shows               | Datensatz        | registro           | fiche                  | 记录       |
| panel             | a side or floating panel               | Bereich          | panel              | panneau                | 面板       |
| side panel        | the peek at the page's side            | Seitenbereich    | panel lateral      | panneau latéral        | 侧边面板   |
| sheet             | a panel sliding over the page          | Überlagerung     | hoja               | volet                  | 抽屉面板   |
| drawer            | a drawer panel                         | Schublade        | cajón              | tiroir                 | 抽屉       |
| window            | a floating window                      | Fenster          | ventana            | fenêtre                | 窗口       |
| sidebar           | the app shell's rail                   | Seitenleiste     | barra lateral      | barre latérale         | 侧边栏     |
| workspace         | the account's space                    | Arbeitsbereich   | espacio de trabajo | espace de travail      | 工作区     |
| command palette   | the Mod+K list                         | Befehlspalette   | paleta de comandos | palette de commandes   | 命令面板   |
| keyboard shortcut | a key chord                            | Tastenkürzel     | atajo de teclado   | raccourci clavier      | 键盘快捷键 |
| favorites         | starred items                          | Favoriten        | favoritos          | favoris                | 收藏       |
| pin               | keep in place (a column, a record)     | anheften         | fijar              | épingler               | 固定       |
| dock              | keep a side panel open beside the page | andocken         | acoplar            | ancrer                 | 停靠       |
| sort              | order rows                             | sortieren        | ordenar            | trier                  | 排序       |
| group             | group rows by a column                 | gruppieren       | agrupar            | grouper                | 分组       |
| search            | find by text                           | Suchen           | buscar             | rechercher             | 搜索       |
| retry             | try a failed request again             | Erneut versuchen | reintentar         | réessayer              | 重试       |
| save              | keep changes                           | speichern        | guardar            | enregistrer            | 保存       |
| discard           | throw changes away                     | verwerfen        | descartar          | abandonner             | 放弃       |
| delete            | remove for good                        | löschen          | eliminar           | supprimer              | 删除       |
| remove            | take off a list, not delete            | entfernen        | quitar             | retirer                | 移除       |
| cancel            | leave without doing it                 | Abbrechen        | cancelar           | annuler                | 取消       |
| close             | close a panel                          | Schließen        | cerrar             | fermer                 | 关闭       |
| dismiss           | close a notice or a popup              | Schließen        | cerrar             | fermer                 | 关闭       |
| load (noun, verb) | fetch data                             | laden            | cargar             | charger                | 加载       |
| chart             | a data chart                           | Diagramm         | gráfico            | graphique              | 图表       |
| series            | a chart series                         | Datenreihe       | serie              | série                  | 系列       |
| range             | a from–to window                       | Bereich          | intervalo          | plage, période (dates) | 范围       |
| density           | row and control height                 | Dichte           | densidad           | densité                | 密度       |
| board             | a card board layout                    | Board            | tablero            | tableau Kanban         | 看板       |
| gallery           | a card grid layout                     | Galerie          | galería            | galerie                | 画廊       |
| step              | a wizard step                          | Schritt          | paso               | étape                  | 步骤       |

## Names a pack keeps

Product names, file formats ("CSV", "PDF") and key names that are printed on the key ("Enter",
"Tab") stay. German keyboards print "Strg", "Umschalt" and "Entf"; use the names printed on the
keys of that language's keyboard.
