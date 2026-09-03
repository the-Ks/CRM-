import { describe, expect, it } from 'vitest'
import { crmPageTitle } from './pageCopy'

describe('CRM page copy', () => {
  it('uses the requested page title', () => {
    expect(crmPageTitle).toBe('CRM客户管理')
  })
})
