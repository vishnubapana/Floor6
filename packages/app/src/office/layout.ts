export type FloorSlot = {
  x: number
  y: number
}

/** Deterministic scatter positions for office desks (percent of floor). */
export function floorSlot(id: string, index: number, total: number): FloorSlot {
  if (total <= 0) return { x: 50, y: 50 }
  if (total === 1) return { x: 50, y: 48 }

  const seed = hash(id) + index * 17
  const columns = Math.min(4, Math.max(2, Math.ceil(Math.sqrt(total))))
  const row = Math.floor(index / columns)
  const col = index % columns
  const rows = Math.ceil(total / columns)

  const cellX = (col + 0.5) / columns
  const cellY = (row + 0.5) / rows
  const jitterX = ((seed % 21) - 10) / 100
  const jitterY = (((seed >> 5) % 17) - 8) / 100

  return {
    x: clamp(12 + (cellX + jitterX) * 76, 8, 88),
    y: clamp(18 + (cellY + jitterY) * 62, 14, 82),
  }
}

function hash(value: string) {
  return Array.from(value).reduce((sum, char) => (sum * 33 + char.charCodeAt(0)) >>> 0, 5381)
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}
