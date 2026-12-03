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