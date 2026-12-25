"""who owns which ink: every letter, arrow, underline, box, tape and picture is painted in the code colour of the text line it belongs to,
then bent by exactly the same hand tremor and paper warp as the real page.
owners.py pages... -> work/pages/ownNN.npz: ink, fill (code of every pixel, 0 = nothing) + codes [[unit | [table rows] | null = always visible, line | -1 = by height]]"""
import sys, io, json, os, numpy as np, cv2
import layers as L
from layers import build, Image, sync_playwright, UNITS_JS, OUT, SZ
W, H = 3200, 1800
def patched(js):
    def r(a, b):
        nonlocal js; assert js.count(a) == 1, (js.count(a), a); js = js.replace(a, b)
    r("p.appendChild(e);return e}", "p.appendChild(e);e.__o=window.CUR;return e}")
    r("const Q=(q,fn)=>document.querySelectorAll(q).forEach(e=>fn(e,rect(e)));", "const Q=(q,fn)=>document.querySelectorAll(q).forEach(e=>{window.CUR={e};fn(e,rect(e));window.CUR=null});")
    r("if(h){h.x2=", "if(h){h.x2=") ; r("x2:r.x+r.w,y:r.y,h:r.h})});for(const k in m)m[k].forEach(fn)};", "x2:r.x+r.w,y:r.y,h:r.h,w})});for(const k in m)m[k].forEach(z=>{window.CUR={e:z.w};fn(z);window.CUR=null})};")
    r("if(e.tHead){const P=", "window.CUR={e:trs[0]};if(e.tHead){const P=")
    r("trs.forEach((t,i)=>{const q=rect(t);ink(", "trs.forEach((t,i)=>{window.CUR={e:trs[Math.max(0,i-1)]};const q=rect(t);ink(")
    r("ink(line(r.x-3,r.y+r.h,r.x+r.w+3,r.y+r.h,1),'#2a3160',2.6);", "window.CUR={e:trs[trs.length-1]};ink(line(r.x-3,r.y+r.h,r.x+r.w+3,r.y+r.h,1),'#2a3160',2.6);window.CUR={tab:e};")
    r("N[n.dataset.id]=r;", "N[n.dataset.id]=r;window.CUR={e:n};")
    r("JSON.parse(e.dataset.e).forEach(([a,b,l])=>{", "JSON.parse(e.dataset.e).forEach(([a,b,l])=>{window.CUR={flow:e,ab:[a,b]};")
    r("i.className='pic';", "i.className='pic';i.__o={e};")
    return js
UJS = UNITS_JS.replace("const U=[];const add=(id,kind,e,x={})=>U.push(", "const U=[];window.__E=[];const add=(id,kind,e,x={})=>window.__E.push({id,kind,e})&&U.push("); assert '__E.push' in UJS
PAINT = r'''(extra)=>{
const rc=e=>{const b=e.getBoundingClientRect();return[b.left,b.top,b.width,b.height]};
const codes=[null],col=k=>{const q=[k%6,(k/6|0)%6,(k/36|0)%6].map(v=>v*51);return`rgb(${q})`};const code=(u,l)=>{codes.push([u,l]);return codes.length-1};
const dye=(z,k)=>{z.style.setProperty('color',col(k),'important');z.style.setProperty('-webkit-text-stroke-color',col(k),'important')};
const ST=code(null,0);document.querySelectorAll('#dom,#dom *').forEach(z=>dye(z,ST));
const E=window.__E,byLine=new Set(['li','p','q','a','note','h']);
E.forEach(u=>{u.any=code(u.id,-1);u.k=[];[u.e,...u.e.querySelectorAll('*')].forEach(z=>{dye(z,u.any);z.__u=z.__u&&z.__u.e!==u.e&&u.e.contains(z.__u.e)?z.__u:u});
  if(byLine.has(u.kind)){const m=[];u.e.querySelectorAll('.w').forEach(w=>{const r=rc(w),c=r[1]+r[3]/2;let g=m.find(z=>Math.abs(z.c-c)<15);if(!g){g={c,w:[]};m.push(g)}g.w.push(w)});
    m.sort((a,b)=>a.c-b.c).forEach((g,j)=>{const k=code(u.id,j);u.k.push(k);g.w.forEach(w=>[w,...w.querySelectorAll('*')].forEach(z=>{dye(z,k);z.__k=k}))});
    u.e.querySelectorAll('.num').forEach(z=>{if(u.k.length)[z,...z.querySelectorAll('*')].forEach(y=>{dye(y,u.k[0]);y.__k=u.k[0]})})}
  if(u.kind=='flow'){const ns=[...u.e.querySelectorAll('.node')].map(n=>({n,r:rc(n)})).sort((a,b)=>a.r[1]-b.r[1]);let row=-1,bot=-1e9;u.row={};
    ns.forEach(o=>{if(row>=0&&o.r[1]<bot-8)bot=Math.max(bot,o.r[1]+o.r[3]);else{row++;bot=o.r[1]+o.r[3];u.k.push(code(u.id,row))}u.row[o.n.dataset.id]=row;[o.n,...o.n.querySelectorAll('*')].forEach(z=>{dye(z,u.k[row]);z.__k=u.k[row]})});
    u.e.querySelectorAll('.lab').forEach(t=>{const j=Math.max(...t.dataset.k.split('-').map(a=>u.row[a]??0));[t,...t.querySelectorAll('*')].forEach(z=>dye(z,u.k[j]))})}});
const X=extra.map(x=>({...x,k:code(x.id,-1)}));   // cards drawn on the page itself
const card=(b)=>{let best=null,bd=1e9;for(const x of X){const[a,c,w,h]=x.box,m=30;const inside=b[0]>=a-m&&b[1]>=c-m&&b[0]+b[2]<=a+w+m&&b[1]+b[3]<=c+h+m;
    const y0=Math.min(c+h,x.cy??0),y1=Math.max(c,x.cy??0);const link=x.cx!=null&&Math.abs(b[0]+b[2]/2-x.cx)<16&&b[2]<40&&b[1]>=y0-20&&b[1]+b[3]<=y1+20&&Math.abs(b[1]+b[3]/2-x.cy)>40;
    if(inside||link){const d=Math.hypot(b[0]+b[2]/2-a-w/2,b[1]+b[3]/2-c-h/2);if(d<bd){bd=d;best=x}}}return best};
if(X.length){
  X.forEach(x=>{x.w=[];x.lines=[]});document.querySelectorAll('#dom .w,#dom .num,#dom .wx').forEach(w=>{if(w.__u)return;const x=card(rc(w));if(x)x.w.push(w)});
  X.forEach(x=>{const all=(w,k)=>[w,...w.querySelectorAll('*')].forEach(z=>dye(z,k));x.w.forEach(w=>all(w,x.k));if(x.kind!='card')return;const m=[];
    x.w.forEach(w=>{const r=rc(w),c=r[1]+r[3]/2;let g=m.find(z=>Math.abs(z.c-c)<15);if(!g){g={c,w:[],b:[1e9,1e9,0,0],n:0};m.push(g)}g.w.push(w);g.n+=w.textContent.length;g.b=[Math.min(g.b[0],r[0]),Math.min(g.b[1],r[1]),Math.max(g.b[2],r[0]+r[2]),Math.max(g.b[3],r[1]+r[3])]});
    m.sort((a,b)=>a.c-b.c).forEach((g,j)=>{const k=code(x.id,j);g.w.forEach(w=>all(w,k));x.lines.push([g.b[0],g.b[1],g.b[2]-g.b[0],g.b[3]-g.b[1],g.n])})})}
window.__L=Object.fromEntries(X.map(x=>[x.id,x.lines]));
const tabs=new Map();
const who=(o,box)=>{if(o&&o.flow){const u=o.flow.__u||E.find(u=>u.e.contains(o.flow));return u&&u.row?u.k[Math.max(...o.ab.map(a=>u.row[a]??0))]:u?u.any:ST}
  if(o&&o.tab){if(!tabs.has(o.tab)){const ids=[...o.tab.rows].map(r=>E.find(u=>u.e===r)).filter(Boolean).map(u=>u.id);tabs.set(o.tab,ids.length?code(ids,-1):ST)}return tabs.get(o.tab)}
  if(o&&o.e){if(o.e.__k)return o.e.__k;const u=o.e.__u;if(u){if(o.e.classList.contains('mk')&&u.k.length)return u.k[0];if(u.kind=='h'&&u.k.length)return u.k[0];return u.any}}
  const x=X.length&&card(box);return x?x.k:ST};
document.querySelectorAll('#ink *,#fill *,#fill2 *').forEach(p=>{if(p.closest('defs,clipPath,linearGradient')||p.tagName=='clipPath')return;const b=p.getBBox();const k=who(p.__o,[b.x,b.y,b.width,b.height]);
  if(p.getAttribute('fill')&&p.getAttribute('fill')!='none')p.setAttribute('fill',col(k));if(p.getAttribute('stroke')&&p.getAttribute('stroke')!='none')p.setAttribute('stroke',col(k))});
document.querySelectorAll('.pic').forEach(i=>{const k=who(i.__o,rc(i));const d=document.createElement('div');d.className='pic';d.style.cssText=i.style.cssText+`;background:${col(k)};mix-blend-mode:normal`;i.replaceWith(d)});
return codes}'''
def decode(im, n):
    """screenshot -> code of every pixel (0 where empty or mixed)"""
    al = im[..., 3]; q = np.round(im[..., :3] / 51.).astype(np.int32); res = np.abs(im[..., :3].astype(np.int32) - q * 51).max(2); k = q[..., 0] + 6 * q[..., 1] + 36 * q[..., 2]
    return np.where((al > 105) & (res <= 5) & (k > 0) & (k < n), k, 0).astype(np.uint8)
def main():
    want = [int(a) for a in sys.argv[1:]]; anchors = {p['anchor']: i for i, p in enumerate(build.PAGES, 1) if p.get('anchor')}; js = patched(open(os.path.join(build.here, 'page.js')).read()); tmp = f'_own{os.getpid()}.html'
    rec = []; noise = build.noise
    def spy(*a, **k): r = noise(*a, **k); rec.append(r); return r
    build.noise = spy
    with sync_playwright() as pw:
        br = pw.chromium.launch(); pg = br.new_page(viewport=dict(width=1600, height=900), device_scale_factor=2)
        for i in want:
            p = build.PAGES[i - 1]; open(tmp, 'w').write(build.render_page(p, i, anchors)); pg.goto(f'file://{build.PROJECT}/{tmp}')
            pg.evaluate("Promise.all(['400 20px Kal','700 20px Kal','400 20px Four','700 20px Four'].map(f=>document.fonts.load(f,'कa14')))"); pg.evaluate(js); pg.wait_for_function("[...document.images].every(i=>i.complete)")
            pg.evaluate(L.LOOSE); pg.evaluate(UJS); codes = pg.evaluate(PAINT, L.extra(p)); lines = pg.evaluate('window.__L'); assert len(codes) < 215, len(codes)
            shot = lambda cls: (pg.evaluate(f"document.body.className='{cls}'"), np.array(Image.open(io.BytesIO(pg.screenshot(omit_background=True))).convert('RGBA')))[1]
            ink = decode(shot('L-ink'), len(codes)); pg.evaluate("document.querySelectorAll('#dom .w,#dom .w *,#dom .wx').forEach(z=>{z.style.setProperty('color','transparent','important');z.style.setProperty('-webkit-text-stroke-color','transparent','important')})"); fil = decode(shot('L-fill nor'), len(codes))
            rec.clear(); e = np.zeros((H, W, 4), np.uint8); build.realism(np.full((H, W, 3), 255, np.uint8), np.ones((H, W, 3), np.float32), e, 1000 + i); n = rec
            dx, dy = n[0] * 1.15 + n[1] * .42, n[2] * 1.25 + n[3] * .42; wx, wy = n[-2] * 2.2, n[-1] * 2.6; X, Y = build.XX, build.YY; out = {}
            for nm, m, f in (('ink', ink, 1), ('fill', fil, 1.3)):
                m = cv2.remap(m, X + dx * f, Y + dy * f, cv2.INTER_NEAREST); m = cv2.remap(m, X + wx, Y + wy, cv2.INTER_NEAREST); out[nm] = cv2.resize(m, SZ, interpolation=cv2.INTER_NEAREST)
            np.savez_compressed(OUT / f'own{i:02d}.npz', codes=json.dumps(codes), lines=json.dumps(lines), **out); print(i, len(codes), 'codes', flush=True)
        br.close(); os.remove(tmp)
if __name__ == '__main__': main()
