"use strict";
(function(){
var cv=document.getElementById("globe-canvas"); if(!cv||!window.GLOBE_COUNTRIES) return;
var ctx=cv.getContext("2d"), countries=window.GLOBE_COUNTRIES;
var lon0=18, lat0=24, zoom=1, sel=null, hover=null, drag=null, moved=0, auto=true, visible=true;
var reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
var CONT={"Africa":"أفريقيا","Asia":"آسيا","Europe":"أوروبا","North America":"أمريكا الشمالية","South America":"أمريكا الجنوبية","Oceania":"أوقيانوسيا","Antarctica":"القارة القطبية الجنوبية","Seven seas (open ocean)":"بحار مفتوحة"};
var SUB={"Northern Africa":"شمال أفريقيا","Western Africa":"غرب أفريقيا","Middle Africa":"وسط أفريقيا","Eastern Africa":"شرق أفريقيا","Southern Africa":"جنوب أفريقيا","Western Asia":"غرب آسيا","Central Asia":"آسيا الوسطى","Eastern Asia":"شرق آسيا","South-Eastern Asia":"جنوب شرق آسيا","Southern Asia":"جنوب آسيا","Northern Europe":"شمال أوروبا","Western Europe":"غرب أوروبا","Eastern Europe":"شرق أوروبا","Southern Europe":"جنوب أوروبا","Northern America":"أمريكا الشمالية","Central America":"أمريكا الوسطى","Caribbean":"الكاريبي","South America":"أمريكا الجنوبية","Australia and New Zealand":"أستراليا ونيوزيلندا","Melanesia":"ميلانيزيا","Micronesia":"ميكرونيزيا","Polynesia":"بولينيزيا","Antarctica":"القارة القطبية الجنوبية"};
var INC={"1. High income: OECD":"مرتفع الدخل","2. High income: nonOECD":"مرتفع الدخل","3. Upper middle income":"متوسط مرتفع الدخل","4. Lower middle income":"متوسط منخفض الدخل","5. Low income":"منخفض الدخل"};
var COLORS=["#2e7d6b","#3f8f5f","#8a9a5b","#b0894f","#4f7fa8","#6b7fb8","#9a6b8f","#b86b6b"];
function rad(d){return d*Math.PI/180}
function project(lon,lat,R,cx,cy){
  var la=rad(lat), lo=rad(lon-lon0), p0=rad(lat0);
  var cosc=Math.sin(p0)*Math.sin(la)+Math.cos(p0)*Math.cos(la)*Math.cos(lo);
  if(cosc<0.02) return null;
  return [cx+R*Math.cos(la)*Math.sin(lo), cy-R*(Math.cos(p0)*Math.sin(la)-Math.sin(p0)*Math.cos(la)*Math.cos(lo)), cosc];
}
/* ---- WebGL satellite-textured sphere (NASA Blue Marble, public domain) ---- */
var glCanvas=document.getElementById("globe-gl"), gl=null, glProg=null, glUni=null, texReady=false;
function initGL(){
  if(!glCanvas||gl) return;
  try{ gl=glCanvas.getContext("webgl",{alpha:true,antialias:true})||glCanvas.getContext("experimental-webgl",{alpha:true}); }catch(e){ gl=null; }
  if(!gl) return;
  var vs="attribute vec2 p;varying vec2 v;void main(){v=p;gl_Position=vec4(p,0.,1.);}";
  var fs=[
   "precision highp float;varying vec2 v;",
   "uniform sampler2D tex;uniform float lon0,lat0,zoom,aspect;",
   "void main(){",
   " vec2 q=vec2(v.x*aspect,v.y)/(0.92*zoom);",
   " float r2=dot(q,q);",
   " if(r2>1.0){ float d=sqrt(r2); float g=smoothstep(1.22,1.0,d)*0.35;",
   "   gl_FragColor=vec4(vec3(0.45,0.72,1.0)*g,g); return; }",
   " float z=sqrt(1.0-r2); float rho=sqrt(r2);",
   " float c=asin(min(rho,1.0)); float p0=radians(lat0);",
   " float lat,lon;",
   " if(rho<1e-6){ lat=p0; lon=radians(lon0); } else {",
   "  lat=asin(clamp(cos(c)*sin(p0)+q.y*sin(c)*cos(p0)/rho,-1.0,1.0));",
   "  lon=radians(lon0)+atan(q.x*sin(c),rho*cos(p0)*cos(c)-q.y*sin(p0)*sin(c)); }",
   " vec2 uv=vec2(fract((degrees(lon)+180.0)/360.0),(90.0-degrees(lat))/180.0);",
   " vec3 col=texture2D(tex,uv).rgb;",
   " vec3 n=vec3(q.x,q.y,z);",
   " float dif=clamp(dot(n,normalize(vec3(-0.45,0.55,0.7))),0.0,1.0);",
   " col*=0.78+0.34*dif;",
   " float rim=pow(1.0-z,2.6);",
   " col+=vec3(0.35,0.6,1.0)*rim*0.55;",
   " gl_FragColor=vec4(col,1.0);",
   "} "].join("\n");
  function sh(type,src){var s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){gl=null;return null} return s}
  var vsh=sh(gl.VERTEX_SHADER,vs), fsh=gl&&sh(gl.FRAGMENT_SHADER,fs);
  if(!gl||!vsh||!fsh){gl=null;return}
  glProg=gl.createProgram(); gl.attachShader(glProg,vsh); gl.attachShader(glProg,fsh);
  gl.linkProgram(glProg);
  if(!gl.getProgramParameter(glProg,gl.LINK_STATUS)){gl=null;return}
  gl.useProgram(glProg);
  var buf=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,buf);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  var loc=gl.getAttribLocation(glProg,"p"); gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
  glUni={tex:gl.getUniformLocation(glProg,"tex"),lon0:gl.getUniformLocation(glProg,"lon0"),
    lat0:gl.getUniformLocation(glProg,"lat0"),zoom:gl.getUniformLocation(glProg,"zoom"),
    aspect:gl.getUniformLocation(glProg,"aspect")};
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
}
function loadTexture(){
  if(texReady||!window.GLOBE_TEXTURE) return;
  initGL(); if(!gl) return;
  var img=new Image();
  img.onload=function(){
    var t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,img);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
    texReady=true; draw();
  };
  img.src=window.GLOBE_TEXTURE;
}
var texRequested=false;
function requestTexture(){
  if(texRequested) return; texRequested=true;
  if(window.GLOBE_TEXTURE){loadTexture();return}
  var s=document.createElement("script"); s.src="globe-texture.js";
  s.onload=loadTexture; document.head.appendChild(s);
}
function drawGL(){
  if(!gl||!texReady) return false;
  var W=glCanvas.width,H=glCanvas.height; if(!W||!H) return false;
  gl.viewport(0,0,W,H); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT);
  gl.uniform1i(glUni.tex,0); gl.uniform1f(glUni.lon0,lon0);
  gl.uniform1f(glUni.lat0,lat0); gl.uniform1f(glUni.zoom,zoom);
  gl.uniform1f(glUni.aspect,W/H);
  gl.drawArrays(gl.TRIANGLES,0,3);
  return true;
}
/* ---- 2D overlay: borders, hover/selected, label (flat fallback if no texture) ---- */
function ringPath(ring,R,cx,cy){
  var st=false,prev=null;
  ring.forEach(function(pt){
    var q=project(pt[0],pt[1],R,cx,cy);
    if(q){ if(st&&prev&&Math.hypot(q[0]-prev[0],q[1]-prev[1])<R*.6) ctx.lineTo(q[0],q[1]); else ctx.moveTo(q[0],q[1]); st=true; prev=q; }
    else { st=false; prev=null; }
  });
  return st;
}
function resize(){
  var r=cv.getBoundingClientRect(), d=Math.min(window.devicePixelRatio||1,2);
  cv.width=Math.round(r.width*d); cv.height=Math.round(r.height*d);
  if(glCanvas){glCanvas.width=cv.width; glCanvas.height=cv.height;}
  draw();
}
function draw(){
  var W=cv.width,H=cv.height; if(!W) return;
  var cx=W/2, cy=H/2, R=Math.min(W,H)*0.46*zoom;
  var textured=drawGL();
  ctx.clearRect(0,0,W,H);
  if(!textured){
    var glow=ctx.createRadialGradient(cx,cy,R*0.9,cx,cy,R*1.18);
    glow.addColorStop(0,"rgba(143,211,255,.20)"); glow.addColorStop(1,"rgba(143,211,255,0)");
    ctx.fillStyle=glow; ctx.beginPath(); ctx.arc(cx,cy,R*1.18,0,7); ctx.fill();
    var sea=ctx.createRadialGradient(cx-R*.35,cy-R*.4,R*.1,cx,cy,R);
    sea.addColorStop(0,"#1d6fa8"); sea.addColorStop(.65,"#0f4a7d"); sea.addColorStop(1,"#082c4f");
    ctx.fillStyle=sea; ctx.beginPath(); ctx.arc(cx,cy,R,0,7); ctx.fill();
  }
  ctx.save(); ctx.beginPath(); ctx.arc(cx,cy,R,0,7); ctx.clip();
  if(!textured){
    ctx.strokeStyle="rgba(143,211,255,.16)"; ctx.lineWidth=Math.max(1,W/700);
    for(var glon=-180;glon<180;glon+=20){ctx.beginPath();var started=false;
      for(var la=-85;la<=85;la+=3){var p=project(glon,la,R,cx,cy); if(p){started?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]);started=true}else started=false} ctx.stroke()}
    for(var ga=-60;ga<=60;ga+=20){ctx.beginPath();started=false;
      for(var lo=-180;lo<=180;lo+=3){p=project(lo,ga,R,cx,cy); if(p){started?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]);started=true}else started=false} ctx.stroke()}
  }
  countries.forEach(function(c,i){
    var isSel=sel===c, isHov=hover===c;
    if(textured&&!isSel&&!isHov){
      ctx.strokeStyle="rgba(255,255,255,.30)"; ctx.lineWidth=Math.max(.6,W/1100);
      c.g.forEach(function(ring){ctx.beginPath(); if(ringPath(ring,R,cx,cy)) ctx.stroke();});
      return;
    }
    ctx.fillStyle=textured?(isSel?"rgba(255,92,138,.45)":"rgba(242,197,124,.38)")
                          :(isSel?"#ff5c8a":isHov?"#f2c57c":COLORS[i%COLORS.length]);
    ctx.strokeStyle=isSel?"#ff5c8a":textured?"rgba(255,255,255,.75)":"rgba(6,26,46,.75)";
    ctx.lineWidth=isSel?Math.max(1.6,W/500):Math.max(.7,W/900);
    c.g.forEach(function(ring){
      ctx.beginPath();
      if(ringPath(ring,R,cx,cy)){ctx.closePath();ctx.fill();ctx.stroke()}
    });
  });
  if(!textured){
    var sh=ctx.createRadialGradient(cx-R*.45,cy-R*.5,R*.2,cx,cy,R*1.05);
    sh.addColorStop(0,"rgba(255,255,255,.14)"); sh.addColorStop(.55,"rgba(255,255,255,0)"); sh.addColorStop(1,"rgba(0,0,0,.42)");
    ctx.fillStyle=sh; ctx.fillRect(cx-R,cy-R,R*2,R*2);
  }
  ctx.restore();
  ctx.strokeStyle="rgba(143,211,255,.55)"; ctx.lineWidth=Math.max(1.2,W/600);
  ctx.beginPath(); ctx.arc(cx,cy,R,0,7); ctx.stroke();
  if(sel){var lp=project(sel.x,sel.y,R,cx,cy);
    if(lp){ctx.fillStyle="#061a2e";ctx.strokeStyle="#f2c57c";var t=sel.n;
      ctx.font="700 "+Math.max(14,W/34)+"px Tahoma,Arial,sans-serif";
      var tw=ctx.measureText(t).width+22;
      ctx.beginPath(); if(ctx.roundRect)ctx.roundRect(lp[0]-tw/2,lp[1]-46,tw,34,17);else ctx.rect(lp[0]-tw/2,lp[1]-46,tw,34);
      ctx.fill();ctx.stroke();ctx.fillStyle="#f4f8fc";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(t,lp[0],lp[1]-28);
      ctx.fillStyle="#ff5c8a";ctx.beginPath();ctx.arc(lp[0],lp[1],5,0,7);ctx.fill();}}
}
function pick(mx,my){
  var r=cv.getBoundingClientRect(), W=cv.width,H=cv.height;
  var x=(mx-r.left)*W/r.width, y=(my-r.top)*H/r.height;
  var cx=W/2,cy=H/2,R=Math.min(W,H)*0.46*zoom;
  var dx=(x-cx)/R, dy=(cy-y)/R, rho2=dx*dx+dy*dy;
  if(rho2>1) return null;
  var rho=Math.sqrt(rho2), cAng=Math.asin(rho), p0=rad(lat0);
  var lat,lon;
  if(rho<1e-9){lat=lat0;lon=lon0}
  else{
    lat=Math.asin(Math.cos(cAng)*Math.sin(p0)+dy*Math.sin(cAng)*Math.cos(p0)/rho)*180/Math.PI;
    lon=lon0+Math.atan2(dx*Math.sin(cAng),rho*Math.cos(p0)*Math.cos(cAng)-dy*Math.sin(p0)*Math.sin(cAng))*180/Math.PI;
  }
  lon=((lon+540)%360)-180;
  for(var i=0;i<countries.length;i++){var c=countries[i];
    for(var j=0;j<c.g.length;j++){var ring=c.g[j], inside=false;
      for(var k=0,l=ring.length-1;k<ring.length;l=k++){
        var xi=ring[k][0],yi=ring[k][1],xj=ring[l][0],yj=ring[l][1];
        if(((yi>lat)!==(yj>lat))&&(lon<(xj-xi)*(lat-yi)/(yj-yi)+xi)) inside=!inside;
      }
      if(inside) return c;
    }}
  return null;
}
function fmt(n){return n==null||n<0?"—":Math.round(n).toLocaleString("ar-EG")}
function show(c){
  sel=c; auto=false; draw();
  var el=document.getElementById("globe-info"); if(!el) return;
  if(!c){el.innerHTML="<h3>اختر دولة</h3><p>اسحب لتدوير الكرة، وقرّب بعجلة الفأرة أو إصبعين، واضغط أي دولة لعرض تفاصيلها.</p>";return}
  var gdp=c.gdp>0?(c.gdp/1000).toLocaleString("ar-EG",{maximumFractionDigits:1})+" مليار دولار":"—";
  el.innerHTML="<h3>"+c.n+"</h3><p class='en'>"+c.e+"</p><dl>"+
   "<div><dt>القارة</dt><dd>"+(CONT[c.c]||c.c)+"</dd></div>"+
   "<div><dt>المنطقة</dt><dd>"+(SUB[c.s]||c.s)+"</dd></div>"+
   "<div><dt>السكان (تقدير "+c.py+")</dt><dd>"+fmt(c.pop)+"</dd></div>"+
   "<div><dt>الناتج المحلي ("+c.gy+")</dt><dd>"+gdp+"</dd></div>"+
   "<div><dt>فئة الدخل</dt><dd>"+(INC[c.inc]||"—")+"</dd></div>"+
   "<div><dt>الموقع التقريبي</dt><dd dir='ltr'>"+Math.abs(c.y)+"°"+(c.y>=0?"N":"S")+", "+Math.abs(c.x)+"°"+(c.x>=0?"E":"W")+"</dd></div></dl>"+
   "<p class='note'>صورة الأرض: NASA Blue Marble (ملك عام). بيانات الدول والحدود: Natural Earth التقديرية، مبسّطة بمقياس ١:١١٠م.</p>";
  var s=document.getElementById("globe-select"); if(s) s.value=c.e;
}
cv.addEventListener("pointerdown",function(e){drag={x:e.clientX,y:e.clientY};moved=0;auto=false;cv.setPointerCapture(e.pointerId)});
cv.addEventListener("pointermove",function(e){
  if(drag){var dx=e.clientX-drag.x,dy=e.clientY-drag.y;moved+=Math.abs(dx)+Math.abs(dy);
    lon0-=dx*0.35/zoom; lat0=Math.max(-80,Math.min(80,lat0+dy*0.3/zoom));
    drag={x:e.clientX,y:e.clientY};draw();}
  else{var h=pick(e.clientX,e.clientY); if(h!==hover){hover=h;cv.style.cursor=h?"pointer":"grab";draw()}}
});
cv.addEventListener("pointerup",function(e){if(drag&&moved<6){var c=pick(e.clientX,e.clientY); if(c)show(c)} drag=null});
cv.addEventListener("wheel",function(e){e.preventDefault();auto=false;
  zoom=Math.max(.75,Math.min(3.2,zoom*(e.deltaY<0?1.12:0.89)));draw()},{passive:false});
var pinch=0;
cv.addEventListener("touchmove",function(e){if(e.touches.length===2){e.preventDefault();
  var d=Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY);
  if(pinch)zoom=Math.max(.75,Math.min(3.2,zoom*d/pinch)); pinch=d;auto=false;draw()}},{passive:false});
cv.addEventListener("touchend",function(){pinch=0});
function bind(id,fn){var b=document.getElementById(id); if(b)b.addEventListener("click",function(){auto=false;fn();draw()})}
bind("globe-zoom-in",function(){zoom=Math.min(3.2,zoom*1.25)});
bind("globe-zoom-out",function(){zoom=Math.max(.75,zoom/1.25)});
bind("globe-reset",function(){lon0=18;lat0=24;zoom=1;sel=null;show(null)});
var selEl=document.getElementById("globe-select");
if(selEl){countries.forEach(function(c){var o=document.createElement("option");o.value=c.e;o.textContent=c.n+" — "+c.e;selEl.appendChild(o)});
 selEl.addEventListener("change",function(){var c=countries.filter(function(x){return x.e===selEl.value})[0];
   if(c){lon0=c.x;lat0=Math.max(-70,Math.min(70,c.y));zoom=Math.max(zoom,1.15);show(c)}})}
window.addEventListener("resize",resize);
if("IntersectionObserver" in window){
  new IntersectionObserver(function(es){es.forEach(function(e){
    visible=e.isIntersecting; if(visible) requestTexture();
  })},{rootMargin:"600px"}).observe(cv);
}else{ requestTexture(); }
resize(); show(null);
if(!reduced){setInterval(function(){if(auto&&visible&&!drag){lon0-=0.12;draw()}},50)}
})();
