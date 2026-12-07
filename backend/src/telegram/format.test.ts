import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { toTelegramHtml } from './format.js'

describe('toTelegramHtml', () => {
  it('converts bold, underline, and italic markers', () => {
    assert.equal(toTelegramHtml('**жирний** __підкр__ _курсив_'), '<b>жирний</b> <u>підкр</u> <i>курсив</i>')
  })

  it('converts links and keeps their address', () => {
    assert.equal(
      toTelegramHtml('Дивіться [канал](https://youtube.com/@slatehub)'),
      'Дивіться <a href="https://youtube.com/@slatehub">канал</a>',
    )
  })

  it('does not italicise underscores inside a word', () => {
    assert.equal(toTelegramHtml('snake_case_name'), 'snake_case_name')
  })

  it('escapes text so user input cannot inject markup', () => {
    assert.equal(toTelegramHtml('<script> & **x**'), '&lt;script&gt; &amp; <b>x</b>')
  })

  it('leaves plain text unchanged', () => {
    assert.equal(toTelegramHtml('Простий текст 🎁'), 'Простий текст 🎁')
  })
})
