# CRM 客户信息管理子工具

面向主项目嵌入的 CRM 客户信息管理前端子工具。

当前版本提供一个可运行的信息管理工作台，包含：

- 总客户数、本月新增客户、今日新增客户、待完善资料等统计
- 客户信息列表，以及客户来源、客户层级
- 客户列表分页，每页展示 10 条记录
- 客户详情查看，包含添加时间、手机号一键复制、资料编辑
- 目标客户、潜在客户、意向客户、成交客户、忠实客户五级层级选择
- 搜索、来源筛选、层级筛选和重置操作
- 新增客户弹窗
- AI 信息助手对话区和快捷模块，并通过独立 API 请求真实模型服务
- 高级管理员与员工子账户的客户可见范围
- 客户跟进人展示与员工间转接客户

## 界面预览

![CRM客户管理工作台](docs/screenshots/crm-dashboard-overview.png)

工作台以客户统计、客户信息列表和 AI 信息助手为核心区域；点击统计卡片后，会在列表上方展示对应客户范围的跟进人、来源和客户层级分析。

当前本地预览使用演示数据和默认高级管理员上下文，不提供账户切换入口。正式接入时由主项目注入账户访问上下文和客户数据；AI 已拆为独立 Node API 服务，使用环境变量连接 OpenAI-compatible Chat Completions 服务。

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

## 生成市场 App 包

按照扩展市场 Mini App v2 格式生成可上传的 `.yapp` 包：

```powershell
npm run package:marketplace
```

产物默认写入 `release/crm.customer-management-1.0.0.yapp`。脚本会先构建前端，再生成根目录 `manifest.json`、`marketplace.json`、Panel 入口和 `.napp` 的 bundle/checksums 元数据；`release/` 已被 Git 忽略。正式发布前仍应使用目标桌面仓库提供的 `napp validate-publish` 和实际安装启动链路复验。

## 验证命令

```bash
npm run lint
npm run build
npm test
```

## 项目结构

```text
src/
  App.tsx       客户信息工作台与主项目接入 props
  api/ai.ts     AI API 客户端和请求类型
  App.css       页面视觉样式和响应式规则
  index.css     全局重置与基础可访问性样式
  main.tsx      应用入口
server/
  index.mjs     独立 AI API HTTP 服务
  aiService.mjs 请求校验、上下文提示词和模型响应解析
```

源码交接说明见 [HANDOFF.md](./HANDOFF.md)。

市场包制作和上传说明见 [市场包说明](./documentation/marketplace.md)。

## 主项目接入边界

- 主项目负责登录态、账户角色、客户数据持久化与正式权限校验。
- 本子工具不提供账户切换、账户管理或权限设置入口。
- `src/domain/customerAccess.ts` 保留 `UserRole`、`Account` 和 `CrmAccessContext` 类型：`admin` 表示高级管理员，`employee` 表示员工子账户；客户可见范围和转接规则也集中在该文件。
- `App` 预留 `CrmWorkbenchProps`，嵌入时传入 `currentAccount`、`accounts` 和 `records`；不传参数时仅使用本地默认高级管理员演示数据。
- 本子工具自带独立 AI API，负责将当前可见客户上下文发送到配置的模型服务；主项目嵌入时可以直接使用该 API，也可以替换 `VITE_AI_API_URL` 指向自己的兼容接口。
- 本子工具仍不负责正式登录和客户数据持久化；前端只发送当前页面已过滤的客户上下文，生产环境必须由主项目后端再次按账户权限过滤和校验，不能仅信任浏览器传入的上下文。
