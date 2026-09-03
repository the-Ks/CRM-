import type { Segment } from '../domain/customerAccess'

export type AiChatMessage = {
  role: 'assistant' | 'user'
  content: string
}

export type AiCustomerContext = {
  name: string
  company: string
  source: string
  createdAt: string
  segment: Segment
  contact: string
  phone?: string
  wechat?: string
  address?: string
  notes?: string
  updatedAt: string
  ownerName: string
}

export type AiChatRequest = {
  message: string
  history: AiChatMessage[]
  customers: AiCustomerContext[]
  scopeLabel: string
}

export type AiHealth = {
  ok: boolean
  configured: boolean
  model?: string
  provider?: string
}

export class AiApiError extends Error {
  readonly status: number
  readonly code: string

  constructor(message: string, status: number, code = 'AI_API_ERROR') {
    super(message)
    this.name = 'AiApiError'
    this.status = status
    this.code = code
  }
}

const apiBaseUrl = (import.meta.env.VITE_AI_API_URL ?? '').replace(/\/+$/, '')
const requestTimeoutMs = 60_000

function getApiUrl(path: string) {
  return `${apiBaseUrl}${path}`
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const controller = new AbortController()
  const timeoutId = globalThis.setTimeout(() => controller.abort(), requestTimeoutMs)

  try {
    const response = await fetch(getApiUrl(path), {
      ...init,
      signal: controller.signal,
    })
    const payload = await response.json().catch(() => ({})) as { message?: string; code?: string }

    if (!response.ok) {
      throw new AiApiError(
        payload.message || 'AI 服务暂时不可用，请稍后重试。',
        response.status,
        payload.code,
      )
    }

    return payload as T
  } catch (error) {
    if (error instanceof AiApiError) throw error
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new AiApiError('AI 请求超时，请稍后重试。', 408, 'AI_REQUEST_TIMEOUT')
    }
    throw new AiApiError('无法连接 AI 服务，请检查接口服务是否已启动。', 0, 'AI_NETWORK_ERROR')
  } finally {
    globalThis.clearTimeout(timeoutId)
  }
}

export async function getAiHealth(): Promise<AiHealth> {
  return requestJson<AiHealth>('/api/ai/health')
}

export async function chatWithAi(request: AiChatRequest): Promise<string> {
  const payload = await requestJson<{ reply?: string }>('/api/ai/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
  })

  if (!payload.reply?.trim()) {
    throw new AiApiError('AI 服务返回了空内容，请稍后重试。', 502, 'AI_EMPTY_REPLY')
  }

  return payload.reply.trim()
}
