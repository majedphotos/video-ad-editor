/* ═══ depth.js — 🎥 «العمق» (6.5 — من دليل «How I edited my captions reel with AI») ═══
   ترتيب الطبقات: الغرفة ← كلام ورا ← أنت (مقصوص) ← كلام قدام، وكاميرا افتراضية تتحرك بينهم حركة خفيفة:
   القريب يتحرك أكثر من البعيد (بارالاكس) فالكلام يبين مجسّم بين الغرفة وبينك.
   + الكلمة المضيئة تنوّر وجهك والمكان بلونها      DEPTH.word({…, glow:'#5AA2D2'})
   + لون الغرفة يتغيّر (قريب من لون غرفتك أو البراند — الحواف تذوب بلا هالة، ملاحظة ماجد)   DEPTH.room({…})
   + مربع ينرسم بالضبط على المعلومة (43_textbox.py) وصوت القلم معه                        DEPTH.box({…})
   كل حركة تسجّل صوتها بـMV.cue (قلم، تكّة، ضربة…) ← `node 04_render_frames.js <work> cues` ← 05_sfx.py

   يحتاج القصّ لفريمات اللقطة: node scripts/11_behind_text.js <work> person <من-إلى>   (بيريف نت تلقائياً — 44_matte.py)
   التحميل: compose.html ← <script src="depth.js"></script> بعد moves-compose.js (04_render_frames.js ينسخه لو ناقص)

   الاستخدام (بملف مشاهدك):
     DEPTH.shot({s:8.5, e:20.9, cam:[[8.5,1.00,0,0],[12.9,1.07,-14,0],[20.9,1.12,10,-6]]})   [ثانية, زوم, x, y]
     DEPTH.shot({s, e, cam, personFrom: 17.9, personTo: 19.15})   6.13: القصّ بس وقت الكلام/الأرقام ورا (بعدها فيديوك العادي) — flat تلقائي
     DEPTH.shot({s, e, cam, flat: true})                          6.13: بلا بارالاكس (الغرفة معك بنفس الزوم) — للزوم الكبير
     DEPTH.word({t:10.23, e:11.4, text:'رقم واحد', at:'back', x:540, y:430, size:170})
     DEPTH.word({t:12.24, e:12.85, text:'كم واط؟', at:'back', x:540, y:400, size:180, glow:'#5AA2D2'})
     DEPTH.room({s:12.2, e:12.9, tint:'auto', amt:0.6})          'auto' = لون غرفتك (depth.json من 44_matte.py) أو acc الثيم
     DEPTH.layer('back', (t, Y, L) => { … })                     رسمك الخاص بطبقة بنفس تحويل الكاميرا (L.s = مقياسها)
     DEPTH.box({s:23.5, e:25.2, quad:t=>TB.at('wh',t), pad:10, color:'#fff'})
     6.14 — الكلام على سطح المكان بمنظوره (47_surface.py ← surf.js · references/place-text.md):
     DEPTH.write({on:'wall', t:0.1, e:3, text:'خمّن السعر؟', u:'50%', v:'30%', size:150})       على الطوفة/الأرض/الشاشة نفسها
     DEPTH.write({on:'tv', t:17.2, e:19, text:'شنو هالسعر!!', v:-30, size:28, anim:'behind', edge:0, ex:true})   يطلع من ورا الشي مجسّم
     DEPTH.on('floor', {s:17, e:27, mul:true, draw:(Y,t,S)=>{…}})                                  رسمك الخاص بوحدات السطح
     DEPTH.scrim({s:0, e:9, h:900, color:'#1a1a1c'})                                               تدرّج ينزل من فوق ورا الكلام (وأنت فوقه)
     DEPTH.clean({on:'wall', s:0, e:9, hard:true})                                                 يشيل الكتابة المطبوعة على الطوفة (47 … --clean)
   الطبقات: at:'back' = ورا راسك (جسمك يغطيها) · at:'front' = قدامك.
   ⛔ القاعدة: كلمة قدام ما تنكتب على الوجه (y فوق الراس أو تحت الذقن) — والقصّ يغطي ورا بس. */
(function () {
  const G = window, W = 1080, H = 1920;
  const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), pr = (t, a, b) => (b <= a ? (t >= b ? 1 : 0) : cl((t - a) / (b - a)));
  const eo = k => 1 - Math.pow(1 - k, 3), eio = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2, ss = k => k * k * (3 - 2 * k);
  const SHOTS = [], WORDS = [], ROOMS = [], BOXES = [], LAYERS = { room: [], back: [], front: [] };
  /* كم تتحرك كل طبقة مع الكاميرا نسبةً لك (أنت = 1). الغرفة أقل، والكلام القدّامي أكثر.
     فرق الغرفة عنك صغير عمداً (≤3٪ زوم): القصّ يكبر حولك فيغطي مكانك الأصلي بالغرفة — بلا ظل منك */
  const DF = { room: 0.72, back: 0.86, person: 1, front: 1.55 };
  const hex = c => { c = String(c || '#ffffff').replace('#', ''); if (c.length === 3) c = c.split('').map(x => x + x).join(''); const n = parseInt(c, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const rgba = (c, a) => { const [r, g, b] = hex(c); return 'rgba(' + r + ',' + g + ',' + b + ',' + cl(a) + ')'; };
  const AR = () => '"' + (typeof FONT === 'string' ? FONT : 'Cairo') + '", sans-serif';
  const CV = (() => { const m = {}; return k => { if (!m[k]) { const c = document.createElement('canvas'); c.width = W; c.height = H; m[k] = c; } const c = m[k], y = c.getContext('2d'); y.setTransform(1, 0, 0, 1, 0, 0); y.globalAlpha = 1; y.globalCompositeOperation = 'source-over'; y.filter = 'none'; y.clearRect(0, 0, W, H); return [c, y]; }; })();
  const cue = (k, t, o) => { if (G.MV && MV.cue) MV.cue(k, t, o); };

  /* ── الكاميرا ── */
  function camAt(sh, t) {
    const K = sh.cam; if (!K || !K.length) return { z: 1, x: 0, y: 0 };
    if (t <= K[0][0]) return { z: K[0][1], x: K[0][2] || 0, y: K[0][3] || 0 };
    for (let i = 1; i < K.length; i++) if (t <= K[i][0]) {
      const a = K[i - 1], b = K[i], k = (sh.ease || ss)(pr(t, a[0], b[0]));
      return { z: a[1] + (b[1] - a[1]) * k, x: (a[2] || 0) + ((b[2] || 0) - (a[2] || 0)) * k, y: (a[3] || 0) + ((b[3] || 0) - (a[3] || 0)) * k };
    }
    const z = K[K.length - 1]; return { z: z[1], x: z[2] || 0, y: z[3] || 0 };
  }
  function focusOf(sh, t) {
    if (sh.focus) return sh.focus;
    const F = (typeof BEHIND !== 'undefined' && BEHIND && BEHIND.faces) || {};
    if (!sh._f) {   // وسط وجهك (وسيط اللقطة — ثابت، بلا رجفة)
      const xs = [], ys = []; for (let f = Math.floor(sh.s * 30) + 1; f <= Math.ceil(sh.e * 30) + 1; f++) { const q = F[f]; if (q) { xs.push(q.x + q.w / 2); ys.push(q.y + q.h / 2); } }
      const med = a => a.sort((p, q) => p - q)[a.length >> 1];
      sh._f = xs.length ? [med(xs), med(ys)] : [540, 760];
    }
    return sh._f;
  }
  /* تحويل طبقة: زوم حول وسط وجهك + إزاحة، مضروبة بعمق الطبقة. over = هامش 2٪ عشان الإزاحة ما تكشف حافة الإطار */
  function T(sh, t, f) {
    const c = camAt(sh, t), fo = focusOf(sh, t), over = sh.over == null ? 1.02 : sh.over;
    const s = (1 + (c.z - 1) * f) * (f <= 1 ? over : 1);
    return { s, x: c.x * f, y: c.y * f, fx: fo[0], fy: fo[1] };
  }
  const apply = (Y, L) => { Y.translate(L.fx + L.x, L.fy + L.y); Y.scale(L.s, L.s); Y.translate(-L.fx, -L.fy); };
  const mapPt = (L, x, y) => [L.fx + L.x + (x - L.fx) * L.s, L.fy + L.y + (y - L.fy) * L.s];

  /* ── الكلمات ── */
  const vis = (o, t) => o.a != null ? o.a : (pr(t, o.t, o.t + (o.inD || 0.10)) * (1 - eio(pr(t, o.e - (o.outD || 0.24), o.e))));
  const val = (v, t, d) => typeof v === 'function' ? v(t) : (v == null ? d : v);   // x/y/light/glowAmt تقبل رقم أو دالة بالوقت (القياس وقت الرسم بعد ما يتحمّل الخط)
  function drawWord(Y, o, t) {
    if (o.draw === false) return;   // draw:false = ضوء الكلمة بس (والكلمة نفسها ترسمها حركة من البنك)
    const v = vis(o, t); if (v <= 0) return;
    const k = eo(pr(t, o.t, o.t + (o.popD || 0.2))), out = eio(pr(t, o.e - (o.outD || 0.24), o.e));
    let sc = 1, dy = 0, dx = 0;
    let bl = 0;
    if (o.anim === 'slam') { sc = 1 + 0.32 * (1 - eo(pr(t, o.t, o.t + 0.16))); }
    else if (o.anim === 'blur') { const kb = eo(pr(t, o.t, o.t + 0.24)); sc = 1.10 - 0.10 * kb; dy = (1 - kb) * 22; bl = (1 - kb) * 14; }   // تدخل من غبش لوضوح — أنعم من القفزة
    else if (o.anim === 'rise') { dy = (1 - k) * 46; }
    else if (o.anim === 'side') { dx = (1 - k) * (o.dir || 1) * 60; }
    else { sc = 0.84 + 0.16 * k; dy = (1 - k) * 18; }
    dy -= out * 14; if (out > 0 && o.anim === 'blur') bl = Math.max(bl, out * 8);
    const size = o.size || 96, txt = typeof o.text === 'function' ? o.text(t) : o.text;
    Y.save(); Y.globalAlpha *= v; Y.translate(val(o.x, t, 540) + dx, val(o.y, t, 400) + dy); Y.scale(sc, sc); if (bl > 0.3) Y.filter = 'blur(' + bl.toFixed(1) + 'px)';
    Y.font = (o.weight || 700) + ' ' + size + 'px ' + (o.font || (/[؀-ۿ]/.test(txt) ? AR() : 'system-ui,-apple-system,"Helvetica Neue",sans-serif'));
    Y.textAlign = o.align || 'center'; Y.textBaseline = 'middle'; Y.direction = /[؀-ۿ]/.test(txt) ? 'rtl' : 'ltr';
    if (o.ls) Y.letterSpacing = o.ls + 'px';
    const ga = o.glow ? cl(val(o.light, t, 1)) : 0;
    if (o.glow && ga > 0.02) {   // الكلمة المضيئة: هالة بلونها (مسموحة لأنها «الكلمة المضيئة» بالاسم — references/depth.md)
      Y.save(); Y.globalAlpha *= ga; Y.shadowColor = rgba(o.glow, 0.95); Y.shadowBlur = size * 0.55; Y.fillStyle = o.color || '#FFFFFF'; Y.fillText(txt, 0, 0);
      Y.shadowBlur = size * 0.18; Y.fillText(txt, 0, 0); Y.restore();
      Y.shadowColor = 'rgba(0,0,0,0.35)'; Y.shadowBlur = size * 0.12;
    } else if (o.shadow !== false) { Y.shadowColor = 'rgba(0,0,0,0.42)'; Y.shadowBlur = Math.max(12, size * 0.16); Y.shadowOffsetY = 3; }
    Y.fillStyle = o.color || '#FFFFFF'; Y.fillText(txt, 0, 0);
    Y.restore();
  }

  /* ── الإضاءة من الكلمة المضيئة ── */
  function lightsAt(sh, t) {
    const L = [];
    for (const o of WORDS) { if (!o.glow || t < o.t || t > o.e) continue; const a = vis(o, t) * cl(val(o.light, t, 1)); if (a <= 0.01) continue;
      const Lt = sh ? T(sh, t, DF[o.at] || 1) : { s: 1, x: 0, y: 0, fx: 0, fy: 0 }, p = mapPt(Lt, val(o.x, t, 540), val(o.y, t, 400));
      L.push({ x: p[0], y: p[1], c: o.glow, a, r: o.lightR || 1100, back: o.at === 'back' }); }
    return L;
  }
  function lightRoom(Y, L) {   // الضوء على الجدار والمكان ورا (قبل ما ترسم أنت)
    if (!L.length) return; Y.save(); Y.globalCompositeOperation = 'screen';
    for (const l of L) { const g = Y.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r); g.addColorStop(0, rgba(l.c, 0.50 * l.a)); g.addColorStop(0.35, rgba(l.c, 0.22 * l.a)); g.addColorStop(1, rgba(l.c, 0));
      Y.fillStyle = g; Y.fillRect(0, 0, W, H); }
    Y.restore();
  }
  function lightPerson(Y, L, drawP, pc) {   // على وجهك وجسمك: لون الكلمة ينقص بشكلك + حافة مضيئة من جهتها
    if (!L.length) return;
    /* ⛔ ماجد 8 نوفمبر: الكلمة ورا راسك = الضوء من وراك — يطلع حافة على شعرك وكتوفك وعلى الجدار بس، مو لون على وجهك.
       الإضاءة على الوجه (من قدام) للكلمة القدّامية بس. */
    const F = L.filter(l => !l.back);
    const [c1, y1] = CV('lp');
    for (const l of F) { const g = y1.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r); g.addColorStop(0, rgba(l.c, 0.95 * l.a)); g.addColorStop(0.5, rgba(l.c, 0.45 * l.a)); g.addColorStop(1, rgba(l.c, 0));
      y1.fillStyle = g; y1.fillRect(0, 0, W, H); }
    if (F.length) { y1.globalCompositeOperation = 'destination-in'; drawP(y1);
      Y.save(); Y.globalCompositeOperation = 'soft-light'; Y.drawImage(c1, 0, 0); Y.globalCompositeOperation = 'screen'; Y.globalAlpha = 0.42; Y.drawImage(c1, 0, 0); Y.restore(); }
    for (const l of L) {   // الحافة: شكلك ناقص نسخة منه مزاحة بعيد عن الضوء = شريط بالجهة اللي تواجه الكلمة
      const [c2, y2] = CV('rim'); const dx = l.x - pc[0], dy = l.y - pc[1], n = Math.hypot(dx, dy) || 1;
      drawP(y2); y2.globalCompositeOperation = 'destination-out'; y2.filter = 'blur(4px)'; y2.translate(-dx / n * 10, -dy / n * 10); drawP(y2);
      y2.setTransform(1, 0, 0, 1, 0, 0); y2.filter = 'none'; y2.globalCompositeOperation = 'source-in'; y2.fillStyle = rgba(l.c, 1); y2.fillRect(0, 0, W, H);
      Y.save(); Y.globalCompositeOperation = 'lighter'; Y.globalAlpha = (l.back ? 0.5 : 0.32) * l.a; Y.drawImage(c2, 0, 0); Y.restore();   // من ورا: الحافة هي الأثر الوحيد — أقوى شوي
    }
  }
  /* ── لون الغرفة ── */
  function roomTint(Y, t) {
    for (const r of ROOMS) { if (t < r.s || t > r.e) continue;
      const a = (r.amt == null ? 0.55 : r.amt) * eo(pr(t, r.s, r.s + (r.inD || 0.35))) * (1 - eio(pr(t, r.e - (r.outD || 0.35), r.e))); if (a <= 0) continue;
      let col = r.tint; if (!col || col === 'auto') { const d = G.DEPTH_DATA, rm = d && d.rooms && d.rooms[0]; col = (rm && rm.bg) || (typeof ACC === 'string' ? ACC : '#5AA2D2'); }
      Y.save(); Y.fillStyle = 'rgba(0,0,0,' + (0.42 * a) + ')'; Y.fillRect(0, 0, W, H);           // تعتيم
      Y.globalCompositeOperation = 'color'; Y.fillStyle = rgba(col, 0.75 * a); Y.fillRect(0, 0, W, H);   // لون الغرفة الجديد بنفس إضاءتها
      Y.restore(); }
  }
  /* ── رسم الشخص بنفس تأطير الفيديو (MV.person) ── */
  const drawPerson = (Y, L) => { Y.save(); apply(Y, L); const ok = G.MV && MV.person && MV.person(Y); Y.restore(); return ok; };

  /* ══ 6.14 الكلام على سطح المكان ══
     السطح = هوموقرافي من وحداته (w×h) لكادر 1080×1920 (surf.js من 47_surface.py). نرسم الكلام مسطّح على طبقة ثم نلفّها على السطح بكسل بكسل:
     القريب كبير ومفتوح والبعيد مضغوط، ويمشي مع كاميرا DEPTH.shot ومع حركة اللقطة نفسها. وأنت دايماً فوقه (القصّ). */
  const SURFD = [], SCRIMS = []; let CAMFN = null;
  const mm = (A, B) => { const R = []; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) R.push(A[r * 3] * B[c] + A[r * 3 + 1] * B[3 + c] + A[r * 3 + 2] * B[6 + c]); return R; };
  const mp = (M, x, y) => { const w = M[6] * x + M[7] * y + M[8]; return [(M[0] * x + M[1] * y + M[2]) / w, (M[3] * x + M[4] * y + M[5]) / w, w]; };
  const det3 = m => m[0] * (m[4] * m[8] - m[5] * m[7]) - m[1] * (m[3] * m[8] - m[5] * m[6]) + m[2] * (m[3] * m[7] - m[4] * m[6]);
  const inv3 = m => { const [a, b, c, d, e, f, g, h, i] = m, D = det3(m); return [e * i - f * h, c * h - b * i, b * f - c * e, f * g - d * i, a * i - c * g, c * d - a * f, d * h - e * g, b * g - a * h, a * e - b * d].map(q => q / D); };
  const mscale = (M, x, y) => Math.sqrt(Math.abs(det3(M) / Math.pow(mp(M, x, y)[2], 3)));           // بكسل الشاشة لكل وحدة عند النقطة
  function surf(name) { const S = (G.SURF || {})[name]; if (!S) throw new Error('السطح «' + name + '» مو موجود بـsurf.js — شغّل 47_surface.py <work> set ' + name); return S; }
  /* الفيديو بكرت (R_DOWN…) مو ملء الشاشة: السطح يصغر وينزاح معه بنفس تأطير MV.video */
  function vcard(t) { const R = G.vrect ? G.vrect(t) : null; if (!R || (Math.abs(R.x) < 2 && Math.abs(R.y) < 2 && Math.abs(R.w - W) < 3 && Math.abs(R.h - H) < 3)) return null;
    const VF = document.getElementById('VF'), w = (VF && VF.naturalWidth) || W, h = (VF && VF.naturalHeight) || H, fa = typeof FACE_ANCH === 'number' ? FACE_ANCH : 0.3, f = q => { const k = Math.max(q.w / w, q.h / h); return [k, q.x - (w - q.w / k) / 2 * k, q.y - (h - q.h / k) * fa * k]; };
    const a = f({ x: 0, y: 0, w: W, h: H }), b = f(R), k = b[0] / a[0]; return { R, M: [k, 0, b[1] - a[1] * k, 0, k, b[2] - a[2] * k, 0, 0, 1] }; }
  function surfM(name, t) {          // من وحدات السطح لبكسل الشاشة عند t
    const S = surf(name); let H = S.H; if (Array.isArray(H[0])) H = H[cl(Math.round(t * 30) + 1 - S.f0, 0, H.length - 1)];
    const c = CAMFN && CAMFN(t); if (c) return mm(c.length === 9 ? c : [c[0], 0, -c[1] * c[0], 0, c[0], -c[2] * c[0], 0, 0, 1], H);   // كاميرتك: [زوم, x0, y0] أو مصفوفة
    const sh = shotAt(t); if (!sh) { const v = vcard(t); return v ? mm(v.M, H) : H; }
    const flat = sh.flat || sh.personTo != null || sh.personFrom != null, hasP = sh.person !== false && G.MV && MV.person && MV.person.ok(), L = T(sh, t, flat || !hasP ? DF.person : DF.room);
    return mm([L.s, 0, L.fx + L.x - L.fx * L.s, 0, L.s, L.fy + L.y - L.fy * L.s, 0, 0, 1], H);
  }
  const LAY = {}; let LN = 0;
  function lay(w, h) { const k = LN++ % 4 + ':' + w + 'x' + h; let c = LAY[k]; if (!c) { c = document.createElement('canvas'); c.width = w; c.height = h; c.Y = c.getContext('2d', { willReadFrequently: true }); if (Object.keys(LAY).length > 40) for (const q in LAY) delete LAY[q]; LAY[k] = c; }
    const Y = c.Y; Y.setTransform(1, 0, 0, 1, 0, 0); Y.globalAlpha = 1; Y.filter = 'none'; Y.globalCompositeOperation = 'source-over'; Y.clearRect(0, 0, w, h); return c; }
  /* يلف رسمة مسطّحة على السطح. B = حدودها بوحدات السطح [x0,y0,x1,y1] · draw(Y) يرسم بالوحدات */
  function warp(Y0, M, B, draw, o = {}) {
    const bw = B[2] - B[0], bh = B[3] - B[1], C = [[B[0], B[1]], [B[2], B[1]], [B[2], B[3]], [B[0], B[3]]], w0 = mp(M, (B[0] + B[2]) / 2, (B[1] + B[3]) / 2)[2];
    if (C.some(p => mp(M, p[0], p[1])[2] * w0 < w0 * w0 * 0.02)) { if (!warp.w) { warp.w = 1; console.error('⚠️ الكلام واصل لخط التلاشي — قرّبه أو صغّره (u/v أو size)'); } return; }
    const near = Math.max(...C.map(p => mscale(M, p[0], p[1]))), ss = Math.min(near * 1.05, 2600 / bw, 2600 / bh), LW = Math.max(4, Math.ceil(bw * ss)), LH = Math.max(4, Math.ceil(bh * ss));
    const c = lay(Math.ceil(LW / 64) * 64, Math.ceil(LH / 64) * 64), y = c.Y; y.save(); y.scale(ss, ss); y.translate(-B[0], -B[1]); draw(y); y.restore();
    const P = C.map(p => mp(M, p[0], p[1])), X0 = cl(Math.floor(Math.min(...P.map(p => p[0]))), 0, W), X1 = cl(Math.ceil(Math.max(...P.map(p => p[0]))), 0, W), Y1 = cl(Math.floor(Math.min(...P.map(p => p[1]))), 0, H), Y2 = cl(Math.ceil(Math.max(...P.map(p => p[1]))), 0, H), ow = X1 - X0, oh = Y2 - Y1;
    if (ow < 2 || oh < 2) return;
    // نسخ مصغّرة: الجهة البعيدة المضغوطة تاخذ من الأصغر فما ترتعش حروفها
    const lv = [[y.getImageData(0, 0, c.width, c.height).data, c.width, c.height]]; let pc = c;
    for (let k = 1; k < 4 && pc.width > 32 && pc.height > 32; k++) { const q = lay(pc.width >> 1, pc.height >> 1); q.Y.imageSmoothingQuality = 'high'; q.Y.drawImage(pc, 0, 0, q.width, q.height); lv.push([q.Y.getImageData(0, 0, q.width, q.height).data, q.width, q.height]); pc = q; }
    const I = mm([ss, 0, -B[0] * ss, 0, ss, -B[1] * ss, 0, 0, 1], inv3(M)), dI = Math.abs(det3(I)), im = X.createImageData(ow, oh), D = im.data, R = [0, 0, 0, 0];
    const smp = (L, sx, sy, k) => { const [S, w, h] = L; if (sx < 0 || sy < 0 || sx >= w - 1 || sy >= h - 1) return; const ix = sx | 0, iy = sy | 0, fx = sx - ix, fy = sy - iy, i0 = (iy * w + ix) * 4, i1 = i0 + w * 4;
      const a0 = S[i0 + 3] * (1 - fx) * (1 - fy), a1 = S[i0 + 7] * fx * (1 - fy), a2 = S[i1 + 3] * (1 - fx) * fy, a3 = S[i1 + 7] * fx * fy, a = a0 + a1 + a2 + a3; if (a <= 0) return;
      R[0] += k * (S[i0] * a0 + S[i0 + 4] * a1 + S[i1] * a2 + S[i1 + 4] * a3); R[1] += k * (S[i0 + 1] * a0 + S[i0 + 5] * a1 + S[i1 + 1] * a2 + S[i1 + 5] * a3); R[2] += k * (S[i0 + 2] * a0 + S[i0 + 6] * a1 + S[i1 + 2] * a2 + S[i1 + 6] * a3); R[3] += k * a; };
    for (let j = 0; j < oh; j++) { const py = j + Y1 + 0.5;
      for (let i = 0; i < ow; i++) { const px = i + X0 + 0.5, w = I[6] * px + I[7] * py + I[8], sx = (I[0] * px + I[1] * py + I[2]) / w, sy = (I[3] * px + I[4] * py + I[5]) / w;
        if (!(sx >= 0 && sy >= 0 && sx < LW && sy < LH)) continue;
        const l = cl(Math.log2(Math.max(1, Math.sqrt(dI / Math.abs(w * w * w)))), 0, lv.length - 1), k = l | 0, f = l - k; R[0] = R[1] = R[2] = R[3] = 0; let z = 1 / (1 << k);
        smp(lv[k], sx * z - 0.5, sy * z - 0.5, 1 - f); if (f > 0.02) { z /= 2; smp(lv[k + 1], sx * z - 0.5, sy * z - 0.5, f); }
        if (R[3] < 0.6) continue; const q = (j * ow + i) * 4; D[q] = R[0] / R[3]; D[q + 1] = R[1] / R[3]; D[q + 2] = R[2] / R[3]; D[q + 3] = R[3]; } }
    const [oc, oy] = CV('surf'); oy.putImageData(im, X0, Y1);
    Y0.save(); if (o.mul) Y0.globalCompositeOperation = 'multiply'; if (o.a != null) Y0.globalAlpha *= o.a; Y0.drawImage(oc, X0, Y1, ow, oh, X0, Y1, ow, oh); Y0.restore();
  }
  const lum = c => { const [r, g, b] = hex(c); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const unit = (v, n, d) => v == null ? d : (typeof v === 'string' && v.endsWith('%') ? parseFloat(v) / 100 * n : +v);
  const fontOf = (o, z) => (o.weight || 800) + ' ' + z + 'px ' + (o.font || AR());
  /* الكلام ما ينقص من حافة الكادر: ينزاح على السطح نفسه، ولو ما كفى يصغر. ينحسب مرة وحدة لحظة ما يستقر (بلا رجفة) — fit:false يوقفه */
  function fitOf(o, S, txt, ar) {
    if (o._fit) return o._fit; const F = { du: 0, dv: 0, k: 1 }; if (o.fit === false || !document.fonts.check(fontOf(o, 40), txt)) return F;
    const ts = [Math.min(o.e, o.t + 0.35), Math.max(o.t, o.e - 0.35)], z0 = o.size || S.h * 0.3, m = o.margin == null ? 40 : o.margin; X.save(); X.font = fontOf(o, z0); X.direction = ar ? 'rtl' : 'ltr'; const tw = X.measureText(o.box || txt).width + (o.pill ? z0 * 0.95 : 0); X.restore();
    const side = o.align === 'right' ? [-1, 0] : o.align === 'left' ? [0, 1] : [-0.5, 0.5], hh = z0 * (o.pill ? 0.7 : 0.48), top = o.top == null ? 156 : o.top;
    for (let n = 0; n < 60; n++) { let l = 1e9, r = -1e9, t0 = 1e9, near = 1;
      for (const t of ts) { const M = surfM(o.on, t), u = unit(val(o.u, t), S.w, S.w / 2) + F.du, v = unit(val(o.v, t), S.h, S.h / 2) + F.dv; near = mscale(M, u, v);
        for (const a of side) for (const b of [-hh, hh]) { const p = mp(M, u + a * tw * F.k, v + b * F.k); l = Math.min(l, p[0]); r = Math.max(r, p[0]); t0 = Math.min(t0, p[1]); } }
      const L = m - l, R = r - (W - m), T0 = top - t0; if (L <= 1 && R <= 1 && T0 <= 1) break;
      if (L > 1 && R > 1 || n > 40) F.k *= 0.96; else if (L > 1) F.du += L * 0.7 / near; else if (R > 1) F.du -= R * 0.7 / near; if (T0 > 1) F.dv += T0 * 0.7 / near; }
    if (F.k < 0.999 || Math.abs(F.du) + Math.abs(F.dv) > z0 * 0.15) console.log('ℹ️ «' + txt + '» انزاح/صغر عشان يبقى بالكادر: ' + JSON.stringify({ du: +F.du.toFixed(1), dv: +F.dv.toFixed(1), k: +F.k.toFixed(2) }));
    return o._fit = F;
  }
  function drawWrite(Y0, o, t) {
    if (t < o.t - 0.02 || t > o.e) return; const S = surf(o.on), M = surfM(o.on, t), txt = String(typeof o.text === 'function' ? o.text(t) : o.text), ar = /[؀-ۿ]/.test(txt);
    const F = fitOf(o, S, txt, ar), u = unit(val(o.u, t), S.w, S.w / 2) + F.du, v = unit(val(o.v, t), S.h, S.h / 2) + F.dv, col = o.color || (S.lum == null || S.lum < 170 ? '#FFFFFF' : '#17171A');
    const z = (o.size || S.h * 0.3) * F.k, fnt = fontOf(o, z), inD = o.inD || (o.anim === 'behind' ? 0.62 : 0.3), k = eo(pr(t, o.t, o.t + inD)), out = eio(pr(t, o.e - (o.outD || 0.3), o.e));
    let dx = 0, dy = 0, sc = 1, bl = 0, al = (o.anim === 'behind' ? 1 : pr(t, o.t, o.t + 0.12)) * (1 - out), dir = o.dir || 'up';
    X.save(); X.font = fnt; X.direction = ar ? 'rtl' : 'ltr'; const tw = X.measureText(o.box || txt).width; X.restore();
    if (o.anim === 'slam') sc = 1 + 0.34 * (1 - eo(pr(t, o.t, o.t + 0.16))); else if (o.anim === 'pop') { const b = pr(t, o.t, o.t + 0.3) - 1; sc = 0.78 + 0.22 * (1 + 2.7 * b * b * b + 1.7 * b * b); } else if (o.anim === 'rise') dy = (1 - k) * z * 0.5;
    else if (o.anim === 'behind') { const E = unit(o.edge, dir === 'up' || dir === 'down' ? S.h : S.w, 0);      // يبدأ مخفي كله ورا الحافة ويطلع منها
      if (dir === 'up') dy = (1 - k) * Math.max(0, E + z * 0.8 - v); else if (dir === 'down') dy = -(1 - k) * Math.max(0, v - (E - z * 0.8)); else if (dir === 'right') dx = -(1 - k) * Math.max(0, u - (E - tw * 0.55)); else dx = (1 - k) * Math.max(0, E + tw * 0.55 - u); }
    else { bl = (1 - k) * z * 0.11; sc = 1.08 - 0.08 * k; }                                                // الافتراضي: من غبش لوضوح
    if (al <= 0.003) return;
    const ex = o.ex === true ? z * 0.1 : (o.ex || 0), pd = z * 0.55 + ex, hw = (tw / 2 + (o.pill ? z * 0.5 : 0)) * Math.max(1, sc), hh = z * (o.pill ? 0.72 : 0.68) * Math.max(1, sc), ax = o.align === 'right' ? -tw / 2 : o.align === 'left' ? tw / 2 : 0;
    const B = [u + ax + dx - hw - pd, v + dy - hh - pd, u + ax + dx + hw + pd, v + dy + hh + pd];
    warp(Y0, M, B, Y => {
      if (o.anim === 'behind' && k < 0.9999 || o.clipEdge) { const E = unit(o.edge, dir === 'up' || dir === 'down' ? S.h : S.w, 0), F = 1e5; Y.beginPath(); if (dir === 'up') Y.rect(-F, -F, 2 * F, F + E); else if (dir === 'down') Y.rect(-F, E, 2 * F, F); else if (dir === 'right') Y.rect(E, -F, F, 2 * F); else Y.rect(-F, -F, F + E, 2 * F); Y.clip(); }
      Y.translate(u + ax + dx, v + dy); Y.scale(sc, sc); if (bl > 0.3) Y.filter = 'blur(' + (bl * Y.getTransform().a).toFixed(1) + 'px)';
      Y.font = fnt; Y.textAlign = 'center'; Y.textBaseline = 'middle'; Y.direction = ar ? 'rtl' : 'ltr'; if (o.ls) Y.letterSpacing = o.ls + 'px';
      if (o.pill) { const pw = tw + z * 0.95, ph = z * 1.4; Y.fillStyle = o.pill === true ? '#111' : o.pill; Y.beginPath(); Y.roundRect(-pw / 2, -ph / 2, pw, ph, ph / 2); Y.fill(); }
      if (ex) { const n = 14, c0 = hex(o.exColor || (lum(col) > 120 ? '#4a4a4d' : '#000000')), e0 = o.exDir || [-0.68, 0.74]; for (let i = n; i >= 1; i--) { const q = 1 + 0.55 * (1 - i / n); Y.fillStyle = 'rgb(' + c0.map(x => Math.min(255, Math.round(x * q))).join(',') + ')'; Y.fillText(txt, e0[0] * ex * i / n, e0[1] * ex * i / n); } }   // سماكة الحروف
      Y.fillStyle = o.pill && !o.color ? '#FFFFFF' : col; Y.fillText(txt, 0, o.pill ? z * 0.05 : 0);
      if (o.strike != null) { const q = eio(pr(t, o.strike, o.strike + 0.22)); if (q > 0) { Y.strokeStyle = o.strikeColor || '#E1251B'; Y.lineWidth = z * 0.085; Y.lineCap = 'round'; const a = [-tw * 0.54, z * 0.14], b = [tw * 0.54, -z * 0.14]; Y.beginPath(); Y.moveTo(a[0], a[1]); Y.lineTo(a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q); Y.stroke(); } }
    }, { a: al * (o.a == null ? 1 : o.a), mul: o.mul != null ? o.mul : !o.pill && !ex && S.lum != null && S.lum > 150 && lum(col) < 120 });      // غامق على سطح فاتح = ينصبغ عليه
  }
  function drawScrim(Y, o, t) {
    if (t < o.s || t > o.e) return; const h = o.h || 900, k = eo(pr(t, o.s, o.s + (o.inD || 0.42))), a = (o.a == null ? 0.92 : o.a) * (1 - eio(pr(t, o.e - (o.outD || 0.4), o.e))), c = o.color || '#161618'; if (a <= 0) return;
    Y.save(); if (o.side === 'bottom') { Y.translate(0, H); Y.scale(1, -1); } const y = -h * (1 - k), g = Y.createLinearGradient(0, y, 0, y + h); [[0, 1], [0.42, 0.9], [0.72, 0.56], [0.9, 0.16], [1, 0]].forEach(q => g.addColorStop(q[0], rgba(c, a * q[1])));
    Y.fillStyle = g; Y.fillRect(0, Math.min(0, y), W, h); Y.restore();
  }
  /* الكتابة المطبوعة على السطح (47 --clean): رقعة بلون السطح نفسه تنلف تحت كلامك */
  const CLEANS = [];
  function drawClean(Y, o, t) { if (t < o.s || t > o.e || G.__SAFE_FLAT) return; const S = surf(o.on), im = G.MV && MV.image && MV.image('surf_clean_' + o.on + '.png'); if (!im) return; const a = pr(t, o.s, o.s + (o.inD || 0.2)) * (1 - pr(t, o.e - (o.outD || 0.2), o.e)), a1 = o.hard ? 1 : a, b = S.clean || [0, 0, S.w, S.h]; let src = im;
    if (S.gain) { const g = S.gain[cl(Math.round(t * 30) + 1 - S.f0, 0, S.gain.length - 1)], mx = Math.max(...g, 0.01), c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const q = c.getContext('2d');   // إضاءة السطح بهالفريم
      q.filter = 'brightness(' + mx + ')'; q.fillStyle = 'rgb(' + (S.base || [60, 60, 60]).join(',') + ')'; q.fillRect(0, 0, c.width, c.height); q.drawImage(im, 0, 0); q.filter = 'none'; q.globalCompositeOperation = 'multiply'; q.fillStyle = 'rgb(' + g.map(v => Math.round(255 * v / mx)).join(',') + ')'; q.fillRect(0, 0, c.width, c.height); q.globalCompositeOperation = 'destination-in'; q.drawImage(im, 0, 0); src = c; }
    if (a1 > 0.003) warp(Y, surfM(o.on, t), b, y => y.drawImage(src, b[0], b[1], b[2] - b[0], b[3] - b[1]), { a: a1 }); }
  function placeAt(Y, t) {           // التدرّج ← رسمات السطح ← الكلام، بترتيب كتابتها
    for (const o of CLEANS) drawClean(Y, o, t);
    for (const o of SCRIMS) drawScrim(Y, o, t);
    for (const o of SURFD) { if (o.text != null) { drawWrite(Y, o, t); continue; } if (t < o.s || t > o.e) continue; const S = surf(o.on), q = o.ext || [-0.5, -1, 1.5, 2], a = pr(t, o.s, o.s + (o.inD || 0.2)) * (1 - eio(pr(t, o.e - (o.outD || 0.3), o.e)));
      if (a > 0.003) warp(Y, surfM(o.on, t), [q[0] * S.w, q[1] * S.h, q[2] * S.w, q[3] * S.h], y => o.draw(y, t, S), { mul: o.mul, a }); }
  }
  const placed = t => CLEANS.concat(SCRIMS).some(o => t >= o.s && t <= o.e) || SURFD.some(o => t >= (o.text != null ? o.t - 0.02 : o.s) && t <= o.e);

  /* ── اللقطة: تنرسم بطبقة الفيديو (قبل كل المشاهد الثانية) ── */
  function shotAt(t) { for (const s of SHOTS) if (t >= s.s && t < s.e) return s; return null; }
  function depthVideo(t) {
    const sh = shotAt(t); if (!sh) return;
    // 6.13 flat: الغرفة والكلام ورا وأنت بنفس الزوم (بلا بارالاكس) — القصّ ينطبق على نفسه بالضبط، فيطفى ويرجع بلا قفزة
    const flat = sh.flat || sh.personTo != null || sh.personFrom != null;
    const Lp = T(sh, t, DF.person), Lr = flat ? Lp : T(sh, t, DF.room), Lb = flat ? Lp : T(sh, t, DF.back), Lf = T(sh, t, DF.front);
    // ⛔ ماجد (ريل بنتا 14 ديسمبر): القصّ بس وقت العنصر اللي وراك — personTo = لحظة ما يروح، بعدها الفيديو العادي (أثر حول الإذن)
    const hasP = sh.person !== false && (sh.personTo == null || t < sh.personTo) && (sh.personFrom == null || t >= sh.personFrom) && G.MV && MV.person && MV.person.ok();
    X.save(); X.fillStyle = '#000'; X.fillRect(0, 0, W, H); apply(X, hasP ? Lr : Lp); MV.video(X); X.restore();   // بلا قصّ: الغرفة وأنت طبقة وحدة
    roomTint(X, t);
    const lights = lightsAt(sh, t); lightRoom(X, lights);
    for (const f of LAYERS.room) { X.save(); apply(X, Lr); f(t, X, Lr); X.restore(); }
    placeAt(X, t);                     // 6.14: على سطح المكان — فوق الغرفة وتحتك
    for (const f of LAYERS.back) { X.save(); apply(X, Lb); f(t, X, Lb); X.restore(); }
    for (const o of WORDS) if (o.at === 'back' && t >= o.t && t <= o.e) { X.save(); apply(X, Lb); drawWord(X, o, t); X.restore(); }
    if (hasP) {
      drawPerson(X, Lp);
      const fo = focusOf(sh, t); lightPerson(X, lights, y => drawPerson(y, Lp), mapPt(Lp, fo[0], fo[1] + 260));
    }
    for (const f of LAYERS.front) { X.save(); apply(X, Lf); f(t, X, Lf); X.restore(); }
    for (const o of WORDS) if (o.at !== 'back' && t >= o.t && t <= o.e) { X.save(); apply(X, Lf); drawWord(X, o, t); X.restore(); }
  }
  depthVideo.layer = 'video';
  /* برّا اللقطات (بي-رول بلا قصّ): الكلمات والمربعات بلا كاميرا */
  function depthFlat(t) {
    if (!shotAt(t)) {
      if (placed(t)) { const v = CAMFN && CAMFN(t) ? null : vcard(t), c = CAMFN && CAMFN(t); X.save(); if (v) { X.beginPath(); X.rect(v.R.x, v.R.y, v.R.w, v.R.h); X.clip(); } placeAt(X, t);
        if (G.MV && MV.person && MV.person.ok()) { if (c && c.length !== 9) { X.scale(c[0], c[0]); X.translate(-c[1], -c[2]); } MV.person(X, v ? v.R : undefined); } X.restore(); }   // وأنت فوقه
      const L = lightsAt(null, t);   // كلمة مضيئة برّا اللقطات: نفس الإضاءة بلا كاميرا (الوجه للقدّامية بس)
      if (L.length) { lightRoom(X, L);
        if (G.MV && MV.person && MV.person.ok()) { const F = (typeof BEHIND !== 'undefined' && BEHIND && BEHIND.faces && BEHIND.faces[Math.round(t * 30) + 1]) || null;
          lightPerson(X, L, y => MV.person(y), F ? [F.x + F.w / 2, F.y + F.h / 2 + 260] : [540, 1000]); } }
      for (const o of WORDS) if (t >= o.t && t <= o.e) drawWord(X, o, t);
    }
    for (const b of BOXES) drawBox(b, t);
  }

  /* ── مربع بالضبط على المعلومة: ينرسم بخط واحد يلف حولها (صوت قلم بطول الرسم) ── */
  function inflate(q, p) {   // نكبّر المربع على محاوره هو (مو قطرياً) — يبقى موازي للكتابة المايلة
    const u = [q[1][0] - q[0][0], q[1][1] - q[0][1]], v = [q[3][0] - q[0][0], q[3][1] - q[0][1]];
    const nu = Math.hypot(u[0], u[1]) || 1, nv = Math.hypot(v[0], v[1]) || 1, U = [u[0] / nu * p, u[1] / nu * p], V = [v[0] / nv * p, v[1] / nv * p];
    return [[q[0][0] - U[0] - V[0], q[0][1] - U[1] - V[1]], [q[1][0] + U[0] - V[0], q[1][1] + U[1] - V[1]],
            [q[2][0] + U[0] + V[0], q[2][1] + U[1] + V[1]], [q[3][0] - U[0] + V[0], q[3][1] - U[1] + V[1]]];
  }
  function roundPath(Y, q, r) { Y.beginPath(); for (let i = 0; i < 4; i++) { const p = q[i], a = q[(i + 3) % 4], b = q[(i + 1) % 4];
      const da = Math.hypot(a[0] - p[0], a[1] - p[1]), db = Math.hypot(b[0] - p[0], b[1] - p[1]), rr = Math.min(r, da / 2, db / 2);
      const s = [p[0] + (a[0] - p[0]) / da * rr, p[1] + (a[1] - p[1]) / da * rr], e = [p[0] + (b[0] - p[0]) / db * rr, p[1] + (b[1] - p[1]) / db * rr];
      if (i === 0) Y.moveTo(s[0], s[1]); else Y.lineTo(s[0], s[1]); Y.quadraticCurveTo(p[0], p[1], e[0], e[1]); } Y.closePath(); }
  function drawBox(b, t) {
    if (t < b.s || t > b.e) return; const q0 = typeof b.quad === 'function' ? b.quad(t) : b.quad; if (!q0) return;
    const q = inflate(q0, b.pad == null ? 10 : b.pad), dr = b.draw || 0.45, k = eio(pr(t, b.s, b.s + dr)), out = 1 - eio(pr(t, b.e - 0.22, b.e));
    cue('pen', b.s, { d: dr, id: 'box@' + b.s });
    const per = q.reduce((acc, p, i) => acc + Math.hypot(q[(i + 1) % 4][0] - p[0], q[(i + 1) % 4][1] - p[1]), 0);
    X.save(); X.globalAlpha *= out;
    if (b.dim) { X.save(); X.fillStyle = 'rgba(0,0,0,' + (b.dim * k) + ')'; X.beginPath(); X.rect(0, 0, W, H); roundPath(X, q, b.r || 14); X.fill('evenodd'); X.restore(); }
    roundPath(X, q, b.r == null ? 14 : b.r); X.setLineDash([per * k, per]); X.lineCap = 'round'; X.lineJoin = 'round';
    X.shadowColor = 'rgba(0,0,0,0.45)'; X.shadowBlur = 10; X.strokeStyle = b.color || '#FFFFFF'; X.lineWidth = b.lw || 4; X.stroke();
    X.restore();
    return q;
  }

  const DEPTH = {
    shot: o => { SHOTS.push(Object.assign({ s: 0, e: 0 }, o)); SHOTS.sort((a, b) => a.s - b.s);
      (o.cam || []).forEach((k, i, A) => { if (i && Math.abs(k[1] - A[i - 1][1]) / Math.max(0.1, k[0] - A[i - 1][0]) > 0.03) cue('air', A[i - 1][0] + 0.05, { id: 'cam@' + k[0], g: 0.03 }); }); },   // دفعة كاميرا سريعة (مو الزحف البطيء) = نَفَس هواء خفيف
    word: o => { const w = Object.assign({ at: 'front', x: 540, y: 400, size: 96, e: (o.t || 0) + 1.2 }, o); WORDS.push(w);
      const k = w.cue === undefined ? (w.glow ? 'swish' : (w.size >= 120 ? 'hit' : null)) : w.cue; if (k) cue(k, w.t, { id: 'w@' + w.t + w.text, g: w.cueG }); return w; },
    room: o => { ROOMS.push(o); },
    layer: (at, fn) => { (LAYERS[at] || LAYERS.front).push(fn); },
    box: o => { BOXES.push(o); },
    write: o => { const w = Object.assign({ e: (o.t || 0) + 1.6 }, o); if (w.on == null || w.text == null) throw new Error('DEPTH.write يحتاج on (اسم السطح) وtext'); SURFD.push(w); const k = w.cue === undefined ? (w.anim === 'behind' ? 'swish' : null) : w.cue; if (k) cue(k, w.t, { id: 's@' + w.t + w.text, g: w.cueG }); return w; },
    on: (name, o) => { const w = Object.assign({ on: name, s: 0, e: 0 }, o); SURFD.push(w); return w; },
    scrim: o => { SCRIMS.push(o); return o; },
    clean: o => { CLEANS.push(o); return o; },   // {on, s, e, hard:true = من أول فريم}
    cam: fn => { CAMFN = fn; },        // عندك كاميرا خاصة (مو DEPTH.shot)؟ ترجّع [زوم, x0, y0] فيمشي الكلام معها
    at: (name, u, v, t) => { const S = surf(name), p = mp(surfM(name, t), unit(u, S.w, 0), unit(v, S.h, 0)); return [p[0], p[1]]; },   // نقطة على السطح ← بكسل الشاشة
    camAt: t => { const sh = shotAt(t); return sh ? camAt(sh, t) : null; },
    map: (t, at, x, y) => { const sh = shotAt(t); return sh ? mapPt(T(sh, t, DF[at] || 1), x, y) : [x, y]; },
    inflate, DF,
  };
  G.DEPTH = DEPTH;
  /* surf.js (47_surface.py): أسطح المكان — يتحمّل وحده لو ما له وسم بـcompose.html */
  if (!G.SURF) try { const x = new XMLHttpRequest(); x.open('GET', 'surf.js', false); x.send(); if (x.responseText && x.status !== 404) (0, eval)(x.responseText); } catch (e) {}
  /* depth.json (44_matte.py): لون غرفتك حولك — لـtint:'auto' */
  try { const x = new XMLHttpRequest(); x.open('GET', 'depth.json', false); x.send(); if (x.status === 200 || (x.status === 0 && x.responseText)) G.DEPTH_DATA = JSON.parse(x.responseText); } catch (e) {}
  if (typeof SCENE_LIST !== 'undefined') { SCENE_LIST.push(['depthVideo', depthVideo, 'video']); SCENE_LIST.push(['depthFlat', depthFlat]); }
})();
