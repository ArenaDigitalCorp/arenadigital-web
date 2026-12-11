const MATCH_HASH = /^#match-([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i

export function linkedMatchId(hash: string): string | null {
  const found = MATCH_HASH.exec(hash)
  return found ? found[1].toLowerCase() : null
}

export function categorySearchOrder(categoryIds: readonly string[], selectedId: string): string[] {
  return [selectedId, ...categoryIds.filter(id => id !== selectedId)]
}

export async function findCategoryWithMatch(
  categoryIds: readonly string[],
  hasMatch: (categoryId: string) => Promise<boolean>,
  signal: AbortSignal,
): Promise<string | null> {
  for (const categoryId of categoryIds) {
    if (signal.aborted) return null
    const found = await hasMatch(categoryId)
    if (signal.aborted) return null
    if (found) return categoryId
  }
  return null
}
