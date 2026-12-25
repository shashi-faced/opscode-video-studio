"""notes page -> 3 paper layers (blank / fill / final) + writing order of every block.  usage: layers.py [--units] pages..."""
import sys, os, io, json, pathlib
import numpy as np, cv2
from PIL import Image
HERE = pathlib.Path(__file__).resolve().parent; sys.path.insert(0, str(HERE)); sys.dont_write_bytecode = True
import vconf
import build                                     # changes cwd to the project folder
build.PAGES[:] = vconf.PAGES
from playwright.sync_api import sync_playwright
OUT = vconf.ROOT / 'work/pages'; OUT.mkdir(parents=True, exist_ok=True); SZ = (2880, 1620)
UNITS_JS = r'''()=>{
const rc=e=>{const b=e.getBoundingClientRect();return[b.left,b.top,b.width,b.height]};
const lines=(e)=>{const m=[];e.querySelectorAll('.w').forEach(w=>{const r=rc(w),c=r[1]+r[3]/2;let g=m.find(z=>Math.abs(z.c-c)<15);if(!g){g={c,x1:1e9,x2:0,y1:1e9,y2:0,t:[]};m.push(g)}
  g.x1=Math.min(g.x1,r[0]);g.x2=Math.max(g.x2,r[0]+r[2]);g.y1=Math.min(g.y1,r[1]);g.y2=Math.max(g.y2,r[1]+r[3]);g.t.push(w.textContent)});
  return m.sort((a,b)=>a.c-b.c).map(g=>[g.x1,g.y1,g.x2-g.x1,g.y2-g.y1,g.t.join(' ')])};
const U=[];const add=(id,kind,e,x={})=>U.push({id,kind,box:rc(e),lines:lines(e),...x});
const cols=[...document.querySelectorAll('.col')];
cols.forEach((c,ci)=>{const P='LRF'[ci],cr=rc(c);let n=0;const nx=()=>P+(++n);
  if(ci==2){const h=document.querySelector('[data-pill]');add('F0','h',h,{col:[606,0,470]})}
  [...c.children].forEach(b=>{const o={col:cr};
    if(b.classList.contains('q')){add(nx(),'q',b,{...o,qt:lines(b.querySelector('.qt')),ops:[...b.querySelectorAll('.op>div')].map(d=>{const l=lines(d);const x1=Math.min(...l.map(z=>z[0])),y1=Math.min(...l.map(z=>z[1])),x2=Math.max(...l.map(z=>z[0]+z[2])),y2=Math.max(...l.map(z=>z[1]+z[3]));return[x1,y1,x2-x1,y2-y1]})})}
    else if(b.classList.contains('li'))add(nx(),'li',b,o);
    else if(b.classList.contains('h'))add(nx(),'h',b.querySelector('.pill'),o);
    else if(b.querySelector(':scope>.li'))[...b.children].forEach(l=>add(nx(),'li',l,o));
    else if(b.classList.contains('note')||b.classList.contains('trick')||b.classList.contains('box'))add(nx(),'note',b,o);
    else if(b.classList.contains('imgb'))add(nx(),'img',b,o);
    else if(b.classList.contains('flow')){const ns=[...b.querySelectorAll('.node')].map(z=>rc(z));add(nx(),'flow',b,{...o,nodes:ns})}
    else if(b.querySelector('table'))[...b.querySelector('table').rows].forEach((r,i)=>{if(i==0)add(P+(n+1)+'h','row',r,o);else add(nx(),'row',r,o)});
    else add(nx(),b.classList.contains('a')?'a':'p',b,o)})});
if(!cols.length)document.querySelectorAll('table').forEach(t=>[...t.rows].forEach((r,i)=>add(i?'I'+i:'I0','row',r,{col:rc(t)})));
const T=document.querySelector('#ttl')||document.querySelector('.fit')||document.querySelector('.ttl');if(T)add('T','title',T);
return U}'''
LOOSE = r'''()=>{const d=document.querySelector('#dom'),T=[],out=[];if(!d)return out;const tw=document.createTreeWalker(d,4);while(tw.nextNode())T.push(tw.currentNode);
T.forEach(n=>{const e=n.parentElement;if(!n.textContent.trim()||e.closest('.w,.num,style,script'))return;const s=document.createElement('span');s.className='wx';n.replaceWith(s);s.append(n);const b=s.getBoundingClientRect();out.push([n.textContent.trim(),e.className||e.tagName,Math.round(b.left),Math.round(b.top)])});
const c=document.createElement('style');c.textContent='body.L-fill .wx{color:transparent!important;-webkit-text-stroke-color:transparent!important}';document.head.append(c);return out}'''    # punctuation outside the word spans is writing too, not paper
def extra(p):
    """units of the card style pages (same geometry as build.py)"""
    U = []
    if p['type'] == 'timeline':
        for i in range(len(p['items'])):
            x = 190 + i * 153; w = 290; bx = min(max(40, x - w / 2), 1560 - w); by = 150 if i % 2 == 0 else 632
            U.append(dict(id=f'I{i+1}', kind='card', box=[bx, by, w, 200], cx=x, cy=480 + (26 if i % 2 else -26)))
    if p['type'] in ('tricks', 'final'):
        for i in range(len(p['items'])): U.append(dict(id=f'I{i+1}', kind='card', box=[62 + (i % 3) * 506, 128 + (i // 3) * 244, 470, 206]))
    if p['type'] == 'index':
        for i in range(len(p['items'])):
            c, r = (0, i) if i < 7 else (1, i - 7); U.append(dict(id=f'I{i+1}', kind='idx', box=[70 + c * 770, 118 + r * 98, 710, 80]))
        U.append(dict(id=f"I{len(p['items'])+1}", kind='card', box=[852, 738, 668, 116]))
    return [dict(u, lines=[], col=u['box']) for u in U]

def main():
    only_units = '--units' in sys.argv; want = [int(a) for a in sys.argv[1:] if a.isdigit()] or range(1, len(build.PAGES) + 1)
    anchors = {p['anchor']: i for i, p in enumerate(build.PAGES, 1) if p.get('anchor')}; js = open(os.path.join(build.here, 'page.js')).read(); tmp = f'_vid{os.getpid()}.html'
    with sync_playwright() as pw:
        br = pw.chromium.launch(); pg = br.new_page(viewport=dict(width=1600, height=900), device_scale_factor=2)
        for i in want:
            p = build.PAGES[i - 1]; open(tmp, 'w').write(build.render_page(p, i, anchors)); pg.goto(f'file://{build.PROJECT}/{tmp}')
            pg.evaluate("Promise.all(['400 20px Kal','700 20px Kal','400 20px Four','700 20px Four'].map(f=>document.fonts.load(f,'कa14')))")
            pg.evaluate(js); pg.wait_for_function("[...document.images].every(i=>i.complete)")
            if p['type'] == 'index': pg.evaluate(LOOSE)
            U = pg.evaluate(UNITS_JS) + extra(p); (OUT / f'u{i:02d}.json').write_text(json.dumps(dict(page=i, type=p['type'], units=U), ensure_ascii=False))
            if only_units: continue
            shot = lambda cls: (pg.evaluate(f"document.body.className='{cls}'"), np.array(Image.open(io.BytesIO(pg.screenshot(omit_background=True))).convert('RGBA')))[1]
            def flat(cls): f = shot(cls).astype(np.float32); al = f[..., 3:] / 255; return f[..., :3] * al + 255 * (1 - al)
            f0 = flat('L-fill nor'); rl = np.clip(flat('L-fill') / np.maximum(f0, 1), 0, 1); ink = shot('L-ink')
            pg.add_style_tag(content='body.only #fill,body.only #fill2,body.only #ink,body.only .pic,body.only #dom{display:none!important}'); full = np.clip(flat('only') / 255, 0, 1)   # ruled lines without anything on top
            for nm, a, b, rl_ in (('final', f0.astype(np.uint8), ink, rl), ('fill', f0.astype(np.uint8), ink * 0, rl), ('blank', np.full_like(f0, 255, np.uint8), ink * 0, full)):
                if '--blank' in sys.argv and nm != 'blank': continue
                o, _ = build.realism(a, rl_, b, 1000 + i); o = cv2.resize(o, SZ, interpolation=cv2.INTER_AREA)
                Image.fromarray(o).save(OUT / f'{nm}{i:02d}.jpg', quality=95, subsampling=0)
            print(i, len(U), flush=True)
        br.close(); os.remove(tmp)
if __name__ == '__main__': main()
