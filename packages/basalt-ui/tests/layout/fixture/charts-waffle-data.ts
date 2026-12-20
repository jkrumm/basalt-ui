export type Source = { id: string; name: string; visits: number }

export const THREE: readonly Source[] = [
  { id: 'direct', name: 'Direct', visits: 404 },
  { id: 'search', name: 'Search', visits: 303 },
  { id: 'referral', name: 'Referral', visits: 293 },
]

/** The accent, three series colors and four neutral steps. */
export const EIGHT: readonly Source[] = [
  { id: 'direct', name: 'Direct', visits: 26 },
  { id: 'search', name: 'Search', visits: 18 },
  { id: 'referral', name: 'Referral', visits: 14 },
  { id: 'social', name: 'Social', visits: 11 },
  { id: 'mail', name: 'Mail', visits: 10 },
  { id: 'ads', name: 'Ads', visits: 8 },
  { id: 'feeds', name: 'Feeds', visits: 7 },
  { id: 'other', name: 'Other', visits: 6 },
]
