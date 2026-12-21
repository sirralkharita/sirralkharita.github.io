"use strict";
(function(){
var cv=document.getElementById("globe-canvas"); if(!cv||!window.GLOBE_COUNTRIES) return;
var ctx=cv.getContext("2d"), countries=window.GLOBE_COUNTRIES;
var lon0=-25, lat0=22, zoom=1, sel=null, hover=null, drag=null, moved=0, auto=true;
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
function resize(){
  var r=cv.getBoundingClientRect(), d=Math.min(window.devicePixelRatio||1,2);
  cv.width=Math.round(r.width*d); cv.height=Math.round(r.height*d); draw();
}
function draw(){
  var W=cv.width,H=cv.height; if(!W) return;
  var cx=W/2, cy=H/2, R=Math.min(W,H)*0.46*zoom;
  ctx.clearRect(0,0,W,H);
  var glow=ctx.createRadialGradient(cx,cy,R*0.9,cx,cy,R*1.18);
  glow.addColorStop(0,"rgba(143,211,255,.20)"); glow.addColorStop(1,"rgba(143,211,255,0)");
  ctx.fillStyle=glow; ctx.beginPath(); ctx.arc(cx,cy,R*1.18,0,7); ctx.fill();
  var sea=ctx.createRadialGradient(cx-R*.35,cy-R*.4,R*.1,cx,cy,R);
  sea.addColorStop(0,"#1d6fa8"); sea.addColorStop(.65,"#0f4a7d"); sea.addColorStop(1,"#082c4f");
  ctx.fillStyle=sea; ctx.beginPath(); ctx.arc(cx,cy,R,0,7); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.arc(cx,cy,R,0,7); ctx.clip();
  // graticule
  ctx.strokeStyle="rgba(143,211,255,.16)"; ctx.lineWidth=Math.max(1,W/700);
  for(var gl=-180;gl<180;gl+=20){ctx.beginPath();var started=false;
    for(var la=-85;la<=85;la+=3){var p=project(gl,la,R,cx,cy); if(p){started?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]);started=true}else started=false} ctx.stroke()}
  for(var ga=-60;ga<=60;ga+=20){ctx.beginPath();started=false;
    for(var lo=-180;lo<=180;lo+=3){p=project(lo,ga,R,cx,cy); if(p){started?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]);started=true}else started=false} ctx.stroke()}
  // countries
  countries.forEach(function(c,i){
    var isSel=sel===c, isHov=hover===c;
    ctx.fillStyle=isSel?"#ff5c8a":isHov?"#f2c57c":COLORS[i%COLORS.length];
    ctx.strokeStyle="rgba(6,26,46,.75)"; ctx.lineWidth=Math.max(.7,W/900);
    c.g.forEach(function(ring){
      ctx.beginPath(); var st=false, prev=null;
      ring.forEach(function(pt){
        var q=project(pt[0],pt[1],R,cx,cy);
        if(q){ if(st&&prev&&Math.hypot(q[0]-prev[0],q[1]-prev[1])<R*.6) ctx.lineTo(q[0],q[1]); else ctx.moveTo(q[0],q[1]); st=true; prev=q; }
        else { st=false; prev=null; }
      });
      if(st){ctx.closePath();ctx.fill();ctx.stroke()}
    });
  });
  // shading for sphere depth
  var sh=ctx.createRadialGradient(cx-R*.45,cy-R*.5,R*.2,cx,cy,R*1.05);
  sh.addColorStop(0,"rgba(255,255,255,.14)"); sh.addColorStop(.55,"rgba(255,255,255,0)"); sh.addColorStop(1,"rgba(0,0,0,.42)");
  ctx.fillStyle=sh; ctx.fillRect(cx-R,cy-R,R*2,R*2);
  ctx.restore();
  ctx.strokeStyle="rgba(143,211,255,.55)"; ctx.lineWidth=Math.max(1.2,W/600);
  ctx.beginPath(); ctx.arc(cx,cy,R,0,7); ctx.stroke();
  // selected label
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
   "<p class='note'>بيانات Natural Earth التقديرية، والحدود مبسّطة بمقياس ١:١١٠م.</p>";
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
bind("globe-reset",function(){lon0=-25;lat0=22;zoom=1;sel=null;show(null)});
var selEl=document.getElementById("globe-select");
if(selEl){countries.forEach(function(c){var o=document.createElement("option");o.value=c.e;o.textContent=c.n+" — "+c.e;selEl.appendChild(o)});
 selEl.addEventListener("change",function(){var c=countries.filter(function(x){return x.e===selEl.value})[0];
   if(c){lon0=-c.x;lat0=Math.max(-70,Math.min(70,c.y));zoom=Math.max(zoom,1.15);show(c)}})}
window.addEventListener("resize",resize);
resize(); show(null);
if(!reduced){setInterval(function(){if(auto&&!drag){lon0-=0.12;draw()}},50)}
})();
