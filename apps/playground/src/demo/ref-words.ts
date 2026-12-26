import { plural } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { PLAN_WORDS } from './part-facts'
import type { AssistantWords } from '../../../../packages/basalt-ui/blocks/assistant/words'
import type { ListPageWords } from '../../../../packages/basalt-ui/blocks/list-page/words'
import type { MailboxWords } from '../../../../packages/basalt-ui/blocks/mailbox/words'
import type { NotesListWords } from '../../../../packages/basalt-ui/blocks/notes-list/words'
import type { NewOrderWords } from '../../../../packages/basalt-ui/blocks/create-flow/words'
import type { RecordPageWords } from '../../../../packages/basalt-ui/blocks/record-page/words'
import type { SettingsPageWords } from '../../../../packages/basalt-ui/blocks/settings-page/words'

/** The parts list page's words, in the active language: the block's English is the default. */
export function usePartsWords(): ListPageWords {
  const { t } = useLingui()
  return {
    views: {
      reorder: t`To reorder`,
      out: t`Out of stock`,
      byCategory: t`By category`,
      replenishment: t`Replenishment`,
      catalogue: t`Catalogue`,
    },
    table: t`Parts`,
    columns: {
      part: t`Part`,
      stock: t`Stock`,
      onHand: t`On hand`,
      stockValue: t`Stock value`,
      nextDelivery: t`Next delivery`,
      replenishment: t`Replenishment`,
      supplier: t`Supplier`,
      buyer: t`Buyer`,
      tags: t`Tags`,
      category: t`Category`,
    },
    stock: {
      'in-stock': t`In stock`,
      low: t`Low`,
      out: t`Out`,
    },
    category: {
      fasteners: t`Fasteners`,
      bearings: t`Bearings`,
      seals: t`Seals`,
      hydraulics: t`Hydraulics`,
      electrical: t`Electrical`,
    },
    tag: {
      critical: t`Critical`,
      'long-lead': t`Long lead`,
      imported: t`Imported`,
      hazmat: t`Hazmat`,
    },
    plan: {
      'No action': t(PLAN_WORDS['No action']),
      Reorder: t(PLAN_WORDS.Reorder),
      'On order': t(PLAN_WORDS['On order']),
      'On hold': t(PLAN_WORDS['On hold']),
    },
    replenishmentOf: (name) => t`Replenishment of ${name}`,
    emptyCause: t`No part matches this view. Clear its filters or open All rows.`,
    nameRequired: t`Enter a name.`,
    edit: t`Edit`,
    form: {
      name: t`Name`,
      onHand: t`On hand`,
      replenishment: t`Replenishment`,
      discard: t`Discard`,
      save: t`Save`,
    },
    facts: {
      sku: t`SKU`,
      category: t`Category`,
      stock: t`Stock`,
      onHand: t`On hand`,
      stockValue: t`Stock value`,
      nextDelivery: t`Next delivery`,
      replenishment: t`Replenishment`,
    },
    bulk: {
      order: t`Add to order`,
      hold: t`Put on hold`,
    },
    summary: {
      inventory: t`Inventory`,
      stockValue: t`Stock value`,
      atUnitCost: t`At unit cost`,
      vs30Days: t`vs 30 days ago`,
      belowReorder: t`Below reorder point`,
      belowSentence: (below, all) =>
        t`${below} of ${plural(all, { one: '# part', other: '# parts' })} below their reorder point`,
      ofParts: (all) => t`of ${plural(all, { one: '# part', other: '# parts' })}`,
      lowAndOut: (low, out) => t`${low} low, ${out} out`,
      outOfStock: t`Out of stock`,
      critical: (count) => t`${count} critical`,
      noneCritical: t`None critical`,
      alreadyOnOrder: (count) => t`${count} already on order`,
      deliveries: t`Deliveries in 7 days`,
      vsSevenDaysBefore: t`vs the 7 days before`,
      partsOnOrder: (count) =>
        t`${plural(count, { one: '# part on order', other: '# parts on order' })}`,
    },
    actions: {
      import: t`Import`,
      newPart: t`New part`,
    },
  }
}

/** The supplier record page's words, in the active language. */
export function useRecordWords(): RecordPageWords {
  const { t } = useLingui()
  return {
    tabs: {
      overview: t`Overview`,
      activity: t`Activity`,
      orders: t`Orders`,
      parts: t`Parts`,
      notes: t`Notes`,
    },
    tabsLabel: t`Supplier`,
    partsParent: t`Parts`,
    fallbackTitle: t`Supplier`,
    noSupplier: (id) => t`No supplier has the id ${id}.`,
    actions: {
      emailContact: t`Email contact`,
      edit: t`Edit`,
      newOrder: t`New order`,
    },
    rating: {
      preferred: t`Preferred`,
      approved: t`Approved`,
      probation: t`On probation`,
    },
    terms: {
      'Net 30': t`Net 30`,
      'Net 45': t`Net 45`,
      'Net 60': t`Net 60`,
      'Letter of credit': t`Letter of credit`,
    },
    properties: {
      contact: t`Contact`,
      role: t`Role`,
      website: t`Website`,
      email: t`Email`,
      emailError: t`Error: an email has an @.`,
      phone: t`Phone`,
      quotedLeadTime: t`Quoted lead time`,
      daysUnit: t`days`,
      onTime: t`On time, 12 months`,
      paymentTerms: t`Payment terms`,
      rating: t`Rating`,
      supplierSince: t`Supplier since`,
      quotedCurrency: t`Quoted currency`,
    },
    openOrders: {
      title: t`Open orders`,
      summary: t`Placed and not yet received in full`,
    },
    partsSupplied: t`Parts supplied`,
    partsSummary: (shown, total) => t`${shown} of ${total} by stock value`,
    noParts: t`No parts yet.`,
    relationFacts: {
      onHand: t`On hand`,
      stockValue: t`Stock value`,
      delivery: t`Delivery`,
    },
    ordersTable: {
      label: t`Purchase orders`,
      empty: t`No open orders with this supplier. New order starts one.`,
      columns: {
        order: t`Order`,
        state: t`State`,
        due: t`Due`,
        buyer: t`Buyer`,
        ordered: t`Ordered`,
        lines: t`Lines`,
        total: t`Total`,
      },
    },
    partsTable: {
      label: t`Parts supplied`,
      columns: {
        part: t`Part`,
        stock: t`Stock`,
        onHand: t`On hand`,
        nextDelivery: t`Next delivery`,
        stockValue: t`Stock value`,
      },
    },
    notesTable: {
      label: t`Notes`,
      columns: {
        note: t`Note`,
        preview: t`Preview`,
        author: t`Author`,
        updated: t`Updated`,
      },
    },
    activity: {
      placed: (number) => t`placed ${number}`,
      linesDue: (lines, due) =>
        t`${plural(lines, { one: '# line', other: '# lines' })}, due ${due}`,
      goodsIn: t`Goods in`,
      received: (number) => t`received ${number}`,
    },
    orderState: {
      draft: t`Draft`,
      sent: t`Sent`,
      confirmed: t`Confirmed`,
      partial: t`Part received`,
      received: t`Received`,
    },
    stock: {
      'in-stock': t`In stock`,
      low: t`Low`,
      out: t`Out`,
    },
    category: {
      fasteners: t`Fasteners`,
      bearings: t`Bearings`,
      seals: t`Seals`,
      hydraulics: t`Hydraulics`,
      electrical: t`Electrical`,
    },
    noteType: {
      call: t`Call`,
      meeting: t`Meeting`,
      quality: t`Quality issue`,
      email: t`Email`,
      memo: t`Memo`,
    },
  }
}

/** The new purchase order dialog's words, in the active language. */
export function useNewOrderWords(): NewOrderWords {
  const { t } = useLingui()
  return {
    title: t`New purchase order`,
    description: t`Three steps: supplier, line and delivery, then a review.`,
    submit: t`Place order`,
    steps: {
      supplier: {
        label: t`Supplier`,
        title: t`Who is the order for?`,
        help: t`The supplier and a reference their confirmation will quote.`,
      },
      line: {
        label: t`Line`,
        title: t`What is ordered?`,
        help: t`One part per order line; add more lines on the order page.`,
      },
      delivery: {
        label: t`Delivery`,
        title: t`Where and when does it arrive?`,
        help: t`The due day starts at the quoted lead time.`,
      },
    },
    fields: {
      supplier: t`Supplier`,
      reference: t`Reference`,
      referenceHelp: t`Optional, up to 40 characters.`,
      part: t`Part`,
      partHelp: t`Parts this supplier delivers.`,
      quantity: t`Quantity`,
      quantityHelp: t`In pieces.`,
      deliverTo: t`Deliver to`,
      due: t`Due`,
    },
    summary: {
      supplier: t`Supplier`,
      reference: t`Reference`,
      noReference: t`No reference`,
      part: t`Part`,
      quantity: t`Quantity`,
      deliverTo: t`Deliver to`,
      due: t`Due`,
      none: t`None`,
    },
    preview: {
      noSupplier: t`No supplier yet`,
      draft: t`Purchase order, draft`,
      reference: (reference) => t`Reference ${reference}`,
      part: t`Part`,
      pickPart: t`Pick a part on the next step`,
      quantity: t`Quantity`,
      setWithPart: t`Set with the part`,
      unitCost: t`Unit cost`,
      fromPart: t`From the part`,
      total: t`Total`,
      partTimesQuantity: t`Part times quantity`,
      deliverTo: t`Deliver to`,
      due: t`Due`,
      notSet: t`Not set`,
    },
    warehouse: {
      main: {
        label: t`Main warehouse`,
        description: t`Bays A to D, goods in at gate 2.`,
      },
      'line-2': {
        label: t`Line 2 store`,
        description: t`Straight to the line, no inspection.`,
      },
      quarantine: {
        label: t`Inspection hold`,
        description: t`Checked before it is put away.`,
      },
    },
    validation: {
      supplier: t`Pick a supplier.`,
      reference: t`Keep the reference under 40 characters.`,
      part: t`Pick the part to order.`,
      quantity: t`Order at least one.`,
      due: t`Pick the day it is due.`,
    },
  }
}

/** The notes list's words, in the active language. */
export function useNotesWords(): NotesListWords {
  const { t } = useLingui()
  return {
    all: t`All notes`,
    noteType: {
      call: t`Call`,
      meeting: t`Meeting`,
      quality: t`Quality issue`,
      email: t`Email`,
      memo: t`Memo`,
    },
    tabsLabel: t`Note types`,
    search: {
      label: t`Search notes`,
      placeholder: t`Title, text or supplier`,
    },
    newNote: t`New note`,
    table: {
      label: t`Notes`,
      empty: t`No note matches the search. Try a supplier or a part number.`,
      columns: {
        note: t`Note`,
        preview: t`Preview`,
        supplier: t`Supplier`,
        part: t`Part`,
        author: t`Author`,
        updated: t`Updated`,
      },
    },
    facts: {
      type: t`Type`,
      supplier: t`Supplier`,
      part: t`Part`,
      author: t`Author`,
      updated: t`Updated`,
    },
  }
}

/** The mailbox's words, in the active language. */
export function useMailboxWords(): MailboxWords {
  const { t } = useLingui()
  return {
    folders: {
      inbox: t`Inbox`,
      starred: t`Starred`,
      sent: t`Sent`,
      archive: t`Archive`,
    },
    folderTabs: t`Mail folders`,
    search: {
      label: t`Search mail`,
      placeholder: t`Sender, subject or order`,
    },
    newEmail: t`New email`,
    validation: {
      recipient: t`Name at least one recipient.`,
      subject: t`Give the mail a subject.`,
    },
    quoteLead: (name) => t`${name} wrote:`,
    compose: {
      to: t`To`,
      cc: t`Cc`,
      subject: t`Subject`,
      message: t`Message`,
      placeholder: t`Write the mail. Shift and Enter start a new line.`,
      draftRestored: t`Draft restored`,
      draftKept: t`The draft is kept on this device.`,
      discard: t`Discard`,
      incomplete: t`The mail is not complete.`,
      popOut: t`Pop out`,
      replyTo: (name) => t`Reply to ${name}`,
      reply: t`Reply`,
      forward: t`Forward`,
      replyUnderThread: t`Reply under the thread`,
      wroteOn: (name, date) => t`${name} wrote on ${date}`,
      supplierContacts: t`Supplier contacts`,
    },
    reader: {
      archive: t`Archive`,
      markUnread: t`Mark as unread`,
      star: t`Star`,
      removeStar: t`Remove star`,
      delete: t`Delete`,
      subtitle: (people, count) =>
        t`${people} · ${plural(count, { one: '# message', other: '# messages' })}`,
    },
    list: {
      nothingIn: (folder) =>
        t`Nothing in ${folder}. Mail from suppliers about their orders lands here.`,
      noMatch: (search) =>
        t`No mail matches "${search}". Try a supplier, a contact or an order number.`,
    },
    inboxDidNotLoad: t`The inbox did not load, so there is no conversation to read.`,
    nothingToRead: t`Nothing to read.`,
    unreadInInbox: (unread) =>
      t`${unread} unread in the inbox. Pick a conversation to read it here.`,
    toast: {
      archived: (count) =>
        plural(count, { one: 'Conversation archived.', other: '# conversations archived.' }),
      deleted: (count) =>
        plural(count, { one: 'Conversation deleted.', other: '# conversations deleted.' }),
      undoKey: t`Press Z to undo.`,
      undo: t`Undo`,
    },
    bulk: {
      archive: t`Archive`,
      markRead: t`Mark read`,
      delete: t`Delete`,
      markUnread: t`Mark as unread`,
    },
  }
}

/** The settings page's words, in the active language. */
export function useSettingsWords(): SettingsPageWords {
  const { t } = useLingui()
  return {
    title: t`Inventory settings`,
    groups: {
      inventory: t`Inventory`,
      account: t`Account`,
    },
    panes: {
      reordering: {
        title: t`Reordering`,
        body: t`When a part is reordered and where it is received.`,
      },
      notifications: {
        title: t`Notifications`,
        body: t`Which stock and order events reach whom, and how.`,
      },
      appearance: {
        title: t`Appearance`,
        body: t`How the app looks on this device. Changes apply at once.`,
      },
      workspace: {
        title: t`Workspace`,
        body: t`Exports and removal of the inventory.`,
      },
    },
    reordering: {
      policy: {
        title: t`Policy`,
        description: t`Applies to every part without a policy of its own.`,
        label: t`Reorder policy`,
      },
      policies: {
        point: {
          label: t`Reorder point`,
          description: t`Order the reorder quantity when stock falls below the part's reorder point.`,
        },
        minmax: {
          label: t`Minimum and maximum`,
          description: t`Top up to the maximum whenever stock falls below the minimum.`,
        },
        manual: {
          label: t`Manual`,
          description: t`Buyers place every order by hand; nothing is suggested.`,
        },
      },
      safetyStock: {
        label: t`Safety stock`,
        description: t`Usage kept on top of the lead time.`,
        min: t`Zero or more days.`,
        max: t`At most 60 days.`,
        required: t`Enter the days of safety stock.`,
      },
      packRound: {
        label: t`Round to pack size`,
        description: t`A suggested quantity becomes whole packs.`,
      },
      receiving: {
        title: t`Receiving`,
        description: t`Where deliveries go and which confirmations match.`,
      },
      warehouse: {
        label: t`Default warehouse`,
        description: t`A new order delivers here unless it says otherwise.`,
      },
      warehouses: {
        main: t`Main warehouse`,
        'line-2': t`Line 2 store`,
        quarantine: t`Inspection hold`,
      },
      domains: {
        label: t`Confirmation domains`,
        description: t`Order confirmations from these domains match their order on their own.`,
        placeholder: t`supplier.example`,
        invalid: t`Enter a domain, like supplier.example.`,
      },
    },
    notifications: {
      matrix: {
        label: t`Events and channels`,
        description: t`Per event, the channels that reach the buyer who owns the part.`,
        rowsLabel: t`Event`,
      },
      events: {
        low: {
          label: t`Stock below reorder point`,
          description: t`Once per part, when it crosses.`,
        },
        out: { label: t`Out of stock` },
        late: {
          label: t`Delivery late`,
          description: t`The morning after the due day.`,
        },
        confirmed: { label: t`Order confirmed` },
        quality: { label: t`Quality issue logged` },
      },
      channels: {
        email: t`Email`,
        app: t`In app`,
        digest: t`Daily digest`,
      },
    },
    appearance: {
      display: t`Display`,
      description: t`Kept in this browser, separate from the account.`,
      customized: t`Customized`,
    },
    workspace: {
      exports: {
        title: t`Exports`,
        description: t`What leaves the inventory.`,
      },
      exportStock: {
        label: t`Export stock list`,
        description: t`Every part with its stock, value and supplier, as a CSV.`,
        action: t`Export`,
      },
      danger: {
        title: t`Danger zone`,
        description: t`None of this can be undone.`,
      },
      deleteInventory: {
        label: t`Delete inventory`,
        description: t`Removes every part, supplier, order and note.`,
        action: t`Delete inventory`,
      },
    },
    save: t`Save changes`,
    discard: t`Discard`,
  }
}

/** The assistant's words, in the active language. */
export function useAssistantWords(): AssistantWords {
  const { t } = useLingui()
  return {
    conversation: t`Conversation`,
    newChat: t`New chat`,
    composer: {
      label: t`Message`,
      placeholder: t`Ask about stock, suppliers or orders. Type @ to mention one.`,
      models: t`Models`,
      add: {
        report: t`Stock report`,
        order: t`Purchase order`,
      },
    },
  }
}
