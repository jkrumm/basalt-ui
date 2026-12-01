# Playground glossary

Translators and agents read this before translating a catalogue (`src/locales`). The words of
basalt's own parts come from its message packs: use the same word the pack uses.

## Rules

- Register: German `du` is never used, address the reader with `Sie`; Spanish `tú`; French `vous`; Chinese neutral, Simplified, full-width punctuation, no space between Han and a number's unit word.
- Sentence case everywhere (German nouns stay capitalised). No exclamation marks.
- Short: a button, tab, column header or pill is as short as the English where the language allows.
- Keep every placeholder (`{name}`, `{0}`), tag (`<0>…</0>`) and ICU form (`{count, plural, one {…} other {…}}`, with each language's plural categories: de/es/fr `one`+`other` (es and fr may add `many`), zh-Hans `other`). Translate the words inside a plural arm, never `plural`, `one` or `other`.
- Never translate: Basalt, basalt-ui, names of components and props (DataTable, ChartCard, useAppForm), people, products, suppliers, services, ids, codes, e-mail addresses, units (ms, kg, EUR, kWh), CBBI, Bitcoin, CSV, SAML, SSO, API.
- Check a translation by translating it back: the back-translation says what the English says.

## Terms

| English             | Meaning here                | de                  | es                             | fr                            | zh-Hans         |
| ------------------- | --------------------------- | ------------------- | ------------------------------ | ----------------------------- | --------------- |
| Tour                | the guided list of pages    | Rundgang            | Recorrido                      | Visite                        | 导览            |
| Kit                 | one capability per page     | Baukasten           | Kit                            | Kit                           | 组件库          |
| Reference           | worked example pages        | Referenz            | Referencia                     | Référence                     | 参考            |
| Part                | an inventory item           | Teil                | Pieza                          | Pièce                         | 零件            |
| Supplier            | company that delivers parts | Lieferant           | Proveedor                      | Fournisseur                   | 供应商          |
| Order               | a purchase order            | Bestellung          | Pedido                         | Commande                      | 订单            |
| Stock               | items on hand               | Bestand             | Existencias                    | Stock                         | 库存            |
| Reorder             | order again                 | Nachbestellen       | Reponer                        | Réapprovisionner              | 补货            |
| Record              | one entry and its page      | Datensatz           | Registro                       | Fiche                         | 记录            |
| Ledger              | the bookings table          | Buchungen           | Libro mayor                    | Journal                       | 账本            |
| Booking             | a ledger entry              | Buchung             | Asiento                        | Écriture                      | 账目            |
| Payee               | who receives money          | Empfänger           | Beneficiario                   | Bénéficiaire                  | 收款方          |
| Board               | kanban columns              | Board               | Tablero                        | Tableau                       | 看板            |
| Run                 | one execution of a job      | Lauf                | Ejecución                      | Exécution                     | 运行            |
| Deploy / deployment | a release to a server       | Deployment          | Despliegue                     | Déploiement                   | 部署            |
| Issue               | a tracked task              | Vorgang             | Incidencia                     | Ticket                        | 工单            |
| Peek                | quick record panel          | Vorschau            | Vista rápida                   | Aperçu                        | 速览            |
| Aside / inspector   | right-hand panel            | Seitenleiste        | Panel lateral                  | Panneau latéral               | 侧栏            |
| Settings            | preferences pages           | Einstellungen       | Ajustes                        | Paramètres                    | 设置            |
| Appearance          | theme and density           | Darstellung         | Apariencia                     | Apparence                     | 外观            |
| Density             | row height setting          | Dichte              | Densidad                       | Densité                       | 密度            |
| Dashboard           | overview of charts          | Dashboard           | Panel                          | Tableau de bord               | 仪表盘          |
| Chart               | a data drawing              | Diagramm            | Gráfico                        | Graphique                     | 图表            |
| Workspace           | the tenant                  | Arbeitsbereich      | Espacio de trabajo             | Espace de travail             | 工作区          |
| Sign in / Sign out  | session                     | Anmelden / Abmelden | Iniciar sesión / Cerrar sesión | Se connecter / Se déconnecter | 登录 / 退出登录 |
| Draft               | not yet published           | Entwurf             | Borrador                       | Brouillon                     | 草稿            |
| Filter / Sort       | table controls              | Filtern / Sortieren | Filtrar / Ordenar              | Filtrer / Trier               | 筛选 / 排序     |
| Halving             | Bitcoin reward halving      | Halving             | Halving                        | Halving                       | 减半            |
