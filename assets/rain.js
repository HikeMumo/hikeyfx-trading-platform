(function(){
  "use strict";
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var canvas=document.createElement("canvas");
  canvas.id="hfx-rain";
  canvas.setAttribute("aria-hidden","true");
  canvas.setAttribute("role","presentation");
  canvas.style.cssText="position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:2147482000";
  document.body.appendChild(canvas);
  var ctx=canvas.getContext("2d",{alpha:true});
  if(!ctx)return;
  var drops=[],splashParticles=[],w=0,h=0,dpr=1,raf=0,last=0,splashClock=0;
  function rand(a,b){return a+Math.random()*(b-a)}
  function edgePoint(){
    var side=Math.random(),x,y;
    if(side<.25){x=rand(0,w*.22);y=rand(0,h)}
    else if(side<.5){x=rand(w*.78,w);y=rand(0,h)}
    else if(side<.75){x=rand(0,w);y=rand(0,h*.2)}
    else{x=rand(0,w);y=rand(h*.8,h)}
    if(Math.random()<.42){x=Math.random()<.5?rand(0,w*.13):rand(w*.87,w);y=Math.random()<.5?rand(0,h*.16):rand(h*.84,h)}
    return{x:x,y:y};
  }
  function makeDrop(initial){
    var p=edgePoint();
    return{x:p.x,y:initial?rand(-h,h):rand(-40,h*.15),len:rand(10,19),speed:rand(8,16),drift:rand(-.8,.8),width:rand(3.8,7.5),alpha:rand(.42,.78),bead:Math.random()<.65};
  }
  function resize(){
    var oldW=w,oldH=h;
    w=window.innerWidth;h=window.innerHeight;dpr=Math.min(window.devicePixelRatio||1,1.5);
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    canvas.style.width=w+"px";canvas.style.height=h+"px";
    ctx.setTransform(dpr,0,0,dpr,0,0);
    var count=Math.max(120,Math.min(420,Math.round(w*h/4200)));
    drops=Array.from({length:count},function(){return makeDrop(true)});
  }
  function frame(time){
    if(time-last<24){raf=requestAnimationFrame(frame);return}
    var dt=Math.min((time-last||16.7)/16.7,2.2);last=time;
    ctx.clearRect(0,0,w,h);
    /* Realistic turbulent waterline: layered translucent water, foam, and ballistic splash droplets. */
    var waterH=Math.min(138,Math.max(82,h*.16)),waterBase=h-waterH,timeSec=time/1000;
    function waveY(x,layer){
      var amp=12+layer*5,phase=timeSec*(2.7+layer*.8);
      return waterBase+layer*17+Math.sin(x*.016+phase)*amp+Math.sin(x*.041-phase*1.55)*amp*.42+Math.sin(x*.007+phase*2.1)*amp*.28;
    }
    for(var layer=2;layer>=0;layer--){
      ctx.beginPath();ctx.moveTo(0,h);
      for(var wx=0;wx<=w;wx+=3)ctx.lineTo(wx,waveY(wx,layer));
      ctx.lineTo(w,h);ctx.closePath();
      var grad=ctx.createLinearGradient(0,waterBase-18,0,h);
      grad.addColorStop(0,layer===0?"rgba(183,218,230,.34)":"rgba(203,226,235,.22)");
      grad.addColorStop(1,layer===0?"rgba(205,229,237,.18)":"rgba(225,239,244,.12)");
      ctx.fillStyle=grad;ctx.fill();
      ctx.beginPath();for(var lx=0;lx<=w;lx+=3){var ly=waveY(lx,layer);if(lx===0)ctx.moveTo(lx,ly);else ctx.lineTo(lx,ly)}
      ctx.strokeStyle=layer===0?"rgba(125,177,195,.48)":"rgba(155,193,207,.3)";ctx.lineWidth=layer===0?1.8:1;ctx.stroke();
    }
    /* White foamy highlights along the crest. */
    ctx.lineCap="round";
    for(var foam=0;foam<Math.ceil(w/34);foam++){
      var fx=(foam*34+timeSec*47)%w,fy=waveY(fx,0);
      ctx.beginPath();ctx.moveTo(fx,fy-1);ctx.quadraticCurveTo(fx+rand(3,8),fy-rand(2,6),fx+rand(8,16),fy+rand(-1,3));
      ctx.strokeStyle="rgba(255,255,255,"+rand(.48,.82)+")";ctx.lineWidth=rand(1.1,2.8);ctx.stroke();
    }
    /* Randomized splash bursts rise from the surface and fall back under gravity. */
    splashClock+=dt;
    if(splashClock>rand(1.8,3.3)){
      splashClock=0;
      var bx=rand(w*.03,w*.97),by=waveY(bx,0)-2,count=Math.floor(rand(9,19));
      for(var bp=0;bp<count;bp++){
        var angle=rand(-Math.PI*.92,-Math.PI*.08),speed=rand(1.2,5.6);
        splashParticles.push({x:bx+rand(-5,5),y:by,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed-rand(.4,1.8),r:rand(.8,2.5),life:rand(22,48),max:48});
      }
      /* A short upward crown of fine spray. */
      for(var spk=0;spk<7;spk++){
        splashParticles.push({x:bx+rand(-13,13),y:by-rand(2,8),vx:rand(-2.5,2.5),vy:rand(-3.5,-1.2),r:rand(.5,1.2),life:rand(12,25),max:25});
      }
    }
    for(var pi=splashParticles.length-1;pi>=0;pi--){
      var p=splashParticles[pi];p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=.16*dt;p.vx*=.992;p.life-=dt;
      if(p.life<=0||p.y>h-3){splashParticles.splice(pi,1);continue}
      var pa=Math.min(1,p.life/p.max);
      ctx.beginPath();ctx.ellipse(p.x,p.y,p.r*.72,p.r*1.5,Math.atan2(p.vy,p.vx),0,Math.PI*2);
      ctx.fillStyle="rgba(255,255,255,"+(.35+.55*pa)+")";ctx.fill();
      ctx.strokeStyle="rgba(145,184,199,"+(.3+.45*pa)+")";ctx.lineWidth=.65;ctx.stroke();
    }
    for(var i=0;i<drops.length;i++){
      var d=drops[i];
      d.x+=d.drift*dt;d.y+=d.speed*dt;
      if(d.y-d.len>h||d.x<-30||d.x>w+30){drops[i]=makeDrop(false);continue}
      /* Keep rain off the live chart: droplets crossing the chart are hidden, then resume below it. */
      var chart=document.querySelector(".chartwrap");
      if(chart){
        var cr=chart.getBoundingClientRect();
        var chartTop=cr.top,chartBottom=cr.bottom,chartLeft=cr.left,chartRight=cr.right;
        if(d.x>=chartLeft-d.width&&d.x<=chartRight+d.width&&d.y+d.len>=chartTop&&d.y-d.len<=chartBottom){continue;}
      }
      var edge=Math.min(d.x,w-d.x,d.y,h-d.y);
      var fade=Math.max(.18,Math.min(1,edge/115));
      var a=d.alpha*fade;
      var rx=d.width,ry=d.len,angle=d.drift*.06;
      ctx.save();
      ctx.translate(d.x,d.y);
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(0,-ry*.52);
      ctx.bezierCurveTo(rx*.48,-ry*.12,rx*.62,ry*.18,rx*.38,ry*.38);
      ctx.bezierCurveTo(rx*.18,ry*.58,-rx*.18,ry*.58,-rx*.38,ry*.38);
      ctx.bezierCurveTo(-rx*.62,ry*.18,-rx*.48,-ry*.12,0,-ry*.52);
      ctx.closePath();
      ctx.fillStyle="rgba(255,255,255,"+(a*.48)+")";
      ctx.fill();
      ctx.lineWidth=.8;
      ctx.strokeStyle="rgba(155,170,180,"+(a*.82)+")";
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(-rx*.12,-ry*.12,rx*.12,ry*.20,-.35,0,Math.PI*2);
      ctx.fillStyle="rgba(255,255,255,"+(a*.95)+")";
      ctx.fill();
      ctx.restore();
    }
    raf=requestAnimationFrame(frame);
  }
  window.addEventListener("resize",resize,{passive:true});
  document.addEventListener("visibilitychange",function(){if(document.hidden){cancelAnimationFrame(raf)}else{last=0;raf=requestAnimationFrame(frame)}});
  resize();raf=requestAnimationFrame(frame);
})();