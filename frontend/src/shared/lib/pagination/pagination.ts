export interface Pagination {
  page: number
  pages: number
  hasPrevious: boolean
  hasNext: boolean
}

export function pagination(page: number, total: number, pageSize: number): Pagination {
  const pages = Math.max(1, Math.ceil(total / pageSize))
  return { page, pages, hasPrevious: page > 1, hasNext: page < pages }
}
