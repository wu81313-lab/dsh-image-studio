/**
 * dsh-image-studio — Client half.
 *
 * Registers:
 *   tool.call.toolview / key "sunburst_image_card"  → the image card with the
 *     编辑 button pinned to the image's bottom-left corner.
 *   shell.overlay / id "sunburst-image-editor"      → the full editor
 *     (标注 / 擦除 / 调整尺寸) that redraws the image in place.
 *   plugins.bundle.config / main / sidebar.panellist → 图像工作台 settings panel.
 *
 * Everything talks to the Host half over its own same-origin routes, so no
 * base64 travels through RPC and 4K PNGs load as fast as the browser can.
 */
window.__ModuleLoader__.load({
	id: "dsh-image-studio",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;

		var ReactNS = require("react");
		var React = ReactNS && ReactNS.createElement ? ReactNS : ReactNS.default;
		var h = React.createElement;

		var ROUTE = "/dsh-image-studio";
		var STYLE_ID = "dsh-image-studio/style";
		var CSS = [
			".sic-card{display:flex;flex-direction:column;gap:8px;padding:6px 0 2px}",
			".sic-frame{position:relative;display:inline-block;max-width:100%;border-radius:12px;overflow:hidden;background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1);line-height:0}",
			".sic-img{display:block;max-width:100%;max-height:460px;cursor:zoom-in}",
			".sic-edit{position:absolute;left:10px;bottom:10px;display:inline-flex;align-items:center;gap:6px;padding:6px 12px 6px 10px;border-radius:999px;border:1px solid rgba(255,255,255,.28);background:rgba(20,20,22,.62);color:#fff;font-size:12.5px;font-weight:500;cursor:pointer;backdrop-filter:blur(8px);line-height:1;transition:background .15s}",
			".sic-edit:hover{background:rgba(20,20,22,.86)}",
			".sic-edit svg{width:13px;height:13px}",
			".sic-meta{display:flex;align-items:center;gap:10px;font-size:12px;color:var(--dsw-alias-label-secondary);max-width:100%}",
			".sic-msg{margin-top:6px;font-size:12px;line-height:1.5;color:var(--dsw-alias-label-secondary)}",
			".sic-msg.err{color:var(--dsw-alias-state-error-primary)}",
			".sic-dock{position:fixed;right:20px;bottom:20px;width:320px;max-width:calc(100vw - 40px);background:var(--dsw-alias-bg-base);border:1px solid var(--dsw-alias-border-l1);border-radius:12px;box-shadow:0 12px 32px rgba(0,0,0,.18);padding:10px;z-index:2147483000;display:flex;flex-direction:column;gap:8px}",
			".sic-dockhead{display:flex;align-items:center;justify-content:space-between;font-size:12.5px;color:var(--dsw-alias-label-primary)}",
			".sic-dockx{border:0;background:transparent;color:var(--dsw-alias-label-secondary);font-size:16px;line-height:1;cursor:pointer;padding:0 2px}",
			".sic-dockimg{width:100%;max-height:190px;object-fit:contain;border-radius:8px;background:var(--dsw-alias-bg-layer-2);cursor:pointer}",
			".sic-dockpath{font-size:11px;color:var(--dsw-alias-label-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
			".sic-dockrow{display:flex;gap:8px;justify-content:flex-end}",
			".sic-inline-wrap{position:relative;display:inline-block;max-width:100%}",
			".sic-inline-edit{position:absolute;left:8px;bottom:8px;display:inline-flex;align-items:center;gap:4px;padding:4px 9px;border:1px solid rgba(255,255,255,.5);border-radius:999px;background:rgba(20,20,24,.72);color:#fff;font-size:12px;line-height:1.4;cursor:pointer;backdrop-filter:blur(4px);font-family:inherit}",
			".sic-inline-edit:hover{background:rgba(20,20,24,.88)}",
			".sic-prompt{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:420px;opacity:.8}",
			".sic-copy{cursor:pointer;text-decoration:underline;text-underline-offset:3px;white-space:nowrap}",
			".sic-loading{min-width:200px;min-height:96px;display:flex;align-items:center;justify-content:center;font-size:12px;color:var(--dsw-alias-state-error-primary);padding:12px 16px;text-align:center}",
			".sic-backdrop{position:fixed;inset:0;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;pointer-events:auto;z-index:60}",
			".sic-panel{display:flex;flex-direction:column;width:min(1080px,94vw);height:min(88vh,940px);background:var(--dsw-alias-bg-overlay);border:1px solid var(--dsw-alias-border-l2);border-radius:16px;overflow:hidden;box-shadow:0 24px 60px rgba(0,0,0,.45)}",
			".sic-head{display:flex;align-items:center;gap:12px;padding:12px 16px;border-bottom:1px solid var(--dsw-alias-border-l1);flex:0 0 auto}",
			".sic-title{font-size:14px;font-weight:600;color:var(--dsw-alias-label-primary);white-space:nowrap}",
			".sic-path{flex:1;min-width:0;font-size:11.5px;color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
			".sic-x{border:none;background:transparent;color:var(--dsw-alias-label-secondary);font-size:19px;line-height:1;cursor:pointer;padding:2px 8px;border-radius:8px}",
			".sic-x:hover{background:var(--dsw-alias-bg-layer-2)}",
			".sic-tools{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:10px 16px;border-bottom:1px solid var(--dsw-alias-border-l1);flex:0 0 auto}",
			".sic-tab{padding:6px 15px;border-radius:999px;border:1px solid var(--dsw-alias-border-l1);background:transparent;color:var(--dsw-alias-label-primary);font-size:12.5px;cursor:pointer;line-height:1.2}",
			".sic-tab.on{background:var(--dsw-alias-brand-primary);border-color:transparent;color:#fff}",
			".sic-sub{padding:5px 11px;border-radius:8px;border:1px solid var(--dsw-alias-border-l1);background:transparent;color:var(--dsw-alias-label-secondary);font-size:12px;cursor:pointer}",
			".sic-sub.on{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary)}",
			".sic-div{width:1px;height:20px;background:var(--dsw-alias-border-l1)}",
			".sic-tip{font-size:12px;color:var(--dsw-alias-label-secondary)}",
			".sic-stage{flex:1 1 auto;display:flex;align-items:center;justify-content:center;overflow:auto;padding:16px;background:var(--dsw-alias-bg-base);min-height:0}",
			".sic-canvas{border-radius:6px;box-shadow:0 2px 16px rgba(0,0,0,.32);touch-action:none;cursor:crosshair;max-width:none}",
			".sic-foot{display:flex;flex-direction:column;gap:9px;padding:12px 16px;border-top:1px solid var(--dsw-alias-border-l1);flex:0 0 auto}",
			".sic-note{width:100%;box-sizing:border-box;resize:vertical;min-height:54px;border-radius:10px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);padding:9px 11px;font:inherit;font-size:13px;outline:none}",
			".sic-note:focus{border-color:var(--dsw-alias-brand-primary)}",
			".sic-row{display:flex;align-items:center;gap:10px;justify-content:flex-end}",
			".sic-btn{padding:8px 18px;border-radius:10px;border:1px solid var(--dsw-alias-border-l1);background:transparent;color:var(--dsw-alias-label-primary);font-size:13px;cursor:pointer}",
			".sic-btn.pri{background:var(--dsw-alias-brand-primary);border-color:transparent;color:#fff;font-weight:500}",
			".sic-btn:disabled{opacity:.5;cursor:not-allowed}",
			".sic-hint{font-size:12px;color:var(--dsw-alias-label-secondary);margin-right:auto;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
			".sic-err{font-size:12px;color:var(--dsw-alias-state-error-primary);white-space:pre-wrap;max-height:150px;overflow:auto}",
			".sic-num{width:74px;padding:5px 8px;border-radius:8px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font-size:12px}",
			".sic-color{width:28px;height:24px;padding:0;border:1px solid var(--dsw-alias-border-l1);border-radius:6px;background:transparent;cursor:pointer}",
			".sic-range{width:110px}",
			".sic-rangewrap{display:inline-flex;align-items:center;gap:6px;font-size:12px;color:var(--dsw-alias-label-secondary)}",
			".sic-cfg{display:flex;flex-direction:column;gap:14px;padding:2px 0 4px}",
			".sic-cfg-group{border:1px solid var(--dsw-alias-border-l1);border-radius:12px;background:var(--dsw-alias-bg-layer-1);overflow:hidden}",
			".sic-cfg-head{display:flex;align-items:center;gap:10px;padding:11px 14px;border-bottom:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2)}",
			".sic-cfg-title{font-size:13.5px;font-weight:600;color:var(--dsw-alias-label-primary)}",
			".sic-cfg-tag{margin-left:auto;font-size:11.5px;color:var(--dsw-alias-label-secondary);white-space:nowrap}",
			".sic-cfg-body{display:flex;flex-direction:column;gap:14px;padding:14px}",
			".sic-cfg-field{display:flex;flex-direction:column;gap:6px}",
			".sic-cfg-label{font-size:12.5px;font-weight:500;color:var(--dsw-alias-label-primary)}",
			".sic-cfg-help{font-size:11.5px;line-height:1.55;color:var(--dsw-alias-label-secondary)}",
			".sic-cfg-input{width:100%;box-sizing:border-box;padding:8px 10px;border-radius:8px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:12.5px;outline:none}",
			".sic-cfg-input:focus{border-color:var(--dsw-alias-brand-primary)}",
			".sic-cfg-num{max-width:150px}",
			".sic-cfg-check{display:inline-flex;align-items:center;gap:8px;font-size:12.5px;color:var(--dsw-alias-label-primary);cursor:pointer;user-select:none}",
			".sic-cfg-checks{display:flex;flex-direction:column;gap:2px;max-height:300px;overflow:auto;padding:2px 0;border-radius:8px}",
			".sic-cfg-line{display:flex;align-items:center;gap:10px;flex-wrap:wrap}",
			".sic-cfg-actions{display:flex;align-items:center;gap:10px;flex-wrap:wrap}",
			".sic-cfg-msg{font-size:12px;color:var(--dsw-alias-label-secondary)}",
			".sic-cfg-msg.err{color:var(--dsw-alias-state-error-primary)}",
			".sic-cfg-msg.ok{color:var(--dsw-alias-brand-primary)}",
			".sic-cfg-path{font-size:11px;color:var(--dsw-alias-label-secondary);word-break:break-all;opacity:.85}",
			".sic-page{height:100%;overflow:auto;padding:22px 26px 48px;box-sizing:border-box}",
			".sic-pagehead{margin-bottom:16px}",
			".sic-pagetitle{font-size:17px;font-weight:600;margin:0 0 6px;color:var(--dsw-alias-label-primary)}",
			".sic-pagesub{font-size:12.5px;line-height:1.6;margin:0;color:var(--dsw-alias-label-secondary);max-width:760px}",
			".sic-cfg-notice{display:flex;align-items:flex-start;gap:8px;flex-basis:100%;padding:8px 10px;border-radius:8px;border:1px solid var(--dsw-alias-border-l1);border-left:3px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2);font-size:12px;line-height:1.55;color:var(--dsw-alias-label-secondary);white-space:pre-wrap}",
			".sic-cfg-notice.ok{border-left-color:var(--dsw-alias-brand-primary)}",
			".sic-cfg-notice.err{border-left-color:var(--dsw-alias-state-error-primary)}",
			".sic-spin{width:11px;height:11px;flex:0 0 auto;margin-top:2px;border-radius:50%;border:2px solid var(--dsw-alias-border-l2);border-top-color:var(--dsw-alias-brand-primary);animation:sic-spin .8s linear infinite}",
			"@keyframes sic-spin{to{transform:rotate(360deg)}}",
			".sic-tag{display:inline-flex;align-items:center;gap:4px;padding:1px 8px;border-radius:999px;border:1px solid var(--dsw-alias-border-l1);font-size:11px;line-height:1.7;color:var(--dsw-alias-label-secondary);white-space:nowrap}",
			".sic-tag.saved{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary)}",
			".sic-tag.pending{border-style:dashed}",
			".sic-cfg-checkrow{display:flex;align-items:center;gap:8px;padding:5px 8px;border-radius:8px;border:1px solid transparent;cursor:pointer;max-width:660px}",
			".sic-cfg-checkrow:hover{background:var(--dsw-alias-bg-layer-2)}",
			".sic-cfg-checkrow.off{opacity:.66}",
			".sic-cfg-checkrow.on{border-color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-bg-layer-2)}",
			".sic-cfg-checkrow input[type=radio],.sic-cfg-checkrow input[type=checkbox]{accent-color:var(--dsw-alias-brand-primary);margin:0;flex:0 0 auto;width:13px;height:13px}",
			".sic-cfg-checkid{font-size:12.5px;color:var(--dsw-alias-label-primary);font-family:ui-monospace,Consolas,monospace;overflow:hidden;text-overflow:ellipsis;max-width:52%}",
			".sic-cfg-checktags{display:flex;align-items:center;gap:6px;margin-left:auto;flex-wrap:wrap;justify-content:flex-end}",
			".sic-cfg-mini{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:11.5px;color:var(--dsw-alias-label-secondary)}",
			".sic-cfg-stackcol{display:flex;flex-direction:column;gap:8px}",
			".sic-cfg-unitwrap{display:flex;align-items:center;gap:8px}",
			".sic-cfg-unit{font-size:11.5px;color:var(--dsw-alias-label-secondary);white-space:nowrap}",
			".sic-cfg-sizes{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:6px}",
			".sic-cfg-size{display:flex;flex-direction:column;gap:2px;align-items:flex-start;padding:6px 10px;border-radius:8px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-base);font-size:12px;color:var(--dsw-alias-label-secondary);cursor:pointer;text-align:left;font-family:inherit}",
			".sic-cfg-size.sel{border-color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-bg-layer-2)}",
			".sic-cfg-size.sel b{color:var(--dsw-alias-brand-primary)}",
			".sic-cfg-size b{font-size:11px;font-weight:500;color:var(--dsw-alias-label-secondary)}",
			".sic-cfg-size-dim{font-size:12.5px;font-family:ui-monospace,Consolas,monospace;color:var(--dsw-alias-label-primary)}",
			".sic-cfg-size-meta{font-size:11px;color:var(--dsw-alias-label-secondary)}",
			".sic-cfg-size.off{opacity:.6;border-style:dashed}",
			".sic-cfg-warn{font-size:11.5px;line-height:1.55;color:var(--dsw-alias-state-error-primary)}",
		].join("\n");

		if (typeof document !== "undefined" && document.querySelector('style[data-plugin-css="' + STYLE_ID + '"]') === null) {
			var styleTag = document.createElement("style");
			styleTag.dataset.plugin = "dsh-image-studio";
			styleTag.dataset.pluginCss = STYLE_ID;
			styleTag.textContent = CSS;
			document.head.appendChild(styleTag);
		}

		function imageUrl(path) {
			return ROUTE + "/image?path=" + encodeURIComponent(path) + "&t=" + Date.now();
		}

		/* ---------------------------------------------------------- 通道配置（cfg） */
		var cfg = {
			label: "OpenAI 兼容", baseURL: "", model: "", models: [],
			maxEdge: 3840, maxRatio: 3, minPixels: 655360, maxPixels: 8294400,
			align16: true, sendSize: true, defaultSize: "3840x2160", outputDir: "", apiKeySet: false,
		};
		var cfgSubs = [];
		function setCfg(next) {
			cfg = Object.assign({}, cfg, next || {});
			var list = cfgSubs.slice();
			for (var ci = 0; ci < list.length; ci++) {
				try { list[ci](); } catch (e) { /* 订阅方异常不影响配置更新 */ }
			}
		}
		function useCfg() {
			var pair = React.useState(0);
			var bump = pair[1];
			React.useEffect(function () {
				var f = function () { bump(function (n) { return n + 1; }); };
				cfgSubs.push(f);
				return function () { cfgSubs = cfgSubs.filter(function (g) { return g !== f; }); };
			}, []);
			return cfg;
		}
		function loadConfig() {
			return fetch(ROUTE + "/config")
				.then(function (r) { return r.json(); })
				.then(function (data) {
					if (data && data.ok === true && data.config) setCfg(data.config);
					return cfg;
				})
				.catch(function () { return cfg; });
		}
		function modelChoices() {
			var list = [String(cfg.model || "")].concat(cfg.models || []);
			var out = [];
			for (var mi = 0; mi < list.length; mi++) {
				if (list[mi] && out.indexOf(list[mi]) < 0) out.push(list[mi]);
			}
			return out;
		}

		/* ------------------------------------------------------------ 编辑器状态 */
		var store = {
			rev: 0, open: false, path: "", url: "", prompt: "", model: "", size: "",
			error: "", busy: false, note: "", edits: {}, waited: 0, pending: {}, failed: {}, dock: null, notice: "", sessionId: "",
		};

		/* 后台生成期间每秒重绘一次，让卡片上的“生成中… Ns”走字。 */
		var pendingTimer = null;
		function ensureTicker() {
			if (pendingTimer) return;
			pendingTimer = setInterval(function () {
				var any = false;
				for (var key in store.pending) { any = true; break; }
				if (!any) {
					clearInterval(pendingTimer);
					pendingTimer = null;
					return;
				}
				set({});
			}, 1000);
		}
		var subs = [];
		function set(patch) {
			for (var k in patch) store[k] = patch[k];
			store.rev = store.rev + 1;
			var list = subs.slice();
			for (var i = 0; i < list.length; i++) list[i]();
		}
		function useStore() {
			var pair = React.useState(0);
			var bump = pair[1];
			React.useEffect(function () {
				var f = function () { bump(function (n) { return n + 1; }); };
				subs.push(f);
				return function () { subs = subs.filter(function (g) { return g !== f; }); };
			}, []);
			return store;
		}

		var ed = {
			img: null, W: 0, H: 0, dw: 0, dh: 0, scale: 1, ready: false,
			mode: "annotate", tool: "brush", color: "#ff2d55", brush: 18,
			strokes: [], erase: [], crop: null, aspect: "free",
			targetW: 0, targetH: 0, drag: null, canvas: null,
		};

		function ruleEdge() { return Math.max(64, Number(cfg.maxEdge) || 3840); }
		function ruleRatio() { return Math.max(1, Number(cfg.maxRatio) || 3); }
		function ruleMinPx() { return Math.max(1, Number(cfg.minPixels) || 655360); }
		function ruleMaxPx() { return Math.max(1, Number(cfg.maxPixels) || 8294400); }
		function use16() { return cfg.align16 !== false; }

		function round16(v) {
			if (!use16()) return Math.max(1, Math.round(v));
			return Math.max(16, Math.round(v / 16) * 16);
		}
		function fitValid(w, h) {
			var edge = ruleEdge();
			var ratio = ruleRatio();
			var minPx = ruleMinPx();
			var maxPx = ruleMaxPx();
			var a = round16(w);
			var b = round16(h);
			if (a / b > ratio) a = round16(b * ratio);
			if (b / a > ratio) b = round16(a * ratio);
			var m = Math.max(a, b);
			if (m > edge) { var k0 = edge / m; a = round16(a * k0); b = round16(b * k0); }
			var guard = 0;
			while (a * b < minPx && guard < 60) { a = round16(a * 1.12); b = round16(b * 1.12); guard++; }
			m = Math.max(a, b);
			if (m > edge) { var k1 = edge / m; a = round16(a * k1); b = round16(b * k1); }
			guard = 0;
			while (a * b > maxPx && guard < 60) { a = round16(a * 0.94); b = round16(b * 0.94); guard++; }
			return [a, b];
		}
		function sizeWarn(w, h) {
			if (!w || !h) return "";
			if (use16() && (w % 16 !== 0 || h % 16 !== 0)) return "宽高必须是 16 的倍数";
			if (Math.max(w, h) > ruleEdge()) return "最长边不能超过 " + ruleEdge();
			if (w / h > ruleRatio() || h / w > ruleRatio()) return "长宽比不能超过 " + ruleRatio() + ":1";
			var px = w * h;
			if (px < ruleMinPx()) return "总像素过小（需 ≥ " + ruleMinPx() + "）";
			if (px > ruleMaxPx()) return "总像素过大（需 ≤ " + ruleMaxPx() + "）";
			return "";
		}

		function parseSize(value) {
			var m = /^(\d{2,5})x(\d{2,5})$/.exec(String(value || "").trim());
			if (!m) return null;
			var w = Number(m[1]);
			var hgt = Number(m[2]);
			if (!(w > 0 && hgt > 0)) return null;
			return [w, hgt];
		}

		function fit() {
			var maxW = Math.min(1020, Math.max(420, window.innerWidth - 180));
			var maxH = Math.max(300, window.innerHeight - 330);
			var k = Math.min(maxW / ed.W, maxH / ed.H, 1);
			ed.dw = Math.max(1, Math.round(ed.W * k));
			ed.dh = Math.max(1, Math.round(ed.H * k));
			ed.scale = ed.dw / ed.W;
			if (!ed.crop) {
				var preset = parseSize(cfg.defaultSize);
				if (preset) {
					ed.targetW = preset[0];
					ed.targetH = preset[1];
				} else {
					var v = fitValid(ed.W, ed.H);
					ed.targetW = v[0];
					ed.targetH = v[1];
				}
			} else {
				syncTarget();
			}
		}
		function initEditor(url) {
			ed.ready = false;
			ed.img = null;
			ed.strokes = [];
			ed.erase = [];
			ed.crop = null;
			ed.aspect = "free";
			ed.mode = "annotate";
			ed.tool = "brush";
			ed.drag = null;
			var img = new Image();
			img.onload = function () {
				ed.img = img;
				ed.W = img.naturalWidth || img.width;
				ed.H = img.naturalHeight || img.height;
				fit();
				ed.ready = true;
				set({});
			};
			var failedOnce = false;
			img.onerror = function () {
				if (!failedOnce) {
					failedOnce = true;
					/* 兜底：先抓成 blob 再交给 <img>，绕开可能的 CSP / 直接加载限制 */
					fetch(url)
						.then(function (res) {
							if (!res.ok) throw new Error("HTTP " + res.status);
							return res.blob();
						})
						.then(function (blob) {
							var again = new Image();
							again.onload = img.onload;
							again.onerror = function () { set({ error: "图片解码失败：" + url }); };
							again.src = URL.createObjectURL(blob);
						})
						.catch(function (error) {
							set({ error: "图片解码失败：" + String((error && error.message) || error) + " ← " + url });
						});
					return;
				}
				set({ error: "图片解码失败：" + url });
			};
			img.src = url;
		}

		function drawStroke(g, st, k) {
			var color = st.color || "#ff2d55";
			var w = Math.max(1, (st.size || 12) * k);
			g.strokeStyle = color;
			g.fillStyle = color;
			g.lineWidth = w;
			g.lineCap = "round";
			g.lineJoin = "round";
			if (st.type === "rect") {
				var ra = st.pts[0];
				var rb = st.pts[st.pts.length - 1];
				g.strokeRect(Math.min(ra.x, rb.x) * k, Math.min(ra.y, rb.y) * k, Math.abs(rb.x - ra.x) * k, Math.abs(rb.y - ra.y) * k);
				return;
			}
			if (st.type === "arrow") {
				var aa = st.pts[0];
				var ab = st.pts[st.pts.length - 1];
				var ax = aa.x * k, ay = aa.y * k, bx = ab.x * k, by = ab.y * k;
				var ang = Math.atan2(by - ay, bx - ax);
				var L = Math.max(w * 2.6, 14 * k);
				g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
				g.beginPath();
				g.moveTo(bx, by); g.lineTo(bx - L * Math.cos(ang - 0.42), by - L * Math.sin(ang - 0.42));
				g.moveTo(bx, by); g.lineTo(bx - L * Math.cos(ang + 0.42), by - L * Math.sin(ang + 0.42));
				g.stroke();
				return;
			}
			g.beginPath();
			for (var i = 0; i < st.pts.length; i++) {
				var p = st.pts[i];
				if (i === 0) g.moveTo(p.x * k, p.y * k);
				else g.lineTo(p.x * k, p.y * k);
			}
			if (st.pts.length === 1) g.lineTo(st.pts[0].x * k + 0.4, st.pts[0].y * k + 0.4);
			g.stroke();
		}

		function cropHandles() {
			var c = ed.crop;
			if (!c) return [];
			return [
				{ id: "nw", x: c.x, y: c.y },
				{ id: "ne", x: c.x + c.w, y: c.y },
				{ id: "sw", x: c.x, y: c.y + c.h },
				{ id: "se", x: c.x + c.w, y: c.y + c.h },
			];
		}

		function redraw() {
			var cv = ed.canvas;
			if (!cv || !ed.img || !ed.ready) return;
			var g = cv.getContext("2d");
			g.clearRect(0, 0, ed.dw, ed.dh);
			g.drawImage(ed.img, 0, 0, ed.dw, ed.dh);
			for (var i = 0; i < ed.strokes.length; i++) drawStroke(g, ed.strokes[i], 1);
			if (ed.erase.length > 0) {
				g.save();
				g.globalAlpha = 0.42;
				for (var j = 0; j < ed.erase.length; j++) drawStroke(g, ed.erase[j], 1);
				g.restore();
			}
			if (ed.mode === "resize" && ed.crop) {
				var c = ed.crop;
				g.save();
				g.fillStyle = "rgba(0,0,0,.45)";
				g.fillRect(0, 0, ed.dw, ed.dh);
				g.clearRect(c.x, c.y, c.w, c.h);
				g.drawImage(ed.img, c.x, c.y, c.w, c.h, c.x, c.y, c.w, c.h);
				g.strokeStyle = "rgba(255,255,255,.95)";
				g.lineWidth = 1.5;
				g.setLineDash([6, 5]);
				g.strokeRect(c.x, c.y, c.w, c.h);
				g.setLineDash([]);
				var hs = cropHandles();
				for (var n = 0; n < hs.length; n++) {
					g.fillStyle = "#ffffff";
					g.fillRect(hs[n].x - 5, hs[n].y - 5, 10, 10);
					g.strokeStyle = "rgba(0,0,0,.6)";
					g.lineWidth = 1;
					g.strokeRect(hs[n].x - 5, hs[n].y - 5, 10, 10);
				}
				g.restore();
			}
		}

		function localPoint(ev) {
			var r = ev.currentTarget.getBoundingClientRect();
			return { x: ev.clientX - r.left, y: ev.clientY - r.top };
		}
		function clampCrop(c) {
			var min = 24;
			var w = Math.max(min, Math.min(c.w, ed.dw));
			var hgt = Math.max(min, Math.min(c.h, ed.dh));
			var x = Math.max(0, Math.min(c.x, ed.dw - w));
			var y = Math.max(0, Math.min(c.y, ed.dh - hgt));
			return { x: x, y: y, w: w, h: hgt };
		}
		function applyAspect(c, corner) {
			if (ed.aspect === "free" || !ed.aspect) return c;
			var parts = String(ed.aspect).split(":");
			var ar = Number(parts[0]) / Number(parts[1]);
			var w = c.w;
			var hgt = c.h;
			if (w / hgt > ar) w = hgt * ar;
			else hgt = w / ar;
			var right = c.x + c.w;
			var bottom = c.y + c.h;
			var x = c.x;
			var y = c.y;
			if (corner === "nw" || corner === "sw") x = right - w;
			if (corner === "nw" || corner === "ne") y = bottom - hgt;
			return { x: x, y: y, w: w, h: hgt };
		}
		function syncTarget() {
			if (!ed.crop) return;
			var k = 1 / ed.scale;
			var v = fitValid(ed.crop.w * k, ed.crop.h * k);
			ed.targetW = v[0];
			ed.targetH = v[1];
		}
		function setCropAspect(a) {
			ed.aspect = a;
			var w = ed.dw;
			var hgt = ed.dh;
			if (a !== "free") {
				var parts = String(a).split(":");
				var ar = Number(parts[0]) / Number(parts[1]);
				if (w / hgt > ar) w = hgt * ar;
				else hgt = w / ar;
			}
			ed.crop = clampCrop({ x: (ed.dw - w) / 2, y: (ed.dh - hgt) / 2, w: w, h: hgt });
			syncTarget();
			set({});
		}

		function onDown(ev) {
			if (!ed.ready) return;
			var p = localPoint(ev);
			if (ed.mode === "resize") {
				var corner = null;
				var hs = cropHandles();
				for (var i = 0; i < hs.length; i++) {
					if (Math.abs(p.x - hs[i].x) <= 10 && Math.abs(p.y - hs[i].y) <= 10) corner = hs[i].id;
				}
				if (corner) {
					ed.drag = { kind: "resize", corner: corner, rect: { x: ed.crop.x, y: ed.crop.y, w: ed.crop.w, h: ed.crop.h } };
				} else if (ed.crop && p.x >= ed.crop.x && p.x <= ed.crop.x + ed.crop.w && p.y >= ed.crop.y && p.y <= ed.crop.y + ed.crop.h) {
					ed.drag = { kind: "move", start: p, rect: { x: ed.crop.x, y: ed.crop.y, w: ed.crop.w, h: ed.crop.h } };
				} else {
					ed.drag = { kind: "new", start: p };
					ed.crop = clampCrop({ x: p.x, y: p.y, w: 24, h: 24 });
				}
				set({});
				return;
			}
			var isErase = ed.mode === "erase";
			var st = { type: isErase ? "brush" : ed.tool, color: ed.color, size: ed.brush, pts: [{ x: p.x, y: p.y }] };
			if (isErase) ed.erase.push(st);
			else ed.strokes.push(st);
			ed.drag = { kind: "stroke", stroke: st };
			set({});
		}
		function onMove(ev) {
			if (!ed.drag || !ed.ready) return;
			var p = localPoint(ev);
			var d = ed.drag;
			if (d.kind === "stroke") {
				var st = d.stroke;
				if (st.type === "brush") st.pts.push({ x: p.x, y: p.y });
				else st.pts[1] = { x: p.x, y: p.y };
				set({});
				return;
			}
			if (d.kind === "move") {
				ed.crop = clampCrop({ x: d.rect.x + (p.x - d.start.x), y: d.rect.y + (p.y - d.start.y), w: d.rect.w, h: d.rect.h });
				set({});
				return;
			}
			if (d.kind === "new") {
				ed.crop = clampCrop({
					x: Math.min(d.start.x, p.x),
					y: Math.min(d.start.y, p.y),
					w: Math.abs(p.x - d.start.x),
					h: Math.abs(p.y - d.start.y),
				});
				set({});
				return;
			}
			if (d.kind === "resize") {
				var r = d.rect;
				var x = r.x;
				var y = r.y;
				var w = r.w;
				var hgt = r.h;
				var right = r.x + r.w;
				var bottom = r.y + r.h;
				if (d.corner === "se") { w = p.x - r.x; hgt = p.y - r.y; }
				if (d.corner === "sw") { w = right - p.x; hgt = p.y - r.y; x = p.x; }
				if (d.corner === "ne") { w = p.x - r.x; hgt = bottom - p.y; y = p.y; }
				if (d.corner === "nw") { w = right - p.x; hgt = bottom - p.y; x = p.x; y = p.y; }
				ed.crop = clampCrop(applyAspect({ x: x, y: y, w: w, h: hgt }, d.corner));
				set({});
			}
		}
		function onUp() {
			if (!ed.drag) return;
			var kind = ed.drag.kind;
			ed.drag = null;
			if (kind !== "stroke" && ed.crop) {
				ed.crop = clampCrop(ed.crop);
				syncTarget();
			}
			set({});
		}

		function undo() {
			if (ed.mode === "erase") { ed.erase.pop(); set({}); return; }
			if (ed.mode === "resize") { ed.crop = null; set({}); return; }
			ed.strokes.pop();
			set({});
		}
		function clearAll() {
			if (ed.mode === "erase") ed.erase = [];
			else if (ed.mode === "resize") ed.crop = null;
			else ed.strokes = [];
			set({});
		}

		function renderAnnotated() {
			if (ed.strokes.length === 0) return null;
			var c = document.createElement("canvas");
			c.width = ed.W;
			c.height = ed.H;
			var g = c.getContext("2d");
			g.drawImage(ed.img, 0, 0, ed.W, ed.H);
			var k = 1 / ed.scale;
			for (var i = 0; i < ed.strokes.length; i++) drawStroke(g, ed.strokes[i], k);
			return c.toDataURL("image/png");
		}
		function renderMask() {
			if (ed.erase.length === 0) return null;
			var c = document.createElement("canvas");
			c.width = ed.W;
			c.height = ed.H;
			var g = c.getContext("2d");
			g.fillStyle = "#000000";
			g.fillRect(0, 0, ed.W, ed.H);
			g.globalCompositeOperation = "destination-out";
			var k = 1 / ed.scale;
			for (var i = 0; i < ed.erase.length; i++) drawStroke(g, ed.erase[i], k);
			g.globalCompositeOperation = "source-over";
			return c.toDataURL("image/png");
		}
		function renderCrop() {
			if (!ed.crop) return null;
			var k = 1 / ed.scale;
			var sx = Math.round(ed.crop.x * k);
			var sy = Math.round(ed.crop.y * k);
			var sw = Math.max(1, Math.round(ed.crop.w * k));
			var sh = Math.max(1, Math.round(ed.crop.h * k));
			var c = document.createElement("canvas");
			c.width = ed.targetW;
			c.height = ed.targetH;
			var g = c.getContext("2d");
			g.imageSmoothingQuality = "high";
			g.drawImage(ed.img, sx, sy, sw, sh, 0, 0, ed.targetW, ed.targetH);
			return c.toDataURL("image/png");
		}

		async function submit() {
			var base = store.path
			if (!base) return
			if (store.pending && store.pending[base]) return
			var payload = {
				basePath: base,
				instruction: String(store.note || ""),
				model: String(store.model || cfg.model || ""),
				targetW: ed.targetW || 0,
				targetH: ed.targetH || 0,
				annotated: renderAnnotated(),
				mask: renderMask(),
				crop: renderCrop(),
				sessionId: String(store.sessionId || ""),
			};
			/* 首选：把「修改要求 + 标注/蒙版/尺寸」作为一条用户消息投递进当前会话，
			   让新一轮去生成 —— 新图会作为新的卡片消息出现在对话末尾。 */
			set({ open: false, busy: true, error: "", notice: "" });
			try {
				var dres = await fetch(ROUTE + "/dispatch", {
					method: "POST",
					headers: { "content-type": "application/json" },
					body: JSON.stringify(payload),
				});
				var djson = await dres.json();
				if (djson && djson.ok === true && djson.dispatched === true) {
					set({ busy: false, notice: "已作为新消息发到当前对话，正在生成…" });
					clearNoticeLater();
					return;
				}
				if (djson && djson.dispatched === false) {
					set({ notice: "投递失败：" + (djson.reason || "未知原因") + " —— 已改为本地重绘" });
					clearNoticeLater();
				}
			} catch (error) {
				/* 投递不了就走本地生成 */
			}
			/* 回退：本地直接调用上游重绘，并就地换图 */
			var pending = Object.assign({}, store.pending);
			pending[base] = { startedAt: Date.now() };
			var failedMap = Object.assign({}, store.failed);
			delete failedMap[base];
			set({ busy: true, error: "", pending: pending, failed: failedMap });
			ensureTicker();
			try {
				var res = await fetch(ROUTE + "/edit", {
					method: "POST",
					headers: { "content-type": "application/json" },
					body: JSON.stringify(payload),
				});
				var data = await res.json();
				if (!data || data.ok !== true) throw new Error((data && data.error) || "生成失败");
				var edits = Object.assign({}, store.edits);
				if (data.path) edits[base] = data.path;
				var left = Object.assign({}, store.pending);
				delete left[base];
				set({
					busy: false,
					edits: edits,
					pending: left,
					dock: data.path ? { base: base, path: data.path, at: Date.now() } : store.dock,
				});
			} catch (error) {
				var message = String((error && error.message) || error);
				var next = Object.assign({}, store.failed);
				next[base] = message;
				var rest = Object.assign({}, store.pending);
				delete rest[base];
				set({ busy: false, error: message, failed: next, pending: rest });
			}
		}

		var noticeTimer = null;
		function clearNoticeLater() {
			if (noticeTimer) clearTimeout(noticeTimer);
			noticeTimer = setTimeout(function () {
				noticeTimer = null;
				set({ notice: "" });
			}, 8000);
		}
		function argsOf(block) {
			if (!block) return {};
			var raw = typeof block.argsRaw === "string" ? block.argsRaw : null;
			if (raw === null && block.call && typeof block.call.argsRaw === "string") raw = block.call.argsRaw;
			if (raw === null) return {};
			try { return JSON.parse(raw); } catch (e) { return {}; }
		}

		function Card(props) {
			var s = useStore();
			if (props && props.sessionId) store.sessionId = String(props.sessionId);
			var pair = React.useState(false);
			var failed = pair[0];
			var setFailed = pair[1];
			var args = argsOf(props.block);
			var path = typeof args.path === "string" ? args.path : "";
			var shown = (s.edits && s.edits[path]) || path;
			var open = function () {
				if (!shown) return;
				set({
					open: true, path: shown, url: imageUrl(shown),
					prompt: String(args.prompt || ""), model: String(args.model || ""), size: String(args.size || ""),
					error: "", busy: false, note: "",
				});
				initEditor(imageUrl(shown));
			};
			var copy = function () { try { navigator.clipboard.writeText(shown); } catch (e) { /* ignore */ } };
			var meta = [];
			if (args.model) meta.push(String(args.model));
			if (args.size) meta.push(String(args.size));
			if (args.note) meta.push(String(args.note));
			var pend = s.pending && s.pending[path];
			var failMsg = s.failed && s.failed[path];
			if (pend) meta.push("生成中… " + Math.max(0, Math.round((Date.now() - pend.startedAt) / 1000)) + "s");
			if (shown !== path && !pend) meta.push("已重绘");
			var children = [];
			children.push(
				h("div", { className: "sic-frame", key: "f" },
					shown && !failed
						? h("img", { className: "sic-img", src: imageUrl(shown), alt: "生成结果", onClick: open, onError: function () { setFailed(true); } })
						: h("div", { className: "sic-loading" }, shown ? "图片读取失败（文件不存在或不是图片）" : "工具参数中没有图片路径"),
					shown && !failed
						? h("button", { className: "sic-edit", type: "button", title: "标注 / 擦除 / 调整尺寸", onClick: open },
							h("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" },
								h("path", { d: "M12 20h9", key: "a" }),
								h("path", { d: "M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z", key: "b" })),
							h("span", { key: "c" }, "编辑"))
						: null),
			);
			var row = [];
			if (meta.length > 0) row.push(h("span", { key: "m" }, meta.join(" · ")));
			if (args.prompt) row.push(h("span", { className: "sic-prompt", key: "p", title: String(args.prompt) }, String(args.prompt)));
			row.push(h("span", { className: "sic-copy", key: "c", onClick: copy, title: shown }, "复制路径"));
			children.push(h("div", { className: "sic-meta", key: "m" }, row));
			if (pend) {
				children.push(h("div", { className: "sic-msg", key: "w" },
					"后台生成中，可以先离开这一页；完成后卡片会自动换图（大图约 40–60 秒）。"));
			}
			if (failMsg) {
				children.push(h("div", { className: "sic-msg err", key: "e" }, "上次生成失败：" + failMsg));
			}
			return h("div", { className: "sic-card", "data-sic-path": path }, children);
		}

		/* 生成完成后在右下角浮出的结果卡：新图直接可见，不用回滚找原卡片。 */
		function Dock(d) {
			var close = function () { set({ dock: null }); };
			var locate = function () {
				try {
					var target = String(d.base || "").replace(/"/g, '\\"');
					var node = document.querySelector('[data-sic-path="' + target + '"]');
					if (node && node.scrollIntoView) node.scrollIntoView({ behavior: "smooth", block: "center" });
				} catch (error) { /* 忽略定位失败 */ }
				set({ dock: null });
			};
			var copy = function () { try { navigator.clipboard.writeText(String(d.path || "")); } catch (error) { /* ignore */ } };
			return h("div", { className: "sic-dock", key: "dock" },
				h("div", { className: "sic-dockhead" },
					h("b", null, "已生成新图"),
					h("button", { className: "sic-dockx", type: "button", title: "关闭", onClick: close }, "×")),
				h("img", { className: "sic-dockimg", src: imageUrl(d.path), alt: "新图", onClick: locate }),
				h("div", { className: "sic-dockpath", title: String(d.path || "") }, String(d.path || "")),
				h("div", { className: "sic-dockrow" },
					h("button", { className: "sic-btn", type: "button", onClick: locate }, "定位到原卡片"),
					h("button", { className: "sic-btn", type: "button", onClick: copy }, "复制路径"),
					h("button", { className: "sic-btn pri", type: "button", onClick: close }, "好")));
		}

		function Overlay() {
			var s = useStore();
			var conf = useCfg();
			React.useEffect(function () { redraw(); });
			if (!s.open) {
				if (s.dock) return h(Dock, s.dock);
				if (s.notice) return h("div", { className: "sic-dock" }, h("div", { className: "sic-dockhead" }, h("b", null, "已提交到对话"), h("button", { className: "sic-dockx", type: "button", title: "关闭", onClick: function () { set({ notice: "" }); } }, "×")), h("div", { className: "sic-msg" }, s.notice));
				return null;
			}
			var tabs = [];
			var mkTab = function (id, label) {
				return h("button", {
					key: id, type: "button", className: "sic-tab" + (ed.mode === id ? " on" : ""),
					onClick: function () {
						ed.mode = id;
						if (id === "resize" && !ed.crop) { setCropAspect("free"); return; }
						set({});
					},
				}, label);
			};
			tabs.push(mkTab("annotate", "标注"));
			tabs.push(mkTab("erase", "擦除"));
			tabs.push(mkTab("resize", "调整尺寸"));
			tabs.push(h("span", { className: "sic-div", key: "d1" }));
			if (ed.mode === "annotate") {
				var mkSub = function (id, label) {
					return h("button", {
						key: id, type: "button", className: "sic-sub" + (ed.tool === id ? " on" : ""),
						onClick: function () { ed.tool = id; set({}); },
					}, label);
				};
				tabs.push(mkSub("brush", "画笔"));
				tabs.push(mkSub("rect", "方框"));
				tabs.push(mkSub("arrow", "箭头"));
				tabs.push(h("input", {
					key: "color", type: "color", className: "sic-color", value: ed.color, title: "标注颜色",
					onChange: function (ev) { ed.color = ev.target.value; set({}); },
				}));
			}
			if (ed.mode === "erase") {
				tabs.push(h("span", { className: "sic-tip", key: "tip" }, "涂掉要去除的区域，模型会按你的说明重新生成该处"));
			}
			if (ed.mode === "resize") {
				var aspects = [["free", "自由"], ["1:1", "1:1"], ["3:2", "3:2"], ["2:3", "2:3"], ["16:9", "16:9"], ["9:16", "9:16"]];
				for (var i = 0; i < aspects.length; i++) {
					var a = aspects[i];
					tabs.push(h("button", {
						key: a[0], type: "button", className: "sic-sub" + (ed.aspect === a[0] ? " on" : ""),
						onClick: function () { setCropAspect(a[0]); },
					}, a[1]));
				}
				tabs.push(h("span", { className: "sic-tip", key: "sz" }, "输出"));
				tabs.push(h("input", {
					key: "tw", type: "number", className: "sic-num", value: ed.targetW,
					onChange: function (ev) { ed.targetW = Number(ev.target.value) || 0; set({}); },
				}));
				tabs.push(h("span", { className: "sic-tip", key: "x" }, "×"));
				tabs.push(h("input", {
					key: "th", type: "number", className: "sic-num", value: ed.targetH,
					onChange: function (ev) { ed.targetH = Number(ev.target.value) || 0; set({}); },
				}));
			}
			if (ed.mode !== "resize") {
				tabs.push(h("label", { className: "sic-rangewrap", key: "brush" }, "粗细",
					h("input", {
						type: "range", className: "sic-range", min: 4, max: 140, value: ed.brush,
						onChange: function (ev) { ed.brush = Number(ev.target.value) || 18; set({}); },
					}),
					h("span", null, String(ed.brush))));
			}
			tabs.push(h("span", { className: "sic-div", key: "d2" }));
			tabs.push(h("button", { key: "undo", type: "button", className: "sic-sub", onClick: undo }, "撤销"));
			tabs.push(h("button", { key: "clear", type: "button", className: "sic-sub", onClick: clearAll }, "清空"));

			var warn = ed.mode === "resize" ? sizeWarn(ed.targetW, ed.targetH) : "";
			var hints = [];
			if (ed.mode === "annotate") hints.push("在图片上画标注，点「生成」后插件直接调用接口重绘");
			if (ed.mode === "resize") hints.push("默认出图 " + String(conf.defaultSize || "3840x2160").replace("x", "×") + "；拖动取景框 / 四角缩放可改比例，输出尺寸需满足「" + (conf.align16 === false ? "不限 16 对齐" : "16 的倍数") + " ／ 最长边 ≤ " + (conf.maxEdge || 3840) + " ／ 总像素 " + (conf.minPixels || 655360) + "~" + (conf.maxPixels || 8294400) + "」");

			var choices = modelChoices();
			return h("div", {
				className: "sic-backdrop",
				onMouseDown: function (ev) { if (ev.target === ev.currentTarget) set({ open: false }); },
			},
				h("div", { className: "sic-panel" },
					h("div", { className: "sic-head" },
						h("span", { className: "sic-title" }, "编辑图片"),
						h("span", { className: "sic-path", title: s.path }, s.path),
						h("button", { className: "sic-x", type: "button", title: "关闭", onClick: function () { set({ open: false }); } }, "×")),
					h("div", { className: "sic-tools" }, tabs),
					h("div", { className: "sic-stage" },
						h("canvas", {
							className: "sic-canvas",
							width: ed.dw,
							height: ed.dh,
							ref: function (el) { ed.canvas = el; },
							onMouseDown: onDown,
							onMouseMove: onMove,
							onMouseUp: onUp,
							onMouseLeave: onUp,
						})),
					h("div", { className: "sic-foot" },
						choices.length > 1
							? h("div", { className: "sic-cfg-line" },
								h("span", { className: "sic-cfg-help" }, "本次使用模型"),
								h("select", {
									className: "sic-cfg-input", style: { maxWidth: "360px" },
									value: String(s.model || conf.model || ""),
									onChange: function (ev) { set({ model: ev.target.value }); },
								}, choices.map(function (id) { return h("option", { key: id, value: id }, id); })))
							: null,
						h("textarea", {
							className: "sic-note",
							placeholder: "说明你想怎么改，例如：把标注区域换成金色金属质感，其余保持不变",
							value: s.note,
							onChange: function (ev) { set({ note: ev.target.value }); },
						}),
						s.error ? h("div", { className: "sic-err" }, s.error) : null,
						(s.pending && s.path && s.pending[s.path])
							? h("div", { className: "sic-cfg-msg" },
								"已提交，编辑器可以关掉；生成完成后卡片会自动换图（通常 30–60 秒）。")
							: null,
						h("div", { className: "sic-row" },
							h("span", { className: "sic-hint" }, warn || hints.join("；")),
							h("button", { className: "sic-btn", type: "button", onClick: function () { set({ open: false }); } }, "取消"),
							h("button", { className: "sic-btn pri", type: "button", disabled: !!(s.pending && s.path && s.pending[s.path]), onClick: submit }, (s.pending && s.path && s.pending[s.path]) ? "生成中…" : "生成")))));
		}

		/* ---- 配置面板：渲染在「插件 → dsh-image-studio」详情页与「图像工作台」 ---- */
		function clone(value) { return JSON.parse(JSON.stringify(value)); }

		function SettingsCard() {
			var infoPair = React.useState(null);
			var info = infoPair[0], setInfo = infoPair[1];
			var draftPair = React.useState(null);
			var draft = draftPair[0], setDraft = draftPair[1];
			var msgPair = React.useState({ text: "", kind: "" });
			var msg = msgPair[0], setMsg = msgPair[1];
			var busyPair = React.useState(false);
			var busy = busyPair[0], setBusy = busyPair[1];
			var pullPair = React.useState(false);
			var pulling = pullPair[0], setPulling = pullPair[1];
			var pullNotePair = React.useState(null);
			var pullNote = pullNotePair[0], setPullNote = pullNotePair[1];
			var lastPullPair = React.useState(null);
			var lastPull = lastPullPair[0], setLastPull = lastPullPair[1];
			var manualPair = React.useState(false);
			var manual = manualPair[0], setManual = manualPair[1];
			var advancedPair = React.useState(false);
			var advanced = advancedPair[0], setAdvanced = advancedPair[1];

			React.useEffect(function () {
				var dead = false;
				fetch(ROUTE + "/config").then(function (r) { return r.json(); }).then(function (data) {
					if (dead) return;
					if (!data || data.ok !== true) { setMsg({ text: "读取配置失败", kind: "err" }); return; }
					setCfg(data.config);
					setInfo(data);
					setDraft(clone(data.config));
				}).catch(function (error) {
					if (!dead) setMsg({ text: "读取配置失败：" + String((error && error.message) || error), kind: "err" });
				});
				return function () { dead = true; };
			}, []);

			function patch(key, value) {
				var next = clone(draft || cfg);
				next[key] = value;
				setDraft(next);
				setMsg({ text: "", kind: "" });
			}
			function save() {
				if (!draft || busy) return;
				setBusy(true);
				fetch(ROUTE + "/config", {
					method: "POST",
					headers: { "content-type": "application/json" },
					body: JSON.stringify(draft),
				}).then(function (r) { return r.json(); }).then(function (data) {
					setBusy(false);
					if (!data || data.ok !== true) { setMsg({ text: (data && data.error) || "保存失败", kind: "err" }); return; }
					setCfg(data.config);
					setInfo({ config: data.config, defaults: info && info.defaults, file: data.file });
					setDraft(clone(data.config));
					setMsg({ text: "已保存", kind: "ok" });
				}).catch(function (error) {
					setBusy(false);
					setMsg({ text: "保存失败：" + String((error && error.message) || error), kind: "err" });
				});
			}
			function pullErrorText(raw) {
				var out = String(raw || "拉取失败");
				if (/401|invalid_api_key|Incorrect API key/i.test(out)) {
					out += "（这份 Key 与「接口地址」不匹配：中转站的 Key 必须配中转站地址，例如 https://cf.api.fan/v1）";
				} else if (/404|Not Found/i.test(out)) {
					out += "（接口地址可能少了 /v1，或该服务不提供 /models）";
				}
				return out;
			}
			function pullModels() {
				if (pulling || !draft) return;
				setPulling(true);
				setMsg({ text: "正在保存配置并拉取模型…", kind: "" });
				setPullNote({ text: "正在保存配置并拉取模型…", kind: "" });
				var saved = null;
				fetch(ROUTE + "/config", {
					method: "POST",
					headers: { "content-type": "application/json" },
					body: JSON.stringify(draft),
				}).then(function (r) { return r.json(); }).then(function (data) {
					if (!data || data.ok !== true) throw new Error((data && data.error) || "保存配置失败");
					saved = data;
					setCfg(data.config);
					setInfo({ config: data.config, defaults: info && info.defaults, file: data.file });
					setDraft(clone(data.config));
					return fetch(ROUTE + "/models").then(function (r) { return r.json(); });
				}).then(function (data) {
					setPulling(false);
					if (!data || data.ok !== true) {
						var fail = pullErrorText(data && data.error);
						setMsg({ text: fail, kind: "err" });
						setPullNote({ text: fail, kind: "err" });
						return;
					}
					var list = Array.isArray(data.models) ? data.models : [];
					setLastPull(list);
					var next = clone((saved && saved.config) || cfg);
					if (list.length > 0) next.models = list;
					var picked = "";
					if (list.length > 0 && (!next.model || list.indexOf(next.model) < 0)) {
						var imageish = list.filter(function (id) { return /gpt-image/i.test(id); });
						var anyImage = list.filter(function (id) { return /image/i.test(id); });
						picked = imageish.length > 0
							? imageish[imageish.length - 1]
							: (anyImage.length > 0 ? anyImage[0] : list[0]);
						next.model = picked;
					}
					setDraft(next);
					var base = (saved && saved.config) || cfg || {};
					var sameModel = String(next.model || "") === String(base.model || "");
					var sameList = JSON.stringify((next.models || []).slice().sort()) === JSON.stringify((base.models || []).slice().sort());
					var note = "已拉取到 " + list.length + " 个模型" + (picked ? "，已选中 " + picked : "") + (sameModel && sameList ? "；与当前配置一致" : "；点「保存」生效");
					setMsg({ text: note, kind: "ok" });
					setPullNote({ text: note, kind: "ok" });
				}).catch(function (error) {
					setPulling(false);
					var fail2 = "拉取失败：" + pullErrorText(error && error.message ? error.message : error);
					setMsg({ text: fail2, kind: "err" });
					setPullNote({ text: fail2, kind: "err" });
				});
			}
			function applyPreset(preset) {
				var next = clone(draft || cfg);
				for (var key in preset) next[key] = preset[key];
				setDraft(next);
				setMsg({ text: "已套用预设，点「保存」生效", kind: "" });
			}
			function restore() {
				var base = (info && info.defaults) || cfg;
				var next = clone(base);
				if (draft && draft.apiKeySet === true) next.apiKeySet = true;
				setDraft(next);
				setMsg({ text: "已填入默认值（Key 保留），点「保存」生效", kind: "" });
			}

			if (!draft) {
				return h("div", { className: "sic-cfg" }, h("div", { className: "sic-cfg-msg" }, msg.text || "正在读取配置…"));
			}

			var field = function (key, label, help, control) {
				return h("div", { className: "sic-cfg-field", key: key },
					h("div", { className: "sic-cfg-label" }, label),
					control,
					help ? h("div", { className: "sic-cfg-help" }, help) : null);
			};
			var textInput = function (key, placeholder) {
				return h("input", {
					className: "sic-cfg-input", type: "text", value: String(draft[key] || ""), placeholder: placeholder || "",
					onChange: function (ev) { patch(key, ev.target.value); },
				});
			};
			var numInput = function (key, min, max) {
				return h("input", {
					className: "sic-cfg-input sic-cfg-num", type: "number", min: min, max: max, value: draft[key],
					onChange: function (ev) {
						var n = Number(ev.target.value);
						patch(key, Number.isFinite(n) ? n : draft[key]);
					},
				});
			};
			var check = function (key, label) {
				return h("label", { className: "sic-cfg-check", key: key },
					h("input", { type: "checkbox", checked: draft[key] === true, onChange: function (ev) { patch(key, ev.target.checked); } }),
					h("span", null, label));
			};

			var savedModels = cfg && Array.isArray(cfg.models) ? cfg.models : [];
			var mp = function (px) {
				var n = Number(px);
				if (!Number.isFinite(n) || n <= 0) return "0 MP";
				return (n / 1000000).toFixed(2) + " MP";
			};

			var knownModels = []
				.concat(draft.models || [])
				.concat(savedModels)
				.concat(lastPull || [])
				.filter(function (id, index, all) { return typeof id === "string" && id !== "" && all.indexOf(id) === index; });
			var customModel = draft.model && knownModels.indexOf(String(draft.model)) < 0 ? String(draft.model) : "";

			var changed = (function () {
				var out = [];
				var fields = [
					["label", "渠道名称"], ["baseURL", "接口地址"], ["model", "使用的模型"], ["models", "模型列表"],
					["maxEdge", "最长边"], ["maxRatio", "长宽比"], ["minPixels", "像素下限"], ["maxPixels", "像素上限"],
					["align16", "16 对齐"], ["sendSize", "传 size"], ["defaultSize", "默认尺寸"], ["outputDir", "产物目录"],
				];
				for (var i = 0; i < fields.length; i++) {
					var key = fields[i][0];
					var a = draft[key];
					var b = cfg ? cfg[key] : undefined;
					if (key === "defaultSize" && (a === undefined || a === "")) continue;
					if (key === "models") {
						var left = (a || []).slice().sort().join("\u0001");
						var right = (b || []).slice().sort().join("\u0001");
						if (left !== right) out.push(fields[i][1]);
					} else if (typeof a === "string" || typeof b === "string") {
						if (String(a === undefined ? "" : a) !== String(b === undefined ? "" : b)) out.push(fields[i][1]);
					} else if (a !== b) {
						out.push(fields[i][1]);
					}
				}
				if (typeof draft.apiKey === "string" && draft.apiKey !== "") out.push("API Key");
				return out;
			})();

			var chooseModel = function (id) {
				setPullNote(null);
				patch("model", id);
			};
			var modelRow = function (id, options) {
				var isCurrent = String(id) === String(draft.model);
				return h("label", { className: "sic-cfg-checkrow" + (isCurrent ? " on" : ""), key: "m-" + id },
					h("input", {
						type: "radio",
						name: "sic-model-choice",
						checked: isCurrent,
						onChange: function () { chooseModel(id); },
					}),
					h("span", { className: "sic-cfg-checkid" }, id),
					h("span", { className: "sic-cfg-checktags" },
						options && options.custom ? h("span", { className: "sic-tag pending" }, "自定义") : null,
						isCurrent ? h("span", { className: "sic-tag saved" }, "使用中") : null));
			};

			var groupAPI = h("div", { className: "sic-cfg-group", key: "api" },
				h("div", { className: "sic-cfg-head" },
					h("span", { className: "sic-cfg-title" }, String(draft.label || "OpenAI 兼容")),
					changed.length > 0 ? h("span", { className: "sic-tag pending" }, "有未保存改动") : null,
					h("span", { className: "sic-cfg-tag" }, draft.apiKeySet ? "Key 已配置" : "Key 未配置")),
				h("div", { className: "sic-cfg-body" },
					field("label", "渠道名称", "只用于显示，方便区分多个中转站。", textInput("label", "OpenAI 兼容")),
					field("apiKey", "OpenAI 兼容 API Key",
						"留空并保存 = 保留已配置的 Key；明文只写本机配置文件，页面不回读。",
						h("input", {
							className: "sic-cfg-input", type: "password", autocomplete: "off",
							value: String(draft.apiKey || ""),
							placeholder: draft.apiKeySet ? "留空即可保留已配置的 Key" : "粘贴你的 API Key",
							onChange: function (ev) { patch("apiKey", ev.target.value); },
						})),
					field("baseURL", "接口地址",
						"中转站或自建服务的 OpenAI 兼容 /v1 地址（必填），例如 https://cf.api.fan/v1。",
						textInput("baseURL", "https://cf.api.fan/v1")),
					field("models", "使用的模型",
						"点「拉取模型」从上游取回可用模型，选中一个作为编辑器默认使用的模型；列表里的模型也都会出现在编辑器的模型下拉里。改完点页面底部「保存」生效。",
						h("div", { className: "sic-cfg-stackcol" },
							h("div", { className: "sic-cfg-mini" },
								h("button", {
									className: "sic-sub" + (pulling ? " on" : ""),
									type: "button",
									disabled: pulling || busy,
									onClick: pullModels,
								}, pulling ? "拉取中…" : "拉取模型"),
								h("span", null, knownModels.length > 0 ? "共 " + knownModels.length + " 个" : "还没有模型"),
								lastPull && lastPull.length !== knownModels.length ? h("span", { className: "sic-cfg-help" }, "（上次拉取 " + lastPull.length + " 个）") : null),
							pullNote
								? h("div", { key: "pullnote", className: "sic-cfg-notice" + (pullNote.kind ? " " + pullNote.kind : "") },
									pulling ? h("span", { className: "sic-spin" }) : null,
									h("span", null, pullNote.text))
								: null,
							knownModels.length > 0
								? h("div", { className: "sic-cfg-checks" }, knownModels.map(function (id) { return modelRow(id); }))
								: h("div", { className: "sic-cfg-help" }, "还没有模型列表：点上面的「拉取模型」，或在下面手动填写模型 ID。"),
							customModel ? modelRow(customModel, { custom: true }) : null,
							knownModels.length === 0
								? h("input", {
									className: "sic-cfg-input", type: "text", value: String(draft.model || ""),
									placeholder: "例如 gpt-image-2.6-sunburst",
									onChange: function (ev) { chooseModel(ev.target.value); },
								})
								: (manual
									? h("div", { className: "sic-cfg-line" },
										h("input", {
											className: "sic-cfg-input", type: "text", value: String(draft.model || ""),
											placeholder: "手动填写模型 ID",
											onChange: function (ev) { chooseModel(ev.target.value); },
										}),
										h("button", { className: "sic-sub", type: "button", onClick: function () { setManual(false); } }, "收起"))
									: h("button", {
										className: "sic-sub", type: "button",
										style: { alignSelf: "flex-start" },
										onClick: function () { setManual(true); },
									}, "手动填写模型 ID")))),
					check("sendSize", "向上游传 size（目标尺寸）"),
					h("div", { className: "sic-cfg-help" }, "上游报 size 不合法时，关掉这项，让它按输入图尺寸出图。")));

			/* 中转实测：16 的倍数、最长边 ≤ 3840、总像素 ≤ 8,294,400 */
			var relaySizes = [
				{ label: "1:1", w: 2880, h: 2880, tested: true },
				{ label: "16:9", w: 3840, h: 2160, tested: true },
				{ label: "9:16", w: 2160, h: 3840 },
				{ label: "4:3", w: 3200, h: 2400 },
				{ label: "3:4", w: 2400, h: 3200 },
				{ label: "3:2", w: 3504, h: 2336 },
				{ label: "2:3", w: 2336, h: 3504 },
				{ label: "21:9", w: 3840, h: 1648 },
			];
			var sizeWarns = [];
			if (Number(draft.maxPixels) < Number(draft.minPixels)) sizeWarns.push("像素下限大于上限，保存时会被自动拉平");
			if (Number(draft.maxEdge) < 16) sizeWarns.push("最长边过小，编辑器给不出合法尺寸");
			var currentSize = String(draft.defaultSize || (cfg && cfg.defaultSize) || "3840x2160");
			var currentSizeText = currentSize.replace("x", "×");

			var presetPacky = { maxEdge: 3840, maxRatio: 3, minPixels: 655360, maxPixels: 8294400, align16: true };
			var presetLoose = { maxEdge: 8192, maxRatio: 16, minPixels: 1, maxPixels: 1000000000, align16: false };
			var isPreset = function (preset) {
				for (var key in preset) {
					if (key === "maxEdge" || key === "maxRatio" || key === "minPixels" || key === "maxPixels") {
						if (Number(draft[key]) !== Number(preset[key])) return false;
					} else if (draft[key] !== preset[key]) {
						return false;
					}
				}
				return true;
			};

			var groupSize = h("div", { className: "sic-cfg-group", key: "size" },
				h("div", { className: "sic-cfg-head" },
					h("span", { className: "sic-cfg-title" }, "可出图的尺寸"),
					h("span", { className: "sic-cfg-tag" }, "默认 " + currentSizeText + " · 16 的倍数 · ≤ 8.29 MP")),
				h("div", { className: "sic-cfg-body" },
					h("div", { className: "sic-cfg-sizes" },
						relaySizes.map(function (item) {
							var sizeKey = item.w + "x" + item.h;
							var selected = currentSize === sizeKey;
							return h("button", {
								type: "button",
								className: "sic-cfg-size" + (selected ? " sel" : ""),
								key: "r-" + item.label,
								title: "设为默认出图尺寸 " + item.w + "×" + item.h,
								onClick: function () { patch("defaultSize", sizeKey); },
							},
								h("b", null, item.label + (selected ? " · 默认" : "")),
								h("span", { className: "sic-cfg-size-dim" }, item.w + "×" + item.h),
								h("span", { className: "sic-cfg-size-meta" },
									(item.w * item.h / 1000000).toFixed(2) + " MP" + (item.tested ? " · 实测通过" : "")));
						})),
					h("div", { className: "sic-cfg-help" },
						"点某个尺寸卡片就把它设为默认出图尺寸（当前 " + currentSizeText +
						"）；编辑器打开时按它出图，也可以在编辑器里拖取景框改成别的比例。"),
					h("div", { className: "sic-cfg-help" },
						"上表由中转的实际报错信息确认（宽高必须为 16 的倍数、最长边 ≤ 3840 px、总像素 ≤ 8,294,400）；满足这三条的任意尺寸都能出图，也可以不传 size 让上游自选（auto）。"),
					h("div", { className: "sic-cfg-line" },
						h("button", {
							className: "sic-sub" + (advanced ? " on" : ""),
							type: "button",
							onClick: function () { setAdvanced(!advanced); },
						}, advanced ? "收起高级设置" : "高级：自定义校验上限"),
						h("span", { className: "sic-cfg-help" },
							"编辑器按最长边 " + (draft.maxEdge || 0) + " px / " + mp(draft.maxPixels) + " 校验裁切结果")),
					advanced
						? h("div", { className: "sic-cfg-stackcol" },
							h("div", { className: "sic-cfg-line" },
								h("span", { className: "sic-cfg-help" }, "预设："),
								h("button", {
									className: "sic-sub" + (isPreset(presetPacky) ? " on" : ""), type: "button",
									onClick: function () { applyPreset(presetPacky); },
								}, "跟随中转规则（推荐）"),
								h("button", {
									className: "sic-sub" + (isPreset(presetLoose) ? " on" : ""), type: "button",
									onClick: function () { applyPreset(presetLoose); },
								}, "宽松（不校验）")),
							h("div", { className: "sic-cfg-line" },
								h("div", { className: "sic-cfg-field", style: { flex: "1 1 150px" } },
									h("div", { className: "sic-cfg-label" }, "最长边上限"),
									h("div", { className: "sic-cfg-unitwrap" }, numInput("maxEdge", 64, 8192), h("span", { className: "sic-cfg-unit" }, "px")),
									h("div", { className: "sic-cfg-help" }, "宽、高中较大的一边不超过此值")),
								h("div", { className: "sic-cfg-field", style: { flex: "1 1 150px" } },
									h("div", { className: "sic-cfg-label" }, "长宽比上限"),
									h("div", { className: "sic-cfg-unitwrap" }, numInput("maxRatio", 1, 16), h("span", { className: "sic-cfg-unit" }, "倍")),
									h("div", { className: "sic-cfg-help" }, "最长边 ÷ 最短边，3 表示最多 3:1"))),
							h("div", { className: "sic-cfg-line" },
								h("div", { className: "sic-cfg-field", style: { flex: "1 1 170px" } },
									h("div", { className: "sic-cfg-label" }, "总像素下限"),
									h("div", { className: "sic-cfg-unitwrap" }, numInput("minPixels", 1, 1000000000), h("span", { className: "sic-cfg-unit" }, "≈ " + mp(draft.minPixels))),
									h("div", { className: "sic-cfg-help" }, "宽 × 高 不得小于此值")),
								h("div", { className: "sic-cfg-field", style: { flex: "1 1 170px" } },
									h("div", { className: "sic-cfg-label" }, "总像素上限"),
									h("div", { className: "sic-cfg-unitwrap" }, numInput("maxPixels", 1, 1000000000), h("span", { className: "sic-cfg-unit" }, "≈ " + mp(draft.maxPixels))),
									h("div", { className: "sic-cfg-help" }, "宽 × 高 不得大于此值（中转上限 8,294,400）"))),
							check("align16", "宽高必须是 16 的倍数"),
							sizeWarns.length > 0 ? h("div", { className: "sic-cfg-warn" }, sizeWarns.join("；")) : null)
						: null));

			var groupOut = h("div", { className: "sic-cfg-group", key: "out" },
				h("div", { className: "sic-cfg-head" },
					h("span", { className: "sic-cfg-title" }, "产物")),
				h("div", { className: "sic-cfg-body" },
					field("outputDir", "产物目录（留空 = 原图旁）",
						"生成结果 PNG 的落盘位置，目录不存在会自动创建。",
						textInput("outputDir", "例如 E:/DSH Work/image-edits"))));

			return h("div", { className: "sic-cfg" },
				groupAPI, groupSize, groupOut,
				h("div", { className: "sic-cfg-actions" },
					h("button", { className: "sic-btn pri", type: "button", disabled: busy, onClick: save }, busy ? "保存中…" : (changed.length > 0 ? "保存 " + changed.length + " 项改动" : "保存")),
					h("button", { className: "sic-btn", type: "button", disabled: busy, onClick: restore }, "恢复默认"),
					changed.length > 0
						? h("span", { className: "sic-tag pending" }, "未保存：" + changed.join("、"))
						: h("span", { className: "sic-tag saved" }, "已与配置文件一致"),
					msg.text ? h("span", { className: "sic-cfg-msg" + (msg.kind ? " " + msg.kind : "") }, msg.text) : null),
				info && info.file ? h("div", { className: "sic-cfg-path" }, "配置文件：" + info.file) : null);
		}

		/* ---- 左侧栏入口 + 主栏面板 ---- */
		var STUDIO_PANEL_ID = "dsh-image-studio";

		function StudioGlyph(props) {
			var size = props && props.size ? props.size : 18;
			var active = props && props.active === true;
			return h("svg", {
				width: size, height: size, viewBox: "0 0 24 24", fill: "none",
				stroke: "currentColor", strokeWidth: active ? 2 : 1.6, strokeLinecap: "round", strokeLinejoin: "round",
				"aria-hidden": "true", focusable: "false",
			},
				h("rect", { key: "a", x: "3", y: "4.5", width: "18", height: "13.5", rx: "2.4" }),
				h("circle", { key: "b", cx: "8.6", cy: "9.6", r: "1.35" }),
				h("path", { key: "c", d: "M4.2 16.2l4.5-4.1 3.1 2.7 3.3-3.4 4.6 4.7" }),
				h("path", { key: "d", d: "M15.6 20.6l4.4-4.4" }),
				h("path", { key: "e", d: "M18.4 14.4l2.2 2.2" }));
		}

		/* 图标由 sidebar.panellist 上的 StudioGlyph 渲染；sidebar.panel.icon 由宿主独占。 */

		function StudioPanel() {
			return h("div", { className: "sic-page" },
				h("div", { className: "sic-pagehead" },
					h("h2", { className: "sic-pagetitle" }, "图像工作台"),
					h("p", { className: "sic-pagesub" }, "配置 OpenAI 兼容通道；在对话里的图片卡片上标注、擦除或改尺寸后点「生成」，插件会直接重绘并就地换图。")),
				h(SettingsCard, null));
		}

		/* 插件详情页里的配置区：DSH 只在宿主声明了 Config schema 时才渲染
		   plugins.bundle.config，所以这里额外挂到 plugins.detail.section，
		   并由 subject 判断是不是本插件，别的插件页返回 null。 */
		function subjectIsOurs(subject) {
			if (!subject || typeof subject !== "object") return false;
			var direct = [subject.name, subject.packageName, subject.package, subject.id, subject.title];
			for (var i = 0; i < direct.length; i++) {
				var value = direct[i];
				if (typeof value === "string" && (value === "dsh-image-studio" || value === "sunburst-image-card")) return true;
			}
			try {
				var text = JSON.stringify(subject);
				return text.indexOf('"dsh-image-studio"') >= 0 || text.indexOf('"sunburst-image-card"') >= 0;
			} catch (error) {
				return false;
			}
		}

		function DetailSection(props) {
			if (!subjectIsOurs(props && props.subject)) return null;
			return h("div", { className: "sic-cfg", style: { marginTop: "18px" } },
				h("div", { className: "sic-pagehead", style: { marginBottom: "10px" } },
					h("h3", { className: "sic-pagetitle", style: { fontSize: "15px", margin: "0 0 4px" } }, "图像通道配置"),
					h("p", { className: "sic-pagesub" }, "这里的改动与左侧「图像工作台」是同一份配置，点「保存」后立即生效。")),
				h(SettingsCard, null));
		}

		var inject = ["slots"];

		/* 正文 Markdown 图片上叠一个「编辑」按钮：只认 alt 以 sic-img: 开头的图。 */
		var inlineInstalled = false;
		function installInlineEditors() {
			if (inlineInstalled || typeof document === "undefined") return;
			inlineInstalled = true;
			var MARK = "sic-img:";
			var queued = false;
			function decorate() {
				var list = document.querySelectorAll("img");
				for (var i = 0; i < list.length; i++) {
					var img = list[i];
					var alt = String(img.getAttribute("alt") || "");
					if (alt.indexOf(MARK) !== 0) continue;
					if (img.getAttribute("data-sic-inline") === "1") continue;
					var target = alt.slice(MARK.length).trim();
					if (!target) continue;
					var parent = img.parentNode;
					if (!parent) continue;
					var wrap = document.createElement("span");
					wrap.className = "sic-inline-wrap";
					try {
						parent.insertBefore(wrap, img);
						wrap.appendChild(img);
					} catch (error) {
						continue;
					}
					var btn = document.createElement("button");
					btn.type = "button";
					btn.className = "sic-inline-edit";
					btn.textContent = "编辑";
					btn.title = "标注 / 擦除 / 调整尺寸";
					(function (filePath) {
						btn.addEventListener("click", function (event) {
							event.preventDefault();
							event.stopPropagation();
							try {
								set({
									open: true, path: filePath, url: imageUrl(filePath),
									prompt: "", model: "", size: "", error: "", busy: false, note: "",
								});
								initEditor(imageUrl(filePath));
							} catch (error) { /* ignore */ }
						});
					})(target);
					wrap.appendChild(btn);
					img.setAttribute("data-sic-inline", "1");
				}
			}
			function schedule() {
				if (queued) return;
				queued = true;
				setTimeout(function () { queued = false; decorate(); }, 120);
			}
			schedule();
			try {
				var observer = new MutationObserver(schedule);
				observer.observe(document.body, { childList: true, subtree: true });
			} catch (error) { /* 无 MutationObserver 时只装饰首屏 */ }
			setInterval(schedule, 3000);
		}

		function apply(ctx) {
			try { installInlineEditors(); } catch (error) { /* 装饰失败不影响卡片 */ }
			loadConfig();
			var slots = ctx.slots;

			var mount = function (name, options, Component, label) {
				return ctx.effect(function () {
					return slots.inject(name, function () {
						try {
							return slots.register(options, Component);
						} catch (error) {
							console.warn("dsh-image-studio: 注册 " + name + " 失败", error);
							return function () {};
						}
					});
				}, label);
			};

			mount("tool.call.toolview", { name: "tool.call.toolview", key: "sunburst_image_card" }, Card, "dsh-image-studio: card");
			mount("shell.overlay", { name: "shell.overlay", id: "sunburst-image-editor" }, Overlay, "dsh-image-studio: editor");
			mount("plugins.bundle.config", { name: "plugins.bundle.config", key: "dsh-image-studio" }, SettingsCard, "dsh-image-studio: bundle config");

			mount("sidebar.panellist", {
				name: "sidebar.panellist",
				id: STUDIO_PANEL_ID,
				order: 120,
				label: function () { return "图像工作台"; },
			}, StudioGlyph, "dsh-image-studio: sidebar entry");

			mount("main", { name: "main", key: STUDIO_PANEL_ID }, function (props) { return h(StudioPanel, props); }, "dsh-image-studio: main panel");

			mount("plugins.detail.section", {
				name: "plugins.detail.section",
				id: "dsh-image-studio-config",
				order: 30,
				label: "图像通道配置",
			}, DetailSection, "dsh-image-studio: plugin detail config section");
		}

		exports.apply = apply;
		exports.inject = inject;
		return module.exports;
	},
});
