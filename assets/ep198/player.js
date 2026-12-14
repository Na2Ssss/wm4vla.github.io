(()=>{
'use strict';
const D=ep198Timeline;
const ink='#051223', snow='#f5fbff', ice='#7cecff', lime='#dcff69', muted='#b8cfe1';

const clamp=x=>Math.max(0,Math.min(1,x)), lerp=(a,b,t)=>a+(b-a)*t, smooth=x=>(x=clamp(x),x*x*(3-2*x)),
 ramp=(t,a,b)=>smooth((t-a)/(b-a)),zero=(v,n=2)=>String(v).padStart(n,'0');
function layer(a,f){if(a<=0)return;ctx.save();ctx.globalAlpha*=Math.min(1,a);f();ctx.restore()}
function rect(x,y,w,h,c,r=0){ctx.fillStyle=c;if(!r)ctx.fillRect(x,y,w,h);else{ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill()}}
function line(x1,y1,x2,y2,c,d=1){ctx.strokeStyle=c;ctx.lineWidth=d;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke()}
function dot(x,y,r,c){ctx.beginPath();ctx.arc(x,y,r,0,T);ctx.fillStyle=c;ctx.fill()}
function gradient(x,y,a,b,stops){const g=ctx.createLinearGradient(x,y,a,b);for(let [t,c] of stops)g.addColorStop(t,c);return g}
function text(s,x,y,size,c=snow,f='Inter',weight=600,ls=0,align='left'){
 ctx.font=weight+' '+size+'px '+f;ctx.textAlign=align;ctx.textBaseline='alphabetic';ctx.letterSpacing=ls+'px';ctx.fillStyle=c;ctx.fillText(s,x,y);
}
function label(s,x,y,size=19,c=snow,align='left',ls=1.2){text(s,x,y,size,c,'Jet',550,ls,align)}

const W=1920,H=1080,T=Math.PI*2,ns=Array.from({length:19},(_,i)=>i+1);
function footage(pos){
    const f=Math.round(2*pos*1e6)/1e6,k=Math.floor(f);
    return [frame(String(k)),f>k?frame(String(k+1)):null,f-k];
}
const cuts=ns.map(n=>16*n);
const lengths=ns.map(n=>({4:144,7:120,8:120,10:208,11:208,12:144,16:144}[n]||80));
const times=[0];for(const n of lengths)times.push(times[times.length-1]+n);
const liveEnd=times[times.length-1],tail=64;
function at(i){
 const f=Math.min(i,liveEnd-1),ix=19-times.slice().reverse().findIndex(k=>k<=f),n=ns[ix],len=lengths[ix],last=i>=liveEnd;
 const k=last?len:i-times[ix],p=k/len;
 // First half of each interval is short on screen. Eight allocated steps
 // from source to target are expanded linearly during the WM and VLA calls.
 const half=len/4;
 const step=k<half?8*k/half:8+(k-half)/(len-half)*8;
 const src=n*16-8,t=n*16,h=(step-8)/8;
 const slot=n===1?1:(n%2===0?1:2),origin=n-slot+1;
 const time=last?Math.min(305,t+Math.min(1,(i-liveEnd)/5)):t-16+step;
 return {n,k,ix,p,len,step,h,slot,origin,t,src,ref:src-2,pos:time,frame:Math.floor(time+1e-7),last,
    phase:last?'landed':h<0?'exec':h<.49?'wm':h<.86?'vla':'ready',
    decode:h<0?-1:Math.min(7,Math.floor(h/.29*7+1e-5))};
}
const navy='#132e48',dark='#18344e',pale='#eff4f9',sub='#48627a',faint='#7c92a6',edge='#cfdae5',
 sea='#08734f',mint='#e1f7eb',jade='#10af7b',blue='#095ba9',sky='#e1f1ff',azure='#2183db',paper='#fcfdff',white='#ffffff';
const sx=62,stepW=898,bar=130,execTop=153,foot=438;
const sec=t=>zero(Math.floor(t/20))+'.'+zero(t%20*5)+' s';
const name=t=>'F'+zero(t,3);
function fontMath(txt,x,y,size,c,align='left'){
 ctx.font='italic 500 '+size+'px STIX';ctx.textAlign=align;ctx.textBaseline='alphabetic';ctx.fillStyle=c;ctx.letterSpacing='0px';ctx.fillText(txt,x,y);return ctx.measureText(txt).width
}
function sym(v,k,x,y,c,s=30,hat='',minus=false){
 const z=fontMath(v,x,y,s,c);
 if(hat==='^')poly([[x-.2,y-s*.54],[x+z*.5,y-s*.68],[x+z+.5,y-s*.54]],c,s*.061);
 if(hat==='~'){
  ctx.beginPath();ctx.moveTo(x,y-.58*s);ctx.bezierCurveTo(x+z*.36,y-.78*s,x+z*.66,y-.43*s,x+z,y-.65*s);
  ctx.strokeStyle=c;ctx.lineWidth=2;ctx.stroke()
 }
 const x0=x+z+1;
 const t=fontMath('t',x0,y+s*.19,s*.74,c);
 const l=fontMath(k,x0+t+.5,y+s*.33,s*.54,c);
 if(minus)fontMath('−h',x0+t+l+1,y+s*.19,s*.67,c)
}
function panel(x,y,w,h,fill,border,r=12,d=2){
 ctx.beginPath();ctx.roundRect(x,y,w,h,r);
 if(fill){ctx.fillStyle=fill;ctx.fill()}
 if(border){ctx.lineWidth=d;ctx.strokeStyle=border;ctx.stroke()}
}
function clipped(x,y,w,h,r,fn){
 ctx.save();ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.clip();fn();ctx.restore()
}
function poly(pts,c,w=2){
 ctx.beginPath();pts.forEach(([x,y])=>ctx.lineTo(x,y));ctx.lineWidth=w;ctx.strokeStyle=c;ctx.stroke()
}
function tip(x,y,ang,c,k=11){
 ctx.save();ctx.translate(x,y);ctx.rotate(ang);ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(-k,k*.54);ctx.lineTo(-k,-k*.54);ctx.closePath();ctx.fillStyle=c;ctx.fill();ctx.restore()
}
function arrow(pts,c,w=3,k=12){
 const [x,y]=pts[pts.length-1],[a,b]=pts[pts.length-2];const d=Math.atan2(y-b,x-a);
 poly([...pts.slice(0,-1),[x-3*Math.cos(d),y-3*Math.sin(d)]],c,w);tip(x,y,d,c,k)
}
function beacon(x,y,c,r=7){
 dot(x,y,r*2.2,c+'21');dot(x,y,r*1.45,c+'38');dot(x,y,r,c);dot(x,y,r*.42,white)
}
function wire(pts,c,val,on=true){
 arrow(pts,on?'#7790a6':'#c5d3df',2.4,11);
 if(val<=0)return;
 const d=pts.slice(1).map(([x,y],k)=>Math.hypot(x-pts[k][0],y-pts[k][1]));
 let left=d.reduce((a,b)=>a+b,0)*clamp(val);
 const path=[pts[0]];
 for(let k=0;k<d.length;k++){
  let p=clamp(left/d[k]);const a=pts[k],b=pts[k+1];
  path.push([lerp(a[0],b[0],p),lerp(a[1],b[1],p)]);
  left-=d[k];if(left<=0)break
 }
 if(val<1){poly(path,c,4.6);beacon(...path[path.length-1],c,7.3)}
 else arrow(pts,c,3.4,12)
}
function dash(x1,y1,x2,y2,c,d=2){ctx.save();ctx.setLineDash([7,8]);line(x1,y1,x2,y2,c,d);ctx.restore()}
function string(s,x,y,size,c=navy,bold=680,align='left'){
 text(s,x,y,size,c,'Inter',bold,-.027*size,align)
}
function rail(s){
 const ix=s.origin;
 arrow([[sx-10,bar],[1893,bar]],navy,3,13);
 for(let j=0;j<3;j++){
  const xp=sx+stepW*j,t=(ix+j-1)*16;
  const active=(!s.last&&s.slot-1===j)||(s.last&&s.slot===j);
  const x=xp+(j===2?-145:0);
  const col=active?blue:navy;
  fontMath('t',x,115,38,col);
  fontMath(j+1,x+13,121,26,col);
  label(sec(t),x+44,115,22,sub,'left',0);
  dash(xp,bar+4,xp,1007,'#b2c6d6',2);
  dot(xp,bar,5.8,col)
 }
}
function crop(im,roi,x,y,w,h,zoom=1){
 const [xx,yy,ww,hh]=roi,ratio=im.width/768;
 const width=Math.max(ww,hh*w/h)/zoom,height=width*h/w;
 const sx=Math.max(0,Math.min(768-width,xx+ww/2-width/2)),sy=Math.max(0,Math.min(432-height,yy+hh/2-height/2));
 blit(im,sx*ratio,sy*ratio,width*ratio,height*ratio,x,y,w,h)
}
// A single viewport transform spans the forecast, physical arrival and next interval.
function roi(t){
 const keys=[[0,309,198,348],[49,309,198,348],[67,304,228,300],[90,307,262,232],[111,307,280,180],[140,315,280,180],[150,331,278,184],[160,344,264,190],[168,374,242,186],[183,396,242,172],[230,399,248,169],[242,391,241,187],[255,354,205,282],[272,328,189,346],[322,327,189,346]];
 let j=keys.findIndex(p=>p[0]>=t);if(j<1)j=1;
 const a=keys[j-1],b=keys[j],p=ramp(t,a[0],b[0]);const cx=lerp(a[1],b[1],p),cy=lerp(a[2],b[2],p),h=lerp(a[3],b[3],p);
 return [cx-h*.77,cy-h*.5,h*1.54,h];
}
function display(im,t,x,y,w,h){
 const [a,b,k]=Array.isArray(im)?im:[im,null,0];
 clipped(x,y,w,h,12,()=>{
    const region=roi(t);crop(a,region,x,y,w,h);
    if(b)layer(k,()=>crop(b,region,x,y,w,h))
 })
}
function boxPicture(pic,reg,x,y,w,h,c,level,empty){
 panel(x,y,w,h,'#f1f5f8','#d3dee7',10,1.7);
 if(pic){
  clipped(x,y,w,h,10,()=>crop(pic,reg,x,y,w,h));
  panel(x,y,w,h,null,c,10,level?3:1.5)
 }else{
  for(let j=0;j<4;j++){
    const cx=x+(j%2)*(w-32)+16,cy=y+(j>>1)*(h-32)+16;
    poly([[cx+(j%2?-13:13),cy],[cx,cy],[cx,cy+(j>>1?-13:13)]],'#b6c8d6',2.2)
  }
  label(empty,x+w/2,y+h/2+6,20,faint,'center',.4)
 }
}
function barBlocks(x,y,w,h,progress,color){
 for(let i=0;i<16;i++){
  const xx=x+i*w/16,v=clamp(progress*16-i);
  rect(xx,y,w/16-3,h,'#cfdae4',2);
  if(v>0)rect(xx,y,(w/16-3)*v,h,color,2)
 }
}

const take=(n,name)=>frame(n+'-'+name);
function execution(s,n,j,h){
 const current=n===s.n&&!s.last,past=n<s.n||s.last;
 const next=!current&&!past,preview=next&&s.h>=.455;
 const t=16*n,now=past?t:current?s.pos:t-16;
 const launch=current&&s.k<Math.min(19,s.len*.17)&&(s.ix>0);
 const landing=launch?1-ramp(s.k,3,19):0;
 const bg=current?'#edf5ff':past?'#eef3f8':preview?'#e5f7ef':'#f2f6fa';
 const col=current?blue:past?sub:preview?sea:faint;
 panel(13,execTop,872,foot-execTop,bg,current?'#79b4ec':preview?'#7dccab':edge,15,2.4);
 const x=290,y=execTop+8,w=587,hh=foot-execTop-16;
 let image=null;
 if(current)image=footage(now);
 else if(past)image=footage(Math.min(305,t+(n===19&&s.last?s.pos-t:0)));
 else if(preview)image=take(n-1,'02_forecast');
 if(image){
  display(image,now,x,y,w,hh);
  if(launch){
    layer(landing,()=>panel(x,y,w,hh,null,jade,12,5))
  }
  const cue=current&&s.h>=0&&s.h<.10;
  if(cue)layer(1-ramp(s.h,0,.10),()=>panel(x,y,w,hh,null,'#e9fff9',12,6));
  panel(x,y,w,hh,null,'#102e4933',12,1.2);
  if(preview)layer(.88,()=>panel(x,y,w,hh,null,sea,12,3));
 }else{
  ctx.save();ctx.setLineDash([8,7]);panel(x,y,w,hh,'#eaf0f5','#bdcfdf',12,2);ctx.restore();
  const cx=x+w/2,cy=y+hh/2;
  ctx.beginPath();ctx.arc(cx,cy-27,29,0,T);ctx.strokeStyle='#87a0b6';ctx.lineWidth=3;ctx.stroke();
  poly([[cx,cy-45],[cx,cy-27],[cx+15,cy-19]],'#87a0b6',3);
  string('Waiting for forecast',cx,cy+46,26,'#647e96',550,'center')
 }
 const filled=current?s.step/16:past?1:0;
 const m=40;
 if(current)beacon(m+6,197,azure,6);
 else dot(m+6,197,6,col);
 label('CHUNK '+zero(n),m+29,205,23,col,'left',1.4);
 const lines=current?['Robot','executing']:past?['Execution','complete']:preview?['Predicted','start frame']:['Next','execution'];
 string(lines[0],m,268,40,current?navy:col,740);
 string(lines[1],m,313,39,current?navy:col,740);
 barBlocks(m,349,220,12,filled,current?azure:'#6d90ac');
 label(sec(current?s.frame:now),m,403,28,col,'left',.55);
 if(current){
   const xx=x+(w-12)*filled+6;
   line(x+6,foot-7,xx,foot-7,azure,5);
 }
 if(landing>0)layer(landing,()=>panel(13,execTop,872,foot-execTop,null,azure,15,5))
}
function horizon(s,j,active,elapsed){
 const c=active?sea:elapsed?sub:'#8a9caf';
 dash(450,469,889,469,c,2);tip(452,469,Math.PI,c,12);line(449,456,449,481,c,2.2);
 string('Forecast horizon',473,511,26,c,630);
 fontMath('h',689,511,31,c);
 label('= 8 steps',716,510,23,c,'left',0)
}
function chip(x,y,w,h,title,primary,bg,active,muted){
 panel(x,y,w,h,active?primary:muted?'#eff3f8':bg,muted?edge:primary,12,2.2);
 string(title,x+w/2,y+h/2+12,33,active?white:muted?'#8193a5':primary,730,'center')
}
function pendingBar(x,y,w,h,amount,c){
 rect(x,y,w,h,'#c7d6de',3);
 if(amount>0)rect(x,y,w*clamp(amount),h,c,3)
}
function nextAction(r,x,y,w,amount,active){
 const lo=Math.min(...r.z),hi=Math.max(...r.z),scale=Math.max(22,hi-lo);
 const dx=w/16;
 for(let k=0;k<16;k++){
  const h=15+19*(.5+(r.z[k]-(lo+hi)/2)/scale);
  rect(x+dx*k,y+33-(active?h:20),dx-3.1,active?h:20,'#d1deea',2);
  const fill=clamp(amount*16-k);
  if(fill>0)rect(x+dx*k,y+33-h*fill,dx-3.1,h*fill,azure,2)
 }
}
function stage(s,n,j){
 const r=D.rows[n-1],x=sx+stepW*(j-1);
 const t=n*16;
 const current=n===s.n&&!s.last,past=n<s.n||s.last;
 const h=past?1:current?s.h:-1;
 const start=current&&h>=0&&h<.49,exec=current&&h>=.49&&h<.86;
 const seen=h>=0,available=h>=.35,planned=h>=.86,early=h>=-.25&&h<0;
 const sig=h>=-.25?take(n,early?'00_lag2':'01_input'):null;
 const active=n<=s.n;
 const obsColor=early?'#975913':seen?navy:'#768da3';
 let wmImage=null;
 if(seen&&h>=.066){
   const k=Math.min(7,Math.floor(h*7/.29+1e-6));
   wmImage=k===7?take(n,'02_forecast'):take(n,'solver/step_'+zero(k))
 }
 ctx.save();ctx.translate(x,0);
 execution(s,n,j,h);
 horizon(s,j,current&&h>=0,past);
 // The observation briefly shows the two-frame-earlier context, and
 // updates to the true t-h frame before the model accepts its inputs.
 const obsX=31,obsY=506,obsW=263,obsH=119;
 string(early?'Earlier':'Observation',obsX,493,27,obsColor,685);
 if(early)label('−100 ms',obsX+obsW,493,21,obsColor,'right',0);
 else sym('o',j+1,obsX+178,492,obsColor,31,'',true);
 boxPicture(sig,roi(t-8),obsX,obsY,obsW,obsH,seen?'#557189':'#cd8523',start,name(t-8));
 if(sig){
   rect(obsX+8,obsY+obsH-34,82,28,'#031a30ce',5);
   label(name(early?t-10:t-8),obsX+49,obsY+obsH-13,18,white,'center',0)
 }
 // Current prefix and observation converge at the green WM.
 const branch=163;
 wire([[0,649],[337,649]],sea,ramp(h,-.01,.095),active);
 if(!seen)line(branch,625,branch,649,active?'#7992aa':'#cbd7e3',2.5);
 else line(branch,625,branch,649,sea,3.6);
 dot(branch,649,6,seen?sea:active?sub:edge);
 dot(0,649,5.5,active?navy:edge);
 string('Action prefix',29,699,27,active?navy:faint,635);
 sym('M',j+1,215,698,active?navy:faint,30);
 fontMath(',h',261,704,20,active?navy:faint);
 for(let k=0;k<8;k++){
   const xx=30+k*33;
   rect(xx,721,26,19,seen?mint:'#e3eaf1',4);
   if(seen)panel(xx,721,26,19,null,'#8ec5b0',4,1.25);
   if(h>k/8)rect(xx,721,26*clamp(h*8-k),19,jade,4);
 }
 // A single RGB target goes from WM into policy. Seven solver updates.
 chip(338,613,273,68,'World Model',sea,mint,start,(!active||(!seen&&!past)));
 wire([[474,682],[474,705]],sea,ramp(h,.07,.13),active);
 const predX=339,predY=743,predW=272,predH=118;
 boxPicture(wmImage,roi(t),predX,predY,predW,predH,sea,start,name(t));
 if(start){
  pendingBar(345,600,256,5,ramp(h,0,.35),jade);
  const f=ramp(h,.09,.34);
  if(h<.35)line(predX+predW*f,749,predX+predW*f,857,'#edfef8bd',2.5)
 }
 // Node title is separate from the photo so the ball remains fully visible.
 panel(339,705,272,45,available?mint:'#eff4f7',null,7);
 string('Predicted',373,735,25,available?sea:faint,640);
 sym('o',j+1,530,734,available?sea:faint,30,'^');
 // The estimated robot state goes straight to the VLA.
 const stateX=30,sy=919;
 wire([[0,sy],[636,sy]],blue,ramp(h,.38,.50),active);
 dot(0,sy,5.5,active?navy:edge);
 string('State',stateX,961,27,active?navy:faint,630);
 sym('s',j+1,113,957,active?navy:faint,31,'~');
 wire([[474,861],[474,886],[636,886]],sea,ramp(h,.35,.49),active);
 chip(637,856,205,81,'VLA',blue,sky,exec,!active||!available);
 wire([[740,938],[740,958]],blue,ramp(h,.55,.66),active);
 const actionP=ramp(h,.54,.86);
 panel(595,959,253,63,planned?sky:'#f1f5f9',null,9);
 string('Action',606,999,24,planned?blue:faint,620);
 sym('U',j+1,694,997,planned?blue:faint,27);
 nextAction(r,742,972,101,actionP,h>=.54);
 // The return path is the exact same column as the t_{k+1} boundary.
 const filled=ramp(h,.86,1);
 wire([[848,990],[898,990],[898,foot+1]],blue,filled,active);
 if(planned&&current)layer(ramp(h,.958,1),()=>beacon(898,foot+8,azure,10));
 if(j===2)for(let m=0;m<3;m++)dot(914+10*m,990,2.6,planned?blue:faint);
 ctx.restore()
}
function cursor(s){
 const pos=sx+stepW*(s.slot-1+s.step/16);
 const col=s.h<0?navy:s.h<.49?sea:blue;
 const launch=sx+stepW*(s.slot-1)+stepW/2;
 line(sx,bar,pos,bar,blue,4);
 if(s.h>=0){
  line(launch,bar,pos,bar,col,5);
  dot(launch,bar,6,sea);
  layer(.7,()=>dash(launch,bar+4,launch,execTop,sea,2.2))
 }
 beacon(pos,bar,col,9);
 for(let j=0;j<3;j++)dot(sx+stepW*j,bar,4,navy)
}
function draw(i){
 const s=at(i);
 ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.lineJoin='round';ctx.lineCap='round';ctx.globalAlpha=1;
 rect(0,0,W,H,paper);ctx.save();ctx.translate(0,-18);rail(s);
 stage(s,s.origin,1);
 stage(s,s.origin+1,2);
 cursor(s);transfer(s);
 // On the first transition of the replay, track the incoming
 // physical image across the page break instead of jumping 900 px.
 if(s.n===2&&s.k<17){
   const k=ramp(s.k,1,17);
   const im=footage(s.pos),x=sx+290+stepW*(1-k);
   rect(sx+290,161,587,269,'#edf5ff',11);
   display(im,s.pos,x,161,587,269);
   panel(x,161,587,269,null,blue,11,3)
 }
 ctx.restore();return s
}

function transfer(s){
 if(s.last)return;
 const {h,slot,n}=s;
 const x=sx+(slot-1)*stepW;
 // Carry the exact RGB target to its scheduled place on the upper lane.
 if(slot===1&&h>.345&&h<.455){
   const k=(h-.345)/.11,u=smooth(k),w=lerp(272,587,u),hh=lerp(118,269,u);
   const xx=lerp(x+339,x+stepW+290,u),yy=lerp(743,161,u)-92*Math.sin(Math.PI*u);
   const pic=take(n,'02_forecast');
   const src=roi(s.t);
   ctx.save();ctx.shadowColor='#0a69543a';ctx.shadowOffsetY=10*pixelRatio;ctx.shadowBlur=26*pixelRatio;
   panel(xx-4,yy-4,w+8,hh+8,white,null,15);ctx.restore();
   clipped(xx,yy,w,hh,12,()=>crop(pic,src,xx,yy,w,hh));
   panel(xx,yy,w,hh,null,sea,12,3.3);
 }
 // A tracer follows the same time boundary as the returning actions.
 if(s.k<16&&s.ix>0){
   const u=ramp(s.k,0,16);
   const strength=1-ramp(s.k,9,16);
   layer(strength,()=>{
     line(x,foot,x,lerp(foot,bar,u),azure,5);
     beacon(x,lerp(foot,bar,u),blue,8)
   })
 }
}

// All times map to the same 2,112 ticks as the original animation.
const $=id=>document.getElementById(id);
const canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d',{alpha:false});
const player=$('player'),wrap=$('frame'),slider=$('seek'),jump=$('jump');
const duration=liveEnd+tail, fps=40;
const track=new Audio();
track.preload='none';track.hidden=true;track.id='score';document.body.append(track);
const getFile=file=>'media/'+file;
const sheets=new Map(),pending=new Map(),deps=[];
for(let i=0;i<duration;i++)deps.push(D.runs[i]||deps[i-1]);
let pixelRatio=1,focused=false,overview=false;
let index=0,shown=-1,clock=0,last=0,speed=1,raf=0,version=0,loadTimer;
let loading=false,running=false,audible=false,failed=false,manual=false,visible=false,ready=false;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const memo=new Set();
function frame(id){
    const [page,width,ox,oy,ax,ay]=D.atlas[id];
    const tile=sheets.get(page);
    if(!tile)throw new Error('Unavailable tile '+id);
    return {tile,width,ox,oy,ax,ay};
}
function blit(m,x,y,w,h,dx,dy,dw,dh){
    ctx.drawImage(m.tile,m.ox+x*m.ax,m.oy+y*m.ay,w*m.ax,h*m.ay,dx,dy,dw,dh);
}
function prune(){
    for(const k of sheets.keys()){
        if(sheets.size<=9)break;
        if(!memo.has(k)){const img=sheets.get(k); if(img.close)img.close(); sheets.delete(k)}
    }
}
function request(k){
    if(sheets.has(k))return Promise.resolve();
    if(pending.has(k))return pending.get(k);
    const task=(async()=>{
        const pic=new Image();
        pic.decoding='async';
        pic.src=getFile(k+'.webp');
        await pic.decode();
        const result=window.createImageBitmap?await createImageBitmap(pic):pic;
        sheets.set(k,result);
        prune();
    })().finally(()=>pending.delete(k));
    pending.set(k,task);
    return task;
}
function prime(){
    memo.clear();
    const stop=Math.min(duration-1,index+Math.round(32*Math.max(1,speed)));
    for(let j=index;j<=stop && memo.size<9;j++)for(const k of deps[j])memo.add(k);
    for(const k of memo){
        if(pending.size>=4)break;
        if(!sheets.has(k))request(k).catch(()=>{});
    }
    prune();
}
function toggleBtn(id,on,txt){
    const btn=$(id);
    btn.setAttribute('aria-pressed',String(on));
    btn.setAttribute('aria-label',txt);
    btn.title=txt;
}
function timeText(j){
    const v=j===duration-1?52.8:j/fps;
    return '0:'+v.toFixed(1).padStart(4,'0');
}
function report(){
    const s=at(index);
    slider.value=index;
    slider.style.setProperty('--p',(100*index/(duration-1))+'%');
    slider.setAttribute('aria-valuetext',timeText(index)+', chunk '+s.n);
    $('elapsed').textContent=timeText(index);
    jump.value=String(s.ix);
    $('chunkid').textContent='Chunk '+zero(s.n);
    jump.title=chapters[s.ix];
    $('prev').disabled=s.ix===0;
    $('next').disabled=s.ix===18;
}
function paint(){
    const state=at(index);
    const narrow=focused&&!overview;
    const scale=Math.min(canvas.width/(narrow?960:W),canvas.height/H);
    const offset=narrow?(state.slot-1)*960:0;
    ctx.setTransform(1,0,0,1,0,0);
    ctx.fillStyle=paper;
    ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.setTransform(scale,0,0,scale,Math.round((canvas.width-(narrow?960:W)*scale)/2-offset*scale),Math.round((canvas.height-H*scale)/2));
    pixelRatio=scale;
    draw(index);
    shown=index;
    canvas.dataset.tick=index;
    canvas.dataset.chunk=state.n;
    canvas.setAttribute('aria-label','Action chunk '+state.n+' of 19, '+({exec:'robot executing',wm:'world model forecasting',vla:'VLA planning',ready:'next actions ready',landed:'complete'})[state.phase]);
    report();
}
function resize(){
    const rect=wrap.getBoundingClientRect();
    if(!rect.width||!rect.height)return;
    focused=rect.width/rect.height<1.2;
    const dpr=Math.min(3,Math.max(1.5,window.devicePixelRatio||1));
    const k=Math.min(dpr,3840/rect.width,2160/rect.height);
    canvas.width=Math.round(rect.width*k);canvas.height=Math.round(rect.height*k);
    shown=-1;
    if(ready&&!failed)present();
}
function audioError(e){
    if(e.name==='AbortError')return;
    audible=false;
    track.pause();
    toggleBtn('sound',false,'Enable soundtrack');
    $('status').textContent='Audio unavailable. The animation will continue silently.';
}
// Some static servers ignore byte ranges. In that case Chrome seeks to zero
// on every sync attempt. Give it a seekable local copy of the short score.
track.addEventListener('canplay',async()=>{
    if(!track.src.startsWith('http') || (track.seekable.length && track.seekable.end(0)>0))return;
    track.pause();
    try{
        const response=await fetch(track.src);
        if(!response.ok)throw new Error('Cannot load soundtrack');
        track.src=URL.createObjectURL(await response.blob());
        audio();
    }catch(e){audioError(e)}
},{once:true});
function audio(){
    if(!audible||!running||loading){track.pause();return}
    if(!track.getAttribute('src'))track.src=getFile('score.mp3');
    track.playbackRate=speed;
    if(Math.abs(track.currentTime-clock/fps)>.13)track.currentTime=clock/fps;
    if(track.paused && clock<duration-1){
        track.play().catch(audioError);
    }
}
function error(e){
    console.error(e);failed=true;loading=false;setPlaying(false);
    clearTimeout(loadTimer);$('loading').hidden=true;$('failed').hidden=false;
}
function present(){
    if(!ready||failed)return;
    const required=deps[index];
    if(required.every(k=>sheets.has(k))){
        if(loading){version++;loading=false;clearTimeout(loadTimer);last=performance.now();audio()}
        $('loading').hidden=true;
        if(shown!==index)paint();
        if(running){prime();schedule()}
        return;
    }
    loading=true;
    const token=++version;
    track.pause();
    memo.clear();
    for(const k of required)memo.add(k);
    clearTimeout(loadTimer);loadTimer=setTimeout(()=>{$('loading').hidden=false},160);
    Promise.all(required.map(request)).then(()=>{
        if(token!==version)return;
        clearTimeout(loadTimer);loading=false;$('loading').hidden=true;
        paint();last=performance.now();audio();
        if(running){prime();schedule()}
    }).catch(e=>{if(token===version)error(e)});
}
function schedule(){
    if(!raf&&running&&!loading&&ready)raf=requestAnimationFrame(tick);
}
function tick(now){
    raf=0;
    if(!running||loading||!ready)return;
    clock+=Math.max(0,now-last)*fps*speed/1000;last=now;
    const next=Math.min(duration-1,Math.floor(clock));
    if(next!==index){index=next;present()}
    if(clock>=duration){
        // At high speeds some browsers start the audio pipeline a few ticks late.
        // Hold the last diagram until the short fade completes, bounded on stalls.
        if(audible&&!track.paused&&!track.ended&&clock<duration+fps*.35){schedule();return}
        clock=duration-1;setPlaying(false);return;
    }
    if(audible && !loading && !track.paused && !track.seeking && Math.abs(track.currentTime-clock/fps)>.20)track.currentTime=clock/fps;
    schedule();
}
function setPlaying(on){
    running=on&&!failed;
    if(raf)cancelAnimationFrame(raf);
    raf=0;
    if(running&&index===duration-1)index=clock=0;
    toggleBtn('toggle',running,running?'Pause':(index===duration-1?'Replay':'Play'));
    last=performance.now();
    if(running)present();
    audio();
}
function toggle(){manual=true;setPlaying(!running)}
function seek(to){
    index=clock=Math.max(0,Math.min(duration-1,Math.round(to)));
    last=performance.now();
    report();
    if(!running)toggleBtn('toggle',false,index===duration-1?'Replay':'Play');
    present();
    if(track.getAttribute('src'))track.currentTime=clock/fps;
    $('status').textContent='Chunk '+at(index).n+', '+timeText(index);
}
const chapters=['Waiting for the ball','Preparing to move','Turning','Reaching down','Approaching the belt','Aligning','Closing in','Grasping','Holding the ball','Lifting the ball','Moving to the bowl','Lowering the ball','Placing','Releasing','Withdrawing','Clearing the bowl','Returning','Reaching home','At rest'];
for(let i=0;i<19;i++)jump.add(new Option('Chunk '+zero(i+1)+'  ·  '+chapters[i],String(i)));
function jumpTo(i){seek(times[Math.min(18,Math.max(0,i))])}
$('toggle').onclick=toggle;
canvas.onclick=toggle;
$('prev').onclick=()=>jumpTo(at(index).ix-1);
$('next').onclick=()=>jumpTo(at(index).ix+1);
jump.onchange=()=>jumpTo(Number(jump.value));
slider.oninput=()=>seek(Number(slider.value));
let resumeSeek=false;
slider.onpointerdown=()=>{resumeSeek=running;if(running)setPlaying(false)};
function endScrub(){if(resumeSeek){resumeSeek=false;setPlaying(true)}}
window.addEventListener('pointerup',endScrub);
window.addEventListener('pointercancel',endScrub);
$('rate').onchange=()=>{speed=Number($('rate').value);track.playbackRate=speed};
$('sound').onclick=()=>{
    audible=!audible;toggleBtn('sound',audible,audible?'Mute soundtrack':'Enable soundtrack');
    audio();
};
$('focus').onclick=()=>{
    overview=!overview;
    toggleBtn('focus',overview,overview?'Follow active chunk':'Show both chunks');
    shown=-1;present();
};
$('retry').onclick=()=>location.reload();
$('full').onclick=async()=>{
    try{
        if(document.fullscreenElement)await document.exitFullscreen();
        else if(document.fullscreenEnabled)await player.requestFullscreen();
        else window.open(location.href,'_blank','noopener');
    }catch(e){window.open(location.href,'_blank','noopener')}
};
document.addEventListener('fullscreenchange',()=>{
    toggleBtn('full',!!document.fullscreenElement,document.fullscreenElement?'Exit full screen':'Full screen');
    requestAnimationFrame(resize);
});
document.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey||e.target.tagName==='SELECT')return;
    if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();toggle()}
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
        e.preventDefault();manual=true;setPlaying(false);
        seek(index+(e.key==='ArrowRight'?1:-1)*(e.shiftKey?40:1));
    }
});
let autoResume=false;
function visibility(){
    if(!visible||document.hidden){
        if(running){autoResume=true;setPlaying(false)}
    }else if(autoResume||(!manual&&!reduced.matches&&index===0)){
        autoResume=false;setPlaying(true);
    }
}
new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting && entry.intersectionRatio>.15;visibility();
},{threshold:[0,.16]}).observe(wrap);
document.addEventListener('visibilitychange',visibility);
new ResizeObserver(resize).observe(wrap);
report();resize();
Promise.all(['800 40px Manrope','650 34px Inter','550 22px Jet','italic 500 36px STIX'].map(f=>document.fonts.load(f)))
.then(()=>{ready=true;present()}).catch(error);

})();
