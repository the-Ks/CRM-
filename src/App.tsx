import { useEffect, useMemo, useState } from 'react'
import type { ElementType, FormEvent, KeyboardEvent } from 'react'
import {
  Badge,
  Button,
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogSurface,
  DialogTitle,
  Field,
  FluentProvider,
  Input,
  Textarea,
  webLightTheme,
} from '@fluentui/react-components'
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle,
  Clock,
  FileText,
  Funnel,
  IdentificationCard,
  ListChecks,
  MagnifyingGlass,
  PaperPlaneTilt,
  Robot,
  SlidersHorizontal,
  Sparkle,
  UserPlus,
  UsersThree,
  WarningCircle,
  X,
} from '@phosphor-icons/react'
import { AiApiError, chatWithAi, getAiHealth, type AiChatMessage, type AiCustomerContext } from './api/ai'
import {
  calculateCustomerStats,
  getVisibleCustomers,
  transferCustomer,
  type Account,
  type CustomerRecord,
  type Segment,
} from './domain/customerAccess'
import './App.css'

type IconComponent = ElementType

type ChatMessage = AiChatMessage & {
  id: number
  time: string
}

type AiConnectionStatus = 'checking' | 'ready' | 'unconfigured' | 'error'

const segmentOptions: Segment[] = ['目标客户', '潜在客户', '意向客户', '成交客户', '忠实客户']

const sourceOptions = ['全部来源', '网站表单', 'AI 对话', '批量导入', '手动录入', 'API 同步']

const accounts: Account[] = [
  { id: 'boss-001', name: '顾岚', role: 'admin', title: '高级管理员' },
  { id: 'employee-lin', name: '林栩', role: 'employee', title: '员工子账户' },
  { id: 'employee-xu', name: '许安', role: 'employee', title: '员工子账户' },
  { id: 'employee-cheng', name: '程意', role: 'employee', title: '员工子账户' },
]

const employeeAccounts = accounts.filter((account) => account.role === 'employee')

const initialRecords: CustomerRecord[] = [
  {
    id: 1,
    name: '周宁',
    company: '远山科技',
    initials: '周',
    avatarTone: 'blue',
    source: '网站表单',
    createdAt: '今天 09:42',
    createdOn: '2026-09-02T09:42:00+08:00',
    segment: '意向客户',
    contact: 'zhouning@yuanshan.cn',
    updatedAt: '12 分钟前更新',
    ownerId: 'employee-lin',
    infoComplete: true,
  },
  {
    id: 2,
    name: '沈茉',
    company: '云杉零售',
    initials: '沈',
    avatarTone: 'peach',
    source: 'AI 对话',
    createdAt: '今天 08:18',
    createdOn: '2026-09-02T08:18:00+08:00',
    segment: '潜在客户',
    contact: 'shenmo@yunsan.com',
    updatedAt: '34 分钟前更新',
    ownerId: 'employee-xu',
    infoComplete: true,
  },
  {
    id: 3,
    name: '顾言',
    company: '星河物流',
    initials: '顾',
    avatarTone: 'mint',
    source: '批量导入',
    createdAt: '昨天 17:26',
    createdOn: '2026-09-01T17:26:00+08:00',
    segment: '目标客户',
    contact: '未添加联系人',
    updatedAt: '昨天更新',
    ownerId: 'employee-cheng',
    infoComplete: false,
  },
  {
    id: 4,
    name: '唐婧',
    company: '鹿鸣教育',
    initials: '唐',
    avatarTone: 'violet',
    source: 'API 同步',
    createdAt: '昨天 15:04',
    createdOn: '2026-09-01T15:04:00+08:00',
    segment: '成交客户',
    contact: 'tangjing@luming.edu',
    updatedAt: '昨天更新',
    ownerId: 'employee-xu',
    infoComplete: true,
  },
  {
    id: 5,
    name: '陆清和',
    company: '栖木设计',
    initials: '陆',
    avatarTone: 'amber',
    source: '手动录入',
    createdAt: '9 月 1 日 11:37',
    createdOn: '2026-09-01T11:37:00+08:00',
    segment: '忠实客户',
    contact: 'luqinghe@qimu.design',
    updatedAt: '9 月 1 日更新',
    ownerId: 'employee-lin',
    infoComplete: true,
  },
]

const quickActions: Array<{ label: string; description: string; icon: IconComponent }> = [
  { label: '整理当前客户', description: '提取关键信息并归档', icon: Sparkle },
  { label: '找出高意向客户', description: '按客户层级快速筛选', icon: Funnel },
  { label: '生成列表摘要', description: '总结当前客户数据', icon: FileText },
  { label: '检查缺失信息', description: '找出需要补充的资料', icon: ListChecks },
]

const segmentClassNames: Record<Segment, string> = {
  目标客户: 'target',
  潜在客户: 'potential',
  意向客户: 'intent',
  成交客户: 'won',
  忠实客户: 'loyal',
}

function App() {
  const [records, setRecords] = useState(initialRecords)
  const [currentAccountId, setCurrentAccountId] = useState(accounts[0].id)
  const [search, setSearch] = useState('')
  const [segmentFilter, setSegmentFilter] = useState('全部层级')
  const [sourceFilter, setSourceFilter] = useState('全部来源')
  const [isAddCustomerOpen, setIsAddCustomerOpen] = useState(false)
  const [transferRecordId, setTransferRecordId] = useState<number | null>(null)
  const [transferTargetId, setTransferTargetId] = useState('')
  const [newCustomerName, setNewCustomerName] = useState('')
  const [newCompany, setNewCompany] = useState('')
  const [newContact, setNewContact] = useState('')
  const [notice, setNotice] = useState('')
  const [draft, setDraft] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [aiStatus, setAiStatus] = useState<AiConnectionStatus>('checking')
  const [aiError, setAiError] = useState('')
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 1,
      role: 'assistant',
      content: '你好，我可以帮你整理客户信息、筛选客户，或者快速生成当前列表的摘要。',
      time: '刚刚',
    },
  ])

  const currentAccount = useMemo(
    () => accounts.find((account) => account.id === currentAccountId) ?? accounts[0],
    [currentAccountId],
  )

  const visibleRecords = useMemo(
    () => getVisibleCustomers(records, currentAccount),
    [records, currentAccount],
  )

  const stats = useMemo(
    () => calculateCustomerStats(visibleRecords, '2026-09-02', '2026-09'),
    [visibleRecords],
  )

  const filteredRecords = useMemo(() => {
    const query = search.trim().toLowerCase()
    return visibleRecords.filter((record) => {
      const matchesQuery = !query || `${record.name}${record.company}${record.contact}`.toLowerCase().includes(query)
      const matchesSegment = segmentFilter === '全部层级' || record.segment === segmentFilter
      const matchesSource = sourceFilter === '全部来源' || record.source === sourceFilter
      return matchesQuery && matchesSegment && matchesSource
    })
  }, [visibleRecords, search, segmentFilter, sourceFilter])

  const aiCustomers = useMemo<AiCustomerContext[]>(
    () => filteredRecords.map((record) => ({
      name: record.name,
      company: record.company,
      source: record.source,
      createdAt: record.createdAt,
      segment: record.segment,
      contact: record.contact,
      updatedAt: record.updatedAt,
      ownerName: accounts.find((account) => account.id === record.ownerId)?.name ?? '未分配',
    })),
    [filteredRecords],
  )

  useEffect(() => {
    let isActive = true
    getAiHealth()
      .then((health) => {
        if (!isActive) return
        setAiStatus(health.configured ? 'ready' : 'unconfigured')
        setAiError(health.configured ? '' : '请先配置 AI_API_KEY 和 AI_MODEL')
      })
      .catch((error: unknown) => {
        if (!isActive) return
        setAiStatus('error')
        setAiError(error instanceof AiApiError ? error.message : '无法连接 AI 服务。')
      })

    return () => {
      isActive = false
    }
  }, [])

  const transferRecord = useMemo(
    () => records.find((record) => record.id === transferRecordId),
    [records, transferRecordId],
  )

  const transferTargets = transferRecord
    ? employeeAccounts.filter((account) => account.id !== transferRecord.ownerId)
    : employeeAccounts

  const currentOwner = transferRecord
    ? accounts.find((account) => account.id === transferRecord.ownerId)
    : undefined

  const showNotice = (message: string) => {
    setNotice(message)
  }

  const handleAccountChange = (accountId: string) => {
    const nextAccount = accounts.find((account) => account.id === accountId)
    if (!nextAccount) return
    setCurrentAccountId(nextAccount.id)
    resetFilters()
    showNotice(`已切换为${nextAccount.name}的${nextAccount.title}视图`)
  }

  const updateSegment = (id: number, segment: Segment) => {
    setRecords((current) => current.map((record) => (record.id === id ? { ...record, segment } : record)))
    showNotice('客户层级已更新')
  }

  const resetFilters = () => {
    setSearch('')
    setSegmentFilter('全部层级')
    setSourceFilter('全部来源')
    showNotice('筛选条件已重置')
  }

  const openTransfer = (recordId: number) => {
    const record = records.find((item) => item.id === recordId)
    if (!record) return
    const firstTarget = employeeAccounts.find((account) => account.id !== record.ownerId)
    setTransferRecordId(recordId)
    setTransferTargetId(firstTarget?.id ?? '')
  }

  const closeTransfer = () => {
    setTransferRecordId(null)
    setTransferTargetId('')
  }

  const handleTransfer = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (transferRecordId === null || !transferTargetId) return

    const result = transferCustomer(records, transferRecordId, currentAccount, transferTargetId, accounts)
    if (!result.ok) {
      showNotice(result.reason)
      return
    }

    const target = accounts.find((account) => account.id === transferTargetId)
    setRecords(result.records)
    closeTransfer()
    showNotice(`${transferRecord?.company ?? '客户'} 已转接给 ${target?.name ?? '员工'}`)
  }

  const handleAddCustomer = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const name = newCustomerName.trim()
    const company = newCompany.trim()
    if (!name || !company) return

    const newRecord: CustomerRecord = {
      id: Date.now(),
      name,
      company,
      initials: name.slice(0, 1),
      avatarTone: 'blue',
      source: '手动录入',
      createdAt: '刚刚',
      createdOn: '2026-09-02T16:00:00+08:00',
      segment: '目标客户',
      contact: newContact.trim() || '未添加联系人',
      updatedAt: '刚刚更新',
      ownerId: currentAccount.role === 'employee' ? currentAccount.id : employeeAccounts[0].id,
      infoComplete: Boolean(newContact.trim()),
    }

    setRecords((current) => [newRecord, ...current])
    setNewCustomerName('')
    setNewCompany('')
    setNewContact('')
    setIsAddCustomerOpen(false)
    showNotice(`${company} 已添加到客户信息列表`)
  }

  const sendMessage = async (content = draft) => {
    const message = content.trim()
    if (!message || isSending) return

    const history: AiChatMessage[] = messages.slice(-20).map(({ role, content: messageContent }) => ({
      role,
      content: messageContent,
    }))
    const userMessageId = messages.length + 1
    setMessages((current) => [
      ...current,
      { id: userMessageId, role: 'user', content: message, time: '刚刚' },
    ])
    setDraft('')
    setAiError('')
    setIsSending(true)

    try {
      const reply = await chatWithAi({
        message,
        history,
        customers: aiCustomers,
        scopeLabel: currentAccount.role === 'admin' ? '高级管理员可见的全部客户' : `${currentAccount.name}可见的本人跟进客户`,
      })
      setMessages((current) => [
        ...current,
        { id: userMessageId + 1, role: 'assistant', content: reply, time: '刚刚' },
      ])
      setAiStatus('ready')
    } catch (error: unknown) {
      const messageText = error instanceof AiApiError ? error.message : 'AI 服务暂时不可用，请稍后重试。'
      setAiError(messageText)
      setAiStatus(error instanceof AiApiError && error.code === 'AI_NOT_CONFIGURED' ? 'unconfigured' : 'error')
      setMessages((current) => [
        ...current,
        { id: userMessageId + 1, role: 'assistant', content: messageText, time: '刚刚' },
      ])
    } finally {
      setIsSending(false)
    }
  }

  const handleComposerKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      void sendMessage()
    }
  }

  return (
    <FluentProvider theme={webLightTheme}>
      <div className="crm-app">
        <main className="page-main">
          {notice && (
            <div className="notice-bar" role="status">
              <CheckCircle size={17} weight="fill" aria-hidden="true" />
              <span>{notice}</span>
              <button type="button" onClick={() => setNotice('')} aria-label="关闭提示"><X size={14} /></button>
            </div>
          )}

          <section className="page-intro">
            <div>
              <span className="section-kicker">客户信息 / 今天</span>
              <h1>客户信息总览</h1>
              <p>集中管理客户资料，了解每一条信息的来源与最新状态。</p>
              <div className={`scope-indicator ${currentAccount.role === 'admin' ? 'admin' : 'employee'}`}>
                <span className="scope-dot" />
                <strong>{currentAccount.role === 'admin' ? '高级管理员视图' : '员工子账户视图'}</strong>
                <span>{currentAccount.role === 'admin' ? '统计和列表包含所有员工客户' : '统计和列表仅包含本人跟进客户'}</span>
              </div>
            </div>
            <div className="intro-actions">
              <label className="account-switcher page-account-switcher">
                <span>演示账户</span>
                <select value={currentAccount.id} onChange={(event) => handleAccountChange(event.target.value)} aria-label="切换演示账户">
                  {accounts.map((account) => (
                    <option key={account.id} value={account.id}>{account.name} · {account.title}</option>
                  ))}
                </select>
              </label>
              <Button
                appearance="primary"
                className="primary-action"
                icon={<UserPlus size={17} weight="bold" />}
                onClick={() => setIsAddCustomerOpen(true)}
              >
                新增客户
              </Button>
            </div>
          </section>

          <section className="stats-grid" aria-label="客户统计">
            <StatCard label="总客户数" value={formatNumber(stats.total)} trend={currentAccount.role === 'admin' ? '全部子账户汇总' : '仅统计本人客户'} icon={UsersThree} tone="blue" />
            <StatCard label="本月新增客户" value={formatNumber(stats.newThisMonth)} trend="按当前账户范围统计" icon={UserPlus} tone="violet" />
            <StatCard label="今日生成信息" value={formatNumber(stats.generatedToday)} trend="按生成时间统计" icon={IdentificationCard} tone="green" />
            <StatCard label="待完善资料" value={formatNumber(stats.incomplete)} trend="需要尽快处理" icon={WarningCircle} tone="orange" warning />
          </section>

          <div className="workbench-grid">
            <section className="records-panel panel" aria-labelledby="records-title">
              <div className="panel-header records-header">
                <div>
                  <div className="title-with-count">
                    <h2 id="records-title">客户信息列表</h2>
                    <Badge className="count-badge">{filteredRecords.length} 条</Badge>
                  </div>
                  <p>{currentAccount.role === 'admin' ? '你可以查看所有客户并调整任意跟进人' : '仅显示你跟进的客户，可转接给其他员工'}</p>
                  </div>
              </div>

              <div className="record-filters">
                <label className="search-field">
                  <MagnifyingGlass size={16} aria-hidden="true" />
                  <input
                    type="search"
                    placeholder="搜索客户或公司"
                    aria-label="搜索客户或公司"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                  />
                </label>
                <label className="select-field">
                  <span>层级</span>
                  <select aria-label="按客户层级筛选" value={segmentFilter} onChange={(event) => setSegmentFilter(event.target.value)}>
                    <option>全部层级</option>
                    {segmentOptions.map((segment) => <option key={segment}>{segment}</option>)}
                  </select>
                </label>
                <label className="select-field source-select">
                  <span>来源</span>
                  <select aria-label="按来源筛选" value={sourceFilter} onChange={(event) => setSourceFilter(event.target.value)}>
                    {sourceOptions.map((source) => <option key={source}>{source}</option>)}
                  </select>
                </label>
                <Button
                  appearance="subtle"
                  className="filter-reset"
                  icon={<SlidersHorizontal size={16} />}
                  onClick={resetFilters}
                >
                  重置
                </Button>
              </div>

              <div className="records-list-head" aria-hidden="true">
                <span>客户信息</span>
                <span>来源</span>
                <span>生成时间</span>
                <span>客户层级</span>
                <span>跟进人</span>
                <span />
              </div>

              <div className="records-list">
                {filteredRecords.map((record) => (
                  <CustomerRow
                    key={record.id}
                    record={record}
                    owner={accounts.find((account) => account.id === record.ownerId) ?? accounts[0]}
                    onSegmentChange={updateSegment}
                    onTransfer={() => openTransfer(record.id)}
                  />
                ))}
              </div>

              {filteredRecords.length === 0 && (
                <div className="empty-state">
                  <MagnifyingGlass size={25} aria-hidden="true" />
                  <strong>没有找到匹配的客户</strong>
                  <span>调整搜索词或筛选条件后再试。</span>
                  <Button appearance="subtle" onClick={resetFilters}>清除筛选</Button>
                </div>
              )}

              <div className="records-footer">
                <span>{currentAccount.role === 'admin' ? '高级管理员可查看全部客户' : `当前仅显示 ${currentAccount.name} 跟进的客户`}，共 {filteredRecords.length} 条</span>
              </div>
            </section>

            <aside className="assistant-panel panel" aria-labelledby="assistant-title">
              <div className="assistant-header">
                <div className="assistant-title-wrap">
                  <div className="assistant-symbol"><Robot size={18} weight="duotone" aria-hidden="true" /></div>
                  <div>
                    <div className="title-with-status">
                      <h2 id="assistant-title">AI 信息助手</h2>
                      <span className={`connection-status ${aiStatus}`}><i />{getAiStatusLabel(aiStatus)}</span>
                    </div>
                    <p>{aiError || '基于当前客户列表回答问题'}</p>
                  </div>
                </div>
              </div>

              <div className="chat-messages" aria-live="polite">
                {messages.map((message) => (
                  <div className={`chat-message ${message.role}`} key={message.id}>
                    {message.role === 'assistant' && <div className="chat-avatar"><Robot size={15} weight="duotone" aria-hidden="true" /></div>}
                    <div className="message-body">
                      <p>{message.content}</p>
                      <span>{message.time}</span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="quick-module-block">
                <div className="quick-heading"><span>快捷模块</span><Sparkle size={14} weight="fill" aria-hidden="true" /></div>
                <div className="quick-actions">
                  {quickActions.map((action) => {
                    const ActionIcon = action.icon
                    return (
                      <button type="button" className="quick-action" key={action.label} disabled={isSending} onClick={() => { void sendMessage(action.label) }}>
                        <span className="quick-icon"><ActionIcon size={16} weight="duotone" aria-hidden="true" /></span>
                        <span><strong>{action.label}</strong><small>{action.description}</small></span>
                        <ArrowUpRight size={14} aria-hidden="true" />
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="chat-composer">
                <Textarea
                  aria-label="向 AI 信息助手提问"
                  placeholder="输入你想了解的信息..."
                  value={draft}
                  disabled={isSending}
                  onChange={(event) => setDraft(event.target.value)}
                  onKeyDown={handleComposerKeyDown}
                />
                <Button appearance="primary" className="send-button" icon={<PaperPlaneTilt size={16} weight="fill" />} aria-label="发送消息" disabled={isSending || !draft.trim()} onClick={() => { void sendMessage() }} />
                <span className="composer-hint">{isSending ? '正在请求 AI...' : 'Enter 发送 · Shift + Enter 换行'}</span>
              </div>
            </aside>
          </div>
        </main>
      </div>

      <Dialog open={isAddCustomerOpen} onOpenChange={(_, data) => setIsAddCustomerOpen(data.open)}>
        <DialogSurface>
          <form onSubmit={handleAddCustomer}>
            <DialogBody>
              <DialogTitle>新增客户信息</DialogTitle>
              <DialogContent className="dialog-content">
                <p className="dialog-intro">保存后客户会以“目标客户”和“手动录入”进入当前列表。</p>
                <Field label="客户姓名" required>
                  <Input required value={newCustomerName} onChange={(event) => setNewCustomerName(event.target.value)} placeholder="请输入客户姓名" />
                </Field>
                <Field label="公司名称" required>
                  <Input required value={newCompany} onChange={(event) => setNewCompany(event.target.value)} placeholder="请输入公司名称" />
                </Field>
                <Field label="联系人邮箱">
                  <Input type="email" value={newContact} onChange={(event) => setNewContact(event.target.value)} placeholder="可稍后补充" />
                </Field>
                <Field label="备注">
                  <Textarea placeholder="补充客户背景或信息来源" />
                </Field>
              </DialogContent>
              <DialogActions>
                <Button appearance="secondary" type="button" onClick={() => setIsAddCustomerOpen(false)}>取消</Button>
                <Button appearance="primary" type="submit">保存客户</Button>
              </DialogActions>
            </DialogBody>
          </form>
        </DialogSurface>
      </Dialog>

      <Dialog open={Boolean(transferRecord)} onOpenChange={(_, data) => !data.open && closeTransfer()}>
        <DialogSurface>
          <form onSubmit={handleTransfer}>
            <DialogBody>
              <DialogTitle>转接客户</DialogTitle>
              <DialogContent className="dialog-content">
                <div className="transfer-summary">
                  <div className="transfer-summary-icon"><UsersThree size={19} weight="duotone" aria-hidden="true" /></div>
                  <div>
                    <strong>{transferRecord?.company}</strong>
                    <span>{transferRecord?.name} · 当前跟进人：{currentOwner?.name ?? '未分配'}</span>
                  </div>
                </div>
                <p className="dialog-intro">{currentAccount.role === 'admin' ? '高级管理员可以调整所有客户的跟进人。' : '你可以把自己跟进的客户转给其他员工子账户。'}</p>
                <Field label="转接给" required>
                  <select className="dialog-select" required value={transferTargetId} onChange={(event) => setTransferTargetId(event.target.value)}>
                    <option value="" disabled>请选择员工子账户</option>
                    {transferTargets.map((account) => <option key={account.id} value={account.id}>{account.name} · {account.title}</option>)}
                  </select>
                </Field>
              </DialogContent>
              <DialogActions>
                <Button appearance="secondary" type="button" onClick={closeTransfer}>取消</Button>
                <Button appearance="primary" type="submit" disabled={!transferTargetId || transferTargets.length === 0}>确认转接</Button>
              </DialogActions>
            </DialogBody>
          </form>
        </DialogSurface>
      </Dialog>
    </FluentProvider>
  )
}

function formatNumber(value: number) {
  return value.toLocaleString('zh-CN')
}

function getAiStatusLabel(status: AiConnectionStatus) {
  if (status === 'ready') return '已连接'
  if (status === 'unconfigured') return '未配置'
  if (status === 'error') return '连接失败'
  return '检测中'
}

function StatCard({
  label,
  value,
  trend,
  icon: Icon,
  tone,
  warning = false,
}: {
  label: string
  value: string
  trend: string
  icon: IconComponent
  tone: string
  warning?: boolean
}) {
  return (
    <article className={`stat-card ${tone}`}>
      <div className="stat-topline">
        <span>{label}</span>
        <div className="stat-icon"><Icon size={18} weight="duotone" aria-hidden="true" /></div>
      </div>
      <strong className="stat-value">{value}</strong>
      <span className={`stat-trend${warning ? ' warning' : ''}`}>
        {warning ? <WarningCircle size={14} weight="fill" aria-hidden="true" /> : <ArrowUpRight size={14} weight="bold" aria-hidden="true" />}
        {trend}
      </span>
    </article>
  )
}

function CustomerRow({
  record,
  owner,
  onSegmentChange,
  onTransfer,
}: {
  record: CustomerRecord
  owner: Account
  onSegmentChange: (id: number, segment: Segment) => void
  onTransfer: () => void
}) {
  return (
    <article className="record-row">
      <div className="record-customer" data-label="客户信息">
        <div className={`record-avatar ${record.avatarTone}`}>{record.initials}</div>
        <div className="record-customer-copy">
          <strong>{record.name}</strong>
          <span>{record.company}</span>
          <small>{record.contact}</small>
        </div>
      </div>
      <div className="record-source" data-label="来源">
        <span className="source-icon"><IdentificationCard size={14} weight="duotone" aria-hidden="true" /></span>
        <span>{record.source}</span>
      </div>
      <div className="record-time" data-label="生成时间">
        <Clock size={14} aria-hidden="true" />
        <span>{record.createdAt}</span>
      </div>
      <div className="record-segment" data-label="客户层级">
        <select
          className={`segment-select ${segmentClassNames[record.segment]}`}
          aria-label={`${record.name}的客户层级`}
          value={record.segment}
          onChange={(event) => onSegmentChange(record.id, event.target.value as Segment)}
        >
          {segmentOptions.map((segment) => <option key={segment}>{segment}</option>)}
        </select>
      </div>
      <div className="record-owner" data-label="跟进人">
        <div className="owner-avatar">{owner.name.slice(0, 1)}</div>
        <span>{owner.name}</span>
      </div>
      <div className="record-actions">
        <Button appearance="outline" className="transfer-button" icon={<ArrowRight size={14} />} onClick={onTransfer}>转接</Button>
      </div>
    </article>
  )
}

export default App
