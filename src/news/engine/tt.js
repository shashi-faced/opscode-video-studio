// Copied from trend_topic/engine/tt.js by scripts/sync-news-engine.mjs. Do not edit here.
/* Trend Topic explainer engine: faceless infographic shorts (1080x1920), GSAP timeline driven by TIMINGS. */
(function () {
  const css = `
  @font-face { font-family: N; src: url("assets/engine/NotoSansDevanagari.ttf"); font-weight: 100 900; }
  * { box-sizing: border-box; }
  body { margin: 0; background: #0b1020; }
  #root { position: relative; width: 1080px; height: 1920px; overflow: hidden; font-family: N, sans-serif; color: #fff;
    background: radial-gradient(ellipse at 50% 38%, #1f2b58 0%, #0b1020 62%); }
  .grid { position: absolute; left: -200px; top: -200px; width: 1480px; height: 2320px; opacity: .55;
    background-image: linear-gradient(rgba(255,255,255,.045) 2px, transparent 2px), linear-gradient(90deg, rgba(255,255,255,.045) 2px, transparent 2px);
    background-size: 80px 80px; }
  .topbar { position: absolute; left: 40px; right: 40px; top: 70px; height: 96px; display: flex; align-items: center; gap: 18px; }
  .topbar .logo { width: 92px; height: 92px; border-radius: 50%; background: url("assets/engine/logo.png") center/cover; box-shadow: 0 0 24px rgba(255,120,60,.45); flex: none; }
  .topbar .nm { font-weight: 900; font-size: 44px; letter-spacing: 2px; line-height: 1; }
  .topbar .nm b { color: #ffb23f; }
  .topbar .tag { margin-left: auto; padding: 8px 22px; border-radius: 40px; background: #ff3d5a; font-weight: 800; font-size: 30px; letter-spacing: 3px; }
  .topic { position: absolute; left: 40px; right: 40px; top: 184px; font-weight: 700; font-size: 34px; color: #b9c6ff; letter-spacing: 1px;
    border-left: 8px solid #ffb23f; padding-left: 18px; }
  .scene { position: absolute; left: 0; top: 250px; width: 1080px; height: 1150px; opacity: 0; visibility: hidden; }
  .cap { position: absolute; left: 50px; width: 980px; top: 1440px; text-align: center; font-weight: 900; font-size: 70px; line-height: 1.25;
    color: #fff; -webkit-text-stroke: 10px rgba(5,8,20,.95); paint-order: stroke fill; text-shadow: 0 6px 24px rgba(0,0,0,.6); opacity: 0; }
  .cap .hl { color: #ffd23f; }
  .prog { position: absolute; left: 0; bottom: 0; height: 12px; width: 1080px; background: linear-gradient(90deg, #ff3d5a, #ffd23f); transform-origin: 0 50%; }
  .brand { position: absolute; bottom: 40px; width: 1080px; text-align: center; font-size: 26px; font-weight: 700; letter-spacing: 8px; color: rgba(220,228,255,.45); }
  /* building blocks */
  .h1 { position: absolute; left: 60px; width: 960px; text-align: center; font-weight: 900; font-size: 96px; line-height: 1.15; }
  .h2 { position: absolute; left: 60px; width: 960px; text-align: center; font-weight: 800; font-size: 54px; line-height: 1.25; color: #dfe6ff; }
  .grad { color: transparent; background: linear-gradient(90deg, #ff3d5a, #ffd23f); -webkit-background-clip: text; background-clip: text; }
  .card { position: absolute; border-radius: 28px; background: linear-gradient(180deg, rgba(40,52,100,.92), rgba(20,26,56,.92));
    border: 3px solid rgba(160,180,255,.25); box-shadow: 0 18px 50px rgba(0,0,0,.45); padding: 26px 34px; }
  .card.hot { border-color: #ffb23f; box-shadow: 0 0 40px rgba(255,160,60,.35); }
  .card.green { border-color: #3ddc97; } .card.red { border-color: #ff3d5a; }
  .big { font-weight: 900; font-size: 190px; line-height: 1; letter-spacing: -2px; }
  .lbl { font-weight: 700; font-size: 40px; color: #b9c6ff; }
  .chip { display: inline-block; padding: 6px 22px; border-radius: 40px; font-weight: 800; font-size: 34px; background: rgba(255,178,63,.18); color: #ffd23f; border: 2px solid #ffb23f; }
  `;
  const T = window.TIMINGS || { lines: [], duration: 60 };
  const TM = {}; for (const l of T.lines) TM[l.id] = l;
  const st = (id, k = 0) => (k ? TM[id].subs[k].start : TM[id].start), en = (id) => TM[id].end;

  function create(o) {
    const DUR = T.duration, root = document.getElementById("root");
    const s = document.createElement("style"); s.textContent = css; document.head.appendChild(s);
    const add = (cls, html = "", parent = root) => { const d = document.createElement("div"); d.className = cls; d.innerHTML = html; parent.appendChild(d); return d; };
    const grid = add("grid");
    const tl = gsap.timeline({ paused: true }); const IR = { immediateRender: false };
    tl.fromTo(grid, { x: 0, y: 0 }, { x: -80, y: -160, duration: DUR, ease: "none", ...IR }, 0);
    const S = { tl, IR, DUR, st, en, add };
    let cur = null;
    S.scene = (id, html) => add("scene", html).id = id;
    S.show = (id, t, d = 0.5) => {
      const el = document.getElementById(id);
      if (cur) { const c = cur; tl.to(c, { autoAlpha: 0, y: -40, duration: d, ease: "power2.in", ...IR }, t - d * 0.6); }
      tl.fromTo(el, { autoAlpha: 0, y: 60 }, { autoAlpha: 1, y: 0, duration: d, ease: "power3.out", ...IR }, t);
      cur = el;
    };
    S.pop = (sel, t, from = {}, d = 0.5) => (gsap.set(sel, { autoAlpha: 0 }), tl.fromTo(sel, { autoAlpha: 0, y: 40, scale: 0.85, ...from }, { autoAlpha: 1, y: 0, x: 0, scale: 1, duration: d, ease: "back.out(1.6)", ...IR }, t));
    S.fade = (sel, t, to = 0, d = 0.4) => tl.to(sel, { autoAlpha: to, duration: d, ...IR }, t);
    S.count = (sel, a, b, t, d = 1.2, fmt = (v) => Math.round(v)) => {
      const el = typeof sel === "string" ? document.querySelector(sel) : sel; const o = { v: a }; el.textContent = fmt(a);
      tl.fromTo(o, { v: a }, { v: b, duration: d, ease: "power2.out", ...IR, onUpdate: () => (el.textContent = fmt(o.v)) }, t);
    };
    // parliament hemicycle: n seat dots, returned sorted left->right by angle
    S.hemi = (n, cx, cy, r0, r1, rows) => {
      const radii = Array.from({ length: rows }, (_, i) => r0 + (r1 - r0) * i / (rows - 1)), tot = radii.reduce((a, b) => a + b, 0);
      let pts = [], left = n;
      radii.forEach((r, i) => { const k = i === rows - 1 ? left : Math.round(n * r / tot); left -= k;
        for (let j = 0; j < k; j++) { const a = Math.PI * (1 - j / (k - 1 || 1)); pts.push({ x: cx + r * Math.cos(a), y: cy - r * Math.sin(a), a }); } });
      return pts.sort((p, q) => q.a - p.a);
    };
    S.done = () => {
      add("topbar", `<div class="logo"></div><div class="nm">TREND <b>TOPIC</b></div><div class="tag">EXPLAINED</div>`);
      add("topic", o.topic || "");
      add("brand", "@TrendTopicExplains");
      const pr = add("prog"); tl.fromTo(pr, { scaleX: 0 }, { scaleX: 1, duration: DUR, ease: "none", ...IR }, 0);
      for (const l of T.lines) for (const c of l.subs) {
        const d = add("cap"); d.innerHTML = c.text.replace(/([0-9][0-9,.%→ ]*[0-9%]|[0-9]+)/g, '<span class="hl">$1</span>');
        tl.fromTo(d, { autoAlpha: 0, y: 20, scale: 0.94 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.16, ease: "back.out(2)", ...IR }, c.start);
        tl.to(d, { autoAlpha: 0, duration: 0.1, ...IR }, Math.max(c.start + 0.3, c.end - 0.05));
      }
      tl.set({}, {}, DUR);
      window.__timelines = window.__timelines || {}; window.__timelines["main"] = tl; tl.seek(0);
    };
    return S;
  }
  window.TT = { create, st, en };
})();
