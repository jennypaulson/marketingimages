/* ---------- graphic renderer (1080x1080) v2: accent words + photo layout ---------- */
const PHOTOS = {}, LOADED = {};
function loadPhoto(url){
  if (String(url).startsWith('private:')) return Promise.resolve(null); // private stock: only the agent's render can show it
  if (!PHOTOS[url]) PHOTOS[url] = new Promise(res=>{ const im = new Image(); im.crossOrigin = "anonymous"; im.onload = ()=>{ LOADED[url] = im; res(im); }; im.onerror = ()=>res(null); im.src = url; });
  return PHOTOS[url];
}
function fitSize(ctx, lines, weight, max, maxW){ let s = max; while (s > 20){ ctx.font = `${weight} ${s}px ${FONT}`; if (lines.every(l => ctx.measureText(l).width <= maxW)) break; s -= 2; } return s; }
function roundRect(ctx,x,y,w,h,r){ ctx.beginPath(); ctx.moveTo(x+r,y); ctx.arcTo(x+w,y,x+w,y+h,r); ctx.arcTo(x+w,y+h,x,y+h,r); ctx.arcTo(x,y+h,x,y,r); ctx.arcTo(x,y,x+w,y,r); ctx.closePath(); }
function drawClassic(canvas, g, photoImg){
  const W = 1080, ctx = canvas.getContext("2d");
  canvas.width = W; canvas.height = W;
  const bg = g.bg || "#0540a5";
  ctx.fillStyle = bg; ctx.fillRect(0,0,W,W);
  let photo = photoImg || null;
  if (g.photo && !photo){
    loadPhoto(g.photo).then(im=>{ if (im && canvas.isConnected !== false) drawClassic(canvas, g, im); });
  }
  if (photo){
    const s = Math.max(W/photo.width, W/photo.height), pw = photo.width*s, ph = photo.height*s;
    const fx = g.photoFocusX ?? 0.5, fy = g.photoFocusY ?? 0.4;
    ctx.drawImage(photo, (W-pw)*fx, (W-ph)*fy, pw, ph);
    const dark = g.overlay ?? 0.55, gr = ctx.createLinearGradient(0,0,0,W);
    gr.addColorStop(0, `rgba(0,0,0,${Math.max(0,dark-0.35)})`); gr.addColorStop(0.45, `rgba(0,0,0,${dark-0.1})`); gr.addColorStop(1, `rgba(0,0,0,${Math.min(0.92,dark+0.3)})`);
    ctx.fillStyle = gr; ctx.fillRect(0,0,W,W);
  } else if (bg.toLowerCase() === "#0540a5"){ const gr = ctx.createLinearGradient(0,0,W,W); gr.addColorStop(0,"rgba(255,255,255,0.05)"); gr.addColorStop(1,"rgba(0,0,0,0.12)"); ctx.fillStyle = gr; ctx.fillRect(0,0,W,W); }
  const maxW = 900, blocks = [];
  const accent = new Set((g.accent||[]).map(w=>String(w).toUpperCase().replace(/[^A-Z0-9+]/g,"")));
  const isAcc = t => accent.has(t.toUpperCase().replace(/[^A-Z0-9+]/g,""));
  const drawLine = (l, y, color, acc) => {
    if (!acc || !accent.size){ ctx.fillStyle = color; ctx.textAlign = "center"; ctx.fillText(l, W/2, y); return; }
    const parts = l.split(/(\s+)/), w = ctx.measureText(l).width; let x = (W-w)/2; ctx.textAlign = "left";
    parts.forEach(p=>{ ctx.fillStyle = (p.trim() && isAcc(p)) ? "#ff6600" : color; ctx.fillText(p, x, y); x += ctx.measureText(p).width; });
  };
  if (g.pill){ ctx.font = `700 30px ${FONT}`; const tw = ctx.measureText(g.pill).width; blocks.push({h:70, gap:56, draw:y=>{ const pw = tw + 60, x = (W-pw)/2; ctx.fillStyle = "#ff6600"; roundRect(ctx,x,y,pw,70,35); ctx.fill(); ctx.fillStyle="#fff"; ctx.font=`700 30px ${FONT}`; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText(g.pill, W/2, y+36); }}); }
  const textBlock = (lines, weight, max, gap, color="#fff", acc=false) => { const s = fitSize(ctx, lines, weight, max, maxW), lh = Math.round(s*1.12); blocks.push({h: lh*lines.length, gap, draw:y=>{ ctx.font=`${weight} ${s}px ${FONT}`; ctx.textBaseline="top"; lines.forEach((l,i)=>drawLine(l, y+i*lh, color, acc)); }}); };
  if (g.headline) textBlock(g.headline, 700, g.headlineMax || 96, g.divider ? 40 : 48, "#fff", true);
  if (g.divider) blocks.push({h:4, gap:40, draw:y=>{ ctx.fillStyle="#0092cb"; ctx.fillRect(W/2-60,y,120,4); }});
  if (g.headline2) textBlock(g.headline2, 700, g.headline2Max || 58, 48, "#fff", true);
  if (g.checklist){ ctx.font = `400 42px ${FONT}`; const items = g.checklist.map(t=>"✓  "+t); const bw = Math.max(...items.map(t=>ctx.measureText(t).width)), lh = 62; blocks.push({h: lh*items.length, gap:52, draw:y=>{ ctx.fillStyle="#fff"; ctx.font=`400 42px ${FONT}`; ctx.textAlign="left"; ctx.textBaseline="top"; items.forEach((t,i)=>ctx.fillText(t,(W-bw)/2,y+i*lh)); }}); }
  if (g.supportLine) textBlock([g.supportLine], 400, 36, 52);
  if (g.cta) textBlock([g.cta], 700, 40, 26);
  if (g.footer){ const fs = g.footerSize || 32; blocks.push({h:fs+4, gap:0, draw:y=>{ ctx.fillStyle = g.footerColor || "rgba(255,255,255,0.85)"; ctx.font=`${fs>32?700:400} ${fs}px ${FONT}`; ctx.textAlign="center"; ctx.textBaseline="top"; ctx.fillText(g.footer, W/2, y); }}); }
  if (!blocks.length) return;
  blocks[blocks.length-1].gap = 0;
  const total = blocks.reduce((a,b)=>a+b.h+b.gap,0);
  let y = (photo) ? Math.max(70, W - 80 - total) : Math.max(70, (W-total)/2);
  blocks.forEach(b=>{ b.draw(y); y += b.h + b.gap; });
}
/* ---------- v3 brand styles ("statement", "stat"), square 1080x1080 or story 1080x1920 ---------- */
const BFONT = 'Poppins, "Helvetica Neue", Helvetica, Arial, sans-serif';
function brandFontsReady(){ try { return document.fonts.check(`800 40px Poppins`) && document.fonts.check(`400 40px Poppins`); } catch(e){ return true; } }
function wrapWords(ctx, text, maxW){ const words = String(text).split(/\s+/).filter(Boolean), out = []; let cur = "";
  words.forEach(w=>{ const t = cur ? cur+" "+w : w; if (ctx.measureText(t).width <= maxW || !cur) cur = t; else { out.push(cur); cur = w; } }); if (cur) out.push(cur); return out; }
function fitWrapped(ctx, items, weight, max, min, maxW, maxLines){ let s = max, lines = [];
  for (; s >= min; s -= 2){ ctx.font = `${weight} ${s}px ${BFONT}`; lines = items.flatMap(t=>wrapWords(ctx, t, maxW)); if (lines.length <= maxLines && lines.every(l=>ctx.measureText(l).width <= maxW)) break; }
  return {s: Math.max(s,min), lines}; }
function texture(ctx, W, H, alpha){ ctx.save(); ctx.strokeStyle = `rgba(255,255,255,${alpha})`; ctx.lineWidth = 1.2; ctx.beginPath(); for (let x = -H; x < W; x += 30){ ctx.moveTo(x,0); ctx.lineTo(x+H,H); } ctx.stroke(); ctx.restore(); }
function pillAt(ctx, text, x, y, h, fs, align){ ctx.font = `700 ${fs}px ${BFONT}`; const w = ctx.measureText(text).width + fs*1.6; const px = align==="right" ? x - w : x;
  ctx.fillStyle = "#ff6600"; roundRect(ctx, px, y, w, h, h/2); ctx.fill(); ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(text, px + w/2, y + h/2 + 1); return w; }
// Real IndusTrack logo (geometry of the website's IndusTrack-Logo-1.svg, 320x72): mark + wordmark + descriptor.
// variant "blue" (on #0540a5: white tile, blue bars), "dark" (on black/photo: blue tile, white bars) or "light" (the real logo colors on white:
// blue tile, blue wordmark, sky blue descriptor; used on the white top strip). Returns its width.
function drawLogo(ctx, x, y, h, variant, align){ const k = h/72, LF0 = '"Helvetica Neue", Helvetica, Arial, sans-serif'; ctx.save();
  try { ctx.letterSpacing = (-0.8*k)+"px"; } catch(e){} ctx.font = `700 ${24*k}px ${LF0}`; const w1 = 88*k + ctx.measureText("IndusTrack").width;
  try { ctx.letterSpacing = (3.5*k)+"px"; } catch(e){} ctx.font = `400 ${9*k}px ${LF0}`; const w2 = 90*k + ctx.measureText("FIELD SERVICE SOFTWARE").width - 3.5*k;
  const w = Math.max(w1, w2), x0 = align==="right" ? x - w : x;
  ctx.fillStyle = variant==="blue" ? "#ffffff" : "#0540a5"; roundRect(ctx, x0, y, 72*k, 72*k, 14*k); ctx.fill();
  const bar = variant==="blue" ? "#0540a5" : "#ffffff"; [[16,40,bar],[31,27,bar],[46,14,"#ff6600"]].forEach(([by,bw,c])=>{ ctx.fillStyle = c; roundRect(ctx, x0+12*k, y+by*k, bw*k, 9*k, 4.5*k); ctx.fill(); });
  const LF = '"Helvetica Neue", Helvetica, Arial, sans-serif'; ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
  try { ctx.letterSpacing = (-0.8*k)+"px"; } catch(e){} ctx.font = `700 ${24*k}px ${LF}`; ctx.fillStyle = variant==="light" ? "#0540a5" : "#ffffff"; ctx.fillText("IndusTrack", x0+88*k, y+36*k);
  try { ctx.letterSpacing = (3.5*k)+"px"; } catch(e){} ctx.font = `400 ${9*k}px ${LF}`; ctx.fillStyle = variant==="light" ? "#0092cb" : variant==="blue" ? "#a9bdf5" : "rgba(255,255,255,0.85)"; ctx.fillText("FIELD SERVICE SOFTWARE", x0+90*k, y+53*k);
  try { ctx.letterSpacing = "0px"; } catch(e){} ctx.restore(); return w; }
function accentWords(g){ return new Set((g.accent||[]).map(w=>String(w).toUpperCase().replace(/[^A-Z0-9+$]/g,""))); }
function drawWordsLeft(ctx, line, x, y, color, acc){ const parts = line.split(/(\s+)/); ctx.textAlign = "left"; parts.forEach(p=>{ ctx.fillStyle = (p.trim() && acc.has(p.toUpperCase().replace(/[^A-Z0-9+$]/g,""))) ? "#ff6600" : color; ctx.fillText(p, x, y); x += ctx.measureText(p).width; }); }
function drawWordsCenter(ctx, line, cx, y, color, acc){ const w = ctx.measureText(line).width; drawWordsLeft(ctx, line, cx - w/2, y, color, acc); }
function qBox(ctx, text, x, y, w, h, fill, fs){ ctx.fillStyle = fill; roundRect(ctx, x, y, w, h, 16); ctx.fill(); ctx.strokeStyle = "#ff6600"; ctx.lineWidth = 2; roundRect(ctx, x, y, w, h, 16); ctx.stroke();
  const f = fitWrapped(ctx, [text], 500, fs, 18, w - 60, 2); ctx.font = `500 ${f.s}px ${BFONT}`; ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; const lh = f.s*1.3, y0 = y + h/2 - (f.lines.length-1)*lh/2; f.lines.forEach((l,i)=>ctx.fillText(l, x + w/2, y0 + i*lh)); }
function drawBrand(canvas, g, photo, fmt){
  const story = fmt === "story", z = story ? 1.3 : 1, W = 1080, H = story ? 1920 : 1080, ctx = canvas.getContext("2d"), acc = accentWords(g);
  canvas.width = W; canvas.height = H; ctx.textBaseline = "alphabetic";
  if (g.photo && !photo){ loadPhoto(g.photo).then(im=>{ if (im && canvas.isConnected !== false) drawBrand(canvas, g, im, fmt); }); }
  if (typeof document !== "undefined" && document.fonts && !brandFontsReady()){ Promise.all(["400","500","700","800"].map(w=>document.fonts.load(`${w} 40px Poppins`))).then(()=>{ if (brandFontsReady()) drawBrand(canvas, g, photo, fmt); }).catch(()=>{}); }
  if (g.style === "stat" && g.screenshot) return drawStatShot(canvas, ctx, g, story, W, H, z, acc, fmt);
  if (g.style === "parts") return drawParts(ctx, g, story, W, H, z, acc);
  if (g.style === "stat"){
    ctx.fillStyle = g.bg || "#000000"; ctx.fillRect(0,0,W,H);
    if (photo){ const s = Math.max(W/photo.width, H/photo.height); ctx.drawImage(photo, (W-photo.width*s)*(g.photoFocusX??0.5), (H-photo.height*s)*(g.photoFocusY??0.4), photo.width*s, photo.height*s); ctx.fillStyle = `rgba(0,0,0,${g.overlay ?? 0.78})`; ctx.fillRect(0,0,W,H); }
    texture(ctx, W, H, 0.045); ctx.fillStyle = "#ff6600"; ctx.fillRect(0,0,10,H);
    if (g.pill) pillAt(ctx, g.pill, 1008, story ? 57 : 52, 40*z, 22*z, "right");
    const k = story ? 2.1 : 1, items = []; // vertical blocks
    const big = (g.headline||[""]).join(" "); ctx.font = `800 10px ${BFONT}`;
    let bs = g.headlineMax || (story ? 200 : 190); for (; bs > 60; bs -= 4){ ctx.font = `800 ${bs}px ${BFONT}`; if (ctx.measureText(big).width <= 920) break; }
    items.push({h: bs*0.82, gap: 26*k, draw:y=>{ ctx.font = `800 ${bs}px ${BFONT}`; ctx.textBaseline = "alphabetic"; drawWordsCenter(ctx, big, W/2, y + bs*0.78, "#fff", acc); }});
    items.push({h: 8, gap: 34*k, draw:y=>{ ctx.fillStyle = "#ff6600"; ctx.fillRect(80, y, 920, 8); }});
    const sub = g.supportLine || (g.headline2||[]).join(" ");
    if (sub){ const f = fitWrapped(ctx, [sub], 500, 40*z, 24, 920, 2); items.push({h: f.lines.length*f.s*1.25, gap: 26*k, draw:y=>{ ctx.font = `500 ${f.s}px ${BFONT}`; ctx.textBaseline = "top"; f.lines.forEach((l,i)=>drawWordsCenter(ctx, l, W/2, y + i*f.s*1.25, "#fff", new Set())); }}); }
    if (g.muted){ items.push({h: 32*z, gap: 40*k, draw:y=>{ ctx.font = `400 ${Math.round(26*z)}px ${BFONT}`; ctx.fillStyle = "#6b6b6b"; ctx.textAlign = "center"; ctx.textBaseline = "top"; ctx.fillText(g.muted, W/2, y); }}); }
    if (g.checklist){ const sp = story ? 150 : 52; items.push({h: sp*(g.checklist.length-1) + 30, gap: 40*k, draw:y=>{ g.checklist.forEach((t,i)=>{ const yy = y + i*sp; ctx.fillStyle = "#ff6600"; ctx.beginPath(); ctx.arc(90, yy+12, 8, 0, 7); ctx.fill(); ctx.font = `400 26px ${BFONT}`; ctx.fillStyle = "#d4d4d4"; ctx.textAlign = "left"; ctx.textBaseline = "top"; ctx.fillText(t, 110, yy); }); }}); }
    if (g.question){ const qh = story ? 190 : 104; items.push({h: qh, gap: 0, draw:y=>qBox(ctx, g.question, 72, y, 936, qh, "#141414", 28*z)}); }
    items[items.length-1].gap = 0; const total = items.reduce((a,b)=>a+b.h+b.gap,0), top = story ? 260 : 130, bottom = H - (g.logo ? (story ? 215 : 140) : (story ? 170 : 110));
    let y = top + Math.max(0, (bottom - top - total)/2); items.forEach(b=>{ b.draw(y); y += b.h + b.gap; });
    if (g.logo){ const lh = story ? 104 : 80, ly = H - (story ? 170 : 112); drawLogo(ctx, 72, ly, lh, "dark", "left");
      ctx.font = `400 ${Math.round(26*z)}px ${BFONT}`; ctx.fillStyle = "#a6a6a6"; ctx.textAlign = "right"; ctx.textBaseline = "middle"; ctx.fillText(g.footer || "industrack.com", 1008, ly + lh/2); return; }
    ctx.textBaseline = "alphabetic"; ctx.textAlign = "left"; ctx.font = `800 ${Math.round(34*z)}px ${BFONT}`; ctx.fillStyle = "#fff"; ctx.fillText("IndusTrack", 72, H - (story ? 120 : 52)); const ww = ctx.measureText("IndusTrack").width;
    ctx.font = `400 ${Math.round(26*z)}px ${BFONT}`; ctx.fillStyle = "#8a8a8a"; ctx.fillText(g.footer || "industrack.com", 72 + ww + 20, H - (story ? 120 : 52));
    return;
  }
  // "statement": blue, quote marks, big left-aligned headline
  if (photo && g.layout === "hero") return drawHero(ctx, g, photo, story, W, H, z, acc);
  // photoPanel: true shows the photo as a rounded panel under the white logo strip instead of as the background (user, 2026-10-04: human connection).
  const PANEL = !!(photo && g.photoPanel), panelImg = PANEL ? photo : null; if (PANEL) photo = null;
  ctx.fillStyle = g.bg || "#0540a5"; ctx.fillRect(0,0,W,H);
  if (photo){ const s = Math.max(W/photo.width, H/photo.height); ctx.drawImage(photo, (W-photo.width*s)*(g.photoFocusX??0.5), (H-photo.height*s)*(g.photoFocusY??0.4), photo.width*s, photo.height*s);
    const d = g.overlay ?? 0.6, gr = ctx.createLinearGradient(0,0,0,H); gr.addColorStop(0, `rgba(3,26,80,${Math.max(0,d-0.3)})`); gr.addColorStop(0.5, `rgba(3,26,80,${d})`); gr.addColorStop(1, `rgba(3,22,70,${Math.min(0.95,d+0.3)})`); ctx.fillStyle = gr; ctx.fillRect(0,0,W,H); }
  else texture(ctx, W, H, 0.05);
  const y0 = story ? 105 : 60, PT = !!(g.pillTop && g.pill), topH = PT ? (story ? 120 : 92) : 0, LV = photo ? "dark" : "blue";
  // White top strip with the real (full color) logo on plain blue graphics (user, 2026-10-04). strip: false turns it off.
  const STRIP = !!(g.logo && PT && !photo && g.strip !== false), stripH = story ? 250 : 150, topEnd = STRIP ? stripH : y0 + topH;
  // The strip is an inset white card with a blue border on all sides, so the graphic keeps a blue edge on white feeds (user, 2026-10-04).
  if (STRIP){ const m = story ? 32 : 24; ctx.fillStyle = "#ffffff"; roundRect(ctx, m, m, W - 2*m, stripH - m, 18); ctx.fill();
    ctx.fillStyle = "#ff6600"; ctx.save(); roundRect(ctx, m, m, W - 2*m, stripH - m, 18); ctx.clip(); ctx.fillRect(m, stripH - 6, W - 2*m, 6); ctx.restore();
    const lh = story ? 100 : 70, cy = m + (stripH - m - 6)/2; drawLogo(ctx, 80, cy - lh/2, lh, "light", "left"); pillAt(ctx, g.pill, 1000, cy - 23*z, 46*z, 22*z, "right"); }
  let panelBottom = 0;
  if (panelImg){ const px = 80, py = topEnd + (story ? 44 : 30), pw = 920, ph = story ? 640 : 330; panelBottom = py + ph;
    const s = Math.max(pw/panelImg.width, ph/panelImg.height), dw = panelImg.width*s, dh = panelImg.height*s;
    ctx.save(); roundRect(ctx, px, py, pw, ph, 18); ctx.clip(); ctx.drawImage(panelImg, px + (pw-dw)*(g.photoFocusX??0.5), py + (ph-dh)*(g.photoFocusY??0.4), dw, dh); ctx.restore(); }
  else if (PT){ if (g.logo) drawLogo(ctx, 1000, y0, topH, LV, "right"); pillAt(ctx, g.pill, 80, y0 + (topH - 46*z)/2, 46*z, 22*z, "left"); }
  else { ctx.fillStyle = "#ff6600"; ctx.fillRect(80, y0, 78, 6); ctx.fillRect(80, y0, 6, 78); }
  const quote = (x, y, sz, color)=>{ ctx.fillStyle = color; [0, 1].forEach(i=>{ const bx = x + i*sz*0.95; ctx.beginPath(); ctx.moveTo(bx + sz*0.45, y); ctx.lineTo(bx + sz*0.95, y); ctx.lineTo(bx + sz*0.5, y + sz*1.05); ctx.lineTo(bx, y + sz*1.05); ctx.closePath(); ctx.fill(); }); };
  if (!panelImg) quote(80, PT ? topEnd + (story ? 50 : 34) : y0 + (story ? 160 : 90), story ? 58 : 34, photo ? "rgba(255,255,255,0.25)" : "#0a2f86");
  const footY = H - (story ? 115 : 50), rowY = H - (story ? 190 : 108);
  ctx.font = `400 ${Math.round(28*z)}px ${BFONT}`; ctx.fillStyle = "#a9bdf5"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(g.footer || "industrack.com", W/2, footY);
  if (g.logo && !PT) drawLogo(ctx, 1000, rowY - (story ? 20 : 14), story ? 92 : 70, LV, "right");
  else if (!g.logo){ ctx.font = `800 ${Math.round(38*z)}px ${BFONT}`; ctx.fillStyle = "#fff"; ctx.textAlign = "right"; ctx.fillText("IndusTrack", 1000, rowY + 23*z); }
  if (g.pill && !PT) pillAt(ctx, g.pill, 80, rowY, 46*z, 22*z, "left");
  let bottomEdge = (PT && g.logo) ? H - (story ? 180 : 92) : rowY - (g.logo && !PT ? (story ? 30 : 22) : 6);
  if (g.question){ const qh = story ? 152 : 86; qBox(ctx, g.question, 80, bottomEdge - qh, 920, qh, photo ? "rgba(2,22,70,0.85)" : "#072a80", 26*z); bottomEdge -= qh; }
  if (!panelImg) quote(965, bottomEdge - (story ? 90 : 62), story ? 30 : 22, "#ff6600");
  const textBottom = bottomEdge - (panelImg ? (story ? 50 : 30) : (story ? 150 : 100)), textTop = panelImg ? panelBottom + (story ? 70 : 36) : PT ? topEnd + (story ? 200 : 110) : y0 + (story ? 300 : 170);
  let sub = null; if (g.supportLine){ ctx.font = `500 30px ${BFONT}`; sub = fitWrapped(ctx, [g.supportLine], 500, story ? 40 : 30, 20, 920, 2); }
  const subH = sub ? sub.lines.length*sub.s*1.3 + 30 : 0;
  const f = fitWrapped(ctx, g.headline || [""], 700, g.headlineMax || (story ? 132 : 86), 40, 920, story ? 8 : 5);
  let lh = Math.round(f.s*1.14), blockH = lh*f.lines.length + subH;
  while (blockH > textBottom - textTop && f.s > 40){ f.s -= 2; ctx.font = `700 ${f.s}px ${BFONT}`; f.lines = (g.headline||[]).flatMap(t=>wrapWords(ctx,t,920)); lh = Math.round(f.s*1.14); blockH = lh*f.lines.length + subH; }
  let y = panelImg ? textTop + Math.max(0, (textBottom - textTop - blockH)*0.35) : story ? textTop + (textBottom - textTop - blockH)*0.62 : textBottom - blockH - Math.max(0, (textBottom - textTop - blockH)*0.25);
  ctx.textBaseline = "top"; ctx.font = `700 ${f.s}px ${BFONT}`; f.lines.forEach((l,i)=>drawWordsLeft(ctx, l, 80, y + i*lh, "#fff", acc));
  if (sub){ y += lh*f.lines.length + 30; ctx.font = `500 ${sub.s}px ${BFONT}`; sub.lines.forEach((l,i)=>drawWordsLeft(ctx, l, 80, y + i*sub.s*1.3, "#dbe5ff", new Set())); }
}
// layout "hero" (user, 2026-10-04: photo posts must stand out). Z-pattern: logo card top-left and pill top-right over a
// full-bleed photo (top ~55%), a diagonal cut with an orange edge into IndusTrack blue, the headline bottom-left and
// industrack.com bottom-right. Three elements only (photo, headline, brand); the comment question lives in the caption.
function drawHero(ctx, g, photo, story, W, H, z, acc){
  const PH = story ? 1060 : 600, cut = story ? 110 : 80;
  ctx.fillStyle = "#0540a5"; ctx.fillRect(0, 0, W, H);
  const s = Math.max(W/photo.width, PH/photo.height), dw = photo.width*s, dh = photo.height*s;
  ctx.drawImage(photo, (W-dw)*(g.photoFocusX??0.5), (PH-dh)*(g.photoFocusY??0.4), dw, dh);
  const tg = ctx.createLinearGradient(0, 0, 0, story ? 300 : 200); tg.addColorStop(0, "rgba(0,0,0,0.35)"); tg.addColorStop(1, "rgba(0,0,0,0)"); ctx.fillStyle = tg; ctx.fillRect(0, 0, W, story ? 300 : 200);
  // diagonal cut: blue rises toward the right, orange edge above it
  ctx.fillStyle = "#ff6600"; ctx.beginPath(); ctx.moveTo(0, PH); ctx.lineTo(W, PH - cut); ctx.lineTo(W, PH - cut + 12); ctx.lineTo(0, PH + 12); ctx.closePath(); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.moveTo(0, PH + 10); ctx.lineTo(W, PH - cut + 10); ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fillStyle = "#0540a5"; ctx.fill(); ctx.clip(); texture(ctx, W, H, 0.05); ctx.restore();
  // logo card (top-left) and pill (top-right)
  const m = story ? 150 : 40, lh = story ? 92 : 70, pad = story ? 24 : 18;
  const lw = (function(){ const c = document.createElement("canvas").getContext("2d"); return drawLogo(c, 0, 0, lh, "light", "left"); })();
  ctx.save(); ctx.shadowColor = "rgba(0,0,0,0.25)"; ctx.shadowBlur = 18; ctx.shadowOffsetY = 4; ctx.fillStyle = "#ffffff"; roundRect(ctx, m, m, lw + pad*2, lh + pad*2, 16); ctx.fill(); ctx.restore();
  drawLogo(ctx, m + pad, m + pad, lh, "light", "left");
  if (g.pill) pillAt(ctx, g.pill, W - m, m + pad + lh/2 - 23*z, 46*z, 22*z, "right");
  // text
  const footY = H - (story ? 260 : 56), top = PH + (story ? 70 : 44), bottom = footY - (story ? 70 : 44);
  let sub = null; if (g.supportLine){ sub = fitWrapped(ctx, [g.supportLine], 500, story ? 40 : 28, 20, 920, 2); }
  const subH = sub ? sub.lines.length*sub.s*1.3 + (story ? 30 : 18) : 0;
  const f = fitWrapped(ctx, g.headline || [""], 700, g.headlineMax || (story ? 118 : 72), 36, 920, story ? 6 : 3);
  let lhh = Math.round(f.s*1.12), blockH = lhh*f.lines.length + subH;
  while (blockH > bottom - top && f.s > 36){ f.s -= 2; ctx.font = `700 ${f.s}px ${BFONT}`; f.lines = (g.headline||[]).flatMap(t=>wrapWords(ctx,t,920)); lhh = Math.round(f.s*1.12); blockH = lhh*f.lines.length + subH; }
  let y = top + Math.max(0, (bottom - top - blockH)/2);
  ctx.textBaseline = "top"; ctx.font = `700 ${f.s}px ${BFONT}`; f.lines.forEach((l,i)=>drawWordsLeft(ctx, l, 80, y + i*lhh, "#fff", acc));
  if (sub){ y += lhh*f.lines.length + (story ? 30 : 18); ctx.font = `500 ${sub.s}px ${BFONT}`; sub.lines.forEach((l,i)=>drawWordsLeft(ctx, l, 80, y + i*sub.s*1.3, "#dbe5ff", new Set())); }
  ctx.font = `600 ${Math.round(28*z)}px ${BFONT}`; ctx.fillStyle = "#ffffff"; ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillText(g.footer || "industrack.com", 80, footY);
}
function drawGraphic(canvas, g, photoImg, fmt){ if (g && (g.style === "statement" || g.style === "stat" || g.style === "parts")) return drawBrand(canvas, g, photoImg, fmt); return drawClassic(canvas, g, photoImg); }

// stat + real product screenshot (user, 2026-12-08: fill the empty space on black stat graphics with a real IndusTrack
// mobile screen, not stock photos). graphic.screenshot = image URL of a phone mockup (transparent PNG). Square: text column
// left, phone right. Story: text on top, phone below (inside the 250px safe zones). headline[0] is the big line; further
// headline lines are a second, smaller bold line set (e.g. ["No heat.", "School opens in 60 minutes."]).
function drawStatShot(canvas, ctx, g, story, W, H, z, acc, fmt){
  const shot = LOADED[g.screenshot] || null;
  if (!shot) loadPhoto(g.screenshot).then(im=>{ if (im && canvas.isConnected !== false) drawBrand(canvas, g, null, fmt); });
  ctx.fillStyle = g.bg || "#000000"; ctx.fillRect(0,0,W,H); texture(ctx, W, H, 0.045); ctx.fillStyle = "#ff6600"; ctx.fillRect(0,0,10,H);
  if (g.pill) pillAt(ctx, g.pill, 1008, story ? 260 : 52, 40*z, 22*z, "right");
  if (g.headlineEqual) return drawStatShotEqual(canvas, ctx, g, story, W, H, z, acc, shot);
  const lines = g.headline || [""], colW = story ? 920 : 470, cx = 80;
  let bs = g.headlineMax || (story ? 150 : 150); for (; bs > 50; bs -= 4){ ctx.font = `800 ${bs}px ${BFONT}`; if (ctx.measureText(lines[0]).width <= colW) break; }
  const rest = lines.slice(1), r = rest.length ? fitWrapped(ctx, rest, 800, story ? 72 : 60, 28, colW, story ? 2 : 4) : null;
  const sub = g.supportLine ? fitWrapped(ctx, [g.supportLine], 500, story ? 38 : 32, 22, colW, story ? 2 : 5) : null;
  const blk = [];
  blk.push({h: bs*0.86, gap: r ? 14 : 30, draw:y=>{ ctx.font = `800 ${bs}px ${BFONT}`; ctx.textBaseline = "alphabetic"; drawWordsLeft(ctx, lines[0], cx, y + bs*0.78, "#fff", acc); }});
  if (r) blk.push({h: r.lines.length*r.s*1.14, gap: 34, draw:y=>{ ctx.font = `800 ${r.s}px ${BFONT}`; ctx.textBaseline = "top"; r.lines.forEach((l,i)=>drawWordsLeft(ctx, l, cx, y + i*r.s*1.14, "#fff", acc)); }});
  blk.push({h: 8, gap: 34, draw:y=>{ ctx.fillStyle = "#ff6600"; ctx.fillRect(cx, y, story ? 300 : 200, 8); }});
  if (sub) blk.push({h: sub.lines.length*sub.s*1.3, gap: 0, draw:y=>{ ctx.font = `500 ${sub.s}px ${BFONT}`; ctx.textBaseline = "top"; sub.lines.forEach((l,i)=>drawWordsLeft(ctx, l, cx, y + i*sub.s*1.3, "#e6e6e6", new Set())); }});
  blk[blk.length-1].gap = 0; const total = blk.reduce((a,b)=>a+b.h+b.gap,0);
  let top, box;
  if (story){ top = 330; box = {x: 80, y: top + total + 60, w: 920, h: (H - 250 - 104 - 90) - (top + total + 60)}; }
  else { const t0 = 130, b0 = 930; top = t0 + Math.max(0, (b0 - t0 - total)/2); box = {x: 590, y: 120, w: 430, h: 830}; }
  let y = top; blk.forEach(b=>{ b.draw(y); y += b.h + b.gap; });
  if (shot){ const s = Math.min(box.w/shot.width, box.h/shot.height), dw = shot.width*s, dh = shot.height*s;
    ctx.drawImage(shot, box.x + (box.w - dw)/2, box.y + (box.h - dh)/2, dw, dh); }
  if (g.logo){ const lh = story ? 104 : 80, ly = H - (story ? 300 + lh : 112); drawLogo(ctx, 72, ly, lh, "dark", "left");
    ctx.font = `400 ${Math.round(26*z)}px ${BFONT}`; ctx.fillStyle = "#a6a6a6"; ctx.textAlign = "right"; ctx.textBaseline = "middle"; ctx.fillText(g.footer || "industrack.com", 1008, ly + lh/2); }
}

// headlineEqual: true (user, 2026-12-08: "No heat" top line, "School opens in 60 minutes" under it, same font size).
// Every headline line is drawn at one shared size, each on a single line across the full width; the orange underline,
// supportLine (left) and phone screenshot (right) sit below. Story: headline, underline, support, then the phone.
function drawStatShotEqual(canvas, ctx, g, story, W, H, z, acc, shot){
  const lines = g.headline || [""], cx = 80, fullW = 920;
  let hs = g.headlineMax || (story ? 104 : 92);
  for (; hs > 40; hs -= 2){ ctx.font = `800 ${hs}px ${BFONT}`; if (lines.every(l => ctx.measureText(l).width <= fullW)) break; }
  const lh = Math.round(hs*1.12), headH = lh*(lines.length-1) + hs;
  const subW = story ? fullW : 440;
  const sub = g.supportLine ? fitWrapped(ctx, [g.supportLine], 500, story ? 44 : 36, 22, subW, story ? 3 : 5) : null;
  const subH = sub ? sub.lines.length*sub.s*1.3 : 0;
  const logoTop = story ? H - 300 - 104 : H - 112;
  const areaTop = story ? 370 : 140, areaBot = logoTop - 40;
  // phone size: square = right column 460 wide; story = full width under the support line
  let pw = 0, ph = 0;
  if (shot){ const maxW = story ? 680 : 460, maxH = story ? (areaBot - areaTop - headH - 82 - subH - 50) : (areaBot - areaTop - headH - 82);
    const sc = Math.min(maxW/shot.width, maxH/shot.height); pw = shot.width*sc; ph = shot.height*sc; }
  const rowH = story ? subH + (shot ? 50 + ph : 0) : Math.max(subH, ph);
  const total = headH + 34 + 8 + 40 + rowH;
  const top = areaTop + Math.max(0, (areaBot - areaTop - total)/2);
  ctx.font = `800 ${hs}px ${BFONT}`; ctx.textBaseline = "alphabetic";
  lines.forEach((l,i)=>drawWordsLeft(ctx, l, cx, top + hs*0.82 + i*lh, "#fff", acc));
  let y = top + headH + 34;
  ctx.fillStyle = "#ff6600"; ctx.fillRect(cx, y, story ? 300 : 200, 8); y += 8 + 40;
  if (sub){ ctx.font = `500 ${sub.s}px ${BFONT}`; ctx.textBaseline = "top"; sub.lines.forEach((l,i)=>drawWordsLeft(ctx, l, cx, y + i*sub.s*1.3, "#e6e6e6", new Set())); }
  if (shot){ if (story) ctx.drawImage(shot, 80 + (920 - pw)/2, y + subH + 50, pw, ph); else ctx.drawImage(shot, 560 + (460 - pw)/2, y - 10, pw, ph); }
  if (g.logo){ const lh2 = story ? 104 : 80, ly = H - (story ? 300 + lh2 : 112); drawLogo(ctx, 72, ly, lh2, "dark", "left");
    ctx.font = `400 ${Math.round(26*z)}px ${BFONT}`; ctx.fillStyle = "#a6a6a6"; ctx.textAlign = "right"; ctx.textBaseline = "middle"; ctx.fillText(g.footer || "industrack.com", 1008, ly + lh2/2); }
}

// style "parts" (user, 2026-12-08): a simple visual of 2 to 4 separate things (for example service contact, service location,
// billing office) instead of a photo or a text-only graphic. Black, white and orange. Headline top-left, the parts as connected
// cards (a row on square, a column on story), one supporting sentence, logo bottom. No question box.
function drawParts(ctx, g, story, W, H, z, acc){
  ctx.fillStyle = g.bg || "#000000"; ctx.fillRect(0,0,W,H); texture(ctx, W, H, 0.04); ctx.fillStyle = "#ff6600"; ctx.fillRect(0,0,10,H);
  if (g.pill) pillAt(ctx, g.pill, 1008, story ? 70 : 52, 40*z, 22*z, "right");
  const f = fitWrapped(ctx, g.headline || [""], 800, g.headlineMax || (story ? 104 : 74), 40, 920, story ? 5 : 3), lh = Math.round(f.s*1.12);
  const np = Math.max(1, (g.parts || []).slice(0, 4).length), sfm = g.supportLine ? fitWrapped(ctx, [g.supportLine], 500, story ? 46 : 36, 20, 920, 3) : null;
  const contentH = lh*f.lines.length + (story ? 80 : 50) + (story ? np*190 + (np-1)*60 + 30 : 230 + 56) + (sfm ? sfm.lines.length*sfm.s*1.3 : 0);
  const minTop = story ? 190 : 120, logoTop = H - (story ? 170 : 112) - (story ? 60 : 40), top = Math.max(minTop, minTop + (logoTop - minTop - contentH)/2);
  ctx.textBaseline = "top"; ctx.font = `800 ${f.s}px ${BFONT}`; f.lines.forEach((l,i)=>drawWordsLeft(ctx, l, 80, top + i*lh, "#fff", acc));
  let y = top + lh*f.lines.length + (story ? 80 : 50);
  const parts = (g.parts || []).slice(0, 4), n = parts.length || 1;
  const cardFill = "#141414", edge = "#ff6600";
  const label = (p, x, yy, w, h)=>{ ctx.fillStyle = cardFill; roundRect(ctx, x, yy, w, h, 18); ctx.fill(); ctx.strokeStyle = edge; ctx.lineWidth = 3; roundRect(ctx, x, yy, w, h, 18); ctx.stroke();
    const lf = fitWrapped(ctx, [p.label || ""], 700, story ? 52 : 34, 20, w - 40, 2); ctx.font = `700 ${lf.s}px ${BFONT}`; ctx.fillStyle = "#fff"; ctx.textAlign = "left"; ctx.textBaseline = "top";
    const nh = p.note ? (story ? 38 : 26) : 0, blockH = lf.lines.length*lf.s*1.15 + (p.note ? nh*1.3 + 10 : 0); let ty = yy + (h - blockH)/2;
    lf.lines.forEach((l,i)=>{ ctx.font = `700 ${lf.s}px ${BFONT}`; ctx.fillStyle = "#fff"; ctx.fillText(l, x + 22, ty + i*lf.s*1.15); }); ty += lf.lines.length*lf.s*1.15 + 10;
    if (p.note){ const nf = fitWrapped(ctx, [p.note], 400, nh, 16, w - 40, 2); ctx.font = `400 ${nf.s}px ${BFONT}`; ctx.fillStyle = "#bdbdbd"; nf.lines.forEach((l,i)=>ctx.fillText(l, x + 22, ty + i*nf.s*1.25)); } };
  if (!story){ const gap = 44, w = (920 - gap*(n-1))/n, h = 230;
    parts.forEach((p,i)=>{ const x = 80 + i*(w+gap); label(p, x, y, w, h); if (i < n-1){ ctx.strokeStyle = edge; ctx.lineWidth = 4; ctx.setLineDash([8,8]); ctx.beginPath(); ctx.moveTo(x + w + 4, y + h/2); ctx.lineTo(x + w + gap - 4, y + h/2); ctx.stroke(); ctx.setLineDash([]); } });
    y += h + 56; }
  else { const h = 190, gap = 60;
    parts.forEach((p,i)=>{ label(p, 80, y, 920, h); if (i < n-1){ ctx.strokeStyle = edge; ctx.lineWidth = 5; ctx.setLineDash([10,10]); ctx.beginPath(); ctx.moveTo(W/2, y + h + 4); ctx.lineTo(W/2, y + h + gap - 4); ctx.stroke(); ctx.setLineDash([]); } y += h + gap; });
    y += 30; }
  if (g.supportLine){ const sf = fitWrapped(ctx, [g.supportLine], 500, story ? 46 : 36, 20, 920, 3); ctx.font = `500 ${sf.s}px ${BFONT}`; ctx.textBaseline = "top"; sf.lines.forEach((l,i)=>drawWordsLeft(ctx, l, 80, y + i*sf.s*1.3, "#fff", new Set())); }
  const lhh = story ? 104 : 80, ly = H - (story ? 170 : 112); drawLogo(ctx, 72, ly, lhh, "dark", "left");
  ctx.font = `400 ${Math.round(26*z)}px ${BFONT}`; ctx.fillStyle = "#a6a6a6"; ctx.textAlign = "right"; ctx.textBaseline = "middle"; ctx.fillText(g.footer || "industrack.com", 1008, ly + lhh/2); ctx.textAlign = "left";
}
