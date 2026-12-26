import { describe, expect, it } from "vitest"

import { formatOffsetMs, parseOffsetMs } from "@/lib/regie/time"
import { regieEventId } from "@/lib/regie/ids"

describe("regie time", () => {
  it("parse 00:35:00", () => {
    expect(parseOffsetMs("00:35:00")).toBe(35 * 60 * 1000)
    expect(formatOffsetMs(35 * 60 * 1000)).toBe("00:35:00")
  })

  it("refuse un offset invalide", () => {
    expect(parseOffsetMs("35:99")).toBeNull()
    expect(parseOffsetMs("abc")).toBeNull()
  })

  it("id unique session+event", () => {
    expect(regieEventId("sess-1", "toast-a")).toBe("sess-1:toast-a")
    expect(regieEventId("sess-1", "toast-a")).not.toBe(
      regieEventId("sess-2", "toast-a"),
    )
  })
})
