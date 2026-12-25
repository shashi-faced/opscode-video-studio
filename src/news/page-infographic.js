/* News explainer, old "infographic" style (Trend Topic Eps 01-08): navy grid, cards, big numbers,
   round leader photos, one scene at a time, captions from the narrator's words. Built from
   window.EPISODE on top of tt.js (window.TT). Cues work as in the case-file style ("b1:शब्द+0.2"). */
(function () {
  const E = window.EPISODE, T = window.TIMINGS, LN = {}; T.lines.forEach((l) => (LN[l.id] = l));
  const st = (id) => { if (!LN[id]) throw new Error("no line " + id); return LN[id].start; }, en = (id) => LN[id].end;
  const at = (id, w, n = 0) => { const m = LN[id].words.filter((x) => x[0].includes(w)); if (!m[n]) throw new Error("no word " + w + " in " + id); return m[n][1]; };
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
  const PAL = { yellow: "#ffd23f", red: "#ff3d5a", green: "#3ddc97", blue: "#3b82f6", saffron: "#ff8a1f", orange: "#ffb23f", white: "#ffffff", teal: "#22c3c3", purple: "#a77bff", navy: "#1f2b58", grey: "#b9c6ff" };
  const col = (c, d = "#ffb23f") => PAL[c] || (/^#[0-9a-f]{3,8}$/i.test(c || "") ? c : d);
  const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const TAGC = { r: "#ff4d63", y: "#ffd23f", g: "#3ddc97", b: "#6fa8ff", s: "#ff8a1f" };
  const tx = (s) => esc(s).replace(/&lt;br\s*\/?&gt;/g, "<br>").replace(/&lt;([rygbs])&gt;/g, (_, k) => `<span style="color:${TAGC[k]}">`).replace(/&lt;\/[rygbs]&gt;/g, "</span>").replace(/&lt;grad&gt;/g, '<span class="grad">').replace(/&lt;\/grad&gt;/g, "</span>");
  const img = (k) => "assets/img/" + encodeURIComponent((E._img || {})[k] || k);

  // captions: tt.js shows l.subs [{text,start,end}]; make them from the words (≤ 24 letters, cut at punctuation)
  T.lines.forEach((l) => {
    const ch = []; let cur = [], n = 0;
    l.words.forEach((w, i) => { cur.push(w); n += w[0].length + 1; const nx = l.words[i + 1]; if (/[।!?…]$|\.\.\.$/.test(w[0]) || (/,$/.test(w[0]) && n > 11) || (nx && n + nx[0].length > 24) || !nx) { ch.push(cur); cur = []; n = 0; } });
    l.subs = ch.map((c, i) => ({ text: c.map((x) => x[0].replace(/,$|\.\.\.$|।$/, "")).join(" "), start: i ? c[0][1] : l.start, end: i < ch.length - 1 ? ch[i + 1][0][1] : l.end }));
  });

  const S = TT.create({ topic: E.topic || E.title || "" }), { tl, IR } = S;
  const style = document.createElement("style");
  style.textContent = `
  .flow{position:absolute;left:0;top:0;width:1080px;height:1150px;display:flex;flex-direction:column;justify-content:space-evenly;align-items:center}
  .row{display:flex;justify-content:space-evenly;align-items:center;width:1080px;flex:none}
  .flow .fl{position:relative !important;left:auto !important;top:auto !important;flex:none}
  .ph{border-radius:50%;background-size:cover;background-position:50% 18%;border:8px solid;box-shadow:0 0 40px rgba(0,0,0,.5);background-color:#dfe3ea}
  .phw{text-align:center} .phw .nmx{margin-top:14px;font-size:48px;font-weight:900}
  .vsb{width:150px;height:150px;border-radius:50%;background:#ff3d5a;color:#fff;display:grid;place-items:center;font-size:64px;font-weight:900;border:6px solid #fff}
  .qt{width:960px;padding:30px 38px;border-left-width:14px} .qt .s{font-size:38px;font-weight:800;color:#b9c6ff} .qt .q{font-size:52px;font-weight:900;line-height:1.3;margin-top:8px}
  .resw{width:940px} .res{position:relative;height:110px} .res .nm{position:absolute;left:0;width:200px;font-size:44px;font-weight:900;line-height:96px} .res .bar{position:absolute;left:210px;top:18px;height:60px;border-radius:14px;transform-origin:0 50%} .res .val{position:absolute;top:0;font-size:52px;font-weight:900;line-height:96px}
  .q{font-size:46px;font-weight:800;margin:10px 0}`;
  document.head.appendChild(style);

  const anim = [];
  function item(it, sid, k, n) {
    const id = `${sid}_${k}`, fs = it.size, w = it.w;
    let h = "", from = it.from;
    switch (it.k) {
      case "h1": h = `<div class="h1 fl" id="${id}" style="width:${w || 960}px;font-size:${fs || 96}px">${tx(it.text)}</div>`; from = from || { y: 40 }; break;
      case "h2": h = `<div class="h2 fl" id="${id}" style="width:${w || 960}px;font-size:${fs || 54}px">${tx(it.text)}</div>`; from = from || { y: 40 }; break;
      case "card": h = `<div class="card fl ${it.color === "green" ? "green" : it.color === "red" ? "red" : "hot"}" id="${id}" style="width:${w || (n > 1 ? 440 : 860)}px;text-align:center">${it.emoji ? `<div style="font-size:80px">${esc(it.emoji)}</div>` : ""}${it.title ? `<div class="q" style="font-size:40px;color:#b9c6ff">${tx(it.title)}</div>` : ""}<div class="q" style="font-size:${fs || 50}px">${tx(it.text)}</div></div>`; from = from || { scale: .5 }; break;
      case "big": h = `<div class="card fl ${it.color === "green" ? "green" : it.color === "red" ? "red" : ""}" id="${id}" style="width:${w || (n > 1 ? 440 : 760)}px;text-align:center">${it.title ? `<div class="q" style="font-size:40px">${tx(it.title)}</div>` : ""}<div class="big" style="font-size:${fs || 120}px;color:${col(it.color || "yellow")}"><span class="cnt">${tx(it.value)}</span></div>${it.caption ? `<div class="q" style="font-size:34px;color:#b9c6ff">${tx(it.caption)}</div>` : ""}</div>`; from = from || { scale: .3 }; break;
      case "photo": { const d = w || (n >= 3 ? 280 : n === 2 ? 400 : 460); h = `<div class="phw fl" id="${id}"><div class="ph" style="width:${d}px;height:${d}px;border-color:${col(it.color || "orange")};background-image:url(${img(it.img)})"></div>${it.name ? `<div class="nmx" style="color:${col(it.color || "orange")}">${tx(it.name)}</div>` : ""}${it.role ? `<div class="lbl">${tx(it.role)}</div>` : ""}</div>`; from = from || { scale: .3 }; break; }
      case "vs": h = `<div class="vsb fl" id="${id}">VS</div>`; from = from || { scale: 3 }; break;
      case "quote": h = `<div class="card qt fl" id="${id}" style="border-left-color:${col(it.color || "orange")}"><div class="s">${tx(it.head)}</div><div class="q">“${tx(it.text)}”</div></div>`; from = from || { x: -100 }; break;
      case "chip": h = `<div class="chip fl" id="${id}" style="font-size:${fs || 40}px">${tx(it.text)}</div>`; from = from || { y: 30 }; break;
      case "bars": { const B = it.bars || [], mx = it.max || Math.max(...B.map((b) => +b.value || 0), 1), L = 620; h = `<div class="resw fl" id="${id}">` + B.map((b, j) => { const bw = Math.max(8, Math.round(L * (+b.value || 0) / mx)); return `<div class="res"><div class="nm" style="color:${col(b.color)}">${tx(b.label)}</div><div class="bar" id="${id}b${j}" style="width:${bw}px;background:${col(b.color)}"></div><div class="val" style="left:${230 + bw}px">${tx(b.text ?? b.value)}</div></div>`; }).join("") + `</div>`; from = from || { x: -80 }; break; }
      case "_end": { const ch = E.channel || {}; h = `<div class="card hot fl" id="${id}" style="width:780px;text-align:center"><div style="width:150px;height:150px;margin:0 auto;border-radius:50%;background:url(assets/engine/logo.png) center/cover"></div><div class="q" style="font-size:54px">${esc(ch.name1 || "TREND")} ${esc(ch.name2 || "TOPIC")}</div><div class="chip" style="background:#ff3d5a;color:#fff;border-color:#ff3d5a">🔔 SUBSCRIBE</div></div>`; from = { scale: .5 }; break; }
      case "_disc": h = `<div class="h2 fl" id="${id}" style="font-size:36px;color:#b9c6ff">${tx(E.disclaimer || "यह वीडियो किसी पार्टी का समर्थन या विरोध नहीं करता")}${E.date ? `<br>${tx(E.date)} तक की जानकारी` : ""}</div>`; from = { y: 30 }; break;
      default: throw new Error(`unknown item kind "${it.k}" in scene ${sid} (infographic style)`);
    }
    anim.push({ id, it, from, sid });
    return h;
  }
  const scenes = (E.scenes || []).slice();
  if (E.end) {
    const e = E.end, rows = [[{ k: "h1", text: e.question || "आपकी राय?", size: 84, at: e.question_at || `${e.line}@0.05` }]];
    if (e.options) rows.push(e.options.slice(0, 2).map((o, i) => ({ k: "card", emoji: o[0], text: o[1], color: i ? "red" : "green", at: `${e.line}@${.15 + i * .1}` })));
    rows.push([{ k: "h1", text: "👇💬", size: 110, at: e.comment_at || `${e.line}@0.4` }], [{ k: "_disc", at: e.disclaimer_at || `${e.line}@0.55` }], [{ k: "_end", at: e.subscribe_at || `${e.line}@0.7` }]);
    scenes.push({ id: "end", line: e.line, rows });
  }
  scenes.forEach((sc) => {
    const rows = (sc.rows || []).map((rw, ri) => { const items = Array.isArray(rw) ? rw : [rw]; return `<div class="row">${items.map((it, j) => item(it, sc.id, `${ri}_${j}`, items.length)).join("")}</div>`; });
    S.scene(sc.id, `<div class="flow">${rows.join("")}</div>`);
  });
  scenes.forEach((sc, si) => S.show(sc.id, si === 0 ? 0 : cue(sc.at, st(sc.line) - .3)));
  const sOf = {}; scenes.forEach((sc) => (sOf[sc.id] = st(sc.line)));
  anim.forEach((a, k) => {
    const sel = "#" + a.id, t = Math.max(.05, cue(a.it.at, sOf[a.sid] + .2 + (k % 5) * .4));
    S.pop(sel, t, a.from);
    if (a.it.k === "bars") (a.it.bars || []).forEach((b, j) => tl.fromTo(`${sel}b${j}`, { scaleX: 0 }, { scaleX: 1, duration: .8, ...IR }, cue(b.at, t + .1 + j * .5)));
    if (a.it.k === "big" && a.it.count) {
      const m = String(a.it.value).match(/^([^0-9]*)([0-9][0-9,.]*)(.*)$/);
      if (m) { const num = parseFloat(m[2].replace(/,/g, "")), dec = (m[2].split(".")[1] || "").length; S.count(sel + " .cnt", 0, num, t + .1, 1.2, (x) => m[1] + x.toFixed(dec) + m[3]); }
    }
    if (a.it.hide) S.fade(sel, cue(a.it.hide, t + 2));
  });
  S.done();
  // rows wider than the screen and sheets taller than 1150 px are shrunk to fit (reported by __layout)
  const fit = () => document.querySelectorAll(".scene").forEach((s) => {
    s.querySelectorAll(".row").forEach((r) => { r.style.transform = ""; const k = Math.min(1, 1060 / r.scrollWidth); r.dataset.k = k.toFixed(2); if (k < 1) r.style.transform = `scale(${k})`; });
    const f = s.querySelector(".flow"); if (!f) return; f.style.transform = ""; const k = Math.min(1, 1150 / f.scrollHeight); f.dataset.k = k.toFixed(2); if (k < 1) { f.style.transformOrigin = "50% 50%"; f.style.transform = `scale(${k})`; }
  });
  fit(); document.fonts && document.fonts.ready.then(fit);
  window.__layout = () => Array.from(document.querySelectorAll(".scene")).map((s) => {
    const f = s.querySelector(".flow"), out = [];
    if (f && +f.dataset.k < .85) out.push(`content was ${f.scrollHeight}px tall for a 1150 px sheet, so it is shrunk to ${Math.round(f.dataset.k * 100)}%: make items smaller or move some to another scene`);
    s.querySelectorAll(".row").forEach((r, i) => { if (+r.dataset.k < .85) out.push(`row ${i + 1} was ${r.scrollWidth}px wide, shrunk to ${Math.round(r.dataset.k * 100)}%: smaller "w"/"size" or fewer items`); });
    return { scene: s.id, problems: out };
  }).filter((x) => x.problems.length);
})();
