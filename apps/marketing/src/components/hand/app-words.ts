/** The words of the made-up app drawn live in the hero: no node import, so an island may load it. */

export const APP = {
  name: "Ledger",
  nav: ["Overview", "Revenue", "Accounts", "Usage", "Billing", "Settings"],
  active: "Revenue",
  user: "Mara Lindqvist",
  title: "Revenue",
  periods: ["30 days", "90 days", "12 months"],
} as const;
