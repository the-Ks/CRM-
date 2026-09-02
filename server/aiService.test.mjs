import { describe, expect, it } from 'vitest'
import {
  buildProviderPayload,
  extractAssistantReply,
  validateChatRequest,
} from './aiService.mjs'

describe('AI service contract', () => {
  it('rejects an empty message before calling a model provider', () => {
    const result = validateChatRequest({ message: '   ', history: [], customers: [] })

    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error.code).toBe('INVALID_MESSAGE')
  })

  it('builds a scoped provider request with customer records as data', () => {
    const result = validateChatRequest({
      message: '生成列表摘要',
      history: [{ role: 'assistant', content: '好的。' }],
      customers: [{
        name: '周宁',
        company: '远山科技',
        source: '网站表单',
        createdAt: '今天 09:42',
        segment: '意向客户',
        contact: 'zhouning@yuanshan.cn',
        updatedAt: '12 分钟前更新',
        ownerName: '林栩',
      }],
      scopeLabel: '当前员工可见客户',
    })

    expect(result.ok).toBe(true)
    if (!result.ok) return

    const payload = buildProviderPayload(result.value, 'test-model')
    expect(payload.model).toBe('test-model')
    expect(payload.messages.at(-1)).toEqual({ role: 'user', content: '生成列表摘要' })
    expect(payload.messages[0].content).toContain('当前员工可见客户')
    expect(payload.messages[0].content).toContain('远山科技')
  })

  it('extracts text from a standard chat completion response', () => {
    expect(extractAssistantReply({ choices: [{ message: { content: '客户摘要已生成。' } }] })).toBe('客户摘要已生成。')
    expect(extractAssistantReply({ choices: [{ message: { content: [{ type: 'text', text: '客户摘要已生成。' }] } }] })).toBe('客户摘要已生成。')
  })
})
