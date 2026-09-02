import { afterEach, describe, expect, it, vi } from 'vitest'
import { AiApiError, chatWithAi, type AiChatRequest } from './ai'

const request: AiChatRequest = {
  message: '找出当前列表里的高意向客户',
  history: [{ role: 'assistant', content: '可以，我会只查看当前可见客户。' }],
  customers: [
    {
      name: '周宁',
      company: '远山科技',
      source: '网站表单',
      createdAt: '今天 09:42',
      segment: '意向客户',
      contact: 'zhouning@yuanshan.cn',
      updatedAt: '12 分钟前更新',
      ownerName: '林栩',
    },
  ],
  scopeLabel: '当前员工可见客户',
}

describe('AI API client', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('sends the scoped customer context and returns the API reply', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ reply: '当前有 1 位意向客户：远山科技。' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )
    vi.stubGlobal('fetch', fetchMock)

    await expect(chatWithAi(request)).resolves.toBe('当前有 1 位意向客户：远山科技。')

    const [url, options] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('/api/ai/chat')
    expect(options.method).toBe('POST')
    expect(options.headers).toEqual({ 'Content-Type': 'application/json' })
    expect(JSON.parse(String(options.body))).toEqual(request)
  })

  it('exposes a safe, typed error when the AI API is not configured', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ code: 'AI_NOT_CONFIGURED', message: 'AI 服务尚未配置。' }), { status: 503 }),
    ))

    await expect(chatWithAi(request)).rejects.toEqual(
      expect.objectContaining({
        name: 'AiApiError',
        status: 503,
        code: 'AI_NOT_CONFIGURED',
        message: 'AI 服务尚未配置。',
      } satisfies Partial<AiApiError>),
    )
  })
})
