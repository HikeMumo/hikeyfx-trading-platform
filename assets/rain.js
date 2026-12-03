(function(){
"use strict";
if(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
var canvas=document.createElement("canvas");canvas.id="hfx-rain";canvas.setAttribute("aria-hidden","true");
canvas.style.cssText="position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:2147482000;background:transparent";
document.body.appendChild(canvas);var ctx=canvas.getContext("2d",{alpha:true});if(!ctx)return;
var drops=[],particles=[],w=0,h=0,dpr=1,last=0,burstClock=0,noise=[];
function rand(a,b){return a+Math.random()*(b-a)}
function resize(){w=innerWidth;h=innerHeight;dpr=Math.min(devicePixelRatio||1,1.5);canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);canvas.style.width=w+"px";canvas.style.height=h+"px";ctx.setTransform(dpr,0,0,dpr,0,0);noise=Array.from({length:Math.ceil(w/12)+3},()=>rand(-1,1));drops=Array.from({length:Math.max(100,Math.min(360,Math.round(w*h/4800)))},()=>({x:rand(0,w),y:rand(-h,h),speed:rand(7,14),drift:rand(-.6,.6),len:rand(8,15),width:rand(3,6),alpha:rand(.42,.72)}))}
function surface(x,t){var n=x/12,i=Math.floor(n),mix=n-i;var rough=(noise[i]||0)*(1-mix)+(noise[i+1]||0)*mix;return h-Math.min(105,Math.max(62,h*.12))+Math.sin(x*.011+t*1.7)*8+Math.sin(x*.027-t*2.4)*4+Math.sin(x*.004+t*.8)*11+rough*9+Math.sin(x*.065+t*3.1)*2.5}
function burst(x,t){var y=surface(x,t),count=Math.floor(rand(12,28));for(var i=0;i<count;i++){var angle=rand(-Math.PI*.94,-Math.PI*.06),v=rand(1.5,6.8);particles.push({x:x+rand(-9,9),y:y-rand(0,4),vx:Math.cos(angle)*v,vy:Math.sin(angle)*v-rand(.2,1.4),r:rand(.7,2.4),life:rand(24,54),max:54})}
for(var j=0;j<rand(3,8);j++){particles.push({x:x+rand(-18,18),y:y-rand(1,7),vx:rand(-3,3),vy:rand(-4.8,-1.4),r:rand(.4,1.1),life:rand(13,27),max:27})}}
function drawWater(t,dt){
/* Bottom water collection rendered as broken turbulent pools, not one filled slab. */
var bottom=h,top=h-Math.min(118,Math.max(72,h*.145));
/* A low-opacity irregular underlayer provides depth while remaining almost white. */
var under=ctx.createLinearGradient(0,top,0,bottom);
under.addColorStop(0,"rgba(225,235,240,.38)");
under.addColorStop(.35,"rgba(210,225,232,.30)");
under.addColorStop(1,"rgba(245,250,252,.55)");
ctx.beginPath();ctx.moveTo(0,bottom);
for(var x=0;x<=w;x+=4){
 var y=top+Math.sin(x*.009+t*1.4)*8+Math.sin(x*.023-t*2.7)*5+Math.sin(x*.051+t*3.8)*2.8+(noise[Math.floor(x/12)]||0)*7;
 ctx.lineTo(x,y);
}
ctx.lineTo(w,bottom);ctx.closePath();ctx.fillStyle=under;ctx.fill();
/* Independent turbulent tongues and splashes, with gaps to avoid a uniform crest. */
for(var m=0;m<Math.max(8,Math.floor(w/48));m++){
 var cx=rand(0,w),width=rand(18,68),cy=top+rand(-8,24);
 ctx.beginPath();ctx.moveTo(cx-width, bottom);ctx.quadraticCurveTo(cx-width*.35,cy+rand(8,25),cx+rand(-10,10),cy);
 ctx.quadraticCurveTo(cx+width*.35,cy+rand(5,28),cx+width,bottom);ctx.closePath();
 ctx.fillStyle="rgba(218,232,238,"+rand(.12,.3)+")";ctx.fill();
}
/* Scattered foam flecks and glints instead of a continuous outline. */
for(var k=0;k<Math.ceil(w/5);k++){
 if(Math.random()>.22)continue;
 var fx=rand(0,w),fy=top+rand(-4,32);
 ctx.beginPath();ctx.ellipse(fx,fy,rand(1,7),rand(.5,2.1),rand(-.5,.5),0,Math.PI*2);
 ctx.fillStyle="rgba(255,255,255,"+rand(.55,.95)+")";ctx.fill();
}
/* Randomized bursts form visible individual droplets, arcs, and foam. */
burstClock+=dt;if(burstClock>rand(.18,.58)){burstClock=0;burst(rand(w*.015,w*.985),t)}
for(var q=particles.length-1;q>=0;q--){
 var p=particles[q];p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=.19*dt;p.vx*=.985;p.life-=dt;
 if(p.life<=0||p.y>h){particles.splice(q,1);continue}
 var a=Math.min(1,p.life/p.max);
 ctx.beginPath();ctx.ellipse(p.x,p.y,p.r*.7,p.r*1.45,Math.atan2(p.vy,p.vx),0,Math.PI*2);
 ctx.fillStyle="rgba(205,224,233,"+(.42+.48*a)+")";ctx.fill();
 ctx.beginPath();ctx.ellipse(p.x-p.r*.2,p.y-p.r*.25,p.r*.18,p.r*.32,0,0,Math.PI*2);
 ctx.fillStyle="rgba(255,255,255,"+(.9*a)+")";ctx.fill();
}
}
function frame(time){if(time-last<24){requestAnimationFrame(frame);return}var dt=Math.min((time-last||16.7)/16.7,2);last=time;ctx.clearRect(0,0,w,h);var t=time/1000;drawWater(t,dt);
var chart=document.querySelector("#chartWrap,.chartwrap,.chart-wrapper");
var rect=chart?chart.getBoundingClientRect():null;
for(var i=0;i<drops.length;i++){var d=drops[i];d.x+=d.drift*dt;d.y+=d.speed*dt;if(d.y-d.len>h){d.x=rand(0,w);d.y=rand(-50,-10);continue}
if(rect&&d.x>=rect.left-d.width&&d.x<=rect.right+d.width&&d.y+d.len>=rect.top&&d.y-d.len<=rect.bottom)continue;
var fade=Math.max(.12,Math.min(1,Math.min(d.x,w-d.x,d.y,h-d.y)/100)),a=d.alpha*fade;
ctx.save();ctx.translate(d.x,d.y);ctx.rotate(d.drift*.045);ctx.beginPath();ctx.moveTo(0,-d.len*.52);ctx.bezierCurveTo(d.width*.5,-d.len*.1,d.width*.62,d.len*.2,d.width*.35,d.len*.4);ctx.bezierCurveTo(d.width*.12,d.len*.58,-d.width*.12,d.len*.58,-d.width*.35,d.len*.4);ctx.bezierCurveTo(-d.width*.62,d.len*.2,-d.width*.5,-d.len*.1,0,-d.len*.52);ctx.closePath();ctx.fillStyle="rgba(205,219,226,"+(a*.9)+")";ctx.fill();ctx.strokeStyle="rgba(105,125,137,"+(a*.72)+")";ctx.lineWidth=.65;ctx.stroke();ctx.beginPath();ctx.ellipse(-d.width*.12,-d.len*.12,d.width*.1,d.len*.16,-.3,0,Math.PI*2);ctx.fillStyle="rgba(255,255,255,"+(a*.98)+")";ctx.fill();ctx.restore()}
requestAnimationFrame(frame)}
addEventListener("resize",resize,{passive:true});document.addEventListener("visibilitychange",function(){if(!document.hidden){last=0;requestAnimationFrame(frame)}});resize();requestAnimationFrame(frame);
})();