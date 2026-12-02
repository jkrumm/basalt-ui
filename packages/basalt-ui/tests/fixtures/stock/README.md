# Stock fixtures

The files `init` recognises as untouched stock and may replace or delete whole. Copied verbatim:
`create-vite-react-ts/` from create-vite 9.4.0 `template-react-ts` (`_oxlintrc.json` saved as
`.oxlintrc.json`, as create-vite renames it), `create-astro/` from withastro/astro `examples/minimal`
and `examples/framework-react` (`minimal.index.astro` is the minimal example's `src/pages/index.astro`). `src/cli/init/stock.ts` holds their hashes; `stock.test.ts` and
`scripts/pack-consumers.sh` read these copies. A new create-vite release whose files differ is a new
directory here and new hashes there, never an edit of these.
