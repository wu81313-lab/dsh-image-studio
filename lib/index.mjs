/**
 * dsh-image-studio — Host half.
 *
 * 1. Registers the `sunburst_image_card` model tool: it turns one generated
 *    image path into an interactive card inside the conversation.
 * 2. Serves two routes on the harness web server (same origin as the GUI):
 *      GET  /dsh-image-studio/image?path=<abs>   → the raw image bytes
 *      POST /dsh-image-studio/stage              → writes the editor's output
 *                                                  (annotated / mask / crop PNG)
 *                                                  next to the original image and
 *                                                  answers with the hand-off message.
 *
 * Depends on nothing but Node builtins, so it resolves from any profile.
 */

import { readFileSync, statSync, writeFileSync } from 'node:fs'
import { basename, dirname, extname, join } from 'node:path'

export const name = 'sunburst-image-card'
export const inject = ['tools', 'webServer']

const ROUTE = '/dsh-image-studio'
const MIME = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.bmp': 'image/bmp',
  '.avif': 'image/avif',
}
const MAX_BODY = 128 * 1024 * 1024

function stamp() {
  const d = new Date()
  const p = (n) => (n < 10 ? '0' + n : '' + n)
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`
}

function stripDataUrl(value) {
  const str = String(value || '')
  const comma = str.indexOf(',')
  if (comma > 0 && str.slice(0, comma).includes('base64')) return str.slice(comma + 1)
  return str
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > MAX_BODY) {
        reject(new Error('请求体过大'))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')))
      } catch (error) {
        reject(new Error('请求体不是合法 JSON'))
      }
    })
    req.on('error', reject)
  })
}

function sendJson(res, status, value) {
  const body = Buffer.from(JSON.stringify(value), 'utf8')
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': body.length,
    'cache-control': 'no-store',
  })
  res.end(body)
}

/** Write every provided data URL as a real PNG beside the original image. */
function stageFiles(payload) {
  const base = String(payload.basePath || '')
  if (!base) throw new Error('缺少原图路径')
  const dir = dirname(base)
  const stem = basename(base).replace(/\.[A-Za-z0-9]+$/, '')
  const stampValue = stamp()
  const files = {}
  const write = (kind, dataUrl, suffix) => {
    if (typeof dataUrl !== 'string' || dataUrl.length < 64) return
    const target = join(dir, `${stem}-edit-${stampValue}-${suffix}.png`)
    writeFileSync(target, Buffer.from(stripDataUrl(dataUrl), 'base64'))
    files[kind] = target
  }
  write('annotated', payload.annotated, 'annotated')
  write('mask', payload.mask, 'mask')
  write('crop', payload.crop, 'crop')
  return files
}

/** The user message the editor hands back to the agent; it names the skill. */
function composeMessage(base, paths, payload) {
  const lines = []
  lines.push('【图片编辑 · gpt-image-2-5-sunburst】用户刚在对话里的图片卡片上完成了编辑操作，请用 gpt-image-2-5-sunburst 技能重新生成这张图。')
  lines.push('')
  lines.push(`- 原图：${base}`)
  if (paths.crop) lines.push(`- 裁剪底图（用户框选并缩放后的结果，请以它作为 --image 的底图）：${paths.crop}`)
  if (paths.annotated) lines.push(`- 标注图（红色笔迹为用户标注，请严格按标注修改；把它作为参考图一起传给 --image）：${paths.annotated}`)
  if (paths.mask) lines.push(`- 蒙版（RGBA PNG，尺寸与**原图**一致；透明区域=需要擦除并由模型重新生成，必须用 --mask 传入，并在 prompt 中说明该区域原本是什么）：${paths.mask}`)
  if (payload.targetW && payload.targetH) {
    lines.push(`- 目标尺寸：${payload.targetW}x${payload.targetH}（若与底图尺寸不同，请在 prompt 中说明扩展/补全到该尺寸，并用 --size 传该值）`)
  }
  if (payload.instruction) {
    lines.push('')
    lines.push(`用户要求：${payload.instruction}`)
  }
  if (paths.crop && paths.mask) {
    lines.push('')
    lines.push('注意：裁剪图与蒙版尺寸不同，请先按裁剪图重新生成，把擦除留到下一轮（或先问用户想先做哪一步）。')
  }
  lines.push('')
  lines.push('按 SKILL.md 的规则执行：只重绘/改色时不要传 --mask；需要擦除时传 --mask 并描述被擦除区域原本的内容；蒙版尺寸必须与传入底图完全一致；生成完成后调用 sunburst_image_card 展示新图，方便用户继续编辑。')
  return lines.join('\n')
}

function toolDefinition() {
  return {
    name: 'sunburst_image_card',
    description:
      '在对话里以内嵌卡片展示一张已经生成好的图片（通常是 gpt-image-2-5-sunburst 脚本的输出）。卡片显示图片，并在图片左下角提供“编辑”按钮：用户可直接在卡片里标注、擦除、调整尺寸，编辑完成后会自动以新消息的形式回到你这里。每次用 gpt-image-2-5-sunburst 生成或修改出图片后，都应当调用本工具展示结果；本工具只展示，不触发新的生成请求、不额外计费。',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', description: '图片的绝对路径，例如脚本 stdout 打印的输出路径。' },
        prompt: { type: 'string', description: '这张图使用的提示词（仅用于展示）。' },
        model: { type: 'string', description: '使用的模型 id，例如 gpt-image-2.5-sunburst。' },
        size: { type: 'string', description: '图片尺寸，例如 1024x1024。' },
        note: { type: 'string', description: '一句话说明（仅用于展示），例如“已按标注重绘”。' },
      },
      required: ['path'],
      additionalProperties: false,
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          path: { type: 'string' },
          prompt: { type: 'string' },
          model: { type: 'string' },
          size: { type: 'string' },
          note: { type: 'string' },
          exists: { type: 'boolean' },
        },
        required: ['path', 'prompt', 'model', 'size', 'note', 'exists'],
      },
      render: (args, value) => {
        const v = value || {}
        return [
          {
            type: 'text',
            text:
              `已展示图片卡片：${v.path || ''}` +
              (v.exists === false ? '（注意：该路径当前读不到文件）' : '') +
              '。用户可在卡片左下角点“编辑”进行标注/擦除/调整尺寸，编辑完成后会以新消息发回。',
          },
        ]
      },
      presentationMeta: (args, value) => {
        const v = value || {}
        return {
          path: String(v.path || ''),
          prompt: String(v.prompt || ''),
          model: String(v.model || ''),
          size: String(v.size || ''),
          note: String(v.note || ''),
        }
      },
    },
    execute: async (args) => {
      const path = String(args.path)
      let exists = false
      try {
        exists = statSync(path).isFile()
      } catch {
        exists = false
      }
      return {
        path,
        prompt: String(args.prompt || ''),
        model: String(args.model || ''),
        size: String(args.size || ''),
        note: String(args.note || ''),
        exists,
      }
    },
  }
}

function makeHandler() {
  return async (req, res) => {
    const url = new URL(req.url || '/', 'http://127.0.0.1')
    const sub = url.pathname.slice(ROUTE.length) || '/'
    try {
      if (req.method === 'GET' && (sub === '/image' || sub === '/image/')) {
        const target = url.searchParams.get('path') || ''
        const ext = extname(target).toLowerCase()
        if (MIME[ext] === undefined) return sendJson(res, 400, { ok: false, error: '只允许读取图片文件' })
        const info = statSync(target)
        if (!info.isFile()) return sendJson(res, 404, { ok: false, error: '目标不是文件' })
        const bytes = readFileSync(target)
        res.writeHead(200, {
          'content-type': MIME[ext],
          'content-length': bytes.length,
          'cache-control': 'no-store',
        })
        res.end(bytes)
        return
      }
      if (req.method === 'POST' && sub === '/stage') {
        const payload = await readJson(req)
        const files = stageFiles(payload)
        const message = composeMessage(String(payload.basePath || ''), files, payload)
        return sendJson(res, 200, { ok: true, files, message })
      }
      return sendJson(res, 404, { ok: false, error: '未知接口' })
    } catch (error) {
      return sendJson(res, 500, { ok: false, error: String((error && error.message) || error) })
    }
  }
}

export function apply(ctx) {
  ctx.effect(() => ctx.tools.register(toolDefinition()), 'dsh-image-studio: sunburst_image_card tool')
  ctx.effect(
    () => ctx.webServer.register({ kind: 'prefix', path: ROUTE, handler: makeHandler() }),
    'dsh-image-studio: image + stage routes',
  )
}
