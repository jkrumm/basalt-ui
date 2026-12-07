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
- **Portuguese (Brazil):** Brazilian usage only ("arquivo", "tela", "excluir", "salvar", "usuário",
  "baixar"), "você". Buttons are infinitives ("Salvar").
- **Chinese (Simplified):** concise software Chinese, no pronoun where none is needed, "您" never,
  "你" only where a sentence needs an address. Full-width punctuation （，。：？）, a space between
  Han and Latin letters or digits ("已选 3 项" keeps the digit spaced). No plural forms.

## Terms

| English           | Meaning here                           | de               | es                 | fr                     | zh-Hans    | pt-BR                      |
| ----------------- | -------------------------------------- | ---------------- | ------------------ | ---------------------- | ---------- | -------------------------- |
| view              | a saved table or schedule view         | Ansicht          | vista              | vue                    | 视图       | visualização               |
| filter (noun)     | a filter on rows                       | Filter           | filtro             | filtre                 | 筛选条件   | filtro                     |
| filter (verb)     | apply a filter                         | filtern          | filtrar            | filtrer                | 筛选       | filtrar                    |
| row               | a table row                            | Zeile            | fila               | ligne                  | 行         | linha                      |
| column            | a table column                         | Spalte           | columna            | colonne                | 列         | coluna                     |
| record            | one object a panel shows               | Datensatz        | registro           | fiche                  | 记录       | registro                   |
| panel             | a side or floating panel               | Bereich          | panel              | panneau                | 面板       | painel                     |
| side panel        | the peek at the page's side            | Seitenbereich    | panel lateral      | panneau latéral        | 侧边面板   | painel lateral             |
| sheet             | a panel sliding over the page          | Überlagerung     | hoja               | volet                  | 抽屉面板   | painel deslizante          |
| drawer            | a drawer panel                         | Schublade        | cajón              | tiroir                 | 抽屉       | gaveta                     |
| window            | a floating window                      | Fenster          | ventana            | fenêtre                | 窗口       | janela                     |
| sidebar           | the app shell's rail                   | Seitenleiste     | barra lateral      | barre latérale         | 侧边栏     | barra lateral              |
| workspace         | the account's space                    | Arbeitsbereich   | espacio de trabajo | espace de travail      | 工作区     | espaço de trabalho         |
| command palette   | the Mod+K list                         | Befehlspalette   | paleta de comandos | palette de commandes   | 命令面板   | paleta de comandos         |
| keyboard shortcut | a key chord                            | Tastenkürzel     | atajo de teclado   | raccourci clavier      | 键盘快捷键 | atalho de teclado          |
| favorites         | starred items                          | Favoriten        | favoritos          | favoris                | 收藏       | favoritos                  |
| pin               | keep in place (a column, a record)     | anheften         | fijar              | épingler               | 固定       | fixar                      |
| dock              | keep a side panel open beside the page | andocken         | acoplar            | ancrer                 | 停靠       | ancorar                    |
| sort              | order rows                             | sortieren        | ordenar            | trier                  | 排序       | ordenar                    |
| group             | group rows by a column                 | gruppieren       | agrupar            | grouper                | 分组       | agrupar                    |
| search            | find by text                           | Suchen           | buscar             | rechercher             | 搜索       | buscar                     |
| retry             | try a failed request again             | Erneut versuchen | reintentar         | réessayer              | 重试       | tentar novamente           |
| save              | keep changes                           | speichern        | guardar            | enregistrer            | 保存       | salvar                     |
| discard           | throw changes away                     | verwerfen        | descartar          | abandonner             | 放弃       | descartar                  |
| delete            | remove for good                        | löschen          | eliminar           | supprimer              | 删除       | excluir                    |
| remove            | take off a list, not delete            | entfernen        | quitar             | retirer                | 移除       | remover                    |
| cancel            | leave without doing it                 | Abbrechen        | cancelar           | annuler                | 取消       | cancelar                   |
| close             | close a panel                          | Schließen        | cerrar             | fermer                 | 关闭       | fechar                     |
| dismiss           | close a notice or a popup              | Schließen        | cerrar             | fermer                 | 关闭       | fechar                     |
| load (noun, verb) | fetch data                             | laden            | cargar             | charger                | 加载       | carregar                   |
| chart             | a data chart                           | Diagramm         | gráfico            | graphique              | 图表       | gráfico                    |
| series            | a chart series                         | Datenreihe       | serie              | série                  | 系列       | série                      |
| range             | a from–to window                       | Bereich          | intervalo          | plage, période (dates) | 范围       | intervalo, período (dates) |
| density           | row and control height                 | Dichte           | densidad           | densité                | 密度       | densidade                  |
| board             | a card board layout                    | Board            | tablero            | tableau Kanban         | 看板       | quadro                     |
| gallery           | a card grid layout                     | Galerie          | galería            | galerie                | 画廊       | galeria                    |
| step              | a wizard step                          | Schritt          | paso               | étape                  | 步骤       | etapa                      |

## Names a pack keeps

Product names, file formats ("CSV", "PDF") and key names that are printed on the key ("Enter",
"Tab") stay. German keyboards print "Strg", "Umschalt" and "Entf"; use the names printed on the
keys of that language's keyboard.
