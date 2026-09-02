# CRM 客户信息管理子工具交接说明

## 交付范围

本项目只负责客户信息管理子工具，并包含可独立运行的 AI API 服务；不负责主项目接入、登录系统或客户数据库服务。

已实现的功能：

- 客户总数、本月新增、今日生成信息、待完善资料统计
- 客户信息列表
- 客户来源和生成时间展示
- 目标客户、潜在客户、意向客户、成交客户、忠实客户五级层级
- 客户层级下拉修改
- 跟进人展示
- 高级管理员查看全部客户
- 员工子账户只查看本人跟进的客户
- 员工把自己的客户转给其他员工
- 高级管理员把任意客户转给员工
- AI 对话区和快捷模块，前端通过独立 API 请求真实模型服务
- AI API 的请求校验、客户上下文提示词、模型响应解析、健康检查和错误返回

## 本地验证

在 `D:\work\CRM` 执行：

```bash
npm install
npm run dev
```

启动真实 AI API（另开终端）：

```bash
Copy-Item .env.example .env
# 编辑 .env，填写 AI_API_KEY、AI_BASE_URL、AI_MODEL
npm run dev:api
```

前端默认通过 Vite 代理访问 `http://127.0.0.1:8787`。API 也可以单独启动：

- `GET /api/ai/health`：检查 API 是否已配置模型和密钥
- `POST /api/ai/chat`：接收 `message`、`history`、`customers`、`scopeLabel`，返回 `{ "reply": "..." }`

`AI_BASE_URL` 使用 OpenAI-compatible Chat Completions 服务的基础地址，例如 `https://api.openai.com/v1`；`AI_MODEL` 填对应平台的模型名称。API 密钥只在服务端读取，不会进入前端代码或仓库。

也可以直接用 PowerShell 验证接口：

```powershell
$body = @{
  message = '生成当前客户列表摘要'
  history = @()
  customers = @()
  scopeLabel = '当前账户可见客户'
} | ConvertTo-Json -Depth 5
Invoke-RestMethod http://127.0.0.1:8787/api/ai/chat -Method Post -ContentType 'application/json' -Body $body
```

验证权限：

1. 打开页面中的“演示账户”选择器。
2. 选择“顾岚 · 高级管理员”，列表显示全部演示客户。
3. 选择任意员工子账户，列表只显示该员工跟进的客户。
4. 点击列表中的“转接”，选择其他员工并确认。
5. 切换账户后，客户列表和顶部统计会按照当前账户重新计算。

## 验证命令

```bash
npm test
npm run lint
npm run build
```

## 代码入口

- `src/App.tsx`：客户信息工作台和界面交互
- `src/api/ai.ts`：前端 AI API 客户端
- `src/App.css`：页面样式和响应式布局
- `src/domain/customerAccess.ts`：客户可见范围、转接权限和统计规则
- `src/domain/customerAccess.test.ts`：权限和统计行为测试
- `server/index.mjs`：独立 AI API HTTP 服务
- `server/aiService.mjs`：AI 请求契约和模型响应处理
- `server/aiService.test.mjs`：AI API 服务契约测试

## 当前限制

演示数据、演示账户仍为前端本地状态，刷新页面后恢复初始数据。AI 不再使用本地假回复；未配置 `.env` 时接口会明确返回未配置错误。正式系统仍需由主项目提供登录态、客户数据持久化，并在服务端重新校验当前账户能看到哪些客户，不能仅信任浏览器传入的上下文。
