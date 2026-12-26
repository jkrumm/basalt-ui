/**
 * The words the mailbox writes: folders, search, the reader, the composer, the list's empty states
 * and the bulk actions. The English here is the default; a consumer passes `words` to translate them.
 */
export const MAILBOX_WORDS = {
  folders: { inbox: 'Inbox', starred: 'Starred', sent: 'Sent', archive: 'Archive' },
  folderTabs: 'Mail folders',
  search: { label: 'Search mail', placeholder: 'Sender, subject or order' },
  newEmail: 'New email',
  validation: {
    recipient: 'Name at least one recipient.',
    subject: 'Give the mail a subject.',
  },
  quoteLead: (name: string) => `${name} wrote:`,
  compose: {
    to: 'To',
    cc: 'Cc',
    subject: 'Subject',
    message: 'Message',
    placeholder: 'Write the mail. Shift and Enter start a new line.',
    draftRestored: 'Draft restored',
    draftKept: 'The draft is kept on this device.',
    discard: 'Discard',
    incomplete: 'The mail is not complete.',
    popOut: 'Pop out',
    replyTo: (name: string) => `Reply to ${name}`,
    reply: 'Reply',
    forward: 'Forward',
    replyUnderThread: 'Reply under the thread',
    wroteOn: (name: string, date: string) => `${name} wrote on ${date}`,
    supplierContacts: 'Supplier contacts',
  },
  reader: {
    archive: 'Archive',
    markUnread: 'Mark as unread',
    star: 'Star',
    removeStar: 'Remove star',
    delete: 'Delete',
    subtitle: (people: string, count: number) =>
      `${people} · ${count} ${count === 1 ? 'message' : 'messages'}`,
  },
  list: {
    nothingIn: (folder: string) =>
      `Nothing in ${folder}. Mail from suppliers about their orders lands here.`,
    noMatch: (search: string) =>
      `No mail matches "${search}". Try a supplier, a contact or an order number.`,
  },
  inboxDidNotLoad: 'The inbox did not load, so there is no conversation to read.',
  nothingToRead: 'Nothing to read.',
  unreadInInbox: (unread: string) =>
    `${unread} unread in the inbox. Pick a conversation to read it here.`,
  toast: {
    archived: (count: number) =>
      count === 1 ? 'Conversation archived.' : `${count} conversations archived.`,
    deleted: (count: number) =>
      count === 1 ? 'Conversation deleted.' : `${count} conversations deleted.`,
    undoKey: 'Press Z to undo.',
    undo: 'Undo',
  },
  bulk: {
    archive: 'Archive',
    markRead: 'Mark read',
    delete: 'Delete',
    markUnread: 'Mark as unread',
  },
}

export type MailboxWords = typeof MAILBOX_WORDS
