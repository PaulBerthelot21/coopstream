import { createHmac, timingSafeEqual } from "node:crypto"

const MAX_SKEW_MS = 10 * 60_000

export function verifyEventSubSignature(input: {
  secret: string
  messageId: string
  timestamp: string
  body: string
  signature: string
}): boolean {
  const expected =
    "sha256=" +
    createHmac("sha256", input.secret)
      .update(input.messageId + input.timestamp + input.body)
      .digest("hex")
  const a = Buffer.from(expected)
  const b = Buffer.from(input.signature)
  if (a.length !== b.length) return false
  return timingSafeEqual(a, b)
}

export function isFreshEventSubTimestamp(timestamp: string, now = Date.now()) {
  const ms = Date.parse(timestamp)
  if (!Number.isFinite(ms)) return false
  return Math.abs(now - ms) <= MAX_SKEW_MS
}
