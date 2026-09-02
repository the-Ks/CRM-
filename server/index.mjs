import { createServer } from 'node:http'
import { fileURLToPath } from 'node:url'
import {
  buildProviderPayload,
  extractAssistantReply,
  getProviderEndpoint,
  validateChatRequest,
} from './aiService.mjs'

const maxBodyBytes = 1_000_000
const providerTimeoutMs = 60_000
const defaultBaseUrl = 'https://api.openai.com/v1'

function getConfig() {
  const portValue = Number.parseInt(process.env.AI_PORT || '8787', 10)
  return {
    apiKey: process.env.AI_API_KEY?.trim() || '',
    baseUrl: process.env.AI_BASE_URL?.trim() || defaultBaseUrl,
    model: process.env.AI_MODEL?.trim() || '',
    host: process.env.AI_HOST?.trim() || '127.0.0.1',
    port: Number.isFinite(portValue) ? portValue : 8787,
    corsOrigins: (process.env.CORS_ORIGIN || 'http://localhost:5173')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
  }
}

function providerName(baseUrl) {
  try {
    return new URL(baseUrl).hostname
  } catch {
    return '兼容模型服务'
  }
}

function applyCors(req, res, corsOrigins) {
  const requestOrigin = req.headers.origin
  if (!requestOrigin) return

  if (corsOrigins.includes('*')) {
    res.setHeader('Access-Control-Allow-Origin', '*')
  } else if (corsOrigins.includes(requestOrigin)) {
    res.setHeader('Access-Control-Allow-Origin', requestOrigin)
    res.setHeader('Vary', 'Origin')
  }

  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
}

function sendJson(req, res, status, payload) {
  const config = getConfig()
  const body = JSON.stringify(payload)
  applyCors(req, res, config.corsOrigins)
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  })
  res.end(body)
}

function sendEmpty(req, res, status) {
  applyCors(req, res, getConfig().corsOrigins)
  res.writeHead(status)
  res.end()
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let totalBytes = 0
    let tooLarge = false
    const chunks = []

    req.on('data', (chunk) => {
      if (tooLarge) return
      totalBytes += chunk.length
      if (totalBytes > maxBodyBytes) {
        tooLarge = true
        const error = new Error('请求体过大。')
        error.code = 'REQUEST_TOO_LARGE'
        reject(error)
        req.resume()
        return
      }
      chunks.push(chunk)
    })

    req.on('end', () => {
      if (totalBytes === 0) {
        resolve({})
        return
      }

      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')))
      } catch {
        const error = new Error('请求体必须是有效的 JSON。')
        error.code = 'INVALID_JSON'
        reject(error)
      }
    })

    req.on('error', reject)
  })
}

async function readProviderPayload(response) {
  const text = await response.text()
  try {
    return JSON.parse(text)
  } catch {
    return { error: { message: text.slice(0, 300) } }
  }
}

function providerErrorMessage(status) {
  if (status === 401 || status === 403) return 'AI 密钥无效或没有模型服务权限。'
  if (status === 429) return 'AI 服务当前请求过多，请稍后重试。'
  return '模型服务返回错误，请检查 AI 地址、模型和密钥配置。'
}

async function handleHealth(req, res) {
  const config = getConfig()
  sendJson(req, res, 200, {
    ok: true,
    configured: Boolean(config.apiKey && config.model),
    model: config.model || undefined,
    provider: providerName(config.baseUrl),
  })
}

async function handleChat(req, res) {
  let body
  try {
    body = await readJsonBody(req)
  } catch (error) {
    const code = error.code === 'REQUEST_TOO_LARGE' ? error.code : 'INVALID_JSON'
    const status = code === 'REQUEST_TOO_LARGE' ? 413 : 400
    sendJson(req, res, status, { ok: false, code, message: error.message })
    return
  }

  const validation = validateChatRequest(body)
  if (!validation.ok) {
    sendJson(req, res, 400, { ok: false, code: validation.error.code, message: validation.error.message })
    return
  }

  const config = getConfig()
  if (!config.apiKey || !config.model) {
    sendJson(req, res, 503, {
      ok: false,
      code: 'AI_NOT_CONFIGURED',
      message: 'AI 服务尚未配置，请设置 AI_API_KEY 和 AI_MODEL。',
    })
    return
  }

  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), providerTimeoutMs)

  try {
    const response = await fetch(getProviderEndpoint(config.baseUrl), {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(buildProviderPayload(validation.value, config.model)),
      signal: controller.signal,
    })
    const payload = await readProviderPayload(response)

    if (!response.ok) {
      sendJson(req, res, 502, { ok: false, code: 'AI_PROVIDER_ERROR', message: providerErrorMessage(response.status) })
      return
    }

    const reply = extractAssistantReply(payload)
    if (!reply) {
      sendJson(req, res, 502, { ok: false, code: 'AI_EMPTY_REPLY', message: 'AI 服务返回了空内容，请稍后重试。' })
      return
    }

    sendJson(req, res, 200, { ok: true, reply })
  } catch (error) {
    const code = error.name === 'AbortError' ? 'AI_PROVIDER_TIMEOUT' : 'AI_PROVIDER_UNREACHABLE'
    const message = error.name === 'AbortError'
      ? '模型服务请求超时，请稍后重试。'
      : '无法连接模型服务，请检查 AI_BASE_URL 配置。'
    sendJson(req, res, 502, { ok: false, code, message })
  } finally {
    clearTimeout(timeoutId)
  }
}

async function handleRequest(req, res) {
  const requestUrl = new URL(req.url || '/', 'http://localhost')

  if (req.method === 'OPTIONS') {
    sendEmpty(req, res, 204)
    return
  }

  if (req.method === 'GET' && requestUrl.pathname === '/api/ai/health') {
    await handleHealth(req, res)
    return
  }

  if (req.method === 'POST' && requestUrl.pathname === '/api/ai/chat') {
    await handleChat(req, res)
    return
  }

  sendJson(req, res, 404, { ok: false, code: 'NOT_FOUND', message: 'AI API 路径不存在。' })
}

function startServer() {
  const config = getConfig()
  const server = createServer((req, res) => {
    handleRequest(req, res).catch(() => {
      if (!res.headersSent) sendJson(req, res, 500, { ok: false, code: 'INTERNAL_ERROR', message: 'AI 服务内部错误。' })
    })
  })

  server.listen(config.port, config.host, () => {
    console.log(`CRM AI API listening on http://${config.host}:${config.port}`)
    console.log(`Provider: ${providerName(config.baseUrl)} · model: ${config.model || '未配置'}`)
  })

  const shutdown = () => server.close(() => process.exit(0))
  process.once('SIGINT', shutdown)
  process.once('SIGTERM', shutdown)
}

if (process.argv[1] && fileURLToPath(import.meta.url) === fileURLToPath(`file://${process.argv[1].replaceAll('\\', '/')}`)) {
  startServer()
}
