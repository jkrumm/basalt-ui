// Fixture: primitive-bypass/raw-heading
// @invalid
const a = <h1>Dashboard</h1>
// @invalid
const a = <h3 className="text-sm">Totals</h3>
// @invalid
const a = <h6>Note</h6>
// @valid
const a = <Section title="Totals" />
// @valid
const a = <PageBar title="Dashboard" />
// @valid
const a = <header>Top</header>
// @valid
const a = (
  <div>
    {columns.map((col) => (
      <section key={col.id} aria-label={col.label}>
        <h3 className="text-sm">{col.label}</h3>
      </section>
    ))}
  </div>
)
// @valid
const a = (
  <ul>
    {groups.map((g) => {
      return (
        <li key={g.id}>
          <h4>{g.name}</h4>
        </li>
      )
    })}
  </ul>
)
// @invalid
const a = (
  <section aria-label="Totals">
    <h3>Totals</h3>
  </section>
)
// @invalid
const a = (
  <div>
    {columns.map((col) => (
      <Card key={col.id}>
        <h3>{col.label}</h3>
      </Card>
    ))}
  </div>
)
// @invalid
const a = (
  <div>
    {columns.map((col) => (
      <section key={col.id}>
        <div>
          <h3>{col.label}</h3>
        </div>
      </section>
    ))}
  </div>
)
// @invalid
const a = (
  <main>
    <h1>Settings</h1>
  </main>
)
// @invalid
const Tag = level === 2 ? 'h2' : 'h3'
const a = <Tag>Title</Tag>
// @invalid
const H = `h${level}`
const a = <H>Title</H>
// @valid
const a = <Prose><h3>x</h3></Prose>
// @valid
const a = <Prose><section><h2>Setup</h2></section></Prose>
// @invalid
const a = <Prose><h1>Settings</h1></Prose>
// @valid
const a = <ArticleLayout><h2 id="setup">Setup</h2></ArticleLayout>
// @invalid
const a = <ArticleLayout body="sections"><h2 id="setup">Setup</h2></ArticleLayout>
// @valid
const a = <ArticleLayout body="sections"><Prose><h2 id="setup">Setup</h2></Prose></ArticleLayout>
// @valid
const a = <SiteArticle title="Setup"><h3>Steps</h3></SiteArticle>
// @invalid
const a = <SiteArticle title="Setup" footer={<h3>More</h3>}><p>x</p></SiteArticle>
// @valid
const Tag = 'div'
const a = <Tag>Title</Tag>
// @invalid
const a = (
  <div role="heading" aria-level={2}>
    Runs
  </div>
)
// @valid
const a = (
  <div role="group" aria-level={2}>
    Runs
  </div>
)
// @invalid
const a = createElement('h2', null, text)
// @invalid
const a = React.createElement('h4', { className: 'x' }, text)
// @valid
const a = createElement('div', null, text)
// @valid
const a = createElement(Section, { title })
// @invalid
// @ts
const H = 'h2' as const
const a = <H>{text}</H>
// @invalid
// @ts
const H = 'h3' satisfies string
const a = <H>{text}</H>
// @valid
// @ts
const Tag = 'span' as const
const a = <Tag>Title</Tag>
// @invalid
const a = createElement(`h${level}`, null, text)
// @invalid
const a = React.createElement(`h${level}`, { className: 'x' }, text)
// @valid
const a = createElement(`div${level}`, null, text)
// @valid
const a = <Prose><h5>Note</h5><h6>Aside</h6></Prose>
// @valid
const Block = ({ level }) => <h3>{level}</h3>
const a = <Prose>{blocks.map((b) => <Block key={b.id} />)}</Prose>
// @valid
function Block({ level }) {
  return level === 5 ? <h5>x</h5> : <h4>x</h4>
}
const a = <Prose><Block /></Prose>
// @valid
const a = <Prose><Block /></Prose>
const Block = () => <h4>x</h4>
// @valid
const Inner = () => <h3>x</h3>
const Block = () => <Inner />
const a = <Prose><Block /></Prose>
// @valid
const Block = () => <h2>x</h2>
const a = <SiteArticle title="Setup"><Block /></SiteArticle>
// @invalid
const Block = () => <h3>x</h3>
const a = <Card><Block /></Card>
// @invalid
const Block = () => <h1>x</h1>
const a = <Prose><Block /></Prose>
// @invalid
const Block = () => <h3>x</h3>
const a = <Prose footer={<Other />}><Block /></Prose>
const b = <Section><Block2 /></Section>
const Block2 = () => <h3>y</h3>
// @invalid
const Block = () => <h3>x</h3>
const a = <SiteArticle title="Setup" footer={<Block />}><p>x</p></SiteArticle>
