/**
 * The words the supplier record page writes: its tabs, properties, tables, activity feed and messages.
 * The English here is the default; a consumer passes `words` to translate them.
 */
export const RECORD_PAGE_WORDS = {
  tabs: {
    overview: 'Overview',
    activity: 'Activity',
    orders: 'Orders',
    parts: 'Parts',
    notes: 'Notes',
  },
  tabsLabel: 'Supplier',
  partsParent: 'Parts',
  fallbackTitle: 'Supplier',
  noSupplier: (id: string) => `No supplier has the id ${id}.`,
  actions: { emailContact: 'Email contact', edit: 'Edit', newOrder: 'New order' },
  rating: { preferred: 'Preferred', approved: 'Approved', probation: 'On probation' },
  terms: {
    'Net 30': 'Net 30',
    'Net 45': 'Net 45',
    'Net 60': 'Net 60',
    'Letter of credit': 'Letter of credit',
  },
  properties: {
    contact: 'Contact',
    role: 'Role',
    website: 'Website',
    email: 'Email',
    emailError: 'Error: an email has an @.',
    phone: 'Phone',
    quotedLeadTime: 'Quoted lead time',
    daysUnit: 'days',
    onTime: 'On time, 12 months',
    paymentTerms: 'Payment terms',
    rating: 'Rating',
    supplierSince: 'Supplier since',
    quotedCurrency: 'Quoted currency',
  },
  openOrders: {
    title: 'Open orders',
    summary: 'Placed and not yet received in full',
  },
  partsSupplied: 'Parts supplied',
  partsSummary: (shown: number, total: number) => `${shown} of ${total} by stock value`,
  noParts: 'No parts yet.',
  relationFacts: { onHand: 'On hand', stockValue: 'Stock value', delivery: 'Delivery' },
  ordersTable: {
    label: 'Purchase orders',
    empty: 'No open orders with this supplier. New order starts one.',
    columns: {
      order: 'Order',
      state: 'State',
      due: 'Due',
      buyer: 'Buyer',
      ordered: 'Ordered',
      lines: 'Lines',
      total: 'Total',
    },
  },
  partsTable: {
    label: 'Parts supplied',
    columns: {
      part: 'Part',
      stock: 'Stock',
      onHand: 'On hand',
      nextDelivery: 'Next delivery',
      stockValue: 'Stock value',
    },
  },
  notesTable: {
    label: 'Notes',
    columns: { note: 'Note', preview: 'Preview', author: 'Author', updated: 'Updated' },
  },
  activity: {
    placed: (number: string) => `placed ${number}`,
    linesDue: (lines: number, due: string) =>
      `${lines} ${lines === 1 ? 'line' : 'lines'}, due ${due}`,
    goodsIn: 'Goods in',
    received: (number: string) => `received ${number}`,
  },
  orderState: {
    draft: 'Draft',
    sent: 'Sent',
    confirmed: 'Confirmed',
    partial: 'Part received',
    received: 'Received',
  },
  stock: { 'in-stock': 'In stock', low: 'Low', out: 'Out' },
  category: {
    fasteners: 'Fasteners',
    bearings: 'Bearings',
    seals: 'Seals',
    hydraulics: 'Hydraulics',
    electrical: 'Electrical',
  },
  noteType: {
    call: 'Call',
    meeting: 'Meeting',
    quality: 'Quality issue',
    email: 'Email',
    memo: 'Memo',
  },
}

export type RecordPageWords = typeof RECORD_PAGE_WORDS
