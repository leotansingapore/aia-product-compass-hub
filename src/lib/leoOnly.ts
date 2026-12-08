// Leo's two academy sign-ins (tanjunsing, leotanjs95). Ids, not emails: this
// ships in the public bundle. Pages behind it show everyone else the not-found page.
export const LEO_USER_IDS = [
  '40f07a18-b087-4c95-ba1f-d5444222968a',
  '13b28b1d-2ecb-40be-b3a9-aefc90366f9b',
]

export const isLeo = (userId: string | null | undefined): boolean =>
  !!userId && LEO_USER_IDS.includes(userId)
