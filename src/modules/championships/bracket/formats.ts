export type Pair<T> = [T, T]
export type Slot = 'a' | 'b'

export interface EliminationMatch<T> {
  key: string
  round: number
  position: number
  slotA: T | null
  slotB: T | null
  winnerNextKey: string | null
  winnerNextSlot: Slot | null
}

export function roundRobinRounds<T>(participants: T[]): Pair<T>[][] {
  const slots: (T | null)[] = [...participants]
  if (slots.length < 2) return []
  if (slots.length % 2) slots.push(null)
  const size = slots.length
  const rounds: Pair<T>[][] = []
  for (let round = 0; round < size - 1; round++) {
    const pairs: Pair<T>[] = []
    for (let index = 0; index < size / 2; index++) {
      const first = slots[index]
      const second = slots[size - 1 - index]
      if (first !== null && second !== null) pairs.push([first, second])
    }
    rounds.push(pairs)
    slots.splice(1, 0, slots.pop() as T | null)
  }
  return rounds
}

export function bracketSize(count: number): number {
  return Math.pow(2, Math.ceil(Math.log2(Math.max(2, count))))
}

export function seedOrder(size: number): number[] {
  let order = [1]
  while (order.length < size) {
    const next = order.length * 2 + 1
    order = order.flatMap(seed => [seed, next - seed])
  }
  return order
}

export function eliminationKey(round: number, position: number): string {
  return `k${round}-${position}`
}

export function singleElimination<T>(seeded: T[]): EliminationMatch<T>[] {
  const size = bracketSize(seeded.length)
  const order = seedOrder(size)
  const rounds = Math.log2(size)
  const matches: EliminationMatch<T>[] = []
  for (let round = 1; round <= rounds; round++) {
    const count = size / Math.pow(2, round)
    for (let index = 0; index < count; index++) {
      const last = round === rounds
      matches.push({
        key: eliminationKey(round, index + 1),
        round,
        position: index + 1,
        slotA: round === 1 ? seeded[order[index * 2] - 1] ?? null : null,
        slotB: round === 1 ? seeded[order[index * 2 + 1] - 1] ?? null : null,
        winnerNextKey: last ? null : eliminationKey(round + 1, Math.floor(index / 2) + 1),
        winnerNextSlot: last ? null : index % 2 === 0 ? 'a' : 'b',
      })
    }
  }
  return matches
}
