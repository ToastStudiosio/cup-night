/* ART KIT, lifted from docs/design/mockups.html, plus the moving crowd, ticker tape and easing.
   Everything is drawn in code on a 2D canvas, in CSS pixels. See web/README.md for what each function takes. */
const C={ink:'#0F1A2C',you:'#FFD21E',youD:'#B78600',rival:'#7A3DE0',rivalD:'#4A1E9C',grass:'#2F9E48',grass2:'#278C3F',chalk:'#F6FBEF',night:'#0C1B33'};
const SKIN=['#F2C7A0','#C98A5B','#8A5633','#5A3622','#E3AC7D'],HAIR=['#1C1410','#5B3317','#D9A441','#101010','#B5482A'];
const rnd=s=>()=>(s=(s*16807)%2147483647)/2147483647;
const TAU=Math.PI*2;
function limb(c,pts,w,col){c.lineCap=c.lineJoin='round';for(const [lw,s] of [[w+3.4,C.ink],[w,col]]){c.lineWidth=lw;c.strokeStyle=s;c.beginPath();pts.forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));c.stroke()}}
/* o: side 'you'|'rival', n number, look 0-4, face true = facing us, tilt radians (tips on the base),
   arms [left,right] in radians from hanging, kick 0-1, keeper true, base false to hide it, ghost alpha */
function fig(c,x,y,h,o={}){
  const you=o.side!=='rival',kit=o.keeper?(you?'#19B7C9':'#FF7A2F'):you?C.you:C.rival,trim=o.keeper?C.ink:you?'#14223B':'#FFFFFF',sk=SKIN[(o.look||0)%5],hr=HAIR[(o.look||0)%5];
  const k=h/104;c.save();c.translate(x,y);c.scale(k,k);if(o.alpha)c.globalAlpha=o.alpha;
  c.fillStyle='#0004';c.beginPath();c.ellipse(5,1,30,9,0,0,TAU);c.fill();
  if(o.base!==false){for(const [yy,f] of [[-2,you?C.youD:C.rivalD],[-7,you?C.you:C.rival]]){c.fillStyle=f;c.strokeStyle=C.ink;c.lineWidth=2.4;c.beginPath();c.ellipse(0,yy,25,8.5,0,0,TAU);c.fill();c.stroke()}
    c.strokeStyle='#fff';c.lineWidth=2;c.beginPath();c.ellipse(0,-7.5,17,5,0,0,TAU);c.stroke()}
  c.translate(0,-8);c.rotate(o.tilt||0);c.translate(0,8);
  const kk=o.kick||0,A=o.arms||[.35,.35];
  const foot=[[-8,-11],[8+kk*22,-11-kk*14]],knee=[[-8,-25],[9+kk*13,-26-kk*2]];
  for(let i=0;i<2;i++){limb(c,[[i?6:-6,-40],knee[i]],9,sk);limb(c,[knee[i],foot[i]],8,trim);limb(c,[[foot[i][0]-1,foot[i][1]+1],[foot[i][0]+(i?4:-4),foot[i][1]+2]],7,'#22160f')}
  // shorts
  c.fillStyle=o.keeper?C.ink:trim==='#FFFFFF'?'#fff':'#14223B';c.strokeStyle=C.ink;c.lineWidth=2.4;c.beginPath();c.moveTo(-13,-48);c.lineTo(13,-48);c.lineTo(15,-33);c.lineTo(1,-33);c.lineTo(0,-38);c.lineTo(-1,-33);c.lineTo(-15,-33);c.closePath();c.fill();c.stroke();
  const arm=s=>{const a=A[s>0?1:0],sx=s*15,sy=-70,ex=sx+s*Math.sin(a)*13,ey=sy+Math.cos(a)*13,b=a+(o.bend??.3),hx=ex+s*Math.sin(b)*13,hy=ey+Math.cos(b)*13;limb(c,[[sx,sy],[ex,ey]],9,kit);limb(c,[[ex,ey],[hx,hy]],7,o.keeper?kit:sk);if(o.keeper){c.fillStyle='#fff';c.strokeStyle=C.ink;c.lineWidth=2;c.beginPath();c.arc(hx,hy,6.5,0,TAU);c.fill();c.stroke()}};
  arm(-1);arm(1);
  // shirt
  c.fillStyle=kit;c.lineWidth=2.6;c.beginPath();c.moveTo(-9,-78);c.quadraticCurveTo(0,-73,9,-78);c.quadraticCurveTo(20,-76,20,-66);c.lineTo(14,-62);c.lineTo(14,-45);c.lineTo(-14,-45);c.lineTo(-14,-62);c.lineTo(-20,-66);c.quadraticCurveTo(-20,-76,-9,-78);c.closePath();c.fill();
  c.save();c.clip();c.fillStyle=trim;c.globalAlpha*=o.keeper?.0:you?.9:.85;if(you)c.fillRect(-20,-50,40,4);else c.fillRect(-20,-50,40,3);c.restore();c.stroke();
  c.fillStyle=you||o.keeper?C.ink:'#fff';c.font='800 21px Futura,Impact,sans-serif';c.font='800 condensed 21px Futura,Impact,sans-serif';c.textAlign='center';c.textBaseline='middle';if(o.n)c.fillText(o.n,0,-61);
  // head
  c.strokeStyle=C.ink;c.lineWidth=2.6;c.fillStyle=sk;c.beginPath();c.arc(0,-90,12.5,0,TAU);c.fill();c.stroke();
  c.fillStyle=hr;c.beginPath();if(o.face){c.arc(0,-90,12.5,Math.PI*1.02,TAU*.99);c.quadraticCurveTo(4,-97,-5,-95);c.closePath()}else{c.arc(0,-90,12.5,Math.PI*.86,TAU*1.07);c.quadraticCurveTo(0,-80,-12,-85)}c.fill();c.stroke();
  if(o.face){c.fillStyle=C.ink;for(const e of[-4.5,4.5]){c.beginPath();c.arc(e,-89,1.8,0,TAU);c.fill()}c.lineWidth=1.8;c.beginPath();if(o.sad)c.arc(0,-80,4,Math.PI*1.15,Math.PI*1.85);else if(o.happy){c.arc(0,-86,5,0,Math.PI);c.closePath();c.fillStyle='#fff';c.fill()}else{c.moveTo(-3,-83);c.lineTo(3,-83)}c.stroke()}
  c.restore()}
function ball(c,x,y,r,rot=0){c.save();c.translate(x,y);c.fillStyle='#0005';c.beginPath();c.ellipse(r*.2,r*.95,r*1.1,r*.35,0,0,TAU);c.fill();c.rotate(rot);c.fillStyle='#fff';c.strokeStyle=C.ink;c.lineWidth=Math.max(1.5,r*.16);c.beginPath();c.arc(0,0,r,0,TAU);c.fill();c.stroke();c.fillStyle=C.ink;c.beginPath();for(let i=0;i<5;i++){const a=i*TAU/5-Math.PI/2;c.lineTo(Math.cos(a)*r*.4,Math.sin(a)*r*.4)}c.fill();c.lineWidth=r*.12;for(let i=0;i<5;i++){const a=i*TAU/5-Math.PI/2;c.beginPath();c.moveTo(Math.cos(a)*r*.4,Math.sin(a)*r*.4);c.lineTo(Math.cos(a)*r*.95,Math.sin(a)*r*.95);c.stroke()}c.restore()}
/* fans: left end yours, right end theirs. jump 0-1 lifts the scoring end */
function stadium(c,W,H,o={}){const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,'#081228');g.addColorStop(1,'#1C3B6E');c.fillStyle=g;c.fillRect(0,0,W,H);
  const top=o.top??H*.34;for(const x of[W*.1,W*.9]){c.fillStyle='#31496f';c.fillRect(x-2,top*.2,4,H);const gl=c.createRadialGradient(x,top*.25,2,x,top*.25,W*.42);gl.addColorStop(0,'#EAF6FFcc');gl.addColorStop(.2,'#BFE0FF55');gl.addColorStop(1,'#BFE0FF00');c.fillStyle=gl;c.fillRect(0,0,W,H);c.fillStyle='#F4FBFF';for(let i=0;i<4;i++)for(let j=0;j<2;j++){c.beginPath();c.arc(x-12+i*8,top*.2+j*8,3.2,0,TAU);c.fill()}}
  const r=rnd(o.seed||7),Z=o.z||1,row=11*Z;for(let y=top;y<H+row;y+=row){const s=Z*(.8+.5*(y-top)/(H-top+1));for(let x=-6;x<W+8;x+=12*s){const px=x+r()*5,side=px/W+(r()-.5)*.25<(o.split??.5),up=(o.jump&&side===(o.scorer!=='rival'))?r()*o.jump*9*Z:0,py=y+r()*3-up;c.fillStyle=side?(r()<.7?'#E8B90F':'#23355a'):(r()<.7?'#6431C4':'#e9e4f5');c.beginPath();c.roundRect(px-4.6*s,py+2,9.2*s,13*s,3);c.fill();c.fillStyle=SKIN[r()*5|0];c.beginPath();c.arc(px,py-1,3.7*s,0,TAU);c.fill();
      if(up>2||r()<.13){c.strokeStyle=side?C.you:'#B595FF';c.lineWidth=3.4*s;c.beginPath();c.moveTo(px-8*s,py-7*s);c.quadraticCurveTo(px,py-4*s,px+8*s,py-7*s);c.stroke();c.strokeStyle=side?'#14223B':'#fff';c.setLineDash([2.5,3]);c.stroke();c.setLineDash([])}}}
  c.fillStyle='#0004';c.fillRect(0,top,W,5)}
function hoarding(c,W,y,h,t){c.fillStyle='#fff';c.fillRect(0,y,W,h);c.fillStyle=C.ink;c.fillRect(0,y+h-2,W,2);c.font=`800 condensed ${h*.72}px Futura,Impact,sans-serif`;c.textBaseline='middle';c.textAlign='center';t.forEach((s,i)=>{c.fillStyle=i%2?C.rival:C.ink;c.fillText(s,W*(i+.5)/t.length,y+h*.5)})}
/* near-to-far pitch. P(u,v): u -1..1 across, v 0 near .. 1 goal line. returns [x,y,scale] */
function pitchView(c,W,H,o={}){const hz=o.hz??H*.27,nearW=o.near??W*.74,farW=o.far??W*.4,cx=W/2;
  const P=(u,v)=>{const t=v*(1.0)/(1+ (1-v)*.55);return[cx+u*(nearW+(farW-nearW)*t),H+14-(H+14-hz)*t,1-.46*t]};
  stadium(c,W,hz,{top:o.crowdTop??hz*.18,seed:3,...o.st});hoarding(c,W,hz-15,15,['CUP NIGHT','UP THE TOWN','CUP NIGHT']);
  c.fillStyle='#1F7A35';c.fillRect(0,hz,W,H);
  const quad=(u0,v0,u1,v1)=>{c.beginPath();[[u0,v0],[u1,v0],[u1,v1],[u0,v1]].forEach((q,i)=>{const p=P(...q);i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1])});c.closePath()};
  for(let i=0;i<9;i++){c.fillStyle=i%2?C.grass:C.grass2;quad(-1.6,i/9,1.6,(i+1)/9);c.fill()}
  if(o.lit!=null){const z=[[0,.36],[.36,.7],[.7,1]][o.lit];c.fillStyle='#FFFFFF2b';quad(-1,z[0],1,z[1]);c.fill()}
  c.strokeStyle=C.chalk;c.lineWidth=2.5;quad(-1,-.05,1,1);c.stroke();quad(-.58,.7,.58,1);c.stroke();quad(-.27,.89,.27,1);c.stroke();
  let p=P(0,.8);c.fillStyle=C.chalk;c.beginPath();c.ellipse(p[0],p[1],3,1.6,0,0,TAU);c.fill();p=P(0,.7);c.beginPath();c.ellipse(p[0],p[1]+1,W*.09,9,0,0,Math.PI);c.stroke();p=P(0,0);c.beginPath();c.ellipse(p[0],p[1],W*.2,24,0,Math.PI,TAU);c.stroke();
  const a=P(-.17,1),b=P(.17,1);goalFrame(c,a[0],a[1]-34,b[0]-a[0],34,3);return P}
function goalFrame(c,x,y,w,h,t=6,o={}){const d=o.d??h*.12;c.save();c.beginPath();c.rect(x,y,w,h);c.clip();c.fillStyle='#0C1B3366';c.fillRect(x,y,w,h);c.strokeStyle='#ffffff66';c.lineWidth=1;const s=o.mesh||7;const bul=o.bulge;c.beginPath();const pt=(px,py)=>{if(!bul)return[px,py];const q=Math.hypot(px-bul[0],py-bul[1]),f=Math.max(0,1-q/(bul[2]));return[px+(px-bul[0])*f*.5,py+(py-bul[1])*f*.5]};
  for(let i=0;i<=w/s;i++){for(let j=0;j<=h/6;j++){const p=pt(x+i*s,y+j*6);j?c.lineTo(...p):c.moveTo(...p)}}for(let j=0;j<=h/s;j++){for(let i=0;i<=w/6;i++){const p=pt(x+i*6,y+j*s);i?c.lineTo(...p):c.moveTo(...p)}}c.stroke();c.restore();
  c.lineJoin='round';for(const [lw,col] of[[t+3,C.ink],[t,'#fff']]){c.lineWidth=lw;c.strokeStyle=col;c.beginPath();c.moveTo(x-t/2,y+h);c.lineTo(x-t/2,y-t/2);c.lineTo(x+w+t/2,y-t/2);c.lineTo(x+w+t/2,y+h);c.stroke()}}
function arrow(c,pts,col,w,on){const n=pts.length,[ax,ay]=pts[n-2],[bx,by]=pts[n-1],a=Math.atan2(by-ay,bx-ax),hw=w*1.75;const ex=bx-Math.cos(a)*hw,ey=by-Math.sin(a)*hw;const path=()=>{c.beginPath();c.moveTo(...pts[0]);if(n===3)c.quadraticCurveTo(...pts[1],ex,ey);else c.lineTo(ex,ey)};c.lineCap='butt';if(!on)c.setLineDash([w*1.5,w*.9]);c.strokeStyle=on?C.ink:'#0000';c.lineWidth=w+5;path();c.stroke();c.strokeStyle=col;c.lineWidth=w;path();c.stroke();c.setLineDash([]);c.beginPath();c.moveTo(bx,by);c.lineTo(ex+Math.cos(a+1.57)*hw*.95,ey+Math.sin(a+1.57)*hw*.95);c.lineTo(ex-Math.cos(a+1.57)*hw*.95,ey-Math.sin(a+1.57)*hw*.95);c.closePath();if(on){c.strokeStyle=C.ink;c.lineWidth=5;c.stroke()}c.fillStyle=col;c.fill()}
function portrait(c,W,H,o){const g=c.createLinearGradient(0,0,W,H);const y=o.side!=='rival';g.addColorStop(0,o.sale?'#22B5C9':y?'#FFE98A':'#B493FF');g.addColorStop(1,o.sale?'#0C5F86':y?'#E9A800':'#5A24B8');c.fillStyle=g;c.fillRect(0,0,W,H);c.save();c.translate(W/2,H*.5);c.fillStyle='#ffffff30';for(let i=0;i<10;i++){c.rotate(TAU/10);c.beginPath();c.moveTo(0,0);c.lineTo(-W*.12,-H*1.2);c.lineTo(W*.12,-H*1.2);c.fill()}c.restore();const h=o.full?Math.min(H*1.5,W*2.35):H*1.6;fig(c,W/2,o.full?Math.max(H*.98,H*.1+h):H*1.62,h,{face:true,...o})}
function ticker(c,W,H,n,cols,seed=5){const r=rnd(seed);for(let i=0;i<n;i++){const tx=r()*W,ty=r()*H;if(Math.abs(tx-W/2)<W*.2&&ty>H*.3&&ty<H*.8)continue;c.save();c.translate(tx,ty);c.rotate(r()*6);c.fillStyle=cols[i%cols.length];c.fillRect(-3,-6,5+r()*3,9+r()*7);c.restore()}}
/* flat board seen from above, used by Overload and behind The Gaffer */
function flatPitch(c,W,H,o={}){const m=o.m??0;for(let i=0;i<10;i++){c.fillStyle=i%2?C.grass:C.grass2;if(o.across)c.fillRect(i*W/10,0,W/10+1,H);else c.fillRect(0,i*H/10,W,H/10+1)}c.strokeStyle=C.chalk;c.lineWidth=2.5;c.strokeRect(m,m||2,W-2*m,H-2*(m||2))}

/* ============================================================ MOVING CROWD ============================================================
   crowd() pre-draws the stand once, as strips, so a full terrace can jump at 60 fps for the price of a few blits.
   const cr = crowd(W,H,{top,z,split,seed}); cr.draw(c,t,{jump:0-1, side:'you'|'rival'|'both', sway:true})
   Same options give the same cached stand. split = share of the stand that is yours (0-1). */
const DPR=()=>Math.min(2,(typeof devicePixelRatio==='number'?devicePixelRatio:1)||1);
function sheet(W,H){const cv=document.createElement('canvas'),d=DPR();cv.width=Math.ceil(W*d);cv.height=Math.ceil(H*d);const c=cv.getContext('2d');c.scale(d,d);return[cv,c]}
const cache=new Map();
function keep(key,make){if(cache.has(key)){const v=cache.get(key);cache.delete(key);cache.set(key,v);return v}const v=make();cache.set(key,v);while(cache.size>10)cache.delete(cache.keys().next().value);return v}
/* any still picture, drawn once and blitted after: layer(c,'name',W,H,(c,W,H)=>{...}) */
function layer(c,key,W,H,draw){const cv=keep(`${key}|${W}|${H}|${DPR()}`,()=>{const[v,x]=sheet(W,H);draw(x,W,H);return v});c.drawImage(cv,0,0,W,H)}
function sky(c,W,H,top){const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,'#081228');g.addColorStop(1,'#1C3B6E');c.fillStyle=g;c.fillRect(0,0,W,H);
  for(const x of[W*.1,W*.9]){c.fillStyle='#31496f';c.fillRect(x-2,top*.2,4,H);const gl=c.createRadialGradient(x,top*.25,2,x,top*.25,W*.42);gl.addColorStop(0,'#EAF6FFcc');gl.addColorStop(.2,'#BFE0FF55');gl.addColorStop(1,'#BFE0FF00');c.fillStyle=gl;c.fillRect(0,0,W,H);c.fillStyle='#F4FBFF';for(let i=0;i<4;i++)for(let j=0;j<2;j++){c.beginPath();c.arc(x-12+i*8,top*.2+j*8,3.2,0,TAU);c.fill()}}}
function crowd(W,H,o={}){const top=o.top??H*.34,Z=o.z||1,split=o.split??.5,seed=o.seed||7,scarves=o.scarves??.13;
  return keep(`crowd|${W}|${H}|${top}|${Z}|${split}|${seed}|${scarves}|${DPR()}`,()=>{
    const[bg,bc]=sheet(W,H);sky(bc,W,H,top);bc.fillStyle='#0b1630';bc.fillRect(0,top,W,H-top);
    const r=rnd(seed),row=11*Z,rows=[];
    for(let y=top;y<H+row;y+=row){const s=Z*(.8+.5*(y-top)/(H-top+1)),h=34*s,up=16*s,strips={};
      for(let x=-6;x<W+8;x+=12*s){const px=x+r()*5,you=px/W+(r()-.5)*.25<split,k=(you?'you':'rival')+(r()<.5?0:1),py=up+r()*3;
        const c=(strips[k]||(strips[k]=sheet(W,h)))[1];
        c.fillStyle=you?(r()<.7?'#E8B90F':'#23355a'):(r()<.7?'#6431C4':'#e9e4f5');c.beginPath();c.roundRect(px-4.6*s,py+2,9.2*s,16*s,3);c.fill();c.fillStyle=SKIN[r()*5|0];c.beginPath();c.arc(px,py-1,3.7*s,0,TAU);c.fill();
        if(r()<scarves){c.strokeStyle=you?C.you:'#B595FF';c.lineWidth=3.4*s;c.beginPath();c.moveTo(px-8*s,py-7*s);c.quadraticCurveTo(px,py-4*s,px+8*s,py-7*s);c.stroke();c.strokeStyle=you?'#14223B':'#fff';c.setLineDash([2.5,3]);c.stroke();c.setLineDash([])}}
      rows.push({y:y-up,h,s,strips:Object.entries(strips).map(([k,v])=>[k,v[0]])})}
    return{draw(c,t=0,{jump=0,side='both',sway=true}={}){c.drawImage(bg,0,0,W,H);
      rows.forEach((q,i)=>{for(const[k,cv]of q.strips){const mine=side==='both'||k.startsWith(side),half=k.endsWith('1')?1.7:0;
        const dy=jump&&mine?-Math.abs(Math.sin(t/165+i*.9+half))*9*q.s*jump:0,dx=sway?Math.sin(t/900+(i%3)*2.1)*2*(i%3===((t/2600|0)%3)?1:.25):0;
        c.drawImage(cv,dx,q.y+dy,W,q.h)}});
      c.fillStyle='#0004';c.fillRect(0,top,W,5)}}})}
/* falling ticker tape. t in ms from the pop. keepOut=[x0,x1] fractions no piece may cross in front */
function tape(c,W,H,t,{n=70,cols=[C.you,'#fff','#14223B'],seed=5,keepOut=null}={}){const r=rnd(seed),s=t/1000;for(let i=0;i<n;i++){const x0=r()*W,v=H*(.22+r()*.3),late=r()*.9,sp=r()*5-2.5,w=5+r()*4,h=9+r()*8,ph=r()*6,y0=-r()*H*.5;const u=s-late*.5;if(u<0)continue;const y=y0+v*u*1.9+20,x=x0+Math.sin(u*3+ph)*16;if(y>H+20||y<-20)continue;if(keepOut&&x>W*keepOut[0]&&x<W*keepOut[1])continue;c.save();c.translate(x,y);c.rotate(ph+sp*u);c.scale(1,.35+.65*Math.abs(Math.cos(u*6+ph)));c.fillStyle=cols[i%cols.length];c.fillRect(-w/2,-h/2,w,h);c.restore()}}
/* easing and small motion helpers */
const clamp01=x=>x<0?0:x>1?1:x,ease=x=>1-Math.pow(1-clamp01(x),3),easeIn=x=>clamp01(x)**2,back=x=>{x=clamp01(x);return 1+2.2*(x-1)**3+1.2*(x-1)**2},mix=(a,b,t)=>a+(b-a)*t,span=(t,a,b)=>clamp01((t-a)/(b-a));

export{C,SKIN,HAIR,TAU,rnd,limb,fig,ball,stadium,hoarding,pitchView,goalFrame,arrow,portrait,ticker,flatPitch,sky,crowd,tape,layer,DPR,clamp01,ease,easeIn,back,mix,span};
