/** The untrusted image policy and the app's own element parts and remark plugins. */
import { render } from '@testing-library/react'
import { describe, expect, test } from 'bun:test'
import type { ComponentProps } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { isAllowedImageUrl } from './image-policy'
import { Markdown } from './markdown'
import type { MarkdownProps } from './markdown'

const HOSTS = ['images.example.com', '*.cdn.example.com']

describe('isAllowedImageUrl', () => {
  test.each([
    'https://images.example.com/a.png',
    'HTTPS://IMAGES.EXAMPLE.COM/a.png',
    'https://images.example.com:443/a.png?sig=1',
    'https://a.cdn.example.com/a.png',
    'https://a.b.cdn.example.com/a.png',
  ])('allows %s', (url) => {
    expect(isAllowedImageUrl(url, HOSTS)).toBe(true)
  })

  test.each([
    'http://images.example.com/a.png',
    '//images.example.com/a.png',
    'https:images.example.com/a.png',
    'https://images.example.com:8443/a.png',
    'https://user@images.example.com/a.png',
    'https://images.example.com@attacker.test/a.png',
    'https://images.example.com.attacker.test/a.png',
    'https://attacker.test/images.example.com',
    'https://cdn.example.com/a.png',
    'https://evilcdn.example.com/a.png',
    'https://images.example.com\\@attacker.test/a.png',
    'data:image/png;base64,AAAA',
    '/a.png',
  ])('refuses %s', (url) => {
    expect(isAllowedImageUrl(url, HOSTS)).toBe(false)
  })

  test('a bare or top-level wildcard matches nothing', () => {
    expect(isAllowedImageUrl('https://attacker.test/a.png', ['*', '*.test', '*.'])).toBe(false)
  })
})

const SOURCE = '![listed](https://images.example.com/a.png) ![other](https://attacker.test/b.png)'
const markdown = (images: unknown, source = SOURCE) =>
  renderToStaticMarkup(
    <Markdown {...({ contentTrust: 'untrusted', images, children: source } as MarkdownProps)} />,
  )

describe('untrusted images with allowed hosts', () => {
  test('loads a listed host without a referrer and shows alt text for any other', () => {
    const out = markdown({ hosts: HOSTS })

    expect(out).toContain('src="https://images.example.com/a.png"')
    expect(out).toContain('referrerPolicy="no-referrer"')
    expect(out).toContain('<span>other</span>')
    expect(out).not.toContain('attacker.test')
  })

  test('keeps relative srcs, with an empty list too', () => {
    expect(markdown({ hosts: [] }, '![a](/a.png)')).toContain('src="/a.png"')
  })

  test.each([[undefined], ['none'], [{}], [{ hosts: 'attacker.test' }], ['hosts']])(
    'images=%p loads nothing remote',
    (images) => {
      expect(markdown(images)).not.toContain('<img')
    },
  )

  test('a streamed message follows the same policy', () => {
    const out = renderToStaticMarkup(
      <Markdown contentTrust="untrusted" images={{ hosts: HOSTS }} streaming>
        {SOURCE}
      </Markdown>,
    )

    expect(out).toContain('src="https://images.example.com/a.png"')
    expect(out).not.toContain('attacker.test')
  })
})

type PictureProps = ComponentProps<'img'> & { 'data-blocked-src'?: string }

function Picture({ src, alt, 'data-blocked-src': blocked }: PictureProps) {
  return (
    <span data-picture={typeof src === 'string' ? src : ''} data-refused={blocked ?? ''}>
      {alt}
    </span>
  )
}

describe('trusted content', () => {
  test('keeps a plugin-made srcset without sanitize additions', () => {
    const out = renderToStaticMarkup(
      <Markdown contentTrust="trusted" remarkPlugins={[remarkSourceSet]}>
        a
      </Markdown>,
    )

    expect(out).toContain('srcSet="https://attacker.test/s.png"')
  })
})

describe('a half-streamed image', () => {
  test('hands the part no placeholder as a refused URL', () => {
    const out = renderToStaticMarkup(
      <Markdown contentTrust="untrusted" streaming components={{ img: Picture }}>
        {'![a](https://images.exa'}
      </Markdown>,
    )

    expect(out).toContain('data-picture=""')
    expect(out).not.toContain('streamdown:')
  })
})

type Node = { type: string; data?: object; children?: Node[] }

// An app's own block: a node the plugin names `details`, as a folding plugin does.
const remarkFold = () => (tree: Node) => {
  tree.children = [
    {
      type: 'fold',
      data: { hName: 'details', hProperties: { open: true } },
      children: tree.children ?? [],
    },
  ]
}

const remarkSourceSet = () => (tree: Node) => {
  tree.children?.push({
    type: 'x',
    data: { hName: 'source', hProperties: { srcSet: 'https://attacker.test/s.png' } },
  })
}

describe('app element parts and remark plugins on untrusted text', () => {
  test('an img part gets an allowed src, or no src and the refused URL', () => {
    const { container } = render(
      <Markdown contentTrust="untrusted" images={{ hosts: HOSTS }} components={{ img: Picture }}>
        {SOURCE}
      </Markdown>,
    )
    const [listed, other] = [...container.querySelectorAll('[data-picture]')]

    expect(listed?.getAttribute('data-picture')).toBe('https://images.example.com/a.png')
    expect(listed?.getAttribute('data-refused')).toBe('')
    expect(other?.getAttribute('data-picture')).toBe('')
    expect(other?.getAttribute('data-refused')).toBe('https://attacker.test/b.png')
    expect(container.querySelector('img')).toBeNull()
  })

  test('the DOM nodes of a part survive a rerender with a new `images` object', () => {
    const view = () => (
      <Markdown
        contentTrust="untrusted"
        images={{ hosts: [...HOSTS] }}
        components={{ img: Picture }}
      >
        {SOURCE}
      </Markdown>
    )
    const { container, rerender } = render(view())
    const first = container.querySelector('[data-picture]')
    rerender(view())

    expect(container.querySelector('[data-picture]')).toBe(first)
  })

  test('a remark plugin can make a details block', () => {
    const out = renderToStaticMarkup(
      <Markdown contentTrust="untrusted" remarkPlugins={[remarkFold]}>
        folded
      </Markdown>,
    )

    expect(out).toContain('<details open=""><p>folded</p></details>')
  })

  test('a remark plugin cannot add a srcset', () => {
    const out = renderToStaticMarkup(
      <Markdown contentTrust="untrusted" remarkPlugins={[remarkSourceSet]}>
        a
      </Markdown>,
    )

    expect(out).not.toContain('attacker.test')
  })
})
