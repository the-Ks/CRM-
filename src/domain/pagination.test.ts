import { describe, expect, it } from 'vitest'
import { paginate } from './pagination'

describe('customer pagination', () => {
  it('shows no more than ten records per page and calculates the final page', () => {
    const records = Array.from({ length: 21 }, (_, index) => index + 1)

    expect(paginate(records, 1)).toMatchObject({
      items: records.slice(0, 10),
      currentPage: 1,
      totalPages: 3,
      totalItems: 21,
    })
    expect(paginate(records, 3)).toMatchObject({
      items: [21],
      currentPage: 3,
      totalPages: 3,
    })
  })

  it('clamps an invalid page and reports an empty range safely', () => {
    expect(paginate([1, 2], 99)).toMatchObject({
      currentPage: 1,
      totalPages: 1,
      startItem: 1,
      endItem: 2,
    })
    expect(paginate([], 3)).toMatchObject({
      items: [],
      currentPage: 1,
      totalPages: 1,
      startItem: 0,
      endItem: 0,
    })
  })
})
