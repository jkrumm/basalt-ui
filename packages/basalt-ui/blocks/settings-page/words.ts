/**
 * The words the settings page writes: the pane copy, the forms' labels, options, messages and actions.
 * The English here is the default; a consumer passes `words` to translate them.
 */
export const SETTINGS_PAGE_WORDS = {
  title: 'Inventory settings',
  groups: { inventory: 'Inventory', account: 'Account' },
  panes: {
    reordering: {
      title: 'Reordering',
      body: 'When a part is reordered and where it is received.',
    },
    notifications: {
      title: 'Notifications',
      body: 'Which stock and order events reach whom, and how.',
    },
    appearance: {
      title: 'Appearance',
      body: 'How the app looks on this device. Changes apply at once.',
    },
    workspace: {
      title: 'Workspace',
      body: 'Exports and removal of the inventory.',
    },
  },
  reordering: {
    policy: {
      title: 'Policy',
      description: 'Applies to every part without a policy of its own.',
      label: 'Reorder policy',
    },
    policies: {
      point: {
        label: 'Reorder point',
        description: "Order the reorder quantity when stock falls below the part's reorder point.",
      },
      minmax: {
        label: 'Minimum and maximum',
        description: 'Top up to the maximum whenever stock falls below the minimum.',
      },
      manual: {
        label: 'Manual',
        description: 'Buyers place every order by hand; nothing is suggested.',
      },
    },
    safetyStock: {
      label: 'Safety stock',
      description: 'Usage kept on top of the lead time.',
      min: 'Zero or more days.',
      max: 'At most 60 days.',
      required: 'Enter the days of safety stock.',
    },
    packRound: {
      label: 'Round up to the pack size',
      description: 'A suggested quantity becomes whole packs.',
    },
    receiving: {
      title: 'Receiving',
      description: 'Where deliveries go and which confirmations match.',
    },
    warehouse: {
      label: 'Default warehouse',
      description: 'A new order delivers here unless it says otherwise.',
    },
    warehouses: {
      main: 'Main warehouse',
      'line-2': 'Line 2 store',
      quarantine: 'Inspection hold',
    },
    domains: {
      label: 'Confirmation domains',
      description: 'Order confirmations from these domains match their order on their own.',
      placeholder: 'supplier.example',
      invalid: 'Enter a domain, like supplier.example.',
    },
  },
  notifications: {
    matrix: {
      label: 'Events and channels',
      description: 'Per event, the channels that reach the buyer who owns the part.',
      rowsLabel: 'Event',
    },
    events: {
      low: { label: 'Stock below reorder point', description: 'Once per part, when it crosses.' },
      out: { label: 'Out of stock' },
      late: { label: 'Delivery late', description: 'The morning after the due day.' },
      confirmed: { label: 'Order confirmed' },
      quality: { label: 'Quality issue logged' },
    },
    channels: { email: 'Email', app: 'In app', digest: 'Daily digest' },
  },
  appearance: {
    display: 'Display',
    description: 'Kept in this browser, separate from the account.',
    customized: 'Customized',
  },
  workspace: {
    exports: { title: 'Exports', description: 'What leaves the inventory.' },
    exportStock: {
      label: 'Export stock list',
      description: 'Every part with its stock, value and supplier, as a CSV.',
      action: 'Export',
    },
    danger: { title: 'Danger zone', description: 'None of this can be undone.' },
    deleteInventory: {
      label: 'Delete inventory',
      description: 'Removes every part, supplier, order and note.',
      action: 'Delete inventory',
    },
  },
  save: 'Save changes',
  discard: 'Discard',
}

export type SettingsPageWords = typeof SETTINGS_PAGE_WORDS
