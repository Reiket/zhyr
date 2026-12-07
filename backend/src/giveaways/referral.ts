// Telegram start parameter for a referral link: "ref_<giveawayId>_<referrerUserId>"
const REFERRAL_PARAM = /^ref_(\d+)_(\d+)$/

export function referralParam(giveawayId: number, userId: number): string {
  return `ref_${giveawayId}_${userId}`
}

// Returns the referrer's user id when the parameter points at this giveaway and isn't the user's own link
export function parseReferrer(startParam: string, giveawayId: number, userId: number): number | undefined {
  const match = REFERRAL_PARAM.exec(startParam)
  if (!match) return undefined

  const [, paramGiveawayId, paramReferrerId] = match
  if (Number(paramGiveawayId) !== giveawayId) return undefined

  const referrerId = Number(paramReferrerId)
  return referrerId === userId ? undefined : referrerId
}
