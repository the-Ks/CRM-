# CRM 客户信息管理子工具：配置与密钥

所有变量示例见项目根目录 `.env.example`。真实 `.env` 被 `.gitignore` 排除，不能提交到仓库。

## 环境变量

| 名称 | 使用位置 | 作用域 | 来源/轮换 | 风险 |
| --- | --- | --- | --- | --- |
| `AI_API_KEY` | `server/index.mjs` | 仅服务端 | 模型服务控制台；按提供方策略轮换 | 高：模型调用凭证 |
| `AI_BASE_URL` | `server/index.mjs` | 仅服务端 | 部署配置；更换模型提供方时更新 | 中：决定外发数据的目标服务 |
| `AI_MODEL` | `server/index.mjs` | 仅服务端 | 模型服务配置 | 中：影响模型能力和费用 |
| `AI_HOST` | `server/index.mjs` | 仅服务端 | 部署配置，默认 `127.0.0.1` | 低：监听地址 |
| `AI_PORT` | `server/index.mjs` | 仅服务端 | 部署配置，默认 `8787` | 低：监听端口 |
| `CORS_ORIGIN` | `server/index.mjs` | 仅服务端 | 部署配置；只列允许的前端来源 | 中：错误配置会扩大浏览器跨域面 |
| `VITE_AI_API_URL` | `src/api/ai.ts` | 前端构建时可见 | 非同源部署时配置 API 地址 | 低：不能放任何密钥 |

`VITE_` 前缀变量会进入浏览器构建结果，因此绝不能把 `AI_API_KEY` 或其他凭证写入其中。当前代码只在 Node API 服务端读取 `AI_API_KEY`。

## 本地启动配置

```powershell
Copy-Item .env.example .env
# 编辑 .env，填写 AI_API_KEY、AI_BASE_URL、AI_MODEL
npm run dev:api
```

前端同源开发时，Vite 将 `/api` 代理到 `http://127.0.0.1:8787`；若 API 与前端不在同源，再配置 `VITE_AI_API_URL`，并同步配置 `CORS_ORIGIN`。

## 上线前检查

- 使用部署平台的服务端密钥管理，不把真实 `.env`、密钥或日志提交到 Git。
- 确认 `AI_BASE_URL` 是预期的模型服务地址，并评估客户手机号、邮箱、地址和备注是否允许发送给该服务。
- 仅允许实际前端域名出现在 `CORS_ORIGIN`，不要把 CORS 当作身份认证。
- 由主项目后端重新过滤客户上下文和校验账户权限，不信任浏览器提交的 `customers`、`scopeLabel` 或账户字段。
- 在网关或 API 服务增加用户级限流、配额、审计和异常告警；当前独立 API 未内置这些能力。
- 验证上游模型权限、超时策略、费用上限和密钥轮换流程。
- 检查前端构建产物，确认没有凭证和客户真实数据被打包进去。
