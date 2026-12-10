/**
 * `basalt-ui/content` — `Markdown` and `CodeBlock`, the renderers for model and author text, and
 * `DocumentViewer` for a file.
 * `Markdown` requires `contentTrust`; the untrusted arm shows no images unless its image policy
 * names the origin or hosts, and accepts no sanitize or rehype plugin additions. Both arms take the
 * app's element parts and remark plugins. Code fences render as `CodeBlock`, headings carry anchors, and the
 * fence registry prop is the extension point. Needs react-markdown, remark-gfm, rehype-sanitize and
 * remend (all imported statically); shiki and pele load on first use. `DocumentViewer` shows a PDF or
 * a picture with page number, jump and zoom; pdfjs-dist loads on first use. The article
 * parts (typography, callout, table of contents, article frame) live in `basalt-ui/page`.
 */
export { Markdown } from './markdown'
export type { MarkdownProps } from './markdown'
export type { ExtraProps } from 'react-markdown'
export { CodeBlock } from './code-block'
export { DocumentViewer } from './document-viewer'
export type { DocumentViewerProps } from './document-viewer'
export type {
  CodeBlockProps,
  FenceRenderers,
  TrustedMarkdownProps,
  UntrustedMarkdownProps,
} from './contract'
