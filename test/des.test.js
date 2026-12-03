import assert from 'node:assert/strict'
import { test } from 'node:test'
import { _rawEncrypt, decryptDes, encryptDes } from '../src/des.js'

test('DES matches the official test vector', () => {
  const key = String.fromCharCode(0x13, 0x34, 0x57, 0x79, 0x9b, 0xbc, 0xdf, 0xf1)
  const out = _rawEncrypt([0x01, 0x23, 0x45, 0x67, 0x89, 0xab, 0xcd, 0xef], key)
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
  assert.equal(out, '85e813540f0ab405')
})

test('DES matches OpenSSL output and round-trips', () => {
  const text = 'https://aac.saavncdn.com/123/abc_96.mp4'
  const fromOpenSsl = 'ID2ieOjCrwfgWvL5sXl4B1ImC5QfbsDyQd+aqn5Yzr2U+KewMUhPxQ=='
  assert.equal(encryptDes(text, '38346591'), fromOpenSsl)
  assert.equal(decryptDes(fromOpenSsl, '38346591'), text)
})
