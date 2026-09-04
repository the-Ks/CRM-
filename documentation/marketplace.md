# CRM 客户信息管理子工具：扩展市场包说明

## 包类型与身份

本项目按照扩展市场规范作为 Mini App v2 生成，后台识别值为：

- `kind`: `app`
- `package_format`: `mini_app_v2`
- 推荐容器后缀：`.yapp`
- App ID：`crm.customer-management`
- 默认版本：`1.0.0`
- 分发：`universal`
- 运行模式：`panel-only`

根目录不能再包一层项目目录。生成包的根目录清单如下：

```text
manifest.json
marketplace.json
README.md
assets/icon.svg
panels/crm-customer-management-panel.panel/
  panel-app.json
  index.html
  assets/...
.napp/
  bundle.json
  checksums.json
```

## 生成命令

在项目根目录执行：

```powershell
npm install
npm run package:marketplace
```

默认生成：

```text
release/crm.customer-management-1.0.0.yapp
```

可以传入版本号和输出目录：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/package-marketplace.ps1 `
  -Version 1.0.1 `
  -OutputDirectory D:\deliveries\crm
```

脚本会先执行 `npm run build`，然后把构建结果复制到 Panel 目录，写入根清单、Panel manifest、`.napp/bundle.json`，并对除 `.napp/checksums.json` 之外的全部包文件计算 SHA-256。最终 ZIP 的内容直接位于 ZIP 根目录。

当前环境未发现桌面仓库的 `napp` CLI，因此脚本使用 Vite 构建结果和 PowerShell ZIP 工具生成格式化包；这能满足后台根清单和 ZIP 元数据要求。正式交给桌面发布人时，仍应在目标桌面仓库环境中执行：

```bash
napp inspect ./crm.customer-management
napp validate-publish ./crm.customer-management --mode bundle
napp pack ./crm.customer-management --mode bundle
```

如果 `napp` 生成的 `.napp` 元数据与当前脚本不同，以目标 Desktop Runtime 的输出为准，并重新进行安装/启动验证。

## 清单职责

`manifest.json` 声明 App 运行身份和 Panel：

- `schemaVersion` 固定为数字 `2`。
- `id`、`name`、`version` 使用稳定值。
- `presentation.primaryPanel` 指向 `crm-customer-management-panel`。
- `runtime.profile` 为 `panel-only`，没有 Service component。
- `components[0].path` 指向真实的 `.panel` 目录。
- `icon` 指向包内 `assets/icon.svg`，不依赖开发机路径。

`marketplace.json` 面向市场展示：

- `slug` 与 App ID 一致。
- 包含名称、摘要、中英文描述、作者、发布者、标签和源码仓库。
- 不放 API Key、登录态或真实客户数据。

## 主项目与 AI 运行边界

市场包只携带构建后的前端 Panel。客户数据、登录态和正式权限仍由宿主主项目通过接入层提供；刷新和重新挂载时不会由本包恢复本地客户数据。

AI 默认请求相对路径 `/api/ai/health` 和 `/api/ai/chat`。宿主主项目需要提供兼容接口或在构建时配置 `VITE_AI_API_URL`；如果使用本项目独立 AI API，则另行启动 `npm run dev:api`/`npm run start:api` 并配置服务端 `.env`。密钥只能放在服务端安全配置中。

## 上传验收

- [ ] ZIP 后缀为 `.yapp`，内容是有效 ZIP。
- [ ] `manifest.json` 和 `marketplace.json` 直接位于 ZIP 根目录。
- [ ] `manifest.json.schemaVersion` 为 `2`，组件路径和 Panel manifest 均存在。
- [ ] `.napp/bundle.json` 和 `.napp/checksums.json` 存在且哈希覆盖准确。
- [ ] 上传包压缩后小于当前后台默认 10 MiB，解压后小于 100 MiB，条目少于 2,000。
- [ ] 上传后台时使用 `platform=any`、`arch=any`、`target=any`，除非发布人有明确的目标产物规划。
- [ ] 后台解析出的 `kind=app`、`package_format=mini_app_v2`、ID、版本和名称正确。
- [ ] 候选版本上传成功后，再由发布人显式发布；仅上传不会进入桌面公开目录。
- [ ] 使用 Desktop Runtime 实际同步、安装和启动；后台上传成功不等于桌面安装成功。
