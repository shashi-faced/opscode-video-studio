/* News explainer, "case file" style: builds the stations and the timeline of one episode from
   window.EPISODE (the episode.json the agent wrote) on top of the case-file engine (casefile.js, window.CF).
   Every cue is a string: "b1" (line start), "b1:अयोध्या" (when that word is said), "b1:तेरह#2" (2nd time),
   "b1@0.5" (half-way through the line), each optionally followed by +0.3 / -0.2 seconds. */
(function () {
  const E = window.EPISODE, S = window.CF, { st, en, at, C, tl } = S, K = "#1d1a16";
  const IR = { immediateRender: false };
  const PAL = { yellow: C.yel, red: C.red, green: C.grn, blue: C.blu, ink: K, kraft: C.kraft, paper: C.paper, white: C.white, saffron: "#E8791E", teal: "#1f8f8f", navy: "#2456a6", dark: "#2b2722", pink: "#d94f8a", purple: "#6b3fa0" };
  const col = (c, d = K) => PAL[c] || (/^#[0-9a-f]{3,8}$/i.test(c || "") ? c : d);
  const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const TAGC = { r: C.red, y: C.yel, g: C.grn, b: C.blu, s: "#E8791E" };
  const tx = (s) => esc(s).replace(/&lt;br\s*\/?&gt;/g, "<br>").replace(/&lt;([rygbs])&gt;/g, (_, k) => `<span style="color:${TAGC[k]}">`).replace(/&lt;\/[rygbs]&gt;/g, "</span>");
  const cue = (c, d) => {
    if (c == null || c === "") return d;
    if (typeof c === "number") return c;
    let s = String(c).trim(), off = 0; const m = s.match(/([+-]\d+(?:\.\d+)?)$/);
    if (m && s.length > m[1].length) { off = +m[1]; s = s.slice(0, -m[1].length); }
    const p = s.indexOf(":"), q = s.indexOf("@");
    if (p > 0) { const id = s.slice(0, p); let w = s.slice(p + 1), n = 0; const h = w.match(/#(\d+)$/); if (h) { n = +h[1] - 1; w = w.slice(0, -h[0].length); } return at(id, w, n) + off; }
    if (q > 0) { const id = s.slice(0, q); return st(id) + (en(id) - st(id)) * +s.slice(q + 1) + off; }
    return st(s) + off;
  };
  const img = (k) => "assets/img/" + encodeURIComponent((E._img || {})[k] || k);
  const style = document.createElement("style");
  style.textContent = `
  .lay{position:absolute;left:0;top:0;width:1080px;height:1240px;display:flex;flex-direction:column;justify-content:space-evenly;align-items:center}
  .row{display:flex;justify-content:space-evenly;align-items:center;width:1080px;flex:none}
  .fl{position:relative !important;left:auto !important;top:auto !important;flex:none}
  .nm{position:absolute;padding:8px 24px 12px;font-weight:900;font-size:44px;white-space:nowrap} .nm small{display:block;font-size:28px;font-weight:800;opacity:.85;line-height:1.1}
  .slip{padding:26px 34px 30px} .slip .s{font-size:38px;font-weight:800;opacity:.85} .slip .q{font-size:58px;font-weight:900;line-height:1.24;font-stretch:88%}
  .cal{width:230px;height:250px;text-align:center} .cal .h{height:70px;line-height:66px;font-weight:900;font-size:38px;color:#fff} .cal .d{font-weight:900;font-size:160px;line-height:1.1;font-stretch:75%}
  .cutw{position:relative} .cutw img{width:100%} .row>.cutw+.cutw{margin-left:-40px}
  .cap{max-width:1040px !important}`;
  document.head.appendChild(style);

  // ---- one element per item
  const anim = [];
  function item(it, sid, i, row, n) {
    const id = `${sid}_${i}`, r = it.r ?? [-3, 2, -2, 3, -1][i % 5], fs = it.size, w = it.w;
    const free = it.x != null || it.y != null;
    const pos = free ? `left:${it.x || 0}px;top:${it.y || 0}px;` : "", fl = free ? "" : " fl";
    let h = "", fx = it.fx;
    switch (it.k) {
      case "label": {
        h = `<div class="a p tag${fl}" id="${id}" style="${pos}transform:rotate(${r}deg);font-size:${fs || 64}px;background-color:${col(it.color || "ink")};color:${["yellow", "white", "paper", "kraft"].includes(it.color) ? K : "#fff"}">${tx(it.text)}</div>`; fx = fx || "slap"; break;
      }
      case "headline": {
        const c = col(it.color || "ink"), light = ["white", "yellow"].includes(it.color);
        h = `<div class="a k${fl}" id="${id}" style="${pos}width:${w || 1040}px;text-align:center;font-size:${fs || 110}px;color:${c};${light ? `text-shadow:7px 7px 0 ${K}` : ""}">${tx(it.text)}</div>`; fx = fx || "up"; break;
      }
      case "cutout": {
        const cw = w || (n >= 3 ? 330 : n === 2 ? 470 : 560);
        h = `<div class="cutw${free ? " a" : fl}" id="${id}" style="${pos}width:${cw}px"><img class="cut fl" src="${img(it.img)}" style="width:${cw}px">${it.name ? `<div class="nm p ink" style="left:10px;bottom:-30px">${tx(it.name)}${it.role ? `<small>${tx(it.role)}</small>` : ""}</div>` : ""}</div>`;
        fx = fx || (n >= 2 ? (i === 0 ? "left" : i === n - 1 ? "right" : "up") : "up"); break;
      }
      case "stamp": {
        const c = col(it.color || "red");
        h = `<div class="stamp${fl}" id="${id}" style="${pos}transform:rotate(${r}deg);color:${c};border-color:${c};font-size:${fs || 88}px">${tx(it.text)}</div>`; fx = fx || "stamp"; break;
      }
      case "quote": case "slip": {
        const q = it.k === "quote" ? `“${tx(it.text)}”` : tx(it.text);
        h = `<div class="a p torn slip${fl}" id="${id}" style="${pos}width:${w || 1000}px;transform:rotate(${r * .4}deg)">${it.head ? `<div class="s" style="color:${col(it.color || "red")}">${tx(it.head)}</div>` : ""}<div class="q" style="font-size:${fs || 62}px">${q}</div></div>`; fx = fx || "up"; break;
      }
      case "number": {
        const c = col(it.color || "white"), light = ["white", "yellow"].includes(it.color || "white");
        h = `<div class="a k${fl}" id="${id}" style="${pos}text-align:center;width:${w || 500}px;font-size:${fs || 150}px;color:${c};${light ? `text-shadow:7px 7px 0 ${K}` : ""}"><span class="cnt">${tx(it.value)}</span>${it.caption ? `<div style="font-size:${Math.round((fs || 150) * .38)}px">${tx(it.caption)}</div>` : ""}</div>`; fx = fx || "pop"; break;
      }
      case "date": {
        h = `<div class="cal p${fl}" id="${id}" style="${pos}transform:rotate(${r}deg)"><div class="h ink">${tx(it.month || "दिसंबर")}</div><div class="d">${tx(it.day)}</div></div>`; fx = fx || "slap"; break;
      }
      case "tag": {
        h = `<div class="a tag${fl}" id="${id}" style="${pos}transform:rotate(${r}deg);background:${col(it.color || "saffron")};color:#fff;font-size:${fs || 60}px;border:6px solid ${K}">${tx(it.text)}</div>`; fx = fx || "slap"; break;
      }
      case "bars": {
        const B = it.bars || [], bh = it.h || 420, bw = it.bw || Math.min(240, Math.floor(900 / Math.max(1, B.length)) - 50), gap = 50, mx = it.max || Math.max(...B.map((b) => +b.value || 0), 1);
        const W = B.length * (bw + gap);
        h = `<div class="a${fl}" id="${id}" style="${pos}width:${W}px;height:${bh + 220}px">` + B.map((b, j) => {
          const hh = Math.max(10, Math.round(bh * (+b.value || 0) / mx));
          return `<div class="a" style="left:${j * (bw + gap) + gap / 2}px;bottom:90px;width:${bw}px;height:${hh}px"><div class="a" id="${id}b${j}" style="left:0;bottom:0;width:100%;height:100%;background:${col(b.color || "red")};border:7px solid ${K};transform-origin:50% 100%"></div><div class="a k" style="left:-30px;top:-112px;width:${bw + 60}px;text-align:center;font-size:${it.size || 88}px;color:${K}">${tx(b.text ?? b.value)}</div></div><div class="a k" style="left:${j * (bw + gap) + gap / 2 - 40}px;bottom:0;width:${bw + 80}px;text-align:center;font-size:46px;color:${K};background:#FBF6EA;border-radius:10px">${tx(b.label)}</div>`;
        }).join("") + `</div>`;
        fx = fx || "grow"; break;
      }
      case "_disc": {
        h = `<div class="a fl" id="${id}" style="width:1000px;text-align:center;font-size:40px;line-height:1.4;font-weight:700;color:#fff">${tx(E.disclaimer || "यह वीडियो किसी पार्टी का समर्थन या विरोध नहीं करता")}${E.date ? `<br>${tx(E.date)} तक की जानकारी` : ""}</div>`; fx = "up"; break;
      }
      case "_sub": {
        const ch = E.channel || {};
        h = `<div class="a p ink fl" id="${id}" style="width:860px;height:170px"><div class="a" style="left:24px;top:20px;width:130px;height:130px;border-radius:50%;background:url(assets/engine/logo.png) center/cover"></div><div class="a k" style="left:180px;top:18px;font-size:66px">${tx(ch.name1 || "TREND")} <span style="color:${C.yel}">${tx(ch.name2 || "TOPIC")}</span></div><div class="a" style="left:182px;top:102px;font-size:34px;font-weight:800">${tx(ch.handle || "@TrendTopicExplains")}</div><div class="a red k" style="right:26px;top:46px;padding:12px 26px 16px;font-size:44px;border-radius:14px">${tx(ch.subscribe || "सब्सक्राइब")}</div></div>`; fx = "up"; break;
      }
      default: throw new Error(`unknown item kind "${it.k}" in scene ${sid}`);
    }
    anim.push({ id, it, fx, sid, i, bars: it.k === "bars" ? (it.bars || []).length : 0 });
    return h;
  }

  // ---- stations: a snake across the desk, each a little rotated
  const scenes = (E.scenes || []).slice();
  if (E.end) scenes.push(endScene(E.end));
  const ROT = [0, 4, -3, 3, -4, 2, -2];
  scenes.forEach((sc, si) => {
    const row = Math.floor(si / 3), c = si % 3, x = (row % 2 ? 2 - c : c) * 1750 - 100, y = row * 2150 + (c % 2) * 120;
    const flow = [], free = [];
    (sc.rows || []).forEach((rw, ri) => {
      const items = Array.isArray(rw) ? rw : [rw];
      flow.push(`<div class="row">` + items.map((it, j) => { const k = `${ri}_${j}`; return (it.x != null || it.y != null) ? (free.push(item(it, sc.id, k, ri, items.length)), "") : item(it, sc.id, k, ri, items.length); }).join("") + `</div>`);
    });
    (sc.items || []).forEach((it, j) => free.push(item(it, sc.id, `f${j}`, 0, 1)));
    S.station(sc.id, x, y, sc.r ?? ROT[si % ROT.length], col(sc.bg || ["yellow", "kraft", "paper", "blue", "green", "dark"][si % 6], C.paper), `<div class="lay">${flow.join("")}</div>${free.join("")}`);
  });

  function endScene(e) {
    const stamps = (e.stamps || []).map((s, i) => ({ k: "stamp", text: s.text || s, color: s.color || ["saffron", "red", "navy", "green"][i % 4], size: 84, at: s.at || `${e.line}@${(.04 + i * .1).toFixed(2)}` }));
    const rows = [];
    if (stamps.length) rows.push(stamps);
    rows.push([{ k: "headline", text: e.question || "आपकी क्या राय है?", color: "white", size: 112, at: e.question_at || `${e.line}@0.3` }]);
    rows.push([{ k: "label", text: e.comment || "कमेंट में लिखिए", color: "yellow", size: 64, at: e.comment_at || `${e.line}@0.45` }]);
    rows.push([{ k: "_disc", at: e.disclaimer_at || `${e.line}@0.55` }]);
    rows.push([{ k: "_sub", at: e.subscribe_at || `${e.line}@0.75` }]);
    return { id: "end", line: e.line, bg: "dark", r: 0, rows };
  }
  // ---- HUD: brand + optional chapter folders that tick when a chapter is done
  const ch = E.channel || {};
  const mini = (n, bg, t, fs) => `<div class="mini" style="left:${1080 - 24 - ((E.chapters || []).length - n + 1) * 156}px"><svg viewBox="0 0 140 96" width="140" height="96"><path d="M6 4h128v88H6z" fill="#FBF6EA" stroke="${K}" stroke-width="5"/><path d="M16 14h108v68H16z" fill="${bg}"/><text x="70" y="${48 + fs * .36}" font-size="${fs}" font-weight="900" text-anchor="middle" fill="#fff">${esc(t)}</text><path class="mk${n}" d="M34 48l24 24 48-52" fill="none" stroke="#6fdc94" stroke-width="17"/></svg></div>`;
  S.hudMinis = `<div class="brand"><i></i>${esc(ch.name1 || "TREND")} <b>${esc(ch.name2 || "TOPIC")}</b></div>` + (E.chapters || []).slice(0, 3).map((c, i) => mini(i + 1, col(c.color || ["saffron", "red", "navy"][i]), c.label || String(i + 1), String(c.label || "").length > 4 ? 30 : 44)).join("");

  // ---- timeline
  const side = (x) => ({ y: 0, x, e: "power3.out" });
  scenes.forEach((sc, si) => {
    const t0 = si === 0 ? 0 : cue(sc.at, st(sc.line) - .35);
    S.go(sc.id, t0, { d: si === 0 ? .75 : .85, z: sc.zoom || 1 });
  });
  const startOf = {}; scenes.forEach((sc) => { startOf[sc.id] = st(sc.line); });
  anim.forEach((a, k) => {
    const sel = "#" + a.id, d = startOf[a.sid] + .15 + (k % 6) * .35, t = Math.max(.02, cue(a.it.at, d));
    switch (a.fx) {
      case "slap": S.slap(sel, t, { r: a.it.r ? 6 : 9 }); break;
      case "up": S.up(sel, t, { y: a.it.k === "cutout" ? 260 : 140 }); break;
      case "left": S.up(sel, t, side(-500)); break;
      case "right": S.up(sel, t, side(500)); break;
      case "pop": S.pop(sel, t); break;
      case "stamp": S.stamp(sel, t - .05); S.shake(t + .05, a.it.shake ?? .8); break;
      case "grow": S.hide(sel); tl.set(sel, { autoAlpha: 1 }, t - .3); for (let j = 0; j < a.bars; j++) { const b = `${sel}b${j}`, tb = cue((a.it.bars[j] || {}).at, t + j * .45); S.hide(b); tl.fromTo(b, { autoAlpha: 1, scaleY: .02 }, { autoAlpha: 1, scaleY: 1, duration: .55, ease: "back.out(1.3)", ...IR }, tb - .3); } break;
      case "none": break;
      default: throw new Error(`unknown fx "${a.fx}" for ${a.id}`);
    }
    if (a.it.k === "number" && a.it.count) {
      const v = String(a.it.value), m = v.match(/^([^0-9]*)([0-9][0-9,.]*)(.*)$/);
      if (m) { const num = parseFloat(m[2].replace(/,/g, "")), dec = (m[2].split(".")[1] || "").length; S.count(sel + " .cnt", 0, num, t, 1.0, (x) => m[1] + x.toFixed(dec) + m[3]); }
    }
    if (a.it.pulse) tl.to(sel, { scale: 1.12, duration: .16, yoyo: true, repeat: 1, ...IR }, cue(a.it.pulse, t + 1));
    if (a.it.hide) S.to(sel, cue(a.it.hide, t + 2), { autoAlpha: 0, y: 100, duration: .25 });
  });
  (E.chapters || []).slice(0, 3).forEach((c, i) => c.done && S.miniOn(i + 1, cue(c.done)));
  S.done(); S.ready();
  // rows wider than the screen and sheets taller than 1240 px are shrunk to fit (reported by __layout)
  const fit = () => document.querySelectorAll(".st").forEach((s) => {
    s.querySelectorAll(".row").forEach((r) => { r.style.transform = ""; const k = Math.min(1, 1060 / r.scrollWidth); r.dataset.k = k.toFixed(2); if (k < 1) r.style.transform = `scale(${k})`; });
    const f = s.querySelector(".lay"); if (!f) return; f.style.transform = ""; const k = Math.min(1, 1240 / f.scrollHeight); f.dataset.k = k.toFixed(2); if (k < 1) { f.style.transformOrigin = "50% 50%"; f.style.transform = `scale(${k})`; }
  });
  fit(); document.fonts && document.fonts.ready.then(fit);
  window.__layout = () => Array.from(document.querySelectorAll(".st")).map((s) => {
    const f = s.querySelector(".lay"), out = [];
    if (f && +f.dataset.k < .85) out.push(`content was ${f.scrollHeight}px tall for a 1240 px sheet, so it is shrunk to ${Math.round(f.dataset.k * 100)}%: make items smaller or move some to another scene`);
    s.querySelectorAll(".row").forEach((r, i) => { if (+r.dataset.k < .85) out.push(`row ${i + 1} was ${r.scrollWidth}px wide, shrunk to ${Math.round(r.dataset.k * 100)}%: smaller "w"/"size" or fewer items`); });
    return { scene: s.id, problems: out };
  }).filter((x) => x.problems.length);
})();
