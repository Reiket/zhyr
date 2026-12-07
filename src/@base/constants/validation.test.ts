// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { draftSchema } from './validation'

const complete = {
  channel: '@testzhyr',
  title: 'Розіграш',
  endsAt: '2099-12-01T20:00',
  prizes: 3,
  referral: true,
  twitchEnabled: false,
  twitchChannel: '',
  extraLinksEnabled: false,
  socials: [],
  text: 'Умови розіграшу',
  hasImage: false,
}

function issuePaths(input: unknown): string[] {
  const result = draftSchema.safeParse(input)
  return result.success ? [] : result.error.issues.map((issue) => issue.path.join('.'))
}

describe('draftSchema', () => {
  it('accepts a complete draft', () => {
    expect(draftSchema.safeParse(complete).success).toBe(true)
  })

  it('rejects an end date in the past, since the giveaway would end at once', () => {
    expect(draftSchema.safeParse({ ...complete, endsAt: '2001-01-01T20:00' }).success).toBe(false)
  })

  it('requires the channel, title, date, prizes, and post text', () => {
    expect(issuePaths({ ...complete, channel: '' })).toContain('channel')
    expect(issuePaths({ ...complete, title: '' })).toContain('title')
    expect(issuePaths({ ...complete, endsAt: '' })).toContain('endsAt')
    expect(issuePaths({ ...complete, prizes: 0 })).toContain('prizes')
    expect(issuePaths({ ...complete, text: '   ' })).toContain('text')
  })

  it('requires a Twitch channel when Twitch is on', () => {
    expect(issuePaths({ ...complete, twitchEnabled: true, twitchChannel: '' })).toContain('twitchChannel')
    expect(issuePaths({ ...complete, twitchEnabled: false, twitchChannel: '' })).toEqual([])
  })

  it('requires at least one extra link only when extra links are on', () => {
    expect(issuePaths({ ...complete, extraLinksEnabled: true, socials: [] })).toContain('socials')
    expect(issuePaths({ ...complete, extraLinksEnabled: false, socials: [] })).toEqual([])
  })
})
