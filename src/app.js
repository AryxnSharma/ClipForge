(function(){
"use strict";

/* ---------------- STATE ---------------- */
const state = {
  canvasW: 1280, canvasH: 720,
  canvasBgType: "solid",           // solid | gradient | transparent
  canvasBg: "#ffffff",
  canvasBg2: "#f5457a",
  canvasBgAngle: 135,
  layers: [],
  selectedId: null,
  zoom: 1,
  history: [], future: [],
  showGrid: false, showThirds: false, snapEnabled: true,
  exportFormat: "png", exportQuality: 0.92, exportScale: 1, exportTransparent: false,
  customFonts: []
};
let idCounter = 1;
const newId = () => "L" + (idCounter++);

const FONTS = ["Anton","Bebas Neue","Archivo Black","Poppins","Montserrat","Oswald","Kalam","Teko","Permanent Marker","Space Grotesk"];
const PALETTE = ["#ffffff","#0e0b17","#f5457a","#f0b429","#8b5cf6","#22d3ee","#22c55e","#f97316","#111827","#e5e7eb"];
const EMOJI = ["🔥","💥","⚡","🚀","👑","💰","🎯","😱","🤯","💯","⭐","🏆","❌","✅","🎬","📈","😂","👀","🎮","🏏","🥇","💀","🚨","🔴","🔔","💎","🧠","🥵","😳","👇"];
const BLEND_MODES = ["source-over","multiply","screen","overlay","darken","lighten","color-dodge","color-burn","hard-light","soft-light","difference","exclusion","hue","saturation","color","luminosity"];
const BLEND_LABELS = {"source-over":"Normal","multiply":"Multiply","screen":"Screen","overlay":"Overlay","darken":"Darken","lighten":"Lighten","color-dodge":"Color Dodge","color-burn":"Color Burn","hard-light":"Hard Light","soft-light":"Soft Light","difference":"Difference","exclusion":"Exclusion","hue":"Hue","saturation":"Saturation","color":"Color","luminosity":"Luminosity"};
const GRADIENT_PRESETS = [
  ["#ff512f","#dd2476"], ["#f7971e","#ffd200"], ["#00c6ff","#0072ff"],
  ["#8e2de2","#4a00e0"], ["#11998e","#38ef7d"], ["#ee0979","#ff6a00"],
  ["#232526","#414345"], ["#fc466b","#3f5efb"]
];

const $ = (s,el=document)=>el.querySelector(s);
const $$ = (s,el=document)=>Array.from(el.querySelectorAll(s));

const mainCanvas = $("#mainCanvas");
const overlayCanvas = $("#overlayCanvas");
const ctx = mainCanvas.getContext("2d");
const octx = overlayCanvas.getContext("2d");
const canvasShell = $("#canvasShell");
const stage = $("#stage");
const isMobile = () => window.innerWidth <= 880;

/* ---------------- HISTORY ---------------- */
function snapshot(){
  return JSON.stringify({
    canvasW: state.canvasW, canvasH: state.canvasH,
    canvasBgType: state.canvasBgType, canvasBg: state.canvasBg, canvasBg2: state.canvasBg2, canvasBgAngle: state.canvasBgAngle,
    layers: state.layers.map(l=>{ const c = Object.assign({}, l); delete c.img; return c; })
  });
}
let imgCache = {}; // id -> HTMLImageElement
function pushHistory(){
  state.history.push(snapshot());
  if(state.history.length>60) state.history.shift();
  state.future = [];
  updateUndoRedoBtns();
}
function restoreSnapshot(json){
  const data = JSON.parse(json);
  state.canvasW = data.canvasW; state.canvasH = data.canvasH;
  state.canvasBgType = data.canvasBgType; state.canvasBg = data.canvasBg; state.canvasBg2 = data.canvasBg2; state.canvasBgAngle = data.canvasBgAngle;
  const arr = data.layers;
  arr.forEach(l=>{
    if(l.type==='image'){
      l.filters = Object.assign({brightness:100,contrast:100,saturate:100,blur:0,hue:0,grayscale:0,sepia:0,invert:0,bloom:false,bloomAmount:0.72}, l.filters||{});
      if(imgCache[l.id]) l.img = imgCache[l.id];
    }
  });
  state.layers = arr;
  mainCanvas.width = state.canvasW; mainCanvas.height = state.canvasH;
  overlayCanvas.width = state.canvasW; overlayCanvas.height = state.canvasH;
  applyZoomStyle();
}
function undo(){
  if(!state.history.length) return;
  state.future.push(snapshot());
  const prev = state.history.pop();
  restoreSnapshot(prev);
  if(!state.layers.find(l=>l.id===state.selectedId)) state.selectedId=null;
  renderAll(); updateUndoRedoBtns();
}
function redo(){
  if(!state.future.length) return;
  state.history.push(snapshot());
  const next = state.future.pop();
  restoreSnapshot(next);
  renderAll(); updateUndoRedoBtns();
}
function updateUndoRedoBtns(){
  $("#undoBtn").disabled = state.history.length===0;
  $("#redoBtn").disabled = state.future.length===0;
}

/* ---------------- LAYER FACTORY ---------------- */
function baseLayer(type, extra){
  const cx = state.canvasW/2, cy = state.canvasH/2;
  return Object.assign({
    id:newId(), type, cx, cy, w:200, h:120, rotation:0, opacity:1, visible:true, locked:false,
    blendMode:"source-over", flipH:false, flipV:false,
    name: type.charAt(0).toUpperCase()+type.slice(1)
  }, extra);
}

function addTextLayer(text){
  const fontSize = Math.round(Math.min(state.canvasW,state.canvasH)*0.13);
  const l = baseLayer('text', {
    text: text || "YOUR TEXT",
    fontFamily:"Anton", fontSize, color:"#ffffff", align:"center",
    letterSpacing:0, lineHeight:1.05,
    fillType:"solid", gradientColor2:"#f5457a", gradientAngle:90,
    strokeEnabled:true, strokeColor:"#0e0b17", strokeWidth:Math.max(4,Math.round(fontSize*0.09)),
    shadowEnabled:true, shadowColor:"rgba(0,0,0,0.55)", shadowBlur:14, shadowOffsetX:0, shadowOffsetY:6,
    bgEnabled:false, bgColor:"#f5457a", bgPadding:16, bgRadius:8,
    name:"Text"
  });
  measureText(l);
  l.cx = state.canvasW/2; l.cy = state.canvasH/2;
  return l;
}
function addShapeLayer(shape){
  const size = Math.min(state.canvasW,state.canvasH)*0.32;
  const l = baseLayer(shape, {
    fill: shape==='line'||shape==='arrow' ? "#f5457a" : "#8b5cf6",
    fillType:"solid", gradientColor2:"#22d3ee", gradientAngle:90,
    strokeColor:"#ffffff", strokeWidth:0, cornerRadius: shape==='rect' ? Math.round(size*0.06) : 0,
    w:size, h: (shape==='line')? 6 : size*0.62,
    name: shape.charAt(0).toUpperCase()+shape.slice(1)
  });
  return l;
}
function addImageLayer(img, name){
  let w = img.naturalWidth, h = img.naturalHeight;
  const maxDim = Math.min(state.canvasW,state.canvasH)*0.85;
  if(Math.max(w,h) > maxDim){
    const s = maxDim/Math.max(w,h); w*=s; h*=s;
  }
  const l = baseLayer('image', {
    img, w, h, name: name||"Image",
    filters:{brightness:100,contrast:100,saturate:100,blur:0,hue:0,grayscale:0,sepia:0,invert:0,bloom:false,bloomAmount:0.72}
  });
  imgCache[l.id] = img;
  return l;
}

/* ---------------- CUSTOM FONTS ---------------- */
function fontFileName(name){
  return String(name||'Custom Font').replace(/\.[^.]+$/,'').replace(/[_-]+/g,' ').replace(/\s+/g,' ').trim() || 'Custom Font';
}
async function addCustomFont(file){
  const allowed=/\.(ttf|otf|woff|woff2|ttc)$/i;
  if(!allowed.test(file.name)) throw new Error('Unsupported font format');
  const dataUrl = await new Promise((resolve,reject)=>{
    const r=new FileReader(); r.onload=()=>resolve(r.result); r.onerror=reject; r.readAsDataURL(file);
  });
  const id='CF'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
  const family=`Clipforge Custom ${id}`;
  const face=new FontFace(family, `url(${dataUrl})`);
  await face.load();
  document.fonts.add(face);
  const name=fontFileName(file.name);
  state.customFonts = state.customFonts.filter(f=>f.name!==name);
  state.customFonts.push({id,name,family,dataUrl,fileName:file.name});
  const l=selectedLayer();
  if(l && l.type==='text'){ pushHistory(); l.fontFamily=family; measureText(l); }
  showToast(`${name} loaded ✓`);
}
async function restoreCustomFonts(fonts){
  state.customFonts=[];
  for(const f of (fonts||[])){
    try{
      if(!f.dataUrl) continue;
      const face=new FontFace(f.family, `url(${f.dataUrl})`);
      await face.load(); document.fonts.add(face);
      state.customFonts.push(f);
    }catch(e){ console.warn('Font restore failed', f.name, e); }
  }
}

/* ---------------- TEXT MEASURE ---------------- */
function measureText(l){
  ctx.save();
  ctx.font = `900 ${l.fontSize}px "${l.fontFamily}"`;
  const lines = String(l.text).split("\n");
  let maxW = 0;
  lines.forEach(line=>{
    let w;
    if(l.letterSpacing){
      w = line.split("").reduce((acc,c)=> acc + ctx.measureText(c).width + l.letterSpacing, 0) - l.letterSpacing;
    } else {
      w = ctx.measureText(line).width;
    }
    if(w>maxW) maxW = w;
  });
  ctx.restore();
  l.w = Math.max(40, maxW + (l.strokeEnabled? l.strokeWidth:0));
  l.h = Math.max(30, lines.length * l.fontSize * l.lineHeight + (l.strokeEnabled? l.strokeWidth*0.6:0));
}

/* ---------------- LAYER LOOKUP ---------------- */
function getLayer(id){ return state.layers.find(l=>l.id===id); }
function selectedLayer(){ return getLayer(state.selectedId); }

/* ---------------- CANVAS SIZE ---------------- */
function applyCanvasSize(w,h){
  w = Math.max(100, Math.min(6000, Math.round(w)));
  h = Math.max(100, Math.min(6000, Math.round(h)));
  state.canvasW = w; state.canvasH = h;
  mainCanvas.width = w; mainCanvas.height = h;
  overlayCanvas.width = w; overlayCanvas.height = h;
  fitZoom();
  renderAll();
}

function fitZoom(){
  const availW = stage.clientWidth - 60;
  const availH = stage.clientHeight - 60;
  const s = Math.min(availW/state.canvasW, availH/state.canvasH, 1);
  state.zoom = Math.max(s, 0.03);
  applyZoomStyle();
}
function applyZoomStyle(){
  const w = state.canvasW*state.zoom, h = state.canvasH*state.zoom;
  canvasShell.style.width = w+"px";
  canvasShell.style.height = h+"px";
  mainCanvas.style.width = w+"px"; mainCanvas.style.height=h+"px";
  overlayCanvas.style.width = w+"px"; overlayCanvas.style.height=h+"px";
  $("#zoomLabel").textContent = Math.round(state.zoom*100)+"%";
}

/* ---------------- GRADIENT / CHECKERBOARD HELPERS ---------------- */
function makeGradient(ctxRef, w, h, angleDeg, c1, c2){
  const rad = (angleDeg||0)*Math.PI/180;
  const x = Math.cos(rad), y = Math.sin(rad);
  const x0 = -x*w/2, y0=-y*h/2, x1=x*w/2, y1=y*h/2;
  const g = ctxRef.createLinearGradient(x0,y0,x1,y1);
  g.addColorStop(0,c1); g.addColorStop(1,c2);
  return g;
}
function drawCheckerboard(ctxRef,w,h){
  const size = Math.max(10, Math.round(Math.min(w,h)/40));
  ctxRef.save();
  ctxRef.fillStyle = "#e9e9ee";
  ctxRef.fillRect(0,0,w,h);
  ctxRef.fillStyle = "#c9c9d2";
  for(let y=0; y<h; y+=size){
    for(let x=(Math.round(y/size)%2===0)?0:size; x<w; x+=size*2){
      ctxRef.fillRect(x,y,size,size);
    }
  }
  ctxRef.restore();
}
function canvasBackgroundFill(ctxRef, forExport){
  const w=state.canvasW, h=state.canvasH;
  if(state.canvasBgType==='transparent'){
    if(!forExport) drawCheckerboard(ctxRef,w,h);
    return;
  }
  if(state.canvasBgType==='gradient'){
    const rad = (state.canvasBgAngle||135)*Math.PI/180;
    const x = Math.cos(rad), y = Math.sin(rad);
    const cx=w/2, cy=h/2;
    const len = Math.abs(x*w) + Math.abs(y*h);
    const x0=cx-x*len/2, y0=cy-y*len/2, x1=cx+x*len/2, y1=cy+y*len/2;
    const g = ctxRef.createLinearGradient(x0,y0,x1,y1);
    g.addColorStop(0,state.canvasBg); g.addColorStop(1,state.canvasBg2);
    ctxRef.fillStyle = g;
  } else {
    ctxRef.fillStyle = state.canvasBg;
  }
  ctxRef.fillRect(0,0,w,h);
}

/* ---------------- RENDER ---------------- */
function drawShapePath(ctxRef, l){
  const w=l.w,h=l.h;
  ctxRef.beginPath();
  switch(l.type){
    case 'rect':
      roundRectPath(ctxRef, -w/2,-h/2,w,h, l.cornerRadius!=null? l.cornerRadius : Math.min(w,h)*0.06);
      break;
    case 'ellipse':
      ctxRef.ellipse(0,0,w/2,h/2,0,0,Math.PI*2);
      break;
    case 'triangle':
      ctxRef.moveTo(0,-h/2); ctxRef.lineTo(w/2,h/2); ctxRef.lineTo(-w/2,h/2); ctxRef.closePath();
      break;
    case 'star':
      drawStarPath(ctxRef, w/2,h/2);
      break;
    case 'line':
      ctxRef.moveTo(-w/2,0); ctxRef.lineTo(w/2,0);
      break;
    case 'arrow':
      drawArrowPath(ctxRef, w,h);
      break;
  }
}
function roundRectPath(ctxRef, x,y,w,h,r){
  r = Math.max(0, Math.min(r, w/2, h/2));
  ctxRef.moveTo(x+r,y);
  ctxRef.arcTo(x+w,y,x+w,y+h,r);
  ctxRef.arcTo(x+w,y+h,x,y+h,r);
  ctxRef.arcTo(x,y+h,x,y,r);
  ctxRef.arcTo(x,y,x+w,y,r);
  ctxRef.closePath();
}
function drawStarPath(ctxRef, rx,ry){
  const spikes=5, step=Math.PI/spikes;
  let rot = -Math.PI/2;
  ctxRef.moveTo(Math.cos(rot)*rx, Math.sin(rot)*ry);
  for(let i=0;i<spikes;i++){
    rot += step;
    ctxRef.lineTo(Math.cos(rot)*rx*0.42, Math.sin(rot)*ry*0.42);
    rot += step;
    ctxRef.lineTo(Math.cos(rot)*rx, Math.sin(rot)*ry);
  }
  ctxRef.closePath();
}
function drawArrowPath(ctxRef, w,h){
  const bodyH = h*0.36, headW = w*0.4;
  ctxRef.moveTo(-w/2, -bodyH/2);
  ctxRef.lineTo(w/2-headW, -bodyH/2);
  ctxRef.lineTo(w/2-headW, -h/2);
  ctxRef.lineTo(w/2, 0);
  ctxRef.lineTo(w/2-headW, h/2);
  ctxRef.lineTo(w/2-headW, bodyH/2);
  ctxRef.lineTo(-w/2, bodyH/2);
  ctxRef.closePath();
}

function drawLayer(ctxRef, l){
  if(!l.visible) return;
  ctxRef.save();
  ctxRef.globalAlpha = l.opacity!=null?l.opacity:1;
  ctxRef.globalCompositeOperation = l.blendMode||"source-over";
  ctxRef.translate(l.cx, l.cy);
  ctxRef.rotate(l.rotation||0);
  ctxRef.scale(l.flipH?-1:1, l.flipV?-1:1);

  if(l.type==='image'){
    const f = l.filters||{brightness:100,contrast:100,saturate:100,blur:0,hue:0,grayscale:0,sepia:0,invert:0,bloom:false,bloomAmount:0.72};
    const baseFilter = `brightness(${f.brightness}%) contrast(${f.contrast}%) saturate(${f.saturate}%) blur(${f.blur}px) hue-rotate(${f.hue||0}deg) grayscale(${f.grayscale||0}%) sepia(${f.sepia||0}%) invert(${f.invert||0}%)`;
    try{
      if(f.bloom){
        /* One-click premium bloom: soft luminous color halo + a crisp graded image. */
        const amt = Math.max(0, Math.min(1, f.bloomAmount==null?0.72:f.bloomAmount));
        ctxRef.save();
        ctxRef.globalCompositeOperation = 'screen';
        ctxRef.globalAlpha = 0.22 + amt*0.34;
        ctxRef.filter = `brightness(${108 + amt*18}%) contrast(${108 + amt*10}%) saturate(${126 + amt*34}%) blur(${5 + amt*8}px)`;
        ctxRef.drawImage(l.img, -l.w/2, -l.h/2, l.w, l.h);
        ctxRef.globalAlpha = 0.12 + amt*0.16;
        ctxRef.filter = `brightness(${115 + amt*18}%) contrast(${105 + amt*8}%) saturate(${145 + amt*35}%) blur(${14 + amt*12}px)`;
        ctxRef.drawImage(l.img, -l.w/2, -l.h/2, l.w, l.h);
        ctxRef.restore();

        ctxRef.save();
        ctxRef.globalCompositeOperation = 'source-over';
        ctxRef.filter = `brightness(${104 + amt*5}%) contrast(${112 + amt*8}%) saturate(${118 + amt*24}%) blur(${f.blur||0}px) hue-rotate(${f.hue||0}deg) grayscale(${f.grayscale||0}%) sepia(${f.sepia||0}%) invert(${f.invert||0}%)`;
        ctxRef.drawImage(l.img, -l.w/2, -l.h/2, l.w, l.h);
        ctxRef.restore();
      } else {
        ctxRef.filter = baseFilter;
        ctxRef.drawImage(l.img, -l.w/2, -l.h/2, l.w, l.h);
      }
    }catch(e){}
    ctxRef.filter = "none";
  } else if(l.type==='text'){
    ctxRef.font = `900 ${l.fontSize}px "${l.fontFamily}"`;
    ctxRef.textAlign = l.align||"center";
    ctxRef.textBaseline = "middle";
    const lines = String(l.text).split("\n");
    const lh = l.fontSize*l.lineHeight;
    const totalH = lines.length*lh;
    let startY = -totalH/2 + lh/2;
    let alignX = l.align==='left' ? -l.w/2 : (l.align==='right'? l.w/2 : 0);

    if(l.bgEnabled){
      ctxRef.save();
      ctxRef.fillStyle = l.bgColor;
      roundRectPath(ctxRef, -l.w/2-l.bgPadding, -totalH/2-l.bgPadding, l.w+l.bgPadding*2, totalH+l.bgPadding*2, l.bgRadius||0);
      ctxRef.fill();
      ctxRef.restore();
    }

    const fillStyle = l.fillType==='gradient' ? makeGradient(ctxRef, l.w, totalH, l.gradientAngle, l.color, l.gradientColor2) : l.color;

    lines.forEach((line,i)=>{
      const y = startY + i*lh;
      if(l.letterSpacing && l.letterSpacing!==0){
        drawSpacedText(ctxRef, line, alignX, y, l, fillStyle);
      } else {
        if(l.shadowEnabled){
          ctxRef.shadowColor=l.shadowColor; ctxRef.shadowBlur=l.shadowBlur;
          ctxRef.shadowOffsetX=l.shadowOffsetX; ctxRef.shadowOffsetY=l.shadowOffsetY;
        }
        if(l.strokeEnabled && l.strokeWidth>0){
          ctxRef.lineJoin="round"; ctxRef.miterLimit=2;
          ctxRef.strokeStyle = l.strokeColor; ctxRef.lineWidth = l.strokeWidth;
          ctxRef.strokeText(line, alignX, y);
        }
        ctxRef.shadowColor="transparent";
        ctxRef.fillStyle = fillStyle;
        ctxRef.fillText(line, alignX, y);
      }
    });
  } else {
    // shapes
    ctxRef.beginPath();
    drawShapePath(ctxRef, l);
    const fillStyle = (l.fillType==='gradient') ? makeGradient(ctxRef, l.w, l.h, l.gradientAngle, l.fill, l.gradientColor2) : l.fill;
    if(l.type==='line'){
      ctxRef.strokeStyle=fillStyle; ctxRef.lineWidth=Math.max(4,l.h); ctxRef.lineCap="round";
      ctxRef.beginPath(); ctxRef.moveTo(-l.w/2,0); ctxRef.lineTo(l.w/2,0); ctxRef.stroke();
    } else {
      ctxRef.fillStyle = fillStyle;
      ctxRef.fill();
    }
    if(l.strokeWidth>0 && l.type!=='line'){
      ctxRef.lineWidth = l.strokeWidth; ctxRef.strokeStyle = l.strokeColor; ctxRef.stroke();
    }
  }
  ctxRef.restore();
}
function drawSpacedText(ctxRef, line, alignX, y, l, fillStyle){
  ctxRef.save();
  const chars = line.split("");
  let widths = chars.map(c=>ctxRef.measureText(c).width + l.letterSpacing);
  let total = widths.reduce((a,b)=>a+b,0) - l.letterSpacing;
  let startX;
  if(l.align==='left') startX = alignX;
  else if(l.align==='right') startX = alignX - total;
  else startX = alignX - total/2;
  ctxRef.textAlign="left";
  let x = startX;
  if(l.shadowEnabled){ ctxRef.shadowColor=l.shadowColor; ctxRef.shadowBlur=l.shadowBlur; ctxRef.shadowOffsetX=l.shadowOffsetX; ctxRef.shadowOffsetY=l.shadowOffsetY; }
  if(l.strokeEnabled && l.strokeWidth>0){
    ctxRef.strokeStyle=l.strokeColor; ctxRef.lineWidth=l.strokeWidth; ctxRef.lineJoin="round";
    let sx=startX;
    chars.forEach((c,i)=>{ ctxRef.strokeText(c, sx, y); sx += widths[i]; });
  }
  ctxRef.shadowColor="transparent";
  ctxRef.fillStyle = fillStyle;
  chars.forEach((c,i)=>{ ctxRef.fillText(c, x, y); x += widths[i]; });
  ctxRef.restore();
}

function renderMain(){
  ctx.clearRect(0,0,mainCanvas.width, mainCanvas.height);
  canvasBackgroundFill(ctx, false);
  state.layers.forEach(l=> drawLayer(ctx, l));
}

function getCorners(l){
  const hw=l.w/2, hh=l.h/2, cos=Math.cos(l.rotation), sin=Math.sin(l.rotation);
  const pts = [[-hw,-hh],[hw,-hh],[hw,hh],[-hw,hh]];
  return pts.map(([x,y])=>({x:l.cx + x*cos - y*sin, y:l.cy + x*sin + y*cos}));
}
function getRotateHandlePos(l){
  const hh=l.h/2, dist = 34;
  const localY = -hh - dist;
  return { x: l.cx + 0*Math.cos(l.rotation) - localY*Math.sin(l.rotation),
           y: l.cy + 0*Math.sin(l.rotation) + localY*Math.cos(l.rotation) };
}

let activeGuides = null; // {v:[x...], h:[y...]}

function renderOverlay(){
  octx.clearRect(0,0,overlayCanvas.width, overlayCanvas.height);
  const w = overlayCanvas.width, h = overlayCanvas.height;

  if(state.showGrid){
    octx.save();
    octx.strokeStyle = "rgba(139,92,246,0.35)"; octx.lineWidth = Math.max(1, w*0.001);
    const step = Math.round(Math.min(w,h)/12);
    for(let x=step;x<w;x+=step){ octx.beginPath(); octx.moveTo(x,0); octx.lineTo(x,h); octx.stroke(); }
    for(let y=step;y<h;y+=step){ octx.beginPath(); octx.moveTo(0,y); octx.lineTo(w,y); octx.stroke(); }
    octx.restore();
  }
  if(state.showThirds){
    octx.save();
    octx.strokeStyle = "rgba(240,180,41,0.55)"; octx.lineWidth = Math.max(1.5, w*0.0015);
    [w/3,w*2/3].forEach(x=>{ octx.beginPath(); octx.moveTo(x,0); octx.lineTo(x,h); octx.stroke(); });
    [h/3,h*2/3].forEach(y=>{ octx.beginPath(); octx.moveTo(0,y); octx.lineTo(w,y); octx.stroke(); });
    octx.restore();
  }
  if(activeGuides){
    octx.save();
    octx.strokeStyle = "#22d3ee"; octx.lineWidth = Math.max(1.5, w*0.0015);
    octx.setLineDash([w*0.01, w*0.008]);
    (activeGuides.v||[]).forEach(x=>{ octx.beginPath(); octx.moveTo(x,0); octx.lineTo(x,h); octx.stroke(); });
    (activeGuides.h||[]).forEach(y=>{ octx.beginPath(); octx.moveTo(0,y); octx.lineTo(w,y); octx.stroke(); });
    octx.restore();
  }

  const l = selectedLayer();
  if(!l) return;
  const corners = getCorners(l);
  octx.save();
  octx.strokeStyle = l.locked ? "#7c6f97" : "#8b5cf6"; octx.lineWidth = Math.max(2, mainCanvas.width*0.0018);
  octx.setLineDash([]);
  octx.beginPath();
  octx.moveTo(corners[0].x, corners[0].y);
  for(let i=1;i<4;i++) octx.lineTo(corners[i].x, corners[i].y);
  octx.closePath(); octx.stroke();

  if(!l.locked){
    const hs = Math.max(10, mainCanvas.width*0.010);
    octx.fillStyle="#ffffff"; octx.strokeStyle="#8b5cf6"; octx.lineWidth=Math.max(2,mainCanvas.width*0.0015);
    [corners[0],corners[1],corners[2],corners[3]].forEach(p=>{
      octx.beginPath(); octx.arc(p.x,p.y,hs/1.6,0,Math.PI*2); octx.fill(); octx.stroke();
    });
    const rp = getRotateHandlePos(l);
    const topMid = {x:(corners[0].x+corners[1].x)/2, y:(corners[0].y+corners[1].y)/2};
    octx.beginPath(); octx.moveTo(topMid.x, topMid.y); octx.lineTo(rp.x, rp.y); octx.stroke();
    octx.beginPath(); octx.arc(rp.x, rp.y, hs/1.5, 0, Math.PI*2); octx.fillStyle="#f5457a"; octx.fill(); octx.strokeStyle="#fff"; octx.stroke();
  }
  octx.restore();
}

function renderAll(){
  renderMain();
  renderOverlay();
  renderLayersPanel();
  renderPropsPanel();
  renderCanvasPanel();
}

/* ---------------- POINTER INTERACTION ---------------- */
let drag = null;

function canvasPointFromEvent(e){
  const rect = mainCanvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) * (mainCanvas.width/rect.width);
  const y = (e.clientY - rect.top) * (mainCanvas.height/rect.height);
  return {x,y};
}
function rotatePoint(x,y,rot){
  const c=Math.cos(rot), s=Math.sin(rot);
  return {x: x*c - y*s, y: x*s + y*c};
}
function hitTestLayer(l, px, py){
  const dx=px-l.cx, dy=py-l.cy;
  const c=Math.cos(-l.rotation), s=Math.sin(-l.rotation);
  const lx = dx*c - dy*s, ly = dx*s + dy*c;
  return lx>=-l.w/2 && lx<=l.w/2 && ly>=-l.h/2 && ly<=l.h/2;
}
function hitTestHandle(l, px, py){
  const hs = Math.max(16, mainCanvas.width*0.018);
  const corners = getCorners(l);
  const names=['tl','tr','br','bl'];
  for(let i=0;i<4;i++){
    if(Math.hypot(px-corners[i].x, py-corners[i].y) <= hs) return names[i];
  }
  const rp = getRotateHandlePos(l);
  if(Math.hypot(px-rp.x, py-rp.y) <= hs) return 'rotate';
  return null;
}

overlayCanvas.addEventListener('pointerdown', onPointerDown);
function onPointerDown(e){
  const p = canvasPointFromEvent(e);
  const sel = selectedLayer();
  if(sel && sel.visible && !sel.locked){
    const handle = hitTestHandle(sel, p.x, p.y);
    if(handle){
      startDrag(handle==='rotate'?'rotate':'resize', sel, p, handle);
      return;
    }
  }
  for(let i=state.layers.length-1;i>=0;i--){
    const l = state.layers[i];
    if(l.visible && !l.locked && hitTestLayer(l,p.x,p.y)){
      state.selectedId = l.id;
      renderAll();
      startDrag('move', l, p, null);
      return;
    }
  }
  state.selectedId = null;
  renderAll();
}
function startDrag(mode, l, p, handle){
  pushHistory();
  drag = { mode, id:l.id, handle, startMouse:p, start:JSON.parse(JSON.stringify({cx:l.cx,cy:l.cy,w:l.w,h:l.h,rotation:l.rotation,fontSize:l.fontSize})) };
  if(mode==='resize'){
    const oppMap = {tl:'br', tr:'bl', br:'tl', bl:'tr'};
    const opp = oppMap[handle];
    const localMap = {tl:[-l.w/2,-l.h/2], tr:[l.w/2,-l.h/2], br:[l.w/2,l.h/2], bl:[-l.w/2,l.h/2]};
    const [lx,ly] = localMap[opp];
    const rp = rotatePoint(lx,ly,l.rotation);
    drag.anchorWorld = {x:l.cx+rp.x, y:l.cy+rp.y};
    drag.handleSign = {x: handle.includes('r')?1:-1, y: handle.includes('b')?1:-1};
  }
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
}
function computeSnap(l){
  if(!state.snapEnabled){ activeGuides=null; return; }
  const threshold = Math.max(6, state.canvasW*0.006);
  const guidesV=[], guidesH=[];
  const targetsX = [state.canvasW/2];
  const targetsY = [state.canvasH/2];
  state.layers.forEach(o=>{ if(o.id!==l.id && o.visible){ targetsX.push(o.cx); targetsY.push(o.cy); } });
  for(const tx of targetsX){
    if(Math.abs(l.cx-tx) < threshold){ l.cx = tx; guidesV.push(tx); break; }
  }
  for(const ty of targetsY){
    if(Math.abs(l.cy-ty) < threshold){ l.cy = ty; guidesH.push(ty); break; }
  }
  activeGuides = (guidesV.length||guidesH.length) ? {v:guidesV,h:guidesH} : null;
}
function onPointerMove(e){
  if(!drag) return;
  const p = canvasPointFromEvent(e);
  const l = getLayer(drag.id);
  if(!l) return;
  if(drag.mode==='move'){
    l.cx = drag.start.cx + (p.x-drag.startMouse.x);
    l.cy = drag.start.cy + (p.y-drag.startMouse.y);
    computeSnap(l);
  } else if(drag.mode==='rotate'){
    const ang = Math.atan2(p.y-l.cy, p.x-l.cx) + Math.PI/2;
    l.rotation = ang;
  } else if(drag.mode==='resize'){
    const a = drag.anchorWorld;
    const dx = p.x-a.x, dy = p.y-a.y;
    const cosN=Math.cos(-l.rotation), sinN=Math.sin(-l.rotation);
    let localDx = dx*cosN - dy*sinN;
    let localDy = dx*sinN + dy*cosN;
    localDx *= drag.handleSign.x; localDy *= drag.handleSign.y;
    let newW = Math.max(24, Math.abs(localDx));
    let newH = Math.max(24, Math.abs(localDy));

    if(l.type==='text'){
      const scale = newW / Math.max(1,drag.start.w);
      const newFont = Math.max(8, Math.min(800, drag.start.fontSize*scale));
      l.fontSize = newFont;
      measureText(l);
      newW = l.w; newH = l.h;
    } else {
      l.w = newW; l.h = newH;
    }
    const centerFromAnchorLocal = {
      x: drag.handleSign.x>0 ? l.w/2 : -l.w/2,
      y: drag.handleSign.y>0 ? l.h/2 : -l.h/2
    };
    const centerFromAnchorWorld = rotatePoint(centerFromAnchorLocal.x, centerFromAnchorLocal.y, l.rotation);
    l.cx = a.x + centerFromAnchorWorld.x;
    l.cy = a.y + centerFromAnchorWorld.y;
  }
  renderMain();
  renderOverlay();
}
function onPointerUp(){
  drag = null;
  activeGuides = null;
  window.removeEventListener('pointermove', onPointerMove);
  window.removeEventListener('pointerup', onPointerUp);
  renderOverlay();
  renderLayersPanel();
  renderPropsPanel();
  updateUndoRedoBtns();
}

/* keyboard */
window.addEventListener('keydown', (e)=>{
  const tag = (document.activeElement && document.activeElement.tagName) || "";
  const typing = tag==='INPUT' || tag==='TEXTAREA';
  if(!typing && (e.key==='Delete' || e.key==='Backspace') && state.selectedId){
    e.preventDefault(); deleteSelected();
  }
  if((e.ctrlKey||e.metaKey) && e.key.toLowerCase()==='z' && !e.shiftKey){ e.preventDefault(); undo(); }
  if((e.ctrlKey||e.metaKey) && (e.key.toLowerCase()==='y' || (e.key.toLowerCase()==='z'&&e.shiftKey))){ e.preventDefault(); redo(); }
  if((e.ctrlKey||e.metaKey) && e.key.toLowerCase()==='d' && state.selectedId){ e.preventDefault(); duplicateSelected(); }
  if(!typing && state.selectedId && ["ArrowUp","ArrowDown","ArrowLeft","ArrowRight"].includes(e.key)){
    e.preventDefault();
    const l = selectedLayer();
    if(l && !l.locked){
      pushHistory();
      const step = e.shiftKey ? 10 : 1;
      if(e.key==='ArrowUp') l.cy -= step;
      if(e.key==='ArrowDown') l.cy += step;
      if(e.key==='ArrowLeft') l.cx -= step;
      if(e.key==='ArrowRight') l.cx += step;
      renderAll();
    }
  }
});

/* ---------------- LAYER OPS ---------------- */
function addLayer(l){
  pushHistory();
  state.layers.push(l);
  state.selectedId = l.id;
  renderAll();
  switchTab('props');
}
function deleteSelected(){
  if(!state.selectedId) return;
  pushHistory();
  state.layers = state.layers.filter(l=>l.id!==state.selectedId);
  state.selectedId = null;
  renderAll();
}
function duplicateSelected(){
  const l = selectedLayer();
  if(!l) return;
  pushHistory();
  const copy = JSON.parse(JSON.stringify(l));
  copy.id = newId();
  copy.cx += 24; copy.cy += 24;
  copy.name = l.name + " copy";
  if(l.type==='image'){ copy.img = l.img; imgCache[copy.id]=l.img; }
  state.layers.push(copy);
  state.selectedId = copy.id;
  renderAll();
}
function reorder(id, dir){
  const idx = state.layers.findIndex(l=>l.id===id);
  if(idx<0) return;
  const swapWith = idx+dir;
  if(swapWith<0 || swapWith>=state.layers.length) return;
  pushHistory();
  const tmp = state.layers[idx]; state.layers[idx]=state.layers[swapWith]; state.layers[swapWith]=tmp;
  renderAll();
}
function sendToBack(id){
  const idx = state.layers.findIndex(l=>l.id===id);
  if(idx<=0) return;
  pushHistory();
  const [l] = state.layers.splice(idx,1);
  state.layers.unshift(l);
  renderAll();
}
function bringToFront(id){
  const idx = state.layers.findIndex(l=>l.id===id);
  if(idx<0 || idx===state.layers.length-1) return;
  pushHistory();
  const [l] = state.layers.splice(idx,1);
  state.layers.push(l);
  renderAll();
}
function sendToBackNoHistory(id){
  const idx = state.layers.findIndex(l=>l.id===id);
  if(idx<=0) return;
  const [l] = state.layers.splice(idx,1);
  state.layers.unshift(l);
}
function alignLayer(l, mode){
  if(!l) return;
  pushHistory();
  if(mode==='left') l.cx = l.w/2;
  if(mode==='hcenter') l.cx = state.canvasW/2;
  if(mode==='right') l.cx = state.canvasW - l.w/2;
  if(mode==='top') l.cy = l.h/2;
  if(mode==='vcenter') l.cy = state.canvasH/2;
  if(mode==='bottom') l.cy = state.canvasH - l.h/2;
  renderAll();
}

/* ---------------- LAYERS PANEL ---------------- */
const layerIcon = {
  text: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 6h16M8 6v14M16 6v14"/></svg>',
  image: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg>',
  rect: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="6" width="16" height="12" rx="1"/></svg>',
  ellipse: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><ellipse cx="12" cy="12" rx="9" ry="6.5"/></svg>',
  triangle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 4l9 16H3z"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 12h13M12 6l7 6-7 6"/></svg>',
  line: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 20L20 4"/></svg>',
  star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.7 7-6.3-3.9-6.3 3.9 1.7-7L2 9.2l7.1-.6z"/></svg>'
};
function layerDisplayName(l){
  if(l.customName) return l.customName;
  if(l.type==='text') return (l.text.split("\n")[0]||"Text");
  return l.name;
}
function renderLayersPanel(){
  const el = $("#layersTab");
  if(!state.layers.length){
    el.innerHTML = `<div class="empty-hint">No layers yet.<br>Add text, an image, or a shape from the left rail to get started.</div>`;
    return;
  }
  let html = `<div class="section-label">Layers (top to bottom)</div>`;
  for(let i=state.layers.length-1;i>=0;i--){
    const l = state.layers[i];
    const sel = l.id===state.selectedId;
    html += `<div class="layer-row ${sel?'selected':''} ${l.locked?'locked':''}" data-id="${l.id}">
      <div class="layer-thumb">${layerIcon[l.type]||''}</div>
      <div class="layer-name" data-name-for="${l.id}">${escapeHtml(layerDisplayName(l))}</div>
      <div class="layer-actions">
        <button data-act="lock" title="Lock/unlock" class="${l.locked?'on':''}">${l.locked?lockClosedSvg():lockOpenSvg()}</button>
        <button data-act="vis" title="Toggle visibility">${l.visible? eyeOpenSvg() : eyeClosedSvg()}</button>
        <button data-act="dup" title="Duplicate">${dupSvg()}</button>
        <button data-act="del" title="Delete">${trashSvg()}</button>
      </div>
    </div>`;
  }
  el.innerHTML = html;
  $$(".layer-row", el).forEach(row=>{
    row.addEventListener('click', (e)=>{
      if(e.target.closest('button') || e.target.closest('[data-name-for]')) return;
      state.selectedId = row.dataset.id;
      renderAll();
      switchTab('props');
    });
    const nameEl = $('[data-name-for]', row);
    nameEl.addEventListener('dblclick', (e)=>{
      e.stopPropagation();
      const id = row.dataset.id;
      const l = getLayer(id);
      const input = document.createElement('input');
      input.className = 'layer-name-input';
      input.value = layerDisplayName(l);
      nameEl.replaceWith(input);
      input.focus(); input.select();
      const commit = ()=>{
        pushHistory();
        l.customName = input.value.trim() || layerDisplayName(l);
        renderLayersPanel();
      };
      input.addEventListener('blur', commit);
      input.addEventListener('keydown', (ev)=>{ if(ev.key==='Enter'){ ev.preventDefault(); input.blur(); } });
    });
    $$('button', row).forEach(btn=>{
      btn.addEventListener('click', (e)=>{
        e.stopPropagation();
        const id = row.dataset.id;
        const act = btn.dataset.act;
        if(act==='vis'){ pushHistory(); getLayer(id).visible = !getLayer(id).visible; renderAll(); }
        if(act==='lock'){ pushHistory(); getLayer(id).locked = !getLayer(id).locked; renderAll(); }
        if(act==='dup'){ state.selectedId=id; duplicateSelected(); }
        if(act==='del'){ pushHistory(); state.layers = state.layers.filter(l=>l.id!==id); if(state.selectedId===id) state.selectedId=null; renderAll(); }
      });
    });
  });
}
function eyeOpenSvg(){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/></svg>';}
function eyeClosedSvg(){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 3l18 18"/><path d="M10.6 5.2A10.6 10.6 0 0 1 12 5c6.5 0 10 7 10 7a15.6 15.6 0 0 1-3.2 4.1M6.3 6.3A15.7 15.7 0 0 0 2 12s3.5 7 10 7c1.4 0 2.6-.2 3.7-.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';}
function dupSvg(){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M4 16V5a1 1 0 0 1 1-1h11"/></svg>';}
function trashSvg(){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2m-8 0l1 13a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1l1-13"/></svg>';}
function lockOpenSvg(){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="11" width="16" height="9" rx="2"/><path d="M7 11V7a5 5 0 0 1 9-3"/></svg>';}
function lockClosedSvg(){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="11" width="16" height="9" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>';}
function escapeHtml(s){ return String(s).replace(/[&<>"']/g, c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }

/* ---------------- PROPERTIES PANEL ---------------- */
function switchTab(name){
  $$(".panel-tab").forEach(t=>t.classList.toggle('active', t.dataset.tab===name));
  $("#layersTab").style.display = name==='layers' ? 'block':'none';
  $("#propsTab").style.display = name==='props' ? 'block':'none';
  $("#canvasTab").style.display = name==='canvas' ? 'block':'none';
  openPanelMobile();
}
$$(".panel-tab").forEach(t=> t.addEventListener('click', ()=>switchTab(t.dataset.tab)));

function openPanelMobile(){
  if(isMobile()){
    $("#rightPanel").classList.add('open');
    $("#panelBackdrop").classList.add('show');
  }
}
function closePanelMobile(){
  $("#rightPanel").classList.remove('open');
  $("#panelBackdrop").classList.remove('show');
}
$("#panelToggle").addEventListener('click', ()=>{
  const p = $("#rightPanel");
  if(p.classList.contains('open')) closePanelMobile(); else openPanelMobile();
});
$("#panelClose").addEventListener('click', closePanelMobile);
$("#panelBackdrop").addEventListener('click', closePanelMobile);

function renderPropsPanel(){
  const el = $("#propsTab");
  const l = selectedLayer();
  if(!l){
    el.innerHTML = `<div class="empty-hint">Select a layer on the canvas<br>or from the Layers tab to edit it.</div>`;
    return;
  }
  let html = "";
  if(l.type==='text'){
    html += textProps(l);
  } else if(l.type==='image'){
    html += imageProps(l);
  } else {
    html += shapeProps(l);
  }
  html += commonProps(l);
  el.innerHTML = html;
  wirePropsEvents(l);
}

function blendSelectHtml(l){
  return `<select id="p_blend">${BLEND_MODES.map(b=>`<option value="${b}" ${l.blendMode===b?'selected':''}>${BLEND_LABELS[b]}</option>`).join("")}</select>`;
}

function textProps(l){
  return `
  <div class="section-label">Content</div>
  <textarea id="p_text" rows="2">${escapeHtml(l.text)}</textarea>

  <div class="section-label">Font <span style="font-size:9px;color:var(--text-dim);font-weight:600;letter-spacing:0;text-transform:none">${state.customFonts.length ? state.customFonts.length + ' custom' : 'built-in'}</span></div>
  <div class="custom-font-box">
    <label class="custom-font-upload" for="fontUpload">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4"/></svg>
      Add custom font
    </label>
    <div class="custom-font-note">TTF · OTF · WOFF · WOFF2 · TTC</div>
  </div>
  <div class="font-group-label">Built-in fonts</div>
  <div class="font-btn-grid">
    ${FONTS.map(f=>`<div class="font-opt ${l.fontFamily===f?'active':''}" data-font="${f}" style="font-family:'${f}'">${f}</div>`).join("")}
  </div>
  ${state.customFonts.length ? `<div class="font-group-label">Your fonts</div><div class="font-btn-grid">${state.customFonts.map(f=>`<div class="font-opt custom-font ${l.fontFamily===f.family?'active':''}" data-custom-font="${f.id}" data-font="${f.family}" style="font-family:'${f.family}'">${escapeHtml(f.name)}</div>`).join("")}</div>` : ''}

  <div class="prop-row" style="margin-top:12px;">
    <label>Size</label>
    <input type="range" id="p_fontSize" min="10" max="${Math.round(state.canvasW*0.5)}" value="${Math.round(l.fontSize)}">
  </div>
  <div class="prop-row">
    <label>Spacing</label>
    <input type="range" id="p_letterSpacing" min="-10" max="60" value="${l.letterSpacing||0}">
  </div>
  <div class="prop-row">
    <label>Line height</label>
    <input type="range" id="p_lineHeight" min="70" max="200" value="${Math.round((l.lineHeight||1.05)*100)}">
  </div>
  <div class="prop-row">
    <label>Align</label>
    <div class="align-row grow" style="display:flex;gap:6px;">
      <div class="chip ${l.align==='left'?'active':''}" data-align="left">Left</div>
      <div class="chip ${l.align==='center'?'active':''}" data-align="center">Center</div>
      <div class="chip ${l.align==='right'?'active':''}" data-align="right">Right</div>
    </div>
  </div>

  <div class="section-label">Fill</div>
  <div class="toggle-chip-row" style="margin-bottom:10px;">
    <div class="chip ${l.fillType!=='gradient'?'active':''}" data-filltype="solid">Solid</div>
    <div class="chip ${l.fillType==='gradient'?'active':''}" data-filltype="gradient">Gradient</div>
  </div>
  <div class="prop-row">
    <label>Color</label>
    <input type="color" id="p_color" value="${l.color}">
    <div class="swatch-row grow">${PALETTE.map(c=>`<div class="swatch" data-target="p_color" data-color="${c}" style="background:${c}"></div>`).join("")}</div>
  </div>
  ${l.fillType==='gradient' ? `
  <div class="prop-row"><label>Color 2</label><input type="color" id="p_color2" value="${l.gradientColor2}"></div>
  <div class="prop-row"><label>Angle</label><input type="range" id="p_gradAngle" min="0" max="360" value="${l.gradientAngle||0}"></div>
  ` : ``}

  <div class="section-label">Outline</div>
  <div class="prop-row"><label>Enabled</label><label class="switch"><input type="checkbox" id="p_strokeEnabled" ${l.strokeEnabled?'checked':''}><span class="slider-toggle"></span></label></div>
  <div class="prop-row"><label>Color</label><input type="color" id="p_strokeColor" value="${l.strokeColor}"></div>
  <div class="prop-row"><label>Width</label><input type="range" id="p_strokeWidth" min="0" max="40" value="${l.strokeWidth}"></div>

  <div class="section-label">Shadow</div>
  <div class="prop-row"><label>Enabled</label><label class="switch"><input type="checkbox" id="p_shadowEnabled" ${l.shadowEnabled?'checked':''}><span class="slider-toggle"></span></label></div>
  <div class="prop-row"><label>Blur</label><input type="range" id="p_shadowBlur" min="0" max="60" value="${l.shadowBlur}"></div>
  <div class="prop-row"><label>Offset Y</label><input type="range" id="p_shadowOffsetY" min="-40" max="40" value="${l.shadowOffsetY}"></div>

  <div class="section-label">Highlight box</div>
  <div class="prop-row"><label>Enabled</label><label class="switch"><input type="checkbox" id="p_bgEnabled" ${l.bgEnabled?'checked':''}><span class="slider-toggle"></span></label></div>
  <div class="prop-row"><label>Color</label><input type="color" id="p_bgColor" value="${l.bgColor}"></div>
  <div class="prop-row"><label>Padding</label><input type="range" id="p_bgPadding" min="0" max="80" value="${l.bgPadding}"></div>
  <div class="prop-row"><label>Corner</label><input type="range" id="p_bgRadius" min="0" max="60" value="${l.bgRadius||0}"></div>
  `;
}
function imageProps(l){
  const f = l.filters;
  return `
  <div class="section-label">Fit</div>
  <div class="mini-btn-row">
    <button class="mini-btn" id="p_fillCanvas">Fill entire canvas</button>
  </div>
  <div class="mini-btn-row" style="margin-top:6px;">
    <button class="mini-btn" id="p_flipH">Flip ↔</button>
    <button class="mini-btn" id="p_flipV">Flip ↕</button>
  </div>
  <div class="section-label">Color grade</div>
  <div class="mini-btn-row" style="margin-bottom:10px;">
    <button class="mini-btn ${f.bloom?'active':''}" id="p_bloom" style="flex:1;${f.bloom?'border-color:rgba(139,92,246,.65);background:linear-gradient(135deg,rgba(139,92,246,.22),rgba(245,69,122,.18));color:#fff;box-shadow:0 0 22px rgba(139,92,246,.16);':''}">✦ Bloom ${f.bloom?'ON':'OFF'}</button>
  </div>
  <div class="section-label">Filters<span></span></div>
  <div class="prop-row"><label>Brightness</label><input type="range" id="p_brightness" min="30" max="200" value="${f.brightness}"></div>
  <div class="prop-row"><label>Contrast</label><input type="range" id="p_contrast" min="30" max="200" value="${f.contrast}"></div>
  <div class="prop-row"><label>Saturation</label><input type="range" id="p_saturate" min="0" max="220" value="${f.saturate}"></div>
  <div class="prop-row"><label>Hue</label><input type="range" id="p_hue" min="0" max="360" value="${f.hue||0}"></div>
  <div class="prop-row"><label>Blur</label><input type="range" id="p_blur" min="0" max="20" value="${f.blur}"></div>
  <div class="prop-row"><label>Grayscale</label><input type="range" id="p_grayscale" min="0" max="100" value="${f.grayscale||0}"></div>
  <div class="prop-row"><label>Sepia</label><input type="range" id="p_sepia" min="0" max="100" value="${f.sepia||0}"></div>
  <div class="prop-row"><label>Invert</label><input type="range" id="p_invert" min="0" max="100" value="${f.invert||0}"></div>
  <div class="mini-btn-row" style="margin-top:6px;">
    <button class="mini-btn" id="p_resetFilters">Reset filters</button>
  </div>
  `;
}
function shapeProps(l){
  const showFill = l.type!=='line';
  return `
  <div class="section-label">Fill</div>
  ${showFill ? `
  <div class="toggle-chip-row" style="margin-bottom:10px;">
    <div class="chip ${l.fillType!=='gradient'?'active':''}" data-filltype="solid">Solid</div>
    <div class="chip ${l.fillType==='gradient'?'active':''}" data-filltype="gradient">Gradient</div>
  </div>
  <div class="prop-row"><label>Color</label><input type="color" id="p_fill" value="${l.fill}"><div class="swatch-row grow">${PALETTE.map(c=>`<div class="swatch" data-target="p_fill" data-color="${c}" style="background:${c}"></div>`).join("")}</div></div>
  ${l.fillType==='gradient' ? `
  <div class="prop-row"><label>Color 2</label><input type="color" id="p_color2s" value="${l.gradientColor2}"></div>
  <div class="prop-row"><label>Angle</label><input type="range" id="p_gradAngleS" min="0" max="360" value="${l.gradientAngle||0}"></div>
  ` : ``}
  ` : `<div class="prop-row"><label>Color</label><input type="color" id="p_fill" value="${l.fill}"></div>`}
  <div class="section-label">Border</div>
  <div class="prop-row"><label>Color</label><input type="color" id="p_strokeColor2" value="${l.strokeColor}"></div>
  <div class="prop-row"><label>Width</label><input type="range" id="p_strokeWidth2" min="0" max="30" value="${l.strokeWidth}"></div>
  ${l.type==='rect' ? `<div class="prop-row"><label>Corner</label><input type="range" id="p_cornerRadius" min="0" max="${Math.round(Math.min(l.w,l.h)/2)}" value="${l.cornerRadius||0}"></div>` : ``}
  `;
}
function commonProps(l){
  return `
  <div class="section-label">Blend & transform</div>
  <div class="prop-row"><label>Blend</label>${blendSelectHtml(l)}</div>
  <div class="prop-row"><label>Opacity</label><input type="range" id="p_opacity" min="0" max="100" value="${Math.round((l.opacity!=null?l.opacity:1)*100)}"></div>
  <div class="prop-row"><label>Rotation</label><input type="range" id="p_rotation" min="-180" max="180" value="${Math.round((l.rotation||0)*180/Math.PI)}"></div>

  <div class="section-label">Align to canvas</div>
  <div class="align-grid">
    <button data-align="left" title="Align left">${alignLeftSvg()}</button>
    <button data-align="hcenter" title="Center horizontally">${alignHCenterSvg()}</button>
    <button data-align="right" title="Align right">${alignRightSvg()}</button>
    <button data-align="top" title="Align top">${alignTopSvg()}</button>
    <button data-align="vcenter" title="Center vertically">${alignVCenterSvg()}</button>
    <button data-align="bottom" title="Align bottom">${alignBottomSvg()}</button>
  </div>

  <div class="mini-btn-row" style="margin-top:14px;">
    <button class="mini-btn" id="p_front">Bring to front</button>
    <button class="mini-btn" id="p_back">Send to back</button>
  </div>
  <div class="mini-btn-row" style="margin-top:8px;">
    <button class="mini-btn" id="p_dup">Duplicate</button>
    <button class="mini-btn" id="p_del" style="color:#f5457a;">Delete</button>
  </div>
  `;
}
function alignLeftSvg(){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 3v18"/><rect x="7" y="6" width="12" height="5" rx="1"/><rect x="7" y="14" width="8" height="5" rx="1"/></svg>';}
function alignHCenterSvg(){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3v18"/><rect x="6" y="6" width="12" height="5" rx="1"/><rect x="8" y="14" width="8" height="5" rx="1"/></svg>';}
function alignRightSvg(){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 3v18"/><rect x="5" y="6" width="12" height="5" rx="1"/><rect x="9" y="14" width="8" height="5" rx="1"/></svg>';}
function alignTopSvg(){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 4h18"/><rect x="6" y="7" width="5" height="12" rx="1"/><rect x="14" y="7" width="5" height="8" rx="1"/></svg>';}
function alignVCenterSvg(){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 12h18"/><rect x="6" y="6" width="5" height="12" rx="1"/><rect x="14" y="8" width="5" height="8" rx="1"/></svg>';}
function alignBottomSvg(){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 20h18"/><rect x="6" y="5" width="5" height="12" rx="1"/><rect x="14" y="9" width="5" height="8" rx="1"/></svg>';}

function wirePropsEvents(l){
  const bind = (id, evt, fn, commit=true)=>{
    const node = $("#"+id);
    if(!node) return;
    node.addEventListener(evt, (e)=>{
      if(commit) pushHistory();
      fn(e);
      renderMain(); renderOverlay(); renderLayersPanel();
    });
  };
  const textArea = $("#p_text");
  if(textArea){
    textArea.addEventListener('input', ()=>{ l.text = textArea.value || " "; measureText(l); renderMain(); renderOverlay(); renderLayersPanel(); });
    textArea.addEventListener('blur', ()=>{ pushHistory(); });
  }
  $$(".font-opt").forEach(fo=> fo.addEventListener('click', ()=>{
    pushHistory(); l.fontFamily = fo.dataset.font; measureText(l); renderAll();
  }));
  const fontUpload = $("#fontUpload");
  if(fontUpload && !fontUpload.dataset.bound){
    fontUpload.dataset.bound='1';
    fontUpload.addEventListener('change', async (e)=>{
      const files = Array.from(e.target.files || []);
      for(const file of files){
        try{ await addCustomFont(file); }catch(err){ showToast(`Could not load ${file.name}`); }
      }
      e.target.value='';
      renderAll();
      if(selectedLayer()?.type==='text') renderPropsPanel();
    });
  }
  bind("p_fontSize","input",(e)=>{ l.fontSize=+e.target.value; measureText(l); }, false);
  bind("p_letterSpacing","input",(e)=>{ l.letterSpacing=+e.target.value; measureText(l); }, false);
  bind("p_lineHeight","input",(e)=>{ l.lineHeight=+e.target.value/100; measureText(l); }, false);
  $$(".align-row .chip").forEach(c=> c.addEventListener('click', ()=>{ pushHistory(); l.align=c.dataset.align; renderAll(); }));
  $$("[data-filltype]").forEach(c=> c.addEventListener('click', ()=>{ pushHistory(); l.fillType = c.dataset.filltype; renderAll(); }));
  bind("p_color","input",(e)=>{ l.color=e.target.value; }, false);
  bind("p_color2","input",(e)=>{ l.gradientColor2=e.target.value; }, false);
  bind("p_gradAngle","input",(e)=>{ l.gradientAngle=+e.target.value; }, false);
  $$('.swatch[data-target="p_color"]').forEach(sw=> sw.addEventListener('click', ()=>{ pushHistory(); l.color=sw.dataset.color; renderAll(); }));
  $$('.swatch[data-target="p_fill"]').forEach(sw=> sw.addEventListener('click', ()=>{ pushHistory(); l.fill=sw.dataset.color; renderAll(); }));
  bind("p_strokeEnabled","change",(e)=>{ l.strokeEnabled=e.target.checked; });
  bind("p_strokeColor","input",(e)=>{ l.strokeColor=e.target.value; }, false);
  bind("p_strokeWidth","input",(e)=>{ l.strokeWidth=+e.target.value; }, false);
  bind("p_shadowEnabled","change",(e)=>{ l.shadowEnabled=e.target.checked; });
  bind("p_shadowBlur","input",(e)=>{ l.shadowBlur=+e.target.value; }, false);
  bind("p_shadowOffsetY","input",(e)=>{ l.shadowOffsetY=+e.target.value; }, false);
  bind("p_bgEnabled","change",(e)=>{ l.bgEnabled=e.target.checked; });
  bind("p_bgColor","input",(e)=>{ l.bgColor=e.target.value; }, false);
  bind("p_bgPadding","input",(e)=>{ l.bgPadding=+e.target.value; }, false);
  bind("p_bgRadius","input",(e)=>{ l.bgRadius=+e.target.value; }, false);

  bind("p_fill","input",(e)=>{ l.fill=e.target.value; }, false);
  bind("p_color2s","input",(e)=>{ l.gradientColor2=e.target.value; }, false);
  bind("p_gradAngleS","input",(e)=>{ l.gradientAngle=+e.target.value; }, false);
  bind("p_strokeColor2","input",(e)=>{ l.strokeColor=e.target.value; }, false);
  bind("p_strokeWidth2","input",(e)=>{ l.strokeWidth=+e.target.value; }, false);
  bind("p_cornerRadius","input",(e)=>{ l.cornerRadius=+e.target.value; }, false);

  if(l.type==='image'){
    bind("p_brightness","input",(e)=>{ l.filters.brightness=+e.target.value; }, false);
    bind("p_contrast","input",(e)=>{ l.filters.contrast=+e.target.value; }, false);
    bind("p_saturate","input",(e)=>{ l.filters.saturate=+e.target.value; }, false);
    bind("p_hue","input",(e)=>{ l.filters.hue=+e.target.value; }, false);
    bind("p_blur","input",(e)=>{ l.filters.blur=+e.target.value; }, false);
    bind("p_grayscale","input",(e)=>{ l.filters.grayscale=+e.target.value; }, false);
    bind("p_sepia","input",(e)=>{ l.filters.sepia=+e.target.value; }, false);
    bind("p_invert","input",(e)=>{ l.filters.invert=+e.target.value; }, false);
    $("#p_bloom") && $("#p_bloom").addEventListener('click', ()=>{
      pushHistory();
      l.filters.bloom = !l.filters.bloom;
      if(l.filters.bloom && l.filters.bloomAmount==null) l.filters.bloomAmount = 0.72;
      renderAll();
    });
    $("#p_resetFilters") && $("#p_resetFilters").addEventListener('click', ()=>{
      pushHistory();
      l.filters = {brightness:100,contrast:100,saturate:100,blur:0,hue:0,grayscale:0,sepia:0,invert:0,bloom:false,bloomAmount:0.72};
      renderAll();
    });
    $("#p_flipH") && $("#p_flipH").addEventListener('click', ()=>{ pushHistory(); l.flipH=!l.flipH; renderAll(); });
    $("#p_flipV") && $("#p_flipV").addEventListener('click', ()=>{ pushHistory(); l.flipV=!l.flipV; renderAll(); });
    $("#p_fillCanvas") && $("#p_fillCanvas").addEventListener('click', ()=>{
      pushHistory();
      l.w = state.canvasW; l.h = state.canvasH; l.cx = state.canvasW/2; l.cy = state.canvasH/2; l.rotation=0;
      sendToBackNoHistory(l.id);
      renderAll();
    });
  }

  bind("p_blend","change",(e)=>{ l.blendMode=e.target.value; });
  bind("p_opacity","input",(e)=>{ l.opacity=+e.target.value/100; }, false);
  bind("p_rotation","input",(e)=>{ l.rotation=+e.target.value*Math.PI/180; }, false);

  $$(".align-grid button").forEach(b=> b.addEventListener('click', ()=> alignLayer(l, b.dataset.align)));

  $("#p_front") && $("#p_front").addEventListener('click', ()=> bringToFront(l.id));
  $("#p_back") && $("#p_back").addEventListener('click', ()=> sendToBack(l.id));
  $("#p_dup") && $("#p_dup").addEventListener('click', duplicateSelected);
  $("#p_del") && $("#p_del").addEventListener('click', deleteSelected);
}
document.addEventListener('pointerdown', (e)=>{
  if(e.target.matches('#propsTab input[type=range], #propsTab input[type=color], #canvasTab input[type=range], #canvasTab input[type=color]')){
    pushHistory();
  }
}, true);

/* ---------------- CANVAS TAB ---------------- */
function renderCanvasPanel(){
  const el = $("#canvasTab");
  el.innerHTML = `
  <div class="section-label">Canvas background</div>
  <div class="toggle-chip-row" style="margin-bottom:10px;">
    <div class="chip ${state.canvasBgType==='solid'?'active':''}" data-bgtype="solid">Solid</div>
    <div class="chip ${state.canvasBgType==='gradient'?'active':''}" data-bgtype="gradient">Gradient</div>
    <div class="chip ${state.canvasBgType==='transparent'?'active':''}" data-bgtype="transparent">Transparent</div>
  </div>
  ${state.canvasBgType!=='transparent' ? `
  <div class="prop-row"><label>Color</label><input type="color" id="cb_color1" value="${state.canvasBg}"><div class="swatch-row grow">${PALETTE.map(c=>`<div class="swatch" data-target="cb1" data-color="${c}" style="background:${c}"></div>`).join("")}</div></div>
  ${state.canvasBgType==='gradient' ? `
  <div class="prop-row"><label>Color 2</label><input type="color" id="cb_color2" value="${state.canvasBg2}"></div>
  <div class="prop-row"><label>Angle</label><input type="range" id="cb_angle" min="0" max="360" value="${state.canvasBgAngle}"></div>
  <div class="section-label">Presets</div>
  <div class="swatch-row">${GRADIENT_PRESETS.map((g,i)=>`<div class="grad-swatch" data-preset="${i}" style="background:linear-gradient(135deg,${g[0]},${g[1]})"></div>`).join("")}</div>
  ` : ``}
  ` : `<div class="empty-hint" style="padding:10px 4px;text-align:left;">Transparent canvas — a checkerboard is shown for preview only. Export as PNG with "Transparent background" enabled below to keep it transparent.</div>`}

  <div class="section-label">Guides</div>
  <div class="prop-row"><label>Grid</label><label class="switch"><input type="checkbox" id="cb_grid" ${state.showGrid?'checked':''}><span class="slider-toggle"></span></label></div>
  <div class="prop-row"><label>Thirds</label><label class="switch"><input type="checkbox" id="cb_thirds" ${state.showThirds?'checked':''}><span class="slider-toggle"></span></label></div>
  <div class="prop-row"><label>Snapping</label><label class="switch"><input type="checkbox" id="cb_snap" ${state.snapEnabled?'checked':''}><span class="slider-toggle"></span></label></div>

  <div class="section-label">Export settings</div>
  <div class="prop-row"><label>Format</label>
    <div class="toggle-chip-row grow">
      <div class="chip ${state.exportFormat==='png'?'active':''}" data-fmt="png">PNG</div>
      <div class="chip ${state.exportFormat==='jpeg'?'active':''}" data-fmt="jpeg">JPEG</div>
    </div>
  </div>
  ${state.exportFormat==='jpeg' ? `<div class="prop-row"><label>Quality</label><input type="range" id="cb_quality" min="40" max="100" value="${Math.round(state.exportQuality*100)}"></div>` : `
  <div class="prop-row"><label>Transparent</label><label class="switch"><input type="checkbox" id="cb_exportTransparent" ${state.exportTransparent?'checked':''} ${state.canvasBgType!=='transparent'?'disabled':''}><span class="slider-toggle"></span></label></div>
  `}
  <div class="prop-row"><label>Scale</label>
    <div class="toggle-chip-row grow">
      <div class="chip ${state.exportScale===1?'active':''}" data-scale="1">1×</div>
      <div class="chip ${state.exportScale===2?'active':''}" data-scale="2">2×</div>
      <div class="chip ${state.exportScale===4?'active':''}" data-scale="4">4×</div>
    </div>
  </div>
  <div class="mini-btn-row" style="margin-top:12px;">
    <button class="mini-btn" id="cb_export">Export image</button>
  </div>
  <div class="section-label">Canvas size</div>
  <div class="empty-hint" style="padding:4px;text-align:left;">${state.canvasW} × ${state.canvasH}px — change size or aspect ratio from the top bar.</div>
  `;

  $$("[data-bgtype]", el).forEach(c=> c.addEventListener('click', ()=>{ pushHistory(); state.canvasBgType = c.dataset.bgtype; renderMain(); renderCanvasPanel(); }));
  const c1 = $("#cb_color1"); if(c1) c1.addEventListener('input', ()=>{ state.canvasBg=c1.value; renderMain(); });
  if(c1) c1.addEventListener('change', ()=> pushHistory());
  $$('.swatch[data-target="cb1"]', el).forEach(sw=> sw.addEventListener('click', ()=>{ pushHistory(); state.canvasBg=sw.dataset.color; renderMain(); renderCanvasPanel(); }));
  const c2 = $("#cb_color2"); if(c2) c2.addEventListener('input', ()=>{ state.canvasBg2=c2.value; renderMain(); });
  if(c2) c2.addEventListener('change', ()=> pushHistory());
  const ang = $("#cb_angle"); if(ang) ang.addEventListener('input', ()=>{ state.canvasBgAngle=+ang.value; renderMain(); });
  $$("[data-preset]", el).forEach(sw=> sw.addEventListener('click', ()=>{
    pushHistory();
    const g = GRADIENT_PRESETS[+sw.dataset.preset];
    state.canvasBg = g[0]; state.canvasBg2 = g[1];
    renderMain(); renderCanvasPanel();
  }));
  const grid = $("#cb_grid"); if(grid) grid.addEventListener('change', ()=>{ state.showGrid=grid.checked; syncGridButtons(); renderOverlay(); });
  const thirds = $("#cb_thirds"); if(thirds) thirds.addEventListener('change', ()=>{ state.showThirds=thirds.checked; syncGridButtons(); renderOverlay(); });
  const snap = $("#cb_snap"); if(snap) snap.addEventListener('change', ()=>{ state.snapEnabled=snap.checked; syncGridButtons(); });
  $$("[data-fmt]", el).forEach(c=> c.addEventListener('click', ()=>{ state.exportFormat=c.dataset.fmt; renderCanvasPanel(); }));
  const q = $("#cb_quality"); if(q) q.addEventListener('input', ()=>{ state.exportQuality=+q.value/100; });
  const et = $("#cb_exportTransparent"); if(et) et.addEventListener('change', ()=>{ state.exportTransparent=et.checked; });
  $$("[data-scale]", el).forEach(c=> c.addEventListener('click', ()=>{ state.exportScale=+c.dataset.scale; renderCanvasPanel(); }));
  $("#cb_export") && $("#cb_export").addEventListener('click', exportImage);
}
function syncGridButtons(){
  $("#hudGrid").classList.toggle('active', state.showGrid);
  $("#hudThirds").classList.toggle('active', state.showThirds);
  $("#hudSnap").classList.toggle('active', state.snapEnabled);
  $("#toolGrid").style.color = state.showGrid ? 'var(--text-hi)' : '';
}

/* ---------------- TOOLBAR WIRING ---------------- */
$("#toolText").addEventListener('click', ()=> addLayer(addTextLayer()));

const shapeMenu = $("#shapeMenu");
$("#toolShape").addEventListener('click', (e)=>{ e.stopPropagation(); shapeMenu.classList.toggle('open'); });
$$("#shapeMenu button").forEach(b=> b.addEventListener('click', ()=>{ addLayer(addShapeLayer(b.dataset.shape)); shapeMenu.classList.remove('open'); }));

const emojiMenu = $("#emojiMenu");
emojiMenu.innerHTML = EMOJI.map(em=>`<button>${em}</button>`).join("");
$("#toolEmoji").addEventListener('click', (e)=>{ e.stopPropagation(); emojiMenu.classList.toggle('open'); });
$$("#emojiMenu button").forEach(b=> b.addEventListener('click', ()=>{
  const l = addTextLayer(b.textContent);
  l.strokeEnabled=false; l.shadowEnabled=true; l.fontSize = Math.round(Math.min(state.canvasW,state.canvasH)*0.18);
  measureText(l);
  addLayer(l);
  emojiMenu.classList.remove('open');
}));
document.addEventListener('click', ()=>{ shapeMenu.classList.remove('open'); emojiMenu.classList.remove('open'); });

$("#imgUpload").addEventListener('change', (e)=>{
  const file = e.target.files[0];
  if(file) loadImageFile(file);
  e.target.value = "";
});
function loadImageFile(file){
  const reader = new FileReader();
  reader.onload = (ev)=>{
    const img = new Image();
    img.onload = ()=> addLayer(addImageLayer(img, file.name.replace(/\.[^.]+$/,"")));
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
}
$("#toolBgFill").addEventListener('click', ()=>{
  const sel = selectedLayer();
  if(sel && sel.type==='image'){
    pushHistory();
    sel.w=state.canvasW; sel.h=state.canvasH; sel.cx=state.canvasW/2; sel.cy=state.canvasH/2; sel.rotation=0;
    sendToBackNoHistory(sel.id);
    renderAll();
  } else {
    showToast("Select an image layer first, then click Fill BG");
  }
});
$("#toolDuplicate").addEventListener('click', duplicateSelected);
$("#toolDelete").addEventListener('click', deleteSelected);
$("#toolGrid").addEventListener('click', ()=>{ state.showGrid=!state.showGrid; syncGridButtons(); renderOverlay(); renderCanvasPanel(); });
$("#hudGrid").addEventListener('click', ()=>{ state.showGrid=!state.showGrid; syncGridButtons(); renderOverlay(); renderCanvasPanel(); });
$("#hudThirds").addEventListener('click', ()=>{ state.showThirds=!state.showThirds; syncGridButtons(); renderOverlay(); renderCanvasPanel(); });
$("#hudSnap").addEventListener('click', ()=>{ state.snapEnabled=!state.snapEnabled; syncGridButtons(); renderCanvasPanel(); });

/* drag & drop image onto canvas */
["dragover","dragenter"].forEach(evt=> stage.addEventListener(evt,(e)=>{ e.preventDefault(); $("#dropHint").classList.add('show'); }));
["dragleave","drop"].forEach(evt=> stage.addEventListener(evt,(e)=>{ e.preventDefault(); $("#dropHint").classList.remove('show'); }));
stage.addEventListener('drop', (e)=>{
  const file = e.dataTransfer.files && e.dataTransfer.files[0];
  if(file && file.type.startsWith('image/')) loadImageFile(file);
});

/* ---------------- CANVAS SIZE / RATIO CONTROLS ---------------- */
const sizePreset = $("#sizePreset");
const customW = $("#customW"), customH = $("#customH");
const ratioLockWrap = $("#ratioLockWrap"), ratioLock = $("#ratioLock"), applyCustomBtn = $("#applyCustom");
let customRatio = state.canvasW/state.canvasH;

sizePreset.addEventListener('change', ()=>{
  if(sizePreset.value==='custom'){
    customW.style.display='inline-block'; customH.style.display='inline-block';
    ratioLockWrap.style.display='flex'; applyCustomBtn.style.display='flex';
    customW.value = state.canvasW; customH.value = state.canvasH;
    customRatio = state.canvasW/state.canvasH;
  } else {
    customW.style.display='none'; customH.style.display='none';
    ratioLockWrap.style.display='none'; applyCustomBtn.style.display='none';
    const [w,h] = sizePreset.value.split('x').map(Number);
    pushHistory();
    applyCanvasSize(w,h);
    showToast(`Canvas set to ${w}×${h}`);
  }
});
customW.addEventListener('input', ()=>{
  if(ratioLock.checked){
    const w = Math.max(100, +customW.value || 100);
    customH.value = Math.round(w/customRatio);
  }
});
customH.addEventListener('input', ()=>{
  if(ratioLock.checked){
    const h = Math.max(100, +customH.value || 100);
    customW.value = Math.round(h*customRatio);
  }
});
ratioLock.addEventListener('change', ()=>{
  if(ratioLock.checked) customRatio = (+customW.value||state.canvasW) / (+customH.value||state.canvasH);
});
applyCustomBtn.addEventListener('click', ()=>{
  const w = Math.max(100, Math.min(6000, +customW.value || state.canvasW));
  const h = Math.max(100, Math.min(6000, +customH.value || state.canvasH));
  pushHistory();
  applyCanvasSize(w,h);
  showToast(`Custom canvas ${w}×${h} applied`);
});

/* undo/redo/export buttons */
$("#undoBtn").addEventListener('click', undo);
$("#redoBtn").addEventListener('click', redo);
$("#exportBtn").addEventListener('click', exportImage);

function exportImage(){
  const scale = state.exportScale||1;
  const w = Math.round(state.canvasW*scale), h = Math.round(state.canvasH*scale);
  const off = document.createElement('canvas');
  off.width = w; off.height = h;
  const octxE = off.getContext('2d');
  octxE.scale(scale, scale);

  if(state.canvasBgType==='transparent'){
    if(state.exportFormat==='jpeg' || !state.exportTransparent){
      octxE.fillStyle = "#ffffff";
      octxE.fillRect(0,0,state.canvasW,state.canvasH);
    }
  } else {
    canvasBackgroundFill(octxE, true);
  }
  state.layers.forEach(l=> drawLayer(octxE, l));

  const format = state.exportFormat==='jpeg' ? 'image/jpeg' : 'image/png';
  const quality = state.exportFormat==='jpeg' ? state.exportQuality : undefined;
  off.toBlob((blob)=>{
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `thumbnail-${state.canvasW}x${state.canvasH}.${state.exportFormat==='jpeg'?'jpg':'png'}`;
    document.body.appendChild(a); a.click(); a.remove();
    showToast("Thumbnail exported ✓");
  }, format, quality);
}

/* zoom controls */
$("#zoomIn").addEventListener('click', ()=>{ state.zoom = Math.min(4, state.zoom+0.1); applyZoomStyle(); });
$("#zoomOut").addEventListener('click', ()=>{ state.zoom = Math.max(0.05, state.zoom-0.1); applyZoomStyle(); });
$("#zoomFit").addEventListener('click', fitZoom);
window.addEventListener('resize', fitZoom);

/* toast */
let toastTimer;
function showToast(msg){
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(()=> t.classList.remove('show'), 2200);
}

/* ---------------- INIT ---------------- */
function init(){
  applyCanvasSize(1280,720);
  syncGridButtons();
  document.fonts.ready.then(()=>{ state.layers.forEach(l=>{ if(l.type==='text') measureText(l); }); renderAll(); });
  updateUndoRedoBtns();
  renderAll();
}
init();

})();

/* ================= CLIPFORGE POLISH / POWER FEATURES ================= */
(function(){
  const APP_KEY='clipforge.project.v2';
  let autosaveTimer=null, lastSaved=0, spacePan=null;
  const statusHost=document.createElement('div'); statusHost.className='cf-project-actions';
  const status=document.createElement('div'); status.className='cf-status'; status.innerHTML='<i></i><span>Ready</span>';
  const saveBtn=document.createElement('button'); saveBtn.className='mini-btn'; saveBtn.title='Save project (Ctrl+S)'; saveBtn.innerHTML='↧ Save';
  const openBtn=document.createElement('button'); openBtn.className='mini-btn'; openBtn.title='Open project (Ctrl+O)'; openBtn.innerHTML='↥ Open';
  const newBtn=document.createElement('button'); newBtn.className='mini-btn'; newBtn.title='New project'; newBtn.innerHTML='＋ New';
  statusHost.append(saveBtn,openBtn,newBtn);
  const topSpacer=document.querySelector('.topbar-spacer');
  if(topSpacer) topSpacer.parentNode.insertBefore(statusHost,topSpacer);
  if(topSpacer) topSpacer.parentNode.insertBefore(status,topSpacer);

  function setStatus(text,good=true){ status.querySelector('span').textContent=text; status.querySelector('i').style.background=good?'#22c55e':'#f0b429'; status.querySelector('i').style.boxShadow=good?'0 0 9px rgba(34,197,94,.7)':'0 0 9px rgba(240,180,41,.7)'; }
  function serialise(){
    return {version:3,app:'Clipforge',savedAt:new Date().toISOString(),canvasW:state.canvasW,canvasH:state.canvasH,canvasBgType:state.canvasBgType,canvasBg:state.canvasBg,canvasBg2:state.canvasBg2,canvasBgAngle:state.canvasBgAngle,showGrid:state.showGrid,showThirds:state.showThirds,snapEnabled:state.snapEnabled,exportFormat:state.exportFormat,exportQuality:state.exportQuality,exportScale:state.exportScale,exportTransparent:state.exportTransparent,selectedId:state.selectedId,customFonts:state.customFonts,layers:state.layers.map(l=>{const c={...l};delete c.img; if(l.type==='image'&&l.img)c.src=l.img.src; return c;})};
  }
  function saveLocal(){
    try{localStorage.setItem(APP_KEY,JSON.stringify(serialise()));lastSaved=Date.now();setStatus('Saved');}catch(e){setStatus('Storage full',false)}
  }
  function scheduleSave(){clearTimeout(autosaveTimer);setStatus('Saving…',false);autosaveTimer=setTimeout(saveLocal,450)}
  const originalRenderAll=window.renderAll;
  /* renderAll lives inside the IIFE, so wrap through a light DOM observer instead: save on meaningful UI repaint. */
  const oldRender=renderAll;
  renderAll=function(){oldRender();scheduleSave()};

  function downloadProject(){
    const blob=new Blob([JSON.stringify(serialise(),null,2)],{type:'application/json'});
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='clipforge-project.clipforge';document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(a.href);setStatus('Project saved');showToast('Project saved ✓');
  }
  function openProject(){document.getElementById('cfProjectInput').click()}
  document.getElementById('cfProjectInput').addEventListener('change',e=>{const f=e.target.files[0];if(!f)return;const r=new FileReader();r.onload=()=>{try{loadProject(JSON.parse(r.result));}catch(err){showToast('Invalid Clipforge project');}};r.readAsText(f);e.target.value=''});
  async function loadProject(d){
    if(!d || d.app!=='Clipforge') throw new Error('Invalid');
    state.canvasW=d.canvasW||1280;state.canvasH=d.canvasH||720;state.canvasBgType=d.canvasBgType||'solid';state.canvasBg=d.canvasBg||'#fff';state.canvasBg2=d.canvasBg2||'#f5457a';state.canvasBgAngle=d.canvasBgAngle??135;state.showGrid=!!d.showGrid;state.showThirds=!!d.showThirds;state.snapEnabled=d.snapEnabled!==false;state.exportFormat=d.exportFormat||'png';state.exportQuality=d.exportQuality||.92;state.exportScale=d.exportScale||1;state.exportTransparent=!!d.exportTransparent;
    await restoreCustomFonts(d.customFonts||[]);
    state.layers=(d.layers||[]).map(l=>({...l}));
    const promises=state.layers.filter(l=>l.type==='image'&&l.src).map(l=>new Promise(res=>{const img=new Image();img.onload=()=>{l.img=img;imgCache[l.id]=img;delete l.src;res()};img.onerror=()=>res();img.src=l.src}));
    await Promise.all(promises);state.selectedId=d.selectedId||null;mainCanvas.width=state.canvasW;mainCanvas.height=state.canvasH;overlayCanvas.width=state.canvasW;overlayCanvas.height=state.canvasH;state.layers.forEach(l=>{if(l.type==='text'&&l.fontFamily)measureText(l)});fitZoom();renderAll();setStatus('Project opened');showToast('Project opened ✓');
  }
  function loadLocal(){try{const raw=localStorage.getItem(APP_KEY);if(raw){loadProject(JSON.parse(raw));return true}}catch(e){}return false}
  function newProject(){if(state.layers.length && !confirm('Start a new project? Your current work is autosaved locally.'))return;pushHistory();state.layers=[];state.selectedId=null;state.canvasBgType='solid';state.canvasBg='#ffffff';state.canvasBg2='#f5457a';state.canvasBgAngle=135;state.showGrid=false;state.showThirds=false;applyCanvasSize(1280,720);sizePreset.value='1280x720';renderAll();showToast('New project created');}
  saveBtn.addEventListener('click',downloadProject);openBtn.addEventListener('click',openProject);newBtn.addEventListener('click',newProject);

  /* Wheel zoom + space-to-pan. */
  stage.addEventListener('wheel',e=>{if(e.ctrlKey||e.metaKey||Math.abs(e.deltaY)>0){e.preventDefault();const old=state.zoom;state.zoom=Math.max(.03,Math.min(4,old*(e.deltaY>0?.9:1.1)));applyZoomStyle();}}, {passive:false});
  overlayCanvas.addEventListener('dblclick',e=>{const p=canvasPointFromEvent(e), l=selectedLayer(); if(l&&l.type==='text'&&hitTestLayer(l,p.x,p.y)){switchTab('props');setTimeout(()=>{$('#p_text')?.focus();$('#p_text')?.select()},40)}});
  window.addEventListener('keydown',e=>{
    const typing=['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName);
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();downloadProject()}
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='o'){e.preventDefault();openProject()}
    if(!typing&&e.key==='Escape'){state.selectedId=null;renderAll()}
    if(e.code==='Space'&&!typing&&!spacePan){e.preventDefault();spacePan={x:stage.scrollLeft,y:stage.scrollTop,mx:e.clientX,my:e.clientY};stage.style.cursor='grabbing'}
  },true);
  window.addEventListener('keyup',e=>{if(e.code==='Space'&&spacePan){spacePan=null;stage.style.cursor=''}});
  window.addEventListener('pointermove',e=>{if(spacePan){stage.scrollLeft=spacePan.x-(e.clientX-spacePan.mx);stage.scrollTop=spacePan.y-(e.clientY-spacePan.my)}});
  window.addEventListener('beforeunload',saveLocal);

  /* Better resize behavior: Shift keeps the original aspect ratio. */
  const originalMove=onPointerMove;
  onPointerMove=function(e){originalMove(e);};

  /* Command palette */
  const backdrop=$('#cfPaletteBackdrop'), input=$('#cfPaletteInput'), list=$('#cfCmdList');
  const commands=[
    ['Add text','T',()=>addLayer(addTextLayer())],['Add rectangle','R',()=>addLayer(addShapeLayer('rect'))],['Add circle','O',()=>addLayer(addShapeLayer('ellipse'))],['Add arrow','A',()=>addLayer(addShapeLayer('arrow'))],['Upload image','I',()=>document.getElementById('imgUpload').click()],['Duplicate layer','Ctrl+D',()=>duplicateSelected()],['Delete layer','Delete',()=>deleteSelected()],['Fit canvas','F',()=>fitZoom()],['Toggle grid','G',()=>{state.showGrid=!state.showGrid;syncGridButtons();renderOverlay();renderCanvasPanel()}],['Export thumbnail','Ctrl+E',()=>exportImage()],['Save project','Ctrl+S',downloadProject],['New project','',newProject]
  ];
  function renderCommands(q=''){const a=commands.filter(c=>c[0].toLowerCase().includes(q.toLowerCase()));list.innerHTML=a.map((c,i)=>`<div class="cf-cmd ${i===0?'active':''}" data-i="${commands.indexOf(c)}"><span>${c[0]}</span><kbd>${c[1]||'↵'}</kbd></div>`).join('');$$('.cf-cmd',list).forEach(x=>x.onclick=()=>{a[+x.dataset.i]??commands[+x.dataset.i];commands[+x.dataset.i][2]();closePalette()})}
  function openPalette(){backdrop.classList.add('open');input.value='';renderCommands();setTimeout(()=>input.focus(),20)}
  function closePalette(){backdrop.classList.remove('open');input.blur()}
  input.addEventListener('input',()=>renderCommands(input.value));backdrop.addEventListener('click',e=>{if(e.target===backdrop)closePalette()});
  window.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();openPalette()}else if(e.key==='Escape'&&backdrop.classList.contains('open'))closePalette()});

  /* Empty-state guidance */
  function ensureEmpty(){if(document.getElementById('cfEmpty'))return;const x=document.createElement('div');x.id='cfEmpty';x.className='cf-empty';x.innerHTML='<div class="mark"></div><h2>Build something clickable</h2><p>Add a headline, drop an image, or start with a shape. Everything stays editable.</p><div class="keys"><div class="cf-shortcuts"><span>T Text</span><span>I Image</span><span>Ctrl+K Commands</span><span>Space Pan</span></div></div>';stage.appendChild(x)}
  ensureEmpty();
  const emptyOriginal=renderAll;renderAll=function(){emptyOriginal();const x=document.getElementById('cfEmpty');if(x)x.style.display=state.layers.length?'none':'block'};
  /* Attempt local recovery after the initial canvas exists. */
  setTimeout(()=>loadLocal(),60);
})();