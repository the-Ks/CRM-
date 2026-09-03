import { describe, expect, it } from 'vitest'
import {
  calculateCustomerStats,
  getVisibleCustomers,
  transferCustomer,
  updateCustomerRecord,
  type Account,
  type CustomerRecord,
} from './customerAccess'

const admin: Account = { id: 'boss-001', name: '顾岚', role: 'admin', title: '高级管理员' }
const lin: Account = { id: 'employee-lin', name: '林栩', role: 'employee', title: '员工子账户' }
const xu: Account = { id: 'employee-xu', name: '许安', role: 'employee', title: '员工子账户' }
const accounts = [admin, lin, xu]

const records: CustomerRecord[] = [
  {
    id: 1,
    name: '客户一',
    company: '甲公司',
    initials: '客',
    avatarTone: 'blue',
    source: '网站表单',
    createdAt: '今天 09:42',
    createdOn: '2026-09-02T09:42:00+08:00',
    segment: '目标客户',
    phone: '13800138001',
    contact: 'a@example.com',
    wechat: 'customer_a',
    address: '上海市浦东新区',
    notes: '官网咨询客户',
    updatedAt: '刚刚更新',
    ownerId: lin.id,
    infoComplete: true,
  },
  {
    id: 2,
    name: '客户二',
    company: '乙公司',
    initials: '客',
    avatarTone: 'mint',
    source: 'AI 对话',
    createdAt: '昨天 15:04',
    createdOn: '2026-09-01T15:04:00+08:00',
    segment: '意向客户',
    phone: '13900139001',
    contact: 'b@example.com',
    wechat: 'customer_b',
    address: '杭州市西湖区',
    notes: '等待补充联系人信息',
    updatedAt: '昨天更新',
    ownerId: xu.id,
    infoComplete: false,
  },
]

describe('customer access rules', () => {
  it('高级管理员可以看到全部客户，员工只能看到自己的客户', () => {
    expect(getVisibleCustomers(records, admin).map((record) => record.id)).toEqual([1, 2])
    expect(getVisibleCustomers(records, lin).map((record) => record.id)).toEqual([1])
  })

  it('员工只能转接自己跟进的客户，且目标必须是其他员工', () => {
    const allowed = transferCustomer(records, 1, lin, xu.id, accounts)
    expect(allowed.ok).toBe(true)
    expect(allowed.records.find((record) => record.id === 1)?.ownerId).toBe(xu.id)

    const forbidden = transferCustomer(records, 2, lin, lin.id, accounts)
    expect(forbidden.ok).toBe(false)
    if (forbidden.ok) throw new Error('expected transfer to be rejected')
    expect(forbidden.reason).toBe('无权转接该客户')
  })

  it('高级管理员可以将任意客户转接给员工', () => {
    const result = transferCustomer(records, 2, admin, lin.id, accounts)
    expect(result.ok).toBe(true)
    expect(result.records.find((record) => record.id === 2)?.ownerId).toBe(lin.id)
  })

  it('统计数据使用当前账户可见的客户范围', () => {
    expect(calculateCustomerStats(getVisibleCustomers(records, admin), '2026-09-02', '2026-09')).toEqual({
      total: 2,
      newThisMonth: 2,
      generatedToday: 1,
      incomplete: 1,
    })
    expect(calculateCustomerStats(getVisibleCustomers(records, lin), '2026-09-02', '2026-09')).toEqual({
      total: 1,
      newThisMonth: 1,
      generatedToday: 1,
      incomplete: 0,
    })
  })

  it('更新客户资料时保留客户归属和添加时间', () => {
    const updated = updateCustomerRecord(records, {
      ...records[0],
      name: '客户一（更新）',
      phone: '13600136001',
      notes: '已补充电话',
    })
    const customer = updated.find((record) => record.id === 1)

    expect(customer?.name).toBe('客户一（更新）')
    expect(customer?.phone).toBe('13600136001')
    expect(customer?.notes).toBe('已补充电话')
    expect(customer?.ownerId).toBe(lin.id)
    expect(customer?.createdOn).toBe('2026-09-02T09:42:00+08:00')
  })
})
