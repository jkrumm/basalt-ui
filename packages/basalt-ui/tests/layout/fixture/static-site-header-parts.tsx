import type { ReactElement } from 'react'
import { SiteFooter, SiteHeader } from '../../../src/static'

const IMAGE =
  'data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 16 9%27%3E%3Crect width=%2716%27 height=%279%27 fill=%27%23888%27/%3E%3C/svg%3E'

/**
 * A header with a plain link, a tile menu, a rows menu and a link after them. `full` adds the
 * announcement, the action, a featured entry and the footer: a product site's whole frame.
 */
export function Parts({
  menus = true,
  full = false,
}: {
  menus?: boolean
  full?: boolean
}): ReactElement {
  return (
    <>
      <SiteHeader
        {...(full && {
          announcement: <a href="/news">Version three is out</a>,
          primary: { href: '/start', label: 'Get started' },
        })}
        brand={<a href="/">Basalt</a>}
        navLabel="Main"
        menuLabel="Menu"
        skipLabel="Skip"
        actions={<a href="/repo">Repository</a>}
        links={[
          { href: '/docs', label: 'Docs', current: true },
          ...(menus
            ? [
                {
                  label: 'Product',
                  menu: [
                    {
                      entries: [
                        {
                          href: '/charts',
                          label: 'Charts',
                          description: 'Marks that read at a glance',
                          image: { src: IMAGE, width: 16, height: 9 },
                        },
                        {
                          href: '/tables',
                          label: 'Tables',
                          description: 'Dense and keyboard first',
                          image: { src: IMAGE, width: 16, height: 9 },
                        },
                        {
                          href: '/shell',
                          label: 'Shell',
                          description: 'Rail, header and page',
                          image: { src: IMAGE, width: 16, height: 9 },
                        },
                      ],
                    },
                  ],
                },
                {
                  label: 'Resources',
                  ...(full && {
                    featured: {
                      href: '/story',
                      label: 'How the console was built',
                      description: 'One token set for the app and the site',
                      image: { src: IMAGE, width: 16, height: 9 },
                    },
                  }),
                  menu: [
                    {
                      title: 'Learn',
                      entries: [
                        {
                          href: '/guides',
                          label: 'Guides',
                          description: 'Build a page step by step',
                        },
                        { href: '/recipes', label: 'Recipes' },
                      ],
                    },
                    {
                      title: 'Project',
                      entries: [
                        { href: '/changelog', label: 'Changelog', description: 'What shipped' },
                      ],
                    },
                  ],
                },
              ]
            : []),
          { href: '/about', label: 'About' },
        ]}
      />
      <main className="p-6 text-foreground">
        <h1 className="text-lg font-semibold">Page</h1>
        <p>Body text under the header.</p>
        {full && <div style={{ height: '100rem' }} />}
      </main>
      {full && (
        <SiteFooter
          brand={<p>Basalt</p>}
          groups={[{ title: 'Docs', links: [{ href: '/start-here', label: 'Start here' }] }]}
          license={{ href: '/license', label: 'MIT licence' }}
          source={{ href: '/source', label: 'Source' }}
        >
          <span>© 2026 Basalt</span>
        </SiteFooter>
      )}
    </>
  )
}
