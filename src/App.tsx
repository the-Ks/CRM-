import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ElementType, FormEvent, KeyboardEvent, ReactNode } from 'react'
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
  CaretLeft,
  CaretRight,
  CheckCircle,
  Clock,
  Copy,
  EnvelopeSimple,
  Funnel,
  IdentificationCard,
  Info,
  MapPin,
  MagnifyingGlass,
  Microphone,
  PaperPlaneTilt,
  PencilSimple,
  Phone,
  Robot,
  SlidersHorizontal,
  Sparkle,
  UserPlus,
  UsersThree,
  WarningCircle,
  X,
  CaretDown,
} from '@phosphor-icons/react'
import { AiApiError, chatWithAi, getAiHealth, type AiChatMessage, type AiCustomerContext } from './api/ai'
import {
  calculateCustomerStats,
  getVisibleCustomers,
  transferCustomer,
  updateCustomerRecord,
  type Account,
  type CustomerRecord,
  type CrmAccessContext,
  type Segment,
} from './domain/customerAccess'
import { crmPageTitle } from './domain/pageCopy'
import { customerPageSize, paginate } from './domain/pagination'
import './App.css'

type IconComponent = ElementType

type ChatMessage = AiChatMessage & {
  id: number
  time: string
}

type StatFilter = 'all' | 'month' | 'today' | 'incomplete'

type AiConnectionStatus = 'checking' | 'ready' | 'unconfigured' | 'error'
type NoticeTone = 'success' | 'error' | 'info'

type Notice = {
  id: number
  message: string
  tone: NoticeTone
}

type DistributionItem = {
  label: string
  count: number
  tone: string
}

type CustomerEditDraft = Pick<CustomerRecord, 'name' | 'company' | 'phone' | 'contact' | 'wechat' | 'source' | 'segment' | 'address' | 'notes'>

const initialAssistantMessage: ChatMessage = {
  id: 1,
  role: 'assistant',
  content: '你好，我可以帮你整理客户信息、筛选客户，或者快速生成当前列表的摘要。',
  time: '刚刚',
}

const segmentOptions: Segment[] = ['目标客户', '潜在客户', '意向客户', '成交客户', '忠实客户']

const sourceOptions = ['全部来源', '网站表单', 'AI 对话', '批量导入', '手动录入', 'API 同步']

const previewStatsDate = '2026-09-02'
const previewStatsMonth = '2026-09'

const statFilterLabels: Record<StatFilter, string> = {
  all: '全部',
  month: '本月新增客户',
  today: '今日新增客户',
  incomplete: '待完善资料',
}

const statFilterHeadings: Record<StatFilter, string> = {
  all: '全部客户',
  month: '本月新增客户',
  today: '今日新增客户',
  incomplete: '待完善资料',
}

const previewAccounts: Account[] = [
  { id: 'boss-001', name: '顾岚', role: 'admin', title: '高级管理员' },
  { id: 'employee-lin', name: '林栩', role: 'employee', title: '员工子账户' },
  { id: 'employee-xu', name: '许安', role: 'employee', title: '员工子账户' },
  { id: 'employee-cheng', name: '程意', role: 'employee', title: '员工子账户' },
]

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
    phone: '13800138001',
    contact: 'zhouning@yuanshan.cn',
    wechat: 'zhou.ning',
    address: '上海市浦东新区张江路 88 号',
    notes: '官网表单咨询，重点关注客户信息协同。',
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
    phone: '13900139002',
    contact: 'shenmo@yunsan.com',
    wechat: 'shenmo_retail',
    address: '杭州市拱墅区祥园路 12 号',
    notes: '已完成首次沟通，等待确认采购计划。',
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
    phone: '13700137003',
    contact: '',
    wechat: '未添加微信号',
    address: '武汉市江汉区建设大道 66 号',
    notes: '批量导入客户，联系人资料待完善。',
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
    phone: '13600136004',
    contact: 'tangjing@luming.edu',
    wechat: 'tangjing_edu',
    address: '北京市海淀区知春路 18 号',
    notes: '已完成合作，后续关注续约服务。',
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
    phone: '13500135005',
    contact: 'luqinghe@qimu.design',
    wechat: 'luqinghe_design',
    address: '深圳市南山区科技园 9 号',
    notes: '长期合作客户，保持定期回访。',
    updatedAt: '9 月 1 日更新',
    ownerId: 'employee-lin',
    infoComplete: true,
  },
  {
    id: 6,
    name: '林若溪',
    company: '澄海智能',
    initials: '林',
    avatarTone: 'blue',
    source: '网站表单',
    createdAt: '今天 07:50',
    createdOn: '2026-09-02T07:50:00+08:00',
    segment: '目标客户',
    phone: '13400134006',
    contact: 'linruoxi@chenghai.ai',
    wechat: 'linruoxi_ai',
    address: '苏州市工业园区星湖街 28 号',
    notes: '关注智能客服与客户资料统一管理。',
    updatedAt: '1 小时前更新',
    ownerId: 'employee-cheng',
    infoComplete: true,
  },
  {
    id: 7,
    name: '许哲',
    company: '启明制造',
    initials: '许',
    avatarTone: 'peach',
    source: '手动录入',
    createdAt: '今天 07:12',
    createdOn: '2026-09-02T07:12:00+08:00',
    segment: '意向客户',
    phone: '13300133007',
    contact: 'xuzhe@qiming.com',
    wechat: 'xuzhe_mfg',
    address: '宁波市鄞州区河清北路 77 号',
    notes: '计划本周确认试用范围。',
    updatedAt: '2 小时前更新',
    ownerId: 'employee-lin',
    infoComplete: true,
  },
  {
    id: 8,
    name: '程安然',
    company: '博乐医疗',
    initials: '程',
    avatarTone: 'mint',
    source: 'AI 对话',
    createdAt: '今天 06:45',
    createdOn: '2026-09-02T06:45:00+08:00',
    segment: '潜在客户',
    phone: '13200132008',
    contact: '',
    wechat: '未添加微信号',
    address: '成都市高新区天府三街 19 号',
    notes: 'AI 对话收集，联系人邮箱待补充。',
    updatedAt: '3 小时前更新',
    ownerId: 'employee-xu',
    infoComplete: false,
  },
  {
    id: 9,
    name: '叶青',
    company: '慧谷软件',
    initials: '叶',
    avatarTone: 'violet',
    source: '批量导入',
    createdAt: '今天 06:18',
    createdOn: '2026-09-02T06:18:00+08:00',
    segment: '目标客户',
    phone: '13100131009',
    contact: 'yeqing@huigu.dev',
    wechat: 'yeqing_dev',
    address: '广州市天河区科韵路 66 号',
    notes: '软件服务商客户，等待安排产品演示。',
    updatedAt: '3 小时前更新',
    ownerId: 'employee-cheng',
    infoComplete: true,
  },
  {
    id: 10,
    name: '苏衡',
    company: '原野餐饮',
    initials: '苏',
    avatarTone: 'amber',
    source: 'API 同步',
    createdAt: '今天 05:56',
    createdOn: '2026-09-02T05:56:00+08:00',
    segment: '潜在客户',
    phone: '13000130010',
    contact: 'suheng@yuanye.food',
    wechat: 'suheng_food',
    address: '长沙市岳麓区麓谷大道 101 号',
    notes: '连锁门店客户，关注客户数据同步效率。',
    updatedAt: '4 小时前更新',
    ownerId: 'employee-lin',
    infoComplete: true,
  },
  {
    id: 11,
    name: '赵岑',
    company: '岸芷文旅',
    initials: '赵',
    avatarTone: 'blue',
    source: '网站表单',
    createdAt: '昨天 18:40',
    createdOn: '2026-09-01T18:40:00+08:00',
    segment: '意向客户',
    phone: '15800158011',
    contact: 'zhaocen@anzhi.travel',
    wechat: 'zhaocen_travel',
    address: '厦门市思明区环岛东路 36 号',
    notes: '已提交需求清单，等待商务报价。',
    updatedAt: '昨天更新',
    ownerId: 'employee-xu',
    infoComplete: true,
  },
  {
    id: 12,
    name: '陈昕',
    company: '朗川能源',
    initials: '陈',
    avatarTone: 'peach',
    source: 'AI 对话',
    createdAt: '昨天 17:52',
    createdOn: '2026-09-01T17:52:00+08:00',
    segment: '目标客户',
    phone: '15700157012',
    contact: 'chenxin@langchuan.energy',
    wechat: 'chenxin_energy',
    address: '合肥市蜀山区创新大道 55 号',
    notes: '正在确认集团内部的客户管理流程。',
    updatedAt: '昨天更新',
    ownerId: 'employee-cheng',
    infoComplete: true,
  },
  {
    id: 13,
    name: '韩朔',
    company: '木棉家居',
    initials: '韩',
    avatarTone: 'mint',
    source: '手动录入',
    createdAt: '昨天 16:28',
    createdOn: '2026-09-01T16:28:00+08:00',
    segment: '成交客户',
    phone: '15600156013',
    contact: 'hanshuo@mumian.home',
    wechat: 'hanshuo_home',
    address: '佛山市顺德区北滘镇工业大道 8 号',
    notes: '已签订首期服务，准备导入历史客户。',
    updatedAt: '昨天更新',
    ownerId: 'employee-lin',
    infoComplete: true,
  },
  {
    id: 14,
    name: '江婉',
    company: '南枝服饰',
    initials: '江',
    avatarTone: 'violet',
    source: '批量导入',
    createdAt: '昨天 15:06',
    createdOn: '2026-09-01T15:06:00+08:00',
    segment: '潜在客户',
    phone: '15500155014',
    contact: 'jiangwan@nanzhi.style',
    wechat: 'jiangwan_style',
    address: '杭州市余杭区良渚街道 20 号',
    notes: '批量导入客户，正在核对联系人信息。',
    updatedAt: '昨天更新',
    ownerId: 'employee-xu',
    infoComplete: true,
  },
  {
    id: 15,
    name: '罗辰',
    company: '远洲物流',
    initials: '罗',
    avatarTone: 'amber',
    source: 'API 同步',
    createdAt: '昨天 13:44',
    createdOn: '2026-09-01T13:44:00+08:00',
    segment: '意向客户',
    phone: '15300153015',
    contact: 'luochen@yuanzhou.logistics',
    wechat: 'luochen_logistics',
    address: '青岛市市北区龙城路 9 号',
    notes: '计划与现有运输系统对接。',
    updatedAt: '昨天更新',
    ownerId: 'employee-cheng',
    infoComplete: true,
  },
  {
    id: 16,
    name: '方宁',
    company: '拾光传媒',
    initials: '方',
    avatarTone: 'blue',
    source: '网站表单',
    createdAt: '昨天 11:20',
    createdOn: '2026-09-01T11:20:00+08:00',
    segment: '忠实客户',
    phone: '15200152016',
    contact: 'fangning@shiguang.media',
    wechat: 'fangning_media',
    address: '南京市鼓楼区中山北路 128 号',
    notes: '长期合作客户，近期准备扩大团队使用范围。',
    updatedAt: '昨天更新',
    ownerId: 'employee-lin',
    infoComplete: true,
  },
  {
    id: 17,
    name: '梁歌',
    company: '致远咨询',
    initials: '梁',
    avatarTone: 'peach',
    source: 'AI 对话',
    createdAt: '昨天 10:08',
    createdOn: '2026-09-01T10:08:00+08:00',
    segment: '目标客户',
    phone: '15100151017',
    contact: '',
    wechat: 'liangge_consult',
    address: '济南市历下区经十路 199 号',
    notes: '已完成首次沟通，邮箱信息待补充。',
    updatedAt: '昨天更新',
    ownerId: 'employee-xu',
    infoComplete: false,
  },
  {
    id: 18,
    name: '何远',
    company: '青禾农业',
    initials: '何',
    avatarTone: 'mint',
    source: '手动录入',
    createdAt: '昨天 09:12',
    createdOn: '2026-09-01T09:12:00+08:00',
    segment: '潜在客户',
    phone: '15000150018',
    contact: 'heyuan@qinghe.agri',
    wechat: 'heyuan_agri',
    address: '郑州市金水区农业路 45 号',
    notes: '关注客户分层和销售跟进记录。',
    updatedAt: '昨天更新',
    ownerId: 'employee-cheng',
    infoComplete: true,
  },
  {
    id: 19,
    name: '丁然',
    company: '禾木建筑',
    initials: '丁',
    avatarTone: 'violet',
    source: '批量导入',
    createdAt: '8 月 31 日 17:36',
    createdOn: '2026-08-31T17:36:00+08:00',
    segment: '意向客户',
    phone: '14900149019',
    contact: 'dingran@hemu.build',
    wechat: 'dingran_build',
    address: '重庆市渝北区新南路 18 号',
    notes: '批量导入客户，等待安排回访。',
    updatedAt: '8 月 31 日更新',
    ownerId: 'employee-lin',
    infoComplete: true,
  },
  {
    id: 20,
    name: '吴越',
    company: '微澜科技',
    initials: '吴',
    avatarTone: 'amber',
    source: 'API 同步',
    createdAt: '8 月 31 日 15:18',
    createdOn: '2026-08-31T15:18:00+08:00',
    segment: '目标客户',
    phone: '14800148020',
    contact: 'wuyue@weilan.tech',
    wechat: 'wuyue_tech',
    address: '北京市朝阳区望京东路 6 号',
    notes: '正在评估多个客户管理工具。',
    updatedAt: '8 月 31 日更新',
    ownerId: 'employee-xu',
    infoComplete: true,
  },
  {
    id: 21,
    name: '蒋依',
    company: '星野母婴',
    initials: '蒋',
    avatarTone: 'blue',
    source: '网站表单',
    createdAt: '8 月 30 日 14:02',
    createdOn: '2026-08-30T14:02:00+08:00',
    segment: '潜在客户',
    phone: '14700147021',
    contact: 'jiangyi@xingye.baby',
    wechat: 'jiangyi_baby',
    address: '上海市闵行区申长路 88 号',
    notes: '预计下月启动客户资料整理。',
    updatedAt: '8 月 30 日更新',
    ownerId: 'employee-cheng',
    infoComplete: true,
  },
  {
    id: 22,
    name: '马骏',
    company: '拓新供应链',
    initials: '马',
    avatarTone: 'peach',
    source: 'AI 对话',
    createdAt: '8 月 30 日 11:48',
    createdOn: '2026-08-30T11:48:00+08:00',
    segment: '成交客户',
    phone: '14600146022',
    contact: 'majun@tuoxin.sc',
    wechat: 'majun_supply',
    address: '天津市河西区友谊路 33 号',
    notes: '已确认合作，等待导入销售联系人。',
    updatedAt: '8 月 30 日更新',
    ownerId: 'employee-lin',
    infoComplete: true,
  },
  {
    id: 23,
    name: '秦悦',
    company: '新岸金融',
    initials: '秦',
    avatarTone: 'mint',
    source: '手动录入',
    createdAt: '8 月 29 日 16:25',
    createdOn: '2026-08-29T16:25:00+08:00',
    segment: '忠实客户',
    phone: '14500145023',
    contact: 'qinyue@xinan.finance',
    wechat: 'qinyue_finance',
    address: '深圳市福田区深南大道 5001 号',
    notes: '重点维护客户，关注服务响应速度。',
    updatedAt: '8 月 29 日更新',
    ownerId: 'employee-xu',
    infoComplete: true,
  },
  {
    id: 24,
    name: '白川',
    company: '云栖酒店',
    initials: '白',
    avatarTone: 'violet',
    source: '批量导入',
    createdAt: '8 月 29 日 09:36',
    createdOn: '2026-08-29T09:36:00+08:00',
    segment: '目标客户',
    phone: '14400144024',
    contact: 'baichuan@yunqi.hotel',
    wechat: 'baichuan_hotel',
    address: '三亚市吉阳区亚龙湾路 12 号',
    notes: '客户资料来自线下活动，补充联系人职位。',
    updatedAt: '8 月 29 日更新',
    ownerId: 'employee-cheng',
    infoComplete: false,
  },
  {
    id: 25,
    name: '蔡珂',
    company: '立方工业',
    initials: '蔡',
    avatarTone: 'amber',
    source: 'API 同步',
    createdAt: '8 月 28 日 17:10',
    createdOn: '2026-08-28T17:10:00+08:00',
    segment: '意向客户',
    phone: '14300143025',
    contact: 'caike@lifang.industry',
    wechat: 'caike_industry',
    address: '无锡市新吴区菱湖大道 200 号',
    notes: '已有内部系统，重点了解数据迁移方式。',
    updatedAt: '8 月 28 日更新',
    ownerId: 'employee-lin',
    infoComplete: true,
  },
  {
    id: 26,
    name: '乔屿',
    company: '漫野户外',
    initials: '乔',
    avatarTone: 'blue',
    source: '网站表单',
    createdAt: '8 月 28 日 13:52',
    createdOn: '2026-08-28T13:52:00+08:00',
    segment: '潜在客户',
    phone: '14200142026',
    contact: 'qiaoyu@manye.outdoor',
    wechat: 'qiaoyu_outdoor',
    address: '成都市武侯区天仁路 388 号',
    notes: '关注渠道客户统一归档和跟进提醒。',
    updatedAt: '8 月 28 日更新',
    ownerId: 'employee-xu',
    infoComplete: true,
  },
  {
    id: 27,
    name: '贺遥',
    company: '瀚文教育',
    initials: '贺',
    avatarTone: 'peach',
    source: 'AI 对话',
    createdAt: '8 月 27 日 15:44',
    createdOn: '2026-08-27T15:44:00+08:00',
    segment: '目标客户',
    phone: '14100141027',
    contact: 'heyao@hanwen.edu',
    wechat: 'heyao_edu',
    address: '西安市雁塔区科技路 66 号',
    notes: '教育机构客户，等待确认员工数量。',
    updatedAt: '8 月 27 日更新',
    ownerId: 'employee-cheng',
    infoComplete: true,
  },
  {
    id: 28,
    name: '魏然',
    company: '森屿环保',
    initials: '魏',
    avatarTone: 'mint',
    source: '手动录入',
    createdAt: '8 月 27 日 10:26',
    createdOn: '2026-08-27T10:26:00+08:00',
    segment: '成交客户',
    phone: '14000140028',
    contact: 'weiran@senyu.eco',
    wechat: 'weiran_eco',
    address: '南昌市红谷滩区丰和中大道 99 号',
    notes: '已完成签约，准备安排客户数据初始化。',
    updatedAt: '8 月 27 日更新',
    ownerId: 'employee-lin',
    infoComplete: true,
  },
  {
    id: 29,
    name: '沈舟',
    company: '禾光食品',
    initials: '沈',
    avatarTone: 'violet',
    source: '批量导入',
    createdAt: '8 月 26 日 16:08',
    createdOn: '2026-08-26T16:08:00+08:00',
    segment: '潜在客户',
    phone: '13900139029',
    contact: 'shenzhou@heguang.food',
    wechat: 'shenzhou_food',
    address: '福州市鼓楼区五四路 158 号',
    notes: '批量导入客户，计划下周首次回访。',
    updatedAt: '8 月 26 日更新',
    ownerId: 'employee-xu',
    infoComplete: true,
  },
  {
    id: 30,
    name: '夏沐',
    company: '知行设计',
    initials: '夏',
    avatarTone: 'amber',
    source: 'API 同步',
    createdAt: '8 月 26 日 09:18',
    createdOn: '2026-08-26T09:18:00+08:00',
    segment: '意向客户',
    phone: '13800138030',
    contact: '',
    wechat: 'xiamu_design',
    address: '昆明市盘龙区白云路 18 号',
    notes: '同步客户资料缺少邮箱，待跟进人补充。',
    updatedAt: '8 月 26 日更新',
    ownerId: 'employee-cheng',
    infoComplete: false,
  },
]

const quickActions: Array<{ label: string; description: string; prompt: string; icon: IconComponent }> = [
  {
    label: '建议跟进',
    description: '生成下一步跟进建议',
    prompt: '请基于当前客户列表，给出建议跟进的客户和下一步动作。',
    icon: Sparkle,
  },
  {
    label: '高意向客户',
    description: '找出需要优先联系的客户',
    prompt: '请从当前客户列表中找出高意向客户，并简要说明判断依据。',
    icon: Funnel,
  },
]

const segmentClassNames: Record<Segment, string> = {
  目标客户: 'target',
  潜在客户: 'potential',
  意向客户: 'intent',
  成交客户: 'won',
  忠实客户: 'loyal',
}

export type CrmWorkbenchProps = Partial<CrmAccessContext> & {
  records?: CustomerRecord[]
}

export function App({
  currentAccount = previewAccounts[0],
  accounts: availableAccounts = previewAccounts,
  records: providedRecords = initialRecords,
}: CrmWorkbenchProps = {}) {
  const [records, setRecords] = useState(providedRecords)
  const [search, setSearch] = useState('')
  const [segmentFilter, setSegmentFilter] = useState('全部层级')
  const [sourceFilter, setSourceFilter] = useState('全部来源')
  const [activeStatFilter, setActiveStatFilter] = useState<StatFilter | null>(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [isAddCustomerOpen, setIsAddCustomerOpen] = useState(false)
  const [detailRecordId, setDetailRecordId] = useState<number | null>(null)
  const [editingRecordId, setEditingRecordId] = useState<number | null>(null)
  const [editDraft, setEditDraft] = useState<CustomerEditDraft | null>(null)
  const [transferRecordId, setTransferRecordId] = useState<number | null>(null)
  const [transferTargetId, setTransferTargetId] = useState('')
  const [newCustomerName, setNewCustomerName] = useState('')
  const [newCompany, setNewCompany] = useState('')
  const [newPhone, setNewPhone] = useState('')
  const [newContact, setNewContact] = useState('')
  const [newWechat, setNewWechat] = useState('')
  const [newAddress, setNewAddress] = useState('')
  const [newNotes, setNewNotes] = useState('')
  const [notice, setNotice] = useState<Notice | null>(null)
  const noticeIdRef = useRef(0)
  const noticeTimerRef = useRef<number | null>(null)
  const [draft, setDraft] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [aiStatus, setAiStatus] = useState<AiConnectionStatus>('checking')
  const [aiError, setAiError] = useState('')
  const [messages, setMessages] = useState<ChatMessage[]>([initialAssistantMessage])

  const showNotice = useCallback((message: string, tone: NoticeTone = 'success') => {
    const id = noticeIdRef.current + 1
    noticeIdRef.current = id

    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current)
    setNotice({ id, message, tone })
    noticeTimerRef.current = window.setTimeout(() => {
      setNotice((current) => current?.id === id ? null : current)
      noticeTimerRef.current = null
    }, tone === 'error' ? 5000 : 3200)
  }, [])

  const dismissNotice = () => {
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current)
      noticeTimerRef.current = null
    }
    setNotice(null)
  }

  useEffect(() => () => {
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current)
  }, [])

  const employeeAccounts = useMemo(
    () => availableAccounts.filter((account) => account.role === 'employee'),
    [availableAccounts],
  )

  const visibleRecords = useMemo(
    () => getVisibleCustomers(records, currentAccount),
    [records, currentAccount],
  )

  const stats = useMemo(
    () => calculateCustomerStats(visibleRecords, previewStatsDate, previewStatsMonth),
    [visibleRecords],
  )

  const statFilteredRecords = useMemo(() => {
    if (activeStatFilter === 'month') return visibleRecords.filter((record) => record.createdOn.startsWith(previewStatsMonth))
    if (activeStatFilter === 'today') return visibleRecords.filter((record) => record.createdOn.startsWith(previewStatsDate))
    if (activeStatFilter === 'incomplete') return visibleRecords.filter((record) => !record.infoComplete)
    return visibleRecords
  }, [visibleRecords, activeStatFilter])

  const filteredRecords = useMemo(() => {
    const query = search.trim().toLowerCase()
    return statFilteredRecords.filter((record) => {
      const matchesQuery = !query || `${record.name}${record.company}${record.contact}${record.phone}${record.wechat}`.toLowerCase().includes(query)
      const matchesSegment = segmentFilter === '全部层级' || record.segment === segmentFilter
      const matchesSource = sourceFilter === '全部来源' || record.source === sourceFilter
      return matchesQuery && matchesSegment && matchesSource
    })
  }, [statFilteredRecords, search, segmentFilter, sourceFilter])

  const insightData = useMemo(() => {
    const createDistribution = (options: string[], getValue: (record: CustomerRecord) => string): DistributionItem[] => options
      .map((label, index) => ({
        label,
        count: filteredRecords.filter((record) => getValue(record) === label).length,
        tone: ['blue', 'violet', 'green', 'orange', 'slate', 'lavender'][index % 6],
      }))
      .filter((item) => item.count > 0)

    return {
      owners: createDistribution(
        employeeAccounts.map((account) => account.name),
        (record) => availableAccounts.find((account) => account.id === record.ownerId)?.name ?? '未分配',
      ),
      sources: createDistribution(sourceOptions.slice(1), (record) => record.source),
      segments: createDistribution(segmentOptions, (record) => record.segment),
    }
  }, [filteredRecords, employeeAccounts, availableAccounts])

  const aiCustomers = useMemo<AiCustomerContext[]>(
    () => filteredRecords.map((record) => ({
      name: record.name,
      company: record.company,
      source: record.source,
      createdAt: record.createdAt,
      segment: record.segment,
      contact: record.contact,
      phone: record.phone,
      wechat: record.wechat,
      address: record.address,
      notes: record.notes,
      updatedAt: record.updatedAt,
      ownerName: availableAccounts.find((account) => account.id === record.ownerId)?.name ?? '未分配',
    })),
    [filteredRecords, availableAccounts],
  )

  const pagination = useMemo(
    () => paginate(filteredRecords, currentPage),
    [filteredRecords, currentPage],
  )

  useEffect(() => {
    let isActive = true
    showNotice('正在检查 AI 服务连接...', 'info')
    getAiHealth()
      .then((health) => {
        if (!isActive) return
        setAiStatus(health.configured ? 'ready' : 'unconfigured')
        if (health.configured) {
          setAiError('')
          showNotice('AI 服务连接成功', 'success')
        } else {
          setAiError('请先配置 AI_API_KEY 和 AI_MODEL')
          showNotice('AI 服务未配置，请联系主项目配置', 'error')
        }
      })
      .catch((error: unknown) => {
        if (!isActive) return
        setAiStatus('error')
        const message = error instanceof AiApiError ? error.message : '无法连接 AI 服务。'
        setAiError(message)
        showNotice(message, 'error')
      })

    return () => {
      isActive = false
    }
  }, [showNotice])

  const transferRecord = useMemo(
    () => visibleRecords.find((record) => record.id === transferRecordId),
    [visibleRecords, transferRecordId],
  )

  const transferTargets = transferRecord
    ? employeeAccounts.filter((account) => account.id !== transferRecord.ownerId)
    : employeeAccounts

  const currentOwner = transferRecord
    ? availableAccounts.find((account) => account.id === transferRecord.ownerId)
    : undefined

  const detailRecord = useMemo(
    () => visibleRecords.find((record) => record.id === detailRecordId),
    [visibleRecords, detailRecordId],
  )

  const editingRecord = useMemo(
    () => visibleRecords.find((record) => record.id === editingRecordId),
    [visibleRecords, editingRecordId],
  )

  const openDetail = (recordId: number) => {
    if (visibleRecords.some((record) => record.id === recordId)) setDetailRecordId(recordId)
  }

  const closeDetail = () => {
    setDetailRecordId(null)
  }

  const openEdit = (recordId: number) => {
    const record = visibleRecords.find((item) => item.id === recordId)
    if (!record) return
    setDetailRecordId(null)
    setEditingRecordId(recordId)
    setEditDraft({
      name: record.name,
      company: record.company,
      phone: record.phone,
      contact: record.contact,
      wechat: record.wechat,
      source: record.source,
      segment: record.segment,
      address: record.address,
      notes: record.notes,
    })
  }

  const closeEdit = () => {
    setEditingRecordId(null)
    setEditDraft(null)
  }

  const updateEditDraft = <K extends keyof CustomerEditDraft>(field: K, value: CustomerEditDraft[K]) => {
    setEditDraft((current) => current ? { ...current, [field]: value } : current)
  }

  const copyPhone = async (phone: string) => {
    const normalizedPhone = phone.trim()
    if (!normalizedPhone) {
      showNotice('当前客户未填写手机号', 'error')
      return
    }

    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard unavailable')
      await navigator.clipboard.writeText(normalizedPhone)
      showNotice('手机号已复制')
    } catch {
      showNotice('复制失败，请手动复制手机号', 'error')
    }
  }

  const updateSegment = (id: number, segment: Segment) => {
    setRecords((current) => current.map((record) => (record.id === id ? { ...record, segment } : record)))
    showNotice('客户层级已更新')
  }

  const toggleStatFilter = (filter: StatFilter) => {
    const nextFilter = activeStatFilter === filter ? null : filter
    setActiveStatFilter(nextFilter)
    setSearch('')
    setSegmentFilter('全部层级')
    setSourceFilter('全部来源')
    setCurrentPage(1)
    if (nextFilter === 'all') {
      showNotice('已打开全部客户分析', 'info')
    } else {
      showNotice(nextFilter ? `已筛选${statFilterLabels[nextFilter]}` : '已返回全部客户', 'info')
    }
  }

  const clearStatFilter = () => {
    setActiveStatFilter(null)
    setCurrentPage(1)
    showNotice('已返回源列表', 'info')
  }

  const resetFilters = () => {
    setSearch('')
    setSegmentFilter('全部层级')
    setSourceFilter('全部来源')
    setActiveStatFilter(null)
    setCurrentPage(1)
    showNotice('筛选条件已重置', 'info')
  }

  const openTransfer = (recordId: number) => {
    const record = visibleRecords.find((item) => item.id === recordId)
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
    if (transferRecordId === null) {
      showNotice('未找到需要转接的客户', 'error')
      return
    }
    if (!transferTargetId) {
      showNotice('请选择转接目标员工', 'error')
      return
    }

    const result = transferCustomer(records, transferRecordId, currentAccount, transferTargetId, availableAccounts)
    if (!result.ok) {
      showNotice(result.reason, 'error')
      return
    }

    const target = availableAccounts.find((account) => account.id === transferTargetId)
    setRecords(result.records)
    closeTransfer()
    showNotice(`${transferRecord?.company ?? '客户'} 已转接给 ${target?.name ?? '员工'}`)
  }

  const handleEditCustomer = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!editingRecord || !editDraft) {
      showNotice('未找到需要编辑的客户', 'error')
      return
    }

    const name = editDraft.name.trim()
    const company = editDraft.company.trim()
    if (!name || !company) {
      showNotice('客户姓名和公司名称不能为空', 'error')
      return
    }

    const updatedRecord: CustomerRecord = {
      ...editingRecord,
      ...editDraft,
      name,
      company,
      initials: name.slice(0, 1),
      phone: editDraft.phone.trim(),
      contact: editDraft.contact.trim(),
      wechat: editDraft.wechat.trim(),
      source: editDraft.source.trim() || '手动录入',
      address: editDraft.address.trim(),
      notes: editDraft.notes.trim(),
      updatedAt: '刚刚更新',
      infoComplete: Boolean(editDraft.phone.trim() && editDraft.contact.trim()),
    }

    setRecords((current) => updateCustomerRecord(current, updatedRecord))
    closeEdit()
    showNotice(`${company} 客户信息已更新`)
  }

  const handleAddCustomer = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const name = newCustomerName.trim()
    const company = newCompany.trim()
    if (!name || !company) {
      showNotice('客户姓名和公司名称不能为空', 'error')
      return
    }

    const ownerId = currentAccount.role === 'employee' ? currentAccount.id : employeeAccounts[0]?.id
    if (!ownerId) {
      showNotice('暂无可分配的员工子账户，客户暂未保存', 'error')
      return
    }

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
      phone: newPhone.trim(),
      contact: newContact.trim(),
      wechat: newWechat.trim(),
      address: newAddress.trim(),
      notes: newNotes.trim(),
      updatedAt: '刚刚更新',
      ownerId,
      infoComplete: Boolean(newPhone.trim() && newContact.trim()),
    }

    setRecords((current) => [newRecord, ...current])
    setNewCustomerName('')
    setNewCompany('')
    setNewPhone('')
    setNewContact('')
    setNewWechat('')
    setNewAddress('')
    setNewNotes('')
    setCurrentPage(1)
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
    showNotice('正在请求 AI 服务...', 'info')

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
      showNotice('AI 回复已生成')
    } catch (error: unknown) {
      const messageText = error instanceof AiApiError ? error.message : 'AI 服务暂时不可用，请稍后重试。'
      setAiError(messageText)
      setAiStatus(error instanceof AiApiError && error.code === 'AI_NOT_CONFIGURED' ? 'unconfigured' : 'error')
      showNotice(messageText, 'error')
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
          <section className="page-intro">
            <h1>{crmPageTitle}</h1>
          </section>

          <section className="stats-grid" aria-label="客户统计">
            <StatCard
              label="全部"
              value={formatNumber(stats.total)}
              trend="当前访问范围汇总"
              icon={UsersThree}
              tone="blue"
              active={activeStatFilter === 'all' || (!activeStatFilter && !search && segmentFilter === '全部层级' && sourceFilter === '全部来源')}
              onClick={() => toggleStatFilter('all')}
            />
            <StatCard
              label="本月新增客户"
              value={formatNumber(stats.newThisMonth)}
              trend="按当前账户范围统计"
              icon={UserPlus}
              tone="violet"
              active={activeStatFilter === 'month'}
              onClick={() => toggleStatFilter('month')}
            />
            <StatCard
              label="今日新增客户"
              value={formatNumber(stats.generatedToday)}
              trend="按添加时间统计"
              icon={IdentificationCard}
              tone="green"
              active={activeStatFilter === 'today'}
              onClick={() => toggleStatFilter('today')}
            />
            <StatCard
              label="待完善资料"
              value={formatNumber(stats.incomplete)}
              trend="需要尽快处理"
              icon={WarningCircle}
              tone="orange"
              warning
              active={activeStatFilter === 'incomplete'}
              onClick={() => toggleStatFilter('incomplete')}
            />
          </section>

          {activeStatFilter && (
            <section className="insights-panel panel" aria-labelledby="insights-title">
              <div className="insights-header">
                <div>
                  <span className="insights-kicker">当前筛选数据</span>
                  <h2 id="insights-title">{statFilterHeadings[activeStatFilter]}分析</h2>
                </div>
                <span className="insights-total">共 {filteredRecords.length} 条客户</span>
              </div>
              <div className="insights-grid">
                <DistributionChart title="客服跟进数量" items={insightData.owners} />
                <DistributionChart title="来源分布" items={insightData.sources} />
                <DistributionChart title="客户层级" items={insightData.segments} />
              </div>
            </section>
          )}

          <div className="workbench-grid">
            <section className="records-panel panel" aria-labelledby="records-title">
              <div className="panel-header records-header">
                <div>
                  <div className="title-with-count">
                    <h2 id="records-title">{activeStatFilter ? `${statFilterHeadings[activeStatFilter]}列表` : '客户信息列表'}</h2>
                    <Badge className="count-badge">{filteredRecords.length} 条</Badge>
                    {activeStatFilter && (
                      <button type="button" className="active-stat-filter" onClick={clearStatFilter} aria-label={`清除${statFilterLabels[activeStatFilter]}筛选`}>
                        {statFilterLabels[activeStatFilter]}
                        <X size={12} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                  <p>{activeStatFilter ? `正在查看${statFilterHeadings[activeStatFilter]}，点击标签可返回源列表` : '客户信息可在列表中筛选、编辑和转接'}</p>
                </div>
                <div className="records-header-actions">
                  <Button
                    appearance="primary"
                    className="primary-action records-add-button"
                    icon={<UserPlus size={17} weight="bold" />}
                    onClick={() => setIsAddCustomerOpen(true)}
                  >
                    新增客户
                  </Button>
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
                    onChange={(event) => {
                      setSearch(event.target.value)
                      setCurrentPage(1)
                    }}
                  />
                </label>
                <label className="select-field">
                  <span>层级</span>
                  <select aria-label="按客户层级筛选" value={segmentFilter} onChange={(event) => {
                    setSegmentFilter(event.target.value)
                    setCurrentPage(1)
                  }}>
                    <option>全部层级</option>
                    {segmentOptions.map((segment) => <option key={segment}>{segment}</option>)}
                  </select>
                </label>
                <label className="select-field source-select">
                  <span>来源</span>
                  <select aria-label="按来源筛选" value={sourceFilter} onChange={(event) => {
                    setSourceFilter(event.target.value)
                    setCurrentPage(1)
                  }}>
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
                <span>客户层级</span>
                <span>跟进人</span>
                <span />
              </div>

              <div className="records-list">
                {pagination.items.map((record) => (
                  <CustomerRow
                    key={record.id}
                    record={record}
                    owner={availableAccounts.find((account) => account.id === record.ownerId) ?? availableAccounts[0] ?? currentAccount}
                    onSegmentChange={updateSegment}
                    onOpen={() => openDetail(record.id)}
                    onEdit={() => openEdit(record.id)}
                    onTransfer={() => openTransfer(record.id)}
                    onCopyPhone={copyPhone}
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
                <span>当前访问范围，共 {pagination.totalItems} 条客户</span>
                <div className="pagination-controls" aria-label="客户列表分页">
                  <span className="pagination-range">
                    {pagination.totalItems === 0 ? '0 条' : `${pagination.startItem}-${pagination.endItem} 条`}
                  </span>
                  <Button
                    appearance="subtle"
                    className="pagination-button"
                    icon={<CaretLeft size={15} />}
                    aria-label="上一页"
                    disabled={pagination.currentPage === 1}
                    onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                  />
                  <span className="pagination-page">第 {pagination.currentPage} / {pagination.totalPages} 页</span>
                  <Button
                    appearance="subtle"
                    className="pagination-button"
                    icon={<CaretRight size={15} />}
                    aria-label="下一页"
                    disabled={pagination.currentPage === pagination.totalPages}
                    onClick={() => setCurrentPage((page) => page + 1)}
                  />
                  <span className="pagination-size">每页 {customerPageSize} 条</span>
                </div>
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

              <div className="chat-composer">
                <div className="composer-box">
                  <div className="quick-module-block" aria-label="快捷模块">
                    <div className="quick-actions">
                      {quickActions.map((action) => {
                        const ActionIcon = action.icon
                        return (
                          <button type="button" className="quick-action" key={action.label} disabled={isSending} onClick={() => { void sendMessage(action.prompt) }}>
                            <span className="quick-icon"><ActionIcon size={15} weight="duotone" aria-hidden="true" /></span>
                            <span><strong>{action.label}</strong><small>{action.description}</small></span>
                            <ArrowUpRight size={13} aria-hidden="true" />
                          </button>
                        )
                      })}
                    </div>
                  </div>
                  <Textarea
                    aria-label="向 AI 信息助手提问"
                    placeholder="随心输入"
                    value={draft}
                    disabled={isSending}
                    onChange={(event) => setDraft(event.target.value)}
                    onKeyDown={handleComposerKeyDown}
                  />
                  <div className="composer-toolbar">
                    <div className="composer-toolbar-end">
                      <span className="composer-model">
                        <span>AI 模型</span>
                        <small>主项目配置</small>
                        <CaretDown size={12} aria-hidden="true" />
                      </span>
                      <button type="button" className="composer-tool-button" aria-label="语音输入" title="由主项目接入" disabled>
                        <Microphone size={15} aria-hidden="true" />
                      </button>
                      <Button appearance="primary" className="send-button" icon={<PaperPlaneTilt size={15} weight="fill" />} aria-label="发送消息" disabled={isSending || !draft.trim()} onClick={() => { void sendMessage() }} />
                    </div>
                  </div>
                </div>
              </div>
            </aside>
          </div>
        </main>

        {notice && (
          <div className={`toast-notification ${notice.tone}`} role={notice.tone === 'error' ? 'alert' : 'status'} aria-live={notice.tone === 'error' ? 'assertive' : 'polite'} aria-atomic="true">
            {notice.tone === 'success' && <CheckCircle size={17} weight="fill" aria-hidden="true" />}
            {notice.tone === 'error' && <WarningCircle size={17} weight="fill" aria-hidden="true" />}
            {notice.tone === 'info' && <Info size={17} weight="fill" aria-hidden="true" />}
            <span>{notice.message}</span>
            <button type="button" className="toast-close" onClick={dismissNotice} aria-label="关闭提示"><X size={14} /></button>
          </div>
        )}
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
                <Field label="手机号">
                  <Input type="tel" value={newPhone} onChange={(event) => setNewPhone(event.target.value)} placeholder="可稍后补充" />
                </Field>
                <Field label="微信号">
                  <Input value={newWechat} onChange={(event) => setNewWechat(event.target.value)} placeholder="可稍后补充" />
                </Field>
                <Field label="邮箱">
                  <Input type="email" value={newContact} onChange={(event) => setNewContact(event.target.value)} placeholder="可稍后补充" />
                </Field>
                <Field label="地址">
                  <Input value={newAddress} onChange={(event) => setNewAddress(event.target.value)} placeholder="可稍后补充" />
                </Field>
                <Field label="备注">
                  <Textarea value={newNotes} onChange={(event) => setNewNotes(event.target.value)} placeholder="补充客户背景或信息来源" />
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

      <Dialog open={Boolean(detailRecord)} onOpenChange={(_, data) => !data.open && closeDetail()}>
        <DialogSurface className="detail-dialog-surface">
          <DialogBody>
            <DialogTitle>客户详细信息</DialogTitle>
            {detailRecord && (
              <DialogContent className="detail-content">
                <div className="detail-summary">
                  <div className={`detail-avatar ${detailRecord.avatarTone}`}>{detailRecord.initials}</div>
                  <div className="detail-summary-copy">
                    <strong>{detailRecord.name}</strong>
                    <span>{detailRecord.company}</span>
                  </div>
                  <span className={`detail-segment ${segmentClassNames[detailRecord.segment]}`}>{detailRecord.segment}</span>
                </div>
                <div className="detail-grid">
                  <DetailField label="客户姓名" value={detailRecord.name} />
                  <DetailField label="公司名称" value={detailRecord.company} />
                  <div className="detail-field">
                    <span>手机号</span>
                    <div className="detail-value-with-action">
                      <strong>{detailRecord.phone || '未填写'}</strong>
                      <Button
                        appearance="subtle"
                        className="detail-copy-button"
                        icon={<Copy size={14} />}
                        aria-label={`复制${detailRecord.name}的手机号`}
                        disabled={!detailRecord.phone}
                        onClick={() => { void copyPhone(detailRecord.phone) }}
                      >
                        复制
                      </Button>
                    </div>
                  </div>
                  <DetailField label="微信号" value={detailRecord.wechat || '未填写'} />
                  <DetailField label="邮箱" value={detailRecord.contact || '未填写'} icon={<EnvelopeSimple size={14} />} />
                  <DetailField label="来源" value={detailRecord.source} icon={<IdentificationCard size={14} />} />
                  <DetailField label="添加时间" value={detailRecord.createdAt} icon={<Clock size={14} />} />
                  <DetailField label="客户层级" value={detailRecord.segment} />
                  <DetailField label="跟进人" value={availableAccounts.find((account) => account.id === detailRecord.ownerId)?.name ?? '未分配'} />
                  <DetailField label="最近更新" value={detailRecord.updatedAt} />
                  <DetailField label="地址" value={detailRecord.address || '未填写'} icon={<MapPin size={14} />} />
                </div>
                <div className="detail-notes">
                  <span>备注</span>
                  <p>{detailRecord.notes || '暂无备注'}</p>
                </div>
              </DialogContent>
            )}
            <DialogActions>
              <Button
                appearance="secondary"
                type="button"
                icon={<PencilSimple size={14} />}
                onClick={() => { if (detailRecord) openEdit(detailRecord.id) }}
              >
                编辑
              </Button>
              <Button appearance="secondary" onClick={closeDetail}>关闭</Button>
            </DialogActions>
          </DialogBody>
        </DialogSurface>
      </Dialog>

      <Dialog open={Boolean(editingRecord && editDraft)} onOpenChange={(_, data) => !data.open && closeEdit()}>
        <DialogSurface className="edit-dialog-surface">
          <form onSubmit={handleEditCustomer}>
            <DialogBody>
              <DialogTitle>编辑客户信息</DialogTitle>
              {editDraft && (
                <DialogContent className="dialog-content edit-dialog-content">
                  <div className="edit-form-grid">
                    <Field label="客户姓名" required>
                      <Input required value={editDraft.name} onChange={(event) => updateEditDraft('name', event.target.value)} />
                    </Field>
                    <Field label="公司名称" required>
                      <Input required value={editDraft.company} onChange={(event) => updateEditDraft('company', event.target.value)} />
                    </Field>
                    <Field label="手机号">
                      <Input type="tel" value={editDraft.phone} onChange={(event) => updateEditDraft('phone', event.target.value)} />
                    </Field>
                    <Field label="微信号">
                      <Input value={editDraft.wechat} onChange={(event) => updateEditDraft('wechat', event.target.value)} />
                    </Field>
                    <Field label="邮箱">
                      <Input type="email" value={editDraft.contact} onChange={(event) => updateEditDraft('contact', event.target.value)} />
                    </Field>
                    <Field label="来源">
                      <select className="dialog-select" value={editDraft.source} onChange={(event) => updateEditDraft('source', event.target.value)}>
                        {sourceOptions.slice(1).map((source) => <option key={source}>{source}</option>)}
                      </select>
                    </Field>
                    <Field label="客户层级">
                      <select className="dialog-select" value={editDraft.segment} onChange={(event) => updateEditDraft('segment', event.target.value as Segment)}>
                        {segmentOptions.map((segment) => <option key={segment}>{segment}</option>)}
                      </select>
                    </Field>
                    <Field label="地址">
                      <Input value={editDraft.address} onChange={(event) => updateEditDraft('address', event.target.value)} />
                    </Field>
                  </div>
                  <Field label="备注">
                    <Textarea value={editDraft.notes} onChange={(event) => updateEditDraft('notes', event.target.value)} />
                  </Field>
                </DialogContent>
              )}
              <DialogActions>
                <Button appearance="secondary" type="button" onClick={closeEdit}>取消</Button>
                <Button appearance="primary" type="submit" disabled={!editDraft?.name.trim() || !editDraft?.company.trim()}>保存修改</Button>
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

function DetailField({ label, value, icon }: { label: string; value: string; icon?: ReactNode }) {
  return (
    <div className="detail-field">
      <span>{icon}{label}</span>
      <strong>{value}</strong>
    </div>
  )
}

function DistributionChart({ title, items }: { title: string; items: DistributionItem[] }) {
  const maxCount = Math.max(...items.map((item) => item.count), 1)
  const total = items.reduce((sum, item) => sum + item.count, 0)

  return (
    <div className="insight-chart">
      <div className="insight-chart-heading">
        <span>{title}</span>
        <strong>{total} 条</strong>
      </div>
      {items.length > 0 ? (
        <div className="insight-items">
          {items.map((item) => (
            <div className="insight-item" key={item.label}>
              <div className="insight-item-label">
                <span>{item.label}</span>
                <span className="insight-item-stats">
                  <strong>{item.count}</strong>
                  <em>{total > 0 ? Math.round((item.count / total) * 100) : 0}%</em>
                </span>
              </div>
              <div className="insight-bar-track" aria-hidden="true">
                <span className={`insight-bar ${item.tone}`} style={{ width: `${Math.max((item.count / maxCount) * 100, 10)}%` }} />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <span className="insight-empty">当前筛选暂无数据</span>
      )}
    </div>
  )
}

function StatCard({
  label,
  value,
  trend,
  icon: Icon,
  tone,
  warning = false,
  active = false,
  onClick,
}: {
  label: string
  value: string
  trend: string
  icon: IconComponent
  tone: string
  warning?: boolean
  active?: boolean
  onClick?: () => void
}) {
  const cardClassName = `stat-card ${tone}${onClick ? ' is-clickable' : ''}${active ? ' is-active' : ''}`
  const cardContent = (
    <>
      <span className="stat-topline">
        <span>{label}</span>
        <span className="stat-icon"><Icon size={18} weight="duotone" aria-hidden="true" /></span>
      </span>
      <strong className="stat-value">{value}</strong>
      <span className={`stat-trend${warning ? ' warning' : ''}`}>
        {warning ? <WarningCircle size={14} weight="fill" aria-hidden="true" /> : <ArrowUpRight size={14} weight="bold" aria-hidden="true" />}
        {trend}
      </span>
    </>
  )

  if (onClick) {
    return <button type="button" className={cardClassName} onClick={onClick} aria-pressed={active}>{cardContent}</button>
  }

  return <article className={cardClassName}>{cardContent}</article>
}

function CustomerRow({
  record,
  owner,
  onSegmentChange,
  onOpen,
  onEdit,
  onTransfer,
  onCopyPhone,
}: {
  record: CustomerRecord
  owner: Account
  onSegmentChange: (id: number, segment: Segment) => void
  onOpen: () => void
  onEdit: () => void
  onTransfer: () => void
  onCopyPhone: (phone: string) => void
}) {
  return (
    <article className="record-row" onClick={onOpen}>
      <div className="record-customer" data-label="客户信息">
        <button type="button" className="record-customer-main" onClick={(event) => { event.stopPropagation(); onOpen() }} aria-label={`查看${record.name}的详细信息`}>
          <div className="record-customer-copy">
            <strong>{record.name}</strong>
            <i aria-hidden="true">/</i>
            <span>{record.company}</span>
          </div>
        </button>
        <div className="record-phone">
          <Phone size={13} aria-hidden="true" />
          <span>{record.phone || '未填写手机号'}</span>
          <button
            type="button"
            className="copy-phone-button"
            aria-label={`复制${record.name}的手机号`}
            disabled={!record.phone}
            onClick={(event) => { event.stopPropagation(); void onCopyPhone(record.phone) }}
          >
            <Copy size={13} aria-hidden="true" />
          </button>
        </div>
      </div>
      <div className="record-source" data-label="来源">
        <span className="source-icon"><IdentificationCard size={14} weight="duotone" aria-hidden="true" /></span>
        <span>{record.source}</span>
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
        <span>{owner.name}</span>
      </div>
      <div className="record-actions" onClick={(event) => event.stopPropagation()}>
        <Button appearance="outline" className="edit-button" icon={<PencilSimple size={14} />} onClick={onEdit}>编辑</Button>
        <Button appearance="outline" className="transfer-button" icon={<ArrowRight size={14} />} onClick={onTransfer}>转接</Button>
      </div>
    </article>
  )
}

export default App
