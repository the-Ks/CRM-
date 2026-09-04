# CRM 客户信息管理子工具交接说明

## 交付范围

本项目只负责客户信息管理子工具，并包含可独立运行的 AI API 服务；不负责主项目接入、登录系统或客户数据库服务。账户身份和权限由主项目负责，本子工具不提供账户入口。

已实现的功能：

- “全部”、本月新增客户、今日新增客户、待完善资料统计
- 点击四张统计卡片后显示对应客户列表；“全部”也会打开全部客户分析视图
- 分析视图独占列表与 AI 面板上方一整行，展示客服跟进数量、来源分布和客户层级，含数量及占比
- 客户信息列表
- 客户列表分页，每页展示 10 条记录
- 列表单页展示 10 条，列表区域内部展示约 5 条并隐藏滚动条
- 客户来源展示
- 客户详情查看，详情中保留添加时间、手机号一键复制和客户资料编辑
- 目标客户、潜在客户、意向客户、成交客户、忠实客户五级层级
- 客户层级下拉修改
- 跟进人展示
- `UserRole`、`Account`、`CrmAccessContext` 账户访问接口
- 高级管理员查看全部客户的权限规则
- 员工子账户只查看本人跟进客户的权限规则
- 员工把自己的客户转给其他员工的权限规则
- 高级管理员把任意客户转给员工的权限规则
- AI 对话区和快捷模块，前端通过独立 API 请求真实模型服务
- AI API 的请求校验、客户上下文提示词、模型响应解析、健康检查和错误返回
- AI 对话区右下角轻提示，反馈网络、保存、转接、复制和 AI 请求结果
- 按扩展市场 Mini App v2 格式生成 `.yapp` 的可重复打包脚本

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

生成扩展市场上传包：

```powershell
npm run package:marketplace
```

默认产物为 `release/crm.customer-management-1.0.0.yapp`。该包根目录直接包含 `manifest.json` 和 `marketplace.json`，Panel 位于 `panels/crm-customer-management-panel.panel/`，并包含 `.napp/bundle.json` 与真实 SHA-256 checksums。`release/` 只用于本地产物，已加入 `.gitignore`。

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

账户接入说明：

1. 页面不展示账户切换器，也不提供账户管理或权限设置入口。
2. 主项目挂载组件时传入 `CrmWorkbenchProps` 的 `currentAccount`、`accounts` 和 `records`。
3. `currentAccount.role` 使用 `admin` 表示高级管理员，使用 `employee` 表示员工子账户。
4. 主项目后端负责最终的客户数据过滤、账户校验和转接授权；前端权限规则仅用于界面范围和交互判断。

示例接口形态：

```tsx
<App
  currentAccount={currentAccount}
  accounts={accounts}
  records={visibleOrAuthorizedRecords}
/>
```

## 交接文档索引

更完整的审查和对接资料位于 `documentation/`：

- `architecture.md`：组件、数据流、信任边界和已知风险
- `flows.md`：页面加载、统计分析、编辑、新增、转接和 AI 流程
- `permissions.md`：高级管理员/员工子账户权限矩阵及主项目责任
- `variables.md`：AI 配置、密钥范围和上线检查
- `tests.md`：现有测试、建议测试和覆盖缺口
- `automation.md`：AI 助手的输入、输出、调用 API 和硬性边界
- `marketplace.md`：市场包目录、清单、生成和上传验收说明

界面预览图位于 `docs/screenshots/crm-dashboard-overview.png`，README 已引用该图片。

## 验证命令

```bash
npm test
npm run lint
npm run build
```

## 代码入口

- `src/App.tsx`：客户信息工作台和界面交互
- `src/App.tsx`：同时导出 `CrmWorkbenchProps` 接入类型
- `src/api/ai.ts`：前端 AI API 客户端
- `src/App.css`：页面样式和响应式布局
- `src/domain/customerAccess.ts`：账户接口、客户可见范围、转接权限和统计规则
- `src/domain/customerAccess.test.ts`：权限和统计行为测试
- `server/index.mjs`：独立 AI API HTTP 服务
- `server/aiService.mjs`：AI 请求契约和模型响应处理
- `server/aiService.test.mjs`：AI API 服务契约测试
- `documentation/`：面向审核和主项目对接人的交接资料
- `scripts/package-marketplace.ps1`：构建并生成 Mini App v2 `.yapp` 包

## 当前限制

本地预览使用演示数据和默认高级管理员上下文，不展示账户切换入口，刷新页面后恢复初始数据。正式系统需要由主项目通过 `CrmWorkbenchProps` 注入当前账户、账户列表和客户数据，并在服务端重新校验当前账户能看到哪些客户，不能仅信任浏览器传入的上下文。AI 不再使用本地假回复；未配置 `.env` 时接口会明确返回未配置错误。
