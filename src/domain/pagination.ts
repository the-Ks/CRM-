export const customerPageSize = 10

export type PaginationResult<T> = {
  items: T[]
  currentPage: number
  totalPages: number
  totalItems: number
  startItem: number
  endItem: number
}

export function paginate<T>(items: readonly T[], requestedPage: number): PaginationResult<T> {
  const totalItems = items.length
  const totalPages = Math.max(1, Math.ceil(totalItems / customerPageSize))
  const currentPage = Math.min(Math.max(Math.trunc(requestedPage) || 1, 1), totalPages)
  const startIndex = (currentPage - 1) * customerPageSize

  return {
    items: items.slice(startIndex, startIndex + customerPageSize),
    currentPage,
    totalPages,
    totalItems,
    startItem: totalItems === 0 ? 0 : startIndex + 1,
    endItem: Math.min(startIndex + customerPageSize, totalItems),
  }
}
