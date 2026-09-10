# 在 DSH web profile 里重建 dsh-image-studio 的挂载链接，并补齐 patch 行。
# 用法：pwsh -File install.ps1
$ErrorActionPreference = 'Stop'

$source = $PSScriptRoot
$profileDir = Join-Path $env:USERPROFILE '.dsh\profiles\web'
$link = Join-Path $profileDir 'node_modules\dsh-image-studio'
$patch = Join-Path $profileDir 'cordis.patch.yml'

if (-not (Test-Path $profileDir)) { throw "找不到 profile 目录：$profileDir" }

# 1) 目录联接
if (Test-Path $link) {
	if ((Get-Item $link).LinkType -ne 'Junction') {
		Write-Host "已存在同名目录但不是联接，请先手动处理：$link"
	} else {
		Write-Host "联接已存在：$link"
	}
} else {
	New-Item -ItemType Junction -Path $link -Target $source | Out-Null
	Write-Host "已创建联接：$link -> $source"
}

# 2) patch 行
$patchText = Get-Content $patch -Raw
if ($patchText -notmatch 'dsh-image-studio') {
	$block = @"

# 对话内图片卡片 + 标注/擦除/调整尺寸编辑器（与 gpt-image-2-5-sunburst 技能配套）
# 源码：$source（经 node_modules 下的目录联接挂载）
- insert:
    - id: sunburst-image-card
      name: "dsh-image-studio"
"@
	Add-Content -Path $patch -Value $block -Encoding UTF8
	Write-Host "已写入 patch：$patch"
} else {
	Write-Host "patch 已包含 dsh-image-studio，跳过"
}

# 3) 自检
Push-Location $profileDir
try {
	node -e "import('dsh-image-studio').then(m => console.log('OK: exports =', Object.keys(m).join(','))).catch(e => { console.error('FAILED:', e.message); process.exit(1) })"
} finally {
	Pop-Location
}
