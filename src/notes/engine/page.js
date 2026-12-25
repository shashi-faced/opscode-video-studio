// draws every hand-made shape after the text has been laid out
(function(){
const seed=+document.body.dataset.seed||1; let s=seed*7919+13;
const R=()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const G=()=>{let u=0;for(let i=0;i<4;i++)u+=R();return (u-2)*1.0};
const NS='http://www.w3.org/2000/svg';
const inkL=document.getElementById('ink'),fill1=document.getElementById('fill'),fill2=document.getElementById('fill2');let fillL=fill1;
const C={pink:['#ffb0dc','#c9207f'],yellow:['#ffe06a','#b97a00'],cyan:['#a3ebf8','#0a7f9f'],green:['#c3f0ae','#2c8635'],orange:['#ffcd9c','#d0650f'],violet:['#d8c4ff','#6b3bbd']};
const el=(p,n,a)=>{const e=document.createElementNS(NS,n);for(const k in a)e.setAttribute(k,a[k]);p.appendChild(e);return e};
const ink=(d,c='#14141c',w=2.6,o=1,x={})=>el(inkL,'path',{d,stroke:c,'stroke-width':w,fill:'none','stroke-linecap':'round','stroke-linejoin':'round',opacity:o,...x});
const paint=(d,c,o=1,x={})=>el(fillL,'path',{d,fill:c,opacity:o,...x});
const mark=(d,c,w,o=.5)=>el(fillL,'path',{d,fill:'none',stroke:c,'stroke-width':w,opacity:o,'stroke-linecap':'round','stroke-linejoin':'round'});
const f=n=>n.toFixed(1);
function smooth(p,close){ // catmull-rom
  let d=`M${f(p[0][0])} ${f(p[0][1])}`;const n=p.length;
  for(let i=0;i<n-(close?0:1);i++){const g=k=>close?p[(k+n)%n]:p[Math.max(0,Math.min(n-1,k))];
    const a=g(i-1),b=g(i),c=g(i+1),e=g(i+2);
    d+=`C${f(b[0]+(c[0]-a[0])/6)} ${f(b[1]+(c[1]-a[1])/6)} ${f(c[0]-(e[0]-b[0])/6)} ${f(c[1]-(e[1]-b[1])/6)} ${f(c[0])} ${f(c[1])}`}
  return d}
function line(x1,y1,x2,y2,a=1.1){const L=Math.hypot(x2-x1,y2-y1),n=Math.max(2,Math.round(L/55)),p=[];
  const bow=G()*a*1.2;for(let i=0;i<=n;i++){const t=i/n;p.push([x1+(x2-x1)*t+G()*a*.6,y1+(y2-y1)*t+G()*a*.7+Math.sin(t*Math.PI)*bow])}return smooth(p)}
function rrPts(x,y,w,h,r,amp=1.6){ // rounded rect outline sampled + low freq wobble
  r=Math.min(r,h/2,w/2);const P=[];const seg=[];const add=(fx,L)=>{const n=Math.max(2,Math.round(L/22));for(let i=0;i<n;i++)P.push(fx(i/n))};
  add(t=>[x+r+(w-2*r)*t,y],w-2*r);add(t=>[x+w-r+r*Math.sin(t*Math.PI/2),y+r-r*Math.cos(t*Math.PI/2)],r*1.57);
  add(t=>[x+w,y+r+(h-2*r)*t],Math.max(1,h-2*r));add(t=>[x+w-r+r*Math.cos(t*Math.PI/2),y+h-r+r*Math.sin(t*Math.PI/2)],r*1.57);
  add(t=>[x+w-r-(w-2*r)*t,y+h],w-2*r);add(t=>[x+r-r*Math.sin(t*Math.PI/2),y+h-r+r*Math.cos(t*Math.PI/2)],r*1.57);
  add(t=>[x,y+h-r-(h-2*r)*t],Math.max(1,h-2*r));add(t=>[x+r-r*Math.cos(t*Math.PI/2),y+r-r*Math.sin(t*Math.PI/2)],r*1.57);
  const a=R()*6,b=R()*6,n=P.length;return P.map((q,i)=>{const t=i/n*6.283;return[q[0]+amp*(Math.sin(2*t+a)+.5*Math.sin(5*t+b)),q[1]+amp*(Math.cos(3*t+b)+.4*Math.sin(7*t+a))]})}
function closed(P){const k=Math.floor(R()*P.length*.3);const Q=[...P.slice(k),...P.slice(0,k+3)].map(q=>[...q]);const n=Q.length;Q[n-1][0]+=G()*3;Q[n-1][1]+=2+G()*2;return smooth(Q)}
function markerFill(P,x,y,w,h,c){paint(smooth(P,true)+'Z',c,.82);
  const id='c'+(Math.random()*1e9|0);const cp=el(fillL,'clipPath',{id});el(cp,'path',{d:smooth(P,true)+'Z'});
  const n=Math.max(2,Math.round(h/17));for(let i=0;i<n;i++){const yy=y+h*(i+.5)/n;const e=mark(line(x+3,yy+G()*2,x+w-3-R()*w*.06,yy+G()*2.5,1.5),c,h/n*1.25,.42);e.setAttribute('clip-path',`url(#${id})`)}}
const rect=e=>{const b=e.getBoundingClientRect();return{x:b.left,y:b.top,w:b.width,h:b.height}};
function pill(r,col,rad=99){const P=rrPts(r.x,r.y,r.w,r.h,rad,1.4);markerFill(P,r.x,r.y,r.w,r.h,C[col][0]);ink(closed(P),C[col][1],2.7)}
function cloud(r,col){ // scalloped edge
  const n=Math.round(r.w/24),m=Math.max(2,Math.round(r.h/24));let pts=[];const {x,y,w,h}=r;
  for(let i=0;i<n;i++)pts.push([x+w*i/n,y]);for(let i=0;i<m;i++)pts.push([x+w,y+h*i/m]);for(let i=0;i<n;i++)pts.push([x+w-w*i/n,y+h]);for(let i=0;i<m;i++)pts.push([x,y+h-h*i/m]);
  let d=`M${pts[0]}`;pts.push(pts[0]);for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);d+=`A${f(l*.56)} ${f(l*.56)} 0 0 1 ${f(b[0]+G()*.8)} ${f(b[1]+G()*.8)}`}
  paint(d,C[col][0],.85);ink(d,C[col][1],2.6)}
function arrow(x1,y1,x2,y2,c='#d3121d',w=3,hd=9,a=1){ink(line(x1,y1,x2,y2,a),c,w);const t=Math.atan2(y2-y1,x2-x1);
  for(const q of[2.55,-2.55])ink(line(x2,y2,x2+Math.cos(t+q)*hd*(1+G()*.12),y2+Math.sin(t+q)*hd*(1+G()*.12),.3),c,w)}
function star(x,y,r,c,fillc){let p=[];for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,q=i%2?r*.44:r;p.push([x+Math.cos(a)*q+G()*.6,y+Math.sin(a)*q+G()*.6])}const d='M'+p.map(q=>f(q[0])+' '+f(q[1])).join('L')+'Z';if(fillc)paint(d,fillc,.95);ink(d,c,2)}
function burst(x,y,dir){for(const[a,l]of[[-.62,46],[0,62],[.62,46]]){const c=Math.cos(a)*dir,q=Math.sin(a);const e=ink(line(x+c*10,y+q*26,x+c*(10+l),y+q*(26+l*.95),.6),'#d81f1f',6)}}
function highlight(r,c='#fff04a'){const y=r.y+r.h*.52;mark(line(r.x-5,y+G()*2,r.x+r.w+6,y+G()*2,1.6),c,r.h*.66,.85);mark(line(r.x+2,y+4,r.x+r.w-4,y+3,1.6),c,r.h*.4,.5)}
function bulb(x,y,k=1){const p=(a)=>a.map(([u,v])=>[x+u*k,y+v*k]);const g=p([[-6,18],[-9,8],[-17,-2],[-17,-16],[-7,-27],[7,-27],[17,-16],[17,-2],[9,8],[6,18]]);
  paint(smooth(g)+'Z','#ffd62e',.95);ink(smooth(g),'#14141c',2.4);for(const v of[20,25])ink(line(x-6*k,y+v*k,x+6*k,y+v*k,.4),'#14141c',2.4);ink(smooth(p([[-5,16],[-5,-2],[0,-8],[5,-2],[5,16]])),'#c26a00',1.8);
  for(const a of[-2.6,-2.1,-1.57,-1.04,-.54]){const c=Math.cos(a),q=Math.sin(a);ink(line(x+c*25*k,y-8*k+q*25*k,x+c*33*k,y-8*k+q*33*k,.3),'#e08a00',2.4)}}
function sticky(r,col,tape=true){const a=(R()-.5)*1.2*Math.PI/180;const cx=r.x+r.w/2,cy=r.y+r.h/2;const rot=(x,y)=>[cx+(x-cx)*Math.cos(a)-(y-cy)*Math.sin(a),cy+(x-cx)*Math.sin(a)+(y-cy)*Math.cos(a)];
  const q=[rot(r.x,r.y),rot(r.x+r.w,r.y),rot(r.x+r.w,r.y+r.h-9),rot(r.x+r.w-14,r.y+r.h),rot(r.x,r.y+r.h)];const d='M'+q.map(p=>p.map(f).join(' ')).join('L')+'Z';
  const L={yellow:'#fff3a0',pink:'#ffd3e8',cyan:'#ccf3fb',green:'#dcf6cd',orange:'#ffe2c4',violet:'#e8dcff'}[col];
  el(fillL,'path',{d,fill:'#3b3550',opacity:.34,transform:'translate(5 7)',filter:'url(#sh)'});paint(d,L,1);
  el(fillL,'path',{d:`M${q[3].map(f).join(' ')}L${f(q[2][0]-15)} ${f(q[2][1]-6)}L${q[2].map(f).join(' ')}Z`,fill:'#0003'});
  if(tape){const t=[rot(cx-52,r.y-13),rot(cx+50,r.y-11),rot(cx+53,r.y+13),rot(cx-50,r.y+12)];paint('M'+t.map(p=>p.map(f).join(' ')).join('L')+'Z','#e7d9a8',.86);
    for(let i=0;i<5;i++){const u=cx-40+i*20;const p1=rot(u,r.y-11),p2=rot(u+5,r.y+11);mark(`M${p1}L${p2}`,'#cdb97a',3,.45)}}}
// ---- parchment scroll ------------------------------------------------
function curl(x,y,w,h,dir){ // rolled end of a banner
  const P=rrPts(x,y,w,h,w/2,1);paint(smooth(P,true)+'Z','#d89f4c');paint(smooth(rrPts(x+w*.16,y+6,w*.5,h-12,w*.3,.6),true)+'Z','#f3cf8f',.85);ink(closed(P),'#4a2a0b',3);
  for(const yy of[y+w*.42,y+h-w*.42]){let p=[];for(let i=0;i<=20;i++){const a=i/20*Math.PI*3.4*dir,q=w*.34*(1-i/23);p.push([x+w/2+Math.cos(a)*q,yy+Math.sin(a)*q*.8])}ink(smooth(p),'#4a2a0b',2.2)}
  for(let i=0;i<9;i++){const yy=y+w*.95+(h-w*1.9)*i/8;ink(line(x+w*.66,yy,x+w*.9,yy+4,.4),'#7a4a16',1.3,.6)}}
function banner(r){const{x,y,w,h}=r,g=el(fillL,'linearGradient',{id:'pg',x1:0,y1:0,x2:0,y2:1});for(const[o,c]of[[0,'#f0c983'],[.22,'#fbe3ae'],[.75,'#f6d596'],[1,'#dfa956']])el(g,'stop',{offset:o,'stop-color':c});
  const p=[];const n=22;for(let i=0;i<=n;i++)p.push([x+30+(w-60)*i/n,y+12+Math.sin(i*.9)*2.2+G()*1.8]);const b=[];for(let i=n;i>=0;i--)b.push([x+30+(w-60)*i/n,y+h-10+Math.sin(i*.7)*2.4+G()*1.8]);
  paint(smooth([...p])+'L'+smooth(b).slice(1)+'Z','url(#pg)');ink(smooth(p),'#4a2a0b',3.2);ink(smooth(b),'#4a2a0b',3.4);
  for(let i=0;i<34;i++){const xx=x+60+R()*(w-120),t=R()<.5;const yy=t?y+16:y+h-15;ink(line(xx,yy,xx+(4+R()*7),yy+(t?8+R()*10:-8-R()*10),.3),'#8a5a1f',1.2,.55)}
  curl(x,y-6,52,h+8,1);curl(x+w-52,y-6,52,h+8,-1)}
function parchment(r){const{x,y,w,h}=r;const g=el(fillL,'linearGradient',{id:'pv',x1:0,y1:0,x2:1,y2:0});for(const[o,c]of[[0,'#e4b364'],[.18,'#fbe2ab'],[.8,'#f8d99c'],[1,'#d79f4b']])el(g,'stop',{offset:o,'stop-color':c});
  const L=[],Rr=[];for(let i=0;i<=9;i++){L.push([x+18+Math.sin(i*1.3)*2+G()*2,y+20+(h-40)*i/9]);Rr.push([x+w-18+Math.sin(i*1.1)*2.5+G()*2.5,y+h-20-(h-40)*i/9])}
  const top=[[x+18,y+20],[x+w*.4,y+17],[x+w-18,y+20]];paint(smooth(top)+'L'+smooth(Rr.slice().reverse()).slice(1)+'L'+smooth(L.slice().reverse()).slice(1)+'Z','url(#pv)');
  ink(smooth(L),'#4a2a0b',3);ink(smooth(Rr),'#4a2a0b',3);
  for(const[yy,dir]of[[y,1],[y+h-38,-1]]){const P=rrPts(x,yy,w,38,19,1);paint(smooth(P,true)+'Z','#dca452');paint(smooth(rrPts(x+20,yy+6,w-40,13,6,.6),true)+'Z','#f6d79d',.9);ink(closed(P),'#4a2a0b',3);
    for(const sx of[x+19,x+w-19]){let p=[];for(let i=0;i<=16;i++){const a=i/16*Math.PI*3*dir,q=12*(1-i/19);p.push([sx+Math.cos(a)*q,yy+19+Math.sin(a)*q])}ink(smooth(p),'#4a2a0b',2)}}
  for(let i=0;i<26;i++){const l=R()<.5,yy=y+48+R()*(h-96),xx=l?x+22:x+w-22;ink(line(xx,yy,xx+(l?1:-1)*(8+R()*12),yy+3,.3),'#8a5a1f',1.2,.5)}}
function flag(x,y,w,h,old){ // Union Flag; no red saltire before 1801
  const m=(u,v)=>[x+u*w,y+v*h+Math.sin(u*6.2+.4)*h*.055*(.3+u)];
  const poly=(pts,c)=>{let d='';pts.forEach((p,i)=>{const q=pts[(i+1)%pts.length];for(let k=0;k<8;k++){const t=k/8,z=m(p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t);d+=(d?'L':'M')+f(z[0])+' '+f(z[1])}});paint(d+'Z',c)};
  const full=[[0,0],[1,0],[1,1],[0,1]];poly(full,'#24408e');
  const A=w/h,dx=.10,dy=.10*A; // white saltire
  poly([[0,0],[dx,0],[1,1-dy],[1,1],[1-dx,1],[0,dy]],'#fff');poly([[1,0],[1,dy],[dx,1],[0,1],[0,1-dy],[1-dx,0]],'#fff');
  if(!old){const e=.036,g=.036*A;poly([[0,0],[.5,.5],[.5-e,.5],[0,g*1.6]],'#cf142b');poly([[1,1],[.5,.5],[.5+e,.5],[1,1-g*1.6]],'#cf142b');poly([[1,0],[.5,.5],[.5,.5-g],[1-e*1.7,0]],'#cf142b');poly([[0,1],[.5,.5],[.5,.5+g],[e*1.7,1]],'#cf142b')}
  const c=.085,ch=c*A,fi=.045,fh=fi*A;poly([[.5-c-fi,0],[.5+c+fi,0],[.5+c+fi,1],[.5-c-fi,1]],'#fff');poly([[0,.5-ch-fh],[1,.5-ch-fh],[1,.5+ch+fh],[0,.5+ch+fh]],'#fff');
  poly([[.5-c,0],[.5+c,0],[.5+c,1],[.5-c,1]],'#cf142b');poly([[0,.5-ch],[1,.5-ch],[1,.5+ch],[0,.5+ch]],'#cf142b');
  let p=[];for(let k=0;k<4;k++)for(let i=0;i<10;i++){const a=full[k],b=full[(k+1)%4],t=i/10;p.push(m(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t))}ink('M'+p.map(q=>q.map(f).join(' ')).join('L')+'Z','#14141c',2.4)}
function pole(x,y1,y2){paint(`M${x-4} ${y1}L${x+3} ${y1}L${x+3} ${y2}L${x-4} ${y2}Z`,'#9b6b33');ink(line(x-4,y1,x-4,y2,.7),'#3a220c',2.2);ink(line(x+3,y1,x+3,y2,.7),'#3a220c',2.2);const P=rrPts(x-8,y1-14,15,15,8,.5);paint(smooth(P,true)+'Z','#f1c232');ink(closed(P),'#3a220c',2.2)}
function quill(x,y,k=1){ // ink pot base centre at x,y
  const T=a=>a.map(([u,v])=>[x+u*k,y+v*k]);
  const fe=T([[8,-62],[20,-96],[30,-126],[52,-160],[84,-192],[122,-214],[118,-184],[104,-158],[108,-154],[88,-128],[90,-122],[62,-98],[34,-82],[12,-58]]);
  paint(smooth(fe,true)+'Z','#e9a94f');paint(smooth(T([[30,-96],[60,-138],[118,-208],[100,-160],[64,-112]]),true)+'Z','#fbd99a',.8);ink(smooth(fe,true)+'Z','#3a220c',2.4);
  ink(smooth(T([[2,-46],[26,-90],[64,-146],[116,-206]])),'#3a220c',2.6);for(let i=0;i<13;i++){const t=.14+i*.063,u=8+108*t,v=-62-148*t;ink(line(x+u*k,y+v*k,x+(u+15)*k,y+(v-1)*k,.4),'#6b3d10',1.3,.75);ink(line(x+u*k,y+v*k,x+(u-2)*k,y+(v-14)*k,.4),'#6b3d10',1.2,.65)}
  const pot=T([[-22,-42],[-20,-34],[-36,-24],[-42,-6],[-38,4],[0,8],[38,4],[42,-6],[36,-24],[20,-34],[22,-42]]);paint(smooth(pot)+'Z','#23242f');ink(smooth(pot)+'Z','#0b0b10',2.6);
  const rim=rrPts(x-25*k,y-50*k,50*k,11*k,5*k,.4);paint(smooth(rim,true)+'Z','#3c3e50');ink(closed(rim),'#0b0b10',2.4);paint(smooth(T([[-30,-14],[-28,-22],[-20,-26],[-24,-12],[-28,-4]]),true)+'Z','#fff',.5)}
function dots(x1,x2,y){for(let x=x1;x<x2;x+=11)ink(`M${f(x+G())} ${f(y+G())}l.1 .1`,'#5a6190',3,.8)}
// ---- title must stay between the scroll rolls
document.querySelectorAll('.fit').forEach(e=>{const r=document.createRange();r.selectNodeContents(e);const w=r.getBoundingClientRect().width;if(w>715)e.style.fontSize=(parseFloat(getComputedStyle(e).fontSize)*715/w).toFixed(1)+'px'});
// ---- words -----------------------------------------------------------
document.querySelectorAll('.w').forEach(w=>{const big=w.closest('.ttl');const k=big?.35:1;w.style.transform=`translateY(${f(G()*1.15*k)}px) rotate(${(G()*.75*k).toFixed(2)}deg) scale(${(1+G()*.022*k).toFixed(3)},${(1+G()*.03*k).toFixed(3)})`;
  w.style.letterSpacing=(G()*.22).toFixed(2)+'px';w.style.opacity=(.93+R()*.07).toFixed(2)});
// ---- vertical fitting: keep everything on the ruled lines ---------------
const L=34;const rep=[];
document.querySelectorAll('.col').forEach(col=>{const H=+col.dataset.h;const snap=()=>{col.querySelectorAll(':scope>.snap').forEach(b=>{b.style.height='auto';const pre=+b.dataset.pre||0;b.style.marginTop=(pre)+'px';const h=b.offsetHeight+pre;b.style.marginBottom=(Math.ceil((h-2)/L)*L-h+(+b.dataset.post||0))+'px'})};
  let fs=+col.dataset.fs||27;const used=()=>{const l=col.lastElementChild;return l?l.getBoundingClientRect().bottom+parseFloat(getComputedStyle(l).marginBottom)-col.getBoundingClientRect().top:0};
  for(;;){col.style.fontSize=fs+'px';snap();if(used()<=H+4||fs<=22.5)break;fs-=.5}
  let free=Math.floor((H-used()+6)/L);const gaps=[...col.children].slice(1);const lead=gaps.filter(b=>b.classList.contains('h')||(b.classList.contains('snap')&&!b.previousElementSibling?.classList.contains('h')));const order=lead.length?[...lead,...lead]:gaps;
  let given=0;const mg=+(col.dataset.maxgap??4);for(const b of [...order,...(mg>4?gaps:[])]){if(free<=0||given>=mg)break;b.style.marginTop=(parseFloat(b.style.marginTop||0)+L)+'px';free--;given++}
  rep.push({fs,used:Math.round(used()),H,free})});
document.querySelectorAll('.li').forEach(e=>{e.style.transform=`rotate(${(G()*.16).toFixed(3)}deg)`});
// ---- shapes bound to elements --------------------------------------------
const Q=(q,fn)=>document.querySelectorAll(q).forEach(e=>fn(e,rect(e)));
Q('.pill',(e,r)=>pill(r,e.dataset.c));
Q('[data-cloud]',(e,r)=>cloud(r,e.dataset.cloud));
Q('[data-pill]',(e,r)=>pill(r,e.dataset.pill,+e.dataset.rad||99));
Q('.mk',(e,r)=>{const k=e.dataset.k,y=r.y+L*.5;
  if(k=='arrow')arrow(r.x+2,y+G(),r.x+28,y+G(),'#d3121d',3.2,10,.7);
  if(k=='tick')ink(smooth([[r.x+3,y+1],[r.x+10,y+10],[r.x+17,y-1],[r.x+30,y-14]]),'#1746d1',4);
  if(k=='cross'){ink(line(r.x+5,y-9,r.x+23,y+9,.8),'#d3121d',3.6);ink(line(r.x+23,y-9,r.x+5,y+9,.8),'#d3121d',3.6)}});
Q('.num',(e,r)=>{if(e.dataset.nc)return;const d=30,wd=e.textContent.trim().length>1?41:30;const P=rrPts(r.x+r.w/2-wd/2,r.y+L/2-d/2-1,wd,d,15,.9);paint(smooth(P,true)+'Z','#fff1a8',.9);ink(closed(P),'#d3121d',2.3)});
Q('.note',(e,r)=>sticky(r,e.dataset.c));
Q('.trick',(e,r)=>{const P=rrPts(r.x,r.y,r.w,r.h,16,1.2);paint(smooth(P,true)+'Z','#fff8d2',1);ink(smooth(P,true)+'Z','#e08a00',2.8,1,{'stroke-dasharray':'13 9'});bulb(r.x+44,r.y+r.h/2,Math.min(1.05,r.h/76))});
Q('.box',(e,r)=>{const a=rrPts(r.x,r.y,r.w,r.h,9,1.1),c=C.pink;paint(smooth(a,true)+'Z','#fff0f0',.9);ink(closed(a),'#d3121d',2.8);ink(closed(rrPts(r.x+5,r.y+4,r.w-10,r.h-8,7,1)),'#d3121d',1.5,.8)});
const rows=(q,fn)=>{const m={};document.querySelectorAll(q).forEach(w=>{const r=rect(w);const g=m[w.dataset.g]=m[w.dataset.g]||[];const h=g.find(z=>Math.abs(z.c-(r.y+r.h/2))<16);if(h){h.x2=Math.max(h.x2,r.x+r.w);h.x1=Math.min(h.x1,r.x)}else g.push({c:r.y+r.h/2,x1:r.x,x2:r.x+r.w,y:r.y,h:r.h})});for(const k in m)m[k].forEach(fn)};
rows('.hlw',z=>highlight({x:z.x1,y:z.y,w:z.x2-z.x1,h:z.h}));
rows('.ulw',z=>ink(line(z.x1,z.y+z.h-5,z.x2,z.y+z.h-5+G(),1),'#d3121d',2.3));
Q('table',(e,r)=>{const trs=[...e.rows];const hd=rect(trs[0]);const c=C[e.dataset.c||'cyan'];if(e.tHead){const P=rrPts(hd.x,hd.y,hd.w,hd.h,3,.6);markerFill(P,hd.x,hd.y,hd.w,hd.h,c[0])}
  trs.forEach((t,i)=>{const q=rect(t);ink(line(r.x-3,q.y+G(),r.x+r.w+3,q.y+G(),1),'#2a3160',i<2?2.6:1.7)});ink(line(r.x-3,r.y+r.h,r.x+r.w+3,r.y+r.h,1),'#2a3160',2.6);
  const cs=[...trs[0].cells].map(rect);cs.forEach((q,i)=>ink(line(q.x+G(),r.y-2,q.x+G(),r.y+r.h+2,1),'#2a3160',i?1.8:2.6));ink(line(r.x+r.w,r.y-3,r.x+r.w,r.y+r.h+2,1),'#2a3160',2.6)});
Q('.flow',(e)=>{const N={};e.querySelectorAll('.node').forEach(n=>{const r=rect(n);N[n.dataset.id]=r;const c=n.dataset.c;if(c=='none'){return}const P=rrPts(r.x,r.y,r.w,r.h,13,1.3);markerFill(P,r.x,r.y,r.w,r.h,C[c][0]);ink(closed(P),C[c][1],2.7)});
  JSON.parse(e.dataset.e).forEach(([a,b,l])=>{const A=N[a],B=N[b];let x1,y1,x2,y2;const ov=Math.min(A.x+A.w,B.x+B.w)-Math.max(A.x,B.x);
    if(B.y>=A.y+A.h-2){const mid=ov>40?(Math.max(A.x,B.x)+ov/2):null;x2=B.x+B.w/2;x1=mid&&Math.abs(A.x+A.w/2-x2)<ov?x2:Math.max(A.x+26,Math.min(A.x+A.w-26,A.x+A.w/2+(x2-A.x-A.w/2)*.55));if(mid&&(x2<A.x+10||x2>A.x+A.w-10)){x1=x2=mid}y1=A.y+A.h+5;y2=B.y-7}
    else if(A.y>=B.y+B.h-2){const ac=A.x+A.w/2,bc=B.x+B.w/2;x1=ov>40&&Math.abs(ac-bc)<8?ac:ac+(bc-ac)*.32;x2=ov>40&&Math.abs(ac-bc)<8?bc:bc+(ac-bc)*.12;y1=A.y-6;y2=B.y+B.h+8}
    else if(B.x>=A.x+A.w-2){x1=A.x+A.w+6;x2=B.x-8;y1=A.y+A.h/2;y2=B.y+B.h/2}else{x1=A.x-6;x2=B.x+B.w+8;y1=A.y+A.h/2;y2=B.y+B.h/2}
    arrow(x1,y1,x2,y2,'#2a3160',3,12,1.2);
    if(l){const t=e.querySelector(`.lab[data-k="${a}-${b}"]`),p=rect(e);const horiz=Math.abs(y2-y1)<20;const tr=rect(t);t.style.left=(horiz?(x1+x2)/2-tr.w/2-p.x:(x2<x1-30?(x1+x2)/2-tr.w-16:(x1+x2)/2+(x2>x1+30?20:12))-p.x)+'px';t.style.top=((y1+y2)/2-(horiz?28:12)-p.y)+'px'}})});
// placed pictures: move into their slots
Q('.slot',(e,r)=>{const i=document.createElement('img');i.className='pic';i.src=e.dataset.src;i.style.cssText=`left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px;transform:rotate(${(G()*.5).toFixed(2)}deg)`;document.body.insertBefore(i,document.getElementById('dom'))});
// page level drawings
const draw=([k,...a])=>{fillL=['parchment','flag','pole','quill'].includes(k)?fill2:fill1;({pill:(x,y,w,h,c)=>pill({x,y,w,h},c),cloud:(x,y,w,h,c)=>cloud({x,y,w,h},c),banner:(x,y,w,h)=>banner({x,y,w,h}),parchment:(x,y,w,h)=>parchment({x,y,w,h}),flag,pole,quill,star,burst,bulb,dots,
  sticky:(x,y,w,h,c)=>sticky({x,y,w,h},c),arrow,line:(x1,y1,x2,y2,c,w)=>ink(line(x1,y1,x2,y2,1.4),c,w),hl:(x,y,w,h,c)=>highlight({x,y,w,h},c),
  marker:(x1,y1,x2,y2,c,w,o)=>mark(line(x1,y1,x2,y2,2.4),c,w,o),circle:(x,y,r,c,w,fc)=>{const P=rrPts(x-r,y-r,2*r,2*r,r,1.1);if(fc)paint(smooth(P,true)+'Z',fc,.95);ink(closed(P),c,w)},
  scribble:(x,y,w,h,c)=>{let p=[];const n=9;for(let i=0;i<=n;i++)p.push([i%2?x+w-R()*w*.08:x+R()*w*.08,y+h*i/n]);mark(smooth(p),c,h/n*1.7,.92);mark(smooth(p.map(q=>[q[0]+G()*6,q[1]+3])),c,h/n*1.1,.4)},
  curve:(pts,c,w,o)=>mark(smooth(pts),c,w,o),icurve:(pts,c,w)=>ink(smooth(pts),c,w),
  poly:(pts,fc,c,w)=>{const E=pts.map((p,i)=>line(p[0],p[1],pts[(i+1)%pts.length][0],pts[(i+1)%pts.length][1],.9));if(fc)paint('M'+pts.map(p=>p.map(f).join(' ')).join('L')+'Z',fc,.95);if(c)E.forEach(d=>ink(d,c,w||2.6))},
  area:(pts,c,o)=>paint(smooth(pts)+'Z',c,o||.5),dash:(x1,y1,x2,y2,c,w)=>ink(line(x1,y1,x2,y2,.8),c,w||2,1,{'stroke-dasharray':'9 8'}),
  dot:(x,y,r,c)=>{const P=rrPts(x-r,y-r,2*r,2*r,r,.5);ink(smooth(P,true)+'Z',c,1.5,1,{fill:c})},ell:(x,y,rx,ry,c,w,fc,o)=>{const p=[];for(let i=0;i<28;i++){const a=i/28*6.283;p.push([x+Math.cos(a)*rx+G()*1.2,y+Math.sin(a)*ry+G()*1.2])}if(fc)paint(smooth(p,true)+'Z',fc,o||.9);ink(closed(p),c,w)}}[k])(...a);fillL=fill1};
// diagrams inside a column: drawn in local pixels, then moved to their place
Q('.fig',(e,r)=>{const L3=[inkL,fill1,fill2],n=L3.map(l=>l.children.length);JSON.parse(e.dataset.d).forEach(draw);
  L3.forEach((l,i)=>[...l.children].slice(n[i]).forEach(z=>{if(/clipPath|Gradient|defs/i.test(z.tagName))return;z.setAttribute('transform',`translate(${r.x.toFixed(1)} ${r.y.toFixed(1)}) `+(z.getAttribute('transform')||''))}))});
(window.DRAW||[]).forEach(draw);
// overflow report
const bad=[];document.querySelectorAll('.w').forEach(w=>{const r=rect(w);if(r.x<30||r.x+r.w>1590||r.y<0||r.y+r.h>899)bad.push([w.textContent,Math.round(r.x),Math.round(r.y)])});
document.querySelectorAll('td,th,.node,.op>div').forEach(t=>{if(t.scrollWidth>t.clientWidth+3||t.scrollHeight>t.clientHeight+6)bad.push(['cell',t.textContent.slice(0,30),t.scrollWidth-t.clientWidth,t.scrollHeight-t.clientHeight])});
window.REPORT={cols:rep,bad};
})();
