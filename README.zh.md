# dsh-image-studio（中文说明）

一个 DeepSeek Harness 插件：把图片**直接显示在对话卡片**里，卡片左下角有「编辑」按钮，
点开可以做 **标注 / 擦除 / 调整尺寸**；点「生成」后由插件**自己调用 OpenAI 兼容接口重绘**并就地换图，
不产生新消息、不占 agent 回合。另附「图像工作台」配置页与文生图入口。

## 功能一览

| 能力 | 入口 |
| --- | --- |
| 对话内图片卡片（带编辑按钮） | 工具 `sunburst_image_card` |
| 标注 / 擦除 / 调整尺寸 → 直接重绘 | 卡片上的「编辑」浮层（`/edit`） |
| 文生图（模型可调用） | 工具 `generate_image` |
| 文生图（人可直接敲） | 命令 `/image 一只北极熊站在浮冰上` |
| 通道配置 / 拉模型 / 选模型 / 选尺寸 | 「图像工作台」页 + 插件详情页配置区 |

### 技能 `/image` 也要装

插件负责工具与卡片，**技能负责"在对话里触发它"**。仓库里带了一份：`skills/image/SKILL.md`。

```powershell
# Windows PowerShell
New-Item -ItemType Directory -Force "$HOME\.dsh\skills\image" | Out-Null
Copy-Item skills\image\SKILL.md "$HOME\.dsh\skills\image\SKILL.md" -Force
```

```sh
# macOS / Linux
mkdir -p ~/.dsh/skills/image && cp skills/image/SKILL.md ~/.dsh/skills/image/
```

技能热加载，复制完不需要重启；输入 `/image` 选中即可。
## 注册了什么

| 组成部分 | 注册位置 |
| --- | --- |
| `sunburst_image_card` 工具 | Host `ctx.tools.register` |
| `generate_image` 工具 | Host `ctx.tools.register` |
| `/image` 命令 | Host `ctx.commands.register`（服务缺失时静默跳过） |
| 图片卡片 | Client 槽 `tool.call.toolview`，key `sunburst_image_card` |
| 编辑器浮层 | Client 槽 `shell.overlay`，id `sunburst-image-editor` |
| 配置表单 | Client 槽 `plugins.bundle.config`（key `dsh-image-studio`）与 `plugins.detail.section` |
| 侧栏「图像工作台」 | Client 槽 `sidebar.panellist` + `main` |
| `GET /dsh-image-studio/image` | 直接流式返回图片字节（不走 base64 RPC） |
| `GET/POST /dsh-image-studio/config` | 读写配置（Key 永不回显） |
| `GET/POST /dsh-image-studio/models` | 用当前 Key 向上游拉模型列表 |
| `POST /dsh-image-studio/edit` | 重绘：标注/蒙版/裁剪 + 目标尺寸 → 调 `/images/edits` 落盘 |

## 两种触发方式

### 1. 技能 `/image`（推荐：把插件"挂"到这段对话）

在输入框敲 `/image` 选中技能 **image**，之后正常说话即可，例如「画一只北极熊站在浮冰上，16:9」。

技能被载入后，agent 会按技能里的流程调用 `generate_image`（文生图）→ 再调 `sunburst_image_card` 出卡片；
尺寸默认取插件里的「默认尺寸」，也能按你说的比例换算（1:1 / 16:9 / 9:16 / 4:3 / 3:4 / 3:2 / 2:3 / 21:9）。

技能文件在 `~/.dsh/skills/image/SKILL.md`（也可以放进工作区 `.dsh/skills/`），改完无需重启。

### 2. 自然语言（不用先点技能）

对 agent 说「用 image-studio 生成一张北极熊站在浮冰上的照片」，agent 调用：

```text
generate_image(prompt="…", size="3840x2160", model="gpt-image-2.6-sunburst")
```

- `size` 省略 → 用插件里的「默认尺寸」；超出中转规则会自动夹取（16 对齐 / 最长边 / 像素上限）并在结果里注明。
- `model` 省略 → 用插件里「使用中」的模型。
- 生成后 agent 再调用 `sunburst_image_card(path=…)` 就把结果渲染成卡片。

## 编辑器点「生成」之后会发生什么

1. 编辑器**立即关闭**；
2. 插件把标注 / 蒙版 / 裁剪产物落盘，并把**你写的要求**作为一条用户消息投递进**当前会话**
   （`POST /dispatch` → `sessionController.prompt(request, signal)`，`mode: queue`）；
3. 这条消息触发**新的一轮**（继续同一个对话，不是新建会话）：首行是你的原话，底图路径与目标尺寸折叠在 `——` 之后；
4. agent 在新一轮里调用 `edit_image`（底图 + 可选蒙版 + 尺寸）重绘，再用 `sunburst_image_card` 出卡片；
5. 新图出现在对话末尾，旧图保留，可随时回溯对比。

前提：插件需要知道当前会话 id —— 它来自工具视图 props 里的 `sessionId`。
投递失败时卡片右下角会显示具体原因，并自动回退为本地就地重绘（旧行为），不会卡住。

## 三种编辑方式

| 工具 | 用户操作 | 调用上游时用的底图 |
| --- | --- | --- |
| **标注** | 画笔 / 方框 / 箭头，可选颜色与粗细，支持撤销、清空 | 把笔迹烧进原图后的 PNG |
| **擦除** | 涂抹要去掉的区域 | 原图 + 同尺寸 RGBA 蒙版（透明处即涂抹区域） |
| **调整尺寸** | 拖动取景框（自由 / 1:1 / 3:2 / 2:3 / 16:9 / 9:16）、四角缩放、直接改输出像素 | 裁剪后的 PNG + 目标 `size` |

点「生成」后：插件把底图/蒙版/尺寸提交给 `POST /edit`，宿主调用 `{baseURL}/images/edits`，
把结果写成 `gen-<时间戳>.png`（默认落在原图旁，可在「产物目录」里改），然后**就地替换卡片图片**。

4K 图（3840×2160）实测约 **40–50 秒**，编辑器里会显示已等待秒数；不要在中途关掉面板（请求仍在跑，会照常落盘）。

## 尺寸规则（来自中转的实际校验）

- 宽、高必须是 **16 的倍数**
- 最长边 **≤ 3840 px**
- 总像素 **≤ 8,294,400（8.29 MP）**

可通过实测的常用尺寸（面板里点选即为默认尺寸）：

| 比例 | 尺寸 | 像素 |
| --- | --- | --- |
| 1:1 | 2880×2880 | 8.29 MP |
| 16:9 | 3840×2160 | 8.29 MP（默认） |
| 9:16 | 2160×3840 | 8.29 MP |
| 4:3 | 3200×2400 | 7.68 MP |
| 3:4 | 2400×3200 | 7.68 MP |
| 3:2 | 3504×2336 | 8.19 MP |
| 2:3 | 2336×3504 | 8.19 MP |
| 21:9 | 3840×1648 | 6.33 MP |

满足上述三条的任意尺寸都能出图，也可以不传 `size` 让上游自选（`auto`）。

## 配置与存储

配置写在 **`$DSH_HOME/image-studio/config.json`**（默认 `~/.dsh/image-studio/config.json`），
不改 profile 的 `cordis.patch.yml`，因此插件升级不会覆盖它。

| 字段 | 说明 |
| --- | --- |
| `label` / `baseURL` / `apiKey` | 渠道名、OpenAI 兼容 `/v1` 地址、Key（页面永不回读） |
| `model` / `models` | 「使用中」的模型 / 编辑器下拉可选模型 |
| `defaultSize` | 默认出图尺寸，默认 `3840x2160` |
| `maxEdge` / `maxRatio` / `minPixels` / `maxPixels` / `align16` | 编辑器校验规则（面板「高级」里可改） |
| `sendSize` | 是否把目标尺寸作为 `size` 传给上游 |
| `outputDir` | 产物目录；留空 = 原图旁 |

## 安装

```sh
dsh plugin --profile web add github:wu81313-lab/dsh-image-studio
```

CLI 会把包写进 profile `package.json` 的 **`dependencies` 和 `dsh.profile.bundles`**——后者才是
DSH 把它当 bundle 加载的原因。bundle 配置在启动时合成，所以安装后 **重启一次 DSH**，
再刷新浏览器页面加载前端 bundle。

> 本地改过代码的话，建议改成 `link:` 依赖（像其它本地插件一样），否则每次 `pnpm install`
> 都会把这个 github 依赖重置回上游版本。

## 变更记录

**0.4.1**

- 正文 Markdown 图片支持「编辑」按钮：`alt` 以 `sic-img:` 开头时，前端自动叠按钮，点击直接进编辑器。

**0.4.0**

- 编辑器的「生成」改为**投递到当前会话**：要求 + 标注/蒙版/目标尺寸作为一条用户消息，触发新一轮，新图以新卡片出现在对话末尾（`POST /dispatch` + `sessionController.prompt`）；
- 新增 `edit_image` 工具（图生图，支持蒙版）；
- 投递不可用时自动回退旧行为（就地重绘 + 右下角结果卡）。

**0.3.4**

- 生成完成后右下角浮出结果卡（新图 + 定位到原卡片 + 复制路径），不必回滚找旧记录。

**0.3.3**

- 点「生成」立即关闭编辑器，重绘在后台跑；卡片显示「生成中… Ns」，完成自动换图，失败在卡片下方显示原因。

**0.3.2**

- 移除全部斜杠命令：`/image` 只保留技能入口，插件不再注册 `commands`；
- 生图入口收敛为「技能 /image」+「自然语言」两种。

**0.3.1**

- /image 命令支持图片附件（input.attachments）：带图时走图生图，不带图走文生图；
- 修复编辑结果落盘时把包装对象当成字节的问题。

**0.3.0**

- 重绘改为插件**直接调用接口**（`/images/edits`）就地换图，不再把结果交回输入框；
- 新增「图像工作台」配置页（接口地址 / Key / 拉取模型 / 选择使用中的模型 / 尺寸选择 / 产物目录），
  同时出现在插件详情页的配置区；
- 新增 `generate_image` 工具与 `/image` 命令（文生图）；
- 新增 `defaultSize`（默认 16:9 3840×2160），尺寸卡片可选、超限自动夹取；
- 新增 `/config`、`/models`、`/edit` 路由；`apiKey` 只在宿主侧使用，页面不回显。

**0.1.0** —— 卡片 + 标注/擦除/改尺寸，产物经 `/stage` 交回 agent 输入框。
