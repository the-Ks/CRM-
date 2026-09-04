# CRM 客户信息管理子工具：架构说明

## 产品概览

这是一个面向主项目嵌入的 React + Vite + TypeScript CRM 客户信息管理前端子工具。当前范围只包含客户信息展示、筛选、统计、资料编辑、客户转接和 AI 信息助手，不包含登录、账户管理、客户数据库、销售漏斗、任务流、报表或审批流程。

项目也提供一个可独立启动的 Node.js AI API 服务，用于把当前页面允许展示的客户上下文发送给 OpenAI-compatible Chat Completions 服务。

关键假设：

- 正式运行时，主项目负责登录态、当前账户、客户数据持久化和后端权限校验。
- `App` 的 `CrmWorkbenchProps` 是嵌入边界，主项目传入 `currentAccount`、`accounts` 和 `records`。
- 不传入 props 时，前端使用 `src/App.tsx` 中的演示账户和 30 条演示客户数据，仅用于本地预览。

## 组件与数据流

| 组件 | 位置 | 职责 |
| --- | --- | --- |
| CRM 工作台 | `src/App.tsx` | 统计卡片、客户列表、分页、详情、编辑、转接、通知和 AI 对话交互 |
| 领域访问规则 | `src/domain/customerAccess.ts` | 客户可见范围、统计计算、转接授权和客户资料更新的纯函数 |
| 分页规则 | `src/domain/pagination.ts` | 每页 10 条、页码校正和范围计算 |
| AI 前端客户端 | `src/api/ai.ts` | 请求 `/api/ai/health`、`/api/ai/chat`，处理超时和结构化错误 |
| AI HTTP 服务 | `server/index.mjs` | JSON 请求、CORS、配置读取、模型请求和错误映射 |
| AI 请求契约 | `server/aiService.mjs` | 输入校验、长度限制、提示词构造和模型响应解析 |
| 上游模型服务 | 由 `AI_BASE_URL` 指定 | 提供 OpenAI-compatible Chat Completions 接口 |

浏览器页面的主要处理顺序是：

1. 从 props 或演示数据获得账户和客户记录。
2. `getVisibleCustomers(records, currentAccount)` 先按账户角色计算可见范围。
3. 在可见范围内计算统计卡片、统计视图、关键词/来源/层级筛选和分页。
4. 客户编辑、层级更新和转接目前写入 React 内存状态；刷新页面会恢复初始数据。
5. AI 请求只从当前页面过滤后的客户列表构造 `AiCustomerContext`，再通过前端 API 客户端发送到独立 API 服务。

## 认证与信任边界

当前项目没有自己的登录、Session、JWT、数据库或服务端账户解析。`currentAccount` 来自组件 props，在本地预览时使用默认高级管理员。

正式嵌入时存在以下边界：

1. **主项目后端 → 浏览器 / `App` props**：主项目应根据已认证用户生成合法的账户和客户数据；浏览器中的 props 不是安全边界。
2. **浏览器 → AI API**：浏览器提交 `message`、`history`、当前页面可见客户上下文和 `scopeLabel`。AI API 会校验格式和长度，但当前没有主项目登录态校验。
3. **AI API → 模型服务**：API 服务端读取 `AI_API_KEY`，通过 `Authorization: Bearer` 调用上游模型；密钥不进入前端构建产物。
4. **模型服务 → AI API → 浏览器**：只接受文本回复，API 映射为 `{ ok: true, reply }`；模型没有修改客户数据的工具或权限。

## 已知风险与前置假设

- **服务端权限需要由主项目补齐**：`server/index.mjs` 目前没有登录态或账户授权中间件；`scopeLabel` 和 `customers` 来自浏览器请求，不能作为生产权限依据。嵌入主项目时，后端必须重新按当前账户查询和校验客户上下文。
- **客户数据是内存状态**：`src/App.tsx` 的新增、编辑、层级修改和转接不会持久化；正式接入需要由主项目 API 承担写入和并发处理。
- **部分写操作没有后端授权契约**：`updateCustomerRecord` 和层级更新是前端纯函数/本地状态操作，当前只有转接规则在 `customerAccess.ts` 中集中校验；主项目必须为新增、编辑和层级修改定义服务端权限。
- **AI 服务没有内置限流、审计和配额**：当前有请求体、消息、历史和客户条数限制，但没有按用户/来源限流、调用审计或费用控制，生产部署需要由主项目网关或 API 服务补齐。
- **CORS 不是认证机制**：`CORS_ORIGIN` 只限制浏览器跨域响应来源，不能替代登录校验或服务端授权。

## 明确不包含的能力

- 无独立登录、账户切换、账户管理和权限设置入口。
- 无客户数据库、持久化 API、导入导出流程或审计日志。
- 无销售漏斗、任务、提醒、审批和营销自动化。
- 无 AI 工具调用、自动写回客户资料或后台定时 AI 任务。
- 无邮件发送、定时任务和公开 SEO 页面，因此不产生 `emails.md`、`cron.md` 或 `seo.md`。

## 相关文档

- [流程说明](flows.md)：页面、写操作、转接和 AI 请求的运行路径。
- [权限说明](permissions.md)：角色、资源和授权边界矩阵。
- [配置与密钥](variables.md)：环境变量、作用域和上线检查。
- [测试覆盖图](tests.md)：已有测试、建议测试和覆盖缺口。
- [AI 自动化说明](automation.md)：AI 助手的触发、输入、输出和硬性边界。
- [市场包说明](marketplace.md)：Mini App v2 清单、Panel bundle 和上传验收。
- [项目交接说明](../HANDOFF.md)：面向对接人的启动、接入和交付清单。
- [项目 README](../README.md)：快速启动和项目概览。
