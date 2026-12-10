export type FloorSlot = {
  x: number
  y: number
}

const PRESETS: ReadonlyArray<ReadonlyArray<FloorSlot>> = [
  [{ x: 50, y: 48 }],
  [
    { x: 32, y: 44 },
    { x: 68, y: 52 },
  ],
  [
    { x: 24, y: 36 },
    { x: 72, y: 34 },
    { x: 48, y: 68 },
  ],
  [
    { x: 24, y: 32 },
    { x: 72, y: 30 },
    { x: 28, y: 68 },
    { x: 70, y: 66 },
  ],
]

/** Deterministic scatter positions for office desks (percent of floor). */
export function floorSlot(id: string, index: number, total: number): FloorSlot {
  if (total <= 0) return { x: 50, y: 50 }

  const preset = PRESETS[total - 1]
  if (preset?.[index]) {
    const seed = hash(id) + index * 17
    return {
      x: clamp(preset[index].x + ((seed % 7) - 3), 10, 86),
      y: clamp(preset[index].y + (((seed >> 4) % 7) - 3), 16, 80),
    }
  }

  const seed = hash(id) + index * 17
  const columns = Math.min(4, Math.max(2, Math.ceil(Math.sqrt(total))))
  const row = Math.floor(index / columns)
  const col = index % columns
  const rows = Math.ceil(total / columns)
  const cellX = (col + 0.5) / columns
  const cellY = (row + 0.5) / rows
  const jitterX = ((seed % 11) - 5) / 100
  const jitterY = (((seed >> 5) % 9) - 4) / 100

  return {
    x: clamp(14 + (cellX + jitterX) * 72, 10, 86),
    y: clamp(20 + (cellY + jitterY) * 58, 16, 80),
  }
}

function hash(value: string) {
  return Array.from(value).reduce((sum, char) => (sum * 33 + char.charCodeAt(0)) >>> 0, 5381)
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}
