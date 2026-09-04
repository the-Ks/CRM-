# CRM 客户信息管理子工具：测试覆盖图

## 已有覆盖

当前测试命令为 `npm test`，现有 5 个测试文件、13 个测试用例。测试覆盖纯函数和 AI 契约；目前没有 React DOM 端到端测试。

| 用例 | 规则与预期（含拒绝情况） | 证据 | 状态 |
| --- | --- | --- | --- |
| 客户可见范围 | 高级管理员看到全部；员工只看到自己跟进客户 | `src/domain/customerAccess.test.ts` → `getVisibleCustomers` | existing |
| 员工转接 | 员工可以转接自己的客户，但转接他人客户必须拒绝 | `src/domain/customerAccess.test.ts` → `transferCustomer` | existing |
| 管理员转接 | 高级管理员可以把客户转给员工 | `src/domain/customerAccess.test.ts` → `transferCustomer` | existing |
| 转接目标约束 | 目标账户必须为员工且不能是当前跟进人 | `src/domain/customerAccess.ts`，部分由 `customerAccess.test.ts` 覆盖 | existing/partial |
| 统计范围 | 总数、本月、今日、待完善资料均按传入账户可见范围计算 | `src/domain/customerAccess.test.ts` → `calculateCustomerStats` | existing |
| 编辑保留字段 | 编辑后保留客户归属和添加时间 | `src/domain/customerAccess.test.ts` → `updateCustomerRecord` | existing |
| 列表分页 | 每页最多 10 条，最后一页和非法页码安全校正 | `src/domain/pagination.test.ts` | existing |
| 页面标题 | 页面标题固定为 `CRM客户管理` | `src/domain/pageCopy.test.ts` | existing |
| AI 输入校验 | 空消息被拒绝，历史/客户上下文限制由 API 契约处理 | `server/aiService.test.mjs` | existing/partial |
| AI 上下文提示词 | 当前范围标签和客户数据进入 system prompt，模型请求带指定模型 | `server/aiService.test.mjs` | existing |
| AI 回复解析 | 支持标准字符串和文本数组形式的 Chat Completion 回复 | `server/aiService.test.mjs` | existing |
| AI 前端客户端 | 发送当前上下文、映射未配置错误 | `src/api/ai.test.ts` | existing |

已执行并通过的本地门禁：`npm test`、`npm run lint`、`npm run build`。仓库当前没有 CI 工作流，因此这些命令尚未配置为远程合并门禁。

## 建议补充的测试

| 用例 | 规则与预期（含拒绝情况） | 证据 | 类型 | 状态 |
| --- | --- | --- | --- | --- |
| 统计卡片交互 | 点击四张卡片切换列表标题和分析区；重复点击、标签和重置可返回源列表 | `src/App.tsx` 统计卡片与 `activeStatFilter` | automated UI | proposed |
| 分析数据一致性 | 全部、本月、今日、待完善视图的三类分布与列表过滤结果一致，数量和占比正确 | `src/App.tsx` `insightData` / `DistributionChart` | automated unit/UI | proposed |
| 员工页面越权 | 员工无法在界面或请求中看到他人客户 | `documentation/permissions.md` | integration/live | proposed |
| 服务端真实授权 | 篡改 `currentAccount`、`ownerId`、`customers` 或 `scopeLabel` 时服务端拒绝越权 | 主项目接入边界 | guarded live | proposed |
| 编辑、新增、层级持久化 | 成功写入后刷新仍保留；后端拒绝时前端不显示成功状态 | 当前为内存状态 | integration/live | proposed |
| 转接完整边界 | 客户不存在、目标不存在、目标为管理员、目标为当前跟进人、员工转他人均返回拒绝 | `transferCustomer` | automated unit | proposed |
| AI HTTP 服务 | 请求体过大、非法 JSON、非法历史、客户条数超限、上游 401/429/超时均返回预期状态和错误码 | `server/index.mjs` | integration | proposed |
| 客户数据脱敏 | 生产 AI 请求只包含主项目允许发送的字段，不发送未授权客户 | AI 信任边界 | guarded live | proposed |
| 响应式交互 | 移动端列表内部滚动、分析区纵向排列、弹窗和键盘操作可用 | `src/App.css` / UI | manual review | proposed |

## 覆盖缺口与风险排序

1. **高：主项目后端授权没有本仓库测试**。当前独立 API 不验证用户身份，必须由主项目集成测试覆盖客户范围和转接越权。
2. **高：真实数据持久化没有实现或测试**。新增、编辑、层级修改和转接刷新后会丢失，正式接入必须补接口、失败回滚和并发测试。
3. **中：React 交互没有自动化覆盖**。统计卡片、详情/编辑弹窗、复制、Toast 和分页目前依赖人工验证。
4. **中：AI 服务运营控制没有覆盖**。没有用户级限流、审计、配额和密钥轮换演练。
5. **低：图表视觉回归没有覆盖**。当前分析区为 CSS 横向条形图，移动端与空数据状态需要手工回归。
