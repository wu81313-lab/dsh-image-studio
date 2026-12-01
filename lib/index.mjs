/**
 * dsh-image-studio — Host half.
 *
 * 1. Registers the `sunburst_image_card` model tool: it turns one image path
 *    into an interactive card inside the conversation.
 * 2. Calls an OpenAI-compatible image API itself, so the card's editor can
 *    redraw in place without handing anything back to the agent.
 *
 * Routes on the harness web server (same origin as the GUI):
 *   GET  /dsh-image-studio/image      → raw image bytes for the card
 *   GET  /dsh-image-studio/config     → settings (the API key is never echoed)
 *   POST /dsh-image-studio/config     → merge-save settings
 *   GET  /dsh-image-studio/models     → model ids from the configured endpoint
 *   POST /dsh-image-studio/edit       → image edit/generation, writes the PNG
 *
 * Settings live in `$DSH_HOME/image-studio/config.json`, so they survive
 * plugin upgrades and never touch the profile's cordis.patch.yml.
 *
 * Depends on nothing but Node builtins.
 */

import { appendFileSync, chmodSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { basename, dirname, extname, join } from 'node:path'
import { homedir } from 'node:os'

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
const MODELS_TIMEOUT = 30_000
const EDIT_TIMEOUT = 600_000

/* ------------------------------------------------------------------ settings */

const CONFIG_DIR = join(process.env.DSH_HOME || join(homedir(), '.dsh'), 'image-studio')
const CONFIG_FILE = join(CONFIG_DIR, 'config.json')

const DEFAULTS = Object.freeze({
  // OpenAI-compatible channel
  label: 'OpenAI 兼容',
  baseURL: 'https://api.openai.com/v1',
  apiKey: '',
  model: 'gpt-image-1',
  models: [],
  // output size rules the editor validates against
  maxEdge: 3840,
  maxRatio: 3,
  minPixels: 655360,
  maxPixels: 8294400,
  align16: true,
  sendSize: true,
  // 默认出图尺寸（"宽x高"），编辑器打开与直接生成都用它
  defaultSize: '3840x2160',
  // where the generated PNGs land
  outputDir: '',
})

const NUMERIC = {
  maxEdge: [64, 8192],
  maxRatio: [1, 16],
  minPixels: [1, 1_000_000_000],
  maxPixels: [1, 1_000_000_000],
}

function text(value, fallback, limit) {
  if (typeof value !== 'string') return fallback
  const trimmed = value.trim()
  return trimmed.length > limit ? trimmed.slice(0, limit) : trimmed
}

function integer(value, fallback, range) {
  const n = Number(value)
  if (!Number.isFinite(n)) return fallback
  return Math.min(range[1], Math.max(range[0], Math.round(n)))
}

/** Trim trailing slashes so `baseURL + '/images/edits'` never doubles up. */
function trimBaseURL(value) {
  return String(value || '').trim().replace(/\/+$/, '')
}

/** Coerce anything an old file or a hand-written request could hold into a valid setting set. */
function normalizeConfig(input) {
  const raw = input && typeof input === 'object' ? input : {}
  const models = Array.isArray(raw.models)
    ? [...new Set(raw.models.filter((item) => typeof item === 'string' && item.trim() !== '').map((item) => item.trim().slice(0, 200)))].slice(0, 100)
    : []
  const next = {
    label: text(raw.label, DEFAULTS.label, 120) || DEFAULTS.label,
    baseURL: trimBaseURL(text(raw.baseURL, DEFAULTS.baseURL, 2048)) || DEFAULTS.baseURL,
    apiKey: text(raw.apiKey, DEFAULTS.apiKey, 4096),
    model: text(raw.model, DEFAULTS.model, 200) || DEFAULTS.model,
    models,
    maxEdge: integer(raw.maxEdge, DEFAULTS.maxEdge, NUMERIC.maxEdge),
    maxRatio: integer(raw.maxRatio, DEFAULTS.maxRatio, NUMERIC.maxRatio),
    minPixels: integer(raw.minPixels, DEFAULTS.minPixels, NUMERIC.minPixels),
    maxPixels: integer(raw.maxPixels, DEFAULTS.maxPixels, NUMERIC.maxPixels),
    align16: raw.align16 === undefined ? DEFAULTS.align16 : raw.align16 === true,
    sendSize: raw.sendSize === undefined ? DEFAULTS.sendSize : raw.sendSize === true,
    defaultSize: /^\d{2,5}x\d{2,5}$/.test(String(raw.defaultSize || '').trim())
      ? String(raw.defaultSize).trim()
      : DEFAULTS.defaultSize,
    outputDir: text(raw.outputDir, DEFAULTS.outputDir, 1024),
  }
  if (next.maxPixels < next.minPixels) next.maxPixels = next.minPixels
  return next
}

function readConfig() {
  try {
    return normalizeConfig(JSON.parse(readFileSync(CONFIG_FILE, 'utf8')))
  } catch {
    return { ...DEFAULTS }
  }
}

function writeConfig(patch) {
  const current = readConfig()
  const merged = normalizeConfig({ ...current, ...(patch && typeof patch === 'object' ? patch : {}) })
  mkdirSync(CONFIG_DIR, { recursive: true })
  writeFileSync(CONFIG_FILE, JSON.stringify(merged, null, 2) + '\n', { encoding: 'utf8', mode: 0o600 })
  try {
    chmodSync(CONFIG_FILE, 0o600)
  } catch {
    /* Windows ignores POSIX modes; the file still lives inside the user profile. */
  }
  return merged
}

/** What the browser may see: the key itself never leaves the Host. */
function publicConfig(config) {
  const { apiKey, ...rest } = config
  return { ...rest, apiKeySet: apiKey !== '' }
}

/* -------------------------------------------------------------------- bytes */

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

/** Width/height of a PNG buffer, or null for anything else. */
function pngSize(buffer) {
  if (!buffer || buffer.length < 24) return null
  if (buffer.readUInt32BE(0) !== 0x89504e47) return null
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) }
}

/* ------------------------------------------------------------------- upstream */

function authHeaders(config) {
  return config.apiKey ? { authorization: `Bearer ${config.apiKey}` } : {}
}

/** Upstream errors are reported verbatim but shortened, so the panel can show them. */
function upstreamError(status, body) {
  const trimmed = String(body || '').trim()
  const short = trimmed.length > 600 ? trimmed.slice(0, 600) + '…' : trimmed
  return `上游 ${status}：${short || '(空响应)'}`
}

async function listModels(config) {
  if (!config.apiKey) throw new Error('还没有填 API Key')
  const url = config.baseURL + '/models'
  const response = await fetch(url, {
    headers: authHeaders(config),
    signal: AbortSignal.timeout(MODELS_TIMEOUT),
  })
  const body = await response.text()
  if (!response.ok) throw new Error(upstreamError(response.status, body))
  let parsed
  try {
    parsed = JSON.parse(body)
  } catch {
    throw new Error('上游返回的不是 JSON（检查接口地址是否以 /v1 结尾）')
  }
  const list = Array.isArray(parsed?.data) ? parsed.data : Array.isArray(parsed?.models) ? parsed.models : []
  const ids = [...new Set(list.map((item) => (typeof item === 'string' ? item : item?.id)).filter((id) => typeof id === 'string' && id !== ''))]
  return ids
}

/** One edit call; returns the image bytes. */
async function requestEdit(config, options) {
  const mediaType = options.mediaType || 'image/png'
  const ext = mediaType === 'image/jpeg' ? 'jpg' : mediaType === 'image/webp' ? 'webp' : mediaType === 'image/gif' ? 'gif' : 'png'
  const form = new FormData()
  form.append('model', options.model)
  form.append('prompt', options.prompt)
  form.append('n', '1')
  form.append('image', new Blob([options.image], { type: mediaType }), 'image.' + ext)
  if (options.mask) form.append('mask', new Blob([options.mask], { type: 'image/png' }), 'mask.png')
  if (options.size) form.append('size', options.size)

  const url = config.baseURL + '/images/edits'
  const response = await fetch(url, {
    method: 'POST',
    headers: authHeaders(config),
    body: form,
    signal: AbortSignal.timeout(EDIT_TIMEOUT),
  })
  const raw = await response.text()
  if (!response.ok) throw new Error(upstreamError(response.status, raw))
  let parsed
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new Error('上游返回的不是 JSON（检查接口地址）')
  }
  // Some relays report failures inside a 200 body.
  if (parsed?.error) throw new Error('上游错误：' + (parsed.error.message || JSON.stringify(parsed.error).slice(0, 400)))
  const item = Array.isArray(parsed?.data) ? parsed.data[0] : undefined
  if (!item) throw new Error('上游没有返回图片数据')
  if (typeof item.b64_json === 'string' && item.b64_json.length > 0) {
    return { bytes: Buffer.from(item.b64_json, 'base64'), revised: item.revised_prompt }
  }
  if (typeof item.url === 'string' && item.url.length > 0) {
    const download = await fetch(item.url, { signal: AbortSignal.timeout(MODELS_TIMEOUT) })
    if (!download.ok) throw new Error(`下载上游图片失败：${download.status}`)
    return { bytes: Buffer.from(await download.arrayBuffer()), revised: item.revised_prompt }
  }
  throw new Error('上游返回里既没有 b64_json 也没有 url')
}

/** 记住最近一次工具调用的会话 id（/dispatch 投递消息时要它）。 */
let lastSessionId = ''
function rememberSession(ctx) {
  try {
    const agents = ctx && typeof ctx.get === 'function' ? ctx.get('agents') : undefined
    const agent = agents && typeof agents.currentInitiator === 'function' ? agents.currentInitiator() : undefined
    if (agent && agent.id) lastSessionId = String(agent.id)
  } catch (error) {
    /* 拿不到就算了 */
  }
  return lastSessionId
}

/** 把一段文本作为“用户消息”投递进当前会话：继续同一个对话，开新的一轮。 */
async function dispatchToConversation(ctx, text, sessionOverride) {
  const sessionId = String(sessionOverride || '').trim() || lastSessionId
  if (!sessionId) return { dispatched: false, reason: '还没有捕捉到当前会话（先在这个对话里让我展示一张图）' }
  const controller = ctx && typeof ctx.get === 'function' ? ctx.get('sessionController') : undefined
  if (!controller || typeof controller.prompt !== 'function') {
    return { dispatched: false, reason: '当前运行环境没有会话控制器' }
  }
  try {
  /* prompt(request, signal)：signal 是必填参数，内部会调用 signal.throwIfAborted()。 */
  await controller.prompt({
    requestId: 'image-studio-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8),
    sessionId,
    mode: 'queue',
    content: [{ type: 'text', text }],
  }, new AbortController().signal)
  } catch (error) {
    return { dispatched: false, reason: 'prompt 失败：' + String((error && error.message) || error), error: String((error && error.code) || ''), sessionId }
  }
  return { dispatched: true, sessionId }
}

/** 把编辑器产出的标注 / 蒙版 / 裁剪 PNG 落盘，返回路径。 */
function stageArtifacts(payload) {
  const basePath = String((payload && payload.basePath) || '')
  const dir = basePath ? dirname(basePath) : CONFIG_DIR
  mkdirSync(dir, { recursive: true })
  const stem = basePath ? basename(basePath).replace(/\.[^.]+$/, '') : 'image'
  const mark = stamp()
  const written = {}
  const save = (key, name) => {
    const data = payload[key]
    if (typeof data !== 'string' || data.length <= 64) return
    const file = join(dir, name)
    writeFileSync(file, Buffer.from(stripDataUrl(data), 'base64'))
    written[key] = file
  }
  save('annotated', stem + '-edit-' + mark + '-annotated.png')
  save('mask', stem + '-edit-' + mark + '-mask.png')
  save('crop', stem + '-edit-' + mark + '-crop.png')
  return { basePath, staged: written }
}

/** 追加一行 dispatch 诊断日志（排查“投递失败”用）。 */
function logDispatch(entry) {
  try {
    mkdirSync(CONFIG_DIR, { recursive: true })
    appendFileSync(join(CONFIG_DIR, 'dispatch.log'), JSON.stringify({ at: new Date().toISOString(), ...entry }) + '\n', 'utf8')
  } catch (error) {
    /* 诊断日志失败不影响主流程 */
  }
}

/** 文生图：POST /images/generations，返回图片字节。 */
async function requestGenerate(config, options) {
  const url = config.baseURL + '/images/generations'
  const body = { model: options.model, prompt: options.prompt, n: 1 }
  if (options.size) body.size = options.size
  const response = await fetch(url, {
    method: 'POST',
    headers: { ...authHeaders(config), 'content-type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(EDIT_TIMEOUT),
  })
  const raw = await response.text()
  if (!response.ok) throw new Error(upstreamError(response.status, raw))
  let parsed
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new Error('上游返回的不是 JSON（检查接口地址）')
  }
  if (parsed?.error) throw new Error('上游错误：' + (parsed.error.message || JSON.stringify(parsed.error).slice(0, 400)))
  const item = Array.isArray(parsed?.data) ? parsed.data[0] : undefined
  if (!item) throw new Error('上游没有返回图片数据')
  if (typeof item.b64_json === 'string' && item.b64_json.length > 0) {
    return Buffer.from(item.b64_json, 'base64')
  }
  if (typeof item.url === 'string' && item.url.length > 0) {
    const download = await fetch(item.url, { signal: AbortSignal.timeout(MODELS_TIMEOUT) })
    if (!download.ok) throw new Error(`下载上游图片失败：${download.status}`)
    return Buffer.from(await download.arrayBuffer())
  }
  throw new Error('上游返回里既没有 b64_json 也没有 url')
}

/** 把请求尺寸夹到“中转规则”里（16 的倍数、最长边、总像素），返回最终尺寸。 */
function pickSize(config, requested) {
  const wanted = String(requested || '').trim()
  const fallback = String(config.defaultSize || '3840x2160')
  if (wanted === '') return { size: fallback, adjusted: false }
  const m = /^(\d{2,5})x(\d{2,5})$/.exec(wanted)
  if (!m) return { size: fallback, adjusted: true }
  const step = config.align16 ? 16 : 1
  let w = Math.max(step, Math.floor(Number(m[1]) / step) * step)
  let h = Math.max(step, Math.floor(Number(m[2]) / step) * step)
  let adjusted = `${w}x${h}` !== wanted
  const edge = Math.max(w, h)
  if (edge > config.maxEdge) {
    const k = config.maxEdge / edge
    w = Math.max(step, Math.floor((w * k) / step) * step)
    h = Math.max(step, Math.floor((h * k) / step) * step)
    adjusted = true
  }
  if (w * h > config.maxPixels) {
    const k = Math.sqrt(config.maxPixels / (w * h))
    w = Math.max(step, Math.floor((w * k) / step) * step)
    h = Math.max(step, Math.floor((h * k) / step) * step)
    adjusted = true
  }
  return { size: `${w}x${h}`, adjusted }
}

/** 把生成的字节落盘，返回路径与真实尺寸。 */
function persistImage(config, bytes) {
  if (bytes.length < 128) throw new Error('上游返回的图片数据异常（太小）')
  const dir = config.outputDir || CONFIG_DIR
  mkdirSync(dir, { recursive: true })
  const target = join(dir, `gen-${stamp()}.png`)
  writeFileSync(target, bytes)
  const dim = pngSize(bytes)
  return { path: target, size: dim ? `${dim.width}x${dim.height}` : '', bytes: bytes.length }
}

/** 生成一张图并落盘；工具与 /image 命令共用。 */
async function generateToFile(config, options) {
  if (!config.apiKey) throw new Error('还没有配置 API Key（插件 → dsh-image-studio → 填 Key 后保存）')
  const prompt = String(options.prompt || '').trim()
  if (!prompt) throw new Error('缺少提示词')
  const model = text(options.model, config.model, 200) || config.model
  const picked = pickSize(config, options.size)
  const bytes = await requestGenerate(config, { prompt, model, size: picked.size })
  const saved = persistImage(config, bytes)
  return {
    ...saved,
    prompt,
    model,
    requested: picked.size,
    adjusted: picked.adjusted || (saved.size !== '' && saved.size !== picked.size),
  }
}

/** 用一张上传/已有的图片做底图重绘，返回路径与真实尺寸。 */
async function editToFile(config, options) {
  if (!config.apiKey) throw new Error('还没有配置 API Key（插件 → dsh-image-studio → 填 Key 后保存）')
  const prompt = String(options.prompt || '').trim()
  if (!prompt) throw new Error('缺少提示词')
  if (!options.image || options.image.length === 0) throw new Error('没有收到底图')
  const model = text(options.model, config.model, 200) || config.model
  const picked = pickSize(config, options.size)
  const bytes = await requestEdit(config, {
    model,
    prompt,
    image: options.image,
    mask: options.mask || null,
    size: config.sendSize ? picked.size : '',
    mediaType: options.mediaType,
  })
  const saved = persistImage(config, bytes.bytes)
  return { ...saved, prompt, model, requested: picked.size, adjusted: picked.adjusted }
}

/** Compose the instruction sent upstream from what the editor collected. */
function composePrompt(payload, options) {
  const lines = []
  const instruction = String(payload.instruction || '').trim()
  lines.push(instruction !== '' ? instruction : '按参考图重绘这张图片，保持整体构图与主体不变，只做必要修复。')
  if (options.hasMask) {
    lines.push('蒙版图的透明区域是需要重新生成的部分，该区域之外必须保持不变；按上面的说明补全透明区域。')
  }
  if (options.hasAnnotation) {
    lines.push('红色笔迹是用户标注，只修改标注所指的区域，其余部分保持原样。')
  }
  return lines.join('\n')
}

/* ---------------------------------------------------------------------- tool */

function toolDefinition(ctx) {
  return {
    name: 'sunburst_image_card',
    description:
      '在对话里以内嵌卡片展示一张图片。卡片左下角有“编辑”按钮：用户标注、擦除、改尺寸后点“生成”，插件会直接调用已配置的 OpenAI 兼容接口重绘并就地换图，不产生新消息、不需要再调用本工具。',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', description: '图片的绝对路径。' },
        prompt: { type: 'string', description: '这张图使用的提示词（仅用于展示）。' },
        model: { type: 'string', description: '生成这张图用的模型 id（仅用于展示）。' },
        size: { type: 'string', description: '图片尺寸，例如 2880x2880（仅用于展示）。' },
        note: { type: 'string', description: '一句话说明（仅用于展示）。' },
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
              '。用户可在卡片左下角点“编辑”标注/擦除/改尺寸，点“生成”后由插件直接重绘。',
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
      rememberSession(ctx)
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

/* --------------------------------------------------- 文生图工具（模型可调用） */

function generationTool(ctx) {
  return {
    name: 'generate_image',
    description:
      '文生图：用插件里已配置的 OpenAI 兼容通道，按提示词生成一张图片并写入本机文件，返回绝对路径。省略 size 时用插件配置的「默认尺寸」。要在对话里显示成卡片，再用 sunburst_image_card 展示返回的路径。',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        prompt: { type: 'string', description: '画面提示词，中英文都可以。' },
        size: { type: 'string', description: '可选，宽x高，例如 3840x2160；省略则用插件默认尺寸。' },
        model: { type: 'string', description: '可选模型 id；省略则用插件里「使用中」的模型。' },
      },
      required: ['prompt'],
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
          requested: { type: 'string' },
          adjusted: { type: 'boolean' },
          bytes: { type: 'number' },
        },
        required: ['path', 'prompt', 'model', 'size', 'requested', 'adjusted', 'bytes'],
      },
      render: (args, value) => {
        const v = value || {}
        return [
          {
            type: 'text',
            text:
              `已生成 ${v.size || ''} 图片（${v.model || ''}，${Math.round((v.bytes || 0) / 1048576 * 10) / 10} MB）：\n${v.path || ''}` +
              (v.adjusted ? `\n注意：请求尺寸 ${v.requested} 超出中转规则，已按 16 对齐/上限调整。` : '') +
              '\n需要展示时调用 sunburst_image_card。',
          },
        ]
      },
      presentationMeta: (args, value) => {
        const v = value || {}
        return { path: String(v.path || ''), model: String(v.model || ''), size: String(v.size || ''), prompt: String(v.prompt || '') }
      },
    },
    execute: async (args) => {
      rememberSession(ctx)
      return generateToFile(readConfig(), {
        prompt: String(args.prompt || ''),
        size: args.size,
        model: args.model,
      })
    },
  }
}

/* ------------------------------------------------------- /image 人类命令 */

/* --------------------------------------------------- 图生图工具（模型可调用） */

function editImageTool(ctx) {
  return {
    name: 'edit_image',
    description:
      '图生图：用一张本机图片（可带同尺寸 PNG 蒙版）作为底图，按提示词重绘并落盘，返回新图绝对路径。要展示时再用 sunburst_image_card。',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        imagePath: { type: 'string', description: '底图绝对路径（原图 / 标注后的图 / 裁剪后的图）。' },
        prompt: { type: 'string', description: '修改要求。' },
        maskPath: { type: 'string', description: '可选：与底图同尺寸的 PNG 蒙版（透明处即擦除区域）。' },
        size: { type: 'string', description: '可选：输出宽x高，省略则用插件默认尺寸。' },
        model: { type: 'string', description: '可选模型 id。' },
      },
      required: ['imagePath', 'prompt'],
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
          requested: { type: 'string' },
          adjusted: { type: 'boolean' },
          bytes: { type: 'number' },
        },
        required: ['path', 'prompt', 'model', 'size', 'requested', 'adjusted', 'bytes'],
      },
      render: (args, value) => {
        const v = value || {}
        return [
          {
            type: 'text',
            text: '已重绘 ' + (v.size || '') + ' 图片（' + (v.model || '') + '）：\n' + (v.path || '') + '\n需要展示时调用 sunburst_image_card。',
          },
        ]
      },
      presentationMeta: (args, value) => {
        const v = value || {}
        return { path: String(v.path || ''), model: String(v.model || ''), size: String(v.size || ''), prompt: String(v.prompt || '') }
      },
    },
    execute: async (args) => {
      rememberSession(ctx)
      const config = readConfig()
      const image = readFileSync(String(args.imagePath))
      const mask = args.maskPath ? readFileSync(String(args.maskPath)) : null
      const picked = pickSize(config, args.size)
      const model = text(args.model, config.model, 200) || config.model
      const result = await requestEdit(config, {
        model,
        prompt: String(args.prompt || ''),
        image,
        mask,
        size: config.sendSize ? picked.size : '',
      })
      const saved = persistImage(config, result.bytes)
      return {
        ...saved,
        prompt: String(args.prompt || ''),
        model,
        requested: picked.size,
        adjusted: picked.adjusted,
      }
    },
  }
}

/* -------------------------------------------------------------------- routes */

async function handleEdit(payload, config) {
  if (!config.apiKey) throw new Error('还没有配置 API Key（插件 → dsh-image-studio → 填 Key 后保存）')

  const basePath = String(payload.basePath || '')
  const instruction = String(payload.instruction || '').trim()

  // The image sent upstream: cropped result > annotated result > the original file.
  let imageBuffer
  let hasAnnotation = false
  if (typeof payload.crop === 'string' && payload.crop.length > 64) {
    imageBuffer = Buffer.from(stripDataUrl(payload.crop), 'base64')
  } else if (typeof payload.annotated === 'string' && payload.annotated.length > 64) {
    imageBuffer = Buffer.from(stripDataUrl(payload.annotated), 'base64')
    hasAnnotation = true
  } else if (basePath) {
    imageBuffer = readFileSync(basePath)
  } else {
    throw new Error('没有底图：既没有原图路径，也没有标注/裁剪结果')
  }

  const maskBuffer = typeof payload.mask === 'string' && payload.mask.length > 64
    ? Buffer.from(stripDataUrl(payload.mask), 'base64')
    : null

  // A mask only makes sense at the exact size of the image it accompanies.
  const imageSize = pngSize(imageBuffer)
  if (maskBuffer !== null) {
    const maskSize = pngSize(maskBuffer)
    if (imageSize && maskSize && (imageSize.width !== maskSize.width || imageSize.height !== maskSize.height)) {
      throw new Error(
        `蒙版尺寸 ${maskSize.width}x${maskSize.height} 与底图 ${imageSize.width}x${imageSize.height} 不一致，` +
          '请先按裁剪结果生成一次，再单独做擦除。',
      )
    }
  }

  const model = text(payload.model, config.model, 200) || config.model
  const targetW = Number(payload.targetW) || 0
  const targetH = Number(payload.targetH) || 0
  const size = config.sendSize && targetW > 0 && targetH > 0 ? `${targetW}x${targetH}` : ''

  const prompt = composePrompt({ instruction }, {
    hasMask: maskBuffer !== null,
    hasAnnotation,
  })

  const { bytes } = await requestEdit(config, {
    model,
    prompt,
    image: imageBuffer,
    mask: maskBuffer,
    size,
  })
  if (bytes.length < 128) throw new Error('上游返回的图片数据异常（太小）')

  const dir = config.outputDir || (basePath ? dirname(basePath) : CONFIG_DIR)
  mkdirSync(dir, { recursive: true })
  const stem = basePath ? basename(basePath).replace(/\.[A-Za-z0-9]+$/, '') : 'image'
  const target = join(dir, `${stem}-gen-${stamp()}.png`)
  writeFileSync(target, bytes)

  const outSize = pngSize(bytes)
  return {
    path: target,
    model,
    prompt,
    size: outSize ? `${outSize.width}x${outSize.height}` : '',
    bytes: bytes.length,
  }
}

function makeHandler(ctx) {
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

      if (sub === '/config' || sub === '/config/') {
        if (req.method === 'GET') {
          const config = readConfig()
          return sendJson(res, 200, { ok: true, config: publicConfig(config), defaults: publicConfig(DEFAULTS), file: CONFIG_FILE })
        }
        if (req.method === 'POST') {
          const patch = await readJson(req)
          const body = patch && typeof patch === 'object' ? { ...patch } : {}
          // An empty key field means "keep what is already stored".
          if (body.apiKey === '' || body.apiKey === undefined) delete body.apiKey
          delete body.apiKeySet
          const config = writeConfig(body)
          return sendJson(res, 200, { ok: true, config: publicConfig(config), file: CONFIG_FILE })
        }
        return sendJson(res, 405, { ok: false, error: '不支持的方法' })
      }

      if ((req.method === 'GET' || req.method === 'POST') && (sub === '/models' || sub === '/models/')) {
        const config = readConfig()
        const effective = { ...config }
        // The panel may try a base URL or key it has not saved yet.
        if (req.method === 'POST') {
          const body = await readJson(req)
          if (body && typeof body === 'object') {
            if (typeof body.baseURL === 'string' && body.baseURL.trim() !== '') effective.baseURL = trimBaseURL(body.baseURL)
            if (typeof body.apiKey === 'string' && body.apiKey.trim() !== '') effective.apiKey = body.apiKey.trim()
          }
        }
        const models = await listModels(effective)
        return sendJson(res, 200, { ok: true, models, baseURL: effective.baseURL })
      }

      if (req.method === 'POST' && (sub === '/edit' || sub === '/edit/')) {
        const config = readConfig()
        const payload = await readJson(req)
        const result = await handleEdit(payload && typeof payload === 'object' ? payload : {}, config)
        return sendJson(res, 200, { ok: true, ...result })
      }

      if (req.method === 'POST' && (sub === '/dispatch' || sub === '/dispatch/')) {
        const payload = await readJson(req)
        const body = payload && typeof payload === 'object' ? payload : {}
        const staged = stageArtifacts(body)
        const instruction = String(body.instruction || '').trim()
        /* 用户输入的话本身就是这一轮的消息内容；技术信息折叠在后面。 */
        const lead = instruction !== '' ? instruction : '按这些标注重绘这张图'
        const lines = [lead, '', '——', '（image-studio 上下文）']
        if (staged.basePath) lines.push('底图：' + staged.basePath)
        if (staged.staged.crop) lines.push('裁剪后的底图：' + staged.staged.crop)
        else if (staged.staged.annotated) lines.push('标注后的底图：' + staged.staged.annotated)
        if (staged.staged.mask) lines.push('蒙版：' + staged.staged.mask)
        const targetW = Number(body.targetW) || 0
        const targetH = Number(body.targetH) || 0
        if (targetW > 0 && targetH > 0) lines.push('目标尺寸：' + targetW + 'x' + targetH)
        lines.push('完成后用 sunburst_image_card 展示结果')
        const dispatched = await dispatchToConversation(ctx, lines.join('\n'), body.sessionId)
        logDispatch({
          sessionFromClient: String(body.sessionId || ''),
          lastSessionId,
          basePath: staged.basePath,
          stagedKeys: Object.keys(staged.staged),
          instructionLength: instruction.length,
          dispatched: dispatched.dispatched,
          reason: dispatched.reason || '',
          error: dispatched.error || '',
        })
        return sendJson(res, 200, {
          ok: true,
          dispatched: dispatched.dispatched,
          reason: dispatched.reason || '',
          staged: staged.staged,
        })
      }

      if (req.method === 'GET' && (sub === '/dispatch/status' || sub === '/dispatch/status/')) {
        return sendJson(res, 200, {
          ok: true,
          lastSessionId,
          hasSessionController: !!(ctx && typeof ctx.get === 'function' && ctx.get('sessionController')),
        })
      }

      return sendJson(res, 404, { ok: false, error: '未知接口' })
    } catch (error) {
      const message = String((error && error.message) || error)
      const aborted = error && (error.name === 'TimeoutError' || error.name === 'AbortError')
      return sendJson(res, 200, {
        ok: false,
        error: aborted ? '上游请求超时（图片生成可能还在跑，稍后可重试）' : message,
      })
    }
  }
}

export function apply(ctx) {
  ctx.effect(() => ctx.tools.register(toolDefinition(ctx)), 'dsh-image-studio: sunburst_image_card tool')
  ctx.effect(() => ctx.tools.register(generationTool(ctx)), 'dsh-image-studio: generate_image tool')
  ctx.effect(() => ctx.tools.register(editImageTool(ctx)), 'dsh-image-studio: edit_image tool')
  ctx.effect(
    () => ctx.webServer.register({ kind: 'prefix', path: ROUTE, handler: makeHandler(ctx) }),
    'dsh-image-studio: image + config + models + edit routes',
  )

}
