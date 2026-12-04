(function(){
"use strict";
/* Keep the home-page water effect visible even when device motion preferences are enabled. */
var canvas=document.createElement("canvas");canvas.id="hfx-rain";canvas.setAttribute("aria-hidden","true");
canvas.style.cssText="position:fixed!important;top:0!important;left:0!important;right:auto!important;bottom:auto!important;width:100vw!important;height:100vh!important;margin:0!important;transform:none!important;pointer-events:none;z-index:2147482000;background:transparent";
/* Mount directly under the root element so page/body scrolling cannot carry the water layer. */
document.documentElement.appendChild(canvas);var ctx=canvas.getContext("2d",{alpha:true});if(!ctx)return;
var drops=[],particles=[],rings=[],w=0,h=0,dpr=1,last=0,burstClock=0,noise=[];
function rand(a,b){return a+Math.random()*(b-a)}
function resize(){w=innerWidth;h=innerHeight;dpr=Math.min(devicePixelRatio||1,1.5);canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);canvas.style.width=w+"px";canvas.style.height=h+"px";ctx.setTransform(dpr,0,0,dpr,0,0);noise=Array.from({length:Math.ceil(w/12)+3},()=>rand(-1,1));drops=Array.from({length:Math.max(48,Math.min(95,Math.round(w*h/14500)))},()=>({x:rand(0,w),y:rand(-h,h),prevTip:null,speed:rand(1.1,2.1),drift:rand(-.45,.45),len:rand(16,25),width:rand(2.5,4.0),alpha:rand(.62,.82)}))}
function surface(x,t){var n=x/12,i=Math.floor(n),mix=n-i;var rough=(noise[i]||0)*(1-mix)+(noise[i+1]||0)*mix;return h-Math.min(12,Math.max(8,h*.012))+Math.sin(x*.011-t*1.35)*2.1+Math.sin(x*.027-t*2.1)*1.15+Math.sin(x*.004-t*.65)*2.5+rough*1.5+Math.sin(x*.065-t*3.0)*.7}
function burst(x,t){var y=surface(x,t),count=Math.floor(rand(5,12));rings.push({x:x,y:y,rx:2,ry:1,life:32,max:32});for(var i=0;i<count;i++){var angle=rand(-Math.PI*.94,-Math.PI*.06),v=rand(.8,3.6);particles.push({x:x+rand(-9,9),y:y-rand(0,4),vx:Math.cos(angle)*v,vy:Math.sin(angle)*v-rand(.2,1.4),r:rand(.7,2.4),life:rand(24,54),max:54})}
for(var j=0;j<rand(1,4);j++){particles.push({x:x+rand(-18,18),y:y-rand(1,7),vx:rand(-1.6,1.6),vy:rand(-2.8,-.8),r:rand(.4,1.1),life:rand(13,27),max:27})}}
function drawWater(t,dt){var base=h-Math.min(12,Math.max(8,h*.012));
/* Soft white water volume: no dark/blue fill and no hard horizontal wall. */
var g=ctx.createLinearGradient(0,base-18,0,h);g.addColorStop(0,"rgba(174,207,224,.72)");g.addColorStop(.35,"rgba(195,220,232,.68)");g.addColorStop(1,"rgba(220,237,245,.76)");
ctx.beginPath();ctx.moveTo(0,h);for(var x=0;x<=w;x+=3)ctx.lineTo(x,surface(x,t));ctx.lineTo(w,h);ctx.closePath();ctx.fillStyle=g;ctx.fill();
/* Broken, irregular glints and foam fragments—never a continuous crest stroke. */
for(var k=0;k<Math.ceil(w/20);k++){if(Math.random()>.48)continue;var fx=rand(0,w),fy=surface(fx,t)-rand(0,3);ctx.beginPath();ctx.moveTo(fx,fy);ctx.quadraticCurveTo(fx+rand(2,9),fy-rand(1,5),fx+rand(5,17),fy+rand(-2,2));ctx.strokeStyle="rgba(143,177,195,"+rand(.42,.65)+")";ctx.lineWidth=rand(.7,1.3);ctx.lineCap="round";ctx.stroke()}
/* Fine horizontal current streaks travel from left to right inside the thin river. */ 
for(var s=0;s<Math.ceil(w/42);s++){var sx=((s*53+t*24)% (w+36))-18,sy=base+10+((s*17)%Math.max(12,(h-base-12)));ctx.beginPath();ctx.moveTo(sx,sy);ctx.lineTo(sx+rand(9,25),sy+rand(-.8,.8));ctx.strokeStyle="rgba(133,174,196,"+rand(.32,.48)+")";ctx.lineWidth=rand(.7,1.1);ctx.lineCap="round";ctx.stroke()}
burstClock+=dt;if(burstClock>rand(2.5,4.5)){burstClock=0;burst(rand(w*.02,w*.98),t)}
for(var z=rings.length-1;z>=0;z--){var ring=rings[z];ring.rx+=1.35*dt;ring.ry+=.22*dt;ring.life-=dt;if(ring.life<=0){rings.splice(z,1);continue}ctx.beginPath();ctx.ellipse(ring.x,ring.y+1,ring.rx,ring.ry,0,0,Math.PI*2);ctx.strokeStyle="rgba(165,185,195,"+(.9*ring.life/ring.max)+")";ctx.lineWidth=1.1;ctx.stroke();ctx.beginPath();ctx.ellipse(ring.x,ring.y+2,ring.rx*.72,ring.ry*.75,0,0,Math.PI*2);ctx.strokeStyle="rgba(125,150,165,"+(.65*ring.life/ring.max)+")";ctx.lineWidth=.7;ctx.stroke()}
for(var q=particles.length-1;q>=0;q--){var p=particles[q];p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=.19*dt;p.vx*=.985;p.life-=dt;if(p.life<=0||p.y>h){particles.splice(q,1);continue}
var a=Math.min(1,p.life/p.max);ctx.beginPath();ctx.ellipse(p.x,p.y,p.r*.65,p.r*1.35,Math.atan2(p.vy,p.vx),0,Math.PI*2);ctx.fillStyle="rgba(130,155,168,"+(.72+.28*a)+")";ctx.fill();ctx.beginPath();ctx.ellipse(p.x-p.r*.18,p.y-p.r*.25,p.r*.16,p.r*.28,0,0,Math.PI*2);ctx.fillStyle="rgba(255,255,255,"+(.82*a)+")";ctx.fill()}}
function frame(time){if(time-last<24){requestAnimationFrame(frame);return}var dt=Math.min((time-last||16.7)/16.7,2);last=time;ctx.clearRect(0,0,w,h);var t=time/1000;drawWater(t,dt);
var chart=document.querySelector("#chartWrap,.chartwrap,.chart-wrapper");
var rect=chart?chart.getBoundingClientRect():null;
for(var i=0;i<drops.length;i++){var d=drops[i];d.x+=d.drift*dt;d.y+=d.speed*dt;var tip=d.y+d.len*.52,waterY=surface(d.x,t);if(d.prevTip!==null&&d.prevTip<waterY&&tip>=waterY){burst(d.x,t);d.x=rand(0,w);d.y=rand(-50,-10);d.prevTip=null;continue}d.prevTip=tip;if(d.y-d.len>h){d.x=rand(0,w);d.y=rand(-50,-10);d.prevTip=null;continue}
if(rect&&d.x>=rect.left-d.width&&d.x<=rect.right+d.width&&d.y+d.len>=rect.top&&d.y-d.len<=rect.bottom)continue;
var fade=Math.max(.2,Math.min(1,Math.min(d.x,w-d.x,d.y,h-d.y)/90)),a=d.alpha*fade;
ctx.save();ctx.translate(d.x,d.y);ctx.rotate(d.drift*.045);ctx.beginPath();ctx.moveTo(0,-d.len*.52);ctx.bezierCurveTo(d.width*.5,-d.len*.1,d.width*.62,d.len*.2,d.width*.35,d.len*.4);ctx.bezierCurveTo(d.width*.12,d.len*.58,-d.width*.12,d.len*.58,-d.width*.35,d.len*.4);ctx.bezierCurveTo(-d.width*.62,d.len*.2,-d.width*.5,-d.len*.1,0,-d.len*.52);ctx.closePath();ctx.fillStyle="rgba(119,170,201,"+(a*.82)+")";ctx.fill();ctx.strokeStyle="rgba(99,151,183,"+(a*.78)+")";ctx.lineWidth=.65;ctx.stroke();ctx.beginPath();ctx.ellipse(-d.width*.12,-d.len*.12,d.width*.1,d.len*.16,-.3,0,Math.PI*2);ctx.fillStyle="rgba(239,248,255,"+(a*.9)+")";ctx.fill();ctx.restore()}
requestAnimationFrame(frame)}
addEventListener("resize",resize,{passive:true});document.addEventListener("visibilitychange",function(){if(!document.hidden){last=0;requestAnimationFrame(frame)}});resize();requestAnimationFrame(frame);
})();