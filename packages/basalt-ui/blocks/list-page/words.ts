/**
 * The words the parts list page writes: its labels, headings, sentences and messages. The English
 * here is the default; a consumer passes `words` to translate them.
 */
export const LIST_PAGE_WORDS = {
  views: {
    reorder: 'To reorder',
    out: 'Out of stock',
    byCategory: 'By category',
    replenishment: 'Replenishment',
    catalogue: 'Catalogue',
  },
  table: 'Parts',
  columns: {
    part: 'Part',
    stock: 'Stock',
    onHand: 'On hand',
    stockValue: 'Stock value',
    nextDelivery: 'Next delivery',
    replenishment: 'Replenishment',
    supplier: 'Supplier',
    buyer: 'Buyer',
    tags: 'Tags',
    category: 'Category',
  },
  stock: { 'in-stock': 'In stock', low: 'Low', out: 'Out' },
  category: {
    fasteners: 'Fasteners',
    bearings: 'Bearings',
    seals: 'Seals',
    hydraulics: 'Hydraulics',
    electrical: 'Electrical',
  },
  tag: { critical: 'Critical', 'long-lead': 'Long lead', imported: 'Imported', hazmat: 'Hazmat' },
  plan: {
    'No action': 'No action',
    Reorder: 'Reorder',
    'On order': 'On order',
    'On hold': 'On hold',
  },
  replenishmentOf: (name: string) => `Replenishment of ${name}`,
  emptyCause: 'No part matches this view. Clear its filters or open All rows.',
  nameRequired: 'Enter a name.',
  edit: 'Edit',
  form: {
    name: 'Name',
    onHand: 'On hand',
    replenishment: 'Replenishment',
    discard: 'Discard',
    save: 'Save',
  },
  facts: {
    sku: 'SKU',
    category: 'Category',
    stock: 'Stock',
    onHand: 'On hand',
    stockValue: 'Stock value',
    nextDelivery: 'Next delivery',
    replenishment: 'Replenishment',
  },
  bulk: { order: 'Add to order', hold: 'Put on hold' },
  summary: {
    inventory: 'Inventory',
    stockValue: 'Stock value',
    atUnitCost: 'At unit cost',
    vs30Days: 'vs 30 days ago',
    belowReorder: 'Below reorder point',
    belowSentence: (below: number, all: number) =>
      `${below} of ${all} parts below their reorder point`,
    ofParts: (all: number) => `of ${all} parts`,
    lowAndOut: (low: number, out: number) => `${low} low, ${out} out`,
    outOfStock: 'Out of stock',
    critical: (count: number) => `${count} critical`,
    noneCritical: 'None critical',
    alreadyOnOrder: (count: number) => `${count} already on order`,
    deliveries: 'Deliveries in 7 days',
    vsSevenDaysBefore: 'vs the 7 days before',
    partsOnOrder: (count: number) => `${count} parts on order`,
  },
  actions: { import: 'Import', newPart: 'New part' },
}

export type ListPageWords = typeof LIST_PAGE_WORDS
