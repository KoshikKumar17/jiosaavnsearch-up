// DES decryption, written by hand so the project needs no packages.
//
// Why does this exist? JioSaavn sends every song's audio link encrypted with
// DES (ECB mode, fixed key). We have to decrypt it to give you a usable link.
// Normally you would use a library (node-forge) for this, but that library is
// big and this is all we need from it.
//
// You never need to touch this file. Just use:  decryptDes(base64Text, key)

// ---- the standard DES lookup tables (from the DES specification) ----
const IP = [
  58, 50, 42, 34, 26, 18, 10, 2, 60, 52, 44, 36, 28, 20, 12, 4, 62, 54, 46, 38, 30, 22, 14, 6, 64, 56, 48, 40, 32, 24,
  16, 8, 57, 49, 41, 33, 25, 17, 9, 1, 59, 51, 43, 35, 27, 19, 11, 3, 61, 53, 45, 37, 29, 21, 13, 5, 63, 55, 47, 39,
  31, 23, 15, 7
]
const FP = [
  40, 8, 48, 16, 56, 24, 64, 32, 39, 7, 47, 15, 55, 23, 63, 31, 38, 6, 46, 14, 54, 22, 62, 30, 37, 5, 45, 13, 53, 21,
  61, 29, 36, 4, 44, 12, 52, 20, 60, 28, 35, 3, 43, 11, 51, 19, 59, 27, 34, 2, 42, 10, 50, 18, 58, 26, 33, 1, 41, 9,
  49, 17, 57, 25
]
const E = [
  32, 1, 2, 3, 4, 5, 4, 5, 6, 7, 8, 9, 8, 9, 10, 11, 12, 13, 12, 13, 14, 15, 16, 17, 16, 17, 18, 19, 20, 21, 20, 21,
  22, 23, 24, 25, 24, 25, 26, 27, 28, 29, 28, 29, 30, 31, 32, 1
]
const P = [16, 7, 20, 21, 29, 12, 28, 17, 1, 15, 23, 26, 5, 18, 31, 10, 2, 8, 24, 14, 32, 27, 3, 9, 19, 13, 30, 6, 22, 11, 4, 25]
const PC1 = [
  57, 49, 41, 33, 25, 17, 9, 1, 58, 50, 42, 34, 26, 18, 10, 2, 59, 51, 43, 35, 27, 19, 11, 3, 60, 52, 44, 36, 63, 55,
  47, 39, 31, 23, 15, 7, 62, 54, 46, 38, 30, 22, 14, 6, 61, 53, 45, 37, 29, 21, 13, 5, 28, 20, 12, 4
]
const PC2 = [
  14, 17, 11, 24, 1, 5, 3, 28, 15, 6, 21, 10, 23, 19, 12, 4, 26, 8, 16, 7, 27, 20, 13, 2, 41, 52, 31, 37, 47, 55, 30,
  40, 51, 45, 33, 48, 44, 49, 39, 56, 34, 53, 46, 42, 50, 36, 29, 32
]
const SHIFTS = [1, 1, 2, 2, 2, 2, 2, 2, 1, 2, 2, 2, 2, 2, 2, 1]
const SBOX = [
  [14, 4, 13, 1, 2, 15, 11, 8, 3, 10, 6, 12, 5, 9, 0, 7, 0, 15, 7, 4, 14, 2, 13, 1, 10, 6, 12, 11, 9, 5, 3, 8, 4, 1, 14, 8, 13, 6, 2, 11, 15, 12, 9, 7, 3, 10, 5, 0, 15, 12, 8, 2, 4, 9, 1, 7, 5, 11, 3, 14, 10, 0, 6, 13],
  [15, 1, 8, 14, 6, 11, 3, 4, 9, 7, 2, 13, 12, 0, 5, 10, 3, 13, 4, 7, 15, 2, 8, 14, 12, 0, 1, 10, 6, 9, 11, 5, 0, 14, 7, 11, 10, 4, 13, 1, 5, 8, 12, 6, 9, 3, 2, 15, 13, 8, 10, 1, 3, 15, 4, 2, 11, 6, 7, 12, 0, 5, 14, 9],
  [10, 0, 9, 14, 6, 3, 15, 5, 1, 13, 12, 7, 11, 4, 2, 8, 13, 7, 0, 9, 3, 4, 6, 10, 2, 8, 5, 14, 12, 11, 15, 1, 13, 6, 4, 9, 8, 15, 3, 0, 11, 1, 2, 12, 5, 10, 14, 7, 1, 10, 13, 0, 6, 9, 8, 7, 4, 15, 14, 3, 11, 5, 2, 12],
  [7, 13, 14, 3, 0, 6, 9, 10, 1, 2, 8, 5, 11, 12, 4, 15, 13, 8, 11, 5, 6, 15, 0, 3, 4, 7, 2, 12, 1, 10, 14, 9, 10, 6, 9, 0, 12, 11, 7, 13, 15, 1, 3, 14, 5, 2, 8, 4, 3, 15, 0, 6, 10, 1, 13, 8, 9, 4, 5, 11, 12, 7, 2, 14],
  [2, 12, 4, 1, 7, 10, 11, 6, 8, 5, 3, 15, 13, 0, 14, 9, 14, 11, 2, 12, 4, 7, 13, 1, 5, 0, 15, 10, 3, 9, 8, 6, 4, 2, 1, 11, 10, 13, 7, 8, 15, 9, 12, 5, 6, 3, 0, 14, 11, 8, 12, 7, 1, 14, 2, 13, 6, 15, 0, 9, 10, 4, 5, 3],
  [12, 1, 10, 15, 9, 2, 6, 8, 0, 13, 3, 4, 14, 7, 5, 11, 10, 15, 4, 2, 7, 12, 9, 5, 6, 1, 13, 14, 0, 11, 3, 8, 9, 14, 15, 5, 2, 8, 12, 3, 7, 0, 4, 10, 1, 13, 11, 6, 4, 3, 2, 12, 9, 5, 15, 10, 11, 14, 1, 7, 6, 0, 8, 13],
  [4, 11, 2, 14, 15, 0, 8, 13, 3, 12, 9, 7, 5, 10, 6, 1, 13, 0, 11, 7, 4, 9, 1, 10, 14, 3, 5, 12, 2, 15, 8, 6, 1, 4, 11, 13, 12, 3, 7, 14, 10, 15, 6, 8, 0, 5, 9, 2, 6, 11, 13, 8, 1, 4, 10, 7, 9, 5, 0, 15, 14, 2, 3, 12],
  [13, 2, 8, 4, 6, 15, 11, 1, 10, 9, 3, 14, 5, 0, 12, 7, 1, 15, 13, 8, 10, 3, 7, 4, 12, 5, 6, 11, 0, 14, 9, 2, 7, 11, 4, 1, 9, 12, 14, 2, 0, 6, 10, 13, 15, 3, 5, 8, 2, 1, 14, 7, 4, 10, 8, 13, 15, 12, 9, 0, 3, 5, 6, 11]
]

// ---- small helpers: we work with arrays of bits (0 or 1) to keep it simple ----
const permute = (bits, table) => table.map((position) => bits[position - 1])

function bytesToBits(bytes) {
  const bits = []
  for (const byte of bytes) for (let i = 7; i >= 0; i--) bits.push((byte >> i) & 1)
  return bits
}

function bitsToBytes(bits) {
  const bytes = []
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0
    for (let j = 0; j < 8; j++) byte = (byte << 1) | bits[i + j]
    bytes.push(byte)
  }
  return bytes
}

// Make the 16 round keys from the 8-byte key.
function makeRoundKeys(keyBytes) {
  const permuted = permute(bytesToBits(keyBytes), PC1)
  let left = permuted.slice(0, 28)
  let right = permuted.slice(28)
  const roundKeys = []
  for (const shift of SHIFTS) {
    left = [...left.slice(shift), ...left.slice(0, shift)]
    right = [...right.slice(shift), ...right.slice(0, shift)]
    roundKeys.push(permute([...left, ...right], PC2))
  }
  return roundKeys
}

// The DES "round function": mix half of the block with one round key.
function feistel(right, roundKey) {
  const expanded = permute(right, E).map((bit, i) => bit ^ roundKey[i])
  const out = []
  for (let box = 0; box < 8; box++) {
    const chunk = expanded.slice(box * 6, box * 6 + 6)
    const row = (chunk[0] << 1) | chunk[5]
    const col = (chunk[1] << 3) | (chunk[2] << 2) | (chunk[3] << 1) | chunk[4]
    const value = SBOX[box][row * 16 + col]
    out.push((value >> 3) & 1, (value >> 2) & 1, (value >> 1) & 1, value & 1)
  }
  return permute(out, P)
}

// Process one 8-byte block. Decrypting is the same as encrypting with the keys reversed.
function processBlock(blockBytes, roundKeys) {
  const bits = permute(bytesToBits(blockBytes), IP)
  let left = bits.slice(0, 32)
  let right = bits.slice(32)
  for (const roundKey of roundKeys) {
    const next = feistel(right, roundKey).map((bit, i) => bit ^ left[i])
    left = right
    right = next
  }
  return bitsToBytes(permute([...right, ...left], FP))
}

function run(bytes, key, decrypt) {
  const keyBytes = [...key].map((char) => char.charCodeAt(0))
  const roundKeys = makeRoundKeys(keyBytes)
  if (decrypt) roundKeys.reverse()
  const out = []
  for (let i = 0; i < bytes.length; i += 8) out.push(...processBlock(bytes.slice(i, i + 8), roundKeys))
  return out
}

// Base64 helpers that work in Node, Cloudflare, Deno and browsers.
const fromBase64 = (text) => [...atob(text)].map((char) => char.charCodeAt(0))
const toBase64 = (bytes) => btoa(String.fromCharCode(...bytes))

/** Decrypt a base64 DES-ECB string (PKCS#7 padded) and return the plain text. */
export function decryptDes(base64Text, key) {
  const plain = run(fromBase64(base64Text), key, true)
  const padding = plain[plain.length - 1]
  const unpadded = padding >= 1 && padding <= 8 ? plain.slice(0, plain.length - padding) : plain
  return String.fromCharCode(...unpadded)
}

/** Encrypt text to base64 DES-ECB. Only used by the tests. */
export function encryptDes(text, key) {
  const bytes = [...text].map((char) => char.charCodeAt(0))
  const padding = 8 - (bytes.length % 8)
  for (let i = 0; i < padding; i++) bytes.push(padding)
  return toBase64(run(bytes, key, false))
}

// Raw block helper, exported only so the tests can check the official DES test vector.
export const _rawEncrypt = (bytes, key) => run(bytes, key, false)
