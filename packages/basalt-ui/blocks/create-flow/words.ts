/**
 * The words the new purchase order dialog writes: its steps, fields, live preview and validation
 * messages. The English here is the default; a consumer passes `words` to translate them.
 */
export const NEW_ORDER_WORDS = {
  title: 'New purchase order',
  description: 'Three steps: supplier, line and delivery, then a review.',
  submit: 'Place order',
  steps: {
    supplier: {
      label: 'Supplier',
      title: 'Who is the order for?',
      help: 'The supplier and a reference their confirmation will quote.',
    },
    line: {
      label: 'Line',
      title: 'What is ordered?',
      help: 'One part per order line; add more lines on the order page.',
    },
    delivery: {
      label: 'Delivery',
      title: 'Where and when does it arrive?',
      help: 'The due day starts at the quoted lead time.',
    },
  },
  fields: {
    supplier: 'Supplier',
    reference: 'Reference',
    referenceHelp: 'Optional, up to 40 characters.',
    part: 'Part',
    partHelp: 'Parts this supplier delivers.',
    quantity: 'Quantity',
    quantityHelp: 'In pieces.',
    deliverTo: 'Deliver to',
    due: 'Due',
  },
  summary: {
    supplier: 'Supplier',
    reference: 'Reference',
    noReference: 'No reference',
    part: 'Part',
    quantity: 'Quantity',
    deliverTo: 'Deliver to',
    due: 'Due',
    none: 'None',
  },
  preview: {
    noSupplier: 'No supplier yet',
    draft: 'Purchase order, draft',
    reference: (reference: string) => `Reference ${reference}`,
    part: 'Part',
    pickPart: 'Pick a part on the next step',
    quantity: 'Quantity',
    setWithPart: 'Set with the part',
    unitCost: 'Unit cost',
    fromPart: 'From the part',
    total: 'Total',
    partTimesQuantity: 'Part times quantity',
    deliverTo: 'Deliver to',
    due: 'Due',
    notSet: 'Not set',
  },
  warehouse: {
    main: { label: 'Main warehouse', description: 'Bays A to D, goods in at gate 2.' },
    'line-2': { label: 'Line 2 store', description: 'Straight to the line, no inspection.' },
    quarantine: { label: 'Inspection hold', description: 'Checked before it is put away.' },
  },
  validation: {
    supplier: 'Pick a supplier.',
    reference: 'Keep the reference under 40 characters.',
    part: 'Pick the part to order.',
    quantity: 'Order at least one.',
    due: 'Pick the day it is due.',
  },
}

export type NewOrderWords = typeof NEW_ORDER_WORDS
