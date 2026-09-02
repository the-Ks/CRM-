# CRM 客户信息管理子工具

面向主项目嵌入的 CRM 客户信息管理前端子工具。

当前版本提供一个可运行的信息管理工作台，包含：

- 总客户数、本月新增客户、今日生成信息、待完善资料等统计
- 客户信息列表，以及客户来源、生成时间、客户层级
- 目标客户、潜在客户、意向客户、成交客户、忠实客户五级层级选择
- 搜索、来源筛选、层级筛选和重置操作
- 新增客户弹窗
- AI 信息助手对话区和快捷模块，并通过独立 API 请求真实模型服务
- 高级管理员与员工子账户的客户可见范围
- 客户跟进人展示与员工间转接客户

当前业务数据和账户身份仍使用前端演示状态，右侧的账户选择仅用于本地验收；AI 已拆为独立 Node API 服务，使用环境变量连接 OpenAI-compatible Chat Completions 服务。

## 技术栈

- React 19
- TypeScript
- Vite
- Fluent UI React Components
- Phosphor Icons
- Vitest

## 本地开发

```bash
npm install
npm run dev
```

另开一个终端启动 AI API：

```bash
Copy-Item .env.example .env
# 编辑 .env，填写 AI_API_KEY、AI_BASE_URL、AI_MODEL
npm run dev:api
```

前端开发服务器会把 `/api` 请求代理到 `http://127.0.0.1:8787`。API 可单独运行，健康检查地址为 `GET /api/ai/health`，对话地址为 `POST /api/ai/chat`。

## 验证命令

```bash
npm run lint
npm run build
npm test
```

## 项目结构

```text
src/
  App.tsx       客户信息工作台与本地交互
  api/ai.ts     AI API 客户端和请求类型
  App.css       页面视觉样式和响应式规则
  index.css     全局重置与基础可访问性样式
  main.tsx      应用入口
server/
  index.mjs     独立 AI API HTTP 服务
  aiService.mjs 请求校验、上下文提示词和模型响应解析
```

源码交接说明见 [HANDOFF.md](./HANDOFF.md)。

## 主项目接入边界

- 主项目负责登录态和账户角色。
- 主项目负责客户数据持久化与接口权限校验。
- 本子工具自带独立 AI API，负责将当前可见客户上下文发送到配置的模型服务；主项目嵌入时可以直接使用该 API，也可以替换 `VITE_AI_API_URL` 指向自己的兼容接口。
- 本子工具仍不负责正式登录和客户数据持久化；前端只发送当前页面已过滤的客户上下文，生产环境必须由主项目后端再次执行权限校验。
