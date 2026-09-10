/**
 * dsh-image-studio — Client half.
 *
 * Registers two slots:
 *   tool.call.toolview / key "sunburst_image_card"  → the image card with the
 *     编辑 button pinned to the image's bottom-left corner.
 *   shell.overlay / id "sunburst-image-editor"      → the full editor
 *     (标注 / 擦除 / 调整尺寸) that hands the result back through the composer.
 *
 * Both talk to the Host half over its own same-origin routes, so no base64
 * travels through RPC and 4K PNGs load exactly as fast as the browser can.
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

		var store = {
			rev: 0, open: false, path: "", url: "", prompt: "", model: "", size: "",
			actions: null, error: "", busy: false, note: "",
		};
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

		function round16(v) { return Math.max(16, Math.round(v / 16) * 16); }
		function fitValid(w, h) {
			var a = round16(w);
			var b = round16(h);
			if (a / b > 3) a = round16(b * 3);
			if (b / a > 3) b = round16(a * 3);
			var m = Math.max(a, b);
			if (m > 3840) { var k0 = 3840 / m; a = round16(a * k0); b = round16(b * k0); }
			var guard = 0;
			while (a * b < 655360 && guard < 60) { a = round16(a * 1.12); b = round16(b * 1.12); guard++; }
			m = Math.max(a, b);
			if (m > 3840) { var k1 = 3840 / m; a = round16(a * k1); b = round16(b * k1); }
			return [a, b];
		}
		function sizeWarn(w, h) {
			if (!w || !h) return "";
			if (w % 16 !== 0 || h % 16 !== 0) return "宽高必须是 16 的倍数";
			if (Math.max(w, h) > 3840) return "最长边不能超过 3840";
			if (w / h > 3 || h / w > 3) return "长宽比不能超过 3:1";
			var px = w * h;
			if (px < 655360) return "总像素过小（需 ≥ 655360）";
			if (px > 8294400) return "总像素过大（需 ≤ 8294400）";
			return "";
		}

		function fit() {
			var maxW = Math.min(1020, Math.max(420, window.innerWidth - 180));
			var maxH = Math.max(300, window.innerHeight - 330);
			var k = Math.min(maxW / ed.W, maxH / ed.H, 1);
			ed.dw = Math.max(1, Math.round(ed.W * k));
			ed.dh = Math.max(1, Math.round(ed.H * k));
			ed.scale = ed.dw / ed.W;
			if (!ed.crop) {
				var v = fitValid(ed.W, ed.H);
				ed.targetW = v[0];
				ed.targetH = v[1];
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
			img.onerror = function () { set({ error: "图片解码失败" }); };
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
			if (store.busy) return;
			set({ busy: true, error: "" });
			try {
				var payload = {
					basePath: store.path,
					instruction: String(store.note || ""),
					targetW: ed.crop ? ed.targetW : 0,
					targetH: ed.crop ? ed.targetH : 0,
					annotated: renderAnnotated(),
					mask: renderMask(),
					crop: renderCrop(),
				};
				var res = await fetch(ROUTE + "/stage", {
					method: "POST",
					headers: { "content-type": "application/json" },
					body: JSON.stringify(payload),
				});
				var data = await res.json();
				if (!data || data.ok !== true) {
					set({ busy: false, error: (data && data.error) || "暂存编辑结果失败" });
					return;
				}
				var actions = store.actions;
				set({ busy: false, open: false });
				if (actions) {
					actions.setDraft(String(data.message || ""));
					window.setTimeout(function () {
						try { actions.submit(); } catch (e) { /* draft 已填好，用户可手动发送 */ }
					}, 90);
				} else {
					set({ open: true, error: "没有拿到输入框句柄，请手动复制下面的内容发给我：\n\n" + String(data.message || "") });
				}
			} catch (error) {
				set({ busy: false, error: String((error && error.message) || error) });
			}
		}

		function argsOf(block) {
			if (!block) return {};
			var raw = typeof block.argsRaw === "string" ? block.argsRaw : null;
			if (raw === null && block.call && typeof block.call.argsRaw === "string") raw = block.call.argsRaw;
			if (raw === null) return {};
			try { return JSON.parse(raw); } catch (e) { return {}; }
		}

		function Card(props) {
			var pair = React.useState(false);
			var failed = pair[0];
			var setFailed = pair[1];
			var args = argsOf(props.block);
			var path = typeof args.path === "string" ? args.path : "";
			var open = function () {
				if (!path) return;
				set({
					open: true, path: path, url: imageUrl(path),
					prompt: String(args.prompt || ""), model: String(args.model || ""), size: String(args.size || ""),
					actions: props.inputActions || null, error: "", busy: false, note: "",
				});
				initEditor(imageUrl(path));
			};
			var copy = function () { try { navigator.clipboard.writeText(path); } catch (e) { /* ignore */ } };
			var meta = [];
			if (args.model) meta.push(String(args.model));
			if (args.size) meta.push(String(args.size));
			if (args.note) meta.push(String(args.note));
			var children = [];
			children.push(
				h("div", { className: "sic-frame", key: "f" },
					path && !failed
						? h("img", { className: "sic-img", src: imageUrl(path), alt: "生成结果", onClick: open, onError: function () { setFailed(true); } })
						: h("div", { className: "sic-loading" }, path ? "图片读取失败（文件不存在或不是图片）" : "工具参数中没有图片路径"),
					path && !failed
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
			row.push(h("span", { className: "sic-copy", key: "c", onClick: copy, title: path }, "复制路径"));
			children.push(h("div", { className: "sic-meta", key: "m" }, row));
			return h("div", { className: "sic-card" }, children);
		}

		function Overlay() {
			var s = useStore();
			React.useEffect(function () { redraw(); });
			if (!s.open) return null;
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
			if (ed.mode === "annotate") hints.push("在图片上画标注，生成时会连同原图一起交给模型");
			if (ed.mode === "resize") hints.push("拖动取景框 / 四角缩放；输出尺寸需满足 Packy 限制");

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
						h("textarea", {
							className: "sic-note",
							placeholder: "说明你想怎么改，例如：把标注区域换成金色金属质感，其余保持不变",
							value: s.note,
							onChange: function (ev) { set({ note: ev.target.value }); },
						}),
						s.error ? h("div", { className: "sic-err" }, s.error) : null,
						h("div", { className: "sic-row" },
							h("span", { className: "sic-hint" }, warn || hints.join("；")),
							h("button", { className: "sic-btn", type: "button", onClick: function () { set({ open: false }); } }, "取消"),
							h("button", { className: "sic-btn pri", type: "button", disabled: s.busy, onClick: submit }, s.busy ? "处理中…" : "生成")))));
		}

		var inject = ["slots"];

		function apply(ctx) {
			ctx.slots.inject("tool.call.toolview", function () {
				return ctx.slots.register({ name: "tool.call.toolview", key: "sunburst_image_card" }, Card);
			});
			ctx.slots.inject("shell.overlay", function () {
				return ctx.slots.register({ name: "shell.overlay", id: "sunburst-image-editor" }, Overlay);
			});
		}

		exports.apply = apply;
		exports.inject = inject;
		return module.exports;
	},
});
