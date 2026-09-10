# dsh-image-studio（中文说明）

一个 DeepSeek Harness 插件：把生成好的图片**直接显示在对话里**，图片左下角有一个 **编辑** 按钮，
点开就是 **标注 / 擦除 / 调整尺寸** 三种编辑方式；点「生成」后编辑结果会写成真实 PNG 文件，
并作为一条新消息回到 agent 那里，下一轮就是一次普通的图片编辑请求。

它是配合 `gpt-image-2-5-sunburst` 技能写的，但交接内容是纯文本 + 文件路径，任何图片生成流程都能用。

## 它注册了什么

| 组成部分 | 注册位置 |
| --- | --- |
| `sunburst_image_card` 工具 | Host：`ctx.tools.register` |
| 带编辑按钮的图片卡片 | Client 槽 `tool.call.toolview`，key `sunburst_image_card` |
| 编辑器浮层 | Client 槽 `shell.overlay`，id `sunburst-image-editor` |
| `GET /dsh-image-studio/image?path=…` | Host 路由：直接流式返回图片字节（不走 base64 RPC） |
| `POST /dsh-image-studio/stage` | Host 路由：写入编辑产物并返回交接消息 |

生成完成后由 agent 调用：

```text
sunburst_image_card(path="<脚本输出的路径>", prompt="<提示词>",
                    model="gpt-image-2.5-sunburst", size="3840x2160")
```

卡片通过插件自己的同源路由读取文件，所以几 MB 的 4K PNG 和页面上的普通图片一样快。

## 三种编辑方式

| 工具 | 用户操作 | 产出 |
| --- | --- | --- |
| **标注** | 画笔 / 方框 / 箭头，可选颜色、粗细，支持撤销和清空 | `<原名>-edit-<时间戳>-annotated.png`：把笔迹烧进原图 |
| **擦除** | 涂抹要去掉的区域 | `<原名>-edit-<时间戳>-mask.png`：**与原图同尺寸**的 RGBA PNG，透明像素恰好是涂抹区域（其余为不透明白/黑） |
| **调整尺寸** | 拖动取景框（自由 / 1:1 / 3:2 / 2:3 / 16:9 / 9:16）、四角缩放，可改输出尺寸 | `<原名>-edit-<时间戳>-crop.png` + 目标尺寸 WxH |

输出尺寸按 PackyAPI 的图片规则实时校验：宽高为 16 的倍数、最长边 ≤ 3840、长宽比 ≤ 3:1、
总像素在 655360 到 8294400 之间。

点 **生成** 之后，插件会：

1. 把用户实际产生的文件写在**原图旁边**；
2. 拼出一条消息：原图路径、各产物路径、目标尺寸、用户自己写的要求，并在末尾提醒
   **蒙版尺寸必须与底图一致**——所以裁剪和擦除要分两轮做；
3. 把这条消息填进输入框并发送，agent 在下一轮接手。

## 安装

```sh
dsh plugin --profile web add github:wu81313-lab/dsh-image-studio
```

`dsh plugin --profile <name> …` 实际是代理到该 profile 目录里的 pnpm，CLI 会把包同时写进 profile
`package.json` 的 **`dependencies` 和 `dsh.profile.bundles`**——后半句才是 DSH 把它当作插件 bundle
加载的原因，也是它出现在插件市场「已安装」里的原因。

bundle 的配置层在启动时合成，所以安装后 **重启一次 DSH**，并刷新一次浏览器页面以加载前端 bundle。
包自带的 `cordis.patch.yml` 负责挂载：

```yaml
- insert:
    - id: sunburst-image-card
      name: "dsh-image-studio"
```

若想**完全不重启**，就把同一段插入放到 `$DSH_HOME/profiles/<profile>/cordis.patch.yml`：
web profile 对该文件是实时重载（`patchReload: live`），Host 半（工具和两条路由）立即生效，
刷新页面即可加载前端。注意两种方式**不要同时使用**——`dsh.profile.bundles` 与 patch 文件插入
不能把同一个 entry id 挂载两次。

## 环境要求

- DeepSeek Harness，且使用 Web GUI。
- 没有任何 npm 依赖：Host 半只用 Node 内置模块；前端半从页面模块表取 `react`
  （声明为可选 peerDependency）。
- 必须是 Web profile：卡片是客户端槽注册，图片/暂存路由注册在 `ctx.webServer` 上。

## 已知边界

- 蒙版始终按**原图**尺寸生成——这是蒙版重绘的预期语义，也是交接消息里要求「裁剪与擦除分两轮」的原因。
- `GET /dsh-image-studio/image` 会读取本地文件，仅限图片扩展名
  （`.png .jpg .jpeg .webp .gif .bmp .avif`），与 GUI 同源。
- `POST /dsh-image-studio/stage` 接收 data URL 形式的 JSON，解码后用 `fs.writeFileSync` 落盘，
  请求体上限 128 MiB。
- 卡片按工具名 keyed，所以装上插件后，历史对话里已有的卡片也会立刻渲染出来。
- Host 半对 `fs` 的使用只有一处：对工具参数 `path` 做 `statSync`。

## 许可

MIT，见 [LICENSE](LICENSE)。
