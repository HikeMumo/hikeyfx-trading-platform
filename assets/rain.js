(function(){
  "use strict";
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var canvas=document.createElement("canvas");
  canvas.id="hfx-rain";
  canvas.setAttribute("aria-hidden","true");
  canvas.setAttribute("role","presentation");
  document.body.appendChild(canvas);
  var ctx=canvas.getContext("2d",{alpha:true});
  if(!ctx)return;
  var drops=[],w=0,h=0,dpr=1,raf=0,last=0;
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
    return{x:p.x,y:initial?rand(-h,h):rand(-40,h*.15),len:rand(11,29),speed:rand(9,21),drift:rand(-1.7,1.2),width:rand(.9,1.9),alpha:rand(.34,.62),bead:Math.random()<.42};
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
    for(var i=0;i<drops.length;i++){
      var d=drops[i];
      d.x+=d.drift*dt;d.y+=d.speed*dt;
      if(d.y-d.len>h||d.x<-30||d.x>w+30){drops[i]=makeDrop(false);continue}
      var edge=Math.min(d.x,w-d.x,d.y,h-d.y);
      var fade=Math.max(.18,Math.min(1,edge/115));
      var a=d.alpha*fade;
      ctx.beginPath();
      ctx.lineWidth=d.width;
      ctx.lineCap="round";
      ctx.shadowColor="rgba(0,112,255,"+(a*.7)+")";
      ctx.shadowBlur=4;
      ctx.strokeStyle="rgba(0,112,255,"+a+")";
      ctx.moveTo(d.x,d.y);
      ctx.lineTo(d.x-d.drift*.8,d.y-d.len);
      ctx.stroke();
      ctx.shadowBlur=0;
      if(d.bead){
        ctx.beginPath();
        ctx.shadowColor="rgba(0,112,255,"+(a*.55)+")";
        ctx.shadowBlur=5;
        ctx.fillStyle="rgba(25,145,255,"+(a*.9)+")";
        ctx.ellipse(d.x,d.y,Math.max(.65,d.width*.72),1.7,0,0,Math.PI*2);
        ctx.fill();
        ctx.shadowBlur=0;
      }
    }
    raf=requestAnimationFrame(frame);
  }
  window.addEventListener("resize",resize,{passive:true});
  document.addEventListener("visibilitychange",function(){if(document.hidden){cancelAnimationFrame(raf)}else{last=0;raf=requestAnimationFrame(frame)}});
  resize();raf=requestAnimationFrame(frame);
})();