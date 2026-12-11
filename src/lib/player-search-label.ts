/** Fields of a `/players/search` result that decide the category label. */
export type PlayerSearchCategorySource = {
  gender?: 'MALE' | 'FEMALE' | 'OTHER' | string | null
  baseCategoryName?: string | null
}

/**
 * Category shown next to a player found in a search, e.g. «Cab 6ta» or «Dam 6ta».
 * MALE → «Cab», FEMALE → «Dam»; without sexo (null, OTHER or unknown) it is just the category.
 * Without category it is an empty string, so callers never render a dangling « - ».
 */
export function formatPlayerSearchCategory(player: PlayerSearchCategorySource) {
  const category = player.baseCategoryName?.trim()
  if (!category) return ''
  const branch = player.gender === 'MALE' ? 'Cab' : player.gender === 'FEMALE' ? 'Dam' : ''
  return branch ? branch + ' ' + category : category
}

/** «Nombre - Cab 6ta»; just «Nombre» when there is no category. */
export function withPlayerSearchCategory(name: string, category: string) {
  return category ? name + ' - ' + category : name
}

/** Full label of a search result, e.g. «Prueba 6ta Cab 06 - Cab 6ta». */
export function formatPlayerSearchLabel(player: PlayerSearchCategorySource & { firstName?: string | null; lastName?: string | null }) {
  const name = [player.firstName, player.lastName].map(part => part?.trim()).filter(Boolean).join(' ')
  return withPlayerSearchCategory(name, formatPlayerSearchCategory(player))
}
