import { describe, expect, test } from "bun:test"
import { floorSlot } from "./layout"

describe("floorSlot", () => {
  test("places a single desk near the center", () => {
    const slot = floorSlot("ofa_a", 0, 1)
    expect(slot.x).toBeGreaterThanOrEqual(47)
    expect(slot.x).toBeLessThanOrEqual(53)
    expect(slot.y).toBeGreaterThanOrEqual(45)
    expect(slot.y).toBeLessThanOrEqual(51)
  })

  test("stays deterministic for the same id and index", () => {
    expect(floorSlot("ofa_b", 2, 5)).toEqual(floorSlot("ofa_b", 2, 5))
  })

  test("keeps desks inside the usable floor bounds", () => {
    const slots = Array.from({ length: 8 }, (_, index) => floorSlot(`ofa_${index}`, index, 8))
    for (const slot of slots) {
      expect(slot.x).toBeGreaterThanOrEqual(8)
      expect(slot.x).toBeLessThanOrEqual(88)
      expect(slot.y).toBeGreaterThanOrEqual(14)
      expect(slot.y).toBeLessThanOrEqual(82)
    }
  })
})
