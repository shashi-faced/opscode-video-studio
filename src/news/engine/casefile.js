// Copied from trend_topic/engine/casefile/casefile.js by scripts/sync-news-engine.mjs. Do not edit here.
/* "Case file" collage engine: one big paper world, a moving camera, red thread, stamps, word-synced captions, a talking voter. */
(function () {
  const C = { paper: "#F3E9D2", ink: "#1d1a16", red: "#E0432A", yel: "#F5B82E", grn: "#1F7A4D", blu: "#1E5AA8", kraft: "#C9A26B", white: "#FBF6EA" };
  const css = `
  @font-face{font-family:N;src:url("assets/engine/NotoSansDevanagari.ttf");font-weight:100 900;font-stretch:62.5% 100%}
  *{box-sizing:border-box} body{margin:0;background:${C.ink}}
  #root{position:relative;width:1080px;height:1920px;overflow:hidden;font-family:N,sans-serif;color:${C.ink};background:#8d6b43}
  #cam{position:absolute;left:540px;top:838px;width:0;height:0} #world{position:absolute;left:0;top:0;width:0;height:0}
  .desk{position:absolute;inset:0;background:url(assets/img/grain.png) #9c7748}
  .st{position:absolute;width:1080px;height:1240px;transform-origin:540px 620px;visibility:hidden}
  .sheet{position:absolute;left:-130px;top:-330px;width:1340px;height:2240px;background-image:url(assets/img/grain.png);box-shadow:0 30px 60px rgba(30,15,0,.45);
    clip-path:polygon(0 .6%,7% 0,18% .5%,33% .1%,49% .6%,63% .2%,80% .5%,92% 0,100% .7%,99.4% 14%,100% 31%,99.5% 52%,100% 71%,99.4% 88%,100% 99.4%,86% 100%,70% 99.5%,52% 100%,36% 99.4%,19% 100%,8% 99.5%,0 100%,.6% 84%,0 66%,.5% 47%,0 27%,.6% 12%)}
  .a{position:absolute} .p{position:absolute;background-image:url(assets/img/grain.png);background-color:${C.white};box-shadow:0 10px 22px rgba(20,10,0,.35)}
  .torn{clip-path:polygon(0 5%,4% 0,13% 4%,24% 1%,37% 5%,51% 1%,64% 4%,78% 0,90% 4%,100% 1%,99% 34%,100% 66%,98.6% 97%,87% 100%,73% 96%,58% 100%,44% 96%,29% 100%,15% 96%,2% 100%,1% 63%,0 32%)}
  .k{font-weight:900;font-stretch:75%;line-height:1.12;letter-spacing:-.5px} .tag{padding:12px 28px 14px;font-weight:900;font-size:44px;line-height:1.2;white-space:nowrap}
  .ink{background-color:${C.ink};color:${C.white}} .red{background-color:${C.red};color:#fff} .yel{background-color:${C.yel}} .grn{background-color:${C.grn};color:#fff} .blu{background-color:${C.blu};color:#fff}
  .stamp{position:absolute;padding:28px 34px 14px;box-shadow:0 0 0 9px #FBF6EA,0 14px 22px 6px rgba(20,10,0,.35);border:12px solid;border-radius:20px;font-weight:900;font-stretch:75%;font-size:84px;line-height:1.05;white-space:nowrap;background:rgba(251,246,234,.93);text-align:center}
  .tape{position:absolute;width:150px;height:46px;background:rgba(250,235,170,.72);box-shadow:0 2px 5px rgba(0,0,0,.18)}
  .cut{position:absolute;filter:drop-shadow(0 14px 12px rgba(20,10,0,.42))} img.cut{display:block}
  svg{overflow:visible;display:block}
  .hud{position:absolute;left:0;top:0;width:1080px;height:0}
  .brand{position:absolute;left:36px;top:58px;height:78px;padding:0 26px 0 88px;background:${C.ink};color:#fff;font-weight:900;font-size:36px;line-height:76px;letter-spacing:1px;transform:rotate(-1.5deg);box-shadow:0 8px 16px rgba(0,0,0,.35)}
  .brand i{position:absolute;left:10px;top:6px;width:66px;height:66px;border-radius:50%;background:url(assets/engine/logo.png) center/cover} .brand b{color:${C.yel}}
  .mini{position:absolute;top:52px;width:150px;height:92px}
  .capw{position:absolute;left:0;width:1080px;top:1466px;text-align:center;visibility:hidden}
  .cap{display:inline-block;max-width:960px;padding:16px 34px 22px;background:${C.ink};color:#fff;font-weight:900;font-size:68px;line-height:1.22;box-shadow:0 12px 26px rgba(0,0,0,.4);clip-path:polygon(0 4%,30% 0,66% 3%,100% 0,99% 52%,100% 97%,64% 100%,31% 97%,0 100%,1% 48%)}
  .cap span{display:inline-block;margin:0 9px}
  #voter{position:absolute;left:14px;top:1075px;width:400px;height:640px;visibility:hidden}
  .bub{position:absolute;left:392px;top:1130px;width:640px;padding:30px 36px 38px;background:${C.white};border:8px solid ${C.ink};border-radius:44px;font-weight:900;font-size:66px;line-height:1.25;visibility:hidden;box-shadow:0 16px 30px rgba(0,0,0,.35)}
  .bub:after{content:"";position:absolute;left:-46px;top:110px;border:24px solid transparent;border-right-color:${C.ink};border-left:0} .bub small{display:block;font-size:32px;color:${C.red};margin-bottom:2px}
  .bub span{display:inline-block;margin-right:14px}
  .prog{position:absolute;left:0;bottom:0;height:12px;width:1080px;background:${C.red};transform-origin:0 50%}`;
  const T = window.TIMINGS, LN = {}; T.lines.forEach(l => LN[l.id] = l);
  const st = id => LN[id].start, en = id => LN[id].end;
  const at = (id, w, n = 0) => { const m = LN[id].words.filter(x => x[0].includes(w)); if (!m[n]) throw new Error("no word " + w + " in " + id); return m[n][1]; };
  const root = document.getElementById("root"), sty = document.createElement("style"); sty.textContent = css; document.head.appendChild(sty);
  const mk = (cls, html = "", par = root, css_ = "") => { const d = document.createElement("div"); d.className = cls; d.style.cssText = css_; d.innerHTML = html; par.appendChild(d); return d; };
  mk("desk"); const cam = mk(""), world = mk("", "", cam); cam.id = "cam"; world.id = "world"; 
  const tl = gsap.timeline({ paused: true }), IR = { immediateRender: false }, keys = [], ST = {}, order = [];
  const thread = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  const sfx = [], cue = (k, t, sel, s) => { const n = s && sel ? document.querySelectorAll(sel).length : 1; for (let i = 0; i < n; i++) if (!i || (s || 0) * i > .07 || s >= .07) sfx.push([k, +(t + i * (s || 0)).toFixed(3)]); };
  const S = { sfx, C, tl, st, en, at, DUR: T.duration, mk };
  S.station = (id, x, y, r, bg, html) => {
    const d = mk("st", `<div class="sheet" style="background-color:${bg}"></div>` + html, world, `left:${x}px;top:${y}px;transform:rotate(${r}deg)`);
    d.id = id; ST[id] = { x, y, r, el: d }; order.push(id); return d;
  };
  // camera keys: go to a station (or a spot in it: dx,dy from its centre)
  S.go = (id, t, o = {}) => { const s = ST[id], a = s.r * Math.PI / 180, dx = o.dx || 0, dy = o.dy || 0; keys.push({ id, t, x: s.x + 540 + dx * Math.cos(a) - dy * Math.sin(a), y: s.y + 620 + dx * Math.sin(a) + dy * Math.cos(a), r: -s.r + (o.r || 0), z: (o.z || 1) * .965, d: o.d || .75 }); };
  const hide = sel => gsap.set(sel, { autoAlpha: 0 });
  S.hide = hide;
  S.slap = (sel, t, o = {}) => { hide(sel); cue('slap', t + .2, sel, o.s); tl.fromTo(sel, { autoAlpha: 0, scale: 1.45, rotation: `+=${o.r ?? 9}` }, { autoAlpha: 1, scale: 1, rotation: `-=${o.r ?? 9}`, duration: o.d || .26, ease: "power3.in", stagger: o.s || 0, ...IR }, t); };
  S.up = (sel, t, o = {}) => { hide(sel); cue('up', t + .05, sel, o.s >= .1 ? o.s : 0); tl.fromTo(sel, { autoAlpha: 0, y: o.y ?? 260, x: o.x ?? 0 }, { autoAlpha: 1, y: 0, x: 0, duration: o.d || .5, ease: o.e || "back.out(1.5)", stagger: o.s || 0, ...IR }, t); };
  S.pop = (sel, t, o = {}) => { hide(sel); cue('pop', t + .03, sel, o.s); tl.fromTo(sel, { autoAlpha: 0, scale: .3 }, { autoAlpha: 1, scale: 1, duration: o.d || .38, ease: "back.out(2.2)", stagger: o.s || 0, ...IR }, t); };
  S.stamp = (sel, t) => { hide(sel); cue('stamp', t + .06); tl.fromTo(sel, { autoAlpha: 0, scale: 2.8 }, { autoAlpha: 1, scale: 1, duration: .17, ease: "power4.in", ...IR }, t - .1); S.shake(t + .07); };
  S.shake = (t, k = 1) => [[14, -9], [-11, 7], [7, -4], [0, 0]].forEach(([x, y], i) => tl.to("#root .shk", { x: x * k, y: y * k, duration: .045, ease: "none", ...IR }, t + i * .045));
  S.draw = (sel, t, d = .4) => { cue('draw', t);  document.querySelectorAll(sel).forEach((p, i) => { const L = p.getTotalLength(); gsap.set(p, { strokeDasharray: L + 2, strokeDashoffset: L + 2 }); gsap.set(p, { autoAlpha: 0 }); tl.set(p, { autoAlpha: 1 }, t + i * .1); tl.to(p, { strokeDashoffset: 0, duration: d, ease: "power2.out", ...IR }, t + i * .1); }); };
  S.count = (sel, a, b, t, d, f) => { const e = document.querySelector(sel), o = { v: a }; e.textContent = f(a); tl.fromTo(o, { v: a }, { v: b, duration: d, ease: "power2.out", ...IR, onUpdate: () => e.textContent = f(o.v) }, t); };
  S.to = (sel, t, v) => tl.to(sel, { duration: .4, ease: "power2.inOut", ...v, ...IR }, t);

  const mini = (c, icon, n) => `<svg viewBox="0 0 150 92" width="150" height="92"><path d="M4 16h48l12 12h82v60H4z" fill="${c}" stroke="#1d1a16" stroke-width="5"/><text x="48" y="74" font-weight="900" font-size="38" fill="#fff" text-anchor="middle">${n}</text><g class="mk${n}">${icon}</g></svg>`;
  function voter() {
    return `<svg viewBox="0 0 400 640" width="400" height="640"><g id="vb" stroke="#1d1a16" stroke-width="8" stroke-linejoin="round" stroke-linecap="round">
    <path d="M40 640V500q0-92 104-112h112q104 20 104 112v140z" fill="#F5B82E" stroke="#FBF6EA" stroke-width="34"/><path d="M200 66c-96 0-134 66-128 150 4 104 58 178 128 178s124-74 128-178c6-84-32-150-128-150z" fill="#fff" stroke="#FBF6EA" stroke-width="42"/>
    <path d="M40 640V500q0-92 104-112h112q104 20 104 112v140z" fill="#F5B82E"/><path d="M150 380v36q50 44 100 0v-36z" fill="#B97A4B"/><path d="M150 392l50 60-44 30-32-84zM250 392l-50 60 44 30 32-84z" fill="#FBF6EA"/>
    <path d="M200 74c-84 0-122 56-118 140 4 100 52 170 118 170s114-70 118-170c4-84-34-140-118-140z" fill="#C98A58"/><path d="M80 226c-26-6-32 44-4 56M320 226c26-6 32 44 4 56" fill="#C98A58"/>
    <path d="M78 214C60 92 130 44 214 50c92 4 124 70 108 164-10-44-26-66-44-78-50 22-124 20-160-4-20 20-32 42-40 82z" fill="#1d1a16"/>
    <g class="eyes"><ellipse cx="152" cy="226" rx="30" ry="32" fill="#fff"/><ellipse cx="248" cy="226" rx="30" ry="32" fill="#fff"/><circle cx="158" cy="228" r="11" fill="#1d1a16"/><circle cx="254" cy="228" r="11" fill="#1d1a16"/></g>
    <path class="brow" d="M118 178q32-22 62-6M220 172q32-16 62 6" fill="none" stroke-width="13"/><path d="M200 236q-20 44 6 48" fill="none"/><path d="M146 312q54-34 108 0-54-10-108 0z" fill="#1d1a16"/>
    <ellipse id="vm" cx="200" cy="336" rx="30" ry="20" fill="#7a1f1a" stroke-width="6"/>
    <path d="M168 470l-14 74M232 470l14 74" stroke="#E0432A" stroke-width="9"/><rect x="122" y="540" width="156" height="100" rx="8" fill="#FBF6EA"/><rect x="136" y="556" width="44" height="54" fill="#1E5AA8" stroke="none"/><path d="M194 566h66M194 588h66M194 610h44" stroke-width="7"/></g></svg>`;
  }
  const minis = []; S.miniOn = (n, t) => minis.push([n, t]);
  S.done = () => {
    cam.classList.add("camw");
    const w1 = mk("shk", "", root, "position:absolute;inset:0"); w1.appendChild(cam);
    // red thread from pin to pin
    const pin = id => { const s = ST[id], a = s.r * Math.PI / 180, dx = 0, dy = id === 'sadan' ? -800 : -700; return [s.x + 540 + dx * Math.cos(a) - dy * Math.sin(a), s.y + 620 + dx * Math.sin(a) + dy * Math.cos(a)]; };
    keys.sort((a, b) => a.t - b.t);
    gsap.set(world, { x: -keys[0].x, y: -keys[0].y }); gsap.set(cam, { scale: keys[0].z, rotation: keys[0].r });
    gsap.set(ST[keys[0].id].el, { visibility: "visible" });
    let svg = ""; const seg = [];
    keys.forEach((k, i) => {
      const nx = keys[i + 1], end = nx ? nx.t : S.DUR;
      if (i) {
        const p = keys[i - 1], far = p.id !== k.id;
        tl.to(world, { x: -k.x, y: -k.y, duration: k.d, ease: far ? "power3.inOut" : "power2.inOut", ...IR }, k.t);
        tl.to(cam, { rotation: k.r, duration: k.d, ease: "power2.inOut", ...IR }, k.t);
        if (far) {
          sfx.push(['go', k.t + .08]);
          tl.to(cam, { scale: .52, duration: k.d * .48, ease: "power2.in", ...IR }, k.t); tl.to(cam, { scale: k.z, duration: k.d * .52, ease: "power3.out", ...IR }, k.t + k.d * .48);
          tl.set(ST[k.id].el, { visibility: "visible" }, Math.max(0, k.t - .02)); tl.set(ST[p.id].el, { visibility: "hidden" }, k.t + k.d);
          const a = pin(p.id), b = pin(k.id), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2 + 130; svg += `<path class="thr" d="M${a}Q${mx} ${my} ${b}"/><circle cx="${a[0]}" cy="${a[1]}" r="24"/><circle cx="${b[0]}" cy="${b[1]}" r="24"/>`; seg.push(k);
        } else tl.to(cam, { scale: k.z, duration: k.d, ease: "power2.inOut", ...IR }, k.t);
      }
      const s0 = i ? k.t + k.d : 0; if (end - s0 > .3) tl.to(cam, { scale: k.z * 1.045, duration: end - s0 - .02, ease: "none", ...IR }, s0 + .01);
    });
    thread.setAttribute("width", 10); thread.setAttribute("height", 10); thread.style.cssText = "position:absolute;left:0;top:0"; thread.innerHTML = `<g fill="#E0432A" stroke="#7d1c10" stroke-width="5">${svg}</g>`; world.appendChild(thread);
    thread.querySelectorAll(".thr").forEach((p, i) => { p.setAttribute("fill", "none"); p.setAttribute("stroke", "#D6301A"); p.setAttribute("stroke-width", 11); const L = p.getTotalLength(); gsap.set(p, { strokeDasharray: L + 4, strokeDashoffset: L + 4 }); tl.to(p, { strokeDashoffset: 0, duration: seg[i].d * .9, ease: "power2.inOut", ...IR }, seg[i].t); });
    // HUD
    const hud = mk("hud", S.hudMinis || `<div class="brand"><i></i>TREND <b>TOPIC</b></div><div class="mini" style="left:730px">${mini(C.grn, `<path d="M96 60l14 16 26-34" fill="none" stroke="#fff" stroke-width="11"/>`, 1)}</div><div class="mini" style="left:896px">${mini(C.blu, `<text x="112" y="76" font-weight="900" font-size="46" fill="#fff" text-anchor="middle">?</text>`, 2)}</div>`);
    gsap.set(S.hudMinis ? ".mk1,.mk2,.mk3" : ".mk1,.mk2", { autoAlpha: 0 });
    minis.forEach(([n, t]) => { tl.to(".mk" + n, { autoAlpha: 1, duration: .1, ...IR }, t); tl.to(`.mini:nth-child(${n + 1})`, { scale: 1.3, duration: .16, yoyo: true, repeat: 1, ...IR }, t); });
    // captions + voter
    const vt = mk("", voter()); vt.id = "voter"; const vm = document.getElementById("vm"); gsap.set(vm, { transformOrigin: "50% 50%", scaleY: .15 }); gsap.set(".eyes", { transformOrigin: "50% 50%" });
    T.lines.forEach((l, li) => {
      const nv = T.lines[li + 1] && T.lines[li + 1].who === 'v';
      if (l.who === "v") {
        const b = mk("bub", "<small>आम वोटर</small>" + l.words.map(w => `<span>${w[0]}</span>`).join(""));
        tl.fromTo(vt, { autoAlpha: 0, y: 640, rotation: 8 }, { autoAlpha: 1, y: 0, rotation: 0, duration: .3, ease: "back.out(1.5)", ...IR }, l.start - .12);
        sfx.push(['bub', l.start - .06]); tl.fromTo(b, { autoAlpha: 0, scale: .5, transformOrigin: "0% 40%" }, { autoAlpha: 1, scale: 1, duration: .22, ease: "back.out(1.8)", ...IR }, l.start - .04);
        l.words.forEach((w, i) => { const s = b.querySelectorAll("span")[i]; gsap.set(s, { opacity: .16 }); tl.to(s, { opacity: 1, duration: .08, ...IR }, w[1]); });
        l.amp.forEach((a, i) => tl.set(vm, { scaleY: .12 + a * 1.25, scaleX: 1.08 - a * .3 }, l.start + i / 15)); tl.set(vm, { scaleY: .15, scaleX: 1 }, l.end);
        tl.to("#vb", { rotation: 2.5, transformOrigin: "50% 100%", duration: (l.end - l.start) / 4, yoyo: true, repeat: 3, ease: "sine.inOut", ...IR }, l.start);
        tl.to(".eyes", { scaleY: .1, duration: .06, yoyo: true, repeat: 1, ...IR }, (l.start + l.end) / 2); tl.to(".brow", { y: -12, duration: .2, ...IR }, l.start); tl.to(".brow", { y: 0, duration: .2, ...IR }, l.end);
        tl.to(b, { autoAlpha: 0, scale: .8, duration: .14, ...IR }, l.end + .1); tl.to(vt, { autoAlpha: 0, y: 640, duration: .24, ease: "power2.in", ...IR }, l.end + .1); return;
      }
      const ch = []; let cur = [], n = 0;
      l.words.forEach((w, i) => { cur.push(w); n += w[0].length + 1; const nxt = l.words[i + 1]; if (/[।!?…]$|\.\.\.$/.test(w[0]) || (/,$/.test(w[0]) && n > 11) || (nxt && n + nxt[0].length > 25) || !nxt) { ch.push(cur); cur = []; n = 0; } });
      ch.forEach((c, i) => {
        const e = i < ch.length - 1 ? ch[i + 1][0][1] : l.end + (nv ? 0 : .12), w = mk("capw", `<div class="cap">${c.map(x => `<span>${x[0].replace(/,$|\.\.\.$/, "")}</span>`).join("")}</div>`), sp = w.querySelectorAll("span"), s0 = i ? c[0][1] : l.start;
        tl.set(w, { autoAlpha: 1 }, s0); tl.fromTo(w.firstChild, { scale: .9 }, { scale: 1, duration: .13, ease: "back.out(2.5)", ...IR }, s0); tl.set(w, { autoAlpha: 0 }, e);
        c.forEach((x, j) => { tl.set(sp[j], { color: C.yel }, Math.max(s0, x[1])); if (j < c.length - 1) tl.set(sp[j], { color: "#fff" }, Math.max(s0 + .01, c[j + 1][1])); });
      });
    });
    const pr = mk("prog"); tl.fromTo(pr, { scaleX: 0 }, { scaleX: 1, duration: S.DUR, ease: "none", ...IR }, 0);
    tl.set({}, {}, S.DUR);
  };
  S.ready = () => { window.__timelines = window.__timelines || {}; window.__timelines.main = tl; tl.seek(.001); tl.seek(0); };
  window.CF = S;
})();
