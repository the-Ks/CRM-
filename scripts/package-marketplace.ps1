param(
  [string]$Version = '1.0.0',
  [string]$OutputDirectory = ''
)

$ErrorActionPreference = 'Stop'

$projectRoot = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$releaseRoot = $null
if ([string]::IsNullOrWhiteSpace($OutputDirectory)) {
  $releaseRoot = [System.IO.Path]::GetFullPath((Join-Path $projectRoot 'release'))
} else {
  $releaseRoot = [System.IO.Path]::GetFullPath($OutputDirectory)
}

$packageId = 'crm.customer-management'
$packageName = 'CRM客户管理'
$panelId = 'crm-customer-management-panel'
$packageDirectoryName = "$packageId-$Version"
$stageDirectory = Join-Path $releaseRoot "$packageDirectoryName-stage"
$archivePath = Join-Path $releaseRoot "$packageDirectoryName.yapp"

function Assert-ChildPath {
  param(
    [string]$Candidate,
    [string]$Parent
  )

  $candidatePath = [System.IO.Path]::GetFullPath($Candidate).TrimEnd('\')
  $parentPath = [System.IO.Path]::GetFullPath($Parent).TrimEnd('\')
  if (-not $candidatePath.StartsWith("$parentPath\", [System.StringComparison]::OrdinalIgnoreCase)) {
    throw "拒绝操作：目标路径不在预期目录内。目标=$candidatePath，目录=$parentPath"
  }
}

function Write-Utf8Json {
  param(
    [string]$Path,
    [object]$Value
  )

  $json = $Value | ConvertTo-Json -Depth 20
  [System.IO.File]::WriteAllText(
    $Path,
    "$json`n",
    [System.Text.UTF8Encoding]::new($false)
  )
}

function Get-RelativeFilePath {
  param(
    [string]$BasePath,
    [string]$FilePath
  )

  $baseUri = New-Object System.Uri((([System.IO.Path]::GetFullPath($BasePath)).TrimEnd('\') + '\'))
  $fileUri = New-Object System.Uri([System.IO.Path]::GetFullPath($FilePath))
  return [System.Uri]::UnescapeDataString($baseUri.MakeRelativeUri($fileUri).ToString()).Replace('/', '/')
}

function Get-Sha256 {
  param(
    [string]$Path
  )

  $algorithm = [System.Security.Cryptography.SHA256]::Create()
  $stream = [System.IO.File]::OpenRead($Path)
  try {
    return ([System.BitConverter]::ToString($algorithm.ComputeHash($stream))).Replace('-', '').ToLowerInvariant()
  } finally {
    $stream.Dispose()
    $algorithm.Dispose()
  }
}

Assert-ChildPath $stageDirectory $releaseRoot
Assert-ChildPath $archivePath $releaseRoot
New-Item -ItemType Directory -Path $releaseRoot -Force | Out-Null

if (Test-Path -LiteralPath $stageDirectory) {
  Remove-Item -LiteralPath $stageDirectory -Recurse -Force
}
if (Test-Path -LiteralPath $archivePath) {
  Remove-Item -LiteralPath $archivePath -Force
}

$stageDirectories = @(
  $stageDirectory,
  (Join-Path $stageDirectory 'assets'),
  (Join-Path $stageDirectory "panels\$panelId.panel"),
  (Join-Path $stageDirectory '.napp')
)
foreach ($directory in $stageDirectories) {
  New-Item -ItemType Directory -Path $directory -Force | Out-Null
}

$manifest = [ordered]@{
  schemaVersion = 2
  id = $packageId
  name = $packageName
  version = $Version
  description = '客户信息、客户归属、统计筛选和 AI 信息助手工作台。'
  icon = 'assets/icon.svg'
  presentation = [ordered]@{
    primaryPanel = $panelId
  }
  runtime = [ordered]@{
    profile = 'panel-only'
  }
  distribution = [ordered]@{
    mode = 'universal'
  }
  components = @(
    [ordered]@{
      kind = 'panel'
      path = "panels/$panelId.panel"
    }
  )
}

$marketplace = [ordered]@{
  slug = $packageId
  name = $packageName
  summary = '轻量 CRM 客户信息管理工作台。'
  summaryI18n = [ordered]@{
    'zh-CN' = '轻量 CRM 客户信息管理工作台。'
    en = 'A lightweight CRM customer information workspace.'
  }
  description = '集中管理客户资料、来源、添加时间、客户层级和跟进人，支持筛选、编辑、转接及 AI 信息查询。'
  descriptionI18n = [ordered]@{
    'zh-CN' = '集中管理客户资料、来源、添加时间、客户层级和跟进人，支持筛选、编辑、转接及 AI 信息查询。'
    en = 'Manage customer details, sources, dates, segments, owners, filtering, editing, transfers, and AI queries.'
  }
  author = 'the-Ks'
  publisher = [ordered]@{
    id = 'the-ks'
    name = 'the-Ks'
  }
  tags = @('crm', 'customer-management', 'information-management')
  sourceRepo = 'https://github.com/the-Ks/CRM-.git'
  featured = $false
}

$panelManifest = [ordered]@{
  id = $panelId
  title = $packageName
  description = 'CRM 客户信息管理工作台 Panel。'
  entry = 'index.html'
}

$bundleManifest = [ordered]@{
  bundleFormatVersion = 1
  distributionMode = 'bundle'
  appId = $packageId
  name = $packageName
  version = $Version
  entryManifest = 'manifest.json'
  checksumsFile = '.napp/checksums.json'
}

Write-Utf8Json (Join-Path $stageDirectory 'manifest.json') $manifest
Write-Utf8Json (Join-Path $stageDirectory 'marketplace.json') $marketplace
Write-Utf8Json (Join-Path $stageDirectory "panels\$panelId.panel\panel-app.json") $panelManifest
Write-Utf8Json (Join-Path $stageDirectory '.napp\bundle.json') $bundleManifest

$npmCommand = if (Get-Command npm.cmd -ErrorAction SilentlyContinue) { 'npm.cmd' } else { 'npm' }
Push-Location $projectRoot
try {
  & $npmCommand run build
  if ($LASTEXITCODE -ne 0) {
    throw "前端构建失败，退出码：$LASTEXITCODE"
  }
} finally {
  Pop-Location
}

$distDirectory = Join-Path $projectRoot 'dist'
if (-not (Test-Path -LiteralPath (Join-Path $distDirectory 'index.html'))) {
  throw '未找到 dist/index.html，无法创建 Panel。'
}

$panelDirectory = Join-Path $stageDirectory "panels\$panelId.panel"
Get-ChildItem -LiteralPath $distDirectory -Force | ForEach-Object {
  Copy-Item -LiteralPath $_.FullName -Destination $panelDirectory -Recurse -Force
}
Copy-Item -LiteralPath (Join-Path $projectRoot 'public\favicon.svg') -Destination (Join-Path $stageDirectory 'assets\icon.svg') -Force

$packageReadme = @"
# $packageName

这是按照后台扩展市场 Mini App v2 格式生成的 CRM 客户信息管理 Panel。

- App ID：`$packageId`
- 版本：`$Version`
- 运行模式：`panel-only`
- 主入口：`panels/$panelId.panel/index.html`

客户真实数据、登录态、权限和 AI API 地址由宿主主项目配置。该包不包含密钥、客户真实数据、依赖目录或开发机绝对路径。
"@
[System.IO.File]::WriteAllText(
  (Join-Path $stageDirectory 'README.md'),
  $packageReadme,
  [System.Text.UTF8Encoding]::new($false)
)

$checksums = [ordered]@{
  algorithm = 'sha256'
  files = [ordered]@{}
}
$checksumsPath = [System.IO.Path]::GetFullPath((Join-Path $stageDirectory '.napp\checksums.json'))
Get-ChildItem -LiteralPath $stageDirectory -Recurse -File | Where-Object {
  [System.IO.Path]::GetFullPath($_.FullName) -ne $checksumsPath
} | Sort-Object FullName | ForEach-Object {
  $relativePath = Get-RelativeFilePath $stageDirectory $_.FullName
  $checksums.files[$relativePath] = Get-Sha256 $_.FullName
}
Write-Utf8Json $checksumsPath $checksums

Push-Location $stageDirectory
try {
  Compress-Archive -Path @('manifest.json', 'marketplace.json', 'README.md', 'assets', 'panels', '.napp') -DestinationPath $archivePath -CompressionLevel Optimal -Force
} finally {
  Pop-Location
}

Remove-Item -LiteralPath $stageDirectory -Recurse -Force

$archiveInfo = Get-Item -LiteralPath $archivePath
$archiveHash = Get-Sha256 $archivePath
Write-Output "已生成：$($archiveInfo.FullName)"
Write-Output "大小：$($archiveInfo.Length) bytes"
Write-Output "SHA256：$archiveHash"
