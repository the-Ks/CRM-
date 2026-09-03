export type UserRole = 'admin' | 'employee'
export type Segment = '目标客户' | '潜在客户' | '意向客户' | '成交客户' | '忠实客户'

export type Account = {
  id: string
  name: string
  role: UserRole
  title: string
}

export type CrmAccessContext = {
  currentAccount: Account
  accounts: Account[]
}

export type CustomerRecord = {
  id: number
  name: string
  company: string
  initials: string
  avatarTone: string
  source: string
  createdAt: string
  createdOn: string
  segment: Segment
  phone: string
  contact: string
  wechat: string
  address: string
  notes: string
  updatedAt: string
  ownerId: string
  infoComplete: boolean
}

export type CustomerStats = {
  total: number
  newThisMonth: number
  generatedToday: number
  incomplete: number
}

export type TransferResult =
  | { ok: true; records: CustomerRecord[] }
  | { ok: false; reason: '客户不存在' | '目标账户不存在' | '目标账户必须是员工子账户' | '无权转接该客户' | '不能转给当前跟进人'; records: CustomerRecord[] }

export function getVisibleCustomers(records: CustomerRecord[], account: Account): CustomerRecord[] {
  if (account.role === 'admin') return records
  return records.filter((record) => record.ownerId === account.id)
}

export function calculateCustomerStats(records: CustomerRecord[], today: string, monthPrefix: string): CustomerStats {
  return {
    total: records.length,
    newThisMonth: records.filter((record) => record.createdOn.startsWith(monthPrefix)).length,
    generatedToday: records.filter((record) => record.createdOn.startsWith(today)).length,
    incomplete: records.filter((record) => !record.infoComplete).length,
  }
}

export function transferCustomer(
  records: CustomerRecord[],
  customerId: number,
  currentAccount: Account,
  targetAccountId: string,
  accounts: Account[],
): TransferResult {
  const customer = records.find((record) => record.id === customerId)
  if (!customer) return { ok: false, reason: '客户不存在', records }

  const targetAccount = accounts.find((account) => account.id === targetAccountId)
  if (!targetAccount) return { ok: false, reason: '目标账户不存在', records }
  if (targetAccount.role !== 'employee') return { ok: false, reason: '目标账户必须是员工子账户', records }
  if (targetAccount.id === customer.ownerId) return { ok: false, reason: '不能转给当前跟进人', records }

  const canTransfer = currentAccount.role === 'admin' || customer.ownerId === currentAccount.id
  if (!canTransfer) return { ok: false, reason: '无权转接该客户', records }

  return {
    ok: true,
    records: records.map((record) => (record.id === customerId ? { ...record, ownerId: targetAccount.id } : record)),
  }
}

export function updateCustomerRecord(records: CustomerRecord[], nextRecord: CustomerRecord): CustomerRecord[] {
  return records.map((record) => (record.id === nextRecord.id ? nextRecord : record))
}
