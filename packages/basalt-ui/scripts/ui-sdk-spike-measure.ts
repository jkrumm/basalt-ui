import { measureSource, reExportAll } from './check-budgets/ui-bundle'
const lib = (name: string, spec: string) => `export * as ${name} from '${spec}'`
const which = process.argv[2]
const cases: Record<string, string> =
  which === 'sdk'
    ? {
        'lib dialog': lib('a', '@ui-sdk/react/dialog'),
        'lib dialog+alert-dialog': [
          lib('a', '@ui-sdk/react/dialog'),
          lib('b', '@ui-sdk/react/alert-dialog'),
        ].join('\n'),
        'lib menu': lib('a', '@ui-sdk/react/menu'),
        'lib combobox+autocomplete': [
          lib('a', '@ui-sdk/react/combobox'),
          lib('b', '@ui-sdk/react/autocomplete'),
        ].join('\n'),
        'lib all four': [
          lib('a', '@ui-sdk/react/dialog'),
          lib('b', '@ui-sdk/react/alert-dialog'),
          lib('c', '@ui-sdk/react/menu'),
          lib('d', '@ui-sdk/react/combobox'),
          lib('e', '@ui-sdk/react/autocomplete'),
        ].join('\n'),
        'lib agent': lib('a', '@ui-sdk/react/agent'),
        'basalt three': reExportAll({
          dialog: 'ui/dialog',
          menu: 'ui/menu',
          combobox: 'ui/combobox',
        }),
      }
    : {
        'lib dialog': lib('a', '@base-ui/react/dialog'),
        'lib dialog+alert-dialog': [
          lib('a', '@base-ui/react/dialog'),
          lib('b', '@base-ui/react/alert-dialog'),
        ].join('\n'),
        'lib menu': lib('a', '@base-ui/react/menu'),
        'lib combobox+autocomplete': [
          lib('a', '@base-ui/react/combobox'),
          lib('b', '@base-ui/react/autocomplete'),
        ].join('\n'),
        'lib all four': [
          lib('a', '@base-ui/react/dialog'),
          lib('b', '@base-ui/react/alert-dialog'),
          lib('c', '@base-ui/react/menu'),
          lib('d', '@base-ui/react/combobox'),
          lib('e', '@base-ui/react/autocomplete'),
        ].join('\n'),
        'basalt three': reExportAll({
          dialog: 'ui/dialog',
          menu: 'ui/menu',
          combobox: 'ui/combobox',
        }),
      }
for (const [name, source] of Object.entries(cases))
  console.log(`MEASURE ${name}: ${await measureSource(source)}`)
