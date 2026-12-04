(function(){
"use strict";
/* Keep the home-page water effect visible even when device motion preferences are enabled. */
var layer=document.createElement("div");layer.id="hfx-rain-layer";layer.setAttribute("aria-hidden","true");layer.style.cssText="position:fixed!important;inset:0!important;top:0!important;right:0!important;bottom:0!important;left:0!important;width:100vw!important;height:100vh!important;height:100dvh!important;margin:0!important;padding:0!important;transform:none!important;overflow:hidden!important;pointer-events:none!important;z-index:2147482000!important;background:transparent!important";
var canvas=document.createElement("canvas");canvas.id="hfx-rain";canvas.setAttribute("aria-hidden","true");canvas.style.cssText="position:absolute!important;inset:0!important;top:0!important;left:0!important;width:100%!important;height:100%!important;margin:0!important;transform:none!important;pointer-events:none!important;background:transparent!important";
/* Fixed viewport layer is independent of document scroll coordinates; canvas stays inside it. */document.documentElement.appendChild(layer);layer.appendChild(canvas);var ctx=canvas.getContext("2d",{alpha:true});if(!ctx)return;
var drops=[],particles=[],rings=[],w=0,h=0,dpr=1,last=0,burstClock=0,noise=[];
function rand(a,b){return a+Math.random()*(b-a)}
function resize(){w=layer.clientWidth||innerWidth;h=layer.clientHeight||innerHeight;dpr=Math.min(devicePixelRatio||1,1.5);canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);noise=Array.from({length:Math.ceil(w/12)+3},()=>rand(-1,1));drops=Array.from({length:Math.max(48,Math.min(95,Math.round(w*h/14500)))},()=>({x:rand(0,w),y:rand(-h,h),prevTip:null,speed:rand(1.1,2.1),drift:rand(-.45,.45),len:rand(8,13),width:rand(1.1,1.7),alpha:rand(.24,.38)}))}
function surface(x,t){/* Fixed waterline: keep the river's upper edge completely stationary; flow is shown only by internal current streaks and splash particles. */return h-Math.min(12,Math.max(8,h*.012))}
function burst(x,t){var y=surface(x,t),count=Math.floor(rand(3,5));rings.push({x:x,y:y,rx:1.5,ry:.7,life:25,max:25});for(var i=0;i<count;i++){var angle=rand(-Math.PI*.82,-Math.PI*.18),v=rand(.9,1.7);particles.push({x:x+rand(-3,3),y:y-rand(0,2),vx:Math.cos(angle)*v,vy:Math.sin(angle)*rand(1.4,2.3),r:rand(.8,1.45),life:rand(18,32),max:32})}
for(var j=0;j<rand(0,2);j++){particles.push({x:x+rand(-5,5),y:y-rand(1,3),vx:rand(-.65,.65),vy:rand(-1.4,-.7),r:rand(.55,.9),life:rand(12,20),max:20})}}
function drawWater(t,dt){var base=h-Math.min(12,Math.max(8,h*.012));
/* Soft white water volume: no dark/blue fill and no hard horizontal wall. */
var g=ctx.createLinearGradient(0,base-18,0,h);g.addColorStop(0,"rgba(174,207,224,.72)");g.addColorStop(.35,"rgba(195,220,232,.68)");g.addColorStop(1,"rgba(220,237,245,.76)");
ctx.beginPath();ctx.moveTo(0,h);for(var x=0;x<=w;x+=3)ctx.lineTo(x,surface(x,t));ctx.lineTo(w,h);ctx.closePath();ctx.fillStyle=g;ctx.fill();
/* Broken, irregular glints and foam fragments—never a continuous crest stroke. */
for(var k=0;k<Math.ceil(w/110);k++){var fx=((k*137+t*3.5)%(w+24))-12,fy=surface(fx,t)-.6;ctx.beginPath();ctx.moveTo(fx,fy);ctx.quadraticCurveTo(fx+3,fy-1.1,fx+7,fy+.15);ctx.strokeStyle="rgba(143,177,195,.22)";ctx.lineWidth=.65;ctx.lineCap="round";ctx.stroke()}
/* Fine horizontal current streaks travel from left to right inside the thin river. */ 
for(var s=0;s<Math.ceil(w/42);s++){var sx=((s*53+t*24)% (w+36))-18,sy=base+10+((s*17)%Math.max(12,(h-base-12)));ctx.beginPath();ctx.moveTo(sx,sy);ctx.lineTo(sx+rand(9,25),sy+rand(-.8,.8));ctx.strokeStyle="rgba(133,174,196,"+rand(.32,.48)+")";ctx.lineWidth=rand(.7,1.1);ctx.lineCap="round";ctx.stroke()}
burstClock+=dt;if(burstClock>rand(5,8)){burstClock=0;burst(rand(w*.02,w*.98),t)}
for(var z=rings.length-1;z>=0;z--){var ring=rings[z];ring.rx+=.85*dt;ring.ry+=.18*dt;ring.life-=dt;if(ring.life<=0){rings.splice(z,1);continue}ctx.beginPath();ctx.ellipse(ring.x,ring.y+1,ring.rx,ring.ry,0,0,Math.PI*2);ctx.strokeStyle="rgba(165,185,195,"+(.46*ring.life/ring.max)+")";ctx.lineWidth=1.1;ctx.stroke();ctx.beginPath();ctx.ellipse(ring.x,ring.y+2,ring.rx*.68,ring.ry*.7,0,0,Math.PI*2);ctx.strokeStyle="rgba(125,150,165,"+(.25*ring.life/ring.max)+")";ctx.lineWidth=.7;ctx.stroke()}
for(var q=particles.length-1;q>=0;q--){var p=particles[q];p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=.14*dt;p.vx*=.985;p.life-=dt;if(p.life<=0||p.y>h){particles.splice(q,1);continue}
var a=Math.min(1,p.life/p.max);ctx.beginPath();ctx.ellipse(p.x,p.y,p.r*.65,p.r*1.35,Math.atan2(p.vy,p.vx),0,Math.PI*2);ctx.fillStyle="rgba(130,155,168,"+(.42+.22*a)+")";ctx.fill();ctx.beginPath();ctx.ellipse(p.x-p.r*.18,p.y-p.r*.25,p.r*.16,p.r*.28,0,0,Math.PI*2);ctx.fillStyle="rgba(255,255,255,"+(.48*a)+")";ctx.fill()}}
function frame(time){if(time-last<24){requestAnimationFrame(frame);return}var dt=Math.min((time-last||16.7)/16.7,2);last=time;ctx.clearRect(0,0,w,h);var t=time/1000;drawWater(t,dt);
var chart=document.querySelector("#chartWrap,.chartwrap,.chart-wrapper");
var rect=chart?chart.getBoundingClientRect():null;
for(var i=0;i<drops.length;i++){var d=drops[i];d.x+=d.drift*dt;d.y+=d.speed*dt;var tip=d.y+d.len*.52,waterY=surface(d.x,t);if(d.prevTip!==null&&d.prevTip<waterY&&tip>=waterY){burst(d.x,t);d.x=rand(0,w);d.y=rand(-50,-10);d.prevTip=null;continue}d.prevTip=tip;if(d.y-d.len>h){d.x=rand(0,w);d.y=rand(-50,-10);d.prevTip=null;continue}
if(rect&&d.x>=rect.left-d.width&&d.x<=rect.right+d.width&&d.y+d.len>=rect.top&&d.y-d.len<=rect.bottom)continue;
var fade=Math.max(.2,Math.min(1,Math.min(d.x,w-d.x,d.y,h-d.y)/90)),a=d.alpha*fade;
ctx.save();ctx.translate(d.x,d.y);ctx.rotate(d.drift*.045);ctx.beginPath();ctx.moveTo(0,-d.len*.52);ctx.bezierCurveTo(d.width*.5,-d.len*.1,d.width*.62,d.len*.2,d.width*.35,d.len*.4);ctx.bezierCurveTo(d.width*.12,d.len*.58,-d.width*.12,d.len*.58,-d.width*.35,d.len*.4);ctx.bezierCurveTo(-d.width*.62,d.len*.2,-d.width*.5,-d.len*.1,0,-d.len*.52);ctx.closePath();ctx.fillStyle="rgba(119,170,201,"+(a*.48)+")";ctx.fill();ctx.strokeStyle="rgba(99,151,183,"+(a*.38)+")";ctx.lineWidth=.35;ctx.stroke();ctx.restore()}
requestAnimationFrame(frame)}
addEventListener("resize",resize,{passive:true});if(visualViewport){visualViewport.addEventListener("resize",resize,{passive:true})}document.addEventListener("visibilitychange",function(){if(!document.hidden){resize();ctx.clearRect(0,0,w,h);last=0;requestAnimationFrame(frame)}});addEventListener("pageshow",function(){resize();last=0;requestAnimationFrame(frame)},{passive:true});resize();requestAnimationFrame(frame);
})();