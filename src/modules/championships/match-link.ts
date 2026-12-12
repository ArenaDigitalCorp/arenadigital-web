const MATCH_HASH = /^#match-([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i

type SearchableCategory = { id: string; draw_status: string }

export function linkedMatchId(hash: string): string | null {
  const found = MATCH_HASH.exec(hash)
  return found ? found[1].toLowerCase() : null
}

export function categorySearchOrder(categories: readonly SearchableCategory[], selectedId: string): string[] {
  const withDraw = categories.filter(category => category.draw_status !== 'pending').map(category => category.id)
  return withDraw.includes(selectedId) ? [selectedId, ...withDraw.filter(id => id !== selectedId)] : withDraw
}

async function answerOrNo(hasMatch: (categoryId: string) => Promise<boolean>, categoryId: string): Promise<boolean> {
  try {
    return await hasMatch(categoryId)
  } catch {
    return false
  }
}

export async function findCategoryWithMatch(
  categoryIds: readonly string[],
  hasMatch: (categoryId: string) => Promise<boolean>,
  signal: AbortSignal,
): Promise<string | null> {
  for (const categoryId of categoryIds) {
    if (signal.aborted) return null
    const found = await answerOrNo(hasMatch, categoryId)
    if (signal.aborted) return null
    if (found) return categoryId
  }
  return null
}
