import { describe, expect, it } from "vitest"

import {
  DEFAULT_LOOK,
  LOOK_STORAGE_KEY,
  PRIMARY_COLOR_STORAGE_KEY,
  readStoredLook,
} from "@/lib/appearance"

describe("appearance defaults", () => {
  it("garde la palette Bureau comme look unique", () => {
    expect(DEFAULT_LOOK).toBe("bureau")
    expect(readStoredLook()).toBe("bureau")
    expect(LOOK_STORAGE_KEY).toBe("coopstream-look")
    expect(PRIMARY_COLOR_STORAGE_KEY).toBe("coopstream-primary-color")
  })
})
