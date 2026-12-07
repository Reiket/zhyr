import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { buildResultsText } from './results.js'

describe('buildResultsText', () => {
  it('lists winners with medals and links to their profiles', () => {
    const text = buildResultsText('Слот <3>', [
      { place: 1, name: 'Ann & Co', telegramId: 11 },
      { place: 4, name: 'Ben', telegramId: 12 },
    ])
    assert.ok(text.includes('Результати розіграшу «Слот &lt;3&gt;»'))
    assert.ok(text.includes('🥇 1 місце — <a href="tg://user?id=11">Ann &amp; Co</a>'))
    assert.ok(text.includes('4 місце — <a href="tg://user?id=12">Ben</a>'))
  })

  it('says there are no winners when nobody qualified', () => {
    assert.ok(buildResultsText('Розіграш', []).includes('переможців немає'))
  })
})
