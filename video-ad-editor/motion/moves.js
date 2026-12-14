/* ═══ moves.js — مكتبة حركات المونتاج (معرض الحركات المرقّم) ═══
   كل حركة = دالة FX.<اسم>(ctx, t, o) ترسم على ctx.X بإحداثيات التصميم (1080×1920). t = الوقت العام.
   o.s = بداية الحركة (ثبّتها على توقيت الكلمة: ctx.wordTime('l2', 0).s). الألوان من ctx.P (هوية المستخدم) إلا لو مرّرت غيرها.
   الانتقالات تاخذ مشهدين كدوال رسم: o.A = (Y) => {...}, o.B = (Y) => {...} وكل وحدة ترسم الإطار كامل.
   الكتالوج والمعاينات والمصادر: motion/moves/catalog.json · اختيار المستخدم: scripts/35_moves.py · الدليل: references/moves.md
   ⚠ الكلمات العربية تتحرك ككلمات كاملة (أو السطر كله بنداء واحد) — لا تقسم الحروف، تنكسر الوصلات. */
(function () {
  const G = typeof window !== 'undefined' ? window : globalThis;
  const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const pr = (t, a, b) => cl((t - a) / (b - a));
  const lerp = (a, b, k) => a + (b - a) * k;
  const ON = 0.01;                                      // ⚠ backOut(0) يرجع رقم موجب صغير — قارن بـON مو بـ0
  const pick = (o, k, d) => (o[k] === undefined ? d : o[k]);
  // الأغمق من لونين (للحدّ حول الكابشن الأبيض: بثيم غامق ink أبيض، فالحدّ يصير bg)
  const lum = h => { const c = String(h || '#000').replace('#', ''), f = c.length === 3 ? c.split('').map(x => x + x).join('') : c; return [0, 2, 4].reduce((a, j, n) => a + [0.2126, 0.7152, 0.0722][n] * parseInt(f.slice(j, j + 2), 16), 0); };
  const darker = (a, b) => (lum(a) <= lum(b) ? a : b);
  // نص مقسّم كلمات: يرجّع التخطيط وصناديق الكلمات بلا رسم
  const boxesOf = (ctx, str, x, y, o) => {
    const L = ctx.text.layout(ctx.X, str, { family: o.family || 'display', weight: o.weight || 400, size: o.size, maxWidth: o.maxWidth || 900, lineHeight: o.lineHeight || 1.2 });
    return { L, B: ctx.text.drawLayout(ctx.X, L, x, y, { perWord: () => ({ skip: true }) }) };
  };
  // توقيت الكلمة i: من الصوت لو o.line، وإلا s + i*step
  const wt = (ctx, o, i, step) => (o.line != null ? ctx.wordTime(o.line, i).s : o.s + i * step);
  const FX = {};

  /* ── أ) حركات الكلمات ─────────────────────────────────────────── */

  /* 1 كلمة تولّع — كابشن: الكلمة الحالية داخل كبسولة تنزلق. o: {text|line, s, step=.55, x=540, y=1290, size=104, color='#fff', stroke (لون، أو null بلا حدّ — الافتراضي الأغمق من ink/bg), pill=P.acc} */
  FX.caption = (ctx, t, o) => {
    const { X, P, E, at } = ctx, step = pick(o, 'step', 0.55), size = o.size || 104, x = pick(o, 'x', 540), y = pick(o, 'y', 1290);
    const text = o.text || ctx.lineSpan(o.line).text;
    const { L, B } = boxesOf(ctx, text, x, y, { size, maxWidth: o.maxWidth || 900, lineHeight: 1.25 });
    const n = B.length; let cur = -1; for (let i = 0; i < n; i++) if (t >= wt(ctx, o, i, step)) cur = i;
    if (cur >= 0) {
      const t0 = wt(ctx, o, cur, step), k = E.expoOut(pr(t, t0, t0 + 0.22)), a = B[Math.max(0, cur - 1)], b = B[cur], m = cur ? k : 1;
      X.fillStyle = o.pill || P.acc; X.beginPath(); X.roundRect(lerp(a.x, b.x, m) - 22, lerp(a.y, b.y, m) + 4, lerp(a.w, b.w, m) + 44, size * 1.22, size * 0.25); X.fill();
    }
    ctx.text.drawLayout(X, L, x, y, { perWord: (i) => {
      const t0 = wt(ctx, o, i, step), k = at(t, t0 - 0.05, t0 + 0.2, 'backOut');
      return { alpha: k > ON ? 1 : 0, scale: 0.85 + 0.15 * k, color: o.color || (i === cur && P.onAcc) || '#FFFFFF', stroke: i === cur ? null : (o.stroke === null ? null : { width: size * 0.13, color: typeof o.stroke === 'string' ? o.stroke : darker(P.ink, P.bg) }) };
    } });
  };

  /* 2 ضباب يصفى — كل كلمة من غباش لحدّة. o: {text, s, x=540, y=880, size=150, stagger=.22, dur=.75, accent:[i], out(time)} */
  FX.blurIn = (ctx, t, o) => {
    const { X, P, at } = ctx, size = o.size || 150, st = pick(o, 'stagger', 0.22), du = o.dur || 0.75;
    const { B } = boxesOf(ctx, o.text, pick(o, 'x', 540), pick(o, 'y', 880), { size, maxWidth: o.maxWidth });
    B.forEach((b, i) => {
      const k = at(t, o.s + i * st, o.s + i * st + du, 'cubicOut'), ko = o.out ? at(t, o.out, o.out + 0.5, 'cubicIn') : 0;
      const bl = 26 * (1 - k) + 26 * ko, a = Math.min(k, 1 - ko); if (a <= 0) return;
      X.save(); X.globalAlpha = a; X.filter = bl > 0.3 ? `blur(${bl.toFixed(1)}px)` : 'none';
      X.translate(b.cx, b.cy); const s = 1.25 - 0.25 * k; X.scale(s, s); X.translate(-b.cx, -b.cy - 40 * (1 - k));
      ctx.text(X, b.text, b.x + b.w, b.base, { family: 'display', size, align: 'right', color: (o.accent || []).includes(i) ? P.acc : (o.color || P.ink) }); X.restore();
    });
  };

  /* 3 طلعة متتابعة — الكلمات تطلع من خط مخفي تحتها وحدة ورا الثانية، وبالطلعة تختفي بخط فوقها. القناع من قياس الخط نفسه ويروح لما توصل (6.5).
     o: {text, s, x=540, y=880, size=190, stagger=.13, out(time), accent:[i], underline=true, lineHeight=1.2,
         blur (تطلع من غباش لوضوح) · bounce (ترتد شوي لما توصل) · shine (لمعة بلون الهوية تعبر كلمة التمييز)} — الثلاث شغّالة افتراضياً (طلب ماجد)، وتطفي وحدة بـfalse
     الكلمة تبدأ مخفية بالكامل تحت خطها وتختفي بالكامل فوقه — بلا طرف طالع: مسافة الطلعة = أطول كلمة بالخط نفسه + هامش القناع + هامش الغباش
     (أقلها 1.75 من الحجم — خط الرقعة وريدكس أطول من لاليزار بـ30٪، وبحجم صغير كان طرفها المغبّش يبين قبل لا تبدأ) */
  FX.riseUp = (ctx, t, o) => {
    const { X, P, at } = ctx, size = o.size || 190, st = pick(o, 'stagger', 0.13), x = pick(o, 'x', 540), y = pick(o, 'y', 880);
    const BL = o.blur !== false, BO = o.bounce !== false, SH = o.shine !== false;
    const L = ctx.text.layout(X, o.text, { family: 'display', size, maxWidth: o.maxWidth || 900, lineHeight: o.lineHeight || 1.2 });
    let D = 0;
    ctx.text.drawLayout(X, L, x, y, { perWord: (i, w, box) => {
      if (!D) { let H = 0;   // الخط مركّب هني (drawLayout يحطه قبل أول كلمة) — نقيس كل الكلمات مرة وحدة بالفريم
        for (const ln of L.lines) for (const ww of ln.words) { const m = X.measureText(ww.text); H = Math.max(H, (m.actualBoundingBoxAscent || size * 0.95) + (m.actualBoundingBoxDescent || size * 0.4)); }
        const sc = Math.min(1, Math.abs(X.getTransform().a) || 1);   // الغباش ما يتصغّر مع اللوحة (مسودة 0.5 = غباش ضعف) — الهامش يكبر معه
        D = Math.max(size * 1.75, H + size * 0.14 + (BL ? 42 / sc : 0) + 8); }
      const t0 = o.s + i * st, kin = at(t, t0, t0 + 0.7, BO ? 'backOut' : 'expoOut'), kout = o.out ? at(t, o.out + i * 0.07, o.out + 0.55 + i * 0.07, 'expoIn') : 0;
      const entering = t < t0 + 0.7, leaving = kout > 0, acc = (o.accent || []).includes(i);
      let color = acc ? P.acc : (o.color || P.ink);
      if (SH && acc && box) { const s0 = t0 + 0.75, p = (t - s0) / 0.6; if (p > -0.2 && p < 1.2) {   // لمعة تعبر الكلمة من اليمين لليسار (عربي)
        const g = X.createLinearGradient(box.x + box.w, 0, box.x, 0), c = Math.max(0, Math.min(1, p)), wdt = 0.16;
        g.addColorStop(0, P.acc); if (c - wdt > 0) g.addColorStop(c - wdt, P.acc); g.addColorStop(c, '#FFF4EA'); if (c + wdt < 1) g.addColorStop(c + wdt, P.acc); g.addColorStop(1, P.acc); color = g; } }
      if (kout >= 0.999) return { skip: true };
      return { clipUp: entering ? 'in' : (leaving ? 'out' : null), dy: (1 - kin) * D - kout * D, color,
        blur: BL ? (entering ? 14 * (1 - Math.min(1, kin)) : 0) + (leaving ? 10 * kout : 0) : 0 };
    } });
    if (o.underline !== false) { const lw = Math.min(900, L.width) * at(t, o.s + 0.75, o.s + 1.35, 'expoOut') * (1 - (o.out ? at(t, o.out + 0.1, o.out + 0.5, 'expoIn') : 0));
      X.fillStyle = P.acc; X.fillRect(x - lw / 2, y + L.height - size * 0.55 + size * 0.12, lw, 10); }
  };

  /* 4 كلمة تتبدّل — الجملة ثابتة والكلمة تلف بعجلة. o: {lead, words[], s, every=.95, y=800, size=170} */
  FX.wordSwap = (ctx, t, o) => {
    const { X, P, E } = ctx, W = o.words, every = o.every || 0.95, y = pick(o, 'y', 800), size = o.size || 170;
    if (o.lead) ctx.text(X, o.lead, 540, y, { family: 'display', size: size * 0.88, color: o.color || P.ink });
    const i = Math.min(W.length - 1, Math.floor(Math.max(0, t - o.s) / every)), loc = t - o.s - i * every;
    const k = i === W.length - 1 && loc > every ? 1 : E.spring({ stiffness: 220, damping: 18 })(Math.max(0, loc));
    const by = y + size * 1.18, H = size * 1.53;
    X.font = ctx.font('Lalezar', 400, size); const pw = Math.max(...W.map(w => X.measureText(w).width)) + size * 0.8;
    X.save(); X.fillStyle = o.pill || P.acc; X.beginPath(); X.roundRect(540 - pw / 2, by - H / 2, pw, H, H * 0.17); X.fill(); X.clip();
    if (i > 0 && k < 1) ctx.text(X, W[i - 1], 540, by + size * 0.34 - H * k, { family: 'display', size, color: '#FFFFFF', alpha: 1 - k });
    ctx.text(X, W[i], 540, by + size * 0.34 + (i > 0 ? H * (1 - k) : 0), { family: 'display', size, color: '#FFFFFF' });
    X.restore();
  };

  /* 5 عدسة التركيز — الجملة مغبشة إلا كلمة، وأقواس تتنقّل. o: {text, s, seq:[i...], dwell=1.1, y=880, size=128} */
  FX.focus = (ctx, t, o) => {
    const { X, P, E } = ctx, size = o.size || 128, seq = o.seq || [0], dwell = o.dwell || 1.1;
    const { B } = boxesOf(ctx, o.text, 540, pick(o, 'y', 880), { size, lineHeight: 1.3 });
    const f = Math.max(0, (t - o.s) / dwell), i = Math.min(seq.length - 1, Math.floor(f)), m = E.expoInOut(cl((f - i) / 0.4));
    const a = B[seq[Math.max(0, i - 1)]], b = B[seq[i]], mv = i === 0 ? 1 : m, intro = E.expoOut(cl((t - o.s + 0.4) / 0.6));
    B.forEach((w, j) => {
      const isF = j === seq[i] ? mv : (i > 0 && j === seq[i - 1] ? 1 - mv : 0), bl = 4.5 * (1 - isF);
      X.save(); X.filter = bl > 0.2 ? `blur(${bl.toFixed(1)}px)` : 'none'; X.globalAlpha = (0.6 + 0.4 * isF) * intro;
      ctx.text(X, w.text, w.x + w.w, w.base, { family: 'display', size, align: 'right', color: isF > 0.5 ? P.ink : P.mut }); X.restore();
    });
    const pad = 22, x = lerp(a.x, b.x, mv) - pad, y = lerp(a.y, b.y, mv) + 6, w = lerp(a.w, b.w, mv) + pad * 2, h = size * 1.15, c = 34;
    X.save(); X.strokeStyle = P.acc; X.lineWidth = 9; X.lineCap = 'round'; X.globalAlpha = intro;
    [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]].forEach(([cx, cy, sx, sy]) => {
      X.beginPath(); X.moveTo(cx, cy + sy * c); X.lineTo(cx, cy); X.lineTo(cx + sx * c, cy); X.stroke(); });
    X.restore();
  };

  /* 6 فك الشفرة — حروف عربية تتقلب وتستقر من اليمين (السطر كله بنداء واحد فالوصلات سليمة). o: {text, s, per=.16, y=960, size=210, bar=true} */
  const POOL = 'ابتثجحخدذرزسشصضطظعغفقكلمنهوي';
  FX.decrypt = (ctx, t, o) => {
    const { X, P, at } = ctx, ch = [...o.text], n = ch.length, per = o.per || 0.16, fr = Math.floor(t * 18), y = pick(o, 'y', 960);
    let out = '';
    ch.forEach((c, i) => { const settle = o.s + 0.35 + i * per; if (t < o.s + i * 0.03) return; if (c === ' ' || t >= settle) { out += c; return; } out += POOL[Math.floor(ctx.hash01(fr, i) * POOL.length)]; });
    const done = at(t, o.s + 0.35 + n * per, o.s + 0.65 + n * per, 'backOut');
    ctx.text(X, out, 540, y, { family: 'display', size: o.size || 210, color: done > ON ? P.acc : (o.color || '#FFFFFF'), maxWidth: 900, scaleX: 1 + 0.04 * Math.sin(done * Math.PI) });
    if (o.bar !== false) { const p = cl((t - o.s) / (n * per + 0.35));
      X.fillStyle = 'rgba(128,128,128,.25)'; X.fillRect(240, y + 120, 600, 6); X.fillStyle = P.acc; X.fillRect(840 - 600 * p, y + 120, 600 * p, 6);
      ctx.text(X, ctx.num(Math.round(p * 100)) + '%', 540, y + 210, { family: 'num', weight: 600, size: 44, color: P.mut, dir: 'ltr' }); }
  };

  /* 7 عدّاد — كل خانة تلف وتوقف بالتتابع. o: {value:'1000', s, y=980, size=260, plus=true, label} */
  FX.counter = (ctx, t, o) => {
    const { X, P, at, E } = ctx, target = String(o.value), n = target.length, size = o.size || 260, dw = size * 0.58, y = pick(o, 'y', 980), s0 = o.s;
    X.save(); X.beginPath(); X.rect(0, y - size * 0.8, 1080, size * 0.9); X.clip();
    for (let j = 0; j < n; j++) {
      const d = +target[j], stop = 1.0 + (n - 1 - j) * 0.28, k = Math.min(1, E.spring({ stiffness: 140, damping: 14 })(Math.max(0, t - s0) * (1.32 / stop)));
      const pos = ((2 + j) * 10 + d) * k, fl = pos - Math.floor(pos), x = 540 - ((n - 1) / 2 - j) * dw - (o.plus === false ? 0 : 40);
      for (const off of [0, 1]) ctx.text(X, String((Math.floor(pos) + off) % 10), x, y + (off - fl) * size * 0.9, { family: 'num', weight: 900, size, color: o.color || '#FFFFFF', dir: 'ltr' });
    }
    X.restore();
    if (o.plus !== false) ctx.text(X, '+', 540 + (n * dw) / 2 + 20, y - 20, { family: 'num', weight: 900, size: size * 0.77, color: P.acc, dir: 'ltr', alpha: Math.min(1, at(t, s0 + 2, s0 + 2.4, 'backOut')) });
    if (o.label) { const a = at(t, s0 + 2.2, s0 + 2.7, 'expoOut'); ctx.text(X, o.label, 540, y + 200 + 40 * (1 - a), { family: 'body', weight: 700, size: 70, color: P.hi || P.acc, alpha: a }); }
  };

  /* 21 آلة كاتبة — النص ينكتب بمؤشر والحرف يحافظ على اتصاله. o: {text, s, dur=2, x=900 (يمين السطر), y=945, size=76, color} */
  FX.typewriter = (ctx, t, o) => {
    const { X, P } = ctx, size = o.size || 76, x = pick(o, 'x', 900), y = pick(o, 'y', 945), p = cl((t - o.s) / (o.dur || 2)), sub = ctx.text.typeSub(o.text, p);
    X.font = ctx.font('IBM Plex Sans Arabic', 700, size);
    ctx.text(X, sub, x, y, { family: 'body', weight: 700, size, align: 'right', color: o.color || P.ink });
    const w = X.measureText(sub).width;
    if (t >= o.s && (p < 1 || Math.floor(t * 3) % 2 === 0)) { X.fillStyle = P.acc; X.fillRect(x - w - 18, y - size * 0.85, 8, size * 1.13); }
  };

  /* 22 مطّ الكشيدة — الكلمة تتمدد بالعرض ثم ترجع. o: {text, s, hold=1.1, x=540, y=1000, size=300, w=960, underline=true} */
  FX.kashida = (ctx, t, o) => {
    const { X, P, at } = ctx, hold = pick(o, 'hold', 1.1), x = pick(o, 'x', 540), y = pick(o, 'y', 1000);
    const k = at(t, o.s + 0.45, o.s + 1.45, 'expoInOut') * (1 - at(t, o.s + 1.45 + hold, o.s + 2.05 + hold, 'expoInOut')), a = at(t, o.s, o.s + 0.35, 'backOut');
    if (a > ON) { X.save(); X.translate(x, y); X.scale(a, a); ctx.text.drawKashida(X, o.text, 0, 0, o.w || 960, { family: 'display', size: o.size || 300, color: o.color || P.acc }, k); X.restore(); }
    if (o.underline !== false) { const lw = (o.w || 960) * 0.94 * k; X.fillStyle = P.ink; X.fillRect(x - lw / 2, y + 70, lw, 8); }
  };

  /* ── ب) انتقالات بلا قصّ (A و B دوال ترسم الإطار كامل) ─────────── */

  /* 8 زوم مدموج — زوم وغباش يبلغ ذروته بالنص، والمركز يمشي يمين←يسار. o: {s, dur=1, A, B} */
  FX.crossZoom = (ctx, t, o) => {
    const { X, E } = ctx, p = pr(t, o.s, o.s + (o.dur || 1)), b = Math.sin(Math.PI * p), mix = E.expoInOut(p), cx = lerp(0.75, 0.25, p) * 1080;
    const layer = (fn, al, s) => { X.save(); X.globalAlpha = al; if (b > 0.02) X.filter = `blur(${(b * 18).toFixed(1)}px)`; X.translate(cx, 960); X.scale(s, s); X.translate(-cx, -960); fn(X); X.restore(); };
    if (mix < 0.998) layer(o.A, 1, 1 + 0.5 * b);
    if (mix > 0.002) layer(o.B, mix < 0.998 ? mix : 1, 1 + 0.5 * b);
    if (b > 0.05) for (let j = 1; j <= 3; j++) layer(mix < 0.5 ? o.A : o.B, 0.18 * b, 1 + 0.5 * b + 0.12 * j * b);
  };

  /* 9 مسحة — المشهد الجديد يمسح من اليمين لليسار بحافة مموّهة. o: {s, dur=1.3, A, B, band=260} */
  FX.softWipe = (ctx, t, o) => {
    const { X, at } = ctx, band = o.band || 260, k = at(t, o.s, o.s + (o.dur || 1.3), 'cubicInOut'), edge = 1080 + band - (1080 + 2 * band) * k;
    o.A(X); if (k <= 0) return;
    X.save(); X.beginPath(); X.rect(edge + band / 2, 0, 1200, 1920); X.clip(); o.B(X); X.restore();
    const n = 14, sw = band / n;
    for (let i = 0; i < n; i++) { X.save(); X.globalAlpha = (i + 0.5) / n; X.beginPath(); X.rect(edge - band / 2 + i * sw, 0, sw + 0.5, 1920); X.clip(); o.B(X); X.restore(); }
  };

  /* 10 فتحة دائرية — نقطة تكبر وتبلع الشاشة وتكشف B. o: {s, dur=1, A, B, at=[540,1135], dotIn=.4 (ظهور النقطة قبل s)} */
  FX.iris = (ctx, t, o) => {
    const { X, P, at } = ctx, c = o.at || [540, 1135], d = o.dur || 1;
    o.A(X);
    const r = 26 * at(t, o.s - 1, o.s - 1 + (o.dotIn || 0.4), 'backOut') + 2400 * at(t, o.s, o.s + d, 'expoIn');
    X.fillStyle = o.ring || P.acc; X.beginPath(); X.arc(c[0], c[1], r, 0, 6.283); X.fill();
    if (r > 30) { X.save(); X.beginPath(); X.arc(c[0], c[1], Math.max(0, r - 60), 0, 6.283); X.clip();
      const z = 1.25 - 0.25 * at(t, o.s + 0.2, o.s + 1.8, 'expoOut'); X.translate(c[0], c[1]); X.scale(z, z); X.translate(-c[0], -c[1]); o.B(X); X.restore(); }
  };

  /* 11 سحبة — ويب بان لليسار بغباش حركة. o: {s, dur=.6, A, B} */
  FX.whip = (ctx, t, o) => {
    const { X, E } = ctx, d = o.dur || 0.6, pos = tt => E.expoInOut(pr(tt, o.s, o.s + d)), k = pos(t);
    const v = Math.abs(pos(t + 0.008) - pos(t - 0.008)) / 0.016, bl = Math.min(40, v * 9 * (0.6 / d)), N = bl > 1 ? 7 : 1;
    for (let s = 0; s < N; s++) {
      const off = N > 1 ? (s / (N - 1) - 0.5) * bl * 4 : 0;
      X.save(); X.globalAlpha = 1 / (s + 1); if (bl > 1) X.filter = `blur(${(bl / 3).toFixed(1)}px)`;
      if (k < 0.999) { X.save(); X.translate(-1080 * k + off, 0); o.A(X); X.restore(); }
      if (k > 0.001) { X.save(); X.translate(1080 - 1080 * k + off, 0); o.B(X); X.restore(); }
      X.restore();
    }
  };

  /* 14 زوم ومسحة — A ينسحب لقدّام، وبذروته B يمسح من اليمين بشريط. o: {s, dur=.9, A, B, focus=[540,760], bar=P.ink} */
  FX.zoomWipe = (ctx, t, o) => {
    const { X, P, at } = ctx, p = pr(t, o.s, o.s + (o.dur || 0.9)), f = o.focus || [540, 760], z = 1 + 1.4 * at(p, 0, 0.45, 'expoIn');
    X.save(); X.translate(f[0], f[1]); X.scale(z, z); X.translate(-f[0], -f[1]); o.A(X); X.restore();
    const w = at(p, 0.35, 0.85, 'expoOut'), edge = 1080 - 1180 * w;
    if (w > 0) { X.save(); X.beginPath(); X.rect(edge, 0, 1200, 1920); X.clip(); o.B(X); X.restore(); X.fillStyle = o.bar || P.ink; X.fillRect(edge - 24, 0, 24, 1920); }
  };

  /* 23 زوم داخل النقطة — الكاميرا تدخل نقطة لين تصير الشاشة كلها، ثم B. o: {s, dur=1.1, A, B, dot=[x,y], r=30, color=P.acc} */
  FX.dotZoom = (ctx, t, o) => {
    const { X, P, at } = ctx, d = o.dur || 1.1, f = o.dot, k = at(t, o.s, o.s + d, 'expoIn'), z = Math.pow(90, k), r = (o.r || 30) * at(t, o.s - 0.7, o.s - 0.3, 'backOut');
    if (t < o.s + d) { X.save(); X.translate(f[0], f[1]); X.scale(z, z); X.translate(-f[0], -f[1]); o.A(X);
      X.fillStyle = o.color || P.acc; X.beginPath(); X.arc(f[0], f[1], r, 0, 6.283); X.fill(); X.restore(); }
    else o.B(X);
  };

  /* ── ج) كاميرا (تلف أي رسم: o.draw = (Y) => {...}) ─────────────── */

  /* 12 دخلة — زوم بطيء لقدّام على الجملة المهمة + غباش خفيف للخلفية. o: {s, dur=1.6, to=1.12, focus=[540,640], draw, sharp:(Y)=>{} (يرسم الجزء اللي يبقى حاد، اختياري)} */
  FX.pushIn = (ctx, t, o) => {
    const { X, at } = ctx, k = at(t, o.s, o.s + (o.dur || 1.6), 'sineInOut'), z = 1 + ((o.to || 1.12) - 1) * k, f = o.focus || [540, 640];
    X.save(); X.translate(f[0], f[1]); X.scale(z, z); X.translate(-f[0], -f[1]);
    if (o.blur !== false && k > 0.02) X.filter = `blur(${(3 * k).toFixed(2)}px)`;
    o.draw(X); X.filter = 'none'; if (o.sharp) o.sharp(X);
    X.restore();
  };

  /* 13 طلعة للخلف — نبدأ لاصقين بالعنصر والكاميرا ترجع وتكشف اللي حوله. o: {s, dur=1.8, from (زوم البداية), focus=[cx,cy], draw} */
  FX.pullOut = (ctx, t, o) => {
    const { X, at } = ctx, k = at(t, o.s, o.s + (o.dur || 1.8), 'cubicInOut'), z = lerp(o.from || 1.15, 1, k), f = o.focus || [540, 960];
    X.save(); X.translate(540, 960); X.scale(z, z); X.translate(-lerp(f[0], 540, k), -lerp(f[1], 960, k));
    o.draw(X); X.restore();
  };

  /* 20 تبطيء الضربة — يرجّع وقت المحتوى المعاد (τ) بدل t: سرعة عادية ← low بلحظة الضربة ← ترجع. استخدم τ مكان t بأي حركة.
     o: {hit (وقت الضربة), low=.25, ramp=.4, hold=.6} → FX.ramp(t, o) = τ */
  FX.ramp = (t, o) => {
    const low = pick(o, 'low', 0.25), rp = pick(o, 'ramp', 0.4), hold = pick(o, 'hold', 0.6), a = o.hit - rp, b = o.hit, c = o.hit + hold, d = c + rp;
    // تكامل السرعة تحليلياً (smoothstep): v = 1 - (1-low)*S(a,b) + (1-low)*S(c,d)
    const I = (x, p, q) => { if (x <= p) return 0; if (x >= q) return x - p - (q - p) / 2; const u = (x - p) / (q - p); return (q - p) * (u * u * u - u * u * u * u / 2); };
    return t - (1 - low) * I(t, a, b) + (1 - low) * I(t, c, d);
  };
  FX.speedAt = (t, o) => (FX.ramp(t + 1e-3, o) - FX.ramp(t - 1e-3, o)) / 2e-3;

  /* ── د) كروت وطبقات ──────────────────────────────────────────── */

  /* 15 إشعارات تتكدّس — كل نقطة إشعار جوال بسبرنق، والقديمة تنزاح تحت. o: {items:[[عنوان, سطر]], s, every=.85, y=560, gap=200, tag='الحين'} */
  FX.notifs = (ctx, t, o) => {
    const { X, P, E } = ctx, sp = E.spring({ stiffness: 350, damping: 30 }), N = o.items, every = o.every || 0.85, gap = o.gap || 200;
    const shown = N.filter((_, i) => t >= o.s + i * every).length;
    for (let i = N.length - 1; i >= 0; i--) {
      const d = t - (o.s + i * every); if (d < 0) continue;
      let slot = 0; for (let j = i + 1; j < N.length; j++) { const dj = t - (o.s + j * every); if (dj >= 0) slot += Math.min(1.05, sp(dj)); }
      const s = Math.min(1.08, sp(d));
      X.save(); X.translate(540, pick(o, 'y', 560) + slot * gap); X.scale(s, s);
      X.shadowColor = 'rgba(27,26,23,.13)'; X.shadowBlur = 40; X.shadowOffsetY = 14; X.fillStyle = o.card || '#FFFFFF';
      X.beginPath(); X.roundRect(-440, -80, 880, 160, 40); X.fill(); X.shadowColor = 'transparent';
      X.fillStyle = i === shown - 1 ? P.acc : P.ink; X.beginPath(); X.roundRect(300, -50, 100, 100, 28); X.fill();
      ctx.text(X, String(i + 1), 350, 22, { family: 'num', weight: 800, size: 60, color: '#fff', dir: 'ltr' });
      ctx.text(X, N[i][0], 260, N[i][1] ? -6 : 16, { family: 'body', weight: 700, size: 48, align: 'right', color: P.ink, maxWidth: 620 });
      if (N[i][1]) ctx.text(X, N[i][1], 260, 46, { family: 'body', weight: 400, size: 36, align: 'right', color: P.mut, maxWidth: 620 });
      if (o.tag !== null) ctx.text(X, o.tag || 'الحين', -400, -20, { family: 'body', weight: 400, size: 30, align: 'left', color: P.mut });
      X.restore();
    }
  };

  /* 16 قلم تحديد — ضربة ماركر ورا كلمة (يمين←يسار) وخط تحت ثانية. o: {text, s, mark=i, under=j, y=860, size=150} */
  FX.highlight = (ctx, t, o) => {
    const { X, P, at } = ctx, size = o.size || 150, y = pick(o, 'y', 860);
    const { L, B } = boxesOf(ctx, o.text, 540, y, { size, lineHeight: 1.3 });
    if (o.mark != null) { const b = B[o.mark]; [[at(t, o.s + 0.8, o.s + 1.2, 'cubicInOut'), 0], [at(t, o.s + 1.1, o.s + 1.4, 'cubicInOut'), 1]].forEach(([k, pass]) => { if (k <= 0) return;
      const pts = []; for (let i = 0; i <= 6; i++) pts.push([b.x + b.w + 14 - (b.w + 28) * i / 6, b.cy + 18 + (pass ? 10 : -6) + ctx.noise1(i * 1.7 + pass * 9, 4) * 7]);
      ctx.drawPath(X, pts, k, { width: size * 0.55, color: o.markColor || 'rgba(232,162,131,0.75)', cap: 'round' }); }); }
    if (o.under != null) { const b = B[o.under], pts = []; for (let i = 0; i <= 8; i++) pts.push([b.x + b.w + 10 - (b.w + 20) * i / 8, b.base + 26 + ctx.noise1(i * 1.3, 8) * 6]);
      ctx.drawPath(X, pts, at(t, o.s + 1.9, o.s + 2.4, 'cubicInOut'), { width: 12, color: P.acc, cap: 'round' }); }
    ctx.text.drawLayout(X, L, 540, y, { perWord: (i) => { const a = at(t, o.s + i * 0.1, o.s + 0.4 + i * 0.1, 'expoOut'); return { alpha: a, dy: 30 * (1 - a), color: o.color || P.ink }; } });
  };

  /* 17 لمعة — شريط ضوء مايل يعبر الأشكال اللي يرسمها o.draw (يمين←يسار) كل period. o: {s, period=2, draw:(Y)=>{}} */
  FX.shine = (ctx, t, o) => {
    const { X } = ctx, me = FX._shine || (FX._shine = { c: document.createElement('canvas') }), c = me.c;
    if (c.width !== X.canvas.width || c.height !== X.canvas.height) { c.width = X.canvas.width; c.height = X.canvas.height; }
    const Y = c.getContext('2d'); Y.setTransform(1, 0, 0, 1, 0, 0); Y.clearRect(0, 0, c.width, c.height); Y.setTransform(X.getTransform());
    o.draw(Y);
    const per = o.period || 2, ph = (((t - o.s) % per) + per) % per, sx = 1300 - 1700 * ctx.E.cubicInOut(Math.min(1, ph / (per * 0.55)));
    if (t > o.s) { Y.save(); Y.globalCompositeOperation = 'source-atop';
      const g = Y.createLinearGradient(sx - 160, 0, sx + 160, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,0.85)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      Y.translate(sx, 960); Y.transform(1, 0, -Math.tan(0.52), 1, 0, 0); Y.translate(-sx, -960); Y.fillStyle = g; Y.fillRect(sx - 160, 0, 320, 1920); Y.restore(); }
    X.save(); X.setTransform(1, 0, 0, 1, 0, 0); X.drawImage(c, 0, 0); X.restore();
  };

  /* ── هـ) قواعد مونتاج (مو رسم — تُطبّق على التايملاين/التوقيت) ─────
     18 J-cut  : صوت اللقطة الجاية يبدأ قبل صورتها بـ4–12 فريم (L-cut العكس: الصوت يكمل 12–24 فريم بعد القص).
     19 قطع مطابق: الشكل اللي يكمل (دايرة/خط/اتجاه) بنفس المكان والحجم بالضبط على فريم القص، والحركة نفسها مستمرة؛ فرق فريم أو فريمين يكسره.
     20 تبطيء الضربة: FX.ramp فوق. */
  FX.rules = { jcut: { leadFrames: [4, 12] }, lcut: { tailFrames: [12, 24] }, matchCut: { tolerancePx: 8 } };


  /* ═══ 24–50: توسعة البنك (13 أكتوبر) — نفس العقد: كل خاصية من t، الألوان من P، الكلمات العربية كاملة ═══ */
  const ss = (a, b, x) => { const k = cl((x - a) / (b - a)); return k * k * (3 - 2 * k); };
  const zoomAt = (X, f, z) => { X.translate(f[0], f[1]); X.scale(z, z); X.translate(-f[0], -f[1]); };
  // لقطة من الإطار: يرسم fn على X نفسه (فأي FX متداخل يرسم على ctx.X يطلع صح) ثم ينسخ البكسلات لكانفس جانبي. slot = اسم ثابت لكل استخدام
  const snap = (X, slot, fn) => {
    const me = FX['_' + slot] || (FX['_' + slot] = { c: document.createElement('canvas') }), c = me.c;
    if (c.width !== X.canvas.width || c.height !== X.canvas.height) { c.width = X.canvas.width; c.height = X.canvas.height; }
    X.save(); fn(X); X.restore();
    const Y = c.getContext('2d'); Y.setTransform(1, 0, 0, 1, 0, 0); Y.clearRect(0, 0, c.width, c.height); Y.drawImage(X.canvas, 0, 0); return c;
  };
  // يرسم جزء من اللقطة (بإحداثيات التصميم) لمستطيل وجهة (بإحداثيات التصميم)
  const blit = (X, c, sx, sy, sw, sh, dx, dy, dw, dh) => {
    const m = X.getTransform(); if (sw <= 0 || sh <= 0) return;
    X.save(); X.setTransform(1, 0, 0, 1, 0, 0);
    X.drawImage(c, m.a * sx + m.e, m.d * sy + m.f, m.a * sw, m.d * sh, m.a * dx + m.e, m.d * dy + m.f, m.a * dw, m.d * dh); X.restore();
  };

  /* ── و) انتقالات (A و B دوال ترسم الإطار كامل) ── */

  /* 24 غمضة لون — A يغيب بلون الخلفية ويرجع B، مع نفَس زوم خفيف. o: {s, dur=1.2, A, B, color=P.bg, hold=.4 (طول اللون بالنص)} */
  FX.dipFade = (ctx, t, o) => {
    const { X, P } = ctx, p = pr(t, o.s, o.s + (o.dur || 1.2)), cp = pick(o, 'hold', 0.4);
    const a = (1 - p) * ss(1 - cp, 0, p), b = p * ss(cp, 1, p);
    X.fillStyle = o.color || P.bg; X.fillRect(0, 0, 1080, 1920);
    if (a > 0.002) { X.save(); X.globalAlpha = a; zoomAt(X, [540, 960], 1 + 0.04 * p); o.A(X); X.restore(); }
    if (b > 0.002) { X.save(); X.globalAlpha = b; zoomAt(X, [540, 960], 1.04 - 0.04 * p); o.B(X); X.restore(); }
  };

  /* 25 كرت يغطي — B يطلع من تحت ككرت بزوايا دائرية ويغطي A، وA يرجع لورا ويغمق. o: {s, dur=.9, A, B, dir='up'|'left'} */
  FX.slideOver = (ctx, t, o) => {
    const { X, P, E } = ctx, k = E.smooth(pr(t, o.s, o.s + (o.dur || 0.9))), up = o.dir !== 'left';
    X.save(); zoomAt(X, [540, 960], 1 - 0.06 * k); X.translate(up ? 0 : 120 * k, up ? -140 * k : 0); o.A(X); X.restore();
    if (k <= 0.001) return;
    X.save(); X.globalAlpha = 0.45 * k; X.fillStyle = P.ink; X.fillRect(0, 0, 1080, 1920); X.restore();
    const off = (1 - k) * (up ? 1920 : -1080), r = 70 * (1 - k);
    X.save(); X.translate(up ? 0 : off, up ? off : 0);
    if (k < 0.999) { X.shadowColor = 'rgba(0,0,0,.35)'; X.shadowBlur = 60; X.shadowOffsetY = -10; X.fillStyle = P.bg; X.beginPath(); X.roundRect(0, 0, 1080, 1920, r); X.fill(); X.shadowColor = 'transparent'; }
    X.beginPath(); X.roundRect(0, 0, 1080, 1920, r); X.clip(); o.B(X); X.restore();
  };

  /* 26 عقرب الساعة — B ينكشف بدورة من فوق مع عقرب بلون الهوية. o: {s, dur=1, A, B, at=[540,960], hand=true} */
  FX.clockWipe = (ctx, t, o) => {
    const { X, P, E } = ctx, k = E.cubicInOut(pr(t, o.s, o.s + (o.dur || 1))), c = o.at || [540, 960], R = 2300, a0 = -Math.PI / 2, a1 = a0 + 6.2832 * k;
    o.A(X); if (k <= 0.001) return;
    X.save(); X.beginPath(); X.moveTo(c[0], c[1]); X.arc(c[0], c[1], R, a0, a1); X.closePath(); X.clip(); o.B(X); X.restore();
    if (o.hand !== false && k < 0.999) { X.save(); X.strokeStyle = o.color || P.acc; X.lineWidth = 16; X.lineCap = 'round'; X.beginPath(); X.moveTo(c[0], c[1]); X.lineTo(c[0] + Math.cos(a1) * R, c[1] + Math.sin(a1) * R); X.stroke();
      X.fillStyle = o.color || P.acc; X.beginPath(); X.arc(c[0], c[1], 26, 0, 6.283); X.fill(); X.restore(); }
  };

  /* 27 شرائح — B يطلع من شرائح طولية تعرض، من اليمين لليسار. o: {s, dur=1, A, B, count=8, soft=.5, edge=P.acc} */
  FX.slices = (ctx, t, o) => {
    const { X, P } = ctx, n = o.count || 8, sm = pick(o, 'soft', 0.5), p = pr(t, o.s, o.s + (o.dur || 1)), cw = 1080 / n;
    o.A(X); if (p <= 0) return;
    const cells = [];
    for (let i = 0; i < n; i++) { const xr = (i + 0.5) / n, q = ss(-sm, 0, xr - p * (1 + sm)), w = cw * (1 - q); if (w > 0.5) cells.push([1080 - (i + 1) * cw, w]); }
    X.save(); X.beginPath(); cells.forEach(([x, w]) => X.rect(x + cw - w, 0, w, 1920)); X.clip(); o.B(X); X.restore();
    if (o.edge !== null && p < 1) { X.fillStyle = o.edge || P.acc; cells.forEach(([x, w]) => { if (w < cw - 1) X.fillRect(x + cw - w - 5, 0, 10, 1920); }); }
  };

  /* 28 قلتش — كتل الإطار تنزاح أفقياً مع ظل لوني، ويقلب من A لـB بالنص. o: {s, dur=.5, A, B, amp=90} */
  FX.glitch = (ctx, t, o) => {
    const { X, P } = ctx, d = o.dur || 0.5, p = pr(t, o.s, o.s + d), g = Math.sin(Math.PI * p), fr = Math.floor(t * 24);
    if (g < 0.02) { (p < 0.5 ? o.A : o.B)(X); return; }
    const Sc = snap(X, 'glA', o.A), Tc = snap(X, 'glB', o.B);
    const base = p < 0.5 ? Sc : Tc, other = p < 0.5 ? Tc : Sc, amp = (o.amp || 90) * g;
    blit(X, base, 0, 0, 1080, 1920, 0, 0, 1080, 1920);
    let y = 0, j = 0;
    while (y < 1920) {
      const h = 30 + 170 * ctx.hash01(fr, j, 1), r = ctx.hash01(fr, j, 2);
      if (r < 0.55 * g) { const dx = (ctx.hash01(fr, j, 3) - 0.5) * 2 * amp, src = ctx.hash01(fr, j, 4) < 0.35 * g ? other : base;
        blit(X, src, 0, y, 1080, h, dx, y, 1080, h);
        if (r < 0.18 * g) { X.save(); X.globalAlpha = 0.5 * g; X.fillStyle = ctx.hash01(fr, j, 5) < 0.5 ? P.acc : P.ink; X.fillRect(0, y, 1080, Math.min(h, 14)); X.restore(); } }
      y += h; j++;
    }
    X.save(); X.globalAlpha = 0.28 * g; blit(X, base, 0, 0, 1080, 1920, 14 * g, 0, 1080, 1920); blit(X, base, 0, 0, 1080, 1920, -14 * g, 0, 1080, 1920); X.restore();
  };

  /* 29 قلبة — الإطار يقلب كرت بمنظور حول محور طولي، وB على ظهره. o: {s, dur=.9, A, B, bg (الأغمق من ink/bg), depth=2200} */
  FX.flip = (ctx, t, o) => {
    const { X, P, E } = ctx, k = E.cubicInOut(pr(t, o.s, o.s + (o.dur || 0.9)));
    if (k <= 0.001) { o.A(X); return; } if (k >= 0.999) { o.B(X); return; }
    const th = Math.PI * k, back = k > 0.5, ang = back ? th - Math.PI : th, D = o.depth || 2200, Sc = snap(X, 'flip', back ? o.B : o.A), S = { c: Sc }, dk = darker(P.ink, P.bg);
    X.fillStyle = o.bg || dk; X.fillRect(0, 0, 1080, 1920);
    const N = 90, push = 1 - 0.12 * Math.sin(th);
    for (let i = 0; i < N; i++) {
      const u0 = -1 + 2 * i / N, u1 = u0 + 2 / N, P0 = u => { const x = u * 540 * Math.cos(ang), z = u * 540 * Math.sin(ang) * (back ? -1 : 1), f = D / (D + z) * push; return [540 + x * f, f]; };
      const [x0, f0] = P0(u0), [x1, f1] = P0(u1), f = (f0 + f1) / 2, h = 1920 * f, w = x1 - x0;
      if (Math.abs(w) < 0.1) continue;
      blit(X, S.c, (u0 + 1) * 540, 0, 1080 / N, 1920, Math.min(x0, x1), 960 - h / 2, Math.abs(w) + 0.6, h);
    }
    const E0 = u => { const x = u * 540 * Math.cos(ang), z = u * 540 * Math.sin(ang) * (back ? -1 : 1), f = D / (D + z) * push; return [540 + x * f, 960 * f]; }, [ax, ah] = E0(-1), [bx, bh] = E0(1);
    X.save(); X.globalAlpha = 0.3 * Math.sin(th); X.fillStyle = dk; X.beginPath(); X.moveTo(ax, 960 - ah); X.lineTo(bx, 960 - bh); X.lineTo(bx, 960 + bh); X.lineTo(ax, 960 + ah); X.closePath(); X.fill(); X.restore();
  };

  /* 30 تسريب ضوء — بقع ضوء دافية (من ألوان الهوية) تعبر من اليمين ويتبدل المشهد تحتها. o: {s, dur=1.4, A, B, colors=[P.hi, P.acc]} */
  FX.lightLeak = (ctx, t, o) => {
    const { X, P } = ctx, p = pr(t, o.s, o.s + (o.dur || 1.4)), g = Math.sin(Math.PI * p), mix = ss(0.35, 0.65, p), cols = o.colors || [P.hi || P.acc, P.acc];
    if (mix < 1) o.A(X);
    if (mix > 0) { X.save(); X.globalAlpha = mix; o.B(X); X.restore(); }
    if (g < 0.01) return;
    X.save(); X.globalCompositeOperation = 'screen';
    [[0, 1.0, 900], [1, 0.75, 700], [0, 0.55, 520]].forEach(([ci, sp, rad], j) => {
      const cx = 1500 - 1900 * p * sp - j * 120, cy = 700 + 500 * j + 120 * ctx.noise1(p * 3 + j * 7, 3);
      const gr = X.createRadialGradient(cx, cy, 0, cx, cy, rad); gr.addColorStop(0, cols[ci]); gr.addColorStop(1, 'rgba(0,0,0,0)');
      X.globalAlpha = 0.65 * g; X.fillStyle = gr; X.fillRect(0, 0, 1080, 1920);
    });
    X.restore();
  };

  /* ── ز) كاميرا (o.draw = (Y) => {...}) ── */

  /* 31 كاميرا باليد — اهتزاز ناعم مستمر (wiggle) كأنها كاميرا محمولة. o: {s=0, draw, amp=10, freq=.7, rot=.004, zoom=1.04, fade=.4, e (نهاية اختيارية)} */
  FX.handheld = (ctx, t, o) => {
    const { X } = ctx, s = o.s || 0, env = ss(s, s + pick(o, 'fade', 0.4), t) * (o.e != null ? 1 - ss(o.e - 0.4, o.e, t) : 1), f = o.freq || 0.7, A = pick(o, 'amp', 10) * env;
    const n = (sd) => ctx.noise1(t * f, sd) + 0.5 * ctx.noise1(t * f * 2.1, sd + 10);
    X.save(); X.translate(540 + A * n(1), 960 + A * n(2)); X.rotate(pick(o, 'rot', 0.004) * env * n(3)); const z = 1 + (pick(o, 'zoom', 1.04) - 1) * env; X.scale(z, z); X.translate(-540, -960);
    o.draw(X); X.restore();
  };

  /* 32 كين بيرنز — زوم وتحريك بطيء من نقطة لنقطة. o: {s, dur=4, from=[cx,cy,zoom], to=[cx,cy,zoom], draw, clamp=true (المركز ينحصر فما يبين طرف فاضي)} */
  FX.kenBurns = (ctx, t, o) => {
    const { X, at } = ctx, k = at(t, o.s, o.s + (o.dur || 4), 'sineInOut'), a = o.from || [580, 920, 1.08], b = o.to || [480, 1010, 1.2];
    const z = lerp(a[2], b[2], k), cv = (v, half) => (o.clamp === false || z < 1 ? v : cl(v, half / z, (half * 2) - half / z));   // ما يطلع طرف فاضي
    const cx = cv(lerp(a[0], b[0], k), 540), cy = cv(lerp(a[1], b[1], k), 960);
    X.save(); X.translate(540, 960); X.scale(z, z); X.translate(-cx, -cy); o.draw(X); X.restore();
  };

  /* 33 زوم الضربة — قفزة زوم سريعة بلحظة الكلمة ترتد وتثبت (inertial bounce)، وترجع لو o.back. o: {s, to=1.22, focus=[540,800], back (وقت الرجوع), draw} */
  FX.snapZoom = (ctx, t, o) => {
    const { X, E } = ctx, to = o.to || 1.22, dt = t - o.s - 0.1;
    let k = E.quartOut(pr(t, o.s, o.s + 0.1));
    if (dt > 0) k = 1 + 0.12 * Math.sin(2.2 * dt * 6.2832) / Math.exp(7 * dt);
    if (o.back != null) k *= 1 - E.expoInOut(pr(t, o.back, o.back + 0.35));
    X.save(); zoomAt(X, o.focus || [540, 800], 1 + (to - 1) * k); o.draw(X); X.restore();
  };

  /* 34 رجّة — رجّة كاميرا بضجيج تخف وتختفي (magnitude/roughness). o: {s, mag=28, rough=14, fadeIn=.05, fadeOut=.7, draw} */
  FX.shake = (ctx, t, o) => {
    const { X } = ctx, fi = pick(o, 'fadeIn', 0.05), fo = pick(o, 'fadeOut', 0.7), env = t < o.s ? 0 : (t < o.s + fi ? (t - o.s) / fi : Math.max(0, 1 - (t - o.s - fi) / fo) ** 2);
    const m = (o.mag || 28) * env, r = o.rough || 14;
    X.save(); X.translate(540 + m * ctx.noise1(t * r, 11), 960 + m * ctx.noise1(t * r, 12)); X.rotate(0.0016 * m * ctx.noise1(t * r, 13));
    const z = 1 + m / 500; X.scale(z, z); X.translate(-540, -960); o.draw(X); X.restore();
  };

  /* 35 تحويل الفوكس — الحدّة تنتقل من الطبقة القريبة للبعيدة (أو العكس). o: {s, dur=1, back:(Y)=>{}, front:(Y)=>{}, max=14, to='back'|'front'} */
  FX.rackFocus = (ctx, t, o) => {
    const { X, at } = ctx, k0 = at(t, o.s, o.s + (o.dur || 1), 'sineInOut'), k = o.to === 'front' ? 1 - k0 : k0, mx = o.max || 14;
    const lay = (fn, b, z) => { X.save(); if (b > 0.3) X.filter = `blur(${b.toFixed(1)}px)`; zoomAt(X, [540, 960], z); fn(X); X.restore(); };
    lay(o.back, mx * (1 - k), 1 + 0.02 * k);
    lay(o.front, mx * k, 1);
  };

  /* 36 بارالاكس — طبقات تتحرك بسرعات مختلفة (القريبة أسرع) فيبين عمق. o: {s, dur=2.5, dist=[-260,0], zoom=1.06, layers:[{draw, depth 0..1}]} */
  FX.parallax = (ctx, t, o) => {
    const { X, at } = ctx, k = at(t, o.s, o.s + (o.dur || 2.5), 'sineInOut'), d = o.dist || [-260, 0], zm = o.zoom || 1.06;
    o.layers.forEach(L => { const dp = L.depth == null ? 0.5 : L.depth, z = 1 + (zm - 1) * dp * k;
      X.save(); X.translate(d[0] * dp * k, d[1] * dp * k); zoomAt(X, [540, 960], z); L.draw(X); X.restore(); });
  };

  /* 37 دولي زوم (فيرتيقو) — الشخص ثابت الحجم والخلفية تنفتح أو تنضم وراه. o: {s, dur=2, back, front, amount=.35, dir='out'|'in', focus=[540,960]} */
  FX.dollyZoom = (ctx, t, o) => {
    const { X, at } = ctx, k = at(t, o.s, o.s + (o.dur || 2), 'cubicInOut'), A = pick(o, 'amount', 0.35), f = o.focus || [540, 960];
    const zb = o.dir === 'in' ? 1 + A * k : 1 + A * (1 - k);
    X.save(); zoomAt(X, f, zb); o.back(X); X.restore();
    X.save(); zoomAt(X, f, 1 + 0.02 * k); o.front(X); X.restore();
  };

  /* ── ح) حركات كلمات ── */

  /* 38 كشف بالقراءة — الجملة باهتة وكل كلمة تصحى (من غباش وميلة) بتوقيتها. o: {text|line, s, step=.32, x=540, y=880, size=120, dim=.16, accent:[i]} */
  FX.scrollReveal = (ctx, t, o) => {
    const { X, P, at } = ctx, size = o.size || 120, step = pick(o, 'step', 0.32), text = o.text || ctx.lineSpan(o.line).text;
    const { B } = boxesOf(ctx, text, pick(o, 'x', 540), pick(o, 'y', 880), { size, maxWidth: o.maxWidth, lineHeight: 1.3 });
    const intro = at(t, (o.line != null ? ctx.lineSpan(o.line).s : o.s) - 0.5, (o.line != null ? ctx.lineSpan(o.line).s : o.s) - 0.1, 'cubicOut');
    B.forEach((b, i) => {
      const t0 = wt(ctx, o, i, step), k = at(t, t0 - 0.08, t0 + 0.32, 'cubicOut'), a = intro * lerp(pick(o, 'dim', 0.16), 1, k), bl = 4 * (1 - k);
      if (a <= 0.003) return;
      X.save(); X.globalAlpha = a; if (bl > 0.3) X.filter = `blur(${bl.toFixed(1)}px)`;
      X.translate(b.x + b.w, b.cy); X.rotate(0.05 * (1 - k)); X.translate(-(b.x + b.w), -b.cy);
      ctx.text(X, b.text, b.x + b.w, b.base, { family: 'display', size, align: 'right', color: (o.accent || []).includes(i) && k > 0.5 ? P.acc : (o.color || P.ink) }); X.restore();
    });
  };

  /* 39 كلمات تطيح — كل كلمة تطيح من فوق وتنط وتستقر (bounceInDown). o: {text, s, x=540, y=880, size=170, stagger=.14, out (وقت الطيحة لتحت), accent:[i]} */
  const BID = [[0, -1500, 3], [0.6, 25, 0.9], [0.75, -10, 0.95], [0.9, 5, 0.985], [1, 0, 1]];
  FX.wordDrop = (ctx, t, o) => {
    const { X, P, E, at } = ctx, size = o.size || 170, st = pick(o, 'stagger', 0.14);
    const L = ctx.text.layout(X, o.text, { family: 'display', size, maxWidth: o.maxWidth || 900, lineHeight: 1.1 });
    ctx.text.drawLayout(X, L, pick(o, 'x', 540), pick(o, 'y', 880), { perWord: (i) => {
      const p = pr(t, o.s + i * st, o.s + i * st + 0.9); if (p <= 0) return { skip: true };
      let j = 0; while (j < BID.length - 2 && p > BID[j + 1][0]) j++;
      const [p0, y0, s0] = BID[j], [p1, y1, s1] = BID[j + 1], q = E.cubicOut(cl((p - p0) / (p1 - p0)));
      const ko = o.out ? at(t, o.out + i * 0.06, o.out + 0.5 + i * 0.06, 'cubicIn') : 0;
      return { dy: lerp(y0, y1, q) + ko * 1300, scale: 1, scaleY: lerp(s0, s1, q), alpha: Math.min(1, p / 0.6) * (1 - ko), color: (o.accent || []).includes(i) ? P.acc : (o.color || P.ink) };
    } });
  };

  /* 40 فرقعة مطاطية — كلمة تفرقع وتتمطط (rubberBand) مع خطوط ضربة. o: {text, s, x=540, y=960, size=260, color=P.acc, burst=true} */
  const RB = [[0, 1, 1], [0.3, 1.25, 0.75], [0.4, 0.75, 1.25], [0.5, 1.15, 0.85], [0.65, 0.95, 1.05], [0.75, 1.05, 0.95], [1, 1, 1]];
  FX.rubberPop = (ctx, t, o) => {
    const { X, P, at } = ctx, size = o.size || 260, x = pick(o, 'x', 540), y = pick(o, 'y', 960), pop = at(t, o.s, o.s + 0.2, 'backOut');
    if (pop <= ON) return;
    const p = pr(t, o.s + 0.2, o.s + 1.0); let j = 0; while (j < RB.length - 2 && p > RB[j + 1][0]) j++;
    const q = ss(0, 1, cl((p - RB[j][0]) / (RB[j + 1][0] - RB[j][0]))), sx = lerp(RB[j][1], RB[j + 1][1], q), sy = lerp(RB[j][2], RB[j + 1][2], q), cy = y - size * 0.35;
    if (o.burst !== false) { const b = at(t, o.s + 0.12, o.s + 0.6, 'expoOut'), fade = 1 - at(t, o.s + 0.45, o.s + 0.8);
      if (b > 0 && fade > 0) { X.save(); X.strokeStyle = o.burstColor || P.ink; X.lineWidth = 12; X.lineCap = 'round'; X.globalAlpha = fade;
        for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.39, r0 = size * 0.9 + 60 * b, r1 = r0 + 90 * b * fade;
          X.beginPath(); X.moveTo(x + Math.cos(a) * r0 * 1.5, cy + Math.sin(a) * r0 * 0.75); X.lineTo(x + Math.cos(a) * r1 * 1.5, cy + Math.sin(a) * r1 * 0.75); X.stroke(); }
        X.restore(); } }
    X.save(); X.translate(x, cy); X.scale(pop * sx, pop * sy); X.translate(-x, -cy);
    ctx.text(X, o.text, x, y, { family: 'display', size, color: o.color || P.acc, maxWidth: 940 }); X.restore();
  };

  /* 41 خط يرتسم ويتعبّى — حدود الكلمة ترتسم ثم تتعبّى من تحت لفوق بموجة. o: {text, s, x=540, y=1000, size=260, draw=1.1, fill=.8, color=P.acc, line=P.ink} */
  FX.strokeFill = (ctx, t, o) => {
    const { X, P, at } = ctx, size = o.size || 260, x = pick(o, 'x', 540), y = pick(o, 'y', 1000), dr = pick(o, 'draw', 1.1), D = size * 7;
    const kd = at(t, o.s, o.s + dr, 'cubicInOut'), kf = at(t, o.s + dr * 0.8, o.s + dr * 0.8 + pick(o, 'fill', 0.8), 'cubicInOut');
    if (kd <= 0) return;
    const sty = { family: 'display', size, maxWidth: 960 };
    if (kf > 0) { const top = y + size * 0.3 - (size * 1.45) * kf, amp = 14 * Math.sin(Math.PI * kf);
      X.save(); X.beginPath(); X.moveTo(0, 1920); X.lineTo(0, top);
      for (let i = 0; i <= 24; i++) X.lineTo(i * 45, top + amp * Math.sin(i * 0.7 + t * 9));
      X.lineTo(1080, 1920); X.closePath(); X.clip(); ctx.text(X, o.text, x, y, Object.assign({ color: o.color || P.acc }, sty)); X.restore(); }
    X.save(); X.setLineDash([D * kd, D]); ctx.text(X, o.text, x, y, Object.assign({ color: null, stroke: { width: size * 0.028, color: o.line || P.ink } }, sty)); X.restore();
  };

  /* 42 ضد — كلمتين يدخلون من الجهتين (backIn) ويتواجهون، وعلامة × بالنص؛ واختياري وحدة تفوز. o: {a, b, s, y=960, size=190, win (0|1), winAt} */
  FX.versus = (ctx, t, o) => {
    const { X, P, at } = ctx, size = o.size || 190, y = pick(o, 'y', 960);
    const side = (txt, i) => {
      const p = pr(t, o.s + i * 0.15, o.s + i * 0.15 + 0.75); if (p <= 0) return;
      const m = ctx.E.cubicOut(cl(p / 0.8)), s = p < 0.8 ? 0.7 : lerp(0.7, 1, at(p, 0.8, 1, 'backOut'));
      const lose = o.win != null && o.win !== i ? at(t, o.winAt || o.s + 1.6, (o.winAt || o.s + 1.6) + 0.4) : 0, win = o.win === i ? at(t, o.winAt || o.s + 1.6, (o.winAt || o.s + 1.6) + 0.4, 'backOut') : 0;
      const yy = y + (i ? 1 : -1) * size * 0.95, dx = (i ? -1 : 1) * 1300 * (1 - m);
      X.save(); X.globalAlpha = (p < 0.8 ? 0.7 : 1) * (1 - 0.6 * lose); X.translate(540 + dx, yy - size * 0.35); const sc = s * (1 + 0.12 * win); X.scale(sc, sc); X.translate(-540, -(yy - size * 0.35));
      ctx.text(X, txt, 540, yy, { family: 'display', size, color: lose > 0.5 ? P.mut : (i ? P.acc : (o.color || P.ink)), maxWidth: 900 });
      if (lose > 0) { X.font = ctx.font('display', 400, size); const w = Math.min(900, X.measureText(txt).width); X.strokeStyle = P.ink; X.lineWidth = 12; X.lineCap = 'round'; X.beginPath(); X.moveTo(540 + w / 2 + 20, yy - size * 0.3); X.lineTo(540 + w / 2 + 20 - (w + 40) * lose, yy - size * 0.3); X.stroke(); }
      X.restore();
    };
    side(o.a, 0); side(o.b, 1);
    const k = at(t, o.s + 0.7, o.s + 1.0, 'backOut');
    if (k > ON) { X.save(); X.translate(540, y - size * 0.35); X.scale(k, k); X.rotate((1 - k) * 1.5); X.fillStyle = P.ink; X.beginPath(); X.arc(0, 0, 70, 0, 6.283); X.fill();
      X.strokeStyle = P.bg; X.lineWidth = 14; X.lineCap = 'round'; X.beginPath(); X.moveTo(-26, -26); X.lineTo(26, 26); X.moveTo(26, -26); X.lineTo(-26, 26); X.stroke(); X.restore(); }
  };

  /* 43 مسار الكلمات — الكلمات منثورة على مسار والكاميرا تمشي من كلمة لكلمة بلقطة وحدة. o: {words[], s, every=.8, size=150, gapY=480, swing=200, at:[t...] (توقيت كل كلمة، اختياري)} */
  FX.wordPath = (ctx, t, o) => {
    const { X, P, E, at } = ctx, W = o.words, n = W.length, every = o.every || 0.8, size = o.size || 150, gy = o.gapY || 480, sw = pick(o, 'swing', 200);
    const T = i => (o.at ? o.at[i] : o.s + i * every), pos = i => [540 + (i % 2 ? -sw : sw) * (i ? 1 : 0.3), 960 + i * gy];
    let cur = 0; for (let i = 0; i < n; i++) if (t >= T(i)) cur = i;
    const m = cur > 0 ? E.expoInOut(pr(t, T(cur), T(cur) + 0.5)) : 1, a = pos(Math.max(0, cur - 1)), b = pos(cur), cam = [lerp(a[0], b[0], m), lerp(a[1], b[1], m)];
    const intro = at(t, o.s - 0.4, o.s + 0.2, 'cubicOut');
    X.save(); X.translate(540 - cam[0], 960 - cam[1]);
    const pts = W.map((_, i) => [pos(i)[0], pos(i)[1] + size * 0.45]);
    if (n > 1) { X.save(); X.globalAlpha = 0.3 * intro; X.setLineDash([4, 26]); ctx.drawPath(X, pts, 1, { width: 8, color: P.mut, cap: 'round' }); X.restore();
      const kk = cur > 0 ? (cur - 1 + m) / (n - 1) : 0; if (kk > 0) ctx.drawPath(X, pts, kk, { width: 10, color: P.acc, cap: 'round' }); }
    W.forEach((w, i) => { const pp = pos(i), on = i < cur ? 1 : i === cur ? (cur ? m : 1) : 0, al = intro * (i <= cur ? lerp(0.3, 1, i === cur ? on : 0.7) : 0.2);
      ctx.text(X, w, pp[0], pp[1], { family: 'display', size: size * (1 + 0.12 * (i === cur ? on : 0)), color: i === cur ? (o.color || P.ink) : P.mut, alpha: al, maxWidth: 800 });
      if (i === cur && on > 0.05) { X.fillStyle = P.acc; X.beginPath(); X.arc(pp[0], pp[1] + size * 0.45, 16 * on, 0, 6.283); X.fill(); } });
    X.restore();
  };

  /* ── ط) كروت وطبقات ── */

  /* 44 اسم وتعريف — شريط بلون الهوية ينمو، ويطلع منه كرت الاسم ثم سطر التعريف (يمين، داخل المنطقة الآمنة). o: {name, title, s, out, y=1380, x=920 (حافة اليمين)} */
  FX.lowerThird = (ctx, t, o) => {
    const { X, P, at } = ctx, y = pick(o, 'y', 1380), xr = pick(o, 'x', 920);
    const bar = at(t, o.s, o.s + 0.35, 'expoOut'), box = at(t, o.s + 0.25, o.s + 0.8, 'expoOut'), sub = at(t, o.s + 0.55, o.s + 1.05, 'expoOut');
    const out = o.out ? at(t, o.out, o.out + 0.5, 'expoIn') : 0; if (bar <= 0 || out >= 1) return;
    X.font = ctx.font('display', 400, 84); const nw = Math.min(700, X.measureText(o.name).width) + 70; X.font = ctx.font('body', 700, 44); const tw = o.title ? Math.min(700, X.measureText(o.title).width) + 50 : 0;
    const k1 = box * (1 - out), k2 = sub * (1 - out);
    X.save(); X.fillStyle = P.acc; X.fillRect(xr - 14, y - 70 + 150 * (1 - bar) * 0.5 + 150 * out * 0.5, 14, 150 * bar * (1 - out) + (o.title ? 80 * bar * (1 - out) : 0)); X.restore();
    if (k1 > 0) { X.save(); X.beginPath(); X.rect(xr - 14 - nw * k1, y - 80, nw * k1, 120); X.clip(); X.fillStyle = P.ink; X.fillRect(xr - 14 - nw, y - 70, nw, 105);
      ctx.text(X, o.name, xr - 44 + 30 * (1 - k1), y + 12, { family: 'display', size: 84, align: 'right', color: P.bg, maxWidth: 700 }); X.restore(); }
    if (o.title && k2 > 0) { X.save(); X.beginPath(); X.rect(xr - 14 - tw * k2, y + 35, tw * k2, 90); X.clip(); X.fillStyle = P.bg; X.fillRect(xr - 14 - tw, y + 35, tw, 75);
      ctx.text(X, o.title, xr - 39, y + 88, { family: 'body', weight: 700, size: 44, align: 'right', color: P.ink, maxWidth: 700 }); X.restore(); }
  };

  /* 45 قائمة صح — كل نقطة دايرة تتعبّى وصح يرتسم، والخط بين النقاط يتقدم (Stepper). o: {items[], s, every=.8, x=880 (مركز الدواير), y=620, gap=170, size=64, at:[t...]} */
  FX.checklist = (ctx, t, o) => {
    const { X, P, at } = ctx, N = o.items, every = o.every || 0.8, x = pick(o, 'x', 880), y0 = pick(o, 'y', 620), gap = o.gap || 170, size = o.size || 64, R = 42;
    const T = i => (o.at ? o.at[i] : o.s + i * every), intro = at(t, o.s - 0.5, o.s, 'cubicOut');
    for (let i = 0; i < N.length - 1; i++) { const k = at(t, T(i) + 0.2, T(i + 1), 'cubicInOut'), ya = y0 + i * gap + R, yb = y0 + (i + 1) * gap - R;
      X.fillStyle = 'rgba(128,128,128,.25)'; X.globalAlpha = intro; X.fillRect(x - 3, ya, 6, yb - ya); X.globalAlpha = 1; if (k > 0) { X.fillStyle = P.acc; X.fillRect(x - 3, ya, 6, (yb - ya) * k); } }
    N.forEach((it, i) => {
      const yy = y0 + i * gap, k = at(t, T(i), T(i) + 0.3, 'backOut'), ck = at(t, T(i) + 0.15, T(i) + 0.45, 'cubicOut'), tx = at(t, T(i) + 0.05, T(i) + 0.5, 'expoOut');
      X.save(); X.globalAlpha = intro; X.strokeStyle = P.mut; X.lineWidth = 6; X.beginPath(); X.arc(x, yy, R, 0, 6.283); X.stroke(); X.restore();
      if (k > ON) { X.save(); X.translate(x, yy); X.scale(k, k); X.fillStyle = P.acc; X.beginPath(); X.arc(0, 0, R + 3, 0, 6.283); X.fill(); X.restore();
        if (ck > 0) ctx.drawPath(X, [[x - 18, yy + 2], [x - 5, yy + 15], [x + 19, yy - 13]], ck, { width: 9, color: P.onAcc || '#fff', cap: 'round', smooth: false }); }
      ctx.text(X, it, x - 75 + 40 * (1 - tx), yy + size * 0.35, { family: 'body', weight: 700, size, align: 'right', color: tx > 0.05 ? P.ink : P.mut, alpha: intro * lerp(0.35, 1, tx), maxWidth: 720 });
    });
  };

  /* 46 بطاقة سعر — بطاقة تتأرجح، السعر القديم ينشطب، والجديد يعد لتحت لين يوقف. o: {old, now, s, unit='د.ك', y=960, label} */
  FX.priceTag = (ctx, t, o) => {
    const { X, P, at, E } = ctx, y = pick(o, 'y', 960), sp = E.spring({ stiffness: 120, damping: 9 }), dt = Math.max(0, t - o.s);
    if (t < o.s) return;
    const ang = -0.5 * (1 - Math.min(1.2, sp(dt))), drop = at(t, o.s, o.s + 0.35, 'backOut');
    const strike = at(t, o.s + 0.7, o.s + 1.0, 'cubicInOut'), tick = at(t, o.s + 1.0, o.s + 2.1, 'expoOut'), oldV = +o.old, nowV = +o.now;
    const v = Math.round(lerp(oldV, nowV, tick)), unit = o.unit === undefined ? 'د.ك' : o.unit;
    X.save(); X.translate(540, y - 330); X.rotate(ang); X.translate(0, -300 * (1 - drop));
    X.strokeStyle = P.mut; X.lineWidth = 6; X.beginPath(); X.moveTo(0, -200); X.lineTo(0, 0); X.stroke();
    X.shadowColor = 'rgba(0,0,0,.18)'; X.shadowBlur = 40; X.shadowOffsetY = 16; X.fillStyle = P.ink; X.beginPath(); X.roundRect(-330, 0, 660, 600, 60); X.fill(); X.shadowColor = 'transparent';
    X.fillStyle = P.bg; X.beginPath(); X.arc(0, 60, 24, 0, 6.283); X.fill();
    X.font = ctx.font('num', 800, 96); const ow = X.measureText(String(o.old)).width;
    ctx.text(X, String(o.old), 0, 220, { family: 'num', weight: 800, size: 96, color: P.mut, dir: 'ltr' });
    if (strike > 0) { X.strokeStyle = P.acc; X.lineWidth = 12; X.lineCap = 'round'; X.beginPath(); X.moveTo(-ow / 2 - 20, 186); X.lineTo(-ow / 2 - 20 + (ow + 40) * strike, 186 - 30 * strike); X.stroke(); }
    const pop = 1 + 0.08 * Math.sin(Math.PI * at(t, o.s + 2.0, o.s + 2.3));
    X.save(); X.translate(0, 390); X.scale(pop, pop); ctx.text(X, ctx.num(v), unit ? 60 : 0, 0, { family: 'num', weight: 900, size: 190, color: P.acc, dir: 'ltr', maxWidth: 440 });
    if (unit) { X.font = ctx.font('num', 900, 190); const vw = Math.min(440, X.measureText(ctx.num(v)).width); ctx.text(X, unit, 60 - vw / 2 - 24, 0, { family: 'body', weight: 700, size: 64, align: 'right', color: P.bg }); }
    X.restore();
    if (o.label) ctx.text(X, o.label, 0, 530, { family: 'body', weight: 700, size: 48, color: P.bg, alpha: at(t, o.s + 2.0, o.s + 2.4), maxWidth: 580 });
    X.restore();
  };

  /* 47 زر ينبض — زر بلون الهوية بحلقات نبض، ونقرة إصبع تضغطه. o: {text, s, y=1300, period=1.4, tap (وقت النقرة), w} */
  FX.ctaPulse = (ctx, t, o) => {
    const { X, P, at } = ctx, y = pick(o, 'y', 1300), per = o.period || 1.4, k = at(t, o.s, o.s + 0.4, 'backOut'); if (k <= ON) return;
    X.font = ctx.font('body', 700, 66); const w = o.w || Math.min(800, X.measureText(o.text).width + 160), h = 150;
    const tap = o.tap != null ? o.tap : o.s + 2.2, press = 1 - 0.07 * Math.sin(Math.PI * pr(t, tap - 0.05, tap + 0.2));
    if (t > o.s + 0.4) for (let j = 0; j < 2; j++) { const ph = ((((t - o.s - 0.4) / per) - j * 0.5) % 1 + 1) % 1; if (t - o.s - 0.4 < j * per * 0.5) continue; const g = 1 + 0.35 * ph;
      X.save(); X.globalAlpha = 0.45 * (1 - ph); X.strokeStyle = P.acc; X.lineWidth = 8; X.beginPath(); X.roundRect(540 - w * g / 2, y - h * g / 2 - h * 0.1, w * g, h * g, h * g / 2); X.stroke(); X.restore(); }
    const rip = pr(t, tap, tap + 0.6);
    X.save(); X.translate(540, y); X.scale(k * press, k * press); X.fillStyle = P.acc; X.beginPath(); X.roundRect(-w / 2, -h / 2 - h * 0.1, w, h, h / 2); X.fill();
    if (rip > 0 && rip < 1) { X.save(); X.beginPath(); X.roundRect(-w / 2, -h / 2 - h * 0.1, w, h, h / 2); X.clip(); X.globalAlpha = 0.35 * (1 - rip); X.fillStyle = P.bg; X.beginPath(); X.arc(w * 0.18, 10, w * rip, 0, 6.283); X.fill(); X.restore(); }
    ctx.text(X, o.text, 0, 8, { family: 'body', weight: 700, size: 66, color: P.onAcc || '#fff', maxWidth: w - 80 }); X.restore();
    const fin = at(t, tap - 0.6, tap - 0.05, 'cubicOut'), fout = at(t, tap + 0.35, tap + 0.8, 'cubicIn');
    if (fin > 0 && fout < 1 && o.tap !== null) { const fx = 540 + w * 0.18 + 160 * (1 - fin) + 120 * fout, fy = y + 10 + 260 * (1 - fin) + 200 * fout;
      X.save(); X.globalAlpha = (1 - fout); X.fillStyle = P.ink; X.strokeStyle = P.bg; X.lineWidth = 8; X.beginPath(); X.arc(fx, fy, 38 * (t > tap && t < tap + 0.2 ? 0.85 : 1), 0, 6.283); X.fill(); X.stroke(); X.restore(); }
  };

  /* 48 قبل وبعد — خط فاصل يمشي من اليمين ويكشف B، ويتمرجح مثل سلايدر المقارنة. o: {s, A, B, labels=['قبل','بعد'], to=540, sweep=true} */
  FX.compare = (ctx, t, o) => {
    const { X, P, at, E } = ctx, k = at(t, o.s, o.s + 0.9, 'cubicInOut'), to = pick(o, 'to', 540);
    let d = lerp(1080, to, k); if (o.sweep !== false) d += -150 * Math.sin(Math.PI * 2 * at(t, o.s + 1.0, o.s + 2.6, 'sineInOut')) * (1 - at(t, o.s + 2.4, o.s + 2.8));
    o.A(X); if (k <= 0) return;
    X.save(); X.beginPath(); X.rect(d, 0, 1080 - d + 1, 1920); X.clip(); o.B(X); X.restore();
    X.fillStyle = P.bg; X.fillRect(d - 5, 0, 10, 1920);
    X.save(); X.translate(d, 960); X.fillStyle = P.bg; X.beginPath(); X.arc(0, 0, 54, 0, 6.283); X.fill(); X.strokeStyle = P.ink; X.lineWidth = 7; X.lineCap = 'round'; X.lineJoin = 'round';
    X.beginPath(); X.moveTo(-14, -16); X.lineTo(-28, 0); X.lineTo(-14, 16); X.moveTo(14, -16); X.lineTo(28, 0); X.lineTo(14, 16); X.stroke(); X.restore();
    const lb = o.labels || ['قبل', 'بعد'], la = at(t, o.s + 0.6, o.s + 1.0, 'expoOut');
    const chip = (s, x, bg, fg) => { X.font = ctx.font('body', 700, 46); const w = X.measureText(s).width + 60; X.save(); X.globalAlpha = la; X.fillStyle = bg; X.beginPath(); X.roundRect(x - w / 2, 230, w, 86, 43); X.fill(); X.restore(); ctx.text(X, s, x, 289, { family: 'body', weight: 700, size: 46, color: fg, alpha: la }); };
    if (d > 200) chip(lb[0], Math.min(d / 2, 300), P.ink, P.bg); if (d < 880) chip(lb[1], Math.max((1080 + d) / 2, 780), P.acc, P.onAcc || '#fff');
  };

  /* 49 حلقة نسبة — حلقة تتعبّى للنسبة والرقم يعد بنصها، وتحتها التعريف. o: {value=73, s, dur=1.6, y=900, r=230, label, suffix='%'} */
  FX.ringStat = (ctx, t, o) => {
    const { X, P, at } = ctx, y = pick(o, 'y', 900), r = o.r || 230, v = o.value == null ? 73 : +o.value, k = at(t, o.s, o.s + (o.dur || 1.6), 'cubicOut'), intro = at(t, o.s - 0.3, o.s + 0.2, 'backOut');
    if (intro <= ON) return;
    const a0 = -Math.PI / 2, gap = 0.12, pct = (v / 100) * k, ae = a0 + 6.2832 * pct;
    X.save(); X.translate(540, y); X.scale(intro, intro); X.lineCap = 'round'; X.lineWidth = 46;
    if (pct < 0.97) { X.strokeStyle = 'rgba(128,128,128,.22)'; X.beginPath(); X.arc(0, 0, r, ae + (pct > 0.005 ? gap : 0), a0 + 6.2832 - (pct > 0.005 ? gap : 0)); X.stroke(); }
    if (pct > 0.005) { X.strokeStyle = o.color || P.acc; X.beginPath(); X.arc(0, 0, r, a0, ae); X.stroke(); }
    const suf = o.suffix === undefined ? '%' : o.suffix;
    ctx.text(X, ctx.num(Math.round(v * k)) + suf, 0, 52, { family: 'num', weight: 900, size: 150, color: P.ink, dir: 'ltr' }); X.restore();
    if (o.label) { const a = at(t, o.s + 0.8, o.s + 1.3, 'expoOut'); ctx.text(X, o.label, 540, y + r + 150 + 30 * (1 - a), { family: 'body', weight: 700, size: 62, color: P.ink, alpha: a, maxWidth: 900 }); }
  };

  /* 50 أعمدة تكبر — أعمدة تطلع من خط الأساس بالتتابع (أول عنصر يمين) وأرقامها تعد، وعمود مميز بلون الهوية. o: {data:[[اسم, رقم]], s, hi (رقم العمود), y0=1320, h=640, suffix=''} */
  FX.barChart = (ctx, t, o) => {
    const { X, P, at } = ctx, D = o.data, n = D.length, y0 = pick(o, 'y0', 1320), H = o.h || 640, x0 = 140, x1 = 940, slot = (x1 - x0) / n, bw = slot * 0.62;
    const mx = Math.max(...D.map(d => +d[1])), base = at(t, o.s - 0.4, o.s, 'cubicOut');
    X.save(); X.globalAlpha = base; X.fillStyle = P.ink; X.fillRect(x0 - 20, y0, (x1 - x0 + 40) * base, 6); X.restore();
    D.forEach(([lab, val], i) => {
      const k = at(t, o.s + i * 0.15, o.s + i * 0.15 + 1.0, 'quartOut'), cx = x1 - slot * (i + 0.5), bh = H * (+val / mx) * k, hi = i === o.hi;
      if (k > 0) { X.fillStyle = hi ? P.acc : (o.color || P.ink); X.globalAlpha = hi || o.hi == null ? 1 : 0.35 + 0.65 * (1 - at(t, o.s + n * 0.15 + 0.9, o.s + n * 0.15 + 1.3)) ; X.beginPath(); X.roundRect(cx - bw / 2, y0 - bh, bw, bh, [18, 18, 0, 0]); X.fill(); X.globalAlpha = 1;
        ctx.text(X, ctx.num(Math.round(+val * k)) + (o.suffix || ''), cx, y0 - bh - 26, { family: 'num', weight: 800, size: hi ? 64 : 52, color: hi ? P.acc : P.ink, dir: 'ltr' }); }
      ctx.text(X, lab, cx, y0 + 76, { family: 'body', weight: 700, size: 44, color: hi ? P.acc : P.mut, alpha: base, maxWidth: slot - 10 });
    });
  };


  /* ═══ 51–61: توسعة المتحدث المقصوص (16 أكتوبر) — نفس العقد ═══
     o.person(Y) يرسم المتحدث مقصوص بخلفية شفافة (الإطار كامل 1080×1920، بنفس مكانه بالفيديو).
       بريل الكلام: person: MV.person (ماك بس — القصّ من 11_behind_text.js <work> person <من-إلى>). مرّره كما هو (لا تلفّه بدالة): FX يسأل MV.person.ok().
     o.video(Y) يرسم الفيديو كامل (MV.video). بلا قصّ كل حركة ترجع لبديل: الفيديو داخل كرت/صورة، والحركة تمشي. */
  const hasP = o => typeof o.person === 'function' && (typeof o.person.ok === 'function' ? !!o.person.ok() : true);
  const offC = (X, slot) => {
    const me = FX['_' + slot] || (FX['_' + slot] = { c: document.createElement('canvas') }), c = me.c;
    if (c.width !== X.canvas.width || c.height !== X.canvas.height) { c.width = X.canvas.width; c.height = X.canvas.height; }
    const Y = c.getContext('2d'); Y.setTransform(1, 0, 0, 1, 0, 0); Y.globalAlpha = 1; Y.globalCompositeOperation = 'source-over'; Y.filter = 'none';
    Y.clearRect(0, 0, c.width, c.height); Y.setTransform(X.getTransform()); return { c, Y };
  };
  const putC = (X, c, a) => { X.save(); X.setTransform(1, 0, 0, 1, 0, 0); if (a != null) X.globalAlpha *= a; X.drawImage(c, 0, 0); X.restore(); };
  // حدود جسم المتحدث (بإحداثيات التصميم) من نسخة مصغّرة 108×192
  const pbox = (o, pl) => {
    const me = FX._pb || (FX._pb = { c: document.createElement('canvas') }), c = me.c; c.width = 108; c.height = 192;
    const Y = me.Y || (me.Y = c.getContext('2d', { willReadFrequently: true })); Y.setTransform(0.1, 0, 0, 0.1, 0, 0);
    if (pl) placeP(Y, pl); o.person(Y); const d = Y.getImageData(0, 0, 108, 192).data; let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
    for (let y = 0; y < 192; y++) for (let x = 0; x < 108; x++) if (d[(y * 108 + x) * 4 + 3] > 110) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    return x1 < 0 ? null : { x0: x0 * 10, y0: y0 * 10, x1: x1 * 10 + 10, y1: y1 * 10 + 10, cx: (x0 + x1 + 1) * 5 };
  };
  // مكان المتحدث الجديد: يكبر/يصغر حول أسفل الشاشة (540,1920) ثم يتزحزح. pl: {x, y, s, r}
  const placeP = (Y, pl) => { Y.translate(540 + (pl.x || 0), 1920 + (pl.y || 0)); if (pl.r) Y.rotate(pl.r); const s = pl.s == null ? 1 : pl.s; Y.scale(s, s); Y.translate(-540, -1920); };
  const lerpPl = (b, k) => ({ x: (b.x || 0) * k, y: (b.y || 0) * k, s: lerp(1, b.s == null ? 1 : b.s, k), r: (b.r || 0) * k });
  // الفيديو داخل مستطيل R (قصّ cover، الوجه على ثلث الطول فوق)
  const vidIn = (X, o, R, rad) => {
    X.save(); X.beginPath(); X.roundRect(R.x, R.y, R.w, R.h, rad || 0); X.clip();
    const sc = Math.max(R.w / 1080, R.h / 1920); X.translate(R.x + R.w / 2, R.y + R.h * 0.34); X.scale(sc, sc); X.translate(-540, -1920 * 0.34);
    if (o.video) o.video(X); X.restore();
  };
  const lerpR = (a, b, k) => ({ x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), w: lerp(a.w, b.w, k), h: lerp(a.h, b.h, k) });
  const FULL = { x: 0, y: 0, w: 1080, h: 1920 };
  // حبيبات ورق (ثابتة، تنبني مرة)
  const h2 = (a, b) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const grain = () => FX._grain || (FX._grain = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const Y = c.getContext('2d'), im = Y.createImageData(256, 256);
    for (let i = 0; i < 65536; i++) { const v = 150 + 105 * (0.6 * h2(i, 7) + 0.4 * h2(i >> 2, 9)); im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; }
    Y.putImageData(im, 0, 0); return c; })());
  const paperFill = (X, x, y, w, h, a) => { X.save(); X.globalAlpha *= a == null ? 0.14 : a; X.globalCompositeOperation = 'multiply'; const g = grain();
    for (let yy = y; yy < y + h; yy += 256) for (let xx = x; xx < x + w; xx += 256) X.drawImage(g, xx, yy); X.restore(); };
  const tornRect = (X, x, y, w, h, seed, amp) => { const a = amp || 12, st = 20; X.beginPath(); X.moveTo(x, y);
    for (let i = 0; i <= w; i += st) X.lineTo(x + i, y + (h2(seed, i) - 0.5) * a);
    for (let j = 0; j <= h; j += st) X.lineTo(x + w + (h2(seed + 1, j) - 0.5) * a, y + j);
    for (let i = w; i >= 0; i -= st) X.lineTo(x + i, y + h + (h2(seed + 2, i) - 0.5) * a);
    for (let j = h; j >= 0; j -= st) X.lineTo(x + (h2(seed + 3, j) - 0.5) * a, y + j); X.closePath(); };
  const shd = (X, b, y, a) => { X.shadowColor = 'rgba(0,0,0,' + (a == null ? 0.25 : a) + ')'; X.shadowBlur = b; X.shadowOffsetY = y; };
  const noShd = X => { X.shadowColor = 'transparent'; X.shadowBlur = 0; X.shadowOffsetY = 0; X.shadowOffsetX = 0; };
  /* المسرح المشترك: k 0←1. بالقصّ: الخلفية الجديدة تنفتح دايرة من ورا المتحدث، وهو نفسه يمشي لمكانه (pl). بلا قصّ: الفيديو يصغر لكرت R.
     bg(Y) الخلفية الجديدة · mid(Y) طبقة بين الخلفية والمتحدث (اختياري) · يرجّع true لو بالقصّ */
  const stage = (ctx, t, o, k, bg, pl, R, mid, rad) => {
    const { X } = ctx, P = hasP(o);
    if (P) {
      if (k < 0.999 && o.video) o.video(X);
      if (k > 0.001) { X.save(); if (k < 0.999) { X.beginPath(); X.arc(540, 820, 2300 * ctx.E.cubicIn(k) + 40 * k, 0, 6.2832); X.clip(); } bg(X); if (mid) mid(X); X.restore(); }
      X.save(); placeP(X, lerpPl(pl || {}, k)); if (k > 0.05 && o.shadow !== false) shd(X, 50 * k, 16 * k, 0.28 * k); o.person(X); X.restore(); noShd(X);
      return true;
    }
    bg(X); if (mid) mid(X);
    const r = lerpR(FULL, R, k);
    X.save(); if (k > 0.02) { shd(X, 60 * k, 24 * k, 0.3 * k); X.fillStyle = ctx.P.ink; X.beginPath(); X.roundRect(r.x, r.y, r.w, r.h, (rad || 48) * k); X.fill(); noShd(X); }
    vidIn(X, o, r, (rad || 48) * k); X.restore();
    return false;
  };
  const kIO = (ctx, t, o, d) => ctx.at(t, o.s, o.s + (d || 0.8), 'expoInOut') * (o.out != null ? 1 - ctx.at(t, o.out, o.out + 0.6, 'expoInOut') : 1);

  /* 51 مدار — الكاميرا تلف حول المتحدث: حلقة كلمات وأرضية تدور بعمق؛ اللي ورا يمر خلفه واللي قدام يمر قدامه. يحتاج قصّ (ماك) — بلاه: الحلقة تلف حول كرت الفيديو.
     o: {s, out, person, video, words:[...] (كلمات كاملة), turn=1.6 (راديان), ringY=1240, R=520, hi (رقم الكلمة المميزة)} */
  FX.orbit = (ctx, t, o) => {
    const { X, P, at } = ctx, k = kIO(ctx, t, o, 0.9), W = o.words || ['فكرة', 'صوت', 'تصوير', 'مونتاج', 'نشر', 'جمهور'], n = W.length;
    const az = (o.turn == null ? 1.6 : o.turn) * ctx.E.sineInOut(ctx.prog(t, o.s, o.s + (o.dur || 3.6))) - 0.5, ry = pick(o, 'ringY', 1160), Rr = o.R || 560, D = 1500;
    const items = W.map((w, i) => { const th = i * 6.2832 / n + az, x3 = Rr * Math.sin(th), z3 = Rr * Math.cos(th), f = D / (D - z3 * 0.9);
      return { w, i, th, z3, f, x: 540 + x3 * f, y: ry - 260 + z3 * 0.28 * f }; });
    const dk = darker(P.ink, P.bg);
    const bg = Y => { const g = Y.createRadialGradient(540, 900, 80, 540, 900, 1250); g.addColorStop(0, P.bg); g.addColorStop(1, dk === P.ink ? '#00000022' : P.bg); Y.fillStyle = P.bg; Y.fillRect(0, 0, 1080, 1920); Y.fillStyle = g; Y.fillRect(0, 0, 1080, 1920);
      // ستارة اسطوانية ورا: أعمدة تلف مع الكاميرا (النص البعيد بس)
      for (let j = 0; j < 28; j++) { const th = j * 6.2832 / 28 - az * 0.8, zc = Math.cos(th); if (zc > -0.05) continue; const xa = 540 + 1500 * Math.sin(th) * 0.62, xb = 540 + 1500 * Math.sin(th + 0.112) * 0.62;
        Y.globalAlpha = 0.05 + 0.07 * (-zc); Y.fillStyle = j % 2 ? P.ink : P.acc; Y.fillRect(Math.min(xa, xb), 0, Math.abs(xb - xa), 1920); }
      Y.globalAlpha = 1;
      // أرضية: دواير وخطوط شعاعية تلف مع الكاميرا
      Y.save(); Y.translate(540, ry + 330); Y.scale(1, 0.24); Y.strokeStyle = P.ink; Y.lineWidth = 3;
      for (let j = 1; j <= 6; j++) { Y.globalAlpha = 0.16 - j * 0.018; Y.beginPath(); Y.arc(0, 0, 180 * j, 0, 6.2832); Y.stroke(); }
      for (let j = 0; j < 24; j++) { const a = j * 0.2618 + az; Y.globalAlpha = 0.07; Y.beginPath(); Y.moveTo(Math.cos(a) * 160, Math.sin(a) * 160); Y.lineTo(Math.cos(a) * 1150, Math.sin(a) * 1150); Y.stroke(); }
      Y.restore();
      // نجوم بعيدة: بارالاكس أبطأ من الحلقة
      for (let j = 0; j < 40; j++) { const xx = ((h2(j, 3) * 1600 - az * 260 * (0.4 + h2(j, 4))) % 1600 + 1600) % 1600 - 260, yy = 160 + h2(j, 5) * 980;
        Y.globalAlpha = 0.18 + 0.3 * h2(j, 6); Y.fillStyle = j % 5 ? P.mut : P.acc; Y.beginPath(); Y.arc(xx, yy, 2 + 5 * h2(j, 8), 0, 6.2832); Y.fill(); }
      Y.globalAlpha = 1;
      // المدار نفسه (بيضاوي)
      Y.save(); Y.translate(540, ry - 260); Y.scale(1, 0.3); Y.strokeStyle = P.acc; Y.lineWidth = 5; Y.globalAlpha = 0.45; Y.setLineDash([2, 22]); Y.lineCap = 'round'; Y.beginPath(); Y.arc(0, 0, Rr * 1.02, 0, 6.2832); Y.stroke(); Y.restore();
    };
    const card = (Y, it, ka) => { const face = Math.cos(it.th), sx = Math.max(0.18, Math.abs(face)), sz = 92 * it.f, a = ka * cl(0.6 + 0.4 * (it.z3 / Rr + 1) / 2);
      Y.save(); Y.translate(it.x, it.y); Y.globalAlpha = a; Y.scale(sx, 1); Y.font = ctx.font('display', 400, sz); const w = Y.measureText(it.w).width + sz * 1.0, h = sz * 1.55;
      shd(Y, 30 * it.f, 12 * it.f, 0.22); Y.fillStyle = face < 0 ? P.mut : (it.i === (o.hi == null ? 0 : o.hi) ? P.acc : P.ink); Y.beginPath(); Y.roundRect(-w / 2, -h / 2, w, h, h / 2); Y.fill(); noShd(Y);
      if (face > 0.7) ctx.text(Y, it.w, 0, sz * 0.36, { alpha: cl((face - 0.7) / 0.2), family: 'display', size: sz, color: it.i === (o.hi == null ? 0 : o.hi) ? (P.onAcc || '#fff') : P.bg });
      Y.restore(); };
    const ka = at(t, o.s + 0.35, o.s + 1.0, 'expoOut') * (o.out != null ? 1 - at(t, o.out - 0.2, o.out + 0.3) : 1);
    const back = items.filter(i => i.z3 < 0).sort((a, b) => a.z3 - b.z3), front = items.filter(i => i.z3 >= 0).sort((a, b) => a.z3 - b.z3);
    const sway = Math.sin(az) * 70;
    stage(ctx, t, o, k, bg, { s: 0.92 + 0.04 * Math.cos(az), x: -sway, y: 10, r: -0.03 * Math.sin(az) }, { x: 290, y: 560, w: 500, h: 760 }, Y => { if (ka > 0.001) back.forEach(it => card(Y, it, ka));
      // ظل على الأرضية
      Y.save(); Y.globalAlpha = 0.25 * k; Y.fillStyle = P.ink; Y.translate(540, ry + 330); Y.scale(1, 0.2); Y.beginPath(); Y.arc(0, 0, 360, 0, 6.2832); Y.filter = 'blur(20px)'; Y.fill(); Y.restore(); }, 60);
    if (ka > 0.001) front.forEach(it => card(X, it, ka));
  };

  /* 52 جدار الكنبة — المتحدث ينقل لمشهد جديد: قاعد على كنبة وراه جدار بوستاته. يحتاج قصّ (ماك) — بلاه: الفيديو كرت على الكنبة.
     o: {s, out, person, video, posts:[[عنوان, رقم]], handle} */
  FX.couchWall = (ctx, t, o) => {
    const { X, P, at, E } = ctx, k = kIO(ctx, t, o, 0.9), posts = o.posts || [['أول ريل', '12K'], ['السر', '48K'], ['قبل وبعد', '9K'], ['شلون بديت', '31K'], ['الأداة', '22K'], ['غلطتي', '64K'], ['السؤال', '7K'], ['الخطة', '18K'], ['النتيجة', '120K']];
    const drift = at(t, o.s, o.s + 4.5, 'sineInOut'), cols = [P.ink, P.acc, P.clay || P.acc, P.mut];
    const bg = Y => { Y.fillStyle = P.bg; Y.fillRect(0, 0, 1080, 1920);
      Y.save(); Y.globalAlpha = 0.06; Y.fillStyle = P.ink; for (let x = 0; x < 1080; x += 120) Y.fillRect(x, 0, 3, 1920); Y.restore();
      Y.save(); Y.translate(0, -70 * drift); const tw = 292, gap = 22, x0 = 540 - (tw * 3 + gap * 2) / 2;
      posts.forEach((p, i) => { const c = i % 3, r = Math.floor(i / 3), x = x0 + (2 - c) * (tw + gap), y = 250 + r * (tw + gap), ki = at(t, o.s + 0.45 + i * 0.07, o.s + 0.95 + i * 0.07, 'backOut');
        if (ki <= ON) return; Y.save(); Y.translate(x + tw / 2, y + tw / 2); Y.scale(ki, ki); Y.rotate((h2(i, 2) - 0.5) * 0.05);
        shd(Y, 26, 10, 0.18); const col = cols[(i * 7) % 4]; Y.fillStyle = col; Y.beginPath(); Y.roundRect(-tw / 2, -tw / 2, tw, tw, 22); Y.fill(); noShd(Y);
        Y.globalAlpha = 0.16; Y.fillStyle = P.bg; Y.beginPath(); Y.arc(tw * 0.22, -tw * 0.2, tw * 0.22, 0, 6.2832); Y.fill(); Y.globalAlpha = 1;
        const fg = col === P.mut ? P.ink : (lum(col) > 150 ? P.ink : '#FFFFFF');
        ctx.text(Y, p[0], 0, 18, { family: 'display', size: 54, color: fg, maxWidth: tw - 40 });
        ctx.text(Y, '♥ ' + p[1], 0, tw / 2 - 30, { family: 'num', weight: 800, size: 30, color: fg, dir: 'ltr', alpha: 0.85 });
        Y.restore(); }); Y.restore(); };
    const couch = Y => { const kc = at(t, o.s + 0.3, o.s + 0.9, 'expoOut'), yy = 1430 + 400 * (1 - kc);
      Y.save(); Y.translate(0, yy); shd(Y, 50, -6, 0.25); Y.fillStyle = P.clay || P.acc; Y.beginPath(); Y.roundRect(40, 0, 1000, 330, 70); Y.fill(); noShd(Y);
      Y.fillStyle = 'rgba(0,0,0,.12)'; Y.beginPath(); Y.roundRect(40, 210, 1000, 300, 50); Y.fill();
      Y.fillStyle = P.clay || P.acc; [[0, 140], [930, 140]].forEach(([x, y]) => { Y.beginPath(); Y.roundRect(x, y, 150, 300, 60); Y.fill(); });
      Y.strokeStyle = 'rgba(0,0,0,.14)'; Y.lineWidth = 6; Y.beginPath(); Y.moveTo(540, 30); Y.lineTo(540, 200); Y.stroke(); Y.restore(); };
    const R = { x: 250, y: 900, w: 580, h: 700 };
    stage(ctx, t, o, k, bg, { s: 0.78, y: -60 }, R, couch, 44);
    if (o.handle) { const a = at(t, o.s + 1.1, o.s + 1.5, 'expoOut'); ctx.text(X, o.handle, 540, 205, { family: 'num', weight: 800, size: 40, color: P.mut, dir: 'ltr', alpha: a * k }); }
  };

  /* 53 عالم الواجهات — شاشات وكروت واجهة تطفو حول المتحدث بأعماق مختلفة (اللي ورا مغبشة خلفه، واللي قدام أكبر). بلاه قصّ: الكروت قدام الفيديو بس.
     o: {s, out, person, video, panels:[{type:'chat'|'stat'|'toggle'|'search'|'notif'|'spark', text, x, y, z}], dim=.55} */
  FX.uiWorld = (ctx, t, o) => {
    const { X, P, at, E } = ctx, k = kIO(ctx, t, o, 0.7), PM = hasP(o);
    const PN = o.panels || [{ type: 'search', text: 'شلون أبدأ؟', x: 540, y: 330, z: 0.55 }, { type: 'stat', text: '+38%', x: 230, y: 640, z: 0.7 }, { type: 'toggle', text: 'النشر التلقائي', x: 820, y: 760, z: 0.8 },
      { type: 'chat', text: 'جاهز الريل؟', x: 820, y: 1180, z: 1.35 }, { type: 'spark', text: 'المشاهدات', x: 250, y: 1320, z: 1.5 }, { type: 'notif', text: 'متابع جديد', x: 300, y: 470, z: 1.25 }];
    const push = at(t, o.s, o.s + 4.5, 'sineInOut');
    const panel = (Y, p, i) => { const ki = at(t, o.s + 0.3 + i * 0.11, o.s + 0.95 + i * 0.11, 'backOut') * (o.out != null ? 1 - at(t, o.out - 0.1, o.out + 0.4) : 1); if (ki <= ON) return;
      const z = p.z, par = (z - 1), zz = 1 + (z - 1) * 0.6 + 0.08 * push * z, bob = 14 * ctx.noise1(t * 0.6 + i * 3, i + 40);
      const px = 540 + (p.x - 540) * zz - par * 90 * Math.sin(t * 0.45), py = 960 + (p.y - 960) * zz + bob;
      const bl = Math.abs(z - 1) > 0.2 ? Math.abs(z - 1) * 7 : 0;
      Y.save(); Y.translate(px, py); Y.scale(zz * ki, zz * ki); Y.rotate((h2(i, 9) - 0.5) * 0.06); if (bl > 0.4) Y.filter = `blur(${bl.toFixed(1)}px)`; Y.globalAlpha = cl(0.55 + 0.45 * z);
      const card = (w, h, r) => { shd(Y, 40, 18, 0.22); Y.fillStyle = '#FFFFFF'; Y.beginPath(); Y.roundRect(-w / 2, -h / 2, w, h, r); Y.fill(); noShd(Y); };
      if (p.type === 'search') { card(560, 110, 55); Y.strokeStyle = P.mut; Y.lineWidth = 6; Y.beginPath(); Y.arc(220, -6, 20, 0, 6.2832); Y.moveTo(234, 8); Y.lineTo(250, 24); Y.stroke(); ctx.text(Y, p.text, 160, 14, { family: 'body', weight: 700, size: 40, align: 'right', color: P.ink, maxWidth: 400 }); }
      else if (p.type === 'stat') { card(300, 200, 36); ctx.text(Y, p.text, 0, 20, { family: 'num', weight: 900, size: 92, color: P.acc, dir: 'ltr' }); ctx.text(Y, 'هالأسبوع', 0, 74, { family: 'body', weight: 700, size: 28, color: P.mut }); }
      else if (p.type === 'toggle') { card(420, 120, 36); const on = at(t, o.s + 1.4, o.s + 1.7, 'cubicInOut'); Y.fillStyle = on > 0.5 ? P.acc : P.mut; Y.beginPath(); Y.roundRect(-180, -30, 110, 60, 30); Y.fill(); Y.fillStyle = '#fff'; Y.beginPath(); Y.arc(-150 + 50 * on, 0, 24, 0, 6.2832); Y.fill(); ctx.text(Y, p.text, 170, 12, { family: 'body', weight: 700, size: 36, align: 'right', color: P.ink, maxWidth: 300 }); }
      else if (p.type === 'chat') { shd(Y, 40, 18, 0.22); Y.fillStyle = P.acc; Y.beginPath(); Y.roundRect(-210, -60, 420, 120, [60, 60, 60, 12]); Y.fill(); noShd(Y); ctx.text(Y, p.text, 0, 14, { family: 'body', weight: 700, size: 42, color: P.onAcc || '#fff', maxWidth: 360 }); }
      else if (p.type === 'spark') { card(380, 210, 36); ctx.text(Y, p.text, 150, -50, { family: 'body', weight: 700, size: 30, align: 'right', color: P.mut }); const pts = [0, .2, .15, .45, .38, .7, 1].map((v, j) => [-150 + j * 50, 70 - v * 100]); ctx.drawPath(Y, pts, at(t, o.s + 0.9 + i * 0.1, o.s + 1.8 + i * 0.1, 'cubicInOut'), { width: 9, color: P.acc, cap: 'round' }); }
      else { card(470, 130, 36); Y.fillStyle = P.acc; Y.beginPath(); Y.arc(170, 0, 36, 0, 6.2832); Y.fill(); ctx.text(Y, p.text, 110, 0, { family: 'body', weight: 700, size: 38, align: 'right', color: P.ink, maxWidth: 300 }); ctx.text(Y, 'الحين', 110, 42, { family: 'body', weight: 400, size: 26, align: 'right', color: P.mut }); }
      Y.restore(); };
    const ord = PN.map((p, i) => [p, i]).sort((a, b) => a[0].z - b[0].z), backs = ord.filter(([p]) => p.z < 1), fronts = ord.filter(([p]) => p.z >= 1);
    if (PM) {
      X.save(); zoomAt(X, [540, 900], 1 + 0.05 * push * k); if (k > 0.01) X.filter = `blur(${(14 * k).toFixed(1)}px)`; if (o.video) o.video(X); X.restore();
      X.fillStyle = darker(P.ink, P.bg); X.globalAlpha = pick(o, 'dim', 0.55) * k; X.fillRect(0, 0, 1080, 1920); X.globalAlpha = 1;
      backs.forEach(([p, i]) => panel(X, p, i));
      X.save(); zoomAt(X, [540, 1200], 1 + 0.03 * push * k); shd(X, 60 * k, 0, 0.35 * k); o.person(X); X.restore(); noShd(X);
    } else { if (o.video) o.video(X); backs.forEach(([p, i]) => panel(X, Object.assign({}, p, { z: 1 + (1 - p.z) * 0.3 }), i)); }
    fronts.forEach(([p, i]) => panel(X, p, i));
  };

  /* 54 كسر الإطار — المتحدث داخل كرت، وراسه يطلع برّا حافته (والكلمة ورا راسه). يحتاج قصّ (ماك) — بلاه: كرت عادي بلا طلعة.
     o: {s, out, person, video, text (كلمة كبيرة ورا الراس، اختياري), R={x,y,w,h}} */
  FX.frameBreak = (ctx, t, o) => {
    const { X, P, at } = ctx, k = kIO(ctx, t, o, 0.8), PM = hasP(o), R0 = o.R || { x: 140, y: 420, w: 800, h: 1240 };
    const pop = PM ? at(t, o.s + 0.75, o.s + 1.55, 'expoOut') * (o.out != null ? 1 - at(t, o.out - 0.45, o.out) : 1) : 0;
    const sc0 = Math.max(R0.w / 1080, R0.h / 1920), my = y => R0.y + R0.h * 0.34 + (y - 1920 * 0.34) * sc0;   // من إحداثيات الفيديو لداخل الكرت
    const bb = PM ? pbox(o) : null, top = bb ? cl(my(bb.y0 + 0.37 * (bb.y1 - bb.y0)), R0.y, R0.y + R0.h - 380) : R0.y;
    const ct = lerp(R0.y, top, pop), M = lerpR(FULL, R0, k), C = lerpR(FULL, { x: R0.x, y: ct, w: R0.w, h: R0.y + R0.h - ct }, k), rad = 44 * k, bw = 16 * k;
    X.fillStyle = P.bg; X.fillRect(0, 0, 1080, 1920); paperFill(X, 0, 0, 1080, 1920, 0.1 * k);
    if (o.text !== null) { const a = at(t, o.s + 0.9, o.s + 1.4, 'expoOut'); ctx.text(X, o.text || 'برّا الصندوق', 540, (bb ? my(bb.y0) - 10 : 330) + 60 * (1 - a), { family: 'display', size: 210, color: P.acc, alpha: a * k, maxWidth: 1000 }); }
    X.save(); shd(X, 70 * k, 30 * k, 0.32 * k); X.fillStyle = '#FFFFFF'; X.beginPath(); X.roundRect(C.x - bw, C.y - bw, C.w + 2 * bw, C.h + 2 * bw, rad + bw); X.fill(); X.restore(); noShd(X);
    const map = Y => { const sc = Math.max(M.w / 1080, M.h / 1920); Y.translate(M.x + M.w / 2, M.y + M.h * 0.34); Y.scale(sc, sc); Y.translate(-540, -1920 * 0.34); };
    X.save(); X.beginPath(); X.roundRect(C.x, C.y, C.w, C.h, rad); X.clip(); map(X); if (o.video) o.video(X); X.restore();
    if (PM && pop > ON && k > 0.98) {   // الراس برّا: نفس تأطير الكرت بالضبط (المتحدث وحده)، يكبر 5% لقدّام — الحافة البيضا تغطي اللحمة
      X.save(); X.beginPath(); X.rect(C.x - 160, 0, C.w + 320, C.y + 2); X.clip(); shd(X, 40, 16, 0.3 * pop);
      const cx = 540, cy = C.y + 10, z = 1 + 0.05 * pop; X.translate(cx, cy); X.scale(z, z); X.translate(-cx, -cy); map(X); X.globalAlpha = cl(pop * 1.6); o.person(X); X.restore(); noShd(X);
    }
  };

  /* 55 جدار العناوين — ورا المتحدث لوحة، والعناوين ورق ينلزق وحدة وحدة (دبوس وخيط بينهم). يحتاج قصّ (ماك) — بلاه: الفيديو صورة ملزوقة تحت.
     o: {s, out, person, video, items:[...عناوين], every=.42} */
  FX.headlineWall = (ctx, t, o) => {
    const { X, P, at, E } = ctx, k = kIO(ctx, t, o, 0.7), N = o.items || ['الذكاء الاصطناعي يغيّر كل شي', 'وظايف بتختفي', 'أداة جديدة كل يوم', 'المحتوى صار أسهل', 'بس الفكرة؟', 'لسا عندك'], ev = o.every || 0.42;
    const POS = [[380, 300, -4], [740, 440, 3], [330, 620, 2.5], [770, 780, -3], [560, 200, 1.5], [300, 940, -2], [800, 1080, 4], [520, 1200, -3]];
    const land = i => o.s + 0.55 + i * ev;
    let shake = 0; N.forEach((_, i) => { const d = t - land(i) - 0.22; if (d > 0 && d < 0.3) shake += (1 - d / 0.3) * 6; });
    const bg = Y => { Y.fillStyle = P.bg; Y.fillRect(0, 0, 1080, 1920); Y.fillStyle = darker(P.ink, P.bg); Y.globalAlpha = 0.06; Y.fillRect(0, 0, 1080, 1920); Y.globalAlpha = 1; paperFill(Y, 0, 0, 1080, 1920, 0.22); };
    const notes = Y => {
      const pins = [];
      N.forEach((s, i) => { const p = POS[i % POS.length], d = t - land(i); if (d < -0.25) return; const kk = E.cubicIn(cl((d + 0.25) / 0.25)), settle = d > 0 ? 1 + 0.04 * Math.sin(d * 30) * Math.exp(-d * 9) : 1;
        const sc = lerp(1.6, 1, kk) * settle, al = cl(kk * 1.5);
        Y.save(); Y.translate(p[0], p[1]); Y.rotate((p[2] + (1 - kk) * 8) * Math.PI / 180); Y.scale(sc, sc); Y.globalAlpha = al;
        Y.font = ctx.font('display', 400, 58); const w = Math.min(500, Y.measureText(s).width) + 70, h = 120;
        shd(Y, lerp(60, 14, kk), lerp(40, 8, kk), 0.3); Y.fillStyle = i % 4 === 3 ? P.acc : '#FBF7EE'; tornRect(Y, -w / 2, -h / 2, w, h, i * 13 + 5, 9); Y.fill(); noShd(Y);
        Y.save(); Y.clip(); paperFill(Y, -w / 2, -h / 2, w, h, 0.25); Y.restore();
        ctx.text(Y, s, 0, 20, { family: 'display', size: 58, color: i % 4 === 3 ? (P.onAcc || '#fff') : '#1B1A17', maxWidth: 500 });
        Y.restore(); if (d > 0) pins.push([p[0], p[1] - 52 * sc, i]); });
      if (pins.length > 1) { Y.save(); Y.strokeStyle = P.acc; Y.lineWidth = 4; Y.globalAlpha = 0.8; for (let j = 1; j < pins.length; j++) { const a = pins[j - 1], b = pins[j], kq = at(t, land(b[2]) + 0.05, land(b[2]) + 0.35, 'cubicOut');
        if (kq <= 0) continue; Y.beginPath(); Y.moveTo(a[0], a[1]); const mx = lerp(a[0], b[0], 0.5), my = Math.max(a[1], b[1]) + 60; Y.quadraticCurveTo(mx, my, lerp(a[0], b[0], kq), lerp(a[1], b[1], kq)); Y.stroke(); } Y.restore(); }
      pins.forEach(([x, y]) => { Y.fillStyle = P.ink; Y.beginPath(); Y.arc(x, y, 13, 0, 6.2832); Y.fill(); Y.fillStyle = 'rgba(255,255,255,.5)'; Y.beginPath(); Y.arc(x - 4, y - 4, 4, 0, 6.2832); Y.fill(); });
    };
    X.save(); X.translate(shake * ctx.noise1(t * 40, 1), shake * ctx.noise1(t * 40, 2));
    stage(ctx, t, o, k, bg, { s: 0.82, y: 0 }, { x: 250, y: 1060, w: 580, h: 640 }, notes, 18);
    X.restore();
  };

  /* 56 رسومات ترجف — دايرة وسهم ونجوم بخط اليد حول المتحدث، الخط «يغلي» (يترسم من جديد كل 5 فريمات). بالقصّ: الدايرة تلف ورا راسه. بلاه: كلها فوق.
     o: {s, out, person, video, text='شوف!', head:[x,y] (مركز الراس، تلقائي من القصّ), color=P.acc, fps=12} */
  FX.doodleBoil = (ctx, t, o) => {
    const { X, P, at } = ctx, PM = hasP(o), hold = Math.floor(t * (o.fps || 12)), col = o.color || '#FFFFFF', ink = o.ink || P.acc;
    const fade = o.out != null ? 1 - at(t, o.out, o.out + 0.3) : 1; if (o.video) o.video(X);
    let hx = 540, hy = 760, hr = 230;
    if (o.head) [hx, hy] = o.head; else if (PM) { const bb = pbox(o); if (bb) { hr = cl((bb.y1 - bb.y0) * 0.135, 150, 250); hy = bb.y0 + hr * 1.0; hx = bb.cx; } }
    const J = (i, a) => (h2(hold, i) - 0.5) * 2 * (a || 4.5);
    const ring = (from, to, seg) => { const pts = []; for (let i = 0; i <= 26; i++) { const a = lerp(from, to, i / 26), rr = hr * (1 + 0.06 * Math.sin(i * 1.7)); pts.push([hx + Math.cos(a) * rr * 1.08 + J(i + seg), hy + Math.sin(a) * rr * 1.18 + J(i + seg + 50)]); } return pts; };
    const kr = at(t, o.s, o.s + 0.7, 'cubicInOut'), ka = at(t, o.s + 0.6, o.s + 1.1, 'cubicOut'), kt = at(t, o.s + 1.0, o.s + 1.3, 'backOut');
    const st = (pts, k, w, c) => { if (k > 0) ctx.drawPath(X, pts, k, { width: (w || 14) + J(99, 1.5), color: c || col, cap: 'round' }); };
    X.save(); X.globalAlpha = fade;
    // الدايرة: النص اللي فوق الراس ورا الجسم (لو فيه قصّ)
    const A0 = -2.3, A1 = A0 + 6.2832 * 1.06, split = 3.6;   // 0..split خلف (تحت الذقن والجوانب)، الباقي قدام
    if (PM) { st(ring(A0, A1, 0), kr, 15); X.restore(); X.save(); X.globalAlpha = fade; o.person(X);
      X.save(); X.beginPath(); X.rect(0, 0, 1080, hy - hr * 0.35); X.clip(); st(ring(A0, A1, 0), kr, 15); X.restore(); }
    else st(ring(A0, A1, 0), kr, 15);
    // سهم من الكلمة للراس
    const ax0 = Math.min(hx + hr * 1.75, 800), ay0 = Math.max(hy - hr * 1.5, 330), ax1 = hx + hr * 1.15, ay1 = hy - hr * 0.55, mx = (ax0 + ax1) / 2 + 60, my = (ay0 + ay1) / 2 + 10;
    const arrow = []; for (let i = 0; i <= 10; i++) { const u = i / 10; arrow.push([(1 - u) * (1 - u) * ax0 + 2 * u * (1 - u) * mx + u * u * ax1 + J(i + 200, 3), (1 - u) * (1 - u) * ay0 + 2 * u * (1 - u) * my + u * u * ay1 + J(i + 230, 3)]); }
    st(arrow, ka, 13, ink); if (ka > 0.98) { const ang = Math.atan2(ay1 - my, ax1 - mx); [0.55, -0.55].forEach((d, j) => ctx.drawPath(X, [[ax1 + J(300 + j), ay1 + J(310 + j)], [ax1 - Math.cos(ang + d) * 52 + J(320 + j), ay1 - Math.sin(ang + d) * 52 + J(330 + j)]], 1, { width: 13, color: ink, cap: 'round', smooth: false })); }
    // نجوم وخطوط تعجب
    [[hx - hr * 1.5, hy - hr * 1.1, 1.0], [hx + hr * 1.55, hy + hr * 0.45, 0.8], [hx - hr * 1.25, hy + hr * 0.9, 0.6]].forEach(([sx, sy, s], j) => {
      const kk = at(t, o.s + 0.8 + j * 0.15, o.s + 1.15 + j * 0.15, 'cubicOut'); if (kk <= 0) return; const pts = [];
      for (let i = 0; i <= 10; i++) { const a = -Math.PI / 2 + i * Math.PI * 0.8, rr = 46 * s; pts.push([sx + Math.cos(a) * rr + J(400 + j * 20 + i, 2.5), sy + Math.sin(a) * rr + J(450 + j * 20 + i, 2.5)]); }
      ctx.drawPath(X, pts, kk, { width: 8, color: j === 1 ? ink : col, cap: 'round', smooth: false }); });
    for (let j = 0; j < 3; j++) { const kk = at(t, o.s + 1.2 + j * 0.06, o.s + 1.4 + j * 0.06); if (kk <= 0) continue; const a = -2.4 + j * 0.42, r0 = hr * 1.35, r1 = hr * 1.6;
      ctx.drawPath(X, [[hx + Math.cos(a) * r0 + J(500 + j), hy + Math.sin(a) * r0 * 1.15 + J(510 + j)], [hx + Math.cos(a) * r1 + J(520 + j), hy + Math.sin(a) * r1 * 1.15 + J(530 + j)]], kk, { width: 9, color: col, cap: 'round', smooth: false }); }
    // الكلمة: بخط عريض وترجف معها (الكلمة كاملة بنداء واحد)
    if (kt > ON) { X.save(); X.translate(Math.min(ax0, 760) + J(600, 2), ay0 - 40 + J(601, 2)); X.rotate(-0.12 + J(602, 0.02)); X.scale(kt, kt);
      ctx.text(X, o.text || 'شوف!', 0, 0, { family: 'display', size: 130, color: col, stroke: { width: 18, color: ink }, maxWidth: 420 }); ctx.text(X, o.text || 'شوف!', 0, 0, { family: 'display', size: 130, color: col, maxWidth: 420 }); X.restore(); }
    X.restore();
  };

  /* 57 غلاف مجلة — المتحدث يصير غلاف مجلة: اسم المجلة ورا راسه، سطر العدد، عناوين الغلاف وباركود. بالقصّ: الراس يغطي الاسم. بلاه: الاسم فوق الفيديو.
     o: {s, out, person, video, title='مكينة', issue='العدد 61 · أكتوبر 2026', lines:[[رقم/كلمة كبيرة, سطر]], big='السر بالبداية', bg=P.acc,
         head:[وسط الراس x، عرضه عند سطر الاسم] (6.5.1 — بإحداثيات الفيديو: الاسم ينمد بكشيدة تجي على راسه، لا حرف ولا نقطة تنخفي — راسه يتحرك؟ العرض = اللي يغطيه طول الحركة),
         place:{s=1.06, y=-40} (مكان الشخص — نزّله y موجب لو تبي الراس يغطي أقل من الاسم)} */
  FX.coverStory = (ctx, t, o) => {
    const { X, P, at, E } = ctx, k = kIO(ctx, t, o, 0.45), PM = hasP(o), title = o.title || 'مكينة', zoom = 1 + 0.05 * at(t, o.s, o.s + 5, 'sineInOut');
    const L = o.lines || [['5', 'أدوات تختصر شغل أسبوع'], ['حصري', 'شلون أصوّر بالجوال'], ['ليش', 'أول 3 ثواني أهم شي']];
    const ka = i => at(t, o.s + 0.35 + i * 0.12, o.s + 0.85 + i * 0.12, 'expoOut') * (o.out != null ? 1 - at(t, o.out - 0.3, o.out) : 1);
    const bgc = o.bg || P.bg, fg = lum(bgc) > 150 ? '#1B1A17' : '#FFFFFF', tc = o.titleColor || (lum(bgc) > 150 ? P.acc : '#FFFFFF');
    const flash = Math.max(0, 1 - Math.abs(t - o.s - 0.22) / 0.12);
    if (k < 0.999 && o.video) o.video(X);
    if (k > 0.001) {
      X.save(); X.globalAlpha = k; zoomAt(X, [540, 960], zoom);
      if (PM) { X.fillStyle = bgc; X.fillRect(-60, -60, 1200, 2040); const g = X.createRadialGradient(540, 760, 100, 540, 900, 1100); g.addColorStop(0, 'rgba(255,255,255,.22)'); g.addColorStop(1, 'rgba(0,0,0,.18)'); X.fillStyle = g; X.fillRect(-60, -60, 1200, 2040); }
      else if (o.video) o.video(X);
      const sh = PM ? { blur: 18, y: 0, color: bgc } : { blur: 18, y: 4, color: 'rgba(0,0,0,.45)' }, cf = PM ? fg : '#FFFFFF';
      const km = ka(0); X.save(); X.translate(0, -120 * (1 - km)); X.globalAlpha *= cl(km * 1.3);
      let ttl = title, tx = 540, tsz = 300, sx = 1;
      if (PM && o.head && ctx.text.headGap) {     // الراس (مرسوم ×1.06 من تحت بالنص) يقعد على كشيدة الاسم — والخط يصغر لين تركب
        const ps = (o.place && o.place.s) || 1.06, hx = 540 + (o.head[0] - 540) * ps, gw = (o.head[1] || 300) * ps + 40;
        for (let z = 300; z >= 180; z -= 20) { const K = ctx.text.headGap(X, title, { gx: hx, gap: gw, family: 'display', size: z, m: 60 }); if (K.ok) { ttl = K.text; tx = K.x; tsz = z; break; } }
      } else { X.font = ctx.font('display', 400, 300); sx = Math.min(1.25, 940 / X.measureText(title).width); }
      ctx.text(X, ttl, tx, 410, { family: 'display', size: tsz, color: PM ? tc : '#FFFFFF', scaleX: sx, shadow: PM ? null : { blur: 30, y: 8, color: 'rgba(0,0,0,.35)' } }); X.restore();
      const ki = ka(1); X.save(); X.globalAlpha *= ki; X.fillStyle = cf; X.fillRect(140, 452, 800 * ki, 4);
      ctx.text(X, o.issue || 'العدد 61 · أكتوبر 2026', 940, 500, { family: 'body', weight: 700, size: 32, align: 'right', color: cf, shadow: sh }); X.restore();
      X.restore();
      if (PM) { X.save(); X.globalAlpha = k; zoomAt(X, [540, 960], zoom); placeP(X, o.place || { s: 1.06, y: -40 }); shd(X, 40, 10, 0.3); o.person(X); X.restore(); noShd(X); }
      L.forEach((ln, i) => { const kk = ka(2 + i); if (kk <= 0) return; const right = i % 2 === 0, x = right ? 940 : 140, y = 680 + i * 210;
        X.save(); X.globalAlpha = k * kk; X.translate((right ? 1 : -1) * 80 * (1 - kk), 0);
        ctx.text(X, ln[0], x, y, { family: 'display', size: 120, align: right ? 'right' : 'left', color: i === 0 ? P.acc : cf, shadow: sh, dir: 'rtl' });
        ctx.text(X, ln[1], x, y + 62, { family: 'body', weight: 700, size: 36, align: right ? 'right' : 'left', color: cf, shadow: sh, maxWidth: 330, dir: 'rtl' }); X.restore(); });
      const kb = ka(2 + L.length); if (kb > 0) { X.save(); X.globalAlpha = k * kb; X.fillStyle = P.acc; X.fillRect(120, 1330, 840, 150); ctx.text(X, o.big || 'السر بالبداية', 540, 1432, { family: 'display', size: 96, color: P.onAcc || '#fff', maxWidth: 800 }); X.restore();
        X.save(); X.globalAlpha = k * kb; X.fillStyle = '#FFFFFF'; X.fillRect(150, 1500, 150, 90); X.fillStyle = '#111'; for (let i = 0; i < 26; i++) if (h2(i, 61) > 0.35) X.fillRect(160 + i * 5, 1508, h2(i, 62) > 0.6 ? 4 : 2, 62); X.restore(); }
      // لمعة ورق
      const sp = pr(t, o.s + 1.6, o.s + 2.4); if (sp > 0 && sp < 1) { X.save(); const sx2 = 1300 - 1800 * sp, g = X.createLinearGradient(sx2 - 200, 0, sx2 + 200, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,.22)'); g.addColorStop(1, 'rgba(255,255,255,0)'); X.fillStyle = g; X.fillRect(0, 0, 1080, 1920); X.restore(); }
    }
    if (flash > 0) { X.fillStyle = '#FFFFFF'; X.globalAlpha = 0.85 * flash; X.fillRect(0, 0, 1080, 1920); X.globalAlpha = 1; }
  };

  /* 58 كلام زجاجي — كلمة كبيرة من زجاج مثلّج تكسر اللي وراها (غباش + انكسار + حافة ضوء)، ولوحة زجاج تحتها بسطر. ما يحتاج قصّ.
     o: {s, out, draw (اللي ورا الزجاج — MV.video), text='الفكرة', sub, y=820, size=300, panel=true} */
  FX.glassType = (ctx, t, o) => {
    const { X, P, at, E } = ctx, y = pick(o, 'y', 1180), size = o.size || 300, txt = o.text || 'الفكرة';
    const out = o.out != null ? at(t, o.out, o.out + 0.5, 'expoIn') : 0, kw = at(t, o.s, o.s + 0.9, 'expoOut') * (1 - out), kp = at(t, o.s + 0.45, o.s + 1.2, 'expoOut') * (1 - out);
    const base = snap(X, 'glass0', Y => o.draw(Y));   // يرسم الخلفية على X ويلقطها
    if (kw <= 0.001 && kp <= 0.001) return;
    const frosted = (Y, blur, z, cx, cy, br) => { Y.save(); Y.filter = `blur(${blur.toFixed(1)}px) brightness(${br || 1.18}) saturate(1.35)`; Y.translate(cx, cy); Y.scale(z, z); Y.translate(-cx, -cy); blit(Y, base, 0, 0, 1080, 1920, 0, 0, 1080, 1920); Y.restore(); };
    const sweep = pr(t, o.s + 1.0, o.s + 2.0), sx = 1300 - 1700 * E.cubicInOut(sweep);
    if (kw > 0.001) {
      const { c, Y } = offC(X, 'glassT'), yy = y + 60 * (1 - kw), sc = lerp(0.92, 1, kw);
      Y.save(); Y.translate(540, yy - size * 0.35); Y.scale(sc, sc); Y.translate(-540, -(yy - size * 0.35)); ctx.text(Y, txt, 540, yy, { family: 'display', size, color: '#FFFFFF', maxWidth: 980 }); Y.restore();
      Y.save(); Y.globalCompositeOperation = 'source-in'; frosted(Y, lerp(26, 7, kw), 1.08, 540, yy - size * 0.35, 1.3); Y.restore();
      Y.save(); Y.globalCompositeOperation = 'source-atop'; Y.fillStyle = 'rgba(255,255,255,.16)'; Y.fillRect(0, 0, 1080, 1920);
      const g = Y.createLinearGradient(sx - 140, 0, sx + 140, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); Y.fillStyle = g; Y.fillRect(0, 0, 1080, 1920); Y.restore();
      X.save(); shd(X, 40, 18, 0.3 * kw); X.globalAlpha = cl(kw * 1.4); putC(X, c); X.restore(); noShd(X);
      X.save(); X.globalAlpha = 0.7 * kw; X.translate(540, yy - size * 0.35); X.scale(sc, sc); X.translate(-540, -(yy - size * 0.35));
      const eg = X.createLinearGradient(0, yy - size, 0, yy + size * 0.2); eg.addColorStop(0, 'rgba(255,255,255,.95)'); eg.addColorStop(1, 'rgba(255,255,255,.15)');
      ctx.text(X, txt, 540, yy, { family: 'display', size, color: null, stroke: { width: 4, color: eg }, maxWidth: 980 }); X.restore();
    }
    if (o.panel !== false && kp > 0.001) {
      const pw = 900, ph = 200, px = 90, py = y + 120 + 120 * (1 - kp);
      X.save(); X.globalAlpha = cl(kp * 1.3); shd(X, 50, 20, 0.25); X.fillStyle = 'rgba(255,255,255,.08)'; X.beginPath(); X.roundRect(px, py, pw, ph, 46); X.fill(); noShd(X);
      X.save(); X.beginPath(); X.roundRect(px, py, pw, ph, 46); X.clip(); frosted(X, 22, 1.12, 540, py + ph / 2, 1.12); X.fillStyle = 'rgba(255,255,255,.16)'; X.fillRect(px, py, pw, ph); paperFill(X, px, py, pw, ph, 0.06);
      const g = X.createLinearGradient(sx - 160, 0, sx + 160, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); X.fillStyle = g; X.fillRect(px, py, pw, ph); X.restore();
      const bg2 = X.createLinearGradient(0, py, 0, py + ph); bg2.addColorStop(0, 'rgba(255,255,255,.75)'); bg2.addColorStop(1, 'rgba(255,255,255,.12)'); X.strokeStyle = bg2; X.lineWidth = 2.5; X.beginPath(); X.roundRect(px + 1, py + 1, pw - 2, ph - 2, 45); X.stroke();
      ctx.text(X, o.sub || 'تشوف من خلالها كل شي', 540, py + ph / 2 + 24, { family: 'body', weight: 700, size: 62, color: '#FFFFFF', maxWidth: pw - 100, shadow: { blur: 14, y: 3, color: 'rgba(0,0,0,.35)' } });
      X.restore();
    }
  };

  /* 59 الفيديو داخل الجوال — فيديو المتحدث يصغر لين يصير شاشة جوال، والجوال يتمايل بمنظور ثلاثي. ما يحتاج قصّ.
     o: {s, out, video, title (كلمة ورا الجوال), handle, tilt=.32 (راديان), ui=true} */
  FX.phoneMockup = (ctx, t, o) => {
    const { X, P, at, E } = ctx, k = kIO(ctx, t, o, 1.0), dk = darker(P.ink, P.bg);
    const S = { x: 540 - 250, y: 300, w: 500, h: 1080 }, bez = 26, body = { x: S.x - bez, y: S.y - bez, w: S.w + 2 * bez, h: S.h + 2 * bez };
    const r = lerpR(FULL, S, k), rad = 64 * k;
    X.fillStyle = P.bg; X.fillRect(0, 0, 1080, 1920);
    const g = X.createRadialGradient(540, 860, 50, 540, 860, 900); g.addColorStop(0, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)'); X.fillStyle = g; X.fillRect(0, 0, 1080, 1920);
    const kt = at(t, o.s + 0.7, o.s + 1.3, 'expoOut');
    if (o.title !== null) ctx.text(X, o.title || 'من جوالك', 540, 1620 - 40 * (1 - kt), { family: 'display', size: 120, color: P.ink, alpha: kt * k, maxWidth: 900 });
    const drawPhone = (Y, rr, kb) => {
      if (kb > 0.001) { Y.save(); Y.globalAlpha = kb; const b = { x: rr.x - bez * kb, y: rr.y - bez * kb, w: rr.w + 2 * bez * kb, h: rr.h + 2 * bez * kb };
        const bg = Y.createLinearGradient(b.x, 0, b.x + b.w, 0); bg.addColorStop(0, '#2A2A2C'); bg.addColorStop(0.5, '#111113'); bg.addColorStop(1, '#2A2A2C'); Y.fillStyle = bg; Y.beginPath(); Y.roundRect(b.x, b.y, b.w, b.h, rad + bez * kb); Y.fill();
        Y.strokeStyle = 'rgba(255,255,255,.18)'; Y.lineWidth = 3; Y.stroke(); Y.restore(); }
      vidIn(Y, o, rr, rad);
      if (o.ui !== false && kb > 0.5) { const a = cl((kb - 0.5) * 2); Y.save(); Y.globalAlpha = a; Y.fillStyle = '#000'; Y.beginPath(); Y.roundRect(rr.x + rr.w / 2 - 70, rr.y + 18, 140, 40, 20); Y.fill();
        ['♥', '✉', '➤'].forEach((ic, i) => ctx.text(Y, ic, rr.x + rr.w - 46, rr.y + rr.h - 360 + i * 100, { family: 'num', weight: 700, size: 46, color: '#fff', dir: 'ltr', shadow: { blur: 8, y: 2, color: 'rgba(0,0,0,.4)' } }));
        ctx.text(Y, o.handle || '@you', rr.x + 36, rr.y + rr.h - 70, { family: 'num', weight: 800, size: 30, color: '#fff', dir: 'ltr', align: 'left', shadow: { blur: 8, y: 2, color: 'rgba(0,0,0,.5)' } });
        Y.fillStyle = 'rgba(255,255,255,.85)'; Y.fillRect(rr.x + rr.w / 2 - 70, rr.y + rr.h - 22, 140, 6); Y.restore(); }
    };
    const kb = at(t, o.s + 0.55, o.s + 1.0, 'cubicOut'), tilt = (o.tilt == null ? 0.32 : o.tilt) * at(t, o.s + 0.9, o.s + 1.6, 'sineInOut');
    const ang = tilt * Math.sin((t - o.s - 0.9) * 1.1) - tilt * 0.25, float = 14 * Math.sin((t - o.s) * 1.6) * kb;
    // ظل تحت
    if (k > 0.3) { X.save(); X.globalAlpha = 0.3 * k; X.fillStyle = dk; X.filter = 'blur(28px)'; X.beginPath(); X.ellipse(540, body.y + body.h + 70, 260 * (1 - 0.3 * Math.abs(Math.sin(ang))), 30, 0, 0, 6.2832); X.fill(); X.restore(); }
    if (Math.abs(ang) < 0.003 || k < 0.999) { X.save(); X.translate(0, float); drawPhone(X, r, kb); X.restore(); return; }
    // منظور: نرسم الجوال مسطّح بكانفس جانبي ونقسمه شرايح طولية بعمق
    const { c: Sc, Y: PY } = offC(X, 'phone'); drawPhone(PY, r, kb);
    const D = 1800, N = 70, x0 = body.x - 10, w0 = body.w + 20, cy0 = body.y + body.h / 2;
    for (let i = 0; i < N; i++) { const pp = u => { const xl = (x0 + u * w0) - 540, z = xl * Math.sin(ang), f = D / (D + z); return [540 + xl * Math.cos(ang) * f, f]; };
      const [a0, f0] = pp(i / N), [a1, f1] = pp((i + 1) / N), f = (f0 + f1) / 2, h = 1920 * f;
      blit(X, Sc, x0 + i * w0 / N, 0, w0 / N, 1920, Math.min(a0, a1), cy0 + float - cy0 * f, Math.abs(a1 - a0) + 0.7, h); }
  };

  /* 60 قرين سكرين بالنص — مصدر كامل الشاشة (مقال، تغريدة، لقطة) يطلع كصفحة، يمشي ببطء، وقلم يحدد سطر، والمتحدث مقصوص قدامه تحت.
     يحتاج قصّ (ماك) — بلاه: وجه المتحدث بفقاعة دائرية تحت. o: {s, out, person, video, source:(Y)=>{} (يرسم المصدر 1080×1920), mark:[x,y,w] (سطر يتحدد), scroll=140} */
  FX.greenScreen = (ctx, t, o) => {
    const { X, P, at, E } = ctx, PM = hasP(o), kin = at(t, o.s, o.s + 0.75, 'expoOut'), kout = o.out != null ? at(t, o.out, o.out + 0.6, 'expoIn') : 0;
    const scr = (o.scroll == null ? 140 : o.scroll) * at(t, o.s + 0.4, o.s + 4.5, 'sineInOut');
    if (o.video) o.video(X);
    const off = (1 - kin + kout) * 1920; if (off >= 1919) return;
    X.save(); X.translate(0, off); shd(X, 70, -10, 0.35); X.fillStyle = '#FFFFFF'; X.beginPath(); X.roundRect(0, 0, 1080, 1920 + 80, 50 * (1 - kin)); X.fill(); noShd(X);
    X.beginPath(); X.roundRect(0, 0, 1080, 1920 + 80, 50 * (1 - kin)); X.clip(); X.save(); X.translate(0, -scr); const z = 1 + 0.04 * at(t, o.s, o.s + 5, 'sineInOut'); zoomAt(X, [540, 700], z);
    if (o.source) o.source(X); else { X.fillStyle = '#fff'; X.fillRect(0, 0, 1080, 2200); }
    if (o.mark) { const [mx, my, mw] = o.mark, km = at(t, o.s + 1.0, o.s + 1.5, 'cubicInOut'); if (km > 0) { X.save(); X.globalCompositeOperation = 'multiply'; X.fillStyle = P.hi || P.acc; X.globalAlpha = 0.55; X.beginPath(); X.roundRect(mx + mw - mw * km, my - 50, mw * km, 76, 12); X.fill(); X.restore(); } }
    X.restore(); X.restore();
    const ka = at(t, o.s + 0.5, o.s + 1.0, 'backOut') * (1 - kout);
    if (PM) { if (ka <= ON) return; X.save(); X.globalAlpha = cl(ka); X.translate(0, 300 * (1 - cl(ka))); placeP(X, { s: 0.6, x: -170, y: 0 }); shd(X, 40, 0, 0.45); o.person(X); X.restore(); noShd(X); }
    else if (ka > ON) { const cx = 300, cy = 1380, rr = 200 * ka; X.save(); shd(X, 40, 14, 0.3); X.fillStyle = P.acc; X.beginPath(); X.arc(cx, cy, rr + 12, 0, 6.2832); X.fill(); noShd(X); X.beginPath(); X.arc(cx, cy, rr, 0, 6.2832); X.clip();
      const sc = (2 * rr) / 760; X.translate(cx, cy); X.scale(sc, sc); X.translate(-540, -760); if (o.video) o.video(X); X.restore(); }
  };

  /* 61 قصاصة ورق — المتحدث مقصوص كأنه ملصق ورق: حافة بيضا ممزقة وملمس ورق وظل، ويتلصق بحركة ستوب موشن (12 فريم). يحتاج قصّ (ماك) — بلاه: الفيديو صورة ورق ممزقة.
     o: {s, out, person, video, text (كلمة على ورقة ممزقة), fps=12, bg} */
  FX.paperCut = (ctx, t, o) => {
    const { X, P, at, E } = ctx, PM = hasP(o), fps = o.fps || 12, tq = Math.floor(t * fps) / fps, hold = Math.floor(t * fps);
    const kin = at(tq, o.s, o.s + 0.45, 'backOut'), kout = o.out != null ? at(tq, o.out, o.out + 0.35, 'cubicIn') : 0, k = kin * (1 - kout);
    const jit = (i, a) => (h2(hold, i) - 0.5) * 2 * a;
    X.fillStyle = o.bg || P.bg; X.fillRect(0, 0, 1080, 1920); paperFill(X, 0, 0, 1080, 1920, 0.3);
    // شرايح ورق ملونة ورا (تتلصق قبل)
    [[P.acc, -8, 330, 0], [darker(P.ink, P.bg), 5, 1180, 1]].forEach(([c, rot, y, i]) => { const kk = at(tq, o.s - 0.2 + i * 0.12, o.s + 0.15 + i * 0.12, 'expoOut'); if (kk <= 0) return;
      X.save(); X.translate(540 + (1 - kk) * (i ? -1200 : 1200), y); X.rotate((rot + jit(10 + i, 0.4)) * Math.PI / 180); shd(X, 20, 8, 0.2); X.fillStyle = c; tornRect(X, -700, -110, 1400, 220, 31 + i * 7, 18); X.fill(); noShd(X); X.clip(); paperFill(X, -700, -110, 1400, 220, 0.3); X.restore(); });
    if (k <= ON) return;
    const rot = lerp(-9, -2.2, kin) + jit(1, 0.5), sc = lerp(1.25, 1, kin) * (1 - 0.15 * kout), dx = jit(2, 3), dy = jit(3, 3);
    X.save(); X.translate(540 + dx, 1000 + dy); X.rotate(rot * Math.PI / 180); X.scale(sc, sc); X.translate(-540, -1000);
    if (PM) {
      const pl = { s: 0.84, y: -40 };
      const A = offC(X, 'pcA'); A.Y.save(); placeP(A.Y, pl); o.person(A.Y); A.Y.restore();
      const B = offC(X, 'pcB'); B.Y.save(); B.Y.setTransform(1, 0, 0, 1, 0, 0); const m = X.getTransform().a;
      for (let i = 0; i < 28; i++) { const a = i * 6.2832 / 28, rr = (20 + 9 * h2(i, 77)) * m; B.Y.drawImage(A.c, Math.cos(a) * rr, Math.sin(a) * rr); }
      B.Y.globalCompositeOperation = 'source-in'; B.Y.fillStyle = '#FBF8F1'; B.Y.fillRect(0, 0, B.c.width, B.c.height); B.Y.restore();
      B.Y.save(); B.Y.globalCompositeOperation = 'source-atop'; paperFill(B.Y, -100, -100, 1300, 2100, 0.35); B.Y.restore();
      X.save(); X.setTransform(1, 0, 0, 1, 0, 0); X.shadowColor = 'rgba(0,0,0,.32)'; X.shadowBlur = 30 * m; X.shadowOffsetY = 18 * m; X.shadowOffsetX = 6 * m; X.drawImage(B.c, 0, 0); X.restore();
      putC(X, A.c);
      X.save(); X.globalAlpha = 0.12; X.globalCompositeOperation = 'multiply'; putC(X, B.c); X.restore();
    } else {
      const R = { x: 200, y: 520, w: 680, h: 920 }; shd(X, 30, 18, 0.32); X.fillStyle = '#FBF8F1'; tornRect(X, R.x - 30, R.y - 30, R.w + 60, R.h + 60, 51, 22); X.fill(); noShd(X);
      X.save(); X.clip(); paperFill(X, R.x - 40, R.y - 40, R.w + 80, R.h + 80, 0.3); X.restore(); vidIn(X, o, R, 0);
    }
    X.restore();
    const ktx = at(tq, o.s + 0.45, o.s + 0.75, 'backOut') * (1 - kout);
    if (o.text !== null && ktx > ON) { const s = o.text || 'قصّتي', size = 120; X.save(); X.translate(560 + jit(5, 2), 1460 + jit(6, 2)); X.rotate((3 + jit(7, 0.6)) * Math.PI / 180); X.scale(ktx, ktx);
      X.font = ctx.font('display', 400, size); const w = Math.min(820, X.measureText(s).width) + 90, h = size * 1.35; shd(X, 18, 8, 0.25); X.fillStyle = P.acc; tornRect(X, -w / 2, -h / 2, w, h, 71, 14); X.fill(); noShd(X);
      X.save(); X.clip(); paperFill(X, -w / 2, -h / 2, w, h, 0.3); X.restore();
      ctx.text(X, s, 0, size * 0.36, { family: 'display', size, color: P.onAcc || '#fff', maxWidth: 800 });
      X.fillStyle = 'rgba(240,232,214,.75)'; X.save(); X.rotate(-0.5); X.fillRect(-w / 2 - 30, -h / 2 + 10, 120, 40); X.restore(); X.restore(); }
  };


  /* ═══ 62–73: توسعة البنك — الدفعة أ (17 أكتوبر) — نفس العقد: كل خاصية من t، الألوان من ctx.P، والسطر العربي ينرسم كامل ═══
     حركات الحروف (62، 63، 66، 67) تحلّل السطر المرسوم كامل (الوصلات سليمة) أو الحرف بشكله المنفرد (66)، وكلها تخلص على الكلمة المتصلة الصحيحة. */
  const rgba = (h, a) => { const c = String(h || '#000').replace('#', ''), f = c.length === 3 ? c.split('').map(x => x + x).join('') : c;
    return `rgba(${parseInt(f.slice(0, 2), 16)},${parseInt(f.slice(2, 4), 16)},${parseInt(f.slice(4, 6), 16)},${a})`; };
  const vn2 = (x, y, sd) => { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), r = (a, b) => h2(a * 7919 + sd, b * 104729 + sd);
    return lerp(lerp(r(i, j), r(i + 1, j), u), lerp(r(i, j + 1), r(i + 1, j + 1), u), v); };
  // الخط محمّل فعلاً؟ (check يرجع true لخط مو مسجّل أصلاً — فنعدّ الوجوه المحمّلة)
  const hasFace = fam => { try { return [...document.fonts].some(f => f.family.replace(/["']/g, '') === fam && f.status === 'loaded'); } catch (e) { return false; } };
  const fontOK = (f, s) => { try { return document.fonts.check(f, s); } catch (e) { return true; } };
  const fitSize = (X, font, str, size, maxW) => { X.save(); X.font = font(size); const w = X.measureText(str).width; X.restore(); return w > maxW ? size * maxW / w : size; };
  const tintC = (cm, col) => { const T = cm.tint || (cm.tint = {}); if (T[col]) return T[col];
    const c = document.createElement('canvas'); c.width = cm.c.width; c.height = cm.c.height; const Y = c.getContext('2d'); Y.drawImage(cm.c, 0, 0); Y.globalCompositeOperation = 'source-in'; Y.fillStyle = col; Y.fillRect(0, 0, c.width, c.height); return (T[col] = c); };
  /* يرسم السطر كامل على كانفس جانبي (دقة 1 = بكسل تصميم) ويقسمه لأجزاء متصلة: جسم حروف موصولة · نقاط · علامات.
     يرجّع {w,h,base,size,comps[],a (ألفا)}. السطر مركزه (w/2) وخط أساسه base: ارسم الجزء عند (x - w/2 + cm.x0, y - base + cm.y0) */
  const GLY = new Map();
  const glyphs = (font, str) => {
    const key = font + '|' + str; let g = GLY.get(key); if (g) return g;
    const size = parseFloat((font.match(/(\d+(?:\.\d+)?)px/) || [0, 100])[1]), c = document.createElement('canvas'), Y = c.getContext('2d', { willReadFrequently: true });
    Y.font = font; Y.direction = 'rtl'; const w = Math.ceil(Y.measureText(str).width + size * 0.8), h = Math.ceil(size * 2.3), base = Math.round(size * 1.5);
    c.width = w; c.height = h; Y.font = font; Y.direction = 'rtl'; Y.textAlign = 'center'; Y.textBaseline = 'alphabetic'; Y.fillStyle = '#000'; Y.fillText(str, w / 2, base);
    const d = Y.getImageData(0, 0, w, h).data, N = w * h, a = new Uint8Array(N), lab = new Int32Array(N), comps = [], st = [];
    for (let p = 0; p < N; p++) a[p] = d[p * 4 + 3];
    for (let p = 0; p < N; p++) {
      if (lab[p] || !a[p]) continue;
      const cm = { id: comps.length + 1, x0: 1e9, y0: 1e9, x1: -1, y1: -1, area: 0, mass: 0, sx: 0, sy: 0 }; lab[p] = cm.id; st.push(p);
      while (st.length) { const q = st.pop(), x = q % w, y = (q / w) | 0, al = a[q];
        cm.area++; cm.mass += al; cm.sx += x * al; cm.sy += y * al; if (x < cm.x0) cm.x0 = x; if (x > cm.x1) cm.x1 = x; if (y < cm.y0) cm.y0 = y; if (y > cm.y1) cm.y1 = y;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; const r = yy * w + xx; if (!lab[r] && a[r]) { lab[r] = cm.id; st.push(r); } } }
      comps.push(cm);
    }
    comps.forEach(cm => { const cw = cm.x1 - cm.x0 + 1, ch = cm.y1 - cm.y0 + 1, s = document.createElement('canvas'); s.width = cw; s.height = ch;
      const S = s.getContext('2d'), im = S.createImageData(cw, ch), col = new Float32Array(cw), cnt = new Float32Array(cw);
      for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const q = (y + cm.y0) * w + x + cm.x0; if (lab[q] === cm.id) { im.data[(y * cw + x) * 4 + 3] = a[q]; col[x] += y * a[q]; cnt[x] += a[q]; } }
      S.putImageData(im, 0, 0); cm.c = s; cm.w = cw; cm.h = ch; cm.cx = cm.sx / cm.mass; cm.cy = cm.sy / cm.mass;
      cm.colY = col.map((v, i) => (cnt[i] ? v / cnt[i] : -1)); });
    g = { w, h, base, size, comps, a, ink: comps.reduce((b, c) => ({ x0: Math.min(b.x0, c.x0), y0: Math.min(b.y0, c.y0), x1: Math.max(b.x1, c.x1), y1: Math.max(b.y1, c.y1) }), { x0: 1e9, y0: 1e9, x1: -1, y1: -1 }) };
    if (fontOK(font, str)) GLY.set(key, g);   // الخط ما خلص تحميله؟ لا تخزّن (يرجع يحلّل الفريم الجاي)
    return g;
  };
  // نقطة/علامة = جزء صغير منفصل عن جسم الحرف (ممكن يلقط الهمزة والشدة — تنعامل مثل النقاط)
  const isDot = (cm, size) => cm.h < 0.34 * size && cm.w < 0.42 * size && cm.area < 0.06 * size * size;
  // صناديق الكلمات بنفس الخط والمقاس (بلا رسم) — لتلوين كلمة مفتاح
  const wordBoxes = (ctx, str, x, y, family, weight, size) => { const L = ctx.text.layout(ctx.X, str, { family, weight, size, maxWidth: 1e9 }); return ctx.text.drawLayout(ctx.X, L, x, y, { perWord: () => ({ skip: true }) }); };
  const inAcc = (B, acc, x) => (acc || []).some(i => B[i] && x >= B[i].x - 4 && x <= B[i].x + B[i].w + 4);
  // مثلث من صورة لمثلث بالتصميم (تحويل أفيني + قصّ) — أساس الإمالة الثلاثية بالكانفس
  const warpTri = (X, img, s, d) => {
    const [x0, y0, x1, y1, x2, y2] = s, [u0, v0, u1, v1, u2, v2] = d, den = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0); if (Math.abs(den) < 1e-6) return;
    const a = ((u1 - u0) * (y2 - y0) - (u2 - u0) * (y1 - y0)) / den, c = ((u2 - u0) * (x1 - x0) - (u1 - u0) * (x2 - x0)) / den, b = ((v1 - v0) * (y2 - y0) - (v2 - v0) * (y1 - y0)) / den, dd = ((v2 - v0) * (x1 - x0) - (v1 - v0) * (x2 - x0)) / den;
    const mx = (u0 + u1 + u2) / 3, my = (v0 + v1 + v2) / 3, inf = (u, v) => { const dx = u - mx, dy = v - my, l = Math.hypot(dx, dy) || 1; return [u + dx / l * 0.9, v + dy / l * 0.9]; };
    X.save(); X.beginPath(); X.moveTo(...inf(u0, v0)); X.lineTo(...inf(u1, v1)); X.lineTo(...inf(u2, v2)); X.closePath(); X.clip();
    X.transform(a, b, c, dd, u0 - a * x0 - c * y0, v0 - b * x0 - dd * y0); X.drawImage(img, 0, 0); X.restore();
  };

  /* 62 نقاط تنزل — السطر يطلع رسم بلا نقاط (مثل المصاحف الأولى) والنقاط تنزل وحدة وحدة من اليمين وتستقر بنقرة حبر، وآخرها يلوّن الكلمة المفتاح. ⛔ ممنوع على نص القرآن.
     o: {text, s, x=540, y=1000, size=260, gap=.08 (بين نقطة ونقطة), at (وقت استقرار آخر نقطة — wordTime الكلمة المفتاح؛ يحسب gap), accent:[رقم الكلمة], out} */
  FX.ijamDrop = (ctx, t, o) => {
    const { X, P, E, at } = ctx, x = pick(o, 'x', 540), y = pick(o, 'y', 1000), str = ctx.text.westernDigits(o.text);
    const size = fitSize(X, z => ctx.font('display', 400, z), str, o.size || 260, o.maxWidth || 920), font = ctx.font('display', 400, size), g = glyphs(font, str);
    const ko = o.out != null ? at(t, o.out, o.out + 0.45, 'cubicIn') : 0; if (t < o.s || ko >= 1) return;
    const dots = g.comps.filter(c => isDot(c, size)).sort((a, b) => b.cx - a.cx), body = g.comps.filter(c => !isDot(c, size)), n = dots.length;
    const fall = 0.42, t0 = o.s + 0.35, gap = o.at != null && n > 1 ? Math.max(0.02, (o.at - fall - t0) / (n - 1)) : pick(o, 'gap', 0.08), tEnd = t0 + Math.max(0, n - 1) * gap + fall;
    const B = o.accent ? wordBoxes(ctx, str, x, y, 'display', 400, size) : [], ka = at(t, tEnd, tEnd + 0.3, 'cubicOut'), ox = x - g.w / 2, oy = y - g.base - 40 * ko;
    X.save(); X.globalAlpha *= 1 - ko;
    const col = (cm, dx) => inAcc(B, o.accent, ox + cm.cx) && ka > 0 ? [P.ink, P.acc, ka] : [o.color || P.ink];
    const put = (cm, px, py, sx, sy, rot, al) => { const [c1, c2, k] = col(cm); X.save(); X.globalAlpha *= al; X.translate(px + cm.w / 2, py + cm.h / 2); if (rot) X.rotate(rot); X.scale(sx, sy);
      X.drawImage(tintC(cm, c1), -cm.w / 2, -cm.h / 2); if (c2) { X.globalAlpha *= k; X.drawImage(tintC(cm, c2), -cm.w / 2, -cm.h / 2); } X.restore(); };
    const a0 = at(t, o.s, o.s + 0.3, 'sineOut');
    body.forEach(cm => put(cm, ox + cm.x0, oy + cm.y0, 1, 1, 0, a0));
    dots.forEach((cm, i) => {
      const ts = t0 + i * gap, p = pr(t, ts, ts + fall); if (p <= 0) return;
      const k = E.backOut(p), land = ts + fall * 0.62, sq = t >= land ? Math.sin(Math.PI * pr(t, land, land + 0.12)) : 0;
      put(cm, ox + cm.x0, oy + cm.y0 - 180 * (1 - k) + sq * 3, 1 + 0.18 * sq, 1 - 0.3 * sq, (1 - E.cubicOut(p)) * Math.PI / 4, cl(p / 0.2));
      const pp = pr(t, land, land + 0.25);                             // 3 نقاط حبر
      if (pp > 0 && pp < 1) for (let j = 0; j < 3; j++) { const an = -Math.PI / 2 + (h2(i, j) - 0.5) * 2.4, v = 160 + 120 * h2(j, i + 9), tt = pp * 0.25;
        X.fillStyle = P.ink; X.globalAlpha = (1 - pp) * (1 - ko); X.beginPath(); X.arc(ox + cm.cx + Math.cos(an) * v * tt, oy + cm.y1 + Math.sin(an) * v * tt + 900 * tt * tt, 5 * (1 - pp) + 1.5, 0, 6.2832); X.fill(); X.globalAlpha = 1 - ko; }
    });
    X.restore();
  };

  /* 63 القلم يكتب — كل جزء متصل من الكلمة ينكتب بحافة قلم مايلة 70° (يمين←يسار)، والقلم يرفع بين الأجزاء، والحبر يطلع فاتح ويجف، والنقاط تنحط بنقرة بعد جزئها.
     الخط Aref Ruqaa لو محمّل (المحرّك)، وإلا خط العرض. o: {text, s, x=540, y=1000, size=250, per=.09 (ثانية لكل حرف), lift=.06, accent:[i], nib=true, family, out} */
  FX.qalamWrite = (ctx, t, o) => {
    const { X, P, E, at } = ctx, x = pick(o, 'x', 540), y = pick(o, 'y', 1000), str = ctx.text.westernDigits(o.text);
    const fam = o.family || (hasFace('Aref Ruqaa') ? 'Aref Ruqaa' : 'display'), wgt = fam === 'Aref Ruqaa' ? 700 : 400;
    const size = fitSize(X, z => ctx.font(fam, wgt, z), str, o.size || 250, o.maxWidth || 900), font = ctx.font(fam, wgt, size), g = glyphs(font, str);
    const ko = o.out != null ? at(t, o.out, o.out + 0.45, 'cubicIn') : 0; if (t < o.s || ko >= 1) return;
    const per = o.per || 0.09, lift = pick(o, 'lift', 0.06), SL = 0.364;                // ظل 70°
    // الترتيب: الأجسام من اليمين؛ كل علامة صغيرة تتبع الجسم اللي تحتها/فوقها
    if (!g.qalam) { const big = g.comps.filter(c => !isDot(c, g.size)).sort((a, b) => b.x1 - a.x1), small = g.comps.filter(c => isDot(c, g.size));
      big.forEach(b => (b.marks = []));
      small.forEach(m => { let best = null, bo = -1; big.forEach(b => { const ov = Math.min(m.x1, b.x1) - Math.max(m.x0, b.x0); if (ov > bo) { bo = ov; best = b; } }); if (!best || bo < 0) best = big.reduce((p, b) => (Math.abs(b.cx - m.cx) < Math.abs(p.cx - m.cx) ? b : p), big[0]); if (best) best.marks.push(m); });
      g.qalam = big; }
    const big = g.qalam, ox = x - g.w / 2, oy = y - g.base - 30 * ko, B = o.accent ? wordBoxes(ctx, str, x, y, fam, wgt, size) : [];
    let T = o.s; const sch = big.map(b => { const n = Math.max(1, Math.round(b.w / (size * 0.4))), d = per * n, r = { b, a: T, e: T + d }; T += d + lift; return r; });
    X.save(); X.globalAlpha *= 1 - ko; let nib = null;
    sch.forEach(({ b, a, e }, bi) => {
      const p = pr(t, a, e); if (p <= 0) return;
      const yc = b.h / 2, ex = lerp(b.w + yc * SL + 4, -yc * SL - 4, E.sineInOut(p)), px = ox + b.x0, py = oy + b.y0, acc = inAcc(B, o.accent, ox + b.cx), ka = acc ? at(t, e + 0.25, e + 0.55) : 0;
      const clipR = (x0) => { X.beginPath(); X.moveTo(px + x0 - yc * SL - 2, py - 4); X.lineTo(px + b.w + 4, py - 4); X.lineTo(px + b.w + 4, py + b.h + 4); X.lineTo(px + x0 + yc * SL + 2, py + b.h + 4); X.closePath(); };
      X.save(); if (p < 1) { clipR(ex); X.clip(); } X.drawImage(tintC(b, o.color || P.ink), px, py); if (ka > 0) { X.globalAlpha *= ka; X.drawImage(tintC(b, P.acc), px, py); } X.restore();
      // حبر مبلول: شريط ورا الحافة بلون فاتح يغمق خلال .35 ث
      const v = b.w / (e - a), band = Math.max(18, v * 0.35), wet = 1 - pr(t, e, e + 0.35);
      if (wet > 0) { const Wc = FX._qw || (FX._qw = document.createElement('canvas')); Wc.width = b.w; Wc.height = b.h; const Y = Wc.getContext('2d');
        Y.drawImage(tintC(b, P.hi || P.acc), 0, 0); Y.globalCompositeOperation = 'destination-in'; const gr = Y.createLinearGradient(ex - yc * SL, 0, ex + band, 0);
        gr.addColorStop(0, 'rgba(0,0,0,' + (0.95 * wet) + ')'); gr.addColorStop(0.25, 'rgba(0,0,0,' + (0.8 * wet) + ')'); gr.addColorStop(1, 'rgba(0,0,0,0)'); Y.fillStyle = gr; Y.fillRect(0, 0, b.w, b.h);
        X.save(); if (p < 1) { clipR(ex); X.clip(); } X.drawImage(Wc, px, py); X.restore(); }
      if (p < 1) { const cx = Math.round(cl(ex, 0, b.w - 1)), cy = b.colY[cx] >= 0 ? b.colY[cx] : yc; nib = [px + ex, py + cy]; }
      b.marks.forEach((m, j) => { const tm = e + 0.04 + j * 0.05, k = at(t, tm, tm + 0.12, 'cubicOut'); if (k <= 0) return; const s2 = 1.4 - 0.4 * k, mc = inAcc(B, o.accent, ox + m.cx) && at(t, e + 0.25, e + 0.55) > 0 ? P.acc : (o.color || P.ink);
        X.save(); X.globalAlpha *= cl(k * 2); X.translate(ox + m.x0 + m.w / 2, oy + m.y0 + m.h / 2); X.scale(s2, s2); X.drawImage(tintC(m, mc), -m.w / 2, -m.h / 2); X.restore(); });
      if (!nib && bi < sch.length - 1 && t > e && t < sch[bi + 1].a) { const n2 = sch[bi + 1].b, q = pr(t, e, sch[bi + 1].a), sx = n2.x0 + n2.w + yc * SL; nib = [lerp(px, ox + sx, q), lerp(py + yc, oy + n2.y0 + n2.h / 2, q) - 26 * Math.sin(Math.PI * q)]; }
    });
    if (o.nib !== false && nib && t < T + 0.1) { X.save(); X.translate(nib[0], nib[1]); X.rotate(-(90 - 70) * Math.PI / 180 + Math.PI / 2); shd(X, 10, 6, 0.25); X.fillStyle = P.acc; X.beginPath(); X.roundRect(-6, -46, 12, 46, 3); X.fill(); noShd(X); X.restore(); }
    X.restore();
  };

  /* 64 كلمة بالفيديو — كلمة ضخمة فوق لون الخلفية، والفيديو الحي يشتغل داخل حروفها بس. وعلى o.out الكاميرا تدخل أعرض نقطة بالحرف لين الفيديو يصير الشاشة كلها (قطع مطابق).
     o: {text (كلمة أو كلمتين), s, out, video:(Y)=>{} (MV.video), x=540, y=1060, w=960, stroke=true} — بعد out ارجع لـvideo بنفسك */
  FX.videoText = (ctx, t, o) => {
    const { X, P, E, at } = ctx; if (t < o.s) return;
    const str = ctx.text.westernDigits(o.text), x = pick(o, 'x', 540), y = pick(o, 'y', 1060);
    X.save(); X.font = ctx.font('display', 400, 100); const w100 = X.measureText(str).width; X.restore();
    const size = Math.min(o.size || 640, 100 * (o.w || 960) / w100), font = ctx.font('display', 400, size);
    const kz = o.out != null ? E.expoIn(pr(t, o.out - 0.6, o.out - 0.1)) : 0;
    if (kz >= 1) { if (o.video) o.video(X); return; }
    // أعرض نقطة داخل الحروف (مسافة عن الحافة — شامفر على نسخة ربع)
    const gs = glyphs(ctx.font('display', 400, size / 4), str);
    if (!gs.thick) { const { w, h, a } = gs, D = new Float32Array(w * h); for (let i = 0; i < w * h; i++) D[i] = a[i] > 127 ? 1e6 : 0;
      for (let yy = 1; yy < h; yy++) for (let xx = 1; xx < w - 1; xx++) { const i = yy * w + xx; if (D[i]) D[i] = Math.min(D[i], D[i - 1] + 1, D[i - w] + 1, D[i - w - 1] + 1.41, D[i - w + 1] + 1.41); }
      let best = 0, bi = 0; for (let yy = h - 2; yy >= 0; yy--) for (let xx = w - 2; xx > 0; xx--) { const i = yy * w + xx; if (D[i]) { D[i] = Math.min(D[i], D[i + 1] + 1, D[i + w] + 1, D[i + w + 1] + 1.41, D[i + w - 1] + 1.41); if (D[i] > best) { best = D[i]; bi = i; } } }
      gs.thick = [(bi % w - w / 2) * 4, ((bi / w | 0) - gs.base) * 4]; }
    const F = [x + gs.thick[0], y + gs.thick[1]], kin = at(t, o.s, o.s + 0.35, 'expoOut'), sc = (0.85 + 0.15 * kin) * (1 + 13 * kz), cy0 = y - size * 0.3;
    X.fillStyle = P.bg; X.fillRect(0, 0, 1080, 1920);
    const tr = Y => { Y.translate(F[0], F[1]); Y.scale(1 + 13 * kz, 1 + 13 * kz); Y.translate(-F[0], -F[1]); Y.translate(x, cy0); Y.scale(0.85 + 0.15 * kin, 0.85 + 0.15 * kin); Y.translate(-x, -cy0); };
    const A = offC(X, 'vtA'); A.Y.save(); tr(A.Y); A.Y.font = font; A.Y.direction = 'rtl'; A.Y.textAlign = 'center'; A.Y.fillStyle = '#000'; A.Y.fillText(str, x, y); A.Y.restore();
    const V = offC(X, 'vtV'); if (o.video) o.video(V.Y); else { V.Y.fillStyle = P.acc; V.Y.fillRect(0, 0, 1080, 1920); }
    V.Y.save(); V.Y.setTransform(1, 0, 0, 1, 0, 0); V.Y.globalCompositeOperation = 'destination-in'; V.Y.drawImage(A.c, 0, 0); V.Y.restore();   // الفيديو داخل الحروف بس
    putC(X, V.c, cl(kin * 3));
    if (o.stroke !== false && kz < 0.6) { X.save(); tr(X); X.font = font; X.direction = 'rtl'; X.textAlign = 'center'; X.lineJoin = 'round'; X.lineWidth = 3 / sc * (0.85 + 0.15 * kin); X.strokeStyle = P.ink; X.globalAlpha = cl(kin * 3) * (1 - kz / 0.6); X.strokeText(str, x, y); X.restore(); }
  };

  /* 65 ستيكر — لحظة «وقف!»: فلاش، الخلفية تصير لون الهوية بنقاط هافتون، وأنت مجمّد كستيكر بحد أبيض يتقشّر، وستيكر كلمة ينلزق. على o.out يرجع كل شي بالعكس.
     يحتاج قصّ (ماك) — personAt يرسم القصّ بوقت ثاني (MV.personAt). بلاه: الفريم كامل مجمّد صورة بولارويد بنفس التقشير (videoAt = MV.frameAt).
     o: {s, out, person, personAt:(Y,t)=>bool, video, videoAt:(Y,t)=>bool, text='وقف!'} */
  const halftone = (X, col, ink) => { const key = col + ink, me = FX._ht || (FX._ht = {}); let c = me[key];
    if (!c) { c = me[key] = document.createElement('canvas'); c.width = 540; c.height = 960; const Y = c.getContext('2d'); Y.scale(0.5, 0.5); Y.fillStyle = col; Y.fillRect(0, 0, 1080, 1920); Y.fillStyle = ink;
      Y.save(); Y.translate(540, 960); Y.rotate(0.35); for (let gy = -1200; gy < 1200; gy += 30) for (let gx = -800; gx < 800; gx += 30) { const r = 1.5 + 8 * Math.pow(vn2((gx + 900) / 260, (gy + 1300) / 260, 5), 1.6) * (0.4 + 0.6 * (gy + 1200) / 2400);
        Y.beginPath(); Y.arc(gx, gy, r, 0, 6.2832); Y.fill(); } Y.restore(); }
    X.drawImage(c, 0, 0, 1080, 1920); };
  FX.stickerFreeze = (ctx, t, o) => {
    const { X, P, E, at } = ctx; if (t < o.s) { if (o.video) o.video(X); return; }
    const ko = o.out != null ? at(t, o.out, o.out + 0.3, 'cubicIn') : 0; if (ko >= 1) { if (o.video) o.video(X); return; }
    const frz = typeof o.personAt === 'function' && (typeof o.personAt.ok === 'function' ? !!o.personAt.ok(o.s) : true);
    if (ko > 0 && o.video) o.video(X);
    X.save(); X.globalAlpha *= 1 - ko; halftone(X, P.acc, rgba(P.onAcc || '#FFFFFF', 0.2));
    const kp = E.backOut(pr(t, o.s + 0.06, o.s + 0.42)) * (1 - ko), m = X.getTransform().a, piv = [540, 1250];
    const peel = Y => { Y.translate(piv[0], piv[1] - 18 * kp); Y.rotate(-4 * kp * Math.PI / 180); Y.scale(1 - 0.08 * kp, 1 - 0.08 * kp); Y.translate(-piv[0], -piv[1]); };
    if (frz) {
      const A = offC(X, 'sfA'); A.Y.save(); peel(A.Y); o.personAt(A.Y, o.s); A.Y.restore();
      const Bc = offC(X, 'sfB'); Bc.Y.save(); Bc.Y.setTransform(1, 0, 0, 1, 0, 0); for (let i = 0; i < 16; i++) { const an = i * 6.2832 / 16; Bc.Y.drawImage(A.c, Math.cos(an) * 16 * m, Math.sin(an) * 16 * m); }
      Bc.Y.globalCompositeOperation = 'source-in'; Bc.Y.fillStyle = '#FFFFFF'; Bc.Y.fillRect(0, 0, Bc.c.width, Bc.c.height); Bc.Y.restore();
      X.save(); X.setTransform(1, 0, 0, 1, 0, 0); X.shadowColor = rgba(P.ink, 0.3 + 0.15 * kp); X.shadowBlur = (10 + 16 * kp) * m; X.shadowOffsetX = (6 + 8 * kp) * m; X.shadowOffsetY = (8 + 10 * kp) * m; X.drawImage(Bc.c, 0, 0); X.restore();
      putC(X, A.c);
    } else {                                                   // بولارويد: الفريم كامل مجمّد
      const R = { x: 170, y: 300, w: 740, h: 1000 }; X.save(); peel(X); shd(X, 16 + 24 * kp, 10 + 12 * kp, 0.3); X.fillStyle = '#FFFFFF'; X.fillRect(R.x - 24, R.y - 24, R.w + 48, R.h + 140); noShd(X);
      X.save(); X.beginPath(); X.rect(R.x, R.y, R.w, R.h); X.clip(); const sc = Math.max(R.w / 1080, R.h / 1920); X.translate(R.x + R.w / 2, R.y + R.h * 0.34); X.scale(sc, sc); X.translate(-540, -1920 * 0.34);
      if (!(o.videoAt && o.videoAt(X, o.s)) && o.video) o.video(X); X.restore(); X.restore();
    }
    const ts = o.s + 0.2, kt = at(t, ts, ts + 0.25, 'backOut') * (1 - (o.out != null ? at(t, o.out - 0.12, o.out + 0.1, 'cubicIn') : 0));
    if (o.text !== null && kt > ON) { const s = o.text || 'وقف!', size = 130; X.save(); X.translate(560, 1420); X.rotate(3 * Math.PI / 180); const z = 1.3 - 0.3 * kt; X.scale(z, z); X.globalAlpha *= cl(kt * 3);
      X.font = ctx.font('display', 400, size); const w = Math.min(760, X.measureText(s).width) + 110, h = size * 1.45;
      shd(X, 22, 12, 0.3); X.fillStyle = '#FFFFFF'; X.beginPath(); X.roundRect(-w / 2 - 14, -h / 2 - 14, w + 28, h + 28, 40); X.fill(); noShd(X);
      X.fillStyle = P.ink; X.beginPath(); X.roundRect(-w / 2, -h / 2, w, h, 28); X.fill();
      ctx.text(X, s, 0, size * 0.36, { family: 'display', size, color: '#FFFFFF', maxWidth: 740 }); X.restore(); }
    const fl = pr(t, o.s, o.s + 0.05); if (fl < 1) { X.fillStyle = 'rgba(255,255,255,' + (0.6 * (1 - fl)) + ')'; X.fillRect(0, 0, 1080, 1920); }
    X.restore();
  };

  /* 66 حروف تتلاصق — الكلمة تطلع حروف منفصلة (كل حرف بشكله المنفرد = ZWNJ)، وعلى at تنسحب لبعض وتتلاصق وتصير الكلمة المتصلة بلمعة على نقاط الوصل ورجّة ومطّة.
     o: {text (كلمة وحدة), s, at (وقت التلاصق — wordTime)، x=540, y=1000, size=260, gap=60, color, out} */
  const JD = new Set('بتثجحخسشصضطظعغفقكلمنهيئىـپچگکیڤ'.split('')), JR = new Set('اأإآدذرزوؤةٱژ'.split(''));
  FX.joinSnap = (ctx, t, o) => {
    const { X, P, E, at } = ctx; if (t < o.s) return;
    const x = pick(o, 'x', 540), y = pick(o, 'y', 1000), str = ctx.text.westernDigits(o.text).trim(), size0 = fitSize(X, z => ctx.font('display', 400, z), str, o.size || 260, 820), font0 = ctx.font('display', 400, size0);
    const ko = o.out != null ? at(t, o.out, o.out + 0.4, 'cubicIn') : 0; if (ko >= 1) return;
    const U = []; for (const ch of str) { if (/[ً-ٰٟ]/.test(ch) && U.length) U[U.length - 1] += ch; else U.push(ch); }
    X.save(); X.font = font0; X.direction = 'rtl'; const W0 = U.map(u => X.measureText(u).width); X.restore();
    const spread0 = W0.reduce((a, b) => a + b, 0) + pick(o, 'gap', 60) * (U.length - 1), fz = spread0 > 960 ? 960 / spread0 : 1, size = size0 * fz, font = ctx.font('display', 400, size);   // الحروف المنفصلة لازم تدخل الشاشة
    X.save(); X.font = font; X.direction = 'rtl'; const W = U.map(u => X.measureText(u).width), Wj = X.measureText(str).width; X.restore();
    const n = U.length, sw = W.reduce((a, b) => a + b, 0), snapT = o.at != null ? o.at : o.s + 1.3, gEnd = n > 1 ? Math.max((Wj - sw) / (n - 1), -size * 0.04) : 0;   // يتلامسون بلا تراكب، والقفزة للعرض المتصل = اللصقة
    const kj = E.expoIn(pr(t, snapT - 0.35, snapT)), G0 = pick(o, 'gap', 60) * fz, G = lerp(G0, gEnd, kj), tot = sw + G * (n - 1), sw2 = pr(t, snapT, snapT + 0.06);
    const shake = t >= snapT ? 4 * (1 - pr(t, snapT, snapT + 0.18)) * Math.sin(t * 90) : 0, rub = t >= snapT ? 1 + 0.04 * Math.exp(-6 * (t - snapT)) * Math.cos(18 * (t - snapT)) : 1;
    X.save(); X.globalAlpha *= 1 - ko; X.translate(x + shake, y); X.scale(rub, 1); X.translate(-x, -y);
    if (sw2 < 1) { let r = x + tot / 2;
      U.forEach((u, i) => { const ka = at(t, o.s + i * 0.06, o.s + i * 0.06 + 0.35, 'backOut'), cx = r - W[i] / 2, rot = (h2(i, 31) - 0.5) * 8 * Math.PI / 180 * (1 - kj), fy = 10 * Math.sin(t * 3 + i) * (1 - kj);
        r -= W[i] + G; if (ka <= ON) return;
        X.save(); X.globalAlpha *= cl(ka * 2) * (1 - sw2); X.translate(cx, y - size * 0.3 + fy); X.rotate(rot); X.scale(0.6 + 0.4 * ka, 0.6 + 0.4 * ka);
        ctx.text(X, u, 0, size * 0.3, { family: 'display', size, color: o.color || P.ink }); X.restore(); }); }
    if (sw2 > 0) { ctx.text(X, str, x, y, { family: 'display', size, color: o.color || P.ink, alpha: sw2 });
      const kf = pr(t, snapT, snapT + 0.25); if (kf < 1) { let acc = 0; const f = Wj / sw;
        for (let i = 0; i < n - 1; i++) { acc += W[i]; const a = U[i][0], b = U[i + 1][0]; if (!(JD.has(a) && (JD.has(b) || JR.has(b)))) continue;
          const bx = x + Wj / 2 - acc * f, by = y - size * 0.22; X.save(); X.globalAlpha *= 0.75 * (1 - kf); X.strokeStyle = P.acc; X.lineWidth = 5; X.beginPath(); X.arc(bx, by, 10 + 46 * E.cubicOut(kf), 0, 6.2832); X.stroke();
          X.fillStyle = '#FFFFFF'; X.beginPath(); X.ellipse(bx, by, 5 * (1 - kf) + 1, size * 0.22 * (1 - kf) + 2, 0, 0, 6.2832); X.fill(); X.restore(); } } }
    X.restore();
  };

  /* 67 كوفي مربع — الكلمة تنبني بلاط على شبكة (مثل الخط الكوفي المربع): الشبكة ترتسم، الخلايا تنقلب 90° عمود عمود من اليمين، وبعدين ترجع للنص الحاد بنفس المكان (أو تظل كوفي).
     o: {text, s, x=540, y=960 (مركز), w=920, rows=16, accent:[i], end='text'|'kufi', resolve (وقت الرجوع للنص، افتراضي بعد ما تخلص الخلايا بـ.6), out} */
  FX.kufiGrid = (ctx, t, o) => {
    const { X, P, E, at } = ctx; if (t < o.s) return;
    const ko = o.out != null ? at(t, o.out, o.out + 0.4, 'cubicIn') : 0; if (ko >= 1) return;
    const str = ctx.text.westernDigits(o.text), x = pick(o, 'x', 540), y = pick(o, 'y', 960), rows = o.rows || 16, RS = 300, g = glyphs(ctx.font('kufi', 900, RS), str), I = g.ink;
    const key = 'k' + rows; if (!g[key]) { const c0 = (I.y1 - I.y0 + 1) / rows, cols = Math.ceil((I.x1 - I.x0 + 1) / c0), gx0 = (I.x0 + I.x1) / 2 - cols * c0 / 2, cells = [];
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { let s = 0, m = 0; const xa = Math.round(gx0 + c * c0), ya = Math.round(I.y0 + r * c0), xb = Math.round(gx0 + (c + 1) * c0), yb = Math.round(I.y0 + (r + 1) * c0);
        for (let yy = ya; yy < yb; yy++) for (let xx = xa; xx < xb; xx++) { m++; if (xx >= 0 && xx < g.w && yy >= 0 && yy < g.h) s += g.a[yy * g.w + xx]; }
        if (m && s / m > 127) cells.push({ r, c, gx: gx0 + (c + 0.5) * c0 }); }
      g[key] = { c0, cols, gx0, cells, cxm: gx0 + cols * c0 / 2, cym: I.y0 + rows * c0 / 2 }; }
    const K = g[key], fit = Math.min((o.w || 920) / (K.cols * K.c0), 860 / (rows * K.c0)), cs = K.c0 * fit, GW = K.cols * cs, GH = rows * cs, gx = x - GW / 2, gy = y - GH / 2;
    const B = o.accent ? wordBoxes(ctx, str, g.w / 2, g.base, 'kufi', 900, RS) : [], tCells = o.s + 0.3 + (K.cols - 1) * 0.018 + 0.3, res = o.end === 'kufi' ? Infinity : (o.resolve != null ? o.resolve : tCells + 0.6);
    const kr = at(t, res, res + 0.4, 'cubicInOut');
    X.save(); X.globalAlpha *= 1 - ko;
    // الشبكة
    const kg = at(t, o.s, o.s + 0.3, 'cubicOut') * (1 - at(t, tCells, tCells + 0.4)); if (kg > 0) { X.save(); X.strokeStyle = P.mut; X.globalAlpha *= 0.3 * Math.min(1, kg * 3); X.lineWidth = 1.5; X.beginPath();
      for (let c = -1; c <= K.cols + 1; c++) { const xx = gx + GW - c * cs; X.moveTo(xx, gy - cs); X.lineTo(xx, gy - cs + (GH + 2 * cs) * kg); }
      for (let r = -1; r <= rows + 1; r++) { const yy = gy + r * cs; X.moveTo(gx + GW + cs, yy); X.lineTo(gx + GW + cs - (GW + 2 * cs) * kg, yy); } X.stroke(); X.restore(); }
    if (kr < 1) { X.save(); X.globalAlpha *= 1 - kr; const ins = cs * 0.04;
      K.cells.forEach(cl2 => { const ci = K.cols - 1 - cl2.c, d = o.s + 0.3 + ci * 0.018 + 0.03 * h2(cl2.r, cl2.c), k = E.backOut(pr(t, d, d + 0.22)); if (k <= ON) return;
        const cx = gx + (cl2.c + 0.5) * cs, cy = gy + (cl2.r + 0.5) * cs, sx = k * (1 - 0.15 * kr);
        X.fillStyle = inAcc(B, o.accent, cl2.gx) ? P.acc : (o.color || P.ink); X.fillRect(cx - (cs / 2 - ins) * sx, cy - (cs / 2 - ins) * (1 - 0.15 * kr), (cs - 2 * ins) * sx, (cs - 2 * ins) * (1 - 0.15 * kr)); });
      X.restore(); }
    if (kr > 0) { const tx = x + (g.w / 2 - K.cxm) * fit, ty = y + (g.base - K.cym) * fit, L = ctx.text.layout(X, str, { family: 'kufi', weight: 900, size: RS * fit, maxWidth: 1e9 });
      X.save(); X.globalAlpha *= kr; ctx.text.drawLayout(X, L, tx, ty, { align: 'center', perWord: i => ({ color: (o.accent || []).includes(i) ? P.acc : (o.color || P.ink) }) }); X.restore(); }
    X.restore();
  };

  /* 68 شعاع الربط — عقد (أيقونة + اسم) حول مركز، ومسارات منحنية بينها، وشعاع ضوء يمشي عليها ويعيد، والعقدة تنبض لما يوصلها. المهم (المركز) يطلع أول.
     o: {s, hub:{label, icon}, nodes:[{label, icon}] (أكثر شي 6؛ icon: 'doc'|'mail'|'cal'|'chat'|'sheet'|'folder'|'spark' أو صورة), dur=1.6, y=900, out} */
  const ICON = (Y, k, c, c2) => { Y.save(); Y.strokeStyle = c; Y.fillStyle = c; Y.lineWidth = 5; Y.lineJoin = 'round'; Y.lineCap = 'round'; Y.beginPath();
    if (k === 'mail') { Y.roundRect(-30, -21, 60, 42, 6); Y.moveTo(-28, -18); Y.lineTo(0, 4); Y.lineTo(28, -18); Y.stroke(); }
    else if (k === 'cal') { Y.roundRect(-28, -24, 56, 52, 8); Y.stroke(); Y.fillRect(-28, -24, 56, 14); for (let i = 0; i < 6; i++) Y.fillRect(-18 + (i % 3) * 14, 0 + Math.floor(i / 3) * 12, 8, 7); }
    else if (k === 'chat') { Y.roundRect(-30, -24, 60, 40, 14); Y.moveTo(-10, 16); Y.lineTo(-18, 28); Y.lineTo(2, 16); Y.stroke(); Y.fillStyle = c2 || c; for (let i = -1; i <= 1; i++) { Y.beginPath(); Y.arc(i * 14, -4, 4, 0, 6.2832); Y.fill(); } }
    else if (k === 'sheet') { Y.roundRect(-26, -30, 52, 60, 6); Y.moveTo(-26, -10); Y.lineTo(26, -10); Y.moveTo(-26, 10); Y.lineTo(26, 10); Y.moveTo(0, -30); Y.lineTo(0, 30); Y.stroke(); }
    else if (k === 'folder') { Y.moveTo(-32, -20); Y.lineTo(-10, -20); Y.lineTo(-4, -12); Y.lineTo(32, -12); Y.lineTo(32, 24); Y.lineTo(-32, 24); Y.closePath(); Y.stroke(); }
    else if (k === 'spark') { for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; Y.moveTo(0, 0); Y.quadraticCurveTo(Math.cos(a + 0.785) * 8, Math.sin(a + 0.785) * 8, Math.cos(a) * 34, Math.sin(a) * 34); Y.quadraticCurveTo(Math.cos(a - 0.785) * 8, Math.sin(a - 0.785) * 8, 0, 0); } Y.fill(); }
    else { Y.moveTo(-22, -30); Y.lineTo(10, -30); Y.lineTo(24, -16); Y.lineTo(24, 30); Y.lineTo(-22, 30); Y.closePath(); Y.stroke(); Y.beginPath(); Y.moveTo(-10, 0); Y.lineTo(12, 0); Y.moveTo(-10, 13); Y.lineTo(12, 13); Y.stroke(); }
    Y.restore(); };
  FX.beamConnect = (ctx, t, o) => {
    const { X, P, E, at } = ctx; if (t < o.s) return;
    const ko = o.out != null ? at(t, o.out, o.out + 0.4, 'cubicIn') : 0; if (ko >= 1) return;
    const N = (o.nodes || [{ label: 'الإيميل', icon: 'mail' }, { label: 'التقويم', icon: 'cal' }, { label: 'الملفات', icon: 'folder' }, { label: 'الجدول', icon: 'sheet' }, { label: 'الرسايل', icon: 'chat' }, { label: 'المستندات', icon: 'doc' }]).slice(0, 6);
    const hub = o.hub || { label: 'المساعد', icon: 'spark' }, cy = pick(o, 'y', 900), n = N.length, dur = o.dur || 1.6, H = [540, cy];
    const pos = N.map((_, i) => { const a = -Math.PI / 2 + (i + 0.5) * 6.2832 / n; return [540 + 340 * Math.cos(a), cy + 500 * Math.sin(a)]; });
    const paths = pos.map((p, i) => { const mx = (p[0] + H[0]) / 2, my = (p[1] + H[1]) / 2, dx = H[0] - p[0], dy = H[1] - p[1], l = Math.hypot(dx, dy), cv = (40 + 40 * h2(i, 3)) * (i % 2 ? 1 : -1);
      return `M${p[0].toFixed(1)} ${p[1].toFixed(1)} Q${(mx - dy / l * cv).toFixed(1)} ${(my + dx / l * cv).toFixed(1)} ${H[0]} ${H[1]}`; });
    X.save(); X.globalAlpha *= 1 - ko;
    const t0 = o.s + 0.95, pulses = new Array(n + 1).fill(0);
    paths.forEach((d, i) => { const kp = at(t, o.s + 0.35 + i * 0.08, o.s + 0.85 + i * 0.08, 'cubicInOut'); if (kp <= 0) return;
      X.save(); X.globalAlpha *= 0.35; ctx.drawPath(X, d, kp, { color: P.mut, width: 5 }); X.restore();
      if (t < t0) return; const inv = i % 2, ph = (t - t0 - i * 0.23) / dur; if (ph < 0) return; const f = ph - Math.floor(ph), seg = 0.22, head = f * (1 + seg), Pi = ctx.pathInfo(d), L = Pi.len;
      const ar = Math.floor(ph) >= 0 ? pr(t, t0 + i * 0.23 + Math.floor(ph) * dur + dur / (1 + seg), t0 + i * 0.23 + Math.floor(ph) * dur + dur / (1 + seg) + 0.4) : 0;
      if (ar > 0 && ar < 1) pulses[inv ? i + 1 : 0] = Math.max(pulses[inv ? i + 1 : 0], 1 - ar);
      const K = 10; for (let j = 0; j < K; j++) { const a = head - seg + seg * j / K, b = head - seg + seg * (j + 1) / K, ca = cl(a), cb = cl(b); if (cb <= ca) continue; const q = (j + 0.5) / K;
        const pa = Pi.at((inv ? 1 - ca : ca) * L), pb = Pi.at((inv ? 1 - cb : cb) * L); X.save(); X.globalAlpha *= Math.sin(Math.PI * q); X.strokeStyle = q > 0.7 ? (P.hi || P.acc) : P.acc; X.lineWidth = 8; X.lineCap = 'round';
        X.shadowColor = P.acc; X.shadowBlur = 14; X.beginPath(); X.moveTo(pa[0], pa[1]); X.lineTo(pb[0], pb[1]); X.stroke(); X.restore(); } });
    const node = (p, it, k, r, hubN, pu) => { if (k <= ON) return; X.save(); X.translate(p[0], p[1]); X.scale(k, k);
      if (pu > 0) { X.strokeStyle = P.acc; X.lineWidth = 5; X.globalAlpha *= pu; X.beginPath(); X.arc(0, 0, r + 8 + 22 * (1 - pu), 0, 6.2832); X.stroke(); X.globalAlpha = (1 - ko); }
      shd(X, 30, 12, 0.18); X.fillStyle = hubN ? P.acc : '#FFFFFF'; X.beginPath(); X.arc(0, 0, r, 0, 6.2832); X.fill(); noShd(X);
      if (it.icon && typeof it.icon === 'object') { X.save(); X.beginPath(); X.arc(0, 0, r * 0.62, 0, 6.2832); X.clip(); X.drawImage(it.icon, -r * 0.62, -r * 0.62, r * 1.24, r * 1.24); X.restore(); }
      else { X.save(); X.scale(r / 62, r / 62); ICON(X, it.icon, hubN ? (P.onAcc || '#fff') : P.ink, P.acc); X.restore(); }
      if (it.label) ctx.text(X, it.label, 0, r + 60, { family: 'body', weight: 700, size: hubN ? 50 : 44, color: P.ink, maxWidth: 260 }); X.restore(); };
    pos.forEach((p, i) => node(p, N[i], at(t, o.s + 0.2 + i * 0.08, o.s + 0.6 + i * 0.08, 'backOut'), 84, false, pulses[i + 1]));
    node(H, hub, at(t, o.s, o.s + 0.4, 'backOut'), 110, true, pulses[0]);
    X.restore();
  };

  /* 69 صفحة كتاب عربي — الكتاب العربي كعبه يمين، فالصفحة تنقلب من حافتها اليسار لليمين: خط طي مايل يمشي، الطيّة ورق بظهر الصفحة الباهت، وظل على المشهد الجديد.
     o: {s, dur=.8, A, B, tilt=8 (درجات), paper=P.bg} */
  FX.pageTurnRTL = (ctx, t, o) => {
    const { X, P, E } = ctx, k = E.cubicInOut(pr(t, o.s, o.s + (o.dur || 0.8)));
    if (k <= 0.001) { o.A(X); return; } if (k >= 0.999) { o.B(X); return; }
    const th = (o.tilt == null ? 8 : o.tilt) * Math.PI / 180, xf = lerp(-260, 1340, k), BIG = 3000;
    const frame = () => { X.translate(540, 960); X.rotate(th); X.translate(-540, -960); }, unframe = () => { X.translate(540, 960); X.rotate(-th); X.translate(-540, -960); };
    X.save(); frame(); X.beginPath(); X.rect(xf, -BIG, BIG, 3 * BIG); X.clip(); unframe(); o.A(X); X.restore();          // A: يمين الطي
    X.save(); frame(); X.beginPath(); X.rect(-BIG, -BIG, xf + BIG, 3 * BIG); X.clip(); unframe(); o.B(X); frame();       // B: يسار الطي + ظل الصفحة
    const sg = X.createLinearGradient(xf, 0, xf - 60, 0); sg.addColorStop(0, 'rgba(0,0,0,.28)'); sg.addColorStop(1, 'rgba(0,0,0,0)'); X.fillStyle = sg; X.fillRect(xf - 60, -BIG, 60, 3 * BIG); X.restore();
    const fw = xf + 260;                                                                                                       // الطيّة = انعكاس [−260, xf] على خط الطي
    X.save(); frame(); X.beginPath(); X.rect(xf, -BIG, Math.max(0, fw), 3 * BIG); X.clip();
    X.save(); X.shadowColor = 'rgba(0,0,0,.3)'; X.shadowBlur = 40; X.shadowOffsetX = 14; X.fillStyle = o.paper || P.bg; X.fillRect(xf, -BIG, Math.max(0, fw), 3 * BIG); X.restore();
    X.save(); X.globalAlpha = 0.15; X.translate(2 * xf, 0); X.scale(-1, 1); unframe(); o.A(X); X.restore();               // ظهر الصفحة: A معكوس على خط الطي
    const g = X.createLinearGradient(xf, 0, xf + Math.max(1, fw), 0); g.addColorStop(0, 'rgba(0,0,0,.22)'); g.addColorStop(0.3, 'rgba(0,0,0,.04)'); g.addColorStop(0.75, 'rgba(255,255,255,.14)'); g.addColorStop(1, 'rgba(0,0,0,.08)');
    X.fillStyle = g; X.fillRect(xf, -BIG, Math.max(1, fw), 3 * BIG); X.restore();
  };

  /* 70 أشعة من وراك — أشعة ضوء تطلع من ورا راسك وتلف ببطء ونَفَسها يتغير. بالقصّ (ماك): الفيديو ← الأشعة ← أنت. بلاه: أشعة نازلة من فوق مثل ضوء شباك بـscreen.
     o: {s, out, person, video, at=[540,600] (ورا الراس), n=18, spin=4 (درجة/ث), color=P.hi, power=1} */
  FX.lightRays = (ctx, t, o) => {
    const { X, P, at } = ctx; if (o.video) o.video(X); if (t < o.s) return;
    const kin = at(t, o.s, o.s + 0.8, 'sineOut') * (o.out != null ? 1 - at(t, o.out, o.out + 0.6, 'sineIn') : 1) * (o.power || 1); if (kin <= 0.001) return;
    const PM = hasP(o), n = o.n || 18, col = o.color || P.hi || P.acc, rot = (o.spin == null ? 4 : o.spin) * (t - o.s) * Math.PI / 180;
    const [ax, ay] = PM ? (o.at || [540, 600]) : [760, -160], R = PM ? 1500 : 2400;
    X.save(); X.globalCompositeOperation = PM ? 'lighter' : 'screen'; X.globalAlpha *= PM ? 0.55 * kin : 0.38 * kin;
    const gr = X.createRadialGradient(ax, ay, 0, ax, ay, R); gr.addColorStop(0, col); gr.addColorStop(0.35, rgba(col, 0.55)); gr.addColorStop(1, rgba(col, 0)); X.fillStyle = gr;
    X.beginPath();
    for (let i = 0; i < n; i++) { const base = PM ? i * 6.2832 / n + rot : Math.PI * (0.32 + 0.5 * i / n) + rot * 0.3, w = (0.035 + 0.05 * (ctx.noise1(t * 0.6 + i * 3.1, i) * 0.5 + 0.5)) * (PM ? 1 : 0.6);
      const al = 0.5 + 0.5 * ctx.noise1(t * 0.8 + i * 1.7, 50 + i); if (al < 0.15) continue;
      X.moveTo(ax, ay); X.lineTo(ax + Math.cos(base - w) * R, ay + Math.sin(base - w) * R); X.lineTo(ax + Math.cos(base + w) * R, ay + Math.sin(base + w) * R); X.closePath(); }
    X.fill();
    const glow = X.createRadialGradient(ax, ay, 0, ax, ay, PM ? 420 : 900); glow.addColorStop(0, rgba(col, 0.9)); glow.addColorStop(1, rgba(col, 0)); X.fillStyle = glow; X.fillRect(0, 0, 1080, 1920);
    X.restore();
    if (PM) o.person(X);
  };

  /* 71 ميلة الفصل — الفيديو يصير لوح يميل بمنظور ثلاثي (يصغر ويلف) وعنوان الفصل يطفو قدامه من اليمين، يثبت، ويرجع. قاعدة: نفس الحركة لكل فصل بالفيديو.
     o: {s, out (وقت الرجوع؛ افتراضي s+2.2), video, title='النقطة الثانية', num='2', dur=.6, rotY=-22, rotX=8, scale=.72} */
  FX.tilt3D = (ctx, t, o) => {
    const { X, P, E, at } = ctx, dur = o.dur || 0.6, out = o.out != null ? o.out : o.s + 2.2;
    const k = at(t, o.s, o.s + dur, 'expoInOut') * (1 - at(t, out, out + dur, 'expoInOut'));
    if (k <= 0.001) { if (o.video) o.video(X); return; }
    const ay = (o.rotY == null ? -22 : o.rotY) * k * Math.PI / 180, ax = (o.rotX == null ? 8 : o.rotX) * k * Math.PI / 180, sc = 1 - (1 - (o.scale || 0.72)) * k, cx = 540 - 70 * k, cy = 960 - 120 * k, D = 2600;
    const proj = (u, v) => { const px = (u - 540) * sc, py = (v - 960) * sc, x1 = px * Math.cos(ay), z1 = -px * Math.sin(ay), y2 = py * Math.cos(ax) - z1 * Math.sin(ax), z2 = py * Math.sin(ax) + z1 * Math.cos(ax), f = D / (D + z2); return [cx + x1 * f, cy + y2 * f]; };
    const dk = darker(P.ink, P.bg), bg = X.createLinearGradient(0, 0, 0, 1920); bg.addColorStop(0, P.bg); bg.addColorStop(1, lum(P.bg) > 128 ? rgba(dk, 0.18) : P.bg);
    X.fillStyle = P.bg; X.fillRect(0, 0, 1080, 1920); X.save(); X.globalAlpha = k; X.fillStyle = bg; X.fillRect(0, 0, 1080, 1920); X.restore();
    const A = offC(X, 'tlA'); A.Y.save(); A.Y.beginPath(); A.Y.roundRect(0, 0, 1080, 1920, 40 * k / sc); A.Y.clip(); if (o.video) o.video(A.Y); A.Y.restore();
    const C = [proj(0, 0), proj(1080, 0), proj(1080, 1920), proj(0, 1920)];                                // ظل تحت اللوح
    X.save(); X.globalAlpha = 0.35 * k; X.shadowColor = 'rgba(0,0,0,.5)'; X.shadowBlur = 80; X.shadowOffsetY = 50; X.fillStyle = P.bg; X.beginPath(); C.forEach((p, i) => (i ? X.lineTo(p[0], p[1]) : X.moveTo(p[0], p[1]))); X.closePath(); X.fill(); X.restore();
    const m = X.getTransform(), gx = 9, gy = 16, s = m.a;
    for (let j = 0; j < gy; j++) for (let i = 0; i < gx; i++) { const u0 = 1080 * i / gx, u1 = 1080 * (i + 1) / gx, v0 = 1920 * j / gy, v1 = 1920 * (j + 1) / gy, a = proj(u0, v0), b = proj(u1, v0), c = proj(u1, v1), d = proj(u0, v1);
      warpTri(X, A.c, [u0 * s, v0 * s, u1 * s, v0 * s, u1 * s, v1 * s], [...a, ...b, ...c]); warpTri(X, A.c, [u0 * s, v0 * s, u1 * s, v1 * s, u0 * s, v1 * s], [...a, ...c, ...d]); }
    // لمعة على حافة اللوح
    X.save(); X.globalAlpha = 0.5 * k; X.strokeStyle = 'rgba(255,255,255,.6)'; X.lineWidth = 2; X.beginPath(); X.moveTo(...C[0]); X.lineTo(...C[1]); X.stroke(); X.restore();
    // العنوان يطفو قدام
    const kt = at(t, o.s + 0.25, o.s + 0.85, 'expoOut') * (1 - at(t, out - 0.15, out + 0.3, 'expoIn')); if (kt > ON && o.title !== null) {
      const title = o.title || 'النقطة الثانية', num = o.num == null ? '2' : String(o.num), size = 104;
      X.save(); X.translate(620 * (1 - kt), 1360); X.rotate(-0.035); X.font = ctx.font('display', 400, size); const tw = Math.min(600, X.measureText(title).width), R = 915;   // حافة الكرت اليمين داخل المنطقة الآمنة
      shd(X, 60, 30, 0.3); X.fillStyle = P.bg; X.beginPath(); X.roundRect(R - tw - 210, -100, tw + 210, 190, 34); X.fill(); noShd(X);
      X.fillStyle = P.acc; X.beginPath(); X.roundRect(R - 130, -70, 106, 128, 26); X.fill(); ctx.text(X, num, R - 77, 30, { family: 'num', weight: 900, size: 88, color: P.onAcc || '#fff', dir: 'ltr' });
      ctx.text(X, title, R - 156, 30, { family: 'display', size, align: 'right', color: P.ink, maxWidth: 600 }); X.restore(); }
  };

  /* 72 الجزيرة تتمدد — حبّة سودا فوق تتمدد بسبرنق لكرت (أيقونة، سطرين، ورقم يعد)، ووراها زجاج من الفيديو، وترجع حبّة وتختفي. فوقها y=170 (برّا المنطقة الممنوعة).
     o: {s, out (افتراضي s+2.1), video, title='وصلك متابع جديد', sub='من ريل اليوم', value=1000 (رقم يعد؛ null بلا رقم), prefix='+', icon (صورة) | 'check'} */
  FX.dynamicIsland = (ctx, t, o) => {
    const { X, P, E, at } = ctx; if (t < o.s) return; const out = o.out != null ? o.out : o.s + 2.1; if (t > out + 0.6) return;
    const sp = E.spring({ stiffness: 180, damping: 18 }), ke = sp(Math.max(0, t - o.s - 0.15)) * (t < out ? 1 : 1 - E.cubicInOut(pr(t, out, out + 0.35)));
    const appear = at(t, o.s, o.s + 0.15) * (1 - at(t, out + 0.35, out + 0.55)); if (appear <= 0) return;
    const w = lerp(220, 900, ke), h = lerp(64, 260, ke), r = lerp(32, 56, cl(ke)), x0 = 540 - w / 2, y0 = 170;
    X.save(); X.globalAlpha *= appear; shd(X, 50 * cl(ke), 20 * cl(ke), 0.35);
    X.fillStyle = '#0B0B0D'; X.beginPath(); X.roundRect(x0, y0, w, h, r); X.fill(); noShd(X);
    X.save(); X.beginPath(); X.roundRect(x0, y0, w, h, r); X.clip();
    if (o.video && ke > 0.05) { const S = FX._diS || (FX._diS = document.createElement('canvas')); S.width = 108; S.height = 192; const Y = S.getContext('2d'); Y.setTransform(0.1, 0, 0, 0.1, 0, 0); o.video(Y);
      X.globalAlpha *= 0.32 * cl(ke); X.imageSmoothingQuality = 'high'; X.drawImage(S, -20, -40, 1120, 2000); X.globalAlpha = appear; }
    const sh = X.createLinearGradient(0, y0, 0, y0 + h * 0.5); sh.addColorStop(0, 'rgba(255,255,255,.16)'); sh.addColorStop(1, 'rgba(255,255,255,0)'); X.fillStyle = sh; X.fillRect(x0, y0, w, h * 0.5);
    const kc = at(t, o.s + 0.3, o.s + 0.6, 'cubicOut') * (1 - at(t, out - 0.25, out, 'cubicIn'));
    if (kc > 0.01) { X.globalAlpha = appear * kc; const icx = x0 + w - 110, icy = y0 + h / 2;
      X.fillStyle = P.acc; X.beginPath(); X.arc(icx, icy, 62, 0, 6.2832); X.fill();
      if (o.icon && typeof o.icon === 'object') { X.save(); X.beginPath(); X.arc(icx, icy, 62, 0, 6.2832); X.clip(); X.drawImage(o.icon, icx - 62, icy - 62, 124, 124); X.restore(); }
      else { const kk = at(t, o.s + 0.45, o.s + 0.75, 'cubicOut'); ctx.drawPath(X, [[icx - 26, icy + 2], [icx - 6, icy + 22], [icx + 28, icy - 20]], kk, { color: P.onAcc || '#fff', width: 11, smooth: false }); }
      ctx.text(X, o.title || 'وصلك متابع جديد', icx - 96, icy - 8, { family: 'body', weight: 700, size: 44, align: 'right', color: '#FFFFFF', maxWidth: o.value === null ? 600 : 420 });
      ctx.text(X, o.sub || 'من ريل اليوم', icx - 96, icy + 50, { family: 'body', weight: 400, size: 34, align: 'right', color: 'rgba(255,255,255,.62)', maxWidth: o.value === null ? 600 : 420 });
      if (o.value !== null) { const v = o.value == null ? 1000 : +o.value, kn = E.cubicOut(pr(t, o.s + 0.35, o.s + 1.3));
        ctx.text(X, (o.prefix == null ? '+' : o.prefix) + ctx.num(Math.round(v * kn)), x0 + 60, icy + 28, { family: 'num', weight: 900, size: 78, align: 'left', color: P.acc, dir: 'ltr' }); } }
    X.restore(); X.restore();
  };

  /* 73 الحقيقة تنكشف — السطر مكتوب وكلمات مغطاة بأشرطة حبر خشنة؛ كل شريط ينكمش لليسار بوقت كلمته فتنكشف بلون الهوية، ومع آخر كشف ختم ينطبع برجّة.
     o: {text, s, hide:[رقم الكلمة], at:[وقت كشف كل كلمة مخفية] (wordTime)، step=.7, x=540, y=880, size=120, stamp='سري' (null بلا ختم), out} */
  FX.redact = (ctx, t, o) => {
    const { X, P, E, at } = ctx; if (t < o.s) return;
    const ko = o.out != null ? at(t, o.out, o.out + 0.4, 'cubicIn') : 0; if (ko >= 1) return;
    const size = o.size || 120, x = pick(o, 'x', 540), y = pick(o, 'y', 880), hide = o.hide || [0], step = o.step || 0.7;
    const T = j => (o.at && o.at[j] != null ? o.at[j] : o.s + 0.9 + j * step), last = T(hide.length - 1) + 0.3;
    const L = ctx.text.layout(X, o.text, { family: 'display', size, maxWidth: o.maxWidth || 900, lineHeight: 1.3 });
    const kst = o.stamp === null ? 0 : at(t, last + 0.1, last + 0.35, 'backOut'), sk = o.stamp === null ? 0 : 3 * (1 - pr(t, last + 0.25, last + 0.5)) * (t > last + 0.25 ? 1 : 0) * Math.sin(t * 80);
    X.save(); X.globalAlpha *= 1 - ko; X.translate(sk, sk * 0.6);
    const kin = at(t, o.s, o.s + 0.4, 'cubicOut');
    const B = ctx.text.drawLayout(X, L, x, y, { perWord: i => ({ alpha: kin, dy: 24 * (1 - kin), color: hide.includes(i) ? P.acc : (o.color || P.ink) }) });
    hide.forEach((wi, j) => { const b = B.find(q => q.i === wi); if (!b) return; const kb = at(t, o.s + 0.05 + j * 0.06, o.s + 0.35 + j * 0.06, 'expoOut'), kr = E.expoInOut(pr(t, T(j), T(j) + 0.3)), w = (b.w + 36) * kb * (1 - kr); if (w < 4 || kr >= 0.995) return;
      const bx = b.x - 18, by = b.y + size * 0.12, bh = size * 1.0, rot = (h2(wi, 4) - 0.5) * 2 * Math.PI / 180;
      X.save(); X.translate(bx, by + bh / 2); X.rotate(rot); X.fillStyle = darker(P.ink, P.bg); X.beginPath(); const st = 14;
      X.moveTo(0, -bh / 2 + (h2(wi, 0) - 0.5) * 6); for (let xx = st; xx <= w; xx += st) X.lineTo(Math.min(xx, w), -bh / 2 + ctx.noise1(xx / 40, wi * 7) * 3);
      X.lineTo(w + ctx.noise1(1, wi) * 3, bh / 2); for (let xx = w - st; xx >= 0; xx -= st) X.lineTo(xx, bh / 2 + ctx.noise1(xx / 40, wi * 7 + 3) * 3); X.closePath(); X.fill(); X.restore(); });
    if (kst > ON) { const s = o.stamp || 'سري', ss = 1.6 - 0.6 * kst, b0 = B[0], sx = Math.max(230, Math.min(...B.map(q => q.x)) + 90), sy = Math.min(1500, Math.max(...B.map(q => q.base)) + size * 0.95);
      X.save(); X.translate(sx, sy); X.rotate(-8 * Math.PI / 180); X.scale(ss, ss); X.globalAlpha *= cl(kst * 2) * 0.92; X.font = ctx.font('display', 400, 110); const w = X.measureText(s).width + 90;
      X.strokeStyle = P.acc; X.lineWidth = 9; X.beginPath(); X.roundRect(-w / 2, -78, w, 146, 18); X.stroke(); X.lineWidth = 3; X.beginPath(); X.roundRect(-w / 2 + 13, -65, w - 26, 120, 11); X.stroke();
      ctx.text(X, s, 0, 32, { family: 'display', size: 110, color: P.acc });
      X.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 70; i++) { X.globalAlpha = 0.3; X.beginPath(); X.arc((h2(i, 1) - 0.5) * w, (h2(i, 2) - 0.5) * 140, 1 + 3 * h2(i, 3), 0, 6.2832); X.fill(); }
      X.restore(); }
    X.restore();
  };



  /* ═══ 75–87: توسعة البنك — الدفعة ب (17 أكتوبر) — نفس العقد: كل خاصية من t، الألوان من ctx.P، والكلمات العربية كاملة ═══
     الوجه (85 فقاعة، 86 كاميرا ثانية): o.face = MV.faceAt (دالة t→{x,y,w,h,mx,my} من face.js — scripts/36_facetrack.py، ماك) أو {x,y,w,h} ثابت أو [x,y] — بلاه مكان افتراضي. */
  const faceOf = (o, t, def) => {
    let f = typeof o.face === 'function' ? o.face(t) : o.face; if (!f) f = def; if (!f) return null;
    if (Array.isArray(f)) f = { x: f[0] - 150, y: f[1] - 185, w: 300, h: 370 };
    return { x: f.x, y: f.y, w: f.w, h: f.h, cx: f.x + f.w / 2, cy: f.y + f.h / 2, mx: f.mx != null ? f.mx : f.x + f.w / 2, my: f.my != null ? f.my : f.y + f.h * 0.78 };
  };
  const hexRGB = h => { const c = String(h || '#000').replace('#', ''), f = c.length === 3 ? c.split('').map(x => x + x).join('') : c; return [0, 2, 4].map(j => parseInt(f.slice(j, j + 2), 16)); };
  const mixC = (a, b, k) => { const A = hexRGB(a), B = hexRGB(b); return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], cl(k)))).join(',')})`; };
  const lighter = (a, b) => (lum(a) >= lum(b) ? a : b);
  const MONO = (w, s) => `${w} ${s}px Menlo, "SF Mono", Consolas, "DejaVu Sans Mono", monospace`;
  const invEase = (f, v) => { let lo = 0, hi = 1; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (f(m) < v) lo = m; else hi = m; } return (lo + hi) / 2; };
  // يرسم فيديو/فريم داخل مستطيل R (قصّ cover، الوجه على ثلث الطول) — draw = (Y)=>bool|void
  const fitIn = (X, R, rad, draw) => { X.save(); X.beginPath(); X.roundRect(R.x, R.y, R.w, R.h, rad || 0); X.clip();
    const sc = Math.max(R.w / 1080, R.h / 1920); X.translate(R.x + R.w / 2, R.y + R.h * 0.34); X.scale(sc, sc); X.translate(-540, -1920 * 0.34); draw(X); X.restore(); };
  const pill = (ctx, X, str, x, y, o) => { const size = o.size || 40; X.save(); X.font = ctx.font('body', 700, size); const w = Math.min(o.maxWidth || 400, X.measureText(str).width) + size * 1.1, h = size * 1.55;
    if (o.k != null) { X.translate(x, y); X.scale(o.k, o.k); X.translate(-x, -y); }
    shd(X, 24, 10, 0.25); X.fillStyle = o.bg; X.beginPath(); X.roundRect(x - w / 2, y - h / 2, w, h, h / 2); X.fill(); noShd(X);
    ctx.text(X, str, x, y + size * 0.36, { family: 'body', weight: 700, size, color: o.color, maxWidth: o.maxWidth || 400 }); X.restore(); };

  /* 75 نسخ مني — «فيه 3 أنواع ناس»: نسختين منك تطلع وراك يمين ويسار (أصغر وأغمق شوي) بفرق 0.12 ث مع ومضة تصفيقة، وعلى صدر كل نسخة ملصق. مع personAt النسخ متأخرة (0.2/0.4 ث) فتتحرك بإيقاع ثاني.
     يحتاج قصّ (ماك). بلاه: 3 كروت فيديو جنب بعض (videoAt = MV.frameAt للتأخير) والملصقات فوقها.
     o: {s, out, person, personAt:(Y,t)=>bool, video, videoAt:(Y,t)=>bool, labels:['يمين','النص','يسار'] (null بلا ملصقات), lag=[.2,.4], dx=300, scale=.78} */
  FX.cloneTrio = (ctx, t, o) => {
    const { X, P, E, at } = ctx; if (t < o.s) { if (o.video) o.video(X); return; }
    const ko = o.out != null ? at(t, o.out, o.out + 0.4, 'cubicIn') : 0; if (ko >= 1) { if (o.video) o.video(X); return; }
    const LB = o.labels === null ? null : (o.labels || ['المتردد', 'المتحمس', 'المنفّذ']), lag = o.lag || [0.2, 0.4], dx = o.dx || 300, sc = o.scale || 0.78, side = [1, -1];
    const kc = j => E.backOut(pr(t, o.s + 0.12 * j, o.s + 0.12 * j + 0.42)) * (1 - ko);
    const flash = j => { const p = pr(t, o.s + 0.12 * j, o.s + 0.12 * j + 0.12); return p > 0 && p < 1 ? 0.22 * (1 - p) : 0; };
    if (hasP(o)) {
      if (o.video) o.video(X);
      for (let j = 1; j >= 0; j--) { const k = kc(j); if (k <= ON) continue;
        const C = offC(X, 'ct' + j); C.Y.save(); placeP(C.Y, { x: side[j] * dx * k, s: lerp(0.94, sc, cl(k)) });
        if (!(typeof o.personAt === 'function' && o.personAt(C.Y, t - lag[j]))) o.person(C.Y); C.Y.restore();
        C.Y.save(); C.Y.setTransform(1, 0, 0, 1, 0, 0); C.Y.globalCompositeOperation = 'source-atop'; C.Y.fillStyle = 'rgba(0,0,0,.15)'; C.Y.fillRect(0, 0, C.c.width, C.c.height); C.Y.restore();
        X.save(); X.shadowColor = 'rgba(0,0,0,.28)'; X.shadowBlur = 40 * X.getTransform().a; putC(X, C.c, cl(k * 4)); X.restore();
        const bp = pr(t, o.s + 0.12 * j + 0.05, o.s + 0.12 * j + 0.4);                 // تصفيقة: خطوط تطلع من الكتف
        if (bp > 0 && bp < 1) { const cx = 540 + side[j] * dx, cy = 1920 - (1920 - 860) * sc; X.save(); X.strokeStyle = P.acc; X.lineCap = 'round'; X.lineWidth = 7 * (1 - bp) + 1; X.globalAlpha = 1 - bp;
          for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + side[j] * (0.2 + i * 0.26) - (side[j] < 0 ? 0 : 0), r0 = 190 + 120 * E.cubicOut(bp), r1 = r0 + 60 * (1 - bp) + 14;
            X.beginPath(); X.moveTo(cx + side[j] * Math.abs(Math.cos(a)) * r0 * 0.9, cy + Math.sin(a) * r0 * 0.9); X.lineTo(cx + side[j] * Math.abs(Math.cos(a)) * r1 * 0.9, cy + Math.sin(a) * r1 * 0.9); X.stroke(); } X.restore(); } }
      o.person(X);
      if (LB) [[0, 0], [1, -1], [2, 1]].forEach(([li, j]) => { const k = j < 0 ? at(t, o.s + 0.3, o.s + 0.6, 'backOut') * (1 - ko) : at(t, o.s + 0.12 * j + 0.2, o.s + 0.12 * j + 0.5, 'backOut') * (1 - ko); if (k <= ON || !LB[li]) return;
        pill(ctx, X, LB[li], j < 0 ? 540 : 540 + side[j] * dx, j < 0 ? 1500 : 1440, { bg: j < 0 ? P.acc : P.bg, color: j < 0 ? (P.onAcc || '#fff') : P.ink, size: 42, maxWidth: 150, k }); });
    } else {                                                                              // بديل: 3 كروت فيديو
      const k = ctx.E.expoInOut(pr(t, o.s, o.s + 0.6)) * (1 - ko), mid = lerpR(FULL, { x: 385, y: 600, w: 310, h: 551 }, k);
      X.fillStyle = P.bg; X.fillRect(0, 0, 1080, 1920);
      for (let j = 1; j >= 0; j--) { const kj = E.backOut(pr(t, o.s + 0.45 + 0.12 * j, o.s + 0.87 + 0.12 * j)) * (1 - ko); if (kj <= ON) continue;
        const cx = 540 + side[j] * 330 * kj, R = { x: cx - 155 * cl(kj), y: 600 + 275 * (1 - cl(kj)), w: 310 * cl(kj), h: 551 * cl(kj) };
        X.save(); shd(X, 40, 16, 0.25); X.fillStyle = P.ink; X.beginPath(); X.roundRect(R.x, R.y, R.w, R.h, 36); X.fill(); noShd(X); X.restore();
        fitIn(X, R, 36, Y => { if (!(o.videoAt && o.videoAt(Y, t - lag[j])) && o.video) o.video(Y); }); }
      X.save(); if (k > 0.02) { shd(X, 60 * k, 24 * k, 0.3 * k); X.fillStyle = P.ink; X.beginPath(); X.roundRect(mid.x, mid.y, mid.w, mid.h, 36 * k); X.fill(); noShd(X); } X.restore();
      fitIn(X, mid, 36 * k, Y => { if (o.video) o.video(Y); });
      if (LB) [[0, 0], [1, -1], [2, 1]].forEach(([li, j]) => { const kk = at(t, o.s + 0.6 + 0.12 * (j + 1), o.s + 0.9 + 0.12 * (j + 1), 'backOut') * (1 - ko); if (kk <= ON || !LB[li]) return;
        pill(ctx, X, LB[li], j < 0 ? 540 : 540 + side[j] * 330, 520, { bg: j < 0 ? P.acc : P.ink, color: j < 0 ? (P.onAcc || '#fff') : P.bg, size: 36, maxWidth: 200, k: kk }); });
    }
    const fl = Math.max(flash(0), flash(1)); if (fl > 0) { X.fillStyle = 'rgba(255,255,255,' + fl + ')'; X.fillRect(0, 0, 1080, 1920); }
  };

  /* 76 ستارة نقاط القلم — انتقال: معيّنات مايلة 45° (شكل نقطة القلم العربي) تكبر من نقطة البداية وتنتشر لين تغطي الشاشة بالمشهد الجديد، وحوافها بلون الهوية تختفي.
     o: {s, A, B, from=[540,960] (مثلاً مكان آخر نقطة بكلمة)، cell=90, speed=1400 (px/ث), dur=.28 (عمر المعيّن)} */
  FX.nuqtaCurtain = (ctx, t, o) => {
    const { X, P, E } = ctx, c = o.cell || 90, sp = o.speed || 1400, d = o.dur || 0.28, org = o.from || [540, 960];
    if (t < o.s) { o.A(X); return; }
    const maxD = Math.max(...[[0, 0], [1080, 0], [0, 1920], [1080, 1920]].map(q => Math.hypot(q[0] - org[0], q[1] - org[1])));
    if (t >= o.s + maxD / sp + d) { o.B(X); return; }
    o.A(X);
    const R = Math.ceil(1150 / c) + 1, ca = Math.SQRT1_2, list = [];
    for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) {
      const u = i * c, v = j * c, x = 540 + (u - v) * ca, y = 960 + (u + v) * ca; if (x < -c || x > 1080 + c || y < -c || y > 1920 + c) continue;
      const t0 = o.s + Math.hypot(x - org[0], y - org[1]) / sp, k = E.cubicIn(pr(t, t0, t0 + d)); if (k <= 0) continue;
      list.push([x, y, 0.8 * c * k * Math.SQRT2, k]); }
    if (!list.length) return;
    const dia = ([x, y, h]) => { X.moveTo(x, y - h); X.lineTo(x + h, y); X.lineTo(x, y + h); X.lineTo(x - h, y); X.closePath(); };
    X.save(); X.beginPath(); list.forEach(dia); X.clip(); o.B(X); X.restore();
    X.save(); X.strokeStyle = P.acc; X.lineWidth = 2; X.lineJoin = 'round';
    list.forEach(q => { const a = 1 - cl((q[3] - 0.8) / 0.2); if (a <= 0) return; X.globalAlpha = a; X.beginPath(); dia(q); X.stroke(); }); X.restore();
  };

  /* 77 خريطة نقاط — «من الكويت للعالم»: خريطة نقاط تطلع دايرياً من الكويت، دبوس ينبض، وأقواس تطير للمدن بسن مضيء، وعند كل وصول عدّاد. اليابسة مضلّعات مبسّطة مضمّنة (بلا ملف خارجي).
     o: {s, out, title='من الكويت للعالم' (null بلا عنوان), cities:[{name, lon, lat, value, side:'l'|'r'|'t'|'b'}] (أكثر شي 6), total:{value, label} (null بلاه), y=600 (أعلى الخريطة), from=[47.98,29.37] (الكويت)} */
  const LAND = [
    // أوراسيا (من البرتغال شمال لسيبيريا، شرق آسيا، الهند، الخليج، الشام، تركيا، البلقان، إيطاليا، فرنسا، إسبانيا)
    [-9, 37, -9, 43, -1.5, 43.5, -1.2, 46, -4.5, 48.3, -1.5, 49.5, 2, 51, 4.5, 52.5, 8, 53.8, 8.5, 55.5, 10.3, 54.4, 14, 54, 19, 54.5, 21, 56.5, 21.8, 57.5, 24, 59.4, 29, 60, 28.5, 60.8, 30.5, 62, 32, 65, 34.5, 66.2, 38, 66.2, 41, 67, 44, 68.5, 53, 68.6, 60, 69, 66, 70, 70, 73, 80, 73.3, 87, 75, 100, 77.5, 108, 76.5, 113, 74, 120, 73, 130, 71.5, 140, 72.5, 155, 71, 155, 59, 143, 59.3, 138, 54, 141, 52.5, 140, 48, 135.3, 43.5, 131, 42.6, 129.5, 40.5, 129.4, 36.5, 126.5, 34.5, 126.3, 37.5, 125, 39.6, 122, 39.2, 121.5, 40.7, 119.3, 39.3, 118.6, 38, 120.5, 37.5, 122.5, 37, 119.5, 34.8, 121, 32, 122, 30, 121, 28, 119.5, 25.5, 116.5, 23, 113, 22.2, 110, 21.2, 108, 21.6, 106, 20, 106.5, 18, 109, 15, 109.2, 12, 106.5, 9.5, 104.8, 8.6, 103, 10.5, 101, 12.5, 100.5, 13.5, 100.2, 12, 99.5, 10, 100.3, 8, 101.5, 6.2, 103.4, 4, 104, 1.5, 103.5, 1.3, 101.3, 2.8, 100.3, 4.5, 98.3, 8, 98.5, 10, 98, 13, 97.6, 16.5, 94.5, 16, 94, 19, 92.3, 21, 91.5, 22.6, 90, 21.8, 88, 21.6, 86.5, 20, 84, 18, 82, 16.5, 80.2, 13.5, 79.8, 10, 77.5, 8, 76.5, 9.5, 75, 12.5, 73.5, 16, 72.8, 19, 72.6, 21.5, 70, 22.5, 68.5, 23.5, 67, 24.8, 64, 25.3, 61.5, 25.2, 58, 25.6, 57, 27, 54.5, 26.6, 52, 27.8, 50.5, 29.5, 49, 30.2, 48, 30, 47, 30, 44, 33, 39, 33, 36, 33.6, 35.6, 34.3, 36, 35.6, 36.2, 36.8, 34.5, 36.8, 32, 36.2, 29, 36.6, 27.3, 37.3, 26.3, 39.5, 26.5, 40.5, 26, 41, 24, 40.6, 23, 39.6, 23.4, 38.1, 22, 36.8, 21.3, 37.8, 20.2, 39.5, 19.5, 41.5, 18.5, 42.5, 16, 43.5, 14.2, 45.2, 13.5, 45.8, 12.3, 45.3, 12.5, 44, 14, 42, 16, 41.5, 18.5, 40.2, 17, 39, 16.5, 38, 15.7, 38, 16, 39.5, 15.5, 40.1, 14, 40.8, 12.5, 41.8, 10.5, 43, 8.8, 44.4, 7.5, 43.8, 5, 43.4, 3.2, 43.2, 3.2, 42, 0.8, 41, 0, 39.5, -0.5, 38.5, -2, 36.8, -5.5, 36, -6.5, 36.8, -7.5, 37.2],
    // أفريقيا
    [-6, 35.8, -2, 35.2, 3, 36.8, 10, 37.2, 11, 35.5, 10.5, 34, 12, 32.8, 15.2, 32.3, 19, 30.4, 20, 32, 25, 32, 29, 30.9, 32.3, 31.2, 34, 31.2, 34.5, 28, 33.5, 27.5, 35.5, 24, 37.2, 21, 38.5, 18, 39.5, 15.5, 41.5, 13.5, 43.3, 12.4, 44.5, 10.4, 51, 11.8, 51.2, 10.5, 49.5, 6.5, 47.5, 4.5, 44, 1, 41.5, -1.7, 39.5, -5, 39.3, -8, 40.5, -10.5, 40.6, -15, 36.5, -19, 35.5, -21.5, 35.5, -24, 32.8, -26, 32.5, -28.8, 30, -31.5, 27, -33.8, 22.5, -34, 20, -34.8, 18.4, -34, 18, -32, 15.5, -27, 14.5, -22.5, 11.8, -17, 12.3, -13, 13.4, -10.5, 12, -6, 9.5, -2, 9.3, 1, 9.6, 3.8, 8.5, 4.5, 6, 4.3, 3, 6.3, 0, 5.6, -2, 4.8, -4, 5.2, -7.5, 4.4, -10, 6.2, -12.5, 7.6, -13.3, 9.5, -15, 11, -16.8, 12.5, -17.4, 14.8, -16.5, 16.8, -16.2, 19.5, -17, 21, -16, 23.5, -14.5, 26.2, -12.9, 27.9, -9.8, 30, -9.5, 32.5, -8.5, 33.5, -6.8, 34.2],
    // جزيرة العرب
    [34.9, 29.5, 35, 28, 36.6, 25.5, 38, 23.8, 39.2, 21.5, 40.8, 19, 42.6, 15.8, 43.2, 13.2, 45, 12.8, 48.5, 14, 51.5, 15.3, 52.2, 16, 55.2, 17.2, 56.8, 18.5, 57.8, 19.8, 59.8, 22.4, 58.5, 23.7, 56.4, 24.9, 56.3, 26.2, 55.5, 25.5, 54, 24.1, 52, 24, 51.5, 25.8, 50.7, 25.4, 50.2, 26.6, 49.4, 27.3, 48.4, 28.5, 48, 29.8, 47.2, 30, 46, 32, 39, 32.5, 37, 33, 35.6, 33],
    // بريطانيا · أيرلندا · آيسلندا · إسكندنافيا · صقلية
    [-5.6, 50, 1.4, 51.2, 1.7, 52.8, 0.2, 53.5, -1.4, 55, -2, 56.8, -1.8, 57.6, -4, 58.6, -5, 58.6, -6.2, 57.3, -5.6, 56, -4.9, 54.9, -3.1, 54.8, -3.2, 53.4, -4.6, 53.3, -4.4, 52.2, -5.2, 51.7, -3, 51.4],
    [-6, 52, -6, 54, -7.4, 55.3, -10, 54.2, -10, 51.6, -8, 51.7],
    [-24, 64, -22.5, 66.4, -16, 66.5, -13.5, 65, -18.5, 63.4],
    [5, 58.2, 5, 62, 10, 64, 14, 68, 19, 70, 24, 71, 28.5, 71, 31, 70, 28.8, 66.5, 25.3, 65.6, 21.5, 64, 18, 62.5, 17.2, 60.6, 18.6, 59.4, 16.5, 56.5, 14.2, 55.4, 12.6, 56.2, 11.5, 58.4, 8, 58.1],
    [12.4, 38.1, 15.6, 38.3, 15.1, 36.7, 12.6, 37.6],
    // جزر الشرق: اليابان · تايوان · سريلانكا · سومطرة · جاوة · بورنيو · سولاويسي · الفلبين · غينيا
    [130.9, 34, 132, 35.4, 135, 35.7, 136.2, 36.8, 137.3, 37.2, 139, 38, 140, 40, 140, 41.5, 141.5, 41.4, 142, 39.5, 141, 38, 140.8, 36, 140.8, 35, 139.8, 35, 138.8, 34.6, 137, 34.6, 135, 33.6, 133, 34, 131, 33.8],
    [140, 42, 141.3, 45.3, 142.2, 45.4, 145.5, 43.3, 143.3, 42, 141, 41.8],
    [129.8, 33, 131, 34, 132, 33, 131.3, 31.3, 130.2, 31.2],
    [120.2, 23, 121, 25.2, 122, 25, 121, 22, 120.7, 22], [79.8, 8, 80, 9.8, 81, 8.5, 81.8, 7, 80.6, 6],
    [95.3, 5.6, 97.5, 5.2, 100, 2.5, 103.7, -0.9, 106, -3, 105.8, -5.8, 104.5, -5.9, 102.3, -4, 100.3, -1, 98.7, 1.7, 96, 4],
    [105.2, -6.8, 106.5, -6, 108.5, -6.6, 111, -6.4, 114.5, -7.7, 114.4, -8.6, 110, -8.1, 106.5, -7.4],
    [109, 1.5, 110, 1.8, 111.5, 2.8, 113, 3.2, 115.5, 5.3, 117, 7, 119.3, 5.3, 118, 4.3, 118.5, 1, 117.5, 0, 116.5, -2.5, 116, -3.8, 114.5, -3.5, 111.5, -3, 110.2, -2.9, 109, -0.5],
    [119.5, -5.5, 119, -3, 120, 0.8, 122, 1, 125, 1.5, 123, -0.8, 121.5, -1, 122, -4.5, 121, -5.5],
    [120, 16, 120.5, 18.5, 122.3, 18.5, 122, 16, 121.5, 14, 123.8, 13, 124, 12.5, 121, 13.8], [122, 7, 124, 8.4, 126.3, 9, 126.5, 6.3, 125.3, 5.6, 123.5, 7.7],
    [131, -1.3, 135, -3.3, 138, -1.5, 141, -2.6, 145.5, -5, 147.5, -6.5, 148, -8.6, 150, -10.5, 146, -8, 144, -7.7, 141, -9, 138.5, -8.3, 137.8, -5.2, 134, -4, 132, -2.9],
    // أستراليا · مدغشقر · قرينلاند · سفالبارد · نوفايا زيمليا
    [113.5, -22, 114, -26.5, 115, -31.5, 115, -34.3, 118, -35, 123.5, -34, 126, -32.3, 131, -31.5, 135, -34.7, 138, -35.5, 140, -38, 144, -38.3, 146.5, -39, 150, -37.5, 151.3, -33.8, 153.1, -30.5, 153.5, -28, 153, -25, 151, -23.5, 149.5, -22.4, 146.3, -19, 145.4, -15, 143.5, -14, 142.5, -10.7, 141.6, -13, 141.5, -16.7, 140.5, -17.6, 139, -17, 136.5, -15.5, 135.9, -13, 136.8, -12.2, 133, -11.3, 130.2, -12.4, 129.5, -14.8, 127.5, -14, 125, -14.6, 122.3, -17.2, 121, -19.6, 118.8, -20.3, 116, -20.8, 114.2, -21.8],
    [49.3, -12, 50.4, -15.5, 49.4, -17.5, 47.1, -24.9, 45, -25.5, 43.3, -22, 44.3, -20, 44, -17, 46.3, -15.8, 48, -13.5],
    [-22, 70.5, -18, 76.5, -12, 81.5, -30, 83.5, -45, 82.5, -60, 80, -55, 70, -45, 60, -40, 65, -25, 68.5],
    [11, 78.5, 15, 80, 27, 80, 22, 77.5, 16, 76.8], [52, 71.5, 55, 73.5, 58, 76, 68, 77, 61, 75.5, 57, 73, 56, 71, 53, 70.6],
  ];
  const WATER = [   // البحر الأسود · قزوين (يتشالون من اليابسة)
    [28, 41.5, 28, 43, 29.6, 45.2, 31.5, 46.6, 33.5, 46, 33, 44.6, 34.5, 44.4, 36, 45.3, 37.5, 44.7, 38.5, 46.5, 39.2, 47, 38, 47.5, 36, 46.5, 35, 45.5, 37.5, 44.7, 41.5, 42, 40, 41, 36, 41.7, 32, 41.8, 30, 41.2],
    [47, 44.5, 49, 46.5, 52.5, 47, 53.2, 45, 51, 44.5, 51.3, 43, 52.8, 41.5, 54, 40.5, 53.2, 37.3, 51, 36.7, 49, 37.5, 48.8, 38.5, 49.5, 40.3, 47.5, 42.5],
  ];
  const MAPV = { lon0: -22, lon1: 152, lat0: 76, lat1: -42 };
  const landDots = () => FX._ld || (FX._ld = (() => {
    const W = 348, H = 236, c = document.createElement('canvas'); c.width = W; c.height = H; const Y = c.getContext('2d', { willReadFrequently: true });
    const pt = (lo, la) => [(lo - MAPV.lon0) / (MAPV.lon1 - MAPV.lon0) * W, (MAPV.lat0 - la) / (MAPV.lat0 - MAPV.lat1) * H];
    const poly = a => { Y.beginPath(); for (let i = 0; i < a.length; i += 2) { const [x, y] = pt(a[i], a[i + 1]); i ? Y.lineTo(x, y) : Y.moveTo(x, y); } Y.closePath(); Y.fill(); };
    Y.fillStyle = '#000'; LAND.forEach(poly); Y.globalCompositeOperation = 'destination-out'; WATER.forEach(poly);
    const d = Y.getImageData(0, 0, W, H).data, mh = 1080 * (MAPV.lat0 - MAPV.lat1) / (MAPV.lon1 - MAPV.lon0), out = [];
    for (let y = 7; y < mh; y += 14) for (let x = 7; x < 1080; x += 14) { const sx = Math.floor(x / 1080 * W), sy = Math.floor(y / mh * H); if (d[(sy * W + sx) * 4 + 3] > 100) out.push([x, y]); }
    return { dots: out, h: mh };
  })());
  FX.dotMap = (ctx, t, o) => {
    const { X, P, E, at } = ctx; if (t < o.s) return;
    const ko = o.out != null ? at(t, o.out, o.out + 0.45, 'cubicIn') : 0; if (ko >= 1) return;
    const LD = landDots(), y0 = pick(o, 'y', 600), from = o.from || [47.98, 29.37];
    const XY = (lo, la) => [(lo - MAPV.lon0) / (MAPV.lon1 - MAPV.lon0) * 1080, y0 + (MAPV.lat0 - la) / (MAPV.lat0 - MAPV.lat1) * LD.h];
    const K = XY(from[0], from[1]), C = (o.cities || [{ name: 'لندن', lon: -0.13, lat: 51.5, value: 1240, side: 't' }, { name: 'القاهرة', lon: 31.2, lat: 30.05, value: 3100, side: 'l' },
      { name: 'دبي', lon: 55.3, lat: 25.2, value: 5600, side: 'b' }, { name: 'مومباي', lon: 72.9, lat: 19.1, value: 870, side: 'r' }, { name: 'طوكيو', lon: 139.7, lat: 35.7, value: 420, side: 'b' }]).slice(0, 6);
    X.save(); X.globalAlpha *= 1 - ko; X.translate(0, -30 * ko);
    if (o.title !== null) { const kt = at(t, o.s, o.s + 0.5, 'expoOut'); ctx.text(X, o.title || 'من الكويت للعالم', 540, y0 - 120 + 30 * (1 - kt), { family: 'display', size: 96, color: P.ink, alpha: kt, maxWidth: 900 }); }
    X.fillStyle = P.mut;
    LD.dots.forEach(([x, y]) => { const yy = y + y0, dd = Math.hypot(x - K[0], yy - K[1]), k = E.backOut(pr(t, o.s + 0.15 + dd * 0.0006, o.s + 0.4 + dd * 0.0006)); if (k <= ON) return;
      X.globalAlpha = (1 - ko) * 0.55 * cl(k * 2); X.beginPath(); X.arc(x, yy, 4.2 * k, 0, 6.2832); X.fill(); });
    X.globalAlpha = 1 - ko;
    // الأقواس — ملصقات المدن تنحسب كلها أول (مكانها ثابت ولا تتراكب)
    const placed = [], fs = 34, boxes = C.map(c => { const p = XY(c.lon, c.lat), sd = c.side || 'r';
      X.save(); X.font = ctx.font('body', 700, fs); const nw = X.measureText(c.name).width; X.font = ctx.font('num', 800, fs); const vw = X.measureText(ctx.num(c.value || 0)).width; X.restore();
      const bw = nw + vw + 54, bh = 58; let bx = sd === 'l' ? p[0] - 22 - bw : sd === 'r' ? p[0] + 22 : p[0] - bw / 2, by = sd === 't' ? p[1] - 30 - bh : sd === 'b' ? p[1] + 30 : p[1] - bh / 2;
      bx = Math.max(30, Math.min(940 - bw, bx)); for (let g = 0; g < 4 && placed.some(q => bx < q[0] + q[2] + 8 && bx + bw + 8 > q[0] && by < q[1] + q[3] + 8 && by + bh + 8 > q[1]); g++) by += sd === 't' ? -(bh + 10) : bh + 10;
      placed.push([bx, by, bw, bh]); return { p, bx, by, bw, bh }; });
    C.forEach((c, i) => { const { p, bx, by, bw, bh } = boxes[i], dist = Math.hypot(p[0] - K[0], p[1] - K[1]), ts = o.s + 0.8 + i * 0.28, dur = 0.55 + dist * 0.0005;
      const mx = (p[0] + K[0]) / 2, my = (p[1] + K[1]) / 2 - 0.3 * dist, d = `M${K[0].toFixed(1)} ${K[1].toFixed(1)} Q${mx.toFixed(1)} ${my.toFixed(1)} ${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
      const k = E.cubicInOut(pr(t, ts, ts + dur)); if (k <= 0) return;
      X.save(); X.globalAlpha *= 0.85; const tip = ctx.drawPath(X, d, k, { color: P.acc, width: 4, glow: 10 }); X.restore();
      if (tip && k < 1) { X.save(); X.shadowColor = P.acc; X.shadowBlur = 18; X.fillStyle = P.hi || P.acc; X.beginPath(); X.arc(tip[0], tip[1], 8, 0, 6.2832); X.fill(); X.restore(); }
      const ka = at(t, ts + dur, ts + dur + 0.35, 'backOut'); if (ka <= ON) return;
      X.fillStyle = P.acc; X.beginPath(); X.arc(p[0], p[1], 9 * ka, 0, 6.2832); X.fill();
      const rp = pr(t, ts + dur, ts + dur + 0.6); if (rp < 1) { X.save(); X.strokeStyle = P.acc; X.lineWidth = 3; X.globalAlpha *= 1 - rp; X.beginPath(); X.arc(p[0], p[1], 9 + 34 * rp, 0, 6.2832); X.stroke(); X.restore(); }
      const v = Math.round((c.value || 0) * E.cubicOut(pr(t, ts + dur, ts + dur + 0.7)));
      X.save(); X.translate(bx + bw / 2, by + bh / 2); X.scale(ka, ka); shd(X, 20, 8, 0.18); X.fillStyle = P.bg; X.beginPath(); X.roundRect(-bw / 2, -bh / 2, bw, bh, bh / 2); X.fill(); noShd(X);
      ctx.text(X, c.name, bw / 2 - 18, 12, { family: 'body', weight: 700, size: fs, align: 'right', color: P.ink });
      ctx.text(X, ctx.num(v), -bw / 2 + 18, 12, { family: 'num', weight: 800, size: fs, align: 'left', color: P.acc, dir: 'ltr' }); X.restore(); });
    // دبوس الكويت
    const kp = at(t, o.s + 0.1, o.s + 0.45, 'backOut'); if (kp > ON) {
      for (let r = 0; r < 2; r++) { const ph = ((t - o.s) / 1.3 + r * 0.5) % 1; X.save(); X.strokeStyle = P.acc; X.lineWidth = 4; X.globalAlpha *= (1 - ph) * cl(kp); X.beginPath(); X.arc(K[0], K[1], 12 + 50 * ph, 0, 6.2832); X.stroke(); X.restore(); }
      X.save(); X.translate(K[0], K[1]); X.scale(kp, kp); shd(X, 16, 6, 0.3); X.fillStyle = '#FFFFFF'; X.beginPath(); X.arc(0, 0, 15, 0, 6.2832); X.fill(); noShd(X); X.fillStyle = P.acc; X.beginPath(); X.arc(0, 0, 10, 0, 6.2832); X.fill(); X.restore(); }
    if (o.total !== null) { const tt = o.total || { value: 38, label: 'دولة تتابعك' }, tk = at(t, o.s + 1.2, o.s + 1.6, 'expoOut'), vy = y0 + LD.h + 150;
      if (tk > ON) { const v = Math.round(tt.value * E.cubicOut(pr(t, o.s + 1.2, o.s + 2.4))); X.save(); X.globalAlpha *= tk;
        X.font = ctx.font('body', 700, 56); const lw = X.measureText(tt.label).width; X.font = ctx.font('num', 900, 110); const vw = X.measureText(ctx.num(tt.value)).width, tw = lw + vw + 30, x1 = 540 + tw / 2;
        ctx.text(X, ctx.num(v), x1, vy, { family: 'num', weight: 900, size: 110, align: 'right', color: P.acc, dir: 'ltr' });
        ctx.text(X, tt.label, x1 - vw - 30, vy, { family: 'body', weight: 700, size: 56, align: 'right', color: P.ink }); X.restore(); } }
    X.restore();
  };

  /* 78 خط حولك — خط بلون الهوية يرتسم على حدودك (من فوق راسك وينتشر للجهتين)، وبعدين نقطة مضيئة تلف على الحدود مثل border beam. الحدود تنحسب كل فريم من القصّ (تتبّع حدود على نسخة 270×480).
     يحتاج قصّ (ماك). بلاه: الفيديو يصير كرت بزوايا دائرية والشعاع يلف على إطاره.
     o: {s, out, person, video, width=6, lap=1.6 (ثانية للفّة), color=P.acc} */
  const traceRim = draw => {
    const me = FX._rim || (FX._rim = { c: document.createElement('canvas') }), W = 270, H = 480, c = me.c; c.width = W; c.height = H;
    const Y = me.Y || (me.Y = c.getContext('2d', { willReadFrequently: true })); Y.setTransform(0.25, 0, 0, 0.25, 0, 0); draw(Y);
    const d = Y.getImageData(0, 0, W, H).data, N = W * H, cham = src => { const D = new Float32Array(N); for (let i = 0; i < N; i++) D[i] = src[i] ? 0 : 1e6;   // مسافة لأقرب بكسل «1»
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (!D[i]) continue; let v = D[i]; if (x) v = Math.min(v, D[i - 1] + 1); if (y) { v = Math.min(v, D[i - W] + 1); if (x) v = Math.min(v, D[i - W - 1] + 1.41); if (x < W - 1) v = Math.min(v, D[i - W + 1] + 1.41); } D[i] = v; }
      for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) { const i = y * W + x; if (!D[i]) continue; let v = D[i]; if (x < W - 1) v = Math.min(v, D[i + 1] + 1); if (y < H - 1) { v = Math.min(v, D[i + W] + 1); if (x < W - 1) v = Math.min(v, D[i + W + 1] + 1.41); if (x) v = Math.min(v, D[i + W - 1] + 1.41); } D[i] = v; } return D; };
    // إغلاق (تمديد ثم تآكل 7px = 28 تصميم): يوصل الراس بالجسم ويسد الفتحات الصغيرة، فالخط يطلع حد ستيكر نظيف
    const fg = new Uint8Array(N); for (let i = 0; i < N; i++) fg[i] = d[i * 4 + 3] > 127 ? 1 : 0;
    const D1 = cham(fg), nd = new Uint8Array(N); for (let i = 0; i < N; i++) nd[i] = D1[i] <= 7 ? 0 : 1;
    const D2 = cham(nd), cls = new Uint8Array(N); for (let i = 0; i < N; i++) cls[i] = D2[i] > 7 || fg[i] ? 1 : 0;
    const on = (x, y) => x >= 0 && y >= 0 && x < W && y < H && cls[y * W + x] === 1;
    let sx = -1, sy = -1; for (let y = 0; y < H && sx < 0; y++) for (let x = 0; x < W; x++) if (on(x, y)) { sx = x; sy = y; break; }
    if (sx < 0) return null;
    const N8 = [[-1, 0], [-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1]], pts = [[sx, sy]];
    let cx = sx, cy = sy, b = 0, guard = 0;                                   // تتبّع مور: نبدأ والجار الغربي فاضي
    while (guard++ < 20000) { let found = false;
      for (let i = 0; i < 8; i++) { const k = (b + i) % 8, nx = cx + N8[k][0], ny = cy + N8[k][1]; if (on(nx, ny)) { b = (k + 6) % 8; cx = nx; cy = ny; found = true; break; } }
      if (!found || (cx === sx && cy === sy)) break; pts.push([cx, cy]); }
    const n = pts.length, sm = pts.map((_, i) => { let ax = 0, ay = 0; for (let j = -3; j <= 3; j++) { const q = pts[(i + j + n) % n]; ax += q[0]; ay += q[1]; } return [(ax / 7 + 0.5) * 4, (ay / 7 + 0.5) * 4]; });
    return sm;
  };
  const rrPts = (R, r) => { const out = [], seg = (x0, y0, x1, y1) => { const L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round(L / 10)); for (let i = 0; i < n; i++) out.push([lerp(x0, x1, i / n), lerp(y0, y1, i / n)]); },
    arc = (cx, cy, a0) => { for (let i = 0; i < 12; i++) { const a = a0 + i / 12 * Math.PI / 2; out.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } };
    out.push([R.x + R.w / 2, R.y]); seg(R.x + R.w / 2, R.y, R.x + R.w - r, R.y); arc(R.x + R.w - r, R.y + r, -Math.PI / 2); seg(R.x + R.w, R.y + r, R.x + R.w, R.y + R.h - r); arc(R.x + R.w - r, R.y + R.h - r, 0);
    seg(R.x + R.w - r, R.y + R.h, R.x + r, R.y + R.h); arc(R.x + r, R.y + R.h - r, Math.PI / 2); seg(R.x, R.y + R.h - r, R.x, R.y + r); arc(R.x + r, R.y + r, Math.PI); seg(R.x + r, R.y, R.x + R.w / 2, R.y); return out; };
  FX.rimOutline = (ctx, t, o) => {
    const { X, P, E, at } = ctx; if (t < o.s) { if (o.video) o.video(X); return; }
    const ko = o.out != null ? at(t, o.out, o.out + 0.4, 'cubicIn') : 0, col = o.color || P.acc, wd = o.width || 6, lap = o.lap || 1.6, PM = hasP(o);
    let pts, kcard = 0;
    if (PM) { if (o.video) o.video(X); pts = traceRim(Y => o.person(Y)); }
    else { kcard = ctx.E.expoInOut(pr(t, o.s, o.s + 0.6)) * (1 - ko); const R = lerpR(FULL, { x: 150, y: 210, w: 780, h: 1387 }, kcard);
      X.fillStyle = P.bg; X.fillRect(0, 0, 1080, 1920); X.save(); shd(X, 60 * kcard, 24 * kcard, 0.3 * kcard); X.fillStyle = P.ink; X.beginPath(); X.roundRect(R.x, R.y, R.w, R.h, 56 * kcard); X.fill(); noShd(X); X.restore();
      fitIn(X, R, 56 * kcard, Y => { if (o.video) o.video(Y); }); pts = kcard > 0.98 ? rrPts(R, 56) : null; }
    if (!pts || pts.length < 20 || ko >= 1) return;
    const n = pts.length, vis = i => pts[(i + n) % n][1] < 1900, t0 = PM ? o.s : o.s + 0.6, kd = E.cubicInOut(pr(t, t0, t0 + 0.5)), half = Math.floor(n / 2 * kd);
    const stroke = (i0, i1, w, a, c, blur) => { X.save(); X.strokeStyle = c; X.lineWidth = w; X.lineCap = 'round'; X.lineJoin = 'round'; X.globalAlpha *= a; if (blur) { X.shadowColor = col; X.shadowBlur = blur; }
      X.beginPath(); let pen = false; for (let i = i0; i <= i1; i++) { const q = pts[(i + n) % n]; if (!vis(i)) { pen = false; continue; } pen ? X.lineTo(q[0], q[1]) : X.moveTo(q[0], q[1]); pen = true; } X.stroke(); X.restore(); };
    X.save(); X.globalAlpha *= 1 - ko;
    if (half > 1) { stroke(-half, half, wd + 10, 0.25, col, 24); stroke(-half, half, wd, 1, col, 10); }
    const kb = at(t, t0 + 0.45, t0 + 0.7); if (kb > 0) {                                   // نقطة مضيئة تلف (ذيل مذنّب)
      const head = Math.floor(((t - t0 - 0.45) / lap % 1) * n), tail = Math.floor(n * 0.16);
      for (let j = 0; j < 8; j++) { const a = head - tail + Math.floor(tail * j / 8), b = head - tail + Math.floor(tail * (j + 1) / 8); stroke(a, b + 1, wd + 2, kb * (j + 1) / 8, P.hi || col, 16); }
      const q = pts[(head + n) % n]; if (vis(head)) { X.save(); X.globalAlpha *= kb; X.shadowColor = P.hi || col; X.shadowBlur = 30; X.fillStyle = '#FFFFFF'; X.beginPath(); X.arc(q[0], q[1], wd + 3, 0, 6.2832); X.fill(); X.restore(); } }
    X.restore();
  };

  /* 79 رافعة — «وهذا جزء من صورة أكبر»: الكاميرا تبدأ لاصقة بالفيديو (يملأ الشاشة)، وبعدين ترتفع وتميل 40° فوق طاولة فيها كروت حوله (شبكة 3×3)، وبالآخر تنزل على الكرت الجاي لين يصير الشاشة كلها.
     o: {s, at (وقت النزول؛ افتراضي s+2.1), A|video (الفيديو)، B (يرسم الكرت الجاي — بعد النزول ارسمه بنفسك), next=1 (رقم خانة الكرت الجاي), cards:[(Y)=>{} أو {label, icon, value}] (أكثر شي 8، صور ثابتة), tilt=40} */
  const CRANE_SLOTS = [[1, 0], [-1, 0], [0, -1], [0, 1], [1, -1], [-1, -1], [1, 1], [-1, 1]];
  const craneCard = (ctx, c, i) => Y => { const P = ctx.P, fills = [P.acc, P.ink, P.bg, lighter(P.bg, P.ink)], bg = fills[i % 3], fg = bg === P.acc ? (P.onAcc || '#fff') : bg === P.ink ? P.bg : P.ink;
    Y.fillStyle = bg; Y.fillRect(0, 0, 1080, 1920); Y.save(); Y.globalAlpha = 0.12; Y.strokeStyle = fg; Y.lineWidth = 3; for (let k = 0; k < 6; k++) { Y.beginPath(); Y.arc(540, 820, 160 + k * 110, 0, 6.2832); Y.stroke(); } Y.restore();
    Y.save(); Y.translate(540, 760); Y.scale(5, 5); ICON(Y, c.icon || 'doc', fg, P.acc); Y.restore();
    ctx.text(Y, c.label || '', 540, 1180, { family: 'display', size: 170, color: fg, maxWidth: 900 });
    if (c.value != null) ctx.text(Y, String(c.value), 540, 1360, { family: 'num', weight: 800, size: 110, color: bg === P.acc ? fg : P.acc, dir: 'ltr' }); };
  FX.craneUp = (ctx, t, o) => {
    const { X, P, E } = ctx, A = o.A || o.video || (Y => { Y.fillStyle = P.ink; Y.fillRect(0, 0, 1080, 1920); }); if (t < o.s) { A(X); return; }
    const tat = o.at != null ? o.at : o.s + 2.1, k1 = E.expoInOut(pr(t, o.s, o.s + 1.2)), k2 = E.expoIn(pr(t, tat, tat + 0.5));
    if (k2 >= 1 && o.B) { o.B(X); return; }
    const CD = (o.cards || [{ label: 'الأفكار', icon: 'spark' }, { label: 'التصوير', icon: 'cal' }, { label: 'المونتاج', icon: 'folder' }, { label: 'النشر', icon: 'chat' },
      { label: 'الإيميل', icon: 'mail' }, { label: 'الأرقام', icon: 'sheet', value: '+12K' }, { label: 'السكربت', icon: 'doc' }, { label: 'الإعلان', icon: 'spark' }]).slice(0, 8);
    const nx = o.next == null ? 1 : o.next, GW = 1080 + 170, GH = 1920 + 170, dest = [CRANE_SLOTS[nx][0] * GW, CRANE_SLOTS[nx][1] * GH];
    const hold = pr(t, o.s + 1.2, tat), cx = lerp(0, dest[0], k2), cy = lerp(lerp(0, 360, k1), dest[1], k2), sc = lerp(lerp(1, 0.34, k1) * (1 - 0.04 * hold), 1, k2);
    const th = lerp((o.tilt == null ? 40 : o.tilt) * k1, 0, k2) * Math.PI / 180, ph = lerp(-7 * k1 - 3 * hold * k1, 0, k2) * Math.PI / 180, D = 2600, cph = Math.cos(ph), sph = Math.sin(ph);
    const proj = (u, v) => { const a = (u - cx) * cph - (v - cy) * sph, b = (u - cx) * sph + (v - cy) * cph, px = a * sc, py = b * sc, y2 = py * Math.cos(th), z = -py * Math.sin(th), f = D / (D + z); return [540 + px * f, 960 + y2 * f]; };
    X.fillStyle = P.bg; X.fillRect(0, 0, 1080, 1920);
    const vg = X.createRadialGradient(540, 960, 200, 540, 960, 1300); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, rgba(darker(P.ink, P.bg), 0.18 * k1)); X.fillStyle = vg; X.fillRect(0, 0, 1080, 1920);
    const m = X.getTransform().a, cache = FX._crc || (FX._crc = new Map());
    const items = CD.map((c, i) => ({ i, slot: CRANE_SLOTS[i] })).concat([{ i: -1, slot: [0, 0] }]).sort((p, q) => p.slot[1] - q.slot[1]);
    items.forEach(it => {
      const u0 = it.slot[0] * GW - 540, v0 = it.slot[1] * GH - 960, C = [proj(u0, v0), proj(u0 + 1080, v0), proj(u0 + 1080, v0 + 1920), proj(u0, v0 + 1920)];
      if (C.every(p => p[0] < -50) || C.every(p => p[0] > 1130) || C.every(p => p[1] < -50) || C.every(p => p[1] > 1970)) return;
      let img, s, gx = 4, gy = 6;
      if (it.i < 0) { const V = offC(X, 'crA'); V.Y.save(); V.Y.beginPath(); V.Y.roundRect(0, 0, 1080, 1920, 60 * k1); V.Y.clip(); A(V.Y); V.Y.restore(); img = V.c; s = m; gx = 6; gy = 10; }
      else if (it.i === nx && o.B) { const V = offC(X, 'crB'); V.Y.save(); V.Y.beginPath(); V.Y.roundRect(0, 0, 1080, 1920, 60 * (1 - k2)); V.Y.clip(); o.B(V.Y); V.Y.restore(); img = V.c; s = m; gx = 6; gy = 10; }
      else { const key = it.i + '|' + P.bg + P.acc + P.ink + '|' + JSON.stringify(typeof CD[it.i] === 'function' ? it.i : CD[it.i]); img = cache.get(key);
        if (!img) { img = document.createElement('canvas'); img.width = 540; img.height = 960; const Y = img.getContext('2d'); Y.scale(0.5, 0.5); Y.beginPath(); Y.roundRect(0, 0, 1080, 1920, 60); Y.clip();
          (typeof CD[it.i] === 'function' ? CD[it.i] : craneCard(ctx, CD[it.i], it.i))(Y); if (cache.size > 40) cache.clear(); cache.set(key, img); } s = 0.5; }
      if (k1 > 0.02) { X.save(); X.globalAlpha = 0.35 * k1; X.shadowColor = 'rgba(0,0,0,.6)'; X.shadowBlur = 50; X.shadowOffsetY = 30; X.fillStyle = P.bg; X.beginPath(); C.forEach((p, i) => (i ? X.lineTo(p[0], p[1]) : X.moveTo(p[0], p[1]))); X.closePath(); X.fill(); X.restore(); }
      for (let j = 0; j < gy; j++) for (let i = 0; i < gx; i++) { const ua = 1080 * i / gx, ub = 1080 * (i + 1) / gx, va = 1920 * j / gy, vb = 1920 * (j + 1) / gy, a = proj(u0 + ua, v0 + va), b = proj(u0 + ub, v0 + va), c = proj(u0 + ub, v0 + vb), d = proj(u0 + ua, v0 + vb);
        warpTri(X, img, [ua * s, va * s, ub * s, va * s, ub * s, vb * s], [...a, ...b, ...c]); warpTri(X, img, [ua * s, va * s, ub * s, vb * s, ua * s, vb * s], [...a, ...c, ...d]); }
    });
  };

  /* 80 كلمة تذوب بكلمة — «من خوف ← لثقة»: الكلمة الأولى تتغبّش وتذوب والثانية تتكوّن من نفس السائل (عتبة ألفا على الغباش)، واللون يمشي من الحبر للهوية.
     o: {from='خوف', to='ثقة', s (دخول الأولى), at (وقت الكلمة الثانية — wordTime؛ الذوبان يبدأ قبلها بـ0.3)، dur=.8, x=540, y=1040, size=320, lead (سطر صغير فوق، اختياري), out} */
  FX.morphWord = (ctx, t, o) => {
    const { X, P, E, at } = ctx; if (t < o.s) return;
    const ko = o.out != null ? at(t, o.out, o.out + 0.4, 'cubicIn') : 0; if (ko >= 1) return;
    const A = ctx.text.westernDigits(o.from || 'خوف'), B = ctx.text.westernDigits(o.to || 'ثقة'), x = pick(o, 'x', 540), y = pick(o, 'y', 1040), fnt = z => ctx.font('display', 400, z);
    const size = Math.min(fitSize(X, fnt, A, o.size || 320, 860), fitSize(X, fnt, B, o.size || 320, 860));
    const t0 = o.at != null ? o.at - 0.3 : o.s + 1.0, k = E.sineInOut(pr(t, t0, t0 + (o.dur || 0.8))), kin = at(t, o.s, o.s + 0.5, 'expoOut');
    X.save(); X.globalAlpha *= 1 - ko;
    if (o.lead) ctx.text(X, o.lead, x, y - size * 0.95, { family: 'body', weight: 700, size: 56, color: P.mut, alpha: kin });
    const crisp = (s, c) => { X.save(); const z = 0.9 + 0.1 * kin; X.translate(x, y - size * 0.3); X.scale(z, z); X.translate(-x, -(y - size * 0.3)); ctx.text(X, s, x, y, { family: 'display', size, color: c, alpha: kin }); X.restore(); };
    if (k <= 0) { crisp(A, o.color || P.ink); X.restore(); return; }
    if (k >= 1) { crisp(B, P.acc); X.restore(); return; }
    const m = X.getTransform().a, bw = 1000, bh = size * 1.7, W = Math.ceil(bw * m), H = Math.ceil(bh * m), by = bh * 0.66;
    const me = FX._mw || (FX._mw = { c: document.createElement('canvas'), s: document.createElement('canvas') }); if (me.c.width !== W || me.c.height !== H) { me.c.width = W; me.c.height = H; me.Y = null; }
    const Y = me.Y || (me.Y = me.c.getContext('2d', { willReadFrequently: true })); Y.setTransform(1, 0, 0, 1, 0, 0); Y.globalCompositeOperation = 'source-over'; Y.globalAlpha = 1; Y.clearRect(0, 0, W, H);
    const layer = (s, a, blur) => { if (a <= 0.003) return; const f = 1 / (1 + blur * m / 2.5), sw = Math.max(2, Math.ceil(W * f)), sh = Math.max(2, Math.ceil(H * f)), S = me.s; S.width = sw; S.height = sh; const Z = S.getContext('2d');
      Z.setTransform(m * f, 0, 0, m * f, 0, 0); Z.font = fnt(size); Z.direction = 'rtl'; Z.textAlign = 'center'; Z.fillStyle = '#000'; Z.fillText(s, bw / 2, by);
      Y.globalAlpha = a; Y.globalCompositeOperation = 'lighter'; Y.imageSmoothingEnabled = true; Y.imageSmoothingQuality = 'high'; Y.drawImage(S, 0, 0, sw, sh, 0, 0, W, H); };
    const bl = size * 0.13; layer(A, Math.pow(1 - k, 0.4), bl * Math.pow(k, 1.3)); layer(B, Math.pow(k, 0.4), bl * Math.pow(1 - k, 1.3));   // الغباش نسبة من المقاس (8px على 60px بالأصل)
    const im = Y.getImageData(0, 0, W, H), d = im.data; for (let i = 3; i < d.length; i += 4) { const v = (d[i] - 107) / 41; d[i] = v <= 0 ? 0 : v >= 1 ? 255 : Math.round(255 * v * v * (3 - 2 * v)); }
    Y.putImageData(im, 0, 0); Y.globalAlpha = 1; Y.globalCompositeOperation = 'source-in'; Y.fillStyle = mixC(o.color || P.ink, P.acc, k); Y.fillRect(0, 0, W, H);
    X.drawImage(me.c, x - bw / 2, y - by, bw, bh); X.restore();
  };

  /* 81 طرفية — نافذة ترمنال: الأمر ينكتب حرف حرف (28 حرف/ث) بمؤشر يومض، والناتج يتدفق، ودوّامة تحميل، وبعدها علامة صح. سطر التعليق العربي (يبدأ بـ#) ينكتب RTL.
     o: {s, out, cmd='claude "build a landing page"', lines:[...] (ناتج إنقليزي/أرقام), done='Done in 48s', note='# خلصت الصفحة بدقيقة' (null بلاه), title='zsh', y=960} */
  FX.terminalType = (ctx, t, o) => {
    const { X, P, E, at } = ctx; if (t < o.s) return;
    const ko = o.out != null ? at(t, o.out, o.out + 0.35, 'cubicIn') : 0; if (ko >= 1) return;
    const cmd = o.cmd || 'claude "build a landing page"', L = o.lines || ['Reading 14 files...', 'Writing index.html', 'Writing styles.css', 'Running tests: 12 passed'], done = o.done || 'Done in 48s', note = o.note === undefined ? '# خلصت الصفحة بدقيقة' : o.note;
    const W = 920, fs = 34, lh = 62, x0 = 80, H = 72 + 46 + lh * (L.length + 2 + (note ? 1 : 0)) + 34, yc = pick(o, 'y', 960), y0 = yc - H / 2;
    const dk = darker(P.ink, P.bg), lt = lighter(P.ink, P.bg), kin = at(t, o.s, o.s + 0.45, 'cubicOut');
    const tc = o.s + 0.5, cps = 28, tEnter = tc + cmd.length / cps + 0.25, tl = i => tEnter + 0.12 + i * 0.07, tSpin = tl(L.length) + 0.05, tDone = tSpin + 0.6, tNote = tDone + 0.25;
    X.save(); X.globalAlpha *= kin * (1 - ko); X.translate(0, 30 * (1 - kin) + 20 * ko); if (kin < 0.98) X.filter = `blur(${(8 * (1 - kin)).toFixed(1)}px)`;
    shd(X, 70, 30, 0.35); X.fillStyle = dk; X.beginPath(); X.roundRect(x0, y0, W, H, 28); X.fill(); noShd(X);
    X.save(); X.beginPath(); X.roundRect(x0, y0, W, H, 28); X.clip(); X.fillStyle = 'rgba(255,255,255,.06)'; X.fillRect(x0, y0, W, 72); X.restore();
    [P.acc, P.hi || P.acc, P.mut].forEach((c, i) => { X.fillStyle = c; X.beginPath(); X.arc(x0 + 44 + i * 36, y0 + 36, 10, 0, 6.2832); X.fill(); });
    X.font = MONO(500, 24); X.fillStyle = rgba(P.mut, 0.9); X.textAlign = 'center'; X.direction = 'ltr'; X.fillText(o.title || 'zsh', x0 + W / 2, y0 + 44);
    const rowY = r => y0 + 72 + 46 + lh * r, lx = x0 + 44;
    X.textAlign = 'left'; X.font = MONO(600, fs);
    const typed = cmd.slice(0, Math.max(0, Math.min(cmd.length, Math.floor((t - tc) * cps)))); X.fillStyle = P.acc; X.fillText('$', lx, rowY(0)); const pw = X.measureText('$ ').width;
    X.fillStyle = lt; X.fillText(typed, lx + pw, rowY(0));
    const cx = lx + pw + X.measureText(typed).width + 4, typing = t < tEnter; if (typing ? true : t < tl(0) && Math.floor(t * 4) % 2 === 0) { X.fillStyle = P.acc; X.fillRect(cx, rowY(0) - fs * 0.85, fs * 0.55, fs * 1.08); }
    X.font = MONO(500, fs - 2);
    L.forEach((s, i) => { const k = at(t, tl(i), tl(i) + 0.12); if (k <= 0) return; X.globalAlpha = kin * (1 - ko) * k; X.fillStyle = rgba(lt, 0.72); X.fillText(s, lx + 6 * (1 - k), rowY(1 + i)); });
    X.globalAlpha = kin * (1 - ko);
    const rd = rowY(1 + L.length);
    if (t >= tSpin && t < tDone) { const a = (t - tSpin) * 9; X.strokeStyle = P.acc; X.lineWidth = 4; X.lineCap = 'round'; X.beginPath(); X.arc(lx + 14, rd - 11, 13, a, a + 4.2); X.stroke(); X.fillStyle = rgba(lt, 0.6); X.fillText('Working' + '...'.slice(0, 1 + Math.floor((t - tSpin) * 6) % 3), lx + 46, rd); }
    if (t >= tDone) { const kd = at(t, tDone, tDone + 0.25, 'backOut'); X.save(); X.translate(lx + 14, rd - 11); X.scale(kd, kd); X.fillStyle = P.acc; X.beginPath(); X.arc(0, 0, 17, 0, 6.2832); X.fill(); X.restore();
      ctx.drawPath(X, [[lx + 5, rd - 11], [lx + 12, rd - 4], [lx + 24, rd - 19]], at(t, tDone + 0.05, tDone + 0.25), { color: P.onAcc || '#fff', width: 5, smooth: false });
      X.font = MONO(700, fs); X.fillStyle = lt; X.fillText(done, lx + 46, rd); }
    if (note && t >= tNote) { ctx.text(X, ctx.text.typeSub(note, pr(t, tNote, tNote + 0.6)), x0 + W - 44, rowY(2 + L.length), { family: 'body', weight: 700, size: fs, align: 'right', color: P.mut, dir: 'rtl' }); }
    X.restore();
  };

  /* 82 عدسة زجاج — انتقال «فاخر» بروح iOS 26: عدسة زجاج تدخل من اليمين وتستقر بالنص، داخلها المشهد الجديد مكبّر بتشوّه برميلي ولمعة وهامش لوني، وبعدين تكبر لين تغطي الشاشة.
     العدسة «تشيل» المشهد الجديد معها (carry): نصه اللي بالنص يظل داخلها كامل وهي تمشي — ⚠ خل عنوان B بالنص أعرض شي ~400px (كلمة أو كلمتين) عشان ما تنقص كلمة على حافة العدسة.
     o: {s, A, B, hold=.2, y=960, size=520, carry=true} */
  FX.glassLens = (ctx, t, o) => {
    const { X, P, E } = ctx; if (t < o.s) { o.A(X); return; }
    const hold = o.hold == null ? 0.2 : o.hold, k1 = E.expoOut(pr(t, o.s, o.s + 0.45)), k2 = E.expoIn(pr(t, o.s + 0.45 + hold, o.s + 0.8 + hold));
    if (k2 >= 1) { o.B(X); return; }
    const sz = o.size || 520, cx = lerp(lerp(1300, 540, k1), 540, k2), cy = lerp(pick(o, 'y', 960), 960, k2), w = lerp(sz, 1500, k2), h = lerp(sz, 2600, k2), r = lerp(160, 260, k2), mag = lerp(1.15, 1, k2);
    o.A(X);
    const Bo = offC(X, 'glB'); o.B(Bo.Y);
    const rr = (Y, ins) => { Y.beginPath(); Y.roundRect(cx - w / 2 + ins, cy - h / 2 + ins, w - 2 * ins, h - 2 * ins, Math.max(4, r - ins)); };
    X.save(); shd(X, 70, 30, 0.32 * (1 - k2)); X.fillStyle = P.bg; rr(X, 0); X.fill(); noShd(X); X.restore();
    for (let i = 0; i < 6; i++) { const ins = i * Math.min(w, h) * 0.06 * (1 - k2); X.save(); rr(X, ins); X.clip(); zoomAt(X, [cx, cy], mag + 0.04 * i * (1 - k2)); if (o.carry !== false) X.translate(cx - 540, cy - 960); X.drawImage(Bo.c, 0, 0, 1080, 1920); X.restore(); }
    const a = 1 - k2; if (a > 0.01) {
      X.save(); rr(X, 0); X.clip();
      const g = X.createRadialGradient(cx - w * 0.3, cy - h * 0.34, 0, cx - w * 0.3, cy - h * 0.34, w * 0.55); g.addColorStop(0, 'rgba(255,255,255,' + 0.3 * a + ')'); g.addColorStop(1, 'rgba(255,255,255,0)'); X.fillStyle = g; X.fillRect(cx - w / 2, cy - h / 2, w, h);
      X.strokeStyle = 'rgba(0,0,0,' + 0.14 * a + ')'; X.lineWidth = 16; rr(X, 0); X.stroke();
      X.strokeStyle = 'rgba(255,255,255,' + 0.5 * a + ')'; X.lineWidth = 6; X.lineCap = 'round'; X.beginPath(); X.arc(cx - w / 2 + r, cy - h / 2 + r, r - 16, Math.PI * 1.08, Math.PI * 1.42); X.stroke(); X.restore();
      X.save(); X.lineWidth = 3; X.globalAlpha = 0.25 * a; X.strokeStyle = P.acc; X.translate(-2, 0); rr(X, 0); X.stroke(); X.strokeStyle = P.hi || P.acc; X.translate(4, 0); rr(X, 0); X.stroke(); X.restore();
      X.save(); X.lineWidth = 2; X.strokeStyle = 'rgba(255,255,255,' + 0.5 * a + ')'; rr(X, 1); X.stroke(); X.restore(); }
  };

  /* 83 خط يرتسم — رسم بياني: المحاور والشبكة تطلع، الخط ينرسم بقلم مضيء والمساحة تحته تتعبّى وراه، أرقام المحور تعد، وعند القمة دبوس فيه رقم يعد. (تطوير MK.lineChart)
     o: {s, out, data=[200,…,10000], labels=[…] (تحت المحور), title='المتابعين', sub='من 200 لـ10 آلاف' (null بلاهم), fmt:(v)=>string, y=760 (أعلى الرسم)} */
  FX.lineChartDraw = (ctx, t, o) => {
    const { X, P, E, at } = ctx; if (t < o.s) return;
    const ko = o.out != null ? at(t, o.out, o.out + 0.4, 'cubicIn') : 0; if (ko >= 1) return;
    const D = o.data || [200, 350, 600, 1100, 2400, 5200, 10000], LB = o.labels || ['مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر'], n = D.length;
    const fmt = o.fmt || (v => (v >= 1000 ? ctx.num(v / 1000, v % 1000 && v < 9950 ? 1 : 0) + 'K' : ctx.num(v)));
    const Lx = 170, Rx = 880, T = pick(o, 'y', 760), B = T + 580, mx = Math.max(...D), step = Math.pow(10, Math.floor(Math.log10(mx / 4))), top = Math.ceil(mx / 4 / step) * step * 4;
    const pts = D.map((v, i) => [Lx + (Rx - Lx) * i / (n - 1), B - (B - T) * v / top]);
    X.save(); X.globalAlpha *= 1 - ko; X.translate(0, 30 * ko);
    if (o.title !== null) { const kt = at(t, o.s, o.s + 0.45, 'expoOut'); ctx.text(X, o.title || 'المتابعين', Rx, T - 150 + 24 * (1 - kt), { family: 'display', size: 92, align: 'right', color: P.ink, alpha: kt });
      if (o.sub !== null) ctx.text(X, o.sub || 'من 200 لـ10 آلاف', Rx, T - 78 + 24 * (1 - kt), { family: 'body', weight: 700, size: 44, align: 'right', color: P.acc, alpha: at(t, o.s + 0.1, o.s + 0.55) }); }
    const kg = at(t, o.s, o.s + 0.25), kc = E.cubicOut(pr(t, o.s + 0.15, o.s + 1.45));
    X.save(); X.globalAlpha *= kg; X.strokeStyle = rgba(P.mut, 0.35); X.lineWidth = 2;
    for (let j = 0; j <= 4; j++) { const gy = B - (B - T) * j / 4; X.beginPath(); X.moveTo(Lx, gy); X.lineTo(Lx + (Rx - Lx) * kg, gy); X.stroke();
      ctx.text(X, fmt(Math.round(top * j / 4 * kc)), Lx - 22, gy + 11, { family: 'num', weight: 600, size: 30, align: 'right', color: P.mut, dir: 'ltr' }); }
    X.strokeStyle = rgba(P.ink, 0.6); X.lineWidth = 3; X.beginPath(); X.moveTo(Lx, B); X.lineTo(Rx, B); X.stroke();
    const every = n > 7 ? 2 : 1; LB.forEach((s, i) => { if (i % every || i >= n) return; ctx.text(X, s, pts[i][0], B + 54, { family: 'body', weight: 700, size: 28, color: P.mut, maxWidth: (Rx - Lx) / (n - 1) * every - 8 }); });
    X.restore();
    const ez = E.cubicInOut, kl = ez(pr(t, o.s + 0.25, o.s + 1.45)); if (kl > 0) {
      const info = ctx.pathInfo(pts), tip = info.at(kl * info.len);
      X.save(); X.beginPath(); X.rect(Lx - 10, T - 200, tip[0] - Lx + 10, B - T + 210); X.clip();
      const area = new Path2D(info.d + ` L${Rx} ${B} L${Lx} ${B} Z`), g = X.createLinearGradient(0, T, 0, B); g.addColorStop(0, rgba(P.acc, 0.35)); g.addColorStop(1, rgba(P.acc, 0)); X.fillStyle = g; X.fill(area); X.restore();
      ctx.drawPath(X, pts, kl, { color: P.acc, width: 9, glow: 18 });
      if (kl < 1) { X.save(); X.shadowColor = P.acc; X.shadowBlur = 20; X.fillStyle = P.acc; X.beginPath(); X.arc(tip[0], tip[1], 13, 0, 6.2832); X.fill(); X.fillStyle = '#FFFFFF'; X.beginPath(); X.arc(tip[0], tip[1], 6, 0, 6.2832); X.fill(); X.restore(); }
      const pi = D.indexOf(mx), pp = pts[pi], tp = o.s + 0.25 + 1.2 * invEase(ez, Math.min(0.999, Math.max(0, (pp[0] - Lx) / (Rx - Lx)))), kp = at(t, tp, tp + 0.4, 'backOut');
      if (kp > ON) { const v = Math.round(mx * E.cubicOut(pr(t, tp, tp + 0.8))), label = o.peak || fmt(v);
        X.save(); X.fillStyle = P.acc; X.beginPath(); X.arc(pp[0], pp[1], 12 * cl(kp), 0, 6.2832); X.fill(); X.fillStyle = '#fff'; X.beginPath(); X.arc(pp[0], pp[1], 5 * cl(kp), 0, 6.2832); X.fill();
        X.font = ctx.font('num', 900, 64); const bw = Math.max(X.measureText(fmt(mx)).width, X.measureText(label).width) + 60, bh = 96, bx = Math.max(Lx, Math.min(Rx + 40 - bw, pp[0] - bw / 2)), byy = pp[1] - 52 - bh;
        X.translate(pp[0], pp[1] - 30); X.scale(kp, kp); X.translate(-pp[0], -(pp[1] - 30)); shd(X, 30, 12, 0.25);
        X.fillStyle = P.acc; X.beginPath(); X.roundRect(bx, byy, bw, bh, 26); X.fill(); X.beginPath(); X.moveTo(pp[0] - 16, byy + bh - 1); X.lineTo(pp[0], byy + bh + 18); X.lineTo(pp[0] + 16, byy + bh - 1); X.fill(); noShd(X);
        ctx.text(X, label, bx + bw / 2, byy + 70, { family: 'num', weight: 900, size: 64, color: P.onAcc || '#fff', dir: 'ltr' }); X.restore(); } }
    X.restore();
  };

  /* 84 زخرفة تتفتح — زخرفة هندسية (شبكة مثمّنات ومربعات، وداخل كل مثمّن نجمة ثمانية) ترتسم من المركز لبرّا وتلف ببطء، وبعد 1.5 ث تهدأ لملمس خفيف 15%. آمنة ورا الآية (هندسة بلا كائنات).
     بالقصّ (ماك) تنحط ورا الشخص؛ بلاه فوق الفيديو. o: {s, out, video, person, at=[540,760] (المركز), cell=240, color=P.acc, settle=1.5, power=1} */
  const GIRIH = (() => { const R = 100 / Math.cos(Math.PI / 8), V = i => [R * Math.cos(Math.PI / 8 + i * Math.PI / 4), R * Math.sin(Math.PI / 8 + i * Math.PI / 4)].map(v => v.toFixed(2));
    let d = 'M' + V(0).join(' '); for (let i = 1; i <= 8; i++) d += ' L' + V(i % 8).join(' ');
    const Q = (a0) => { let q = ''; for (let i = 0; i <= 4; i++) { const a = a0 + i * Math.PI / 2; q += (i ? ' L' : 'M') + (100 * Math.cos(a)).toFixed(2) + ' ' + (100 * Math.sin(a)).toFixed(2); } return q; };
    return [d, Q(0) + ' ' + Q(Math.PI / 4)]; })();   // المثمّن + نجمة ثمانية (مربعين متراكبين، رؤوسها على منتصف أضلاع المثمّن) — شبكة مثمّنات ومربعات
  FX.girihBloom = (ctx, t, o) => {
    const { X, P, E, at } = ctx; if (o.video) o.video(X); if (t < o.s) return;
    const ko = o.out != null ? at(t, o.out, o.out + 0.6, 'cubicIn') : 0, PM = hasP(o);
    if (ko < 1) { const c = o.cell || 240, sc = c / 200, C = o.at || [540, 760], rot = 2 * (t - o.s) * Math.PI / 180, kf = E.sineInOut(pr(t, o.s + (o.settle || 1.5), o.s + (o.settle || 1.5) + 0.8));
      const al = lerp(0.5, 0.15, kf) * (1 - ko) * (o.power || 1), R = Math.ceil(1500 / c);
      X.save(); X.translate(C[0], C[1]); X.rotate(rot); X.globalAlpha *= al;
      for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) { const u = i * c, v = j * c, dd = Math.hypot(u, v); if (dd > 1500) continue;
        const k = E.cubicOut(pr(t, o.s + dd * 0.0008, o.s + dd * 0.0008 + 0.6)); if (k <= 0) continue;
        X.save(); X.translate(u, v); X.scale(sc, sc); ctx.drawPath(X, GIRIH[0], k, { color: o.color || P.acc, width: 3 / sc, smooth: false }); ctx.drawPath(X, GIRIH[1], k, { color: o.color || P.acc, width: 3 / sc, smooth: false }); X.restore(); }
      X.restore(); }
    if (PM) o.person(X);
  };

  /* 85 فقاعة كلام — فقاعة كوميك تطلع فوق يسار فمك (من تتبع الوجه) وذيلها يأشر عليه، تكبر من رأس الذيل بنطّة، الكلام ينكتب داخلها كلمة كلمة، تنبض مع الإيقاع، وتطلع بفرقعة.
     o: {s, out, text='قلت بخاطري: خلاص', face (MV.faceAt | {x,y,w,h} | [x,y]) — بلاه الوجه (390,560,300×370) والفقاعة فوق يساره، line (أوقات الكلمات من الصوت), thought=false (ذيل دواير = «قلت بخاطري»), accent:[i], size=84} */
  FX.speechBubble = (ctx, t, o) => {
    const { X, P, E, at } = ctx; if (t < o.s) return;
    const out = o.out != null ? o.out : o.s + 2.6, ko = pr(t, out, out + 0.16); if (ko >= 1 && t > out + 0.5) return;
    const f = faceOf(o, o.s, { x: 390, y: 560, w: 300, h: 370 }), M = [f.mx, f.my], size = o.size || 84, str = o.text || 'قلت بخاطري: خلاص';
    const L = ctx.text.layout(X, str, { family: 'display', size, maxWidth: 640, lineHeight: 1.25 }), bw = Math.max(280, L.width + 120), bh = L.height + 100;
    // فوق يسار الوجه (بعيد عن أزرار اليمين) — ولو ما فيه مكان فوق، جنبه يسار
    let cx = f.cx - 150 - bw * 0.25, cy = f.y - 50 - bh / 2; if (cy - bh / 2 < 190) { cy = 190 + bh / 2; cx = Math.min(cx, f.x - 40 - bw / 2); }
    cx = Math.max(60 + bw / 2, Math.min(900 - bw / 2, cx)); cy = Math.min(1500 - bh / 2, cy);
    const dx = M[0] - cx, dy = M[1] - cy, dl = Math.hypot(dx, dy) || 1, ux = dx / dl, uy = dy / dl, edge = Math.min(bw / 2 / Math.max(0.01, Math.abs(ux)), bh / 2 / Math.max(0.01, Math.abs(uy))) - 34;
    const inF = (x, y) => ((x - f.cx) / (f.w * 0.56)) ** 2 + ((y - f.cy) / (f.h * 0.56)) ** 2 < 1;   // الذيل يوقف قبل الوجه
    let tl = edge + 40; while (tl < dl - 40 && !inF(cx + ux * tl, cy + uy * tl)) tl += 6; tl = Math.max(edge + 70, tl - 24);
    const tip = [cx + ux * tl, cy + uy * tl], base = [cx + ux * edge, cy + uy * edge], px = -uy, py = ux;
    const kin = E.backOut(pr(t, o.s, o.s + 0.25)), bp = ctx.beatPulse ? ctx.beatPulse(t) : Math.pow(Math.max(0, Math.sin((t - o.s) * Math.PI * 4)), 6) * 0.6, z = (ko > 0 ? 1 + 0.15 * ko : kin) * (1 + 0.025 * bp);
    X.save(); X.globalAlpha *= 1 - ko; X.translate(tip[0], tip[1]); X.scale(z, z); X.rotate(0.015 * Math.sin((t - o.s) * 5)); X.translate(-tip[0], -tip[1]);
    const body = () => { X.beginPath(); X.roundRect(cx - bw / 2, cy - bh / 2, bw, bh, Math.min(bh / 2, 70)); };
    const tail = () => { X.beginPath(); X.moveTo(base[0] + px * 36, base[1] + py * 36); X.quadraticCurveTo(lerp(base[0], tip[0], 0.6) + px * 12, lerp(base[1], tip[1], 0.6) + py * 12, tip[0], tip[1]);
      X.quadraticCurveTo(lerp(base[0], tip[0], 0.5) - px * 4, lerp(base[1], tip[1], 0.5) - py * 4, base[0] - px * 36, base[1] - py * 36); X.closePath(); };
    const dots = [[0.45, 26], [0.72, 17], [0.95, 10]].map(([q, r]) => [lerp(base[0] + ux * 30, tip[0], q), lerp(base[1] + uy * 30, tip[1], q), r]);
    shd(X, 30, 14, 0.22); X.fillStyle = P.bg; body(); X.fill(); noShd(X);
    X.lineWidth = 10; X.strokeStyle = P.ink; X.lineJoin = 'round'; X.fillStyle = P.bg;
    if (o.thought) dots.forEach(([xx, yy, r]) => { X.beginPath(); X.arc(xx, yy, r, 0, 6.2832); X.lineWidth = 6; X.stroke(); X.fill(); });
    else { tail(); X.stroke(); } X.lineWidth = 10; body(); X.stroke(); body(); X.fill(); if (!o.thought) { tail(); X.fill(); }
    ctx.text.drawLayout(X, L, cx, cy - L.height / 2 + size * 0.88, { perWord: i => { const w0 = o.line != null ? ctx.wordTime(o.line, i).s : o.s + 0.2 + i * 0.13, k = at(t, w0, w0 + 0.16, 'backOut');
      return { alpha: k > ON ? 1 : 0, scale: 0.7 + 0.3 * k, color: (o.accent || []).includes(i) ? P.acc : P.ink }; } });
    X.restore();
    const pp = pr(t, out, out + 0.35); if (pp > 0 && pp < 1) for (let i = 0; i < 3; i++) { const a = -2.4 + i * 0.9, d = 30 + 110 * E.cubicOut(pp); X.fillStyle = i === 1 ? P.acc : P.ink; X.globalAlpha = 1 - pp;
      X.beginPath(); X.arc(cx + Math.cos(a) * (bw / 2 + d - 40), cy + Math.sin(a) * (bh / 2 + d - 40), 12 * (1 - pp) + 3, 0, 6.2832); X.fill(); X.globalAlpha = 1; }
  };

  /* 86 كاميرا ثانية — أقوى ادعاء: قص مباشر (بلا تسهيل) لكروب ×1.35 والوجه على خط الثلث، يثبت لين آخر الجملة ويرجع بقص. ولو third: قص ثالث ×1.15 مزاح كأنها كاميرا ثالثة. داخل الكروب drift 2% عشان ما يموت.
     الوجه ثابت على أول فريم بكل لقطة (الكاميرا الحقيقية ما تلحق). o: {s, out (آخر الجملة), video|draw, face (MV.faceAt…) بلاه [540,700], zoom=1.35, third (وقت القص الثالث), z3=1.15, drift=.02}. الحد ×2. */
  FX.punchCut = (ctx, t, o) => {
    const { X } = ctx, V = o.draw || o.video; if (t < o.s || (o.out != null && t >= o.out)) { V(X); return; }
    const th = o.third != null && t >= o.third, seg = th ? o.third : o.s, segE = o.out != null ? o.out : seg + 2, z0 = Math.min(2, th ? (o.z3 || 1.15) : (o.zoom || 1.35));
    const f = faceOf(o, seg, [540, 700]), zz = z0 * (1 + (o.drift == null ? 0.02 : o.drift) * pr(t, seg, segE)), tg = th ? [430, 660] : [540, 640];
    const tx = cl(tg[0] - f.cx * zz, 1080 - 1080 * zz, 0), ty = cl(tg[1] - f.cy * zz, 1920 - 1920 * zz, 0);
    X.save(); X.translate(tx, ty); X.scale(zz, zz); V(X); X.restore();
  };

  /* 87 خط المسح — انتقال: خط مضيء ينزل من فوق لتحت، فوقه المشهد الجديد وتحته القديم (مجمّد لو Aat = MV.frameAt)، وتحت الخط شريط سلِت سكان: صف البكسل اللي عند الخط ممطوط ويبهت.
     o: {s, dur=.9, A, B, Aat:(Y,t)=>bool, band=60, hud=true (قراءة SCAN % يسار)} */
  FX.scanLine = (ctx, t, o) => {
    const { X, P, E } = ctx, k = E.cubicInOut(pr(t, o.s, o.s + (o.dur || 0.9))); if (k <= 0) { o.A(X); return; } if (k >= 1) { o.B(X); return; }
    const ly = 1920 * k, band = o.band || 60, m = X.getTransform().a;
    const Ao = offC(X, 'scA'); if (!(o.Aat && o.Aat(Ao.Y, o.s))) o.A(Ao.Y);
    X.save(); X.beginPath(); X.rect(0, 0, 1080, ly); X.clip(); o.B(X); X.restore();
    X.save(); X.beginPath(); X.rect(0, ly, 1080, 1920 - ly); X.clip(); X.drawImage(Ao.c, 0, 0, 1080, 1920);
    const S = offC(X, 'scS'); S.Y.save(); S.Y.setTransform(1, 0, 0, 1, 0, 0); S.Y.imageSmoothingEnabled = false; const ry = Math.min(Ao.c.height - 1, Math.floor(ly * m));
    S.Y.drawImage(Ao.c, 0, ry, Ao.c.width, 1, 0, 0, Ao.c.width, Math.ceil(band * m)); S.Y.globalCompositeOperation = 'destination-in'; const g = S.Y.createLinearGradient(0, 0, 0, band * m); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)'); S.Y.fillStyle = g; S.Y.fillRect(0, 0, Ao.c.width, Math.ceil(band * m)); S.Y.restore();
    X.drawImage(S.c, 0, 0, S.c.width, Math.ceil(band * m), 0, ly, 1080, band); X.restore();
    const gl = X.createLinearGradient(0, ly - 40, 0, ly + 40); gl.addColorStop(0, rgba(P.acc, 0)); gl.addColorStop(0.5, rgba(P.acc, 0.35)); gl.addColorStop(1, rgba(P.acc, 0)); X.fillStyle = gl; X.fillRect(0, ly - 40, 1080, 80);
    X.save(); X.shadowColor = P.acc; X.shadowBlur = 30; X.fillStyle = P.acc; X.fillRect(0, ly - 2, 1080, 4); X.fillStyle = '#FFFFFF'; X.globalAlpha = 0.7; X.fillRect(0, ly - 0.75, 1080, 1.5); X.restore();
    if (o.hud !== false && ly > 190 && ly < 1600) { X.save(); X.fillStyle = P.acc; X.fillRect(40, ly - 52, 6, 34); ctx.text(X, 'SCAN ' + ctx.num(Math.round(k * 100)) + '%', 60, ly - 24, { family: 'num', weight: 700, size: 30, align: 'left', color: P.acc, dir: 'ltr' }); X.restore(); }
  };


  /* ═══ 74 + 88–100: الدفعة ج (17 أكتوبر) — نفس العقد ═══
     الآية (74): خط Amiri Quran العثماني (motion/fonts — بالمحرّك محمّل، وبريل الكلام MV.needFont يحمّله من مجلد الشغل).
     الكف (91): o.palm = MV.palmAt (palm.js من scripts/29_handtrack.py — ماك) → {x,y,c} أو null. */
  const AR_DIG = '٠١٢٣٤٥٦٧٨٩';
  const QFAM = 'Amiri Quran';
  const QMARKS = /^[ؐ-ًؚ-ٰٟۖ-ۭ]+$/;          // علامة وقف/ضبط لحالها (مثل ۗ) — تلتصق بالكلمة اللي قبلها
  const star8 = (X, x, y, r, rot) => { X.save(); X.translate(x, y); X.rotate(rot || 0); X.strokeRect(-r, -r, 2 * r, 2 * r); X.rotate(Math.PI / 4); X.strokeRect(-r, -r, 2 * r, 2 * r); X.restore(); };
  const heartPath = (X, x, y, s) => { X.beginPath(); X.moveTo(x, y + 0.35 * s);
    X.bezierCurveTo(x - 0.05 * s, y + 0.3 * s, x - 0.5 * s, y + 0.05 * s, x - 0.5 * s, y - 0.18 * s); X.bezierCurveTo(x - 0.5 * s, y - 0.42 * s, x - 0.18 * s, y - 0.5 * s, x, y - 0.25 * s);
    X.bezierCurveTo(x + 0.18 * s, y - 0.5 * s, x + 0.5 * s, y - 0.42 * s, x + 0.5 * s, y - 0.18 * s); X.bezierCurveTo(x + 0.5 * s, y + 0.05 * s, x + 0.05 * s, y + 0.3 * s, x, y + 0.35 * s); X.closePath(); };
  // سهم الماوس (رأسه عند x,y) — حبر الثيم وحدّ فاتح
  const arrowCur = (ctx, X, x, y, sc) => { const P = ctx.P, pts = [[0, 0], [0, 36], [9, 28], [15, 42], [22, 39], [16, 25], [27, 25]];
    X.save(); X.translate(x, y); X.scale(sc, sc); shd(X, 10, 4, 0.3); X.beginPath(); pts.forEach((p, i) => (i ? X.lineTo(p[0], p[1]) : X.moveTo(p[0], p[1]))); X.closePath();
    X.fillStyle = darker(P.ink, P.bg); X.fill(); noShd(X); X.lineJoin = 'round'; X.lineWidth = 2.6; X.strokeStyle = lighter(P.bg, '#FFFFFF'); X.stroke(); X.restore(); };
  const bez3 = (a, b, c, d, k) => { const u = 1 - k; return [u * u * u * a[0] + 3 * u * u * k * b[0] + 3 * u * k * k * c[0] + k * k * k * d[0], u * u * u * a[1] + 3 * u * u * k * b[1] + 3 * u * k * k * c[1] + k * k * k * d[1]]; };

  /* 74 آية بسكينة — الآية بخط عثماني (Amiri Quran) داخل إطار هندسي رفيع مزدوج يرتسم، ونجوم ثمانية بالزوايا، واسم السورة فوق، والكلمات تطلع كلمة كلمة بهدوء (شفافية + طلعة خفيفة)،
     وآخرها علامة نهاية الآية ۝ برقمها، وتوهج دافي خلفها، وزحف 2% ولمعة وحدة تعبر. ⛔ قواعد القرآن (references/moves.md 3هـ):
     - o.text = نص الآية **كما جاب من المصدر** (Tarteel MCP / quran.com، رسم عثماني) — لا تكتبه من الذاكرة. الدالة ما تغيّر حرفاً: تقسم على الفراغات بس (وعلامة الوقف تلتصق بكلمتها).
     - ممنوع عليها أي حركة كلام ثانية (62 نقاط تنزل بالذات، 66، الكشيدة، القلتش…). الخلفية الثيم أو الفيديو مغمّق 60% بلا صور كائنات حية فوقها.
     o: {text, surah:'الرعد' (null بلا اسم), ayah:28 (رقم ۝، null بلاها), digits:'arabic'|'western' (افتراضي arabic = ٢٨ — ترسم مباشرة بلا تحويل المحرّك),
         ref:'13 : 28' (سطر صغير تحت، اختياري), s, out, wordsAt=1 (ث بعد s), stagger=.42, times:[…] (بداية كل كلمة، بدل stagger — مثلاً مع التلاوة),
         size=124 (يصغر لحاله لين ≤3 أسطر), maxWidth=760, y=960, video (خلفية مغمّقة)} */
  FX.ayahCalm = (ctx, t, o) => {
    const { X, P, E, at } = ctx, s = o.s || 0, cy = pick(o, 'y', 960), onV = typeof o.video === 'function';
    const ko = o.out != null ? at(t, o.out, o.out + 0.7, 'sineInOut') : 0, vis = 1 - ko;
    if (onV) { o.video(X); X.fillStyle = 'rgba(0,0,0,.6)'; X.fillRect(0, 0, 1080, 1920); } else if (o.bg !== false) { X.fillStyle = P.bg; X.fillRect(0, 0, 1080, 1920); }
    if (t < s || vis <= 0) return;
    const ink = onV ? lighter(P.bg, P.ink) : P.ink, lt = t - s;
    const ready = hasFace(QFAM) || (typeof ctx.needFont === 'function' && ctx.needFont(QFAM));
    // التوهج الدافي (يتنفّس ببطء)
    const kg = at(lt, 0, 1.2, 'sineOut') * vis * (0.9 + 0.1 * Math.sin(lt * 1.3));
    const gg = X.createRadialGradient(540, cy - 60, 0, 540, cy - 60, 760); gg.addColorStop(0, rgba(P.hi || P.acc, 0.28 * kg)); gg.addColorStop(1, rgba(P.hi || P.acc, 0)); X.fillStyle = gg; X.fillRect(0, 0, 1080, 1920);
    // الكلمات (بلا أي تعديل على النص)
    const raw = String(o.text || '').trim().split(/\s+/).filter(Boolean), toks = [];
    raw.forEach(w => { if (QMARKS.test(w) && toks.length) toks[toks.length - 1] += ' ' + w; else toks.push(w); });
    let size = o.size || 124, lines, W, sp, mw;
    const qf = sz => '400 ' + sz + 'px "' + QFAM + '"', maxW = o.maxWidth || 760;
    const wrap = lim => { const L = [[]]; let cw = 0; toks.forEach((w, i) => { const add = (L[L.length - 1].length ? sp : 0) + W[i]; if (L[L.length - 1].length && cw + add > lim) { L.push([]); cw = 0; } L[L.length - 1].push(i); cw += (L[L.length - 1].length > 1 ? sp : 0) + W[i]; }); return L; };
    for (;;) { X.save(); X.font = qf(size); X.direction = 'rtl'; W = toks.map(w => X.measureText(w).width); sp = X.measureText(' ').width; X.font = qf(size * 0.78); mw = X.measureText('۝').width; X.restore();
      if (o.ayah != null && toks.length) W[W.length - 1] += sp + mw;                      // ۝ آخر السطر الأخير
      lines = wrap(maxW); if (lines.length <= 3 || size <= 64) break; size -= 8; }
    if (lines.length > 1) { const n = lines.length, tot = W.reduce((a, b) => a + b, 0) + sp * (toks.length - 1); let lim = Math.max(...W, tot / n);   // توازن الأسطر
      while (lim < maxW && wrap(lim).length > n) lim += 12; lines = wrap(lim); }
    const lw = lines.map(L => L.reduce((a, i) => a + W[i], 0) + sp * (L.length - 1)), n = lines.length, lh = size * 1.7;
    const H = (n - 1) * lh + 2.2 * size, b0 = cy - H / 2 + 1.25 * size, fw = cl(Math.max(...lw) + 2 * 95, 620, 960), fx0 = 540 - fw / 2, fx1 = 540 + fw / 2, fy0 = b0 - 1.25 * size - 22, fy1 = b0 + (n - 1) * lh + 0.95 * size + 22;
    // زحف 2% طول مدة الآية
    const dz = 1 + 0.02 * pr(t, s, o.out != null ? o.out : s + 8);
    X.save(); X.globalAlpha *= vis; zoomAt(X, [540, cy], dz);
    const fr = (ins, k, w, col) => ctx.drawPath(X, [[fx0 + ins, fy0 + ins], [fx1 - ins, fy0 + ins], [fx1 - ins, fy1 - ins], [fx0 + ins, fy1 - ins], [fx0 + ins, fy0 + ins]], k, { width: w, color: col, smooth: false });
    fr(0, at(lt, 0.1, 1.6, 'sineInOut'), 3, P.clay || P.acc); fr(20, at(lt, 0.4, 1.9, 'sineInOut'), 1.5, P.hi || P.acc);
    [[fx0, fy0], [fx1, fy0], [fx1, fy1], [fx0, fy1]].forEach(([x, y], i) => { const k = at(lt, 1.2 + i * 0.1, 1.7 + i * 0.1, 'cubicOut'); if (k <= 0) return;
      X.save(); X.globalAlpha *= k; X.strokeStyle = P.acc; X.lineWidth = 3; star8(X, x, y, 14, Math.PI / 4 * k); X.restore(); });
    if (o.surah !== null) ctx.text(X, 'سورة ' + (o.surah || ''), 540, fy0 - 62, { family: 'body', weight: 700, size: 34, color: onV ? ink : P.mut, alpha: at(lt, 0.6, 1.2) });
    const w0 = s + pick(o, 'wordsAt', 1), st = pick(o, 'stagger', 0.42), tw = i => (o.times && o.times[i] != null ? o.times[i] : w0 + i * st);
    let lastEnd = tw(toks.length - 1) + 0.9;
    if (ready) {
      X.save(); X.font = qf(size); X.direction = 'rtl'; X.textAlign = 'right'; X.textBaseline = 'alphabetic'; X.fillStyle = ink;
      lines.forEach((L, li) => { let x = 540 + lw[li] / 2; const y = b0 + li * lh;
        L.forEach(i => { const k = E.sineOut(pr(t, tw(i), tw(i) + 0.9)); const wi = W[i] - (o.ayah != null && i === toks.length - 1 ? sp + mw : 0);
          if (k > 0) { X.globalAlpha = k * vis; X.fillText(toks[i], x, y + 14 * (1 - k)); } x -= wi + sp; });
        if (li === n - 1 && o.ayah != null) {                                                    // ۝ برقمه — يرسم مباشرة (بلا تحويل الأرقام)
          const te = tw(toks.length - 1) + 0.6, ke = E.sineOut(pr(t, te, te + 0.8)); lastEnd = te + 0.8;
          if (ke > 0) { const mx = x - mw / 2 + 6, ms = size * 0.78; X.globalAlpha = ke * vis; X.textAlign = 'center'; X.fillStyle = P.acc; X.font = qf(ms);
            const mm = X.measureText('۝'), gc = y - (mm.actualBoundingBoxAscent - mm.actualBoundingBoxDescent) / 2; X.fillText('۝', mx, y);
            const dg = o.digits === 'western' ? String(o.ayah) : String(o.ayah).replace(/[0-9]/g, d => AR_DIG[+d]);
            X.font = qf(Math.round(ms * 0.42)); X.fillStyle = ink; const dm = X.measureText(dg); X.fillText(dg, mx, gc + (dm.actualBoundingBoxAscent - dm.actualBoundingBoxDescent) / 2); } }
      }); X.restore();
    } else if (typeof ctx.needFont !== 'function' && !FX._ayahWarn) { FX._ayahWarn = 1; console.warn('⚠️ ayahCalm: خط Amiri Quran مو محمّل — الآية ما انرسمت (MV.needFont / motion/fonts)'); }
    // لمعة وحدة تعبر بعد ما تكتمل
    const ks = pr(t, lastEnd + 0.1, lastEnd + 1.1); if (ks > 0 && ks < 1) { X.save(); X.beginPath(); X.rect(fx0, fy0, fw, fy1 - fy0); X.clip();
      const bx = lerp(fx1 + 200, fx0 - 200, E.sineInOut(ks)); X.translate(bx, (fy0 + fy1) / 2); X.rotate(-0.35); const g2 = X.createLinearGradient(-90, 0, 90, 0);
      g2.addColorStop(0, 'rgba(255,255,255,0)'); g2.addColorStop(0.5, 'rgba(255,255,255,.12)'); g2.addColorStop(1, 'rgba(255,255,255,0)'); X.fillStyle = g2; X.fillRect(-90, -900, 180, 1800); X.restore(); }
    if (o.ref) ctx.text(X, o.ref, 540, fy1 + 72, { family: 'num', weight: 500, size: 30, color: onV ? ink : P.mut, dir: 'ltr', alpha: at(t, lastEnd - 0.2, lastEnd + 0.4) });
    X.restore();
  };

  /* 88 بوست يطلع — «واحد كتب لي…»: كرت بوست عام (بلا شعار أي منصة): صورة دايرية، اسم، معرّف، علامة توثيق. يطلع من تحت ومن غباش، الكلام ينكتب كلمة كلمة مع الصوت،
     الأرقام تعد، والقلب ينبض بالآخر وحوله جزيئات. ⚠ لا تسوي بوست مزيف لشخص حقيقي: يا لقطة حقيقية، يا كلام صاحب الحساب نفسه.
     o: {s, out, text|line, step=.12, name='اسمك', handle='@handle', verified=true, avatar:(Y,R)=>{} (بلاها أول حرف من الاسم), likes=1200, replies=48, reposts=210, y=900, video (خلفية)} */
  FX.postCard = (ctx, t, o) => {
    const { X, P, E, at } = ctx; if (o.video) o.video(X); else if (o.bg !== false) { X.fillStyle = P.bg; X.fillRect(0, 0, 1080, 1920); }
    if (t < o.s) return; const ko = o.out != null ? at(t, o.out, o.out + 0.4, 'cubicIn') : 0; if (ko >= 1) return;
    const k = E.expoOut(pr(t, o.s, o.s + 0.4)), step = pick(o, 'step', 0.12), text = o.text || ctx.lineSpan(o.line).text;
    const L = ctx.text.layout(X, text, { family: 'body', weight: 400, size: 50, maxWidth: 780, lineHeight: 1.5 }), nW = L.lines.reduce((a, l) => a + l.words.length, 0);
    const tw = i => (o.line != null ? ctx.wordTime(o.line, i).s : o.s + 0.45 + i * step), tEnd = tw(nW - 1) + 0.25;
    const h = 170 + L.lines.length * 75 + 150, top = pick(o, 'y', 900) - h / 2 + 40 * (1 - k) + 40 * ko, x0 = 90, x1 = 990, card = mixC(P.bg, '#FFFFFF', 0.7);
    X.save(); X.globalAlpha *= cl(k * 1.6) * (1 - ko); const bl = 10 * (1 - k); if (bl > 0.3) X.filter = 'blur(' + bl.toFixed(1) + 'px)';
    shd(X, 50, 18, 0.18); X.fillStyle = card; X.beginPath(); X.roundRect(x0, top, x1 - x0, h, 44); X.fill(); noShd(X);
    const ax = x1 - 50 - 46, ay = top + 85, nm = o.name || 'اسمك';
    X.save(); X.beginPath(); X.arc(ax, ay, 46, 0, 6.2832); X.clip();
    if (typeof o.avatar === 'function') o.avatar(X, { x: ax - 46, y: ay - 46, w: 92, h: 92 }); else { X.fillStyle = P.acc; X.fillRect(ax - 46, ay - 46, 92, 92); ctx.text(X, [...nm][0], ax, ay + 16, { family: 'body', weight: 700, size: 44, color: P.onAcc || '#FFFFFF' }); }
    X.restore();
    const nx = ax - 46 - 22; ctx.text(X, nm, nx, ay - 4, { family: 'body', weight: 700, size: 40, align: 'right', color: P.ink });
    if (o.verified !== false) { X.save(); X.font = ctx.font('body', 700, 40); const vx = nx - X.measureText(nm).width - 26, vy = ay - 17; X.fillStyle = P.acc; X.beginPath(); X.arc(vx, vy, 15, 0, 6.2832); X.fill();
      X.strokeStyle = P.onAcc || '#FFFFFF'; X.lineWidth = 3.4; X.lineCap = 'round'; X.lineJoin = 'round'; X.beginPath(); X.moveTo(vx - 7, vy); X.lineTo(vx - 2, vy + 5); X.lineTo(vx + 7, vy - 5); X.stroke(); X.restore(); }
    ctx.text(X, o.handle || '@handle', nx, ay + 40, { family: 'num', weight: 500, size: 28, align: 'right', color: P.mut, dir: 'ltr' });
    ctx.text.drawLayout(X, L, x1 - 50, top + 205, { align: 'right', color: P.ink, perWord: i => { const kk = at(t, tw(i) - 0.04, tw(i) + 0.2, 'cubicOut'); return { alpha: kk, dy: 10 * (1 - kk) }; } });
    const ry = top + h - 62; X.fillStyle = rgba(P.mut, 0.25); X.fillRect(x0 + 50, ry - 52, x1 - x0 - 100, 2);
    const kc = E.cubicOut(pr(t, tEnd, tEnd + 0.9)), stats = [[o.replies == null ? 48 : o.replies, 'r'], [o.reposts == null ? 210 : o.reposts, 'p'], [o.likes == null ? 1200 : o.likes, 'h']];
    stats.forEach(([v, kind], j) => { const ix = x1 - 90 - j * 270; X.save(); X.strokeStyle = P.mut; X.lineWidth = 3.4; X.lineCap = 'round'; X.lineJoin = 'round';
      if (kind === 'r') { X.beginPath(); X.roundRect(ix - 20, ry - 16, 40, 28, 12); X.stroke(); X.beginPath(); X.moveTo(ix - 8, ry + 12); X.lineTo(ix - 14, ry + 22); X.lineTo(ix, ry + 12); X.stroke(); }
      if (kind === 'p') { X.beginPath(); X.moveTo(ix - 20, ry + 4); X.lineTo(ix - 20, ry - 10); X.lineTo(ix + 12, ry - 10); X.moveTo(ix + 6, ry - 16); X.lineTo(ix + 12, ry - 10); X.lineTo(ix + 6, ry - 4);
        X.moveTo(ix + 20, ry - 4); X.lineTo(ix + 20, ry + 10); X.lineTo(ix - 12, ry + 10); X.moveTo(ix - 6, ry + 4); X.lineTo(ix - 12, ry + 10); X.lineTo(ix - 6, ry + 16); X.stroke(); }
      if (kind === 'h') { const th = tEnd + 0.9, kp = pr(t, th, th + 0.35), pul = kp > 0 && kp < 1 ? 1 + 0.35 * Math.sin(kp * Math.PI) : 1;
        X.save(); X.translate(ix, ry); X.scale(pul, pul); heartPath(X, 0, 0, 44); if (t >= th) { X.fillStyle = P.acc; X.fill(); } else X.stroke(); X.restore();
        if (kp > 0 && kp < 1) for (let q = 0; q < 8; q++) { const a = q * Math.PI / 4 + 0.3, d = 30 + 50 * E.cubicOut(kp); X.fillStyle = q % 2 ? P.acc : (P.hi || P.acc); X.globalAlpha = 1 - kp; X.beginPath(); X.arc(ix + Math.cos(a) * d, ry + Math.sin(a) * d, 6 * (1 - kp) + 2, 0, 6.2832); X.fill(); } X.globalAlpha = 1; }
      X.restore(); ctx.text(X, ctx.num(Math.round(v * (kind === 'h' ? kc : Math.min(1, kc * 1.5)))), ix - 36, ry + 12, { family: 'num', weight: 600, size: 30, align: 'right', color: kind === 'h' && t >= tEnd + 0.9 ? P.acc : P.mut, dir: 'ltr' }); });
    X.restore();
  };

  /* 89 الكاميرا تلحقك — كروب ×1.12 يلحق وجهك بتأخير 0.15 ث (مسار منعّم) والوجه على الثلث الفوقاني، مع ميلان خفيف بحسب حركتك — إحساس مصوّر حقيقي.
     يحتاج تتبع الوجه (ماك): face = MV.faceAt (36_facetrack.py). بلاه يرجع لـhandheld (31). o: {s, out, video|draw, face, zoom=1.12, lag=.15} */
  FX.bodyFollow = (ctx, t, o) => {
    const { X, at } = ctx, V = o.draw || o.video, s = o.s || 0;
    const k = at(t, s, s + 0.5, 'cubicInOut') * (o.out != null ? 1 - at(t, o.out, o.out + 0.5, 'cubicInOut') : 1); if (k <= 0) { V(X); return; }
    const tt = t - pick(o, 'lag', 0.15); let sx = 0, sy = 0, sw = 0;
    if (o.face) for (let j = -10; j <= 10; j++) { const f = faceOf(o, tt + j / 30, null); if (!f) continue; const w = Math.exp(-(j * j) / 50); sx += f.cx * w; sy += f.cy * w; sw += w; }   // قاوسي σ=5 فريم
    if (!sw) { FX.handheld(ctx, t, { s, draw: V, e: o.out }); return; }
    const fx = sx / sw, fy = sy / sw, rot = cl(0.6 * Math.PI / 180 * (fx - 540) / 100, -0.05, 0.05) * k, zz = lerp(1, o.zoom || 1.12, k) * (1 + Math.abs(rot) * 1.9);
    const tx = cl(540 - fx * zz, 1080 - 1080 * zz, 0), ty = cl(640 - fy * zz, 1920 - 1920 * zz, 0);
    X.save(); X.translate(540, 960); X.rotate(rot); X.translate(-540, -960); X.translate(tx, ty); X.scale(zz, zz); V(X); X.restore();
  };

  /* 90 صدى الكلمة — كلمة الهوك مكررة 7 صفوف: النص معبّى بلون الهوية والباقي حدود بس تبهت كل ما بعدت، تطلع من النص لبرّا من ورا قناع، تزحف لفوق ببطء، وعلى out تنطوي بالصف اللي بالنص.
     o: {text, s, out, rows=7, size=150, y=880, drift=40 (px/ث)} — كل الصفوف بين y 160 و1600 */
  FX.echoStack = (ctx, t, o) => {
    const { X, P, E } = ctx; if (t < o.s) return;
    const rows = o.rows || 7, mid = (rows - 1) / 2, str = ctx.text.westernDigits(o.text); let size = o.size || 150;
    X.save(); X.font = ctx.font('display', 400, size); const w = X.measureText(str).width; X.restore(); if (w > 940) size *= 940 / w;
    let gap = 0.82 * size; if (rows * gap > 1360) gap = 1360 / rows;
    const yc0 = pick(o, 'y', 880), top0 = yc0 - mid * gap - size * 0.85, dr = Math.min((o.drift == null ? 40 : o.drift) * Math.max(0, t - o.s - 0.5), Math.max(0, top0 - 160)), yc = yc0 - dr;
    const ko = o.out != null ? E.expoIn(pr(t, o.out, o.out + 0.4)) : 0;
    X.save(); X.font = ctx.font('display', 400, size); X.direction = 'rtl'; X.textAlign = 'center'; X.textBaseline = 'alphabetic'; X.lineJoin = 'round';
    for (let r = 0; r < rows; r++) { const d = r - mid, ad = Math.abs(d), t0 = o.s + ad * 0.05, kr = E.expoOut(pr(t, t0, t0 + 0.45)); if (kr <= 0) continue;
      const y = yc + d * gap * (1 - ko), a = (1 - 0.13 * ad) * (ad ? 1 - ko : 1); if (a <= 0.01) continue;
      X.save(); X.globalAlpha = a; X.beginPath(); X.rect(0, y - size * 1.0, 1080, size * 1.85); X.clip();   // ⚠ القناع ينزل تحت خط الأساس (نقاط ي ب ج… تحت السطر) — لا تقصّه على الخط
      const yy = y + size * 0.3 + size * 1.6 * (1 - kr);
      if (!ad) { X.fillStyle = P.acc; X.fillText(str, 540, yy); } else { X.strokeStyle = P.ink; X.lineWidth = 3; X.strokeText(str, 540, yy); }
      X.restore(); }
    X.restore();
  };

  /* 91 بكفّك — «هذا الشي الصغير…» وإيدك مرفوعة: عنصر (كرت رقم/سعر، أو رسمك) يطفو 120px فوق كفّك ويتمايل، وحوله توهج. يطلع بنطّة لما الإيد تبين (c>0.5) ويختفي لما تنزل.
     التتبع (ماك): palm = MV.palmAt (palm.js من scripts/29_handtrack.py). بلاه: العنصر ثابت تحت يسار (at).
     o: {s, out, palm, video, value='42', label='د.ك' (فوق الرقم), item:(Y)=>{} (يرسم حول 0,0 بدل الكرت), lift=120, at=[330,1300]} */
  FX.palmHold = (ctx, t, o) => {
    const { X, P, E } = ctx; if (o.video) o.video(X); if (t < o.s) return;
    const pf = typeof o.palm === 'function' ? o.palm : null, dt = 1 / 30;
    const vis = tt => { if (tt < o.s || (o.out != null && tt >= o.out)) return false; if (!pf) return true; const p = pf(tt); return !!(p && p.c > 0.5); };
    let k, pos;
    if (vis(t)) { let a = 0; while (a < 0.6 && vis(t - a - dt)) a += dt; k = E.backOut(cl(a / 0.35)); pos = pf ? pf(t) : null; }
    else { let b = 0; while (b < 0.3 && !vis(t - b - dt)) b += dt; if (b >= 0.3) return; k = 1 - b / 0.2; if (k <= 0) return; pos = pf ? pf(t - b - dt) : null; }
    const ap = o.at || [330, 1300], x = cl(pos ? pos.x : ap[0], 200, 880), y = cl((pos ? pos.y : ap[1]) - pick(o, 'lift', 120), 300, 1480) + 14 * Math.sin(2 * Math.PI * 1.2 * t);
    X.save(); X.translate(x, y); X.scale(k, k); X.rotate(0.04 * Math.sin(2 * Math.PI * 0.6 * t));
    const g = X.createRadialGradient(0, 0, 0, 0, 0, 230); g.addColorStop(0, rgba(P.acc, 0.35)); g.addColorStop(1, rgba(P.acc, 0)); X.fillStyle = g; X.fillRect(-230, -230, 460, 460);
    if (typeof o.item === 'function') o.item(X);
    else { shd(X, 40, 18, 0.3); X.fillStyle = P.ink; X.beginPath(); X.roundRect(-150, -100, 300, 200, 40); X.fill(); noShd(X);
      X.strokeStyle = rgba(P.acc, 0.6); X.lineWidth = 2; X.stroke();
      if (o.label !== null) ctx.text(X, o.label || 'د.ك', 0, -42, { family: 'body', weight: 700, size: 32, color: P.bg, alpha: 0.75 });
      ctx.text(X, String(o.value == null ? '42' : o.value), 0, 62, { family: 'display', size: 96, color: P.acc, maxWidth: 260 }); }
    X.restore();
    if (pos) { X.save(); X.globalAlpha = 0.18 * cl(k); X.fillStyle = P.ink; X.beginPath(); X.ellipse(x, cl(pos.y, 300, 1600) - 8, 70 * cl(k), 14, 0, 0, 6.2832); X.fill(); X.restore(); }
  };

  /* 92 قص البنتو — «عندي 4 أشياء…»: المشهد يصغر لخانة بشبكة بنتو (خانات بطولين)، الخانات الثانية تطلع حوله بنطّات، الكاميرا تنزلق لخانة المشهد الجديد، وهو يكبر لين يغطي الشاشة.
     o: {s, A, B, tiles:[{big, small} | (Y,R)=>{}] (خانتين، افتراضي 4 أدوات / ×2 أسرع)} */
  FX.bentoCut = (ctx, t, o) => {
    const { X, P, E } = ctx; if (t < o.s) { o.A(X); return; }
    const g = 18, top = 200, lx = 60, cw = (960 - g) / 2, ch = (1400 - 2 * g) / 3;
    const RA = { x: lx + cw + g, y: top, w: cw, h: 2 * ch + g }, RB = { x: lx, y: top + ch + g, w: cw, h: 2 * ch + g }, R1 = { x: lx, y: top, w: cw, h: ch }, R2 = { x: lx + cw + g, y: top + 2 * (ch + g), w: cw, h: ch };
    const k1 = E.expoInOut(pr(t, o.s, o.s + 0.5)), tk = j => E.backOut(pr(t, o.s + 0.3 + 0.06 * j, o.s + 0.72 + 0.06 * j));
    const k3 = E.cubicInOut(pr(t, o.s + 1.0, o.s + 1.4)), k4 = E.expoIn(pr(t, o.s + 1.4, o.s + 1.8)); if (k4 >= 1) { o.B(X); return; }
    X.fillStyle = P.bg; X.fillRect(0, 0, 1080, 1920);
    const c = [lerp(540, RB.x + RB.w / 2, k3), lerp(960, RB.y + RB.h / 2, k3)], z = lerp(1, 1.12, k3);
    const T = o.tiles || [{ big: '4', small: 'أدوات' }, { big: '×2', small: 'أسرع' }];
    const tile = (R, j, draw) => { const k = tk(j); if (k <= ON) return; X.save(); X.translate(R.x + R.w / 2, R.y + R.h / 2); X.scale(k, k); X.translate(-R.x - R.w / 2, -R.y - R.h / 2); draw(R); X.restore(); };
    X.save(); X.translate(540, 960); X.scale(z, z); X.translate(-c[0], -c[1]);
    [R1, R2].forEach((R, j) => tile(R, j, R => { const d = T[j]; if (typeof d === 'function') { X.save(); X.beginPath(); X.roundRect(R.x, R.y, R.w, R.h, 36); X.clip(); d(X, R); X.restore(); return; }
      const bg = j ? P.ink : P.acc, fg = j ? P.bg : (P.onAcc || '#FFFFFF'); shd(X, 30, 12, 0.18); X.fillStyle = bg; X.beginPath(); X.roundRect(R.x, R.y, R.w, R.h, 36); X.fill(); noShd(X);
      if (d) { ctx.text(X, d.big || '', R.x + R.w / 2, R.y + R.h * 0.56, { family: 'display', size: 170, color: fg, maxWidth: R.w - 60 }); ctx.text(X, d.small || '', R.x + R.w / 2, R.y + R.h * 0.84, { family: 'body', weight: 700, size: 40, color: fg, alpha: 0.85, maxWidth: R.w - 60 }); } }));
    tile(RB, 2, R => { shd(X, 30, 12, 0.18); X.fillStyle = P.ink; X.beginPath(); X.roundRect(R.x, R.y, R.w, R.h, 36); X.fill(); noShd(X); fitIn(X, R, 36, Y => o.B(Y)); });
    const ra = lerpR(FULL, RA, k1); X.save(); if (k1 > 0.02) { shd(X, 50 * k1, 20 * k1, 0.25 * k1); X.fillStyle = P.ink; X.beginPath(); X.roundRect(ra.x, ra.y, ra.w, ra.h, 36 * k1); X.fill(); noShd(X); }
    fitIn(X, ra, 36 * k1, Y => o.A(Y)); X.restore();
    X.restore();
    if (k4 > 0) { const sR = { x: (RB.x - c[0]) * z + 540, y: (RB.y - c[1]) * z + 960, w: RB.w * z, h: RB.h * z }, r = lerpR(sR, FULL, k4);
      X.fillStyle = P.ink; X.beginPath(); X.roundRect(r.x, r.y, r.w, r.h, 36 * (1 - k4)); X.fill(); fitIn(X, r, 36 * (1 - k4), Y => o.B(Y)); }
  };

  /* 93 فاتورة تطبع — «كم كلّفني…»: شق طابعة، والورقة تطلع لتحت بقفزات الطابعة (40px كل 0.06 ث) مع رجّة، البنود RTL (الاسم يمين والسعر يسار)، فاصل متقطع،
     الورقة تنفرد لتحت والعنوان أول، المجموع يعد ويتظلل بلون الهوية، وبالآخر تنقطع (تميل وتنزل). o: {s, out, items:[{name, price}], total (بلاه المجموع), currency='د.ك', title='الفاتورة', totalLabel='المجموع'} */
  FX.receiptPrint = (ctx, t, o) => {
    const { X, P, E } = ctx; if (t < o.s) return; const ko = o.out != null ? E.cubicIn(pr(t, o.out, o.out + 0.4)) : 0; if (ko >= 1) return;
    const items = o.items || [{ name: 'كاميرا', price: 120 }, { name: 'مايك', price: 35 }, { name: 'إضاءة', price: 28 }], cur = o.currency || 'د.ك';
    const total = o.total != null ? o.total : items.reduce((a, b) => a + (+b.price || 0), 0), money = v => ctx.num(v) + ' ' + cur;
    const sy = 300, pw = 680, px = 540 - pw / 2, Ht = 240 + items.length * 76 + 150, paper = mixC(P.bg, '#FFFFFF', 0.6);
    const jumps = Math.floor((t - o.s) / 0.06), Lr = Math.min(Ht, 40 * jumps), tf = o.s + 0.06 * Math.ceil(Ht / 40), shake = Lr < Ht ? (jumps % 2 ? 1 : -1) : 0;
    const tear = E.backOut(pr(t, tf + 1.1, tf + 1.45)), tornT = t >= tf + 1.1;
    // الشق
    X.save(); X.globalAlpha *= 1 - ko; shd(X, 20, 8, 0.25); X.fillStyle = P.ink; X.beginPath(); X.roundRect(540 - 380, sy - 17, 760, 34, 17); X.fill(); noShd(X); X.restore();
    X.save(); X.globalAlpha *= 1 - ko; X.beginPath(); X.rect(0, sy, 1080, 1920 - sy); X.clip();
    const top = sy + 20 * tear + 300 * ko; X.translate(540 + shake, top); X.rotate(0.052 * tear); X.translate(-540, 0);
    // الورقة تنفرد لتحت (العنوان أول): حافتها تحت متعرّجة، وفوق متقطّعة بعد القطع
    X.beginPath(); X.moveTo(px, tornT ? 8 : 0); if (tornT) for (let i = 0; i <= 34; i++) X.lineTo(px + i * pw / 34, i % 2 ? 0 : 10); else X.lineTo(px + pw, 0);
    X.lineTo(px + pw, Lr); for (let i = 34; i >= 0; i--) X.lineTo(px + i * pw / 34, Lr - (i % 2 ? 12 : 0)); X.closePath();
    shd(X, 30, 10, 0.18); X.fillStyle = paper; X.fill(); noShd(X); X.save(); X.clip();
    ctx.text(X, o.title || 'الفاتورة', 540, 110, { family: 'display', size: 60, color: P.ink });
    const dash = y => { X.save(); X.strokeStyle = rgba(P.ink, 0.45); X.lineWidth = 3; X.setLineDash([12, 10]); X.beginPath(); X.moveTo(px + 40, y); X.lineTo(px + pw - 40, y); X.stroke(); X.restore(); };
    dash(160);
    items.forEach((it, i) => { const y = 230 + i * 76; ctx.text(X, it.name, px + pw - 50, y, { family: 'body', weight: 700, size: 40, align: 'right', color: P.ink, maxWidth: 360 });
      ctx.text(X, money(it.price), px + 50, y, { family: 'body', weight: 700, size: 40, align: 'left', color: P.ink, dir: 'rtl' }); });
    const dy = 230 + items.length * 76 - 20; dash(dy);
    const tyy = dy + 85, kt = E.cubicOut(pr(t, tf + 0.1, tf + 0.8)), kh = E.expoOut(pr(t, tf + 0.6, tf + 1.0));
    if (kh > 0) { X.fillStyle = rgba(P.acc, 0.25); X.fillRect(px + 30 + (pw - 60) * (1 - kh), tyy - 50, (pw - 60) * kh, 68); }
    ctx.text(X, o.totalLabel || 'المجموع', px + pw - 50, tyy, { family: 'display', size: 50, align: 'right', color: P.ink });
    ctx.text(X, money(Math.round(total * kt)), px + 50, tyy, { family: 'display', size: 54, align: 'left', color: kt >= 1 ? P.acc : P.ink, dir: 'rtl' });
    X.restore(); X.restore();
  };

  /* 94 بحث وجواب — «سألته…»: شريط بحث زجاجي يدخل، السؤال ينكتب RTL بمؤشر، تنزل 3 اقتراحات، المؤشر يروح لواحد وينقره (تموّج)، والشريط يتحوّل لكرت الجواب بسبرنق.
     o: {s, out, query, suggestions:[3], pick=0, result:{title, body}, y=700, cps=16 (حرف/ث), video (خلفية)} */
  FX.searchBar = (ctx, t, o) => {
    const { X, P, E } = ctx; if (o.video) o.video(X); else if (o.bg !== false) { X.fillStyle = P.bg; X.fillRect(0, 0, 1080, 1920); }
    if (t < o.s) return; const ko = o.out != null ? E.cubicIn(pr(t, o.out, o.out + 0.4)) : 0; if (ko >= 1) return;
    const q = o.query || 'شلون أشيل السكتات من الفيديو؟', SG = o.suggestions || ['شلون أشيل السكتات بضغطة', 'شلون أشيل السكتات من الصوت', 'أداة تشيل السكتات مجاناً'], pk = o.pick || 0;
    const res = o.result || { title: 'السكتات تنشال لحالها', body: 'السكل يسمع الصوت، يلقى كل سكتة أطول من ربع ثانية، ويقصها وهو محافظ على نَفَسك الطبيعي.' };
    const Y0 = pick(o, 'y', 700), ke = E.backOut(pr(t, o.s, o.s + 0.35)), tq0 = o.s + 0.4, tq1 = tq0 + [...q].length / (o.cps || 16), ts = tq1 + 0.15;
    const tc0 = ts + 0.45, tc1 = tc0 + 0.5, tm = tc1 + 0.3, km = ctx.E.spring({ stiffness: 170, damping: 19 })(Math.max(0, t - tm)), mo = t >= tm ? cl(km) : 0;
    const BL = ctx.text.layout(X, res.body, { family: 'body', weight: 400, size: 40, maxWidth: 740, lineHeight: 1.5 });
    const bar = { x: 120, y: Y0 - 55, w: 840, h: 110 }, rowY = i => Y0 + 70 + 18 + i * 96 + 48, cardR = { x: 120, y: Y0 - 55, w: 840, h: 275 + BL.lines.length * 60 + 30 };
    const glass = mixC(P.bg, '#FFFFFF', 0.65);
    X.save(); X.globalAlpha *= cl(ke * 2) * (1 - ko); X.translate(540, Y0); X.scale(lerp(0.85, 1, ke), lerp(0.85, 1, ke)); X.translate(-540, -Y0 + 30 * ko);
    // القائمة (تحت الشريط)
    const kd = E.cubicOut(pr(t, ts, ts + 0.3)) * (1 - cl(mo * 3));
    if (kd > 0.01) { const dh = (3 * 96 + 36) * kd; X.save(); shd(X, 40, 16, 0.16 * kd); X.fillStyle = glass; X.beginPath(); X.roundRect(120, Y0 + 70, 840, dh, 36); X.fill(); noShd(X); X.beginPath(); X.rect(120, Y0 + 70, 840, dh); X.clip();
      SG.slice(0, 3).forEach((sg, i) => { const ki = E.cubicOut(pr(t, ts + 0.05 * i, ts + 0.05 * i + 0.25)); if (ki <= 0) return; const ry = rowY(i);
        const hov = i === pk ? cl(pr(t, tc0 + 0.3, tc0 + 0.45)) : 0; if (hov > 0) { X.fillStyle = rgba(P.acc, 0.16 * hov); X.beginPath(); X.roundRect(136, ry - 42, 808, 84, 24); X.fill(); }
        X.save(); X.globalAlpha *= ki; X.strokeStyle = P.mut; X.lineWidth = 3; X.beginPath(); X.arc(900, ry - 4, 12, 0, 6.2832); X.moveTo(891, ry + 5); X.lineTo(882, ry + 14); X.stroke();
        ctx.text(X, sg, 860, ry + 13 - 8 * (1 - ki), { family: 'body', weight: i === pk && hov > 0 ? 700 : 400, size: 36, align: 'right', color: P.ink, maxWidth: 700 }); X.restore(); }); X.restore(); }
    // الشريط ← الكرت
    const R = lerpR(bar, cardR, mo), rad = lerp(55, 44, cl(mo));
    shd(X, 50, 20, 0.2); X.fillStyle = glass; X.beginPath(); X.roundRect(R.x, R.y, R.w, Math.max(60, R.h), rad); X.fill(); noShd(X);
    X.strokeStyle = 'rgba(255,255,255,.75)'; X.lineWidth = 2; X.stroke();
    const ab = 1 - cl(mo * 2.5);
    if (ab > 0) { X.save(); X.globalAlpha *= ab; X.strokeStyle = P.ink; X.lineWidth = 4.5; X.lineCap = 'round'; X.beginPath(); X.arc(906, Y0 - 5, 17, 0, 6.2832); X.moveTo(894, Y0 + 7); X.lineTo(881, Y0 + 20); X.stroke();
      const typed = ctx.text.typeSub(q, pr(t, tq0, tq1)); if (typed) ctx.text(X, typed, 860, Y0 + 14, { family: 'body', weight: 400, size: 40, align: 'right', color: P.ink, maxWidth: 700 });
      if (t < ts + 0.2 && Math.floor((t - o.s) * 4) % 2 === 0) { X.font = ctx.font('body', 400, 40); X.direction = 'rtl'; const cx = 860 - Math.min(700, X.measureText(typed || '').width) - 8; X.fillStyle = P.acc; X.fillRect(cx - 3, Y0 - 24, 4, 48); }
      X.restore(); }
    const ar = cl((mo - 0.35) / 0.65);
    if (ar > 0) { X.save(); X.globalAlpha *= ar; X.fillStyle = P.acc; X.beginPath(); X.roundRect(R.x + R.w - 50 - 150, R.y + 50, 150, 52, 26); X.fill();
      ctx.text(X, 'الجواب', R.x + R.w - 50 - 75, R.y + 86, { family: 'body', weight: 700, size: 30, color: P.onAcc || '#FFFFFF' });
      ctx.text(X, res.title, R.x + R.w - 50, R.y + 185, { family: 'display', size: 62, align: 'right', color: P.ink, maxWidth: 740 });
      ctx.text.drawLayout(X, BL, R.x + R.w - 50, R.y + 275, { align: 'right', color: P.ink }); X.restore(); }
    X.restore();
    // المؤشر والنقرة
    if (t >= tc0 && t < tm + 0.3) { const to = [600, rowY(pk) + 6], from = [930, 1460], km2 = E.smooth(pr(t, tc0, tc1)), p = bez3(from, [860, 1300], [700, to[1] + 160], to, km2);
      const kr = pr(t, tc1, tc1 + 0.45); if (kr > 0 && kr < 1) { X.save(); X.strokeStyle = P.acc; X.globalAlpha = 0.5 * (1 - kr); X.lineWidth = 4; X.beginPath(); X.arc(to[0], to[1], 80 * E.cubicOut(kr), 0, 6.2832); X.stroke(); X.restore(); }
      const pc = pr(t, tc1, tc1 + 0.08) > 0 && t < tc1 + 0.16 ? 0.85 : 1; X.save(); X.globalAlpha = 1 - pr(t, tm, tm + 0.3); arrowCur(ctx, X, p[0], p[1], 1.5 * pc); X.restore(); }
  };

  /* 95 سحبة وتستقر — بداية مشهد بطاقة بلا انتقال: الكاميرا تبدأ مزاحة يمين ومايلة ومكبّرة بغباش حركة، وتستقر بسرعة وتهدأ (expoOut 0.55 ث).
     o: {s, video|draw, dx=260, rot=2 (درجة), zoom=1.18 (يكبر لحاله لين ما يبين طرف), dur=.55} */
  FX.swishSettle = (ctx, t, o) => {
    const { X, E } = ctx, V = o.draw || o.video, d = o.dur || 0.55; if (t < o.s) { V(X); return; }
    const dx = pick(o, 'dx', 260), rot = pick(o, 'rot', 2) * Math.PI / 180, z0 = Math.max(o.zoom || 1.18, 1 + 2 * Math.abs(dx) / 1080 + Math.abs(rot) * 2.2);
    const kf = tt => E.expoOut(pr(tt, o.s, o.s + d)), k = kf(t); if (k >= 1) { V(X); return; }
    const place = (Y, kk) => { const u = 1 - kk, zs = 1 + (z0 - 1) * u; Y.save(); Y.translate(540 + dx * u, 960); Y.rotate(rot * u); Y.scale(zs, zs); Y.translate(-540, -960); V(Y); Y.restore(); };
    place(X, k);
    if (k - kf(t - 1 / 60) > 0.004) for (let i = 1; i <= 6; i++) { const C = offC(X, 'sw'); place(C.Y, kf(t - i * 0.005)); putC(X, C.c, 1 / (i + 1)); }   // غباش حركة = متوسط 7 لقطات (كل لقطة كاملة) خلال 30ms
  };

  /* 96 موجة — السطر يدخل بموجة تعبر من اليمين لليسار (يتشوّه بشرائح طولية 4px) وتهدأ خلال 1.2 ث لين يستقر حاد. لجمل البحر والهدوء والتدفق.
     o: {text, s, out, x=540, y=900, size=150, amp=18, lambda=420, freq=1.1, settle=1.2, accent:[i], color} */
  FX.warpWave = (ctx, t, o) => {
    const { X, P, E } = ctx; if (t < o.s) return; const ko = o.out != null ? E.cubicIn(pr(t, o.out, o.out + 0.4)) : 0; if (ko >= 1) return;
    const size = o.size || 150, x = pick(o, 'x', 540), y = pick(o, 'y', 900), lh = 1.15;
    const L = ctx.text.layout(X, o.text, { family: 'display', size, maxWidth: o.maxWidth || 900, lineHeight: lh });
    const T = offC(X, 'ww'); ctx.text.drawLayout(T.Y, L, x, y, { perWord: i => ({ color: (o.accent || []).includes(i) ? P.acc : (o.color || P.ink) }) });
    const a = E.cubicOut(pr(t, o.s, o.s + 0.3)) * (1 - ko), env = 1 - E.cubicOut(pr(t, o.s, o.s + (o.settle || 1.2)));
    if (env <= 0.002) { putC(X, T.c, a); return; }
    const wm = Math.max(...L.lines.map(l => l.width)), xa = Math.floor(x - wm / 2 - 30), xb = Math.ceil(x + wm / 2 + 30), y0 = y - size * 1.35, y1 = y + (L.lines.length - 1) * size * lh + size * 0.7, ym = (y0 + y1) / 2;
    const M = X.getTransform(), A = pick(o, 'amp', 18), lam = o.lambda || 420, fq = o.freq || 1.1, ph0 = 2 * Math.PI * fq * (t - o.s);
    X.save(); X.globalAlpha *= a;
    for (let sx = xa; sx < xb; sx += 4) { const ph = 2 * Math.PI * sx / lam + ph0, dy = A * Math.sin(ph) * env, sc = 1 + 0.04 * Math.sin(ph) * env;
      X.drawImage(T.c, M.a * sx + M.e, M.d * y0 + M.f, 4 * M.a, (y1 - y0) * M.d, sx, ym - (ym - y0) * sc + dy, 4.4, (y1 - y0) * sc); }
    X.restore();
  };

  /* 97 باب ينفتح — «وهني تبدأ القصة»: المشهد ينقسم بالنص لبابين، كل باب يلف على حافته البرّانية بمنظور (لين 75°) بتسارع، ومن الشق ينزل ضوء، والمشهد الجديد يطلع من 0.85 لـ1.
     o: {s, A, B, dur=.5, zoomB=true}
     zoomB:false = المشهد الجديد B يطلع بمقاسه بلا تكبير 0.85←1 — لما B وجه المتحدث (ماجد 17 أكتوبر: بلا زوم على وجهه) */
  FX.doorway = (ctx, t, o) => {
    const { X, P, E } = ctx, d = o.dur || 0.5; if (t < o.s) { o.A(X); return; } if (t >= o.s + d + 0.3) { o.B(X); return; }
    const k = E.expoIn(pr(t, o.s, o.s + d)), kb = E.expoOut(pr(t, o.s, o.s + d + 0.3)), th = k * 75 * Math.PI / 180, f = 1400;
    X.fillStyle = darker(P.ink, P.bg); X.fillRect(0, 0, 1080, 1920);
    X.save(); if (o.zoomB !== false) zoomAt(X, [540, 960], lerp(0.85, 1, kb)); o.B(X); X.restore();
    const Ao = offC(X, 'drA'); o.A(Ao.Y); const M = X.getTransform();
    const pj = u => { const z = u * Math.sin(th), sc = f / (f - z); return { x: (u * Math.cos(th) - 540) * sc, sc }; };   // نسبةً للمركز، للباب اليسار
    const gapX = 540 + pj(540).x, la = (1 - pr(t, o.s + d * 0.7, o.s + d + 0.3)) * cl(k * 4);
    if (la > 0) { const hw = Math.max(0, 540 - gapX) + 160, gl = X.createLinearGradient(540 - hw, 0, 540 + hw, 0); gl.addColorStop(0, 'rgba(255,255,255,0)'); gl.addColorStop(0.5, 'rgba(255,255,255,' + 0.6 * la + ')'); gl.addColorStop(1, 'rgba(255,255,255,0)');
      X.save(); X.globalCompositeOperation = 'lighter'; X.fillStyle = gl; X.fillRect(540 - hw, 0, 2 * hw, 1920); X.restore(); }
    const N = 60, du = 540 / N, sn = Math.sin(th);
    for (const side of [-1, 1]) { const ex = u => (side < 0 ? 540 + pj(u).x : 540 - pj(u).x);
      for (let i = 0; i < N; i++) { const u0 = i * du, xa = ex(u0), xb = ex(u0 + du), pm = pj(u0 + du / 2);
        const dl = Math.min(xa, xb), dw = Math.abs(xb - xa) + 1, hh = 1920 * pm.sc; if (dl > 1080 || dl + dw < 0) continue;
        X.drawImage(Ao.c, Math.round(M.a * (side < 0 ? u0 : 1080 - u0 - du) + M.e), M.f, Math.ceil(du * M.a), 1920 * M.d, dl, 960 - hh / 2, dw, hh); }
      if (sn > 0.01) { const x0 = ex(0), x1 = ex(540), h1 = 1920 * pj(540).sc, sg = X.createLinearGradient(x0, 0, x1, 0);   // ظل متصل على الباب (بلا خطوط)
        sg.addColorStop(0, 'rgba(0,0,0,' + 0.2 * sn + ')'); sg.addColorStop(1, 'rgba(0,0,0,' + 0.45 * sn + ')'); X.fillStyle = sg;
        X.beginPath(); X.moveTo(x0, 0); X.lineTo(x1, 960 - h1 / 2); X.lineTo(x1, 960 + h1 / 2); X.lineTo(x0, 1920); X.closePath(); X.fill(); } }
  };

  /* 98 مؤشر ينقر — شرح تطبيق / «اضغط هني»: سهم ماوس يمشي بمسار منحني ناعم ووراه ظل، الهدف يكبر 4% لما يحوم عليه، والنقرة تضغط السهم وتطلع تموّجة.
     o: {s, out, draw (المشهد تحت)، from=[880,1480], steps:[{to:[x,y], at?, dur=.8, click=true}] (أو to مفرد), targets:[{x,y,w,h,label}] (أزرار يرسمها هو — اختياري)} */
  FX.pointerCursor = (ctx, t, o) => {
    const { X, P, E } = ctx; if (o.draw) o.draw(X);
    const steps = o.steps || [{ to: o.to || [540, 960], dur: o.dur, click: o.click }], ko = o.out != null ? E.cubicIn(pr(t, o.out, o.out + 0.3)) : 0;
    let pos = o.from || [880, 1480], st = o.s, press = 1; const clicks = [];
    for (const sp of steps) { const s0 = sp.at != null ? sp.at : st, du = sp.dur || 0.8, p0 = pos, to = sp.to, dx = to[0] - p0[0], dy = to[1] - p0[1], len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
      const c1 = [p0[0] + dx * 0.3 + nx * len * 0.22, p0[1] + dy * 0.3 + ny * len * 0.22], c2 = [p0[0] + dx * 0.8 + nx * len * 0.06, p0[1] + dy * 0.8 + ny * len * 0.06];
      if (t < s0) break; pos = bez3(p0, c1, c2, to, E.smooth(pr(t, s0, s0 + du)));
      if (sp.click !== false) { const tc = s0 + du + 0.05; clicks.push([to, tc]); if (t >= tc && t < tc + 0.16) press = 0.85; }
      st = s0 + du + 0.45; }
    (o.targets || []).forEach(T => { const ddx = Math.max(T.x - pos[0], 0, pos[0] - T.x - T.w), ddy = Math.max(T.y - pos[1], 0, pos[1] - T.y - T.h), hv = t >= o.s ? cl(1 - Math.hypot(ddx, ddy) / 40) : 0;
      const pc = clicks.some(([p, tc]) => t >= tc && t < tc + 0.16 && p[0] >= T.x && p[0] <= T.x + T.w && p[1] >= T.y && p[1] <= T.y + T.h) ? 0.97 : 1, sc = (1 + 0.04 * hv) * pc;
      X.save(); X.translate(T.x + T.w / 2, T.y + T.h / 2); X.scale(sc, sc); X.translate(-T.x - T.w / 2, -T.y - T.h / 2); shd(X, 20 + 20 * hv, 8 + 8 * hv, 0.2);
      X.fillStyle = T.fill || P.acc; X.beginPath(); X.roundRect(T.x, T.y, T.w, T.h, Math.min(T.h / 2, 40)); X.fill(); noShd(X);
      if (T.label) ctx.text(X, T.label, T.x + T.w / 2, T.y + T.h / 2 + 15, { family: 'body', weight: 700, size: 42, color: T.color || P.onAcc || '#FFFFFF', maxWidth: T.w - 40 }); X.restore(); });
    if (t < o.s || ko >= 1) return;
    clicks.forEach(([p, tc]) => { const kr = pr(t, tc, tc + 0.45); if (kr <= 0 || kr >= 1) return; X.save(); X.strokeStyle = P.acc; X.globalAlpha = 0.5 * (1 - kr); X.lineWidth = 5; X.beginPath(); X.arc(p[0], p[1], 80 * E.cubicOut(kr), 0, 6.2832); X.stroke(); X.restore(); });
    X.save(); X.globalAlpha *= cl(pr(t, o.s, o.s + 0.15)) * (1 - ko); arrowCur(ctx, X, pos[0], pos[1], 1.6 * press); X.restore();
  };

  /* 99 ذوبان الضوء — انتقال حالم: المشهد الجديد يطلع أول بالأماكن الأفتح بالقديم (عتبة سطوع تنزل من 1 لـ0 بحافة ناعمة)، فالضوء «يذوب» للمشهد الثاني.
     o: {s, A, B, dur=.9, soft=.08} */
  FX.lumaMelt = (ctx, t, o) => {
    const { X, E } = ctx, d = o.dur || 0.9, sf = o.soft || 0.08; if (t < o.s) { o.A(X); return; }
    const k = E.sineInOut(pr(t, o.s, o.s + d)); if (k >= 1) { o.B(X); return; }
    const Ao = offC(X, 'lmA'); o.A(Ao.Y);
    const me = FX._lm || (FX._lm = (() => { const a = document.createElement('canvas'), m = document.createElement('canvas'); a.width = m.width = 270; a.height = m.height = 480;
      return { a, m, Ya: a.getContext('2d', { willReadFrequently: true }), Ym: m.getContext('2d') }; })());
    me.Ya.clearRect(0, 0, 270, 480); me.Ya.drawImage(Ao.c, 0, 0, 270, 480); const im = me.Ya.getImageData(0, 0, 270, 480), D = im.data, th = lerp(1 + sf, -sf, k);
    for (let i = 0; i < D.length; i += 4) { const L = (0.2126 * D[i] + 0.7152 * D[i + 1] + 0.0722 * D[i + 2]) / 255; D[i + 3] = 255 * cl((L - th) / (2 * sf) + 0.5); }
    me.Ym.putImageData(im, 0, 0);
    const Bo = offC(X, 'lmB'); o.B(Bo.Y); Bo.Y.save(); Bo.Y.setTransform(1, 0, 0, 1, 0, 0); Bo.Y.globalCompositeOperation = 'destination-in'; Bo.Y.imageSmoothingEnabled = true; Bo.Y.imageSmoothingQuality = 'high';
    Bo.Y.drawImage(me.m, 0, 0, Bo.c.width, Bo.c.height); Bo.Y.restore();
    putC(X, Ao.c); putC(X, Bo.c);
  };

  /* 100 صدى الحركة — لحظة الضربة (حركة إيد، التفاتة): 5 نسخ «شبح» متأخرة (0.04 ث بينها) تلحقك وتتلوّن بلون الهوية كل ما قدمت. 0.6 ث. حطها مع FX.ramp (20) على نفس اللحظة.
     يحتاج فريم بوقت ثاني: videoAt = MV.frameAt (وبالقصّ personAt = MV.personAt + person = MV.person — الصدى على جسمك بس). بلا videoAt/personAt الحركة تتخطى (الفيديو عادي).
     o: {s, dur=.6, video|draw, videoAt, person, personAt, n=5, gap=.04} */
  FX.motionEcho = (ctx, t, o) => {
    const { X, P } = ctx, V = o.draw || o.video, d = o.dur || 0.6; V(X);
    const useP = hasP(o) && typeof o.personAt === 'function', canV = typeof o.videoAt === 'function';
    if (t < o.s || t >= o.s + d || (!useP && !canV)) return;
    const n = o.n || 5, gap = o.gap || 0.04, env = Math.min(cl((t - o.s) / 0.08), cl((o.s + d - t) / 0.2));
    for (let i = n; i >= 1; i--) { const C = offC(X, 'me'); if (!(useP ? o.personAt(C.Y, t - gap * i) : o.videoAt(C.Y, t - gap * i))) continue;
      C.Y.save(); C.Y.setTransform(1, 0, 0, 1, 0, 0); C.Y.globalCompositeOperation = 'source-atop'; C.Y.globalAlpha = (useP ? 0.8 : 0.35) * i / (n + 1); C.Y.fillStyle = P.acc; C.Y.fillRect(0, 0, C.c.width, C.c.height); C.Y.restore();
      putC(X, C.c, 0.5 * (1 - i / (n + 1)) * env); }
    if (useP) o.person(X);
  };

  /* 101 قائمة تنكشف (6.5 — طلب ماجد) — كرت أبيض بإطار مرسوم باليد تحت الوجه وفوق منطقة الكابشن: عنوان بخط يدوي (رقعة) وتحته خط،
     وتحته 3–5 بنود مبكسلة (مربعات). لما تنطق كلمة البند: البكسلة تروح عنه وينمسح وراه شريط هايلايت بلون الهوية (P.acc من الثيم)،
     والبنود اللي قبله تبقى مكشوفة والهايلايت ينتقل للجديد. الكشف بأي ترتيب: كل بند على أول نطق لكلمته (توقيت الكلمات).
     o: {title, items:[{text, key, at}], s, out, y=900 (أعلى الكرت), w=880, size=56, titleSize=78, pixel=size×0.36, ink='#141414', paper='#FFFFFF'}
     at لكل بند (ثانية) — وإلا key: أول نطق للكلمة من o.s (ctx.findWord — بريل الكلام MV.findWord). البنود بملف json: MV.json('pixel_list.json'). */
  const PXC = {};
  const pxCan = k => { let c = PXC[k]; if (!c) { c = PXC[k] = document.createElement('canvas'); } return c; };
  FX.pixelList = (ctx, t, o) => {
    const { X, P, at } = ctx; if (t < o.s - 0.05) return;
    const ko = o.out != null ? at(t, o.out, o.out + 0.35, 'cubicIn') : 0; if (ko >= 1) return;
    const items = (o.items || []).slice(0, 6), size = o.size || 56, ts = o.titleSize || 78, w = o.w || 880, x0 = 540 - w / 2, x1 = 540 + w / 2;
    const rowH = Math.round(size * 1.55), head = Math.round(ts * 1.55), h = 46 + head + 18 + rowH * items.length + 30;
    const y0 = Math.min(pick(o, 'y', 900), 1480 - h), ink = o.ink || '#141414', paper = o.paper || '#FFFFFF', acc = o.color || P.acc;
    const kin = at(t, o.s, o.s + 0.38, 'backOut'), alpha = cl(at(t, o.s, o.s + 0.18)) * (1 - ko);
    if (alpha <= 0.003) return;
    /* وقت كشف كل بند: at أو أول نطق لكلمته (بأي ترتيب) */
    if (!o._T) o._T = items.map(it => it.at != null ? +it.at : (ctx.findWord && it.key ? ctx.findWord(it.key, o.s - 0.3) : null));
    const T = o._T, rev = T.map(v => v != null && t >= v), last = T.reduce((m, v, i) => (v != null && t >= v && (m < 0 || v >= T[m]) ? i : m), -1);
    const jit = (i, k) => (ctx.hash01(i * 7 + 3, k) - 0.5) * 2;                      // رجفة ثابتة (مو كل فريم — ما تتعب العين)
    const rough = (Y, ax, ay, bx, by, seed) => { const n = Math.max(2, Math.round(Math.hypot(bx - ax, by - ay) / 26));
      for (let i = 1; i <= n; i++) { const u = i / n; Y.lineTo(ax + (bx - ax) * u + jit(seed, i) * 1.6, ay + (by - ay) * u + jit(seed + 1, i) * 1.6); } };
    X.save(); X.globalAlpha *= alpha;
    const sc = 0.9 + 0.1 * kin, rot = (-2.2 + 1.4 * kin) * Math.PI / 180, cy = y0 + h / 2;
    X.translate(540, cy); X.rotate(rot); X.scale(sc, sc); X.translate(-540, -cy);
    /* الكرت: أبيض بظل، وإطار أسود مرسوم باليد (خطين خفيفين متراكبين) */
    X.save(); X.shadowColor = 'rgba(0,0,0,0.28)'; X.shadowBlur = 30; X.shadowOffsetY = 10; X.fillStyle = paper;
    X.beginPath(); X.moveTo(x0, y0); rough(X, x0, y0, x1, y0, 1); rough(X, x1, y0, x1, y0 + h, 2); rough(X, x1, y0 + h, x0, y0 + h, 3); rough(X, x0, y0 + h, x0, y0, 4); X.closePath(); X.fill(); X.restore();
    X.save(); X.strokeStyle = ink; X.lineJoin = 'round'; X.lineCap = 'round';
    [[4.2, 0, 11], [1.6, 2.4, 21]].forEach(([lw, off, sd]) => { X.lineWidth = lw; X.beginPath(); X.moveTo(x0 - off, y0 + off);
      rough(X, x0 - off, y0 + off, x1 + off, y0 - off, sd); rough(X, x1 + off, y0 - off, x1 - off, y0 + h + off, sd + 1); rough(X, x1 - off, y0 + h + off, x0 + off, y0 + h - off, sd + 2); rough(X, x0 + off, y0 + h - off, x0 - off, y0 + off, sd + 3); X.stroke(); });
    X.restore();
    /* العنوان بخط يدوي (رقعة لو محمّل) وتحته خط يرتسم */
    const ruq = ctx.needFont ? ctx.needFont('Aref Ruqaa') : hasFace('Aref Ruqaa');
    const tf = ruq ? `700 ${ts}px "Aref Ruqaa"` : ctx.font('display', 800, ts * 0.9);
    X.save(); X.font = tf; X.fillStyle = ink; X.textAlign = 'center'; X.textBaseline = 'alphabetic'; X.direction = 'rtl';
    const ty = y0 + 46 + ts * 0.95, tw = Math.min(w - 120, X.measureText(o.title || '').width); X.fillText(o.title || '', 540, ty); X.restore();
    const ku = at(t, o.s + 0.18, o.s + 0.62, 'cubicOut'); if (ku > 0) {
      X.save(); X.strokeStyle = ink; X.lineWidth = 4.5; X.lineCap = 'round'; X.beginPath(); const ux0 = 540 + tw / 2 + 14, ux1 = 540 - tw / 2 - 14, uy = ty + ts * 0.32;
      X.moveTo(ux0, uy); const n = 18; for (let i = 1; i <= n * ku; i++) { const u = i / n; X.lineTo(ux0 + (ux1 - ux0) * u, uy + Math.sin(u * 9.4 + 0.6) * 3.2 + jit(31, i) * 1.2); } X.stroke(); X.restore(); }
    /* البنود */
    const bf = ctx.font('body', 700, size), xr = x1 - 92;
    items.forEach((it, i) => {
      const ry = y0 + 46 + head + 18 + rowH * i + rowH / 2, tR = T[i];
      const kr = tR == null ? 0 : at(t, tR, tR + 0.34, 'cubicOut');                    // البكسلة تروح
      const kh = tR == null ? 0 : at(t, tR + 0.06, tR + 0.42, 'cubicInOut') * (i === last ? 1 : 1 - at(t, T[last], T[last] + 0.3)); // الهايلايت ينتقل للجديد
      const kin2 = at(t, o.s + 0.25 + i * 0.07, o.s + 0.55 + i * 0.07, 'cubicOut'); if (kin2 <= 0) return;
      X.save(); X.globalAlpha *= kin2; X.font = bf; const tw2 = Math.min(w - 170, X.measureText(it.text).width);
      /* الدائرة جنب البند (مرسومة باليد) — تتعبّى لما ينكشف */
      X.strokeStyle = ink; X.lineWidth = 3; X.beginPath(); for (let a = 0; a <= 6.4; a += 0.4) { const r = 13 + jit(40 + i, a * 10) * 1.3, px = x1 - 50 + Math.cos(a) * r, py = ry + Math.sin(a) * r; a ? X.lineTo(px, py) : X.moveTo(px, py); } X.stroke();
      if (kr > 0) { X.fillStyle = acc; X.beginPath(); X.arc(x1 - 50, ry, 9 * kr, 0, 6.2832); X.fill(); }
      /* شريط الهايلايت: ينمسح من اليمين (عربي) ورا الكلمة، بحواف قلم تحديد */
      if (kh > 0) { const hw = (tw2 + 26) * Math.min(1, kh * 1.0001), hy = ry - size * 0.12, hh = size * 0.72;
        X.save(); X.globalAlpha *= 0.55 * Math.min(1, kh * 3); X.fillStyle = acc; X.beginPath(); X.moveTo(xr + 13, hy - hh / 2 + jit(50 + i, 1) * 2);
        X.lineTo(xr + 13 - hw, hy - hh / 2 + jit(50 + i, 2) * 3); X.lineTo(xr + 13 - hw - 6, hy + hh / 2 + jit(50 + i, 3) * 3); X.lineTo(xr + 13 + 4, hy + hh / 2 + jit(50 + i, 4) * 2); X.closePath(); X.fill(); X.restore(); }
      /* الكلام: مبكسل (مربعات) لين ينقال، ثم تذوب البكسلة لوضوح */
      const cw = Math.ceil(tw2 + 30), ch = Math.ceil(size * 1.6), c = pxCan('a'), yy = c.getContext('2d');
      const px = Math.max(1, (o.pixel || Math.round(size * 0.36)) * (1 - kr));
      c.width = cw; c.height = ch; yy.font = bf; yy.fillStyle = ink; yy.textAlign = 'right'; yy.textBaseline = 'middle'; yy.direction = 'rtl';
      if (px > 1.4) { yy.filter = 'blur(' + (px * 0.28).toFixed(1) + 'px)'; yy.strokeStyle = ink; yy.lineWidth = size * 0.12; yy.strokeText(it.text, cw - 15, ch / 2); }   // الحبر ينتشر قبل البكسلة = مربعات رمادية متصلة (كلام مخفي) مو نقاط متفرقة
      yy.fillText(it.text, cw - 15, ch / 2); yy.filter = 'none';
      if (px > 1.4) { const c2 = pxCan('b'), y2 = c2.getContext('2d'); c2.width = Math.max(1, Math.ceil(cw / px)); c2.height = Math.max(1, Math.ceil(ch / px));
        y2.imageSmoothingEnabled = true; y2.clearRect(0, 0, c2.width, c2.height); y2.drawImage(c, 0, 0, c2.width, c2.height);
        X.imageSmoothingEnabled = false; X.drawImage(c2, xr - cw + 15, ry - ch / 2, cw, ch); X.imageSmoothingEnabled = true; }
      else X.drawImage(c, xr - cw + 15, ry - ch / 2);
      X.restore();
      if (ctx.cue && tR != null) { ctx.cue('pen', tR + 0.06, { d: 0.36, id: 'pl' + i + '@' + tR, g: 0.03 }); ctx.cue('tick', tR, { id: 'plt' + i + '@' + tR, g: 0.04 }); }
    });
    X.restore();
  };

  /* 102 تفكيك الطبقات (طلب ماجد — من شريحة «تفكيك 3D قطعة قطعة» بكاروسيل السكلات) — ألواح ثلاثية الأبعاد بألوان الهوية تطلع من نقطة
     (فوق المنتج أو جنبك) وهي لازقة، وتنفك عن بعض وحدة وحدة بارتداد مع دوران خفيف. الطبقة اللي لها اسم: لحظة نطقه يطلع منها خط منقّط
     لاسمها، وتنوّر وتطلع شوي لجهته. بالآخر تنضم وتنزل مكانها. ⛔ لا تكتب اسم طبقة ما له مصدر: الطبقة بلا اسم تبقى بلا خط.
     o: {s, out, x=540, y=1150 (مركز أسفل لوح), n=6 (2–12), w=380 (عرض اللوح), d=0.62 (عمقه نسبة للعرض), th=14 (سماكته), gap=40 (الفراغ وهي مفكوكة),
         stag=0.075 (بين لوح ولوح — ثانية), spin=6 (دوران درجة/ث), yaw=0, cols:[من تحت لفوق] (الافتراضي تدرّج P.clay ← P.acc ← P.ink),
         labels:[{i (رقم اللوح من تحت 0..), text, at|key, side:'r'|'l', dy=-40 (ارتفاع الاسم عن زاوية اللوح), size, color}],
         size=44 (خط الأسماء), lead=0.1 (الخط يطلع قبل النطق), m=56 (هامش الكادر), pill=true (خلفية ورا الاسم), line=P.acc (لون الخط المنقّط), lw=4.2}
     الأصوات (MV.cue): tick مع كل لوح ينفك · pop مع كل اسم · air لما تنضم. */
  FX.explode = (ctx, t, o) => {
    const { X, P, at } = ctx, s = +o.s || 0; if (t < s - 0.02) return;
    const out = o.out != null ? +o.out : null, ko = out != null ? at(t, out, out + 0.38, 'cubicIn') : 0; if (ko >= 1) return;
    const cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
    const hex = c => { c = String(c || '#888888').replace('#', ''); if (c.length === 3) c = c.split('').map(q => q + q).join(''); const v = parseInt(c.slice(0, 6), 16) || 0; return [v >> 16 & 255, v >> 8 & 255, v & 255]; };
    const mix = (p, q, k) => { const A = hex(p), B = hex(q); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * cl(k)).toString(16).padStart(2, '0')).join(''); };
    const shade = (c, k) => 'rgb(' + hex(c).map(v => Math.round(cl(v * k, 0, 255))).join(',') + ')';
    const lum = c => { const [r, g, b] = hex(c); return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; };
    const n = Math.max(2, Math.min(12, o.n || 6)), a = (o.w || 380) / 2, b = a * (o.d || 0.62), th = o.th || 14, gap = o.gap != null ? o.gap : 40;
    const stag = o.stag != null ? o.stag : 0.075, cx = o.x != null ? o.x : 540, IX = 0.8, IY = 0.4;
    const cols = o.cols || Array.from({ length: n }, (_, i) => { const u = i / (n - 1); return u < 0.5 ? mix(P.clay, P.acc, u * 2) : mix(P.acc, P.ink, (u - 0.5) * 1.1); });
    const kin = at(t, s, s + 0.24, 'backOut'), alpha = cl(at(t, s, s + 0.12)) * (1 - ko); if (alpha <= 0.003) return;
    const yaw = ((o.yaw || 0) + (o.spin != null ? o.spin : 6) * (t - s)) * Math.PI / 180, cs = Math.cos(yaw), sn = Math.sin(yaw);
    const cy = (o.y != null ? o.y : 1150) + (1 - kin) * 46 + ko * 70, sc = 0.86 + 0.14 * kin;
    const P3 = (u, v, z) => { const uu = (u * cs - v * sn) * sc, vv = (u * sn + v * cs) * sc; return [cx + (uu - vv) * IX, cy + (uu + vv) * IY - z * sc]; };
    /* الفراغ j (بين لوح j-1 و j) يفتح بلحظته بارتداد، وكلهم يتسكّرون مع الانضمام */
    const Z = [0]; for (let i = 1; i < n; i++) Z.push(Z[i - 1] + th + gap * at(t, s + i * stag, s + i * stag + 0.42, 'backOut') * (1 - ko));
    /* وقت كل اسم: at أو أول نطق لكلمته، ناقص lead */
    const lead = o.lead != null ? o.lead : 0.1, LB = o.labels || [];
    if (!o._L) o._L = LB.map(L => { const v = L.at != null ? +L.at : (ctx.findWord && L.key ? ctx.findWord(L.key, s - 0.3) : null); return v == null ? null : v - lead; });
    const LT = o._L, act = new Array(n).fill(0), dir = new Array(n).fill(0), ok = (L, k) => LT[k] != null && L.i != null && L.i >= 0 && L.i < n;
    LB.forEach((L, k) => { if (!ok(L, k)) return; const v = at(t, LT[k], LT[k] + 0.3, 'cubicOut') * (1 - ko); if (v > act[L.i]) { act[L.i] = v; dir[L.i] = L.side === 'l' ? -1 : 1; } });
    X.save(); X.globalAlpha *= alpha;
    { const R = (a + b) * IX * 1.15 * sc, g = X.createRadialGradient(cx, cy + 12, 2, cx, cy + 12, R);      // ظل تحت الكومة
      g.addColorStop(0, 'rgba(0,0,0,0.36)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      X.save(); X.translate(cx, cy + 12); X.scale(1, 0.42); X.fillStyle = g; X.beginPath(); X.arc(0, 0, R, 0, 6.2832); X.fill(); X.restore(); }
    const C = [[-a, -b], [a, -b], [a, b], [-a, b]], mids = [];
    for (let i = 0; i < n; i++) {
      const push = act[i] * 14 * dir[i], bob = Math.sin((t - s) * 2.2 + i * 0.7) * 1.6 * cl((t - s - n * stag) * 2);
      const z0 = Z[i] + bob, z1 = z0 + th, col = act[i] > 0 ? mix(cols[i % cols.length], '#FFFFFF', 0.22 * act[i]) : cols[i % cols.length];
      const top = C.map(([u, v]) => { const p = P3(u, v, z1); p[0] += push; return p; }), bot = C.map(([u, v]) => { const p = P3(u, v, z0); p[0] += push; return p; });
      mids.push(top.map((p, k) => [p[0], (p[1] + bot[k][1]) / 2]));
      /* الأوجه الجانبية اللي تبين (وجهها لنا)، وضوء من فوق يسار */
      [0, 1, 2, 3].forEach(k => { const k2 = (k + 1) % 4, mu = (C[k][0] + C[k2][0]) / 2, mv = (C[k][1] + C[k2][1]) / 2, du = mu * cs - mv * sn, dv = mu * sn + mv * cs;
        if (du + dv <= 0) return;
        X.fillStyle = shade(col, 0.5 + 0.3 * cl((dv - du) / (a + b) * 0.5 + 0.5)); X.beginPath();
        X.moveTo(top[k][0], top[k][1]); X.lineTo(top[k2][0], top[k2][1]); X.lineTo(bot[k2][0], bot[k2][1]); X.lineTo(bot[k][0], bot[k][1]); X.closePath(); X.fill(); });
      X.fillStyle = col; X.beginPath(); top.forEach((p, k) => k ? X.lineTo(p[0], p[1]) : X.moveTo(p[0], p[1])); X.closePath(); X.fill();
      X.save(); X.strokeStyle = 'rgba(255,255,255,' + (0.35 + 0.45 * act[i]).toFixed(2) + ')'; X.lineWidth = 2; X.lineJoin = 'round'; X.stroke(); X.restore();
      const ins = C.map(([u, v]) => { const p = P3(u * 0.7, v * 0.58, z1); p[0] += push; return p; });
      X.save(); X.strokeStyle = lum(col) > 0.6 ? 'rgba(0,0,0,0.2)' : 'rgba(255,255,255,0.3)'; X.lineWidth = 2; X.beginPath();
      ins.forEach((p, k) => k ? X.lineTo(p[0], p[1]) : X.moveTo(p[0], p[1])); X.closePath(); X.stroke(); X.restore();
      if (ctx.cue) ctx.cue('tick', s + i * stag, { id: 'exk' + i + '@' + s, g: 0.035 });
    }
    /* الخطوط المنقّطة والأسماء */
    const M = o.m != null ? o.m : 56, dark = lum(P.bg) < 0.45;
    LB.forEach((L, k) => {
      const tl = LT[k]; if (!ok(L, k) || t < tl) return;
      const kl = at(t, tl, tl + 0.3, 'cubicOut') * (1 - ko), kt = at(t, tl + 0.1, tl + 0.42, 'cubicOut') * (1 - ko); if (kl <= 0) return;
      const sd = L.side === 'l' ? -1 : 1, sz = L.size || o.size || 44, f = ctx.font('body', 700, sz), px = 18, ac = L.color || P.acc;
      const m = mids[L.i], p0 = m.reduce((q, p) => (sd > 0 ? p[0] > q[0] : p[0] < q[0]) ? p : q, m[0]);
      X.save(); X.font = f; const tw = X.measureText(L.text).width; X.restore();
      const ly = p0[1] + (L.dy != null ? L.dy : -40), tx = sd > 0 ? 1080 - M : M, dotX = sd > 0 ? tx - tw - px - 12 : tx + tw + px + 12;
      const p1 = [p0[0] + sd * Math.min(46, Math.abs(dotX - p0[0]) * 0.35), ly], S2 = [[p0, p1], [p1, [dotX, ly]]], len = S2.map(([q, r]) => Math.hypot(r[0] - q[0], r[1] - q[1]));
      let rem = (len[0] + len[1]) * kl;
      X.save(); X.strokeStyle = L.line || o.line || ac; X.lineWidth = o.lw || 4.2; X.lineCap = 'round'; X.setLineDash([0.5, 11]); X.shadowColor = 'rgba(0,0,0,0.4)'; X.shadowBlur = 6;
      X.beginPath(); X.moveTo(p0[0], p0[1]);
      for (let j = 0; j < 2 && rem > 0; j++) { const u = Math.min(1, rem / Math.max(1, len[j])), [q, r] = S2[j]; X.lineTo(q[0] + (r[0] - q[0]) * u, q[1] + (r[1] - q[1]) * u); rem -= len[j]; }
      X.stroke(); X.setLineDash([]); X.fillStyle = ac; X.beginPath(); X.arc(p0[0], p0[1], 7 * cl(kl * 3), 0, 6.2832); X.fill();
      if (kl > 0.96) { X.beginPath(); X.arc(dotX, ly, 8, 0, 6.2832); X.fill(); }
      X.restore();
      if (kt > 0) { const x0 = sd > 0 ? tx - tw : tx, dx = sd * (1 - kt) * 18, ph = sz * 1.5;
        X.save(); X.globalAlpha *= kt;
        if (o.pill !== false) { X.fillStyle = dark ? 'rgba(10,12,14,0.55)' : 'rgba(255,255,255,0.75)'; X.beginPath(); X.roundRect(x0 - px + dx, ly - ph / 2, tw + px * 2, ph, ph / 2); X.fill(); }
        X.font = f; X.fillStyle = L.ink || P.ink; X.textAlign = sd > 0 ? 'right' : 'left'; X.textBaseline = 'middle'; X.direction = 'rtl';
        X.shadowColor = 'rgba(0,0,0,0.3)'; X.shadowBlur = 10; X.fillText(L.text, tx + dx, ly + sz * 0.06); X.restore(); }
      if (ctx.cue) ctx.cue('pop', tl, { id: 'exl' + k + '@' + tl, g: 0.04 });
    });
    if (ctx.cue && out != null) ctx.cue('air', out, { id: 'exo@' + out, d: 0.4, g: 0.025 });
    X.restore();
  };

  /* 103 تحوّل النقاط — نفس النقاط تتجمع وتشكّل شكل، وتطير وتشكّل اللي بعده (رقم ← كلمة ← شعار ← كرت) بلا ولا قطع. من ريل «قبل هالاختبار» (17 نوفمبر).
     o: {s, out, n=700 (200–1400 نقطة), dot=5 (حجم النقطة), dur=1.05 (زمن الطيران), stag=0.32 (أقصى تأخير بين نقطة ونقطة), swirl=260 (قوس الطيران), float=2.4 (رجفة وهي واقفة),
         color (الافتراضي كريمي على الغامق و P.ink على الفاتح), hi=P.acc, glow (توهّج — الافتراضي شغّال على الخلفية الغامقة بس), seed=41,
         shapes:[{ at | key,                 ← ثانية «اكتمال» الشكل، أو كلمة من كلامه. الطيران يبدأ قبلها بـ(dur+stag) عشان الشكل يكمل مع النطق مو بعده
                   text, size=420, x=540, y=900, family='display', weight=900      ← نص أو رقم (العربي ينرسم جملة كاملة، الوصلات سليمة)
                   | img (اسم صورة بـctx.img أو صورة/كانفس — شفافيتها هي الشكل), x, y, w=800
                   | box:{x,y,w,h} (شبكة مرتبة داخل مستطيل — كرت أو شاشة) | pts:[[x,y],…] | scatter:true (تنتثر بالكادر),
                   hi:true (الشكل بلون التمييز), color, dot }]}
     أول شكل: النقاط تدخل من انتثار. out: تنتثر وتختفي. الأصوات (MV.cue): air مع كل طيران · tick لما يكمل الشكل. */
  FX.dotMorph = (ctx, t, o) => {
    const { X, P, at } = ctx, s = +o.s || 0, SH = o.shapes || []; if (!SH.length || t < s - 0.02) return;
    const out = o.out != null ? +o.out : null, ko = out != null ? at(t, out, out + 0.7, 'cubicIn') : 0; if (ko >= 1) return;
    const N = Math.max(200, Math.min(1400, o.n || 700)), dur = o.dur || 1.05, stag = o.stag != null ? o.stag : 0.32, sw = o.swirl != null ? o.swirl : 260, fl = o.float != null ? o.float : 2.4;
    const dark = lum(P.bg) < 115, glow = o.glow != null ? !!o.glow : dark, base = o.color || (dark ? '#FFE9DA' : P.ink), hi = o.hi || P.acc;
    if (!o._M) {                                                    // يتحسب مرة: عيّنة نقاط كل شكل + صفات كل نقطة
      let a = (o.seed || 41) >>> 0; const r = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let q = Math.imul(a ^ a >>> 15, 1 | a); q = q + Math.imul(q ^ q >>> 7, 61 | q) ^ q; return ((q ^ q >>> 14) >>> 0) / 4294967296; };
      const scat = () => Array.from({ length: N }, () => [r() * 1080, r() * 1920]);
      const fromAlpha = paint => { const c = document.createElement('canvas'); c.width = 540; c.height = 960; const Y = c.getContext('2d', { willReadFrequently: true }); Y.scale(0.5, 0.5); paint(Y);
        const D = Y.getImageData(0, 0, 540, 960).data, all = []; for (let y = 0; y < 960; y += 2) for (let x = 0; x < 540; x += 2) if (D[(y * 540 + x) * 4 + 3] > 128) all.push([x * 2, y * 2]);
        return all.length ? Array.from({ length: N }, () => { const q = all[r() * all.length | 0]; return [q[0] + r() * 4 - 2, q[1] + r() * 4 - 2]; }) : scat(); };
      const pts = h => {
        if (h.pts && h.pts.length) return Array.from({ length: N }, (_, i) => h.pts[i % h.pts.length]);
        if (h.box) { const b = h.box, cols = Math.max(2, Math.round(Math.sqrt(N * b.w / b.h))), rows = Math.ceil(N / cols); return Array.from({ length: N }, (_, i) => [b.x + (i % cols) * b.w / (cols - 1), b.y + (i / cols | 0) * b.h / Math.max(1, rows - 1)]); }
        if (h.text != null) return fromAlpha(Y => { Y.fillStyle = '#fff'; Y.font = ctx.font(h.family || 'display', h.weight || 900, h.size || 420); Y.textAlign = 'center'; Y.textBaseline = 'middle'; Y.fillText(String(h.text), h.x != null ? h.x : 540, h.y != null ? h.y : 900); });
        if (h.img) { const I = typeof h.img === 'string' ? (ctx.img && ctx.img(h.img)) : h.img; if (I) { const w = h.w || 800, hh = w * ((I.naturalHeight || I.height) / (I.naturalWidth || I.width)); return fromAlpha(Y => Y.drawImage(I, (h.x != null ? h.x : 540) - w / 2, (h.y != null ? h.y : 900) - hh / 2, w, hh)); } }
        return scat(); };
      const lead = dur + stag, T = SH.map((h, i) => { const v = h.at != null ? +h.at : (ctx.findWord && h.key ? ctx.findWord(h.key, s - 0.3) : null); return v == null ? null : Math.max(s, v - lead); });
      const K = [[s - lead - 0.01, scat(), null]]; SH.forEach((h, i) => { if (T[i] != null || i === 0) K.push([T[i] != null ? T[i] : s, pts(h), h]); });
      K.sort((p, q) => p[0] - q[0]);
      const sprite = col => { const R = 26, c = document.createElement('canvas'); c.width = c.height = R * 2; const Y = c.getContext('2d'), g = Y.createRadialGradient(R, R, 0, R, R, R), h6 = '#' + (c2 => c2.length === 3 ? c2.split('').map(q => q + q).join('') : c2.slice(0, 6))(String(col).replace('#', ''));
        g.addColorStop(0, h6); g.addColorStop(0.28, h6); g.addColorStop(0.42, h6 + '66'); g.addColorStop(1, h6 + '00'); Y.fillStyle = g; Y.fillRect(0, 0, R * 2, R * 2); return c; };
      o._M = { K, lead, sp: {}, sprite, D: Array.from({ length: N }, () => ({ d: r() * stag, sw: (r() - 0.5) * sw, ph: r() * 6.283, z: 0.75 + r() * 0.5 })) };
    }
    const M = o._M, K = M.K; let seg = 0; for (let j = 0; j < K.length; j++) if (t >= K[j][0]) seg = j;
    if (seg === 0) return;
    const cur = K[seg], prev = K[seg - 1], h = cur[2] || {}, hp = prev[2] || {}, first = seg === 1;
    const colOf = q => q.color || (q.hi ? hi : base), c1 = colOf(h), c0 = first ? c1 : colOf(hp), d1 = h.dot || o.dot || 5, d0 = first ? d1 : (hp.dot || o.dot || 5);
    const kc = at(t, cur[0] + M.lead * 0.55, cur[0] + M.lead, 'cubicOut'), aIn = first ? at(t, cur[0], cur[0] + 0.45, 'cubicOut') : 1;
    const E = k => k <= 0 ? 0 : k >= 1 ? 1 : k < 0.5 ? Math.pow(2, 20 * k - 10) / 2 : (2 - Math.pow(2, -20 * k + 10)) / 2;
    X.save(); if (glow) X.globalCompositeOperation = 'lighter';
    const draw = (col, al, lo, hiI) => { if (al <= 0.003) return; const sp = glow ? (M.sp[col] || (M.sp[col] = M.sprite(col))) : null; if (!glow) X.fillStyle = col;
      for (let i = lo; i < hiI; i++) { const q = M.D[i], a = prev[1][i], b = cur[1][i], k = E(cl((t - cur[0] - q.d) / dur)), arc = Math.sin(k * Math.PI);
        let x = lerp(a[0], b[0], k) + arc * q.sw, y = lerp(a[1], b[1], k) + arc * q.sw * 0.35 * Math.sin(q.ph);
        x += Math.sin(t * 1.3 + q.ph) * fl; y += Math.cos(t * 1.1 + q.ph) * fl;
        if (ko > 0) { x += (x - 540) * ko * 1.4 + Math.sin(q.ph) * 220 * ko; y += (y - 960) * ko * 1.4 + Math.cos(q.ph) * 220 * ko; }
        const sz = lerp(d0, d1, kc) * q.z;
        if (glow) { const R = sz * 1.75; X.globalAlpha = al; X.drawImage(sp, x - R, y - R, R * 2, R * 2); } else { X.globalAlpha = al; X.beginPath(); X.arc(x, y, sz * 1.05, 0, 6.2832); X.fill(); } } };
    const A = 0.95 * aIn * (1 - ko);
    if (c0 === c1) draw(c1, A, 0, N); else { draw(c0, A * (1 - kc), 0, N); draw(c1, A * kc, 0, N); }
    X.restore();
    if (ctx.cue) for (let j = 1; j < K.length; j++) { ctx.cue('air', K[j][0], { id: 'dm' + j + '@' + s, d: 0.5, g: 0.02 }); ctx.cue('tick', K[j][0] + M.lead, { id: 'dmk' + j + '@' + s, g: 0.03 }); }
  };

  /* ── أدوات الحركات 104–108 (أنظمة: كل وحدة تشيل لقطة كاملة أو لحظة داخل ريل) ── */
  const rngOf = sd => { let a = sd >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let q = Math.imul(a ^ a >>> 15, 1 | a); q = q + Math.imul(q ^ q >>> 7, 61 | q) ^ q; return ((q ^ q >>> 14) >>> 0) / 4294967296; }; };
  const vn = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    return lerp(lerp(h2(xi, yi), h2(xi + 1, yi), u), lerp(h2(xi, yi + 1), h2(xi + 1, yi + 1), u), v); };
  const rgb = c => { c = String(c || '#888888'); if (c[0] === 'r') { const m = c.match(/[\d.]+/g) || []; return [+m[0] || 0, +m[1] || 0, +m[2] || 0]; } c = c.replace('#', ''); if (c.length === 3) c = c.split('').map(q => q + q).join(''); const v = parseInt(c.slice(0, 6), 16) || 0; return [v >> 16 & 255, v >> 8 & 255, v & 255]; };
  const mixc = (p, q, k) => { const A = rgb(p), B = rgb(q); return 'rgb(' + A.map((v, i) => Math.round(v + (B[i] - v) * cl(k))).join(',') + ')'; };
  const whenOf = (ctx, h, s) => (h.at != null ? +h.at : (ctx.findWord && h.key ? ctx.findWord(h.key, s - 0.3) : null));   // ثانية اكتمال الشكل: at، أو أول نطق لكلمة key
  const imgOf = (ctx, v) => (typeof v === 'string' ? (ctx.img && ctx.img(v)) : v);
  const ratioOf = I => (I.naturalHeight || I.videoHeight || I.height) / (I.naturalWidth || I.videoWidth || I.width);
  /* يرسم شكل (text | img | box | pts) بربع الدقة 270×480 ويرجّع بكسلاته — شفافيته هي الشكل، ولونه يبقى (للمكعبات) */
  const shapePix = (ctx, h, col) => {
    const c = document.createElement('canvas'); c.width = 270; c.height = 480; const Y = c.getContext('2d', { willReadFrequently: true }); Y.scale(0.25, 0.25);
    const x = h.x != null ? h.x : 540, y = h.y != null ? h.y : 900; Y.fillStyle = col || '#ffffff';
    if (h.text != null) { Y.font = ctx.font(h.family || 'display', h.weight || 900, h.size || 420); Y.textAlign = 'center'; Y.textBaseline = 'middle'; Y.fillText(String(h.text), x, y); }
    else if (h.img) { const I = imgOf(ctx, h.img); if (I) { const w = h.w || 800, hh = w * ratioOf(I); Y.drawImage(I, x - w / 2, y - hh / 2, w, hh); } }
    else if (h.box) Y.fillRect(h.box.x, h.box.y, h.box.w, h.box.h);
    else if (h.pts) h.pts.forEach(p => { Y.beginPath(); Y.arc(p[0], p[1], h.r || 14, 0, 6.2832); Y.fill(); });
    return Y.getImageData(0, 0, 270, 480).data;
  };

  /* 104 تيار الخطوط — آلاف الخطوط الرفيعة تمشي مع تيار واحد، وتنحرف وتتجمع لين ترسم رقم أو كلمة أو شعار (التيار يكمل يمشي داخل الشكل)، وبعدها تفلت وترجع تنساب.
     o: {s, out, n=2600 (300–6000 خط), speed=170 (بكسل/ث), dir=195 (اتجاه التيار بالدرجات: 180 = لليسار، 270 = لفوق), curl=3.4 (تموّج التيار), scale=420 (حجم الدوامات),
         trail=0.55 (طول الخط بالثواني), lw=2.2 (سماكته), dur=1.1 (زمن التجمع), stag=0.3 (أقصى تأخير بين خط وخط), swirl=150 (قوس الانحراف وهي تتجمع), hold=1.6 (كم يقعد الشكل قبل لا يفلت),
         color (الافتراضي كريمي على الغامق و P.ink على الفاتح), hi=P.acc, glow (الافتراضي شغّال على الخلفية الغامقة بس), seed=104,
         shapes:[{ at | key,          ← ثانية «اكتمال» الشكل أو كلمة من كلامه. التجمع يبدأ قبلها بـ(dur+stag)
                   text, size=420, x=540, y=900, family='display', weight=900 | img (صورة شفافة), x, y, w=800 | box:{x,y,w,h} | pts:[[x,y],…],
                   hold (ثواني — لو الشكل الجاي يبدأ قبلها، الخطوط تروح له مباشرة), hi:true (الخطوط كلها بلون التمييز) }]}
     بلا shapes = تيار بس (خلفية حية). الحركة كلها تتحسب مرة (محاكاة 30 خطوة/ث) وتتخزن، فأي فريم يطلع نفسه بأي ترتيب.
     الأصوات (MV.cue): air مع كل تجمع · tick لما يكمل الشكل. */
  FX.flowLines = (ctx, t, o) => {
    const { X, P, at } = ctx, s = +o.s || 0; if (t < s - 0.02) return;
    if (!o._F) {
      const r = rngOf(o.seed || 104), N = Math.round(cl(o.n || 2600, 300, 6000)), dur = o.dur || 1.1, stag = o.stag != null ? o.stag : 0.3, lead = dur + stag;
      const SH = (o.shapes || []).map(h => ({ h, T: whenOf(ctx, h, s) })).filter(q => q.T != null).sort((p, q) => p.T - q.T);
      SH.forEach(q => { q.g = Math.max(s, q.T - lead - 0.15); q.rel = q.T + (q.h.hold != null ? q.h.hold : o.hold != null ? o.hold : 1.6);
        const D = shapePix(ctx, q.h), cells = []; q.M = new Uint8Array(270 * 480);
        for (let i = 0; i < 270 * 480; i++) if (D[i * 4 + 3] > 110) { q.M[i] = 1; cells.push(i); }
        q.tx = new Float32Array(N); q.ty = new Float32Array(N); q.ok = cells.length > 0;
        for (let i = 0; i < N && q.ok; i++) { const c = cells[r() * cells.length | 0]; q.tx[i] = (c % 270) * 4 + r() * 4; q.ty[i] = (c / 270 | 0) * 4 + r() * 4; }
        /* قناع ناعم: ميله يعطي اتجاه حافة الشكل — الخطوط اللي قرب الحافة تمشي معها (ترسم الحدود) بدل ما تطلع برّا */
        let B = Float32Array.from(q.M); for (let pass = 0; pass < 2; pass++) { const C = new Float32Array(B.length);
          for (let y = 0; y < 480; y++) for (let x = 0; x < 270; x++) { let v = 0, n = 0; for (let d = -3; d <= 3; d++) { const xx = pass ? x : x + d, yy = pass ? y + d : y; if (xx >= 0 && xx < 270 && yy >= 0 && yy < 480) { v += B[yy * 270 + xx]; n++; } } C[y * 270 + x] = v / n; } B = C; }
        q.B = B; });
      const S2 = SH.filter(q => q.ok); S2.forEach((q, i) => { const nx = S2[i + 1]; if (nx && nx.g < q.rel) q.rel = nx.g; });
      const out = o.out != null ? +o.out : (S2.length ? S2[S2.length - 1].rel + 1.6 : s + 6);
      const t0 = s - 1, T = out + 0.9 - t0, R = Math.max(12, Math.min(30, 1800 / T)), steps = Math.ceil(T * R) + 2, dt = 1 / R;
      const PXa = new Int16Array(N * steps), PYa = new Int16Array(N * steps), BR = new Uint8Array(N * steps);
      const px = new Float32Array(N), py = new Float32Array(N), gx = new Float32Array(N), gy = new Float32Array(N), dl = new Float32Array(N), zz = new Float32Array(N), sw = new Float32Array(N);
      const swirl = o.swirl != null ? o.swirl : 150;
      for (let i = 0; i < N; i++) { px[i] = -60 + r() * 1200; py[i] = -60 + r() * 2040; dl[i] = r() * stag; zz[i] = 0.65 + r() * 0.7; sw[i] = (r() - 0.5) * 2 * swirl; }
      const sp = o.speed || 170, f = 1 / (o.scale || 420), curl = o.curl != null ? o.curl : 3.4, dirR = (o.dir != null ? o.dir : 195) * Math.PI / 180;
      for (let k = 0; k < steps; k++) {
        const tau = t0 + k * dt; let si = -1; for (let i = 0; i < S2.length; i++) if (tau >= S2[i].g) si = i;
        const q = si >= 0 ? S2[si] : null, free = !q || tau >= q.rel, rs = q && free ? cl((tau - q.rel) / 0.6) : 1, ox = tau * 0.055, oy = tau * -0.04;
        if (q && !q.ax) {                                                          // أول خطوة تجمع: كل خط ياخذ أقرب مكان بترتيبه (صفوف ثم أعمدة) — التيار ينضغط للشكل بدل ما يتشابك
          const rank = (xs, ys) => { const id = Array.from({ length: N }, (_, i) => i).sort((p, c) => ys[p] - ys[c]), G = Math.ceil(N / 28); for (let g = 0; g < N; g += G) { const part = id.slice(g, g + G).sort((p, c) => xs[p] - xs[c]); for (let j = 0; j < part.length; j++) id[g + j] = part[j]; } return id; };
          const ip = rank(px, py), it = rank(q.tx, q.ty); q.ax = new Float32Array(N); q.ay = new Float32Array(N); for (let j = 0; j < N; j++) { q.ax[ip[j]] = q.tx[it[j]]; q.ay[ip[j]] = q.ty[it[j]]; } }
        for (let i = 0; i < N; i++) {
          let x = px[i], y = py[i], br = 0, wrap = true;
          const u = free ? -1 : (tau - q.g - dl[i]) / dur, gath = u > 0 && u < 1, fxp = gath ? gx[i] : x, fyp = gath ? gy[i] : y;      // وقت التجمع: التيار يكمل على «ظل» الخط، والخط نفسه ينسحب منه للشكل
          const a = dirR + (vn(fxp * f + ox, fyp * f + oy) + 0.5 * vn(fxp * f * 2.3 - oy + 9.1, fyp * f * 2.3 + ox + 3.7) - 0.75) * curl, v = sp * zz[i] * dt;
          let cx = Math.cos(a), cy = Math.sin(a);
          if (free || u <= 0) { const m = free ? 0.5 + 0.5 * rs : 1; x += cx * v * m; y += cy * v * m; gx[i] = x; gy[i] = y; }
          else if (gath) { const e = u * u * u * (u * (u * 6 - 15) + 10), m = 1 - 0.75 * e, X0 = gx[i] + cx * v * m, Y0 = gy[i] + cy * v * m, dx = q.ax[i] - X0, dy = q.ay[i] - Y0, dd = Math.hypot(dx, dy) || 1, arc = Math.sin(u * Math.PI) * sw[i] * Math.min(1, dd / 300);
            gx[i] = X0; gy[i] = Y0; x = X0 + dx * e - dy / dd * arc; y = Y0 + dy * e + dx / dd * arc; wrap = false; }
          else { wrap = false;                                                      // داخل الشكل: التيار يكمل، وقرب الحافة يمشي معها
            const ci = (y >> 2) * 270 + (x >> 2), bx = q.B[ci + 1] - q.B[ci - 1], by = q.B[ci + 270] - q.B[ci - 270], bm = Math.hypot(bx, by);
            if (bm > 0.015) { const tx = -by / bm, ty = bx / bm, sg = tx * cx + ty * cy >= 0 ? 1 : -1, w = cl(bm * 7), ins = cl(0.55 - q.B[ci]) * 1.6;
              cx = lerp(cx, tx * sg, w) + bx / bm * ins; cy = lerp(cy, ty * sg, w) + by / bm * ins; const n = Math.hypot(cx, cy) || 1; cx /= n; cy /= n; }
            x += cx * v * 0.5; y += cy * v * 0.5;
            if (r() < dt / 0.85 || !(x >= 4 && x < 1076 && y >= 4 && y < 1916 && q.M[(y >> 2) * 270 + (x >> 2)])) { const j = r() * N | 0;      // عمر قصير + رجوع من نقطة ثانية: الكثافة تبقى موزعة وما تتكوّم عند طرف
              x = q.tx[j]; y = q.ty[j]; br = 1; }
            gx[i] = x; gy[i] = y; }
          if (wrap) { if (x < -60) { x += 1200; br = 1; } else if (x > 1140) { x -= 1200; br = 1; } if (y < -60) { y += 2040; br = 1; } else if (y > 1980) { y -= 2040; br = 1; } gx[i] = x; gy[i] = y; }
          px[i] = x; py[i] = y; const j = i * steps + k; PXa[j] = Math.round(cl(x, -4000, 4000) * 4); PYa[j] = Math.round(cl(y, -4000, 4000) * 4); BR[j] = br;
        }
      }
      o._F = { N, steps, R, t0, out, lead, SH: S2, PXa, PYa, BR, m: Math.max(3, Math.round((o.trail || 0.55) * R)) };
    }
    const F = o._F, ko = at(t, F.out, F.out + 0.8, 'cubicIn'); if (ko >= 1) return;
    const { N, steps, PXa, PYa, BR, m } = F, fi = cl((t - F.t0) * F.R, m, steps - 2), k = Math.floor(fi), fr = fi - k;
    const dark = lum(P.bg) < 115, glow = o.glow != null ? !!o.glow : dark, base = o.color || (dark ? '#FFE9DA' : P.ink), hi = o.hi || P.acc;
    let kc = 0; F.SH.forEach(q => { if (q.h.hi) kc = Math.max(kc, Math.min(at(t, q.g + F.lead * 0.45, q.T, 'cubicOut'), 1 - at(t, q.rel, q.rel + 0.8, 'cubicOut'))); });
    let hk = 0; F.SH.forEach(q => { hk = Math.max(hk, Math.min(at(t, q.T - 0.35, q.T, 'cubicOut'), 1 - at(t, q.rel, q.rel + 0.5, 'cubicOut'))); });      // الشكل واقف: الخطوط أوضح وأسمك شوي
    const A = at(t, s, s + 0.7, 'cubicOut') * (1 - ko) * (glow ? 0.5 : 0.6) * (1 + hk * (glow ? 0.95 * kc - 0.25 : 0.3)), lw = (o.lw || 2.2) * (1 + 0.3 * hk), b1 = Math.max(1, Math.round(m * 0.3)), b2 = Math.max(b1 + 1, Math.round(m * 0.62));
    const BANDS = [[0, b1, 1, 1], [b1, b2, 0.55, 0.85], [b2, m, 0.22, 0.7]];
    /* رؤوس الخط i: 0 = الراس (بين الخطوتين)، j = الخطوة k+1-j، والذيل ينسحب مع الراس — فالخط ثابت بين الفريمات وما يرجف */
    const VX = (i, j) => { const b = i * steps + k + 1 - j; return j === 0 ? lerp(PXa[b - 1], PXa[b], fr) / 4 : j === m ? lerp(PXa[b], PXa[b + 1], fr) / 4 : PXa[b] / 4; };
    const VY = (i, j) => { const b = i * steps + k + 1 - j; return j === 0 ? lerp(PYa[b - 1], PYa[b], fr) / 4 : j === m ? lerp(PYa[b], PYa[b + 1], fr) / 4 : PYa[b] / 4; };
    X.save(); if (glow) X.globalCompositeOperation = 'lighter'; X.lineCap = 'round'; X.lineJoin = 'round';
    for (let g = 0; g < 2; g++) {
      const col = g ? hi : (kc > 0.01 ? mixc(base, hi, kc) : base);
      BANDS.forEach(([j0, j1, al, wk]) => {
        X.beginPath();
        for (let i = g ? 0 : 1; i < N; i += g ? 6 : 1) {
          if (!g && i % 6 === 0) continue;
          const b = i * steps + k + 1; let st = BR[b] ? 1 : 0, en = 1; while (en < m && !BR[b - en]) en++;      // en = آخر راس قبل انقطاع (رجوع من الحافة أو من برّا الشكل)
          const a0 = Math.max(j0, st), a1 = Math.min(j1, en); if (a1 <= a0) continue;
          X.moveTo(VX(i, a0), VY(i, a0)); for (let j = a0 + 1; j <= a1; j++) X.lineTo(VX(i, j), VY(i, j));
        }
        X.globalAlpha = A * al; X.strokeStyle = col; X.lineWidth = lw * wk; X.stroke();
      });
    }
    X.restore();
    if (ctx.cue) F.SH.forEach((q, j) => { ctx.cue('air', q.g, { id: 'fl' + j + '@' + s, d: 0.6, g: 0.02 }); ctx.cue('tick', q.T, { id: 'flk' + j + '@' + s, g: 0.03 }); });
  };

  /* 105 قطرات تندمج — قطرات سائلة (metaballs) تنقسم وتندمج: قطرة وحدة تنقسم 3 خيارات، أو رقمين يندمجون برقم. الحافة مرسومة خط (marching squares) فتطلع حادة بأي دقة.
     o: {s, out, color=P.acc, color2=P.clay (أسفل التدرّج), ink (لون الكتابة داخل القطرة — الافتراضي أبيض أو غامق حسب لون القطرة), dur=0.9 (زمن الانقسام أو الاندماج),
         wobble=1 (رجفة السائل وهو واقف), x=540, y=900 (مركز الترتيب التلقائي), r=150, size (حجم الكتابة — الافتراضي 0.62 من نص القطر), family='display', glow (الافتراضي على الغامق),
         stages:[{ at | key,        ← ثانية «اكتمال» المرحلة (القطرات وصلت مكانها) أو كلمة من كلامه. الحركة تبدأ قبلها بـdur
                   drops:[{ text, x, y, r, size, family }] | texts:['سريع','رخيص','قوي'] (ترتيب تلقائي بصف واحد حول x,y) }]}
     أول مرحلة: القطرات تنزل من فوق. كل مرحلة بعدها: نفس السائل يتوزّع على قطراتها (1←3 انقسام، 2←1 اندماج). out: تتبخر.
     بين مرحلة ومرحلة خل dur على الأقل. القطرتين ما يلزقون لو بين مراكزهم 2.4 من نص القطر وفوق.
     الأصوات (MV.cue): air مع بداية كل حركة · pop لما تستقر. */
  FX.liquidDrops = (ctx, t, o) => {
    const { X, P, at } = ctx, s = +o.s || 0; if (t < s - 0.02) return;
    const dur = o.dur || 0.9, KR = 1.7, TH = Math.pow(1 - 1 / (KR * KR), 3);
    if (!o._D) {
      const cx = o.x != null ? o.x : 540, cy = o.y != null ? o.y : 900;
      const ST = (o.stages || []).map((g, gi) => { let D = g.drops || (g.texts || ['']).map(tx => ({ text: tx }));
        const R0 = g.r || o.r || 150, n = D.length, auto = D.some(d => d.x == null || d.y == null), rr = auto ? Math.min(R0, 960 / (2 + 2.7 * (n - 1))) : R0, gap = 2.7 * rr;
        D = D.map((d, i) => ({ text: d.text, size: d.size, family: d.family, r: d.r || rr, x: d.x != null ? d.x : cx + (i - (n - 1) / 2) * gap * (ctx.rtl === false ? 1 : -1), y: d.y != null ? d.y : (g.y != null ? g.y : cy) }));
        const T = whenOf(ctx, g, s); return { D, T: T != null ? T : (gi === 0 ? s + dur : null) }; }).filter(g => g.T != null && g.D.length).sort((p, q) => p.T - q.T);
      const gcd = (a, b) => (b ? gcd(b, a % b) : a); let M = 1; ST.forEach(g => { M = M * g.D.length / gcd(M, g.D.length); }); if (M > 12) M = Math.max(...ST.map(g => g.D.length));
      const r = rngOf(o.seed || 105), B = Array.from({ length: M }, () => ({ ph: r() * 6.283, sg: r() * 0.16, wx: 0.6 + r() * 0.8 }));
      ST.forEach(g => { const n = g.D.length, cnt = new Array(n).fill(0); g.of = B.map((_, b) => { const k = Math.min(n - 1, Math.floor(b * n / M)); cnt[k]++; return k; }); g.amp = g.of.map(k => 1 / cnt[k]); });
      o._D = { ST, B, M, out: o.out != null ? +o.out : null };
    }
    const { ST, B, M, out } = o._D; if (!ST.length) return;
    const ko = out != null ? at(t, out, out + 0.45, 'cubicIn') : 0; if (ko >= 1) return;
    let j = 0; for (let i = 0; i < ST.length; i++) if (t >= ST[i].T - dur) j = i;
    const g1 = ST[j], g0 = j > 0 ? ST[j - 1] : null, t0 = g1.T - dur, wob = o.wobble != null ? o.wobble : 1, tau = t - g1.T;
    const jel = tau > 0 ? Math.sin(tau * 15) * Math.exp(-tau * 5.5) : 0;                       // السائل يهتز شوي لما يستقر
    /* حالة كل كرة عند وقت tt: [x, y, نص قطر التأثير, الوزن] */
    const ball = (b, tt) => { const q = B[b], d1 = g1.D[g1.of[b]], u = cl((tt - t0 - q.sg) / (dur - 0.16)); let x, y, R, a;
      if (g0) { const d0 = g0.D[g0.of[b]], e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2, k = e + Math.sin(e * Math.PI) * 0.06 * (b % 2 ? 1 : -1);
        x = lerp(d0.x, d1.x, k); y = lerp(d0.y, d1.y, k) - Math.sin(e * Math.PI) * 26 * q.wx; R = lerp(d0.r, d1.r, e); a = lerp(g0.amp[b], g1.amp[b], e); }
      else { x = d1.x; y = lerp(-d1.r * 2.2 - 60, d1.y, u * u); R = d1.r; a = g1.amp[b]; }
      const w = wob * R * 0.05; x += Math.sin(tt * 1.7 * q.wx + q.ph) * w; y += Math.cos(tt * 1.3 * q.wx + q.ph * 1.7) * w + jel * R * 0.07;
      return [x, y, R * KR * (1 + jel * 0.05), a * (1 - ko)]; };
    const BL = []; for (let b = 0; b < M; b++) { const m = ball(b, t), l = ball(b, t - 0.075); BL.push([m[0], m[1], m[2], m[3] * 0.72], [l[0], l[1], l[2] * 0.92, m[3] * 0.28]); }   // كرة متأخرة ورا كل كرة = ذيل سائل وهي تتحرك
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; BL.forEach(q => { x0 = Math.min(x0, q[0] - q[2]); y0 = Math.min(y0, q[1] - q[2]); x1 = Math.max(x1, q[0] + q[2]); y1 = Math.max(y1, q[1] + q[2]); });
    const G = 8; x0 = Math.floor(x0 / G) * G - G; y0 = Math.max(-400, Math.floor(y0 / G) * G - G); const nx = Math.ceil((x1 - x0) / G) + 3, ny = Math.ceil((y1 - y0) / G) + 3;
    if (nx < 3 || ny < 3 || nx * ny > 400000) return;
    const F = new Float32Array(nx * ny);
    BL.forEach(([bx, by, R, a]) => { if (a <= 0) return; const R2 = R * R, i0 = Math.max(0, Math.floor((bx - R - x0) / G)), i1 = Math.min(nx - 1, Math.ceil((bx + R - x0) / G)), j0 = Math.max(0, Math.floor((by - R - y0) / G)), j1 = Math.min(ny - 1, Math.ceil((by + R - y0) / G));
      for (let jj = j0; jj <= j1; jj++) { const dy = y0 + jj * G - by, dy2 = dy * dy; for (let ii = i0; ii <= i1; ii++) { const dx = x0 + ii * G - bx, q = 1 - (dx * dx + dy2) / R2; if (q > 0) F[jj * nx + ii] += a * q * q * q; } } });
    /* marching squares: نقطة على كل ضلع يقطعه الحد (بتقريب خطي) ← نربطها حلقات مسكّرة */
    const NE = nx * ny, L1 = new Int32Array(NE * 2).fill(-1), L2 = new Int32Array(NE * 2).fill(-1), link = (a, b) => { if (L1[a] < 0) L1[a] = b; else L2[a] = b; if (L1[b] < 0) L1[b] = a; else L2[b] = a; };
    for (let jj = 0; jj < ny - 1; jj++) for (let ii = 0; ii < nx - 1; ii++) { const n0 = jj * nx + ii, c = (F[n0] > TH ? 1 : 0) | (F[n0 + 1] > TH ? 2 : 0) | (F[n0 + nx + 1] > TH ? 4 : 0) | (F[n0 + nx] > TH ? 8 : 0); if (c === 0 || c === 15) continue;
      const Tp = n0, Rt = NE + n0 + 1, Bt = n0 + nx, Lf = NE + n0;
      switch (c) { case 1: case 14: link(Lf, Tp); break; case 2: case 13: link(Tp, Rt); break; case 3: case 12: link(Lf, Rt); break; case 4: case 11: link(Rt, Bt); break;
        case 6: case 9: link(Tp, Bt); break; case 7: case 8: link(Lf, Bt); break; case 5: link(Lf, Tp); link(Rt, Bt); break; case 10: link(Tp, Rt); link(Bt, Lf); break; } }
    const PT = e => { if (e < NE) { const a = F[e], b = F[e + 1]; return [x0 + ((e % nx) + (TH - a) / (b - a)) * G, y0 + (e / nx | 0) * G]; } const n0 = e - NE, a = F[n0], b = F[n0 + nx]; return [x0 + (n0 % nx) * G, y0 + ((n0 / nx | 0) + (TH - a) / (b - a)) * G]; };
    const seen = new Uint8Array(NE * 2), path = new Path2D(); let any = false;
    for (let e = 0; e < NE * 2; e++) { if (L1[e] < 0 || seen[e]) continue; const pts = []; let cur = e, prev = -1;
      while (cur >= 0 && !seen[cur]) { seen[cur] = 1; pts.push(PT(cur)); const nxt = L1[cur] !== prev ? L1[cur] : L2[cur]; prev = cur; cur = nxt; }
      if (pts.length < 3) continue; any = true; const n = pts.length, mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], m0 = mid(pts[n - 1], pts[0]); path.moveTo(m0[0], m0[1]);
      for (let i = 0; i < n; i++) { const m = mid(pts[i], pts[(i + 1) % n]); path.quadraticCurveTo(pts[i][0], pts[i][1], m[0], m[1]); } path.closePath(); }
    if (!any) return;
    const col = o.color || P.acc, col2 = o.color2 || P.clay || col, dark = lum(P.bg) < 115, glow = o.glow != null ? !!o.glow : dark, aIn = at(t, s, s + 0.2);
    X.save(); X.globalAlpha *= aIn;
    const gr = X.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, mixc(col, '#FFFFFF', 0.16)); gr.addColorStop(0.5, col); gr.addColorStop(1, col2);
    X.save(); if (glow) { X.shadowColor = mixc(col, '#000000', 0.1).replace('rgb', 'rgba').replace(')', ',0.55)'); X.shadowBlur = 60; } else { X.shadowColor = 'rgba(0,0,0,0.2)'; X.shadowBlur = 34; X.shadowOffsetY = 16; }
    X.fillStyle = gr; X.fill(path, 'evenodd'); X.restore();
    X.save(); X.clip(path, 'evenodd');                                                           // لمعة السائل: ضوء من فوق يسار + حافة فاتحة
    for (let b = 0; b < M; b++) { const [bx, by, R, a] = BL[b * 2], rr = R / KR, hx = bx - rr * 0.3, hy = by - rr * 0.36, hg = X.createRadialGradient(hx, hy, 0, hx, hy, rr * 0.75);
      hg.addColorStop(0, 'rgba(255,255,255,' + (0.42 * a / 0.72).toFixed(3) + ')'); hg.addColorStop(1, 'rgba(255,255,255,0)'); X.fillStyle = hg; X.fillRect(hx - rr, hy - rr, rr * 2, rr * 2);
      X.fillStyle = 'rgba(255,255,255,' + (0.5 * a / 0.72).toFixed(3) + ')'; X.beginPath(); X.ellipse(bx - rr * 0.42, by - rr * 0.5, rr * 0.16, rr * 0.09, -0.6, 0, 6.2832); X.fill(); }
    X.strokeStyle = 'rgba(255,255,255,0.28)'; X.lineWidth = 7; X.stroke(path); X.restore();
    /* الكتابة: تطلع لما القطرة تستقر، وتروح أول ما تتحرك للمرحلة الجاية */
    const txt = (g, al, pop) => { if (al <= 0.01) return; g.D.forEach(d => { if (d.text == null || d.text === '') return; const sz = d.size || o.size || d.r * 0.62, ink = o.ink || (lum(col) > 150 ? '#1B1A17' : '#FFFFFF');
      X.save(); X.globalAlpha *= al; X.translate(d.x, d.y + jel * d.r * 0.07); X.scale(pop, pop); ctx.text(X, String(d.text), 0, sz * 0.34, { family: d.family || o.family || 'display', weight: 800, size: sz, color: ink, maxWidth: d.r * 1.55 }); X.restore(); }); };
    const nx2 = ST[j + 1], gone = nx2 ? at(t, nx2.T - dur, nx2.T - dur + 0.16) : 0;
    txt(g1, at(t, g1.T - 0.14, g1.T + 0.1) * (1 - gone) * (1 - ko), 0.8 + 0.2 * at(t, g1.T - 0.14, g1.T + 0.2, 'backOut'));
    if (g0) txt(g0, 1 - at(t, t0, t0 + 0.16), 1);
    X.restore();
    if (ctx.cue) ST.forEach((g, i) => { ctx.cue('air', g.T - dur, { id: 'ld' + i + '@' + s, d: 0.5, g: 0.02 }); ctx.cue('pop', g.T, { id: 'ldp' + i + '@' + s, g: 0.04 }); });
  };

  /* 106 مكعبات تنبني — مكعبات صغيرة ثلاثية الأبعاد تنزل من فوق وتتراص صف فوق صف لين تبني رقم أو كلمة أو عمود مقارنة أو جوال أو شعار، وبعدها تنهد وتنبني شكل ثاني.
     الوجه الأمامي مواجه للكاميرا (الرقم ينقرا عدل) والعمق يبين من فوق ومن الجنب — والرسم من ورا لقدام (صف صف من تحت) فالمكعبات تغطي بعض صح.
     o: {s, out, cell=30 (حجم المكعب), depth=0.8 (عمقه نسبة لحجمه), angle=38 (زاوية العمق), swing=7 (تأرجح الزاوية بالدرجات — 0 = ثابتة), dur=1.2 (زمن البناء), fall=0.42 (زمن نزول المكعب),
         color=P.acc (أعلى الشكل), color2=P.clay (أسفله), x=540, y=900 (مركز الشكل), seed=106,
         shapes:[{ at | key,          ← ثانية «اكتمال» البناء (آخر مكعب نزل) أو كلمة من كلامه. البناء يبدأ قبلها بـdur
                   text, size=520, family='num', weight=900 | img (صورة شفافة — المكعبات تاخذ ألوانها، tint:true = لون الهوية), w=700 | box:{x,y,w,h}
                   | bars:[{v, label, hi}] (أعمدة مقارنة — w=760 عرضها كلها، h=640 أعلى عمود، value:false يخفي الرقم فوق العمود)
                   | phone:true (جوال: cols=11, rows=20),
                   x, y, cell, color, color2 }]}
     بين شكل وشكل خل dur + 0.4 على الأقل (القديم ينهد والجديد ينزل). out: ينهد ويطيح.
     الأصوات (MV.cue): tick مع نزول الصفوف · pop لما يكمل الشكل · air لما ينهد. */
  FX.voxelBuild = (ctx, t, o) => {
    const { X, P, at } = ctx, s = +o.s || 0; if (t < s - 0.02) return;
    const dur = o.dur || 1.2, fall = o.fall || 0.42;
    if (!o._V) {
      const r = rngOf(o.seed || 106), dark = lum(P.bg) < 115, cA = o.color || P.acc, cB = o.color2 || P.clay || cA, neutral = dark ? mixc(P.ink, P.bg, 0.3) : mixc(P.ink, P.bg, 0.55);
      const tone = (c, k) => { const v = rgb(c).map(q => Math.round(cl(q * k, 0, 255))); return 'rgb(' + v.join(',') + ')'; };
      const face = c => { const j = 0.94 + r() * 0.12, b = tone(c, j); return [b, mixc(b, '#FFFFFF', 0.3), mixc(b, '#000000', 0.34)]; };   // قدام · فوق · جنب
      const SH = (o.shapes || []).map(h => ({ h, T: whenOf(ctx, h, s) })).filter(q => q.T != null).sort((p, q) => p.T - q.T);
      SH.forEach(q => { const h = q.h, c = h.cell || o.cell || 30, x = h.x != null ? h.x : (o.x != null ? o.x : 540), y = h.y != null ? h.y : (o.y != null ? o.y : 900), a1 = h.color || cA, a2 = h.color2 || (h.color ? h.color : cB), V = []; q.c = c; q.L = [];
        const put = (gx, gy, col) => V.push({ gx, gy, col });
        if (h.bars) { const n = h.bars.length, W = h.w || 760, Hm = h.h || 640, slot = W / n, bw = Math.max(2, Math.round(slot * 0.6 / c)), mx = Math.max(...h.bars.map(b => +b.v || 0)) || 1, rows = Math.max(2, Math.round(Hm / c));
          q.ox = x - W / 2; q.oy = y + Hm / 2;
          h.bars.forEach((b, i) => { const g0 = Math.round((slot * (ctx.rtl === false ? i : n - 1 - i) + slot / 2) / c - bw / 2), hh = Math.max(1, Math.round(rows * (+b.v || 0) / mx));
            for (let gy = 0; gy < hh; gy++) for (let gx = 0; gx < bw; gx++) put(g0 + gx, gy, b.color || (b.hi ? mixc(cB, cA, gy / Math.max(1, hh - 1)) : neutral));
            q.L.push({ x: q.ox + (g0 + bw / 2) * c, top: q.oy - hh * c, label: b.label, v: b.text != null ? b.text : b.v, hi: !!b.hi }); }); }
        else if (h.phone) { const cols = h.cols || 11, rows = h.rows || 20, body = P.ink, scr = (gy) => mixc(cB, cA, gy / rows); q.ox = x - cols * c / 2; q.oy = y + rows * c / 2;
          for (let gy = 0; gy < rows; gy++) for (let gx = 0; gx < cols; gx++) { const edge = gx === 0 || gy === 0 || gx === cols - 1 || gy === rows - 1, corner = (gx === 0 || gx === cols - 1) && (gy === 0 || gy === rows - 1); if (corner) continue;
            const mid = Math.abs(gx - (cols - 1) / 2), notch = gy === rows - 2 && mid <= 1, bar = gy === 2 && mid <= 2, card = gy >= rows - 8 && gy <= rows - 6 && gx >= 2 && gx <= cols - 3;
            put(gx, gy, edge || notch ? body : bar ? mixc(cA, '#FFFFFF', 0.55) : card ? mixc(cA, '#FFFFFF', 0.4) : scr(gy)); } }
        else { const keep = !!h.img && !h.tint, D = shapePix(ctx, h.text != null ? Object.assign({ family: 'num', size: 520 }, h, { x, y }) : h.img ? Object.assign({ w: 700 }, h, { x, y }) : h);
          let x0 = 270, y0 = 480, x1 = -1, y1 = -1; for (let j = 0; j < 480; j++) for (let i = 0; i < 270; i++) if (D[(j * 270 + i) * 4 + 3] > 110) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (j < y0) y0 = j; if (j > y1) y1 = j; }
          if (x1 >= 0) { const cols = Math.max(1, Math.round((x1 + 1 - x0) * 4 / c)), rows = Math.max(1, Math.round((y1 + 1 - y0) * 4 / c)), cw = (x1 + 1 - x0) / cols, ch = (y1 + 1 - y0) / rows;
            q.ox = (x0 + x1 + 1) * 2 - cols * c / 2; q.oy = (y1 + 1) * 4;
            for (let gy = 0; gy < rows; gy++) for (let gx = 0; gx < cols; gx++) { let n = 0, a = 0, R = 0, Gc = 0, Bc = 0;
              for (let j = Math.floor(y1 + 1 - (gy + 1) * ch); j < y1 + 1 - gy * ch; j++) for (let i = Math.floor(x0 + gx * cw); i < x0 + (gx + 1) * cw; i++) { if (i < 0 || j < 0 || i >= 270 || j >= 480) continue; const k = (j * 270 + i) * 4; n++; if (D[k + 3] > 110) { a++; R += D[k]; Gc += D[k + 1]; Bc += D[k + 2]; } }
              if (n && a / n >= 0.45) put(gx, gy, keep ? 'rgb(' + Math.round(R / a) + ',' + Math.round(Gc / a) + ',' + Math.round(Bc / a) + ')' : mixc(a2, a1, gy / Math.max(1, rows - 1))); } } }
        const rows = V.reduce((m, v) => Math.max(m, v.gy), 0) + 1; q.rows = rows; V.sort((p, c2) => p.gy - c2.gy || p.gx - c2.gx);          // صف صف من تحت، ومن اليسار لليمين
        const xs = V.map(v => v.gx); q.x0 = Math.min(...xs); q.x1 = Math.max(...xs) + 1;
        q.V = V.map(v => ({ x: q.ox + v.gx * c, y: q.oy - (v.gy + 1) * c, gy: v.gy, f: face(v.col), L: q.T - dur + fall + (dur - fall) * (v.gy + r() * 0.9) / (rows - 0.1), dl: r() * 0.25, vx: (r() - 0.5) * 340, vy: -r() * 260 })); });
      const S2 = SH.filter(q => q.V.length); S2.forEach((q, i) => { const nx = S2[i + 1]; q.C = nx ? nx.T - dur - 0.3 : (o.out != null ? +o.out : null); });
      o._V = { SH: S2 };
    }
    const SH = o._V.SH; if (!SH.length) return;
    const ang = ((o.angle != null ? o.angle : 38) + (o.swing != null ? o.swing : 7) * Math.sin((t - s) * 0.9)) * Math.PI / 180, dk = o.depth != null ? o.depth : 0.8;
    X.save(); X.lineJoin = 'round';
    SH.forEach((q, qi) => {
      const st = q.T - dur; if (t < st - 0.05) return; const C = q.C, col = C != null && t >= C; if (col && t > C + 1.5) return;
      const c = q.c, dx = Math.cos(ang) * c * dk, dy = -Math.sin(ang) * c * dk, built = cl((t - st - fall) / (dur - fall));
      if (!col) { const sw = (q.x1 - q.x0) * c * 0.62, sx = q.ox + (q.x0 + q.x1) * c / 2 + dx, sy = q.oy + 14, g = X.createRadialGradient(sx, sy, 2, sx, sy, sw);      // ظل على الأرض يكبر مع البناء
        g.addColorStop(0, 'rgba(0,0,0,' + (0.3 * built).toFixed(3) + ')'); g.addColorStop(1, 'rgba(0,0,0,0)'); X.save(); X.translate(sx, sy); X.scale(1, 0.16); X.translate(-sx, -sy); X.fillStyle = g; X.beginPath(); X.arc(sx, sy, sw, 0, 6.2832); X.fill(); X.restore(); }
      for (let i = 0; i < q.V.length; i++) { const v = q.V[i]; let x = v.x, y = v.y, al = 1, fl = 0;
        if (col) { const u = t - C - v.dl; if (u > 0) { x += v.vx * u; y += v.vy * u + 2300 * u * u; al = 1 - cl((u - 0.55) / 0.5); if (al <= 0 || y > 2000) continue; } }
        else { const k = (t - (v.L - fall)) / fall; if (k <= 0) continue;
          if (k < 1) { y -= 760 * (1 - k * k); al = cl(k * 4); } else { const b = (t - v.L) / 0.24; if (b < 1) { y -= Math.sin(b * Math.PI) * c * 0.3 * (1 - b); fl = 1 - b; } } }
        X.globalAlpha = al;
        X.fillStyle = v.f[2]; X.beginPath(); X.moveTo(x + c, y); X.lineTo(x + c + dx, y + dy); X.lineTo(x + c + dx, y + c + dy); X.lineTo(x + c, y + c); X.closePath(); X.fill();
        X.fillStyle = v.f[1]; X.beginPath(); X.moveTo(x, y); X.lineTo(x + dx, y + dy); X.lineTo(x + c + dx, y + dy); X.lineTo(x + c, y); X.closePath(); X.fill();
        X.fillStyle = fl > 0.02 ? mixc(v.f[0], '#FFFFFF', 0.4 * fl) : v.f[0]; X.fillRect(x, y, c, c);
        X.strokeStyle = 'rgba(0,0,0,0.2)'; X.lineWidth = 1.5; X.strokeRect(x + 0.75, y + 0.75, c - 1.5, c - 1.5);
      }
      X.globalAlpha = 1;
      if (q.L.length) { const ka = (col ? 1 - at(t, C, C + 0.25) : 1); q.L.forEach(L => {                               // أعمدة المقارنة: الاسم تحت، والرقم فوق لما يكمل
        if (L.label) { X.save(); X.globalAlpha = at(t, st, st + 0.35) * ka; ctx.text(X, String(L.label), L.x + dx / 2, q.oy + 78, { family: 'body', weight: 700, size: 52, color: P.ink, maxWidth: 300 }); X.restore(); }
        if (q.h.value !== false && L.v != null) { const k = at(t, q.T - 0.1, q.T + 0.22, 'backOut'); if (k > ON) { X.save(); X.globalAlpha = cl(k) * ka; X.translate(L.x + dx / 2, L.top + dy - 26); X.scale(0.7 + 0.3 * k, 0.7 + 0.3 * k);
          ctx.text(X, String(L.v), 0, 0, { family: 'num', weight: 900, size: 72, color: L.hi ? (o.color || P.acc) : P.ink, dir: 'ltr' }); X.restore(); } } }); }
      if (ctx.cue) { for (let k = 0; k < 6; k++) ctx.cue('tick', st + fall + (dur - fall) * k / 6, { id: 'vx' + qi + '.' + k + '@' + s, g: 0.03 }); ctx.cue('pop', q.T, { id: 'vxp' + qi + '@' + s, g: 0.045 }); if (C != null) ctx.cue('air', C, { id: 'vxc' + qi + '@' + s, d: 0.5, g: 0.025 }); }
    });
    X.restore();
  };

  /* 107 صوتك يرسم — شكل (حلقة أو خط أو أعمدة) يتحرك مع قوة صوت المتكلم الحقيقي مقطع بمقطع: وسط الشكل = اللحظة الحالية، وأطرافه = اللي انقال قبل شوي، فالكلمة تمشي فيه مثل موجة.
     مصدر الصوت (بالترتيب): env (دالة t ← 0..1) · levels (مصفوفة، rate قيمة بالثانية) · src (ملف env.js أو json من scripts/37_env.py) · window.ENV (ريل الكلام: <script src="env.js">).
     o: {s, out, shape='ring' | 'line' | 'bars', x=540, y=900, r=240 (نص قطر الحلقة), w=820 (عرض الخط أو الأعمدة), h=300 (أقصى ارتفاع), n (عدد الأعمدة: 72 حلقة · 33 أعمدة),
         span=0.7 (كم ثانية من الكلام مفرودة على الشكل), gain=1, offset=0 (ثانية الفيديو اللي يبدأ عندها ملف الصوت), rate=30, norm=true (يفرد الفرق بين المقاطع لو الصوت نظيف وقيمه متقاربة),
         color=P.acc, color2 (الافتراضي كريمي على الغامق و P.ink على الفاتح), core=true (قلب الحلقة ينبض), img (صورة أو شعار وسط الحلقة), glow (الافتراضي على الغامق)}
     بلا مصدر صوت = الشكل واقف على أقل حجم (ما يخترع حركة). ما له أصوات: هو يمشي مع الصوت نفسه. */
  FX.voiceDraw = (ctx, t, o) => {
    const { X, P, at } = ctx, s = +o.s || 0; if (t < s - 0.02) return;
    const out = o.out != null ? +o.out : null, ko = out != null ? at(t, out, out + 0.4, 'cubicIn') : 0; if (ko >= 1) return;
    if (!o._A) { let L = o.levels || null, fn = typeof o.env === 'function' ? o.env : null;
      if (!L && !fn && o.src) { try { const x = new XMLHttpRequest(); x.open('GET', o.src, false); x.send(); const tx = x.responseText || '', a = tx.indexOf('['), b = tx.lastIndexOf(']'); if (a >= 0 && b > a) L = JSON.parse(tx.slice(a, b + 1)); } catch (e) {} }
      if (!L && !fn) L = G.ENV || null;
      if (L && L.v) L = L.v;
      if (L && o.norm !== false) { const v = Array.from(L).filter(q => q > 0.03).sort((p, q) => p - q);                       // صوت نظيف (سكتته صفر) يطلع كله قرب 1 — نفرد الفرق بين المقاطع
        if (v.length > 8) { const lo = v[Math.floor(v.length * 0.1)], hi = v[Math.floor(v.length * 0.985)]; if (hi - lo < 0.55 && hi > lo) L = Array.from(L, q => (q <= 0.03 ? 0 : cl(0.1 + 0.9 * (q - lo) / (hi - lo)))); } }
      const rate = o.rate || 30, off = +o.offset || 0, raw = fn ? fn : (L ? tt => { const f = (tt - off) * rate, i = Math.floor(f); if (f < 0 || i >= L.length - 1) return f >= 0 && i === L.length - 1 ? +L[i] || 0 : 0; return lerp(+L[i] || 0, +L[i + 1] || 0, f - i); } : () => 0);
      o._A = { lev: tt => { let m = 0; for (let k = 0; k < 10; k++) { const v = raw(tt - k / 60) * Math.pow(0.8, k); if (v > m) m = v; } return cl(m * (o.gain || 1)); } }; }   // يطلع بسرعة وينزل بهدوء — الحركة ما ترجف
    const lev = o._A.lev, shape = o.shape || 'ring', cx = o.x != null ? o.x : 540, cy = o.y != null ? o.y : 900, span = o.span != null ? o.span : 0.7, H = o.h || 300;
    const dark = lum(P.bg) < 115, glow = o.glow != null ? !!o.glow : dark, col = o.color || P.acc, col2 = o.color2 || (dark ? '#FFE9DA' : P.ink), kin = at(t, s, s + 0.4, 'backOut'), A = cl(at(t, s, s + 0.25)) * (1 - ko), now = lev(t);
    if (A <= 0.003) return;
    X.save(); X.globalAlpha *= A; X.translate(cx, cy); X.scale(0.8 + 0.2 * kin, 0.8 + 0.2 * kin); X.lineCap = 'round'; X.lineJoin = 'round';
    if (glow) { X.shadowColor = col; X.shadowBlur = 26; }
    if (shape === 'ring') {
      const N = o.n || 72, R = o.r || 240, lw = Math.max(3, 6.2832 * R / N * 0.46);
      X.save(); X.shadowBlur = 0; X.globalAlpha *= 0.22 + 0.3 * now; X.strokeStyle = col2; X.lineWidth = 3; X.beginPath(); X.arc(0, 0, R + 36 + H * (0.2 + 0.86 * Math.max(now, lev(t - span * 0.5), lev(t - span))), 0, 6.2832); X.stroke(); X.restore();   // هالة تتنفس مع الصوت، ودايماً برّا أطول عمود
      for (let g = 0; g < 2; g++) { X.beginPath();
        for (let i = g; i < N; i += 2) { const a = (i + 0.5) / N * 6.2832 - Math.PI / 2, d = Math.abs(((i + 0.5) / N) * 2 - 1), v = lev(t - (1 - d) * span), len = 10 + H * v * (0.72 + 0.28 * h2(i, 107)), c = Math.cos(a), sn = Math.sin(a);
          X.moveTo(c * (R + 8), sn * (R + 8)); X.lineTo(c * (R + 8 + len), sn * (R + 8 + len)); }
        X.strokeStyle = g ? col2 : col; X.lineWidth = lw; X.stroke(); }
      if (o.core !== false) { const rr = R * (0.8 + 0.1 * now), I = o.img ? imgOf(ctx, o.img) : null; X.save();
        if (I) { X.beginPath(); X.arc(0, 0, rr, 0, 6.2832); X.clip(); X.shadowBlur = 0; const q = ratioOf(I), w = q > 1 ? rr * 2 : rr * 2 / q; X.drawImage(I, -w / 2, -w * q / 2, w, w * q); }
        else { const gr = X.createRadialGradient(-rr * 0.3, -rr * 0.35, rr * 0.05, 0, 0, rr); gr.addColorStop(0, mixc(col, '#FFFFFF', 0.3)); gr.addColorStop(0.6, col); gr.addColorStop(1, mixc(col, '#000000', 0.25)); X.fillStyle = gr; X.beginPath(); X.arc(0, 0, rr, 0, 6.2832); X.fill(); }
        X.restore(); }
    } else if (shape === 'bars') {
      const N = o.n || 33, W = o.w || 820, st = W / N, lw = st * 0.52, mid = (N - 1) / 2;
      for (let g = 0; g < 2; g++) { X.beginPath();
        for (let i = 0; i < N; i++) { const d = Math.abs(i - mid) / mid; if ((d < 0.34) !== !g) continue; const v = lev(t - d * span), hh = 6 + H * v * (0.6 + 0.4 * h2(i, 108)) * (1 - 0.35 * d * d), x = (i - mid) * st; X.moveTo(x, -hh); X.lineTo(x, hh); }
        X.strokeStyle = g ? col2 : col; X.lineWidth = lw; X.stroke(); }
    } else {
      const W = o.w || 820, N = 120, wave = (ph, sp2, amp) => { X.beginPath(); for (let i = 0; i <= N; i++) { const u = i / N * 2 - 1, d = Math.abs(u), v = lev(t - d * span), win = Math.pow(Math.cos(u * Math.PI / 2), 1.4), y = Math.sin(u * 9.5 + t * sp2 + ph) * H * amp * (0.04 + v) * win; i ? X.lineTo(u * W / 2, y) : X.moveTo(u * W / 2, y); } };
      X.save(); X.shadowBlur = 0; X.globalAlpha *= 0.4; X.strokeStyle = col2; X.lineWidth = 4; wave(2.1, -7, 0.62); X.stroke(); wave(4.4, 11, 0.4); X.stroke(); X.restore();
      X.strokeStyle = col; X.lineWidth = 9; wave(0, 9, 1); X.stroke();
    }
    X.restore();
  };

  /* 108 حروف ترسم الصورة — الصورة (أو فريم الفيديو) تنبني من حروف وأرقام صغيرة تتبدل طول الوقت: الفاتح حرف ثقيل والغامق حرف خفيف، فالصورة تبين من بعيد. بعدها تمر موجة وتنكشف الصورة الحقيقية خانة خانة.
     الطريقة: الصورة تتصغّر لبكسل واحد لكل خانة، والحروف مرتبة حسب ثقلها (يتقاس مرة) ومرسومة مرة بلوحة وحدة تنسخ منها كل خانة.
     o: {s, out, img (اسم بـctx.img أو صورة/كانفس) | draw:(Y)=>… (رسم حي — مثلاً فريم الفيديو: Y => MV.video(Y)، ينعاد كل فريم فالحروف تتحرك مع اللقطة),
         x=540, y=900, w=800, h (الافتراضي من نسبة الصورة، وللرسم الحي w×1.25), cell=22 (عرض الخانة — أصغر = تفاصيل أكثر), chars (الحروف المستخدمة — الافتراضي أرقام وحروف ورموز),
         at | key        ← ثانية «اكتمال» صورة الحروف (أو كلمة من كلامه). البناء يبدأ قبلها بـ(build + 0.3)
         build=1.1, reveal=0.5 (كم ثانية بعد at تبدأ الصورة الحقيقية — false = تبقى حروف), rdur=0.9 (زمن الانكشاف), flick=1 (سرعة تبدّل الحروف، 0 = ثابتة),
         color (الافتراضي كريمي على الغامق و P.ink على الفاتح، أو 'img' = كل حرف بلون مكانه بالصورة), hi=P.acc (لون الحرف وهو ينكتب ووهو ينكشف), invert}
     الأصوات (MV.cue): tick وهي تنكتب · air مع موجة الانكشاف. */
  FX.asciiReveal = (ctx, t, o) => {
    const { X, P, at } = ctx, s = +o.s || 0; if (t < s - 0.02) return;
    const out = o.out != null ? +o.out : null, ko = out != null ? at(t, out, out + 0.4, 'cubicIn') : 0; if (ko >= 1) return;
    const dark = lum(P.bg) < 115, build = o.build || 1.1, rdur = o.rdur || 0.9;
    if (!o._S) {
      const I = o.img ? imgOf(ctx, o.img) : null, w = o.w || 800, h = o.h || (I ? w * ratioOf(I) : w * 1.25), cols = Math.max(4, Math.round(w / (o.cell || 22))), rows = Math.max(3, Math.round(h / ((o.cell || 22) * 1.3))), cw = w / cols, ch = h / rows;
      const mk = (ww, hh) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(ww)); c.height = Math.max(1, Math.round(hh)); return c; };
      const CH = Array.from(new Set(Array.from(o.chars || '0123456789ABCDEFGHKMNPRSTWXZ#%&@$*+=<>/?:;.,-~^'))).filter(q => q.trim()), gw = Math.ceil(cw) * 2, gh = Math.ceil(ch) * 2, fnt = ctx.font('num', 700, gh * 0.8);
      const tmp = mk(gw, gh), Yt = tmp.getContext('2d', { willReadFrequently: true });
      const den = CH.map(g => { Yt.clearRect(0, 0, gw, gh); Yt.font = fnt; Yt.textAlign = 'center'; Yt.textBaseline = 'middle'; Yt.fillStyle = '#fff'; Yt.fillText(g, gw / 2, gh * 0.54); const D = Yt.getImageData(0, 0, gw, gh).data; let a = 0; for (let i = 3; i < D.length; i += 4) a += D[i]; return a; });
      const ord = CH.map((g, i) => i).sort((p, q) => den[p] - den[q]), G = ord.length, K = Math.max(1, Math.min(8, Math.floor(G / 2)));                    // من أخف حرف لأثقل حرف، مقسومين درجات
      const atlas = col => { const c = mk(gw * G, gh), Y = c.getContext('2d'); Y.font = fnt; Y.textAlign = 'center'; Y.textBaseline = 'middle'; Y.fillStyle = col; ord.forEach((gi, k) => Y.fillText(CH[gi], k * gw + gw / 2, gh * 0.54)); return c; };
      const colorMode = o.color === 'img', base = colorMode ? '#FFFFFF' : (o.color || (dark ? '#FFE9DA' : P.ink));
      const sm = mk(cols, rows), big = I ? mk(cols * 4, rows * 4) : null, T = whenOf(ctx, o, s);
      o._S = { I, w, h, cols, rows, cw, ch, gw, gh, G, K, A0: atlas(base), A1: atlas(o.hi || P.acc), colorMode, sm, big, D: null, dens: new Float32Array(cols * rows), T: T != null ? T : s + build + 0.3,
        L1: colorMode ? mk(w, h) : null, L2: null, mask: mk(cols, rows), mk };
    }
    const S = o._S, { I, w, h, cols, rows, cw, ch, gw, gh, G, K } = S, x0 = (o.x != null ? o.x : 540) - w / 2, y0 = (o.y != null ? o.y : 900) - h / 2, T0 = S.T - build - 0.3;
    if (t < T0 - 0.02) return;
    const REV = o.reveal !== false, tr = S.T + (typeof o.reveal === 'number' ? o.reveal : 0.5), full = REV && t >= tr + rdur + 0.3;
    const real = Y => { if (I) Y.drawImage(I, x0, y0, w, h); else if (o.draw) { Y.save(); Y.beginPath(); Y.rect(x0, y0, w, h); Y.clip(); o.draw(Y); Y.restore(); } };
    X.save(); X.globalAlpha *= 1 - ko;
    if (full) { real(X); X.restore(); return; }
    if (!S.D || !I) {                                                                       // عيّنة: بكسل لكل خانة (الصورة مرة وحدة، والرسم الحي كل فريم)
      const Ys = S.sm.getContext('2d', { willReadFrequently: true }); Ys.setTransform(1, 0, 0, 1, 0, 0); Ys.clearRect(0, 0, cols, rows);
      if (I) { const Yb = S.big.getContext('2d'); Yb.clearRect(0, 0, cols * 4, rows * 4); Yb.drawImage(I, 0, 0, cols * 4, rows * 4); Ys.imageSmoothingQuality = 'high'; Ys.drawImage(S.big, 0, 0, cols, rows); }
      else if (o.draw) { Ys.setTransform(cols / w, 0, 0, rows / h, -x0 * cols / w, -y0 * rows / h); o.draw(Ys); Ys.setTransform(1, 0, 0, 1, 0, 0); }
      const D = S.D = Ys.getImageData(0, 0, cols, rows).data, n = cols * rows, V = new Float32Array(n); let lo = 1, hi2 = 0;
      for (let c = 0; c < n; c++) { const a = D[c * 4 + 3] / 255; if (a < 0.2) { V[c] = -1; continue; } let v = (0.2126 * D[c * 4] + 0.7152 * D[c * 4 + 1] + 0.0722 * D[c * 4 + 2]) / 255; if (dark === !!o.invert) v = 1 - v; V[c] = v; if (v < lo) lo = v; if (v > hi2) hi2 = v; }
      const flat = hi2 - lo < 0.12;                                                           // صورة بلون واحد (شعار): الثقل من نقش هادي بدل الإضاءة
      for (let c = 0; c < n; c++) S.dens[c] = V[c] < 0 ? 0 : (flat ? 0.5 + 0.5 * vn((c % cols) * 0.33, (c / cols | 0) * 0.33) : 0.1 + 0.9 * (V[c] - lo) / (hi2 - lo)) * (D[c * 4 + 3] / 255);
    }
    const fl = o.flick != null ? o.flick : 1, revOn = REV && t >= tr - 0.15, Ym = revOn ? S.mask.getContext('2d') : null, MD = revOn ? Ym.createImageData(cols, rows) : null;
    const Yg = S.colorMode ? S.L1.getContext('2d') : X, gx0 = S.colorMode ? 0 : x0, gy0 = S.colorMode ? 0 : y0, hot = [];
    if (S.colorMode) { Yg.globalCompositeOperation = 'source-over'; Yg.globalAlpha = 1; Yg.clearRect(0, 0, w, h); }
    const A = X.globalAlpha;
    for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) { const c = r * cols + q, d = S.dens[c]; if (d <= 0.04) continue;
      const a = T0 + build * (0.72 * r / rows + 0.28 * h2(c, 11)); if (t < a) continue;
      const rc = REV ? tr + rdur * (0.8 * ((cols - 1 - q) / cols + r / rows) / 2 + 0.2 * h2(c, 37)) : 1e9;
      if (MD) MD.data[c * 4 + 3] = 255 * cl((t - rc) / 0.14);
      if (t >= rc + 0.16) continue;
      const scr = t < a + 0.28 || t >= rc - 0.12, hB = h2(c, 23);
      const gi = scr ? Math.floor(h2(c, Math.floor(t * 24) + 91) * G) : Math.min(G - 1, Math.floor(Math.min(K - 1, Math.floor(d * K)) * G / K + h2(c, Math.floor(t * (1.2 + 2.6 * hB) * fl + hB * 10) + 5) * G / K));
      const al = cl((t - a) / 0.2) * (t >= rc ? 1 - (t - rc) / 0.16 : 1) * (S.colorMode ? 0.45 + 0.55 * d : 0.12 + 0.88 * Math.pow(d, 1.25));
      if (scr) hot.push(gi, q, r, al); else { Yg.globalAlpha = (S.colorMode ? 1 : A) * al; Yg.drawImage(S.A0, gi * gw, 0, gw, gh, gx0 + q * cw, gy0 + r * ch, cw, ch); } }
    if (S.colorMode) { Yg.globalAlpha = 1; Yg.globalCompositeOperation = 'source-in'; Yg.imageSmoothingEnabled = false; Yg.drawImage(S.sm, 0, 0, w, h); Yg.globalCompositeOperation = 'source-over'; X.globalAlpha = A; X.drawImage(S.L1, x0, y0, w, h); }
    if (MD) { Ym.putImageData(MD, 0, 0); if (!S.L2) S.L2 = S.mk(w, h); const Y2 = S.L2.getContext('2d'); Y2.setTransform(1, 0, 0, 1, 0, 0); Y2.globalCompositeOperation = 'source-over'; Y2.clearRect(0, 0, w, h); Y2.translate(-x0, -y0); real(Y2); Y2.setTransform(1, 0, 0, 1, 0, 0);
      Y2.globalCompositeOperation = 'destination-in'; Y2.imageSmoothingEnabled = false; Y2.drawImage(S.mask, 0, 0, w, h); X.globalAlpha = A; X.drawImage(S.L2, x0, y0, w, h); }
    for (let i = 0; i < hot.length; i += 4) { X.globalAlpha = A * Math.min(1, hot[i + 3] + 0.25); X.drawImage(S.A1, hot[i] * gw, 0, gw, gh, x0 + hot[i + 1] * cw, y0 + hot[i + 2] * ch, cw, ch); }     // الحرف وهو ينكتب أو ينكشف: بلون التمييز فوق الكل
    X.restore();
    if (ctx.cue) { for (let k = 0; k < 5; k++) ctx.cue('tick', T0 + build * k / 5, { id: 'as' + k + '@' + s, g: 0.03 }); if (REV) ctx.cue('air', tr, { id: 'asr@' + s, d: 0.7, g: 0.025 }); }
  };

  /* 109 قطار الموت على كلمة — سكة قطار موت ثلاثية الأبعاد تمشي على حدود كلمة تكتبها (بخطك الحقيقي)، وراكبينها شخصيات صغيرة بعرباتها.
     الكاميرا درون سباق بلقطة وحدة: تلحق القطار فوق التلة (تصوير بطيء لحظة القمة)، تنزل وياه، تمشي جنب الركاب، وبعدها تصعد حلزوني لين تنكشف السكة كلها من فوق: كلمة.
     موشن بس (تحتاج ctx.stage3D) — بريل الكلام ما تشتغل. الحركة ترسم الإطار كله (سما وأرض)، فحطها أول شي بالمشهد وارسم كتابتك فوقها.
     o: {s, word='كلود' (عربي أو إنقليزي، كلمة أو كلمتين), family='display', weight=900,
         at | key        ← ثانية «القفلة» (الكلمة كاملة ومعدولة من فوق) أو كلمة من كلامه. الطيران يبدأ قبلها بـdur. بلا at ولا key = s + dur
         dur=10          ← طول الطيران كله بالثواني (أقل شي 6.8). الزيادة تروح لملاحقة القطار، والصعود ثابت 4.4 ث
         view='fpv' | 'top' (من فوق وبس، بلا طيران — للقطة سريعة أو لتبديل كلمات ورا بعض),
         riders=50, perTrain=5, rider='bot' | 'claude', color=P.acc (الراكب), cart=P.ink, rail=P.ink,
         hill=1 (ارتفاع التلال — 0 = سكة مسطحة), slowmo=true (تصوير بطيء عند القمة), roll=0 (لفّات كاملة وقت الصعود، 1 = لفة تقفل على الكلمة),
         scale=1 (حجم الكلمة بالعالم), shake=1, alpha=1}
     الوقت كله من t (بلا تراكم). أول نداء يبني السكة (ثانية تقريباً). كل o له مسرحه، فلا تسوي أكثر من 3 أو 4 كلمات بفيلم واحد.
     بعد القفلة الكاميرا واقفة فوق والقطارات تكمل تمشي — خل المشهد يكمل ثانيتين عشان الكلمة تنقرا. */
  const wcTrace = (ctx, str, fam, wt) => {
    const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    let fs = 480; const m = mk(8, 8).getContext('2d'); m.font = ctx.font(fam, wt, fs); const tw = m.measureText(str).width; if (tw > 5400) fs = Math.floor(fs * 5400 / tw);
    const W = Math.ceil(tw * fs / 480 + 280), H = Math.ceil(fs * 2.4), c = mk(W, H), x = c.getContext('2d', { willReadFrequently: true });
    x.font = ctx.font(fam, wt, fs); x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillStyle = '#000'; x.fillText(str, W / 2, H * 0.62);
    const d = x.getImageData(0, 0, W, H).data, on = (i, j) => i >= 0 && j >= 0 && i < W && j < H && d[(j * W + i) * 4 + 3] > 127;
    const out = new Map(), K = (a, b) => b * (W + 1) + a, add = (a, b, e, f) => { const k = K(a, b); if (!out.has(k)) out.set(k, []); out.get(k).push([e, f]); };
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (on(i, j)) {            // حدود كل حرف على شبكة زوايا البكسلات — الحرف دايماً على يمين الماشي
      if (!on(i, j - 1)) add(i, j, i + 1, j); if (!on(i + 1, j)) add(i + 1, j, i + 1, j + 1); if (!on(i, j + 1)) add(i + 1, j + 1, i, j + 1); if (!on(i - 1, j)) add(i, j + 1, i, j); }
    const loops = [];
    for (const [k0, arr] of out) while (arr.length) { const sx = k0 % (W + 1), sy = (k0 - sx) / (W + 1); let p = arr.pop(); const L = [[sx, sy]];
      while (p && !(p[0] === sx && p[1] === sy)) { L.push(p); const a = out.get(K(p[0], p[1])); p = a && a.pop(); }
      if (L.length > 60 * fs / 480) loops.push(L); }
    return { loops: loops.sort((a, b) => b.length - a.length), fs };
  };
  const wcBuild = (ctx, o) => {
    const THREE = ctx.THREE, V3 = THREE.Vector3, P = ctx.P, STEP = 0.25, Yv = new V3(0, 1, 0), dark = lum(P.bg) < 115, sm3 = k => { k = cl(k); return k * k * (3 - 2 * k); };
    const tr = wcTrace(ctx, String(o.word || 'كلود'), o.family || 'display', o.weight || 900), q = tr.fs / 480, sc = 0.059 / q * (o.scale || 1);
    if (!tr.loops.length) return { dead: true };
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; tr.loops.forEach(l => l.forEach(p => { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }));
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, RW = (x1 - x0) * sc / 2, RD = (y1 - y0) * sc / 2;
    const smooth = (pts, r, n) => { let A = pts; const m = A.length; for (let z = 0; z < n; z++) { const B = new Array(m); for (let i = 0; i < m; i++) { let ax = 0, ay = 0; for (let k = -r; k <= r; k++) { const p = A[(i + k + m * 8) % m]; ax += p[0]; ay += p[1]; } B[i] = [ax / (2 * r + 1), ay / (2 * r + 1)]; } A = B; } return A; };
    const resamp = (pts, step) => { const m = pts.length, cum = [0]; for (let i = 0; i < m; i++) { const a = pts[i], b = pts[(i + 1) % m]; cum.push(cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
      const L = cum[m], k = Math.max(8, Math.round(L / step)), R = []; let j = 0; for (let e = 0; e < k; e++) { const d = e * L / k; while (cum[j + 1] < d) j++; const a = pts[j], b = pts[(j + 1) % m], f = (d - cum[j]) / (cum[j + 1] - cum[j] || 1); R.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]); } return R; };
    const loops = tr.loops.map(l => { const big = l.length > 700 * q, pl = resamp(smooth(l, big ? Math.max(3, Math.round(14 * q)) : Math.max(2, Math.round(5 * q)), 3).map(p => [(p[0] - cx) * sc, (p[1] - cy) * sc]), STEP);
      let ar = 0; for (let i = 0; i < pl.length; i++) { const a = pl[i], b = pl[(i + 1) % pl.length]; ar += a[0] * b[1] - b[0] * a[1]; }
      return { pl, n: pl.length, L: pl.length * STEP, outer: ar > 0 }; }).filter(l => l.L > 3);
    const main = loops.filter(l => l.outer).sort((a, b) => b.L - a.L)[0] || loops[0]; main.main = true;
    /* نقطة الفراق (الدرون يترك القطار ويصعد): على الحافة الجنوبية والقطار ماشي غرب، شرق الوسط — والتلة الكبيرة قبلها بـ45 وحدة */
    let iD = 0, best = -1e9; for (let i = 0; i < main.n; i++) { const a = main.pl[(i - 2 + main.n) % main.n], b = main.pl[(i + 2) % main.n], tx = (b[0] - a[0]) / Math.hypot(b[0] - a[0], b[1] - a[1] || 1e-6), p = main.pl[i];
      const v = (tx < -0.6 ? 0 : -60) + p[1] - 0.5 * Math.abs(p[0] - 0.75 * RW); if (v > best) { best = v; iD = i; } }
    const iH = ((iD - Math.round(Math.min(45, main.L * 0.4) / STEP)) % main.n + main.n) % main.n, hk = o.hill != null ? +o.hill : 1;
    const hgt = (lp, i) => { const u = i / lp.n, k1 = Math.max(lp.main ? 1 : 2, Math.round(lp.L / 53)), k2 = Math.max(2 * k1 + 1, Math.round(lp.L / 24)), T = 6.2832;
      if (lp.main) { let du = Math.abs(i - iH); du = Math.min(du, lp.n - du) * STEP; return 0.5 + hk * (2.9 + 1.9 * Math.sin(T * k1 * u + 0.6) + Math.sin(T * k2 * u + 2.1) + 8.5 * Math.exp(-Math.pow(du / 6.4, 2))); }
      return lp.L >= 40 ? 0.6 + hk * (2.4 + 1.7 * Math.sin(T * k1 * u + 1) + 0.7 * Math.sin(T * k2 * u)) : 1.3; };
    const GR = 9, V0 = 5.5;
    loops.forEach(lp => { const n = lp.n; lp.P = lp.pl.map((p, i) => new V3(p[0], hgt(lp, i), p[1])); lp.T = []; lp.B = []; lp.N = []; let hm = 0;
      for (let i = 0; i < n; i++) { const t = lp.P[(i + 1) % n].clone().sub(lp.P[(i - 1 + n) % n]).normalize(), b = t.clone().cross(Yv).normalize(); lp.T.push(t); lp.B.push(b); lp.N.push(b.clone().cross(t).normalize()); if (lp.P[i].y > hm) hm = lp.P[i].y; }
      const cum = new Float64Array(n + 1); for (let i = 0; i < n; i++) cum[i + 1] = cum[i] + STEP / Math.sqrt(V0 * V0 + 2 * GR * (hm - (lp.P[i].y + lp.P[(i + 1) % n].y) / 2)); lp.cum = cum; lp.per = cum[n]; });
    const at = (lp, d) => { const f = (((d / STEP) % lp.n) + lp.n) % lp.n, i = Math.floor(f), j = (i + 1) % lp.n, k = f - i; return { p: lp.P[i].clone().lerp(lp.P[j], k), t: lp.T[i].clone().lerp(lp.T[j], k).normalize(), b: lp.B[i].clone().lerp(lp.B[j], k).normalize(), n: lp.N[i].clone().lerp(lp.N[j], k).normalize() }; };
    const sAt = (lp, tm) => { const c = lp.cum; let u = ((tm % lp.per) + lp.per) % lp.per, a = 0, b = lp.n; while (b - a > 1) { const m = (a + b) >> 1; if (c[m] <= u) a = m; else b = m; } return (a + (u - c[a]) / (c[a + 1] - c[a])) * STEP; };
    const tAt = (lp, d) => { const f = (((d / STEP) % lp.n) + lp.n) % lp.n, i = Math.floor(f); return lp.cum[i] + (f - i) * (lp.cum[i + 1] - lp.cum[i]); };
    /* التوقيت: ملاحقة A ثانية ثم صعود CL — والتصوير البطيء عند القمة ياكل 2*KW من زمن العالم */
    const dur = Math.max(6.8, +o.dur || 10), CL = 4.4, KW = 0.168; let slow = o.slowmo !== false && hk > 0.3, A = 0, off = 0, tc = 0;
    for (let z = 0; z < 2; z++) { A = Math.max(2.2, dur - (slow ? 2 * KW : 0) - CL); off = tAt(main, iD * STEP + 2.4) - A;
      const dt = (((tAt(main, iD * STEP + 2.4) - tAt(main, iH * STEP + 2.4)) % main.per) + main.per) % main.per; tc = A - dt; if (slow && !(tc > 0.6 && tc < A - 1.4)) slow = false; else break; }
    const erf = x => { const g = x < 0 ? -1 : 1; x = Math.abs(x); const k = 1 / (1 + 0.3275911 * x); return g * (1 - (((((1.061405429 * k - 1.453152027) * k) + 1.421413741) * k - 0.284496736) * k + 0.254829592) * k * Math.exp(-x * x)); };
    const lc = tc + KW, warp = slow ? (lt => lt - KW * (erf((lt - lc) / 0.38) + erf(lc / 0.38))) : (lt => lt);
    /* المسرح */
    const st = ctx.stage3D({ fov: 96, near: 0.12, far: 9000, camera: [0, 30, 60], background: null, env: 'room', tone: 'neutral' });
    st.renderer.shadowMap.enabled = true; st.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const sun = new THREE.DirectionalLight(0xfff4e6, 1.9); sun.position.set(28, 70, 34); sun.castShadow = true;
    Object.assign(sun.shadow.camera, { left: -RW - 22, right: RW + 22, top: RD + 28, bottom: -RD - 28, near: 1, far: 220 }); sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
    st.add(sun); st.add(sun.target); st.add(new THREE.AmbientLight(0xffffff, 0.42));
    const C = c => new THREE.Color(c), rail = o.rail || P.ink, card = P.card || '#FFFFFF';
    const cGround = dark ? mixc(P.bg, P.ink, 0.04) : mixc(P.bg, P.mut || P.ink, 0.05), cHor = dark ? mixc(P.bg, P.ink, 0.1) : mixc(P.bg, card, 0.35), cZen = dark ? mixc(P.bg, '#000000', 0.4) : mixc(P.bg, card, 0.85);
    const fog = new THREE.Fog(C(cHor), 55, 190);
    const mRail = new THREE.MeshStandardMaterial({ color: C(rail), roughness: 0.55, metalness: 0.2, envMapIntensity: 0.4 }), mTie = new THREE.MeshStandardMaterial({ color: C(mixc(rail, P.bg, 0.22)), roughness: 0.9, envMapIntensity: 0.2 }), mPil = new THREE.MeshStandardMaterial({ color: C(mixc(P.bg, P.ink, dark ? 0.4 : 0.25)), roughness: 0.95, envMapIntensity: 0.15 });
    const tube = (pts, r) => { const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), pts.length, r, 6, true), mRail); m.castShadow = true; st.add(m); };
    let nTie = 0, nPil = 0; loops.forEach(lp => { nTie += Math.ceil(lp.n / 3); nPil += Math.ceil(lp.n / 14); });
    const ties = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.07, 0.14), mTie, nTie), pils = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.13, 0.16, 1, 8), mPil, nPil);
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S3 = new V3(), v = new V3(); let ti = 0, pi = 0;
    loops.forEach(lp => { const g = lp.L >= 40 ? 0.8 : 0.5;
      tube(lp.P.map((p, i) => p.clone().addScaledVector(lp.B[i], g / 2)), 0.075); tube(lp.P.map((p, i) => p.clone().addScaledVector(lp.B[i], -g / 2)), 0.075); tube(lp.P.map((p, i) => p.clone().addScaledVector(lp.N[i], -0.3)), 0.15);
      for (let i = 0; i < lp.n; i += 3) { M.makeBasis(lp.B[i], lp.N[i], lp.T[i]); M.scale(S3.set(g + 0.25, 1, 1)); M.setPosition(v.copy(lp.P[i]).addScaledVector(lp.N[i], -0.07)); ties.setMatrixAt(ti++, M); }
      for (let i = 0; i < lp.n; i += 14) { const h = Math.max(0.1, lp.P[i].y - 0.4); M.compose(v.set(lp.P[i].x, h / 2, lp.P[i].z), Q.identity(), S3.set(1, h, 1)); pils.setMatrixAt(pi++, M); } });
    ties.count = ti; pils.count = pi; [ties, pils].forEach(m => { m.castShadow = true; m.frustumCulled = false; st.add(m); });
    const base = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), new THREE.MeshBasicMaterial({ color: C(cGround) })); base.rotation.x = -Math.PI / 2; base.position.y = -0.04; st.add(base);
    const pc = document.createElement('canvas'); pc.width = pc.height = 256; const pg = pc.getContext('2d'); pg.strokeStyle = mixc(P.bg, P.mut || P.ink, dark ? 0.3 : 0.42); pg.lineWidth = 7; pg.strokeRect(0, 0, 256, 256);
    const ptx = new THREE.CanvasTexture(pc); ptx.wrapS = ptx.wrapT = THREE.RepeatWrapping; ptx.repeat.set(400, 400); ptx.anisotropy = 16; ptx.colorSpace = THREE.SRGBColorSpace;
    const pave = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), new THREE.MeshBasicMaterial({ map: ptx, transparent: true, depthWrite: false })); pave.rotation.x = -Math.PI / 2; pave.position.y = -0.02; st.add(pave);
    const sg = new THREE.SphereGeometry(3400, 32, 24), col = [], ps = sg.attributes.position, c0 = C(cHor), c1 = C(cZen), ck = new THREE.Color();
    for (let i = 0; i < ps.count; i++) { ck.copy(c0).lerp(c1, Math.pow(cl(ps.getY(i) / 3400 / 0.55), 0.7)); col.push(ck.r, ck.g, ck.b); }
    sg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const sky = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })); sky.frustumCulled = false; st.add(sky);
    const gnd = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), new THREE.ShadowMaterial({ opacity: 0.22 })); gnd.rotation.x = -Math.PI / 2; gnd.receiveShadow = true; st.add(gnd);
    /* ساحة بشكل الكلمة: كل حلقة برّانية شكل، وكل فتحة (عين الواو، الميم…) خرم بالشكل اللي يحتويها */
    const inside = (pl, x, y) => { let c = false; for (let i = 0, j = pl.length - 1; i < pl.length; j = i++) { const a = pl[i], b = pl[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
    const outs = loops.filter(l => l.outer), shp = outs.map(l => new THREE.Shape(l.pl.map(p => new THREE.Vector2(p[0], -p[1]))));
    loops.filter(l => !l.outer).forEach(h => { const k = outs.findIndex(l => inside(l.pl, h.pl[0][0], h.pl[0][1])); if (k >= 0) shp[k].holes.push(new THREE.Path(h.pl.map(p => new THREE.Vector2(p[0], -p[1])))); });
    if (shp.length) { const plaza = new THREE.Mesh(new THREE.ShapeGeometry(shp), new THREE.MeshStandardMaterial({ color: C(mixc(P.bg, P.ink, dark ? 0.12 : 0.07)), roughness: 1, envMapIntensity: 0.1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); plaza.rotation.x = -Math.PI / 2; plaza.position.y = 0.03; plaza.receiveShadow = true; st.add(plaza); }
    /* القطارات: riders راكب بالضبط، موزعين على الحلقات الكبيرة بحسب طولها */
    const NR = Math.max(1, Math.round(o.riders != null ? +o.riders : 50)), PT = Math.max(1, Math.round(o.perTrain || 5)), nT = Math.ceil(NR / PT);
    const big = [main].concat(loops.filter(l => l.outer && !l.main && l.L >= 40).sort((a, b) => b.L - a.L)).slice(0, nT), tot = big.reduce((a, l) => a + l.L, 0); let left = nT;
    for (let i = big.length - 1; i >= 1; i--) { big[i].k = Math.max(1, Math.min(left - i, Math.round(nT * big[i].L / tot))); left -= big[i].k; } main.k = left;
    const carts = []; big.forEach(l => { for (let a = 0; a < l.k; a++) for (let c = 0; c < PT && carts.length < NR; c++) carts.push({ l, off: (l.main ? off : 0) + a * l.per / l.k, c }); });
    for (let a = 0; carts.length < NR; a++) carts.push({ l: main, off: off + (a + 0.5) * main.per / Math.max(1, main.k), c: carts.length % PT });
    const NC = carts.length, rc = o.color || P.acc;
    const cm = new THREE.InstancedMesh(new ctx.RoundedBoxGeometry(0.98, 0.42, 1.04, 3, 0.09), new THREE.MeshStandardMaterial({ color: C(o.cart || P.ink), roughness: 0.7, envMapIntensity: 0.3 }), NC);
    const U = 0.9 / 8, parts = [], eyes = [], box = (a, b, r0, r1, dz, zc = 0) => { const g = new THREE.BoxGeometry((b - a + 1) * 0.5 * U, (r1 - r0 + 1) * U, dz); g.translate(((a + b + 1) * 0.25 - 4.5) * U, (5 - (r0 + r1 + 1) / 2) * U, zc); return g; };
    if (o.rider === 'claude') { parts.push(box(3, 14, 0, 3, 0.5), box(1, 2, 2, 2, 0.24), box(15, 16, 2, 2, 0.24)); [4, 6, 11, 13].forEach(x => parts.push(box(x, x, 4, 4, 0.14, 0.15), box(x, x, 4, 4, 0.14, -0.15))); eyes.push(box(5, 5, 1, 1, 0.02, 0.26), box(12, 12, 1, 1, 0.02, 0.26)); }
    else { parts.push(box(4, 13, 0, 4, 0.46)); eyes.push(box(6, 7, 1, 2, 0.02, 0.24), box(10, 11, 1, 2, 0.02, 0.24)); }
    const bm = new THREE.InstancedMesh(ctx.BufferGeometryUtils.mergeGeometries(parts), new THREE.MeshStandardMaterial({ color: C(rc), roughness: 0.85, envMapIntensity: 0.35 }), NC);
    const rr = rgb(rc), ey = new THREE.InstancedMesh(ctx.BufferGeometryUtils.mergeGeometries(eyes), new THREE.MeshBasicMaterial({ color: C(0.2126 * rr[0] + 0.7152 * rr[1] + 0.0722 * rr[2] > 120 ? '#1B1A17' : '#FFFFFF') }), NC);
    [cm, bm, ey].forEach(m => { m.frustumCulled = false; m.castShadow = true; st.add(m); }); ey.castShadow = false;
    /* مسار الدرون: نقاط بزمنها وبينها منحنى ناعم. ملاحقة (نسبة للقطار البطل، دايماً على جهة الحرف من السكة) ثم صعود حلزوني حول الكلمة */
    const kfv = (x, ks) => { const K2 = []; ks.forEach(k => { if (!K2.length || k[0] > K2[K2.length - 1][0]) K2.push(k); }); if (x <= K2[0][0]) return K2[0][1]; for (let i = 1; i < K2.length; i++) if (x <= K2[i][0]) return lerp(K2[i - 1][1], K2[i][1], sm3((x - K2[i - 1][0]) / (K2[i][0] - K2[i - 1][0]))); return K2[K2.length - 1][1]; };
    const HT = Math.max(40, RW / 0.2623 * 1.224, RD / 0.4663 * 2.3), hero = tau => sAt(main, tau + off);
    const rel = tau => { const r = A - tau, back = kfv(r, [[0, 0.4], [0.3, 1.0], [0.7, 2.0], [1.1, 3.4], [1.5, 4.6], [2.2, 5.6], [3.5, 6.2], [A, 7.2], [A + 0.5, 8.2]]), side = kfv(r, [[0, 1.9], [1.5, 1.9], [2.6, 1.0], [3.6, 0.5], [A + 0.5, 0.2]]), up = kfv(r, [[0, 1.5], [1.1, 1.5], [1.5, 1.7], [1.9, 2.2], [3.0, 2.4], [A + 0.5, 2.7]]);
      const f = at(main, hero(tau) - 2.4 - back); return f.p.addScaledVector(f.b, side).addScaledVector(Yv, up + 0.22 * Math.max(0, f.p.y - 4)); };
    const WP = [[-0.5, rel(-0.5)]], nA = Math.max(2, Math.round(A / 0.4)); for (let i = 0; i <= nA; i++) WP.push([A * i / nA, rel(A * i / nA)]);
    const PD = WP[WP.length - 1][1], tD = at(main, hero(A) - 0.8).t.clone().setY(0).normalize(), Qp = PD.clone().addScaledVector(tD, 9.5).setY(PD.y + 5.2);
    WP.push([A + 0.3, PD.clone().addScaledVector(tD, 4.5).setY(PD.y + 1.6)], [A + 0.6, Qp]);
    const th1 = Math.atan2(Qp.z, Qp.x), r1 = Math.hypot(Qp.x, Qp.z), dir = (Qp.x * tD.z - Qp.z * tD.x) >= 0 ? 1 : -1, Rout = Math.max(r1, 0.6 * RW + 8);
    for (let g = 1.0; g < CL - 0.05; g += 0.4) { const k = (g - 0.6) / (CL - 0.6), th = th1 + dir * 0.95 * Math.PI * (1 - Math.pow(1 - k, 1.6)), r = lerp(r1, Rout, sm3(k / 0.3)) * (1 - sm3((k - 0.3) / 0.7)); WP.push([A + g, new V3(r * Math.cos(th), lerp(Qp.y, HT, Math.pow(k, 1.5)), r * Math.sin(th))]); }
    WP.push([A + CL, new V3(0, HT * 1.007, 0)], [A + CL + 0.6, new V3(0, HT * 0.993, 0)], [A + CL + 1.6, new V3(0, HT, 0)], [A + CL + 4, new V3(0, HT * 0.996, 0)]);
    const TG = WP.map((w, i) => { if (i === WP.length - 1) return new V3(); const a = WP[Math.max(0, i - 1)], b = WP[Math.min(WP.length - 1, i + 1)]; return b[1].clone().sub(a[1]).multiplyScalar(1 / (b[0] - a[0])); });
    const pos = (tau, out) => { const n = WP.length; if (tau <= WP[0][0]) return out.copy(WP[0][1]); if (tau >= WP[n - 1][0]) return out.copy(WP[n - 1][1]); let i = 0; while (WP[i + 1][0] < tau) i++;
      const dt = WP[i + 1][0] - WP[i][0], e = (tau - WP[i][0]) / dt, e2 = e * e, e3 = e2 * e; return out.set(0, 0, 0).addScaledVector(WP[i][1], 2 * e3 - 3 * e2 + 1).addScaledVector(TG[i], (e3 - 2 * e2 + e) * dt).addScaledVector(WP[i + 1][1], -2 * e3 + 3 * e2).addScaledVector(TG[i + 1], (e3 - e2) * dt); };
    const qTop = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(new V3(0, 1, 0), new V3(0, 0, 0), new V3(0, 0, -1)));
    return { st, loops, main, carts, cm, bm, ey, at, sAt, hero, pos, warp, qTop, fog, sky, pave, gnd, A, CL, HT, dur, RW, RD, slow, M, v, xa: new V3(), p: new V3(), a: new V3(), b: new V3(), lp: new V3(), up: new V3(), m4: new THREE.Matrix4(), q: new THREE.Quaternion(), qs: new THREE.Quaternion(), e: new THREE.Euler(), z: new V3(0, 0, 1), o3: new V3(0, 0.7, 0) };
  };
  FX.wordCoaster = (ctx, t, o) => {
    const s = +o.s || 0; if (t < s - 0.02 || !ctx.stage3D || !ctx.THREE) return;
    if (!o._W) o._W = wcBuild(ctx, o); const W = o._W; if (W.dead) return;
    const X = ctx.X, E = ctx.E, st = W.st, cam = st.camera, M = W.M, v = W.v, sm3 = k => { k = cl(k); return k * k * (3 - 2 * k); };
    const T = whenOf(ctx, o, s), t0 = (T != null ? T : s + W.dur) - W.dur, top = o.view === 'top', lt = top ? t - s : t - t0, tau = top ? lt : W.warp(lt), A = W.A, sg = tau - A;
    W.carts.forEach((c, i) => { const f = W.at(c.l, W.sAt(c.l, tau + c.off) - c.c * 1.2);
      M.makeBasis(W.xa.copy(f.b).negate(), f.n, f.t); M.setPosition(v.copy(f.p).addScaledVector(f.n, 0.3)); W.cm.setMatrixAt(i, M); M.setPosition(v.copy(f.p).addScaledVector(f.n, 0.5)); W.bm.setMatrixAt(i, M); W.ey.setMatrixAt(i, M); });
    [W.cm, W.bm, W.ey].forEach(m => m.instanceMatrix.needsUpdate = true);
    const p = W.p, a = W.a, b = W.b, lp = W.lp; let kTop = 1;
    if (top) { p.set(0, W.HT, 0); W.q.copy(W.qTop); }
    else {
      W.pos(tau, p); const h2 = 0.2; W.pos(tau + h2, a).add(W.pos(tau - h2, b)).addScaledVector(p, -2).multiplyScalar(1 / (h2 * h2));                          // التسارع ← ميلان الدرون باللفة
      const sp = W.pos(tau + 0.05, b).distanceTo(W.pos(tau - 0.05, lp)) / 0.1;
      W.pos(tau + 0.42, lp); if (lp.distanceTo(p) < 0.5) lp.copy(p).add(b.set(0, -1, -0.01));
      const kd = sm3(sg / 0.4) * (1 - sm3((sg - 2.0) / 0.6)); if (kd > 0) lp.y = lerp(lp.y, p.y - 0.62 * Math.hypot(lp.x - p.x, lp.z - p.z), kd);
      const wH = sg <= 0 ? lerp(0.45, 1, sm3((-sg - 1.2) / 0.7)) : 0.45 * (1 - sm3(sg / 0.35)), wC = sm3((sg - 0.4) / 1.1);
      if (wH > 0) lp.lerp(W.at(W.main, W.hero(tau) - 1.6).p.add(W.o3), wH);
      a.y = 0; if (a.length() > 30) a.setLength(30); a.multiplyScalar(1 - wC); W.up.set(0, 26, 0).add(a).normalize();
      W.m4.lookAt(p, lp, W.up); W.q.setFromRotationMatrix(W.m4);
      if (wC > 0) { W.m4.lookAt(p, b.set(0, 0, 0), W.up); W.q.slerp(W.qs.setFromRotationMatrix(W.m4), wC); }
      kTop = E.sineInOut(cl((sg - (W.CL - 1.3)) / 1.25)); W.q.slerp(W.qTop, kTop);
      if (o.roll) { const kr = E.cubicInOut(cl((sg - 1.6) / (W.CL - 1.65))); if (kr > 0 && kr < 1) W.q.multiply(W.qs.setFromAxisAngle(W.z, -6.2832 * o.roll * kr)); }
      const nz = (f, ph) => Math.sin(tau * f + ph) + 0.6 * Math.sin(tau * f * 1.83 + ph * 2.3) + 0.4 * Math.sin(tau * f * 3.1 + ph * 0.7);
      const sh = (o.shake != null ? +o.shake : 1) * (0.25 + 0.75 * Math.min(1, sp / 18)) * (1 - 0.6 * kTop) * Math.PI / 180;
      if (sh > 0) W.q.multiply(W.qs.setFromEuler(W.e.set(0.22 * sh * nz(9.1, 1) + 0.5 * sh * nz(1.3, 4), 0.2 * sh * nz(7.7, 2) + 0.5 * sh * nz(1.1, 5), 0.38 * sh * nz(8.3, 3) + 0.9 * sh * nz(0.9, 6))));
    }
    cam.position.copy(p); cam.quaternion.copy(W.q); const alt = p.y;
    cam.fov = top ? 50 : lerp(96, 50, E.sineInOut(cl((sg - 2.0) / (W.CL - 2.15)))); cam.near = Math.max(0.12, Math.min(20, (alt - 12) * 0.15)); cam.far = 9000; cam.updateProjectionMatrix();
    st.scene.fog = W.fog; W.fog.near = 55 + alt * 3; W.fog.far = 190 + alt * 9; W.sky.position.copy(p);
    W.pave.material.opacity = cl(1 - (alt - 12) / 45); W.gnd.material.opacity = lerp(0.22, 0.11, cl((alt - 30) / 80));
    st.draw(X, o.alpha != null ? { alpha: +o.alpha } : {});
  };
  /* معلومات للكاتب: كم ثانية بين بداية الطيران والقفلة، ووين تبدأ مرحلة الصعود — تنفع لتوقيت الكتابة والأصوات */
  FX.wordCoaster.info = (ctx, o) => { if (!o._W) o._W = wcBuild(ctx, o); const W = o._W; return W.dead ? null : { dur: W.dur, chase: W.A + (W.slow ? 0.336 : 0), climb: W.CL, height: W.HT, width: W.RW * 2, riders: W.carts.length, loops: W.loops.length }; };

  /* ══ أدوات 6.11 — مبادئ ديزني · عمق الميدان · فيزياء Rapier (أدوات عامة يناديها أي مشهد، مو حركات مرقّمة) ══ */

  /* ── مبادئ ديزني الـ12 كقواعد توقيت وإيزنق — FX.D (ومحرّك الموشن يعطيها ctx.D، ومنحنياتها بأسماء ctx.at/kf: 'enter' 'exit' 'move' 'settle' …)
     الأرقام من جداول motion-design-skill (LottieFiles، MIT) محوّلة لدوال حتمية بالزمن — الشرح: references/moves.md §3ع.
     D.move(t,{at,dur,antic,over,feel}) تمهيد ← حركة ← تجاوز ← رجوع (قيمة 0..1) · D.squash(t,{at,amount}) ضغط ومط بحجم ثابت
     D.lag(t,i,{lag}) متابعة وتداخل · D.arc(a,b,k,bend) أقواس · D.secondary(t,at,o) حركة ثانوية · D.stagger(i,n,o) تتابع بميزانية
     D.stage(t,{at,hero}) تقديم البطل · D.dur(kind,{feel,dist,exit}) التوقيت · D.feel(name) الشخصية والمبالغة · D.spring(name) نوابض جاهزة */
  const bz = (x1, y1, x2, y2) => {   // cubic-bezier حتمي (نيوتن + تنصيف)
    const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx, cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
    const sx = u => ((ax * u + bx) * u + cx) * u, sy = u => ((ay * u + by) * u + cy) * u, dx = u => (3 * ax * u + 2 * bx) * u + cx;
    return k => { k = cl(k); if (k === 0 || k === 1) return k; let u = k;
      for (let i = 0; i < 6; i++) { const e = sx(u) - k, d = dx(u); if (Math.abs(e) < 1e-6) return sy(u); if (Math.abs(d) < 1e-6) break; u -= e / d; }
      let a = 0, b = 1; u = k; for (let i = 0; i < 30; i++) { const v = sx(u); if (Math.abs(v - k) < 1e-6) break; if (v < k) a = u; else b = u; u = (a + b) / 2; } return sy(u); };
  };
  const springOf = (k, c, m = 1) => { const w0 = Math.sqrt(k / m), z = c / (2 * Math.sqrt(k * m));
    return s => { if (s <= 0) return 0; if (z < 1) { const wd = w0 * Math.sqrt(1 - z * z); return 1 - Math.exp(-z * w0 * s) * (Math.cos(wd * s) + (z * w0 / wd) * Math.sin(wd * s)); } return 1 - Math.exp(-w0 * s) * (1 + w0 * s); }; };
  const D = FX.D = {};
  // 6 تسهيل دخول/خروج: الدخول يبطّئ آخره، الخروج يسرع آخره، الحركة بالشاشة الاثنين، والدوران/التقدم بس خطّي
  D.curves = { enter: bz(0.05, 0.7, 0.1, 1), exit: bz(0.3, 0, 1, 1), move: bz(0.2, 0, 0, 1), settle: bz(0.32, 0.72, 0, 1), ambient: k => -(Math.cos(Math.PI * cl(k)) - 1) / 2,
    ios: bz(0.25, 0.1, 0.25, 1), bounce: bz(0.175, 0.885, 0.32, 1.275), elastic: bz(0.68, -0.55, 0.265, 1.55) };
  // 10 المبالغة + 9 التوقيت حسب الشخصية: dur = الأساس (ث) · over = التجاوز · antic = التمهيد · squash · stagger (ث) · exag = مبالغة الدوران والحجم
  D.FEELS = {
    playful: { dur: 0.25, over: 0.18, antic: 0.15, squash: 0.2, stagger: 0.05, exag: 0.2 },
    energetic: { dur: 0.18, over: 0.22, antic: 0.12, squash: 0.25, stagger: 0.035, exag: 0.25 },
    corporate: { dur: 0.3, over: 0.04, antic: 0.05, squash: 0, stagger: 0.06, exag: 0.03 },
    premium: { dur: 0.5, over: 0, antic: 0, squash: 0, stagger: 0.08, exag: 0 },
    calm: { dur: 0.6, over: 0.03, antic: 0.08, squash: 0, stagger: 0.1, exag: 0.03 },
  };
  D.feel = (name) => Object.assign({ name: name || 'playful' }, D.FEELS[name] || D.FEELS.playful);
  // 9 التوقيت: نوع العنصر × مسافته (100 بكسل = ×1، الشاشة كلها ≈ ×1.9) · الخروج 70% من الدخول
  D.KIND = { micro: 0.1, button: 0.15, icon: 0.2, card: 0.28, modal: 0.35, page: 0.5, reveal: 0.9, heavy: 0.6, light: 0.18, urgent: 0.15, sad: 0.7 };
  D.dur = (kind = 'card', o = {}) => {
    const f = o.feel ? D.feel(o.feel) : null, base = D.KIND[kind] != null ? D.KIND[kind] : (+kind || 0.3), d = o.dist;
    const sc = d == null ? 1 : d <= 50 ? 0.8 : d <= 100 ? lerp(0.8, 1, (d - 50) / 50) : d <= 200 ? lerp(1, 1.3, (d - 100) / 100) : d <= 400 ? lerp(1.3, 1.6, (d - 200) / 200) : Math.min(1.95, lerp(1.6, 1.9, (d - 400) / 800));
    return base * sc * (f ? f.dur / 0.25 : 1) * (o.exit ? 0.7 : 1);
  };
  // 2 تمهيد (رجعة صغيرة عكس الاتجاه 100–200 ملي ث) + 6 دخول ناعم + 10 تجاوز ثم 5 رجوع للهدف. يرجّع رقم: 0 قبل، 1 بعد، وبالطريق ممكن <0 (التمهيد) و>1 (التجاوز)
  D.move = (t, o = {}) => {
    const f = D.feel(o.feel), at = o.at || 0, du = o.dur != null ? o.dur : D.dur(o.kind || 'card', { feel: f.name, dist: o.dist });
    const an = pick(o, 'antic', f.antic), ad = pick(o, 'anticDur', cl(du * 0.45, 0.1, 0.2)), ov = pick(o, 'over', f.over), cv = D.curves[o.ease] || o.ease || D.curves.enter;
    if (t <= at - ad || (an <= 0 && t <= at)) return 0;
    if (t < at) return -an * D.curves.ambient(pr(t, at - ad, at));
    const u = (t - at) / du, peak = ov > 0 ? 0.62 : 1;
    if (u >= 1) return 1;
    if (u < peak) return lerp(-an, 1 + ov, cv(u / peak));
    return lerp(1 + ov, 1, D.curves.ambient((u - peak) / (1 - peak)));
  };
  D.lerp = (a, b, t, o) => { const k = D.move(t, o); return Array.isArray(a) ? a.map((v, i) => lerp(v, b[i], k)) : lerp(a, b, k); };
  // 1 ضغط ومط بحجم ثابت (sx·sy = 1): مط قبل الضربة، ضغط 3 فريمات، ورجوع برجفة خفيفة 4–8 فريمات. o: {at, amount=.2, pre=.12, axis:'y'|'x'}
  D.squash = (t, o = {}) => {
    const at = o.at || 0, A = pick(o, 'amount', 0.2), pre = pick(o, 'pre', 0.12); let s = 1;
    if (t > at - pre && t < at) s = 1 + A * 0.6 * Math.pow(pr(t, at - pre, at), 2);
    else if (t >= at && t < at + 0.05) s = lerp(1 + A * 0.6, 1 - A, 1 - Math.pow(1 - pr(t, at, at + 0.05), 3));
    else if (t >= at + 0.05) { const u = t - at - 0.05; s = 1 - A * Math.exp(-u * 16) * Math.cos(u * 34); if (u > 0.6) s = 1; }
    return o.axis === 'x' ? { sx: s, sy: 1 / s } : { sx: 1 / s, sy: s };
  };
  // ضغط ومط من السرعة: كل ما زادت السرعة يتمطّط باتجاهها (max عند vMax بكسل/ث). يرجّع {sx, sy, rot} — ارسم: rotate(rot) ثم scale(sx, sy) ثم rotate(-rot)
  D.stretch = (vx, vy, o = {}) => { const v = Math.hypot(vx, vy), A = pick(o, 'amount', 0.2) * cl(v / (o.vMax || 2400)), s = 1 + A; return { sx: s, sy: 1 / s, rot: Math.atan2(vy, vx) }; };
  // 5 متابعة وتداخل: الجزء i يتأخر lag (50–150 ملي ث) ورا اللي قبله — مرّر الوقت الراجع لأي دالة حركة
  D.lag = (t, i, o = {}) => t - i * pick(o, 'lag', 0.08);
  // 7 أقواس: نقطة على قوس بين a و b بإزاحة عمودية bend × المسافة (12% افتراضي) بدل الخط المستقيم
  D.arc = (a, b, k, bend = 0.12) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, h = 4 * k * (1 - k) * bend * L;
    return [lerp(a[0], b[0], k) - dy / L * h, lerp(a[1], b[1], k) + dx / L * h]; };
  // 8 حركة ثانوية: 30–50% من قوة الأساسية، تتأخر 50–100 ملي ث، وبمنحنى غير — للظل والتموّج والصدى
  D.secondary = (t, at, o = {}) => pick(o, 'amp', 0.4) * D.curves[o.ease || 'settle'](pr(t, at + pick(o, 'delay', 0.07), at + pick(o, 'delay', 0.07) + pick(o, 'dur', 0.45)));
  // تتابع بميزانية: التأخير من بداية/نص/آخر/عنصر معيّن، والمجموع ما يعدّي budget (نص ثانية) مهما كثرت العناصر
  D.stagger = (i, n, o = {}) => {
    const from = o.from == null ? 'start' : o.from, c = from === 'center' ? (n - 1) / 2 : from === 'end' ? n - 1 : from === 'start' ? 0 : +from;
    const far = Math.max(c, n - 1 - c) || 1, step = Math.min(pick(o, 'step', D.feel(o.feel).stagger), pick(o, 'budget', 0.5) / far);
    return Math.abs(i - c) * step;
  };
  // 3 التقديم: اللي مو بطل يخفت لـ50% ويتغبّش 3 بكسل، والبطل يدخل بعدهم بـ150 ملي ث. يرجّع {alpha, blur, delay}
  D.stage = (t, o = {}) => { const k = D.curves.settle(pr(t, o.at || 0, (o.at || 0) + 0.4)); return o.hero ? { alpha: 1, blur: 0, delay: 0.15 } : { alpha: lerp(1, pick(o, 'dim', 0.5), k), blur: pick(o, 'soft', 3) * k, delay: 0 }; };
  // نوابض جاهزة (s = ثواني من البداية): stiff · standard · bouncy · wobbly · gentle · ios
  D.SPRINGS = { stiff: [420, 28], standard: [300, 21], bouncy: [200, 12], wobbly: [150, 7], gentle: [120, 22], ios: [300, 20] };
  D.spring = (name = 'standard') => { const p = Array.isArray(name) ? name : (D.SPRINGS[name] || D.SPRINGS.standard); return springOf(p[0], p[1], p[2] || 1); };
  // 4 مباشر ولا وضعيات: الواجهات والكلام وضعيات (keyframes)، والجزيئات والطبيعة مباشر (فيزياء/نويز) · 11 الرسم المتين: الحجم والدوران مع بعض والظل من نفس الضو · 12 الجاذبية: لا وقفة مفاجئة ولا كل شي بنفس التوقيت

  /* ── عمق الميدان: الشي البعيد يتغبّش والقريب حاد، والفوكس يتنقّل بين العناصر ──
     FX.depth(ctx, t, { layers:[{z, draw:(Y)=>{}, name}], focus, aperture=26, max=40, breathe=.018 })
       z = البعد عن الكاميرا (أي وحدة — مثلاً 0 قريب و1 بعيد). الطبقات تنرسم من البعيد للقريب.
       focus = رقم z، أو اسم طبقة، أو مفاتيح [[t,'title'],[t2,'phone','expoInOut']] (أسماء أو أرقام)، أو دالة t=>z
       aperture = بكسل غباش لكل وحدة بعد عن الفوكس · max = أقصى غباش · breathe = «تنفّس العدسة»: زوم خفيف مع سحب الفوكس
       الغباش يتحسب بنسخة مصغّرة فما يثقّل الرسم حتى بغباش 40. يرجّع {focus, blurOf(z)} */
  FX.depth = (ctx, t, o) => {
    const { X } = ctx, L = o.layers || [], byName = {}; L.forEach(l => { if (l.name) byName[l.name] = l.z; });
    const zOf = v => (typeof v === 'string' ? (byName[v] != null ? byName[v] : 0) : +v);
    const fv = o.focus, f = typeof fv === 'function' ? fv(t) : Array.isArray(fv) ? ctx.kf(t, fv.map(k => [k[0], zOf(k[1]), k[2] || 'sineInOut'])) : zOf(fv == null ? 0 : fv);
    const f0 = Array.isArray(fv) && fv.length ? zOf(fv[0][1]) : f, ap = pick(o, 'aperture', 26), mx = pick(o, 'max', 40), br = pick(o, 'breathe', 0.018);
    const blurOf = z => Math.min(mx, ap * Math.abs(z - f)), m = Math.abs(X.getTransform().a) || 1;
    const order = L.map((l, i) => [l, i]).sort((a, b) => b[0].z - a[0].z);
    order.forEach(([l, i]) => {
      const b = blurOf(l.z), A = offC(X, 'dof' + i), Y = A.Y; Y.save();
      if (br) zoomAt(Y, o.center || [540, 960], 1 + br * (f - f0));
      l.draw(Y); Y.restore();
      if (b * m < 0.5) return putC(X, A.c, l.alpha);
      const d = cl(b * m / 4, 1, 8), w = Math.max(1, Math.ceil(A.c.width / d)), h = Math.max(1, Math.ceil(A.c.height / d));
      const me = FX['_dofS' + i] || (FX['_dofS' + i] = { c: document.createElement('canvas') }), s = me.c; if (s.width !== w || s.height !== h) { s.width = w; s.height = h; }
      const Z = s.getContext('2d'); Z.setTransform(1, 0, 0, 1, 0, 0); Z.clearRect(0, 0, w, h); Z.filter = `blur(${(b * m / d).toFixed(2)}px)`; Z.imageSmoothingQuality = 'high'; Z.drawImage(A.c, 0, 0, w, h); Z.filter = 'none';
      X.save(); X.setTransform(1, 0, 0, 1, 0, 0); if (l.alpha != null) X.globalAlpha *= l.alpha; X.imageSmoothingQuality = 'high'; X.drawImage(s, 0, 0, w, h, 0, 0, A.c.width, A.c.height); X.restore();
    });
    return { focus: f, blurOf };
  };

  /* ── فيزياء حقيقية بـRapier (motion/vendor/rapier، Apache-2.0) ──
     ⛔ حتمية: المحاكاة كلها تنحسب مرة وحدة بـsetup بخطوة ثابتة (1/120 ث) من الصفر، والفريم t يقرا الحالة المحفوظة بس —
        فنفس الفريم يطلع نفسه بكل رسم، ولو انرسمت الفريمات بأي ترتيب أو بعدة صفحات. لا تستدعي world.step بـdraw أبداً.
     بـsetup:  this.ph = await ctx.FX.physics(ctx, { dur, gravity:[0,2600], floor:1560, walls:[70,1010], bodies:[…], statics:[…] })
     body: {type:'box'|'ball'|'word', x, y, w, h | r | text,size,family,weight, angle, vx, vy, spin, at (وقت الدخول بثواني المشهد),
            restitution=.25, friction=.6, density=1, upright (ما يدور — للكلمة اللي لازم تنقرا), color, fill (كبسولة ورا الكلمة), squash (ضغط ومط ديزني عند كل ضربة، مثلاً .14), draw:(X,b,pose)=>{}}
     static: {type:'box', x,y,w,h,angle} أو {type:'segment', a:[x,y], b:[x,y]}  (بكسل التصميم، والمركز x,y)
     بـdraw:   this.ph.draw(X, lt)  · this.ph.pose(i, lt) → {x, y, a, vx, vy, on} · this.ph.hits → [{t, i, x, y, v}] أوقات الضربات (لثواني المشهد)
               this.ph.sfx({type:'impact' (أو 'lib:drop' مع المكتبة الكبيرة), min:350, gap:.09, max:1}) → عناصر جاهزة لـsfx.json (محرّك الموشن يكتبها renders/physics-sfx.json بالمعاينة) */
  let RAP = null;
  FX.physics = async (ctx, o = {}) => {
    if (!RAP) { const M = await import(FX.physics.url || '/motion/vendor/rapier/rapier2d.mjs'); RAP = M.default || M; await RAP.init(); }
    const R = RAP, PPM = 100, dt = o.step || 1 / 120, dur = o.dur != null ? o.dur : (ctx.scene ? ctx.scene.dur + 0.5 : 6), N = Math.ceil(dur / dt) + 1;
    const g = o.gravity || [0, 2600], world = new R.World({ x: g[0] / PPM, y: g[1] / PPM }); world.timestep = dt;
    if (o.iterations) world.integrationParameters.numSolverIterations = o.iterations;
    const stat = (s) => { const b = world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation((s.x || 0) / PPM, (s.y || 0) / PPM).setRotation(s.angle || 0)); let cd;
      if (s.type === 'segment') cd = R.ColliderDesc.segment({ x: s.a[0] / PPM, y: s.a[1] / PPM }, { x: s.b[0] / PPM, y: s.b[1] / PPM });
      else if (s.type === 'ball') cd = R.ColliderDesc.ball(s.r / PPM); else cd = R.ColliderDesc.cuboid(s.w / 2 / PPM, s.h / 2 / PPM);
      world.createCollider(cd.setFriction(pick(s, 'friction', 0.7)).setRestitution(pick(s, 'restitution', 0.2)), b); };
    if (o.floor != null) stat({ type: 'box', x: 540, y: o.floor + 200, w: 4000, h: 400 });
    if (o.walls) { stat({ type: 'box', x: o.walls[0] - 200, y: 0, w: 400, h: 8000 }); stat({ type: 'box', x: o.walls[1] + 200, y: 0, w: 400, h: 8000 }); }
    (o.statics || []).forEach(stat);
    const B = (o.bodies || []).map((b, i) => {
      const q = Object.assign({ i, type: 'box', restitution: 0.25, friction: 0.6, density: 1, at: 0 }, b);
      if (q.type === 'word') { const MX = ctx.X || FX._phm || (FX._phm = document.createElement('canvas').getContext('2d')), fam = q.family || 'display', size = q.size || 120, L = ctx.text.layout(MX, q.text, { family: fam, weight: q.weight || 400, size, maxWidth: 4000 });
        const bx = ctx.text.drawLayout(MX, L, 0, 0, { perWord: () => ({ skip: true }) }); let x0 = 1e9, x1 = -1e9; bx.forEach(w => { x0 = Math.min(x0, w.x); x1 = Math.max(x1, w.x + w.w); });
        const pad = q.fill ? size * 0.2 : size * 0.05; q.w = q.w || (x1 - x0) + pad * 2; q.h = q.h || size * (q.fill ? 1.1 : 0.92); q.family = fam; q.size = size; }
      return q;
    });
    const rec = new Float32Array(N * B.length * 5), live = new Array(B.length).fill(null), on0 = new Int32Array(B.length).fill(-1);
    const add = (q) => { const d = R.RigidBodyDesc.dynamic().setTranslation(q.x / PPM, q.y / PPM).setRotation(q.angle || 0).setLinvel((q.vx || 0) / PPM, (q.vy || 0) / PPM).setAngvel(q.spin || 0).setCcdEnabled(true);
      if (q.upright) d.lockRotations(); if (q.damping) d.setLinearDamping(q.damping); if (q.angDamping) d.setAngularDamping(q.angDamping);
      const rb = world.createRigidBody(d), cd = q.type === 'ball' ? R.ColliderDesc.ball((q.r || 40) / PPM) : R.ColliderDesc.roundCuboid(Math.max(0.01, q.w / 2 / PPM - 0.04), Math.max(0.01, q.h / 2 / PPM - 0.04), 0.04);
      world.createCollider(cd.setDensity(q.density).setFriction(q.friction).setRestitution(q.restitution), rb); return rb; };
    const prevV = new Float32Array(B.length * 2), last = new Float32Array(B.length).fill(-9), hits = [];
    for (let s = 0; s < N; s++) {
      const ts = s * dt;
      B.forEach((q, i) => { if (!live[i] && ts >= q.at - 1e-9) { live[i] = add(q); on0[i] = s; prevV[i * 2] = q.vx || 0; prevV[i * 2 + 1] = q.vy || 0; } });
      if (s > 0) world.step();
      B.forEach((q, i) => { const rb = live[i], k = (s * B.length + i) * 5; if (!rb) return; const p = rb.translation(), v = rb.linvel();
        rec[k] = p.x * PPM; rec[k + 1] = p.y * PPM; rec[k + 2] = rb.rotation(); rec[k + 3] = v.x * PPM; rec[k + 4] = v.y * PPM;
        if (s > on0[i]) { const ex = prevV[i * 2] + g[0] * dt, ey = prevV[i * 2 + 1] + g[1] * dt, dv = Math.hypot(rec[k + 3] - ex, rec[k + 4] - ey);
          if (dv > pick(o, 'hitMin', 220) && ts - last[i] > 0.08) { hits.push({ t: +ts.toFixed(4), i, x: rec[k], y: rec[k + 1], v: Math.round(dv) }); last[i] = ts; } }
        prevV[i * 2] = rec[k + 3]; prevV[i * 2 + 1] = rec[k + 4]; });
    }
    world.free();
    const byBody = B.map((_, i) => hits.filter(h => h.i === i));
    const W = { bodies: B, hits, dt, dur, N,
      pose(i, lt) { const u = cl(lt / dt, 0, N - 1), s0 = Math.floor(u), s1 = Math.min(N - 1, s0 + 1), f = u - s0;
        if (on0[i] < 0 || s1 < on0[i] || lt < B[i].at) return { on: false, x: B[i].x, y: B[i].y, a: B[i].angle || 0, vx: 0, vy: 0 };
        const a = (Math.max(s0, on0[i]) * B.length + i) * 5, b = (s1 * B.length + i) * 5; let da = rec[b + 2] - rec[a + 2]; da -= Math.round(da / (2 * Math.PI)) * 2 * Math.PI;
        return { on: true, x: lerp(rec[a], rec[b], f), y: lerp(rec[a + 1], rec[b + 1], f), a: rec[a + 2] + da * f, vx: lerp(rec[a + 3], rec[b + 3], f), vy: lerp(rec[a + 4], rec[b + 4], f) }; },
      // ضغط ومط ديزني من أقرب ضربة قبل lt (قوة الضربة تحدد الكمية)
      squashOf(i, lt) { const q = B[i], A = q.squash || 0; if (!A) return { sx: 1, sy: 1 }; let h = null; for (const e of byBody[i]) { if (e.t <= lt + 0.001) h = e; else break; }
        return h ? D.squash(lt, { at: h.t, amount: A * cl(h.v / 1400, 0.25, 1), pre: 0 }) : { sx: 1, sy: 1 }; },
      draw(X, lt, opt = {}) { const P = ctx.P; B.forEach((q, i) => { const p = W.pose(i, lt); if (!p.on) return; const sq = W.squashOf(i, lt);
        X.save(); X.translate(p.x, p.y); X.scale(sq.sx, sq.sy); X.rotate(p.a);
        if (q.draw) q.draw(X, q, p, lt);
        else if (q.type === 'word') { if (q.fill) { X.fillStyle = q.fill; X.beginPath(); X.roundRect(-q.w / 2, -q.h / 2, q.w, q.h, q.h * 0.26); X.fill(); }
          ctx.text(X, q.text, 0, q.size * 0.33, { family: q.family, weight: q.weight || 400, size: q.size, color: q.color || P.ink, align: 'center' }); }
        else if (q.type === 'ball') { X.fillStyle = q.color || P.acc; X.beginPath(); X.arc(0, 0, q.r || 40, 0, Math.PI * 2); X.fill(); }
        else { X.fillStyle = q.color || P.acc; X.beginPath(); X.roundRect(-q.w / 2, -q.h / 2, q.w, q.h, q.radius != null ? q.radius : Math.min(q.w, q.h) * 0.16); X.fill(); }
        X.restore(); }); },
      sfx(op = {}) { const t0 = ctx.scene ? ctx.scene.start : 0, out = []; let lastT = -9;
        hits.filter(h => h.v >= pick(op, 'min', 350)).forEach(h => { if (h.t - lastT < pick(op, 'gap', 0.09)) return; lastT = h.t;
          out.push({ type: op.type || 'impact', at: +(t0 + h.t).toFixed(3), gain: +(pick(op, 'max', 1) * cl(h.v / 1600, 0.35, 1)).toFixed(2), pan: +cl((h.x - 540) / 540 * 0.6, -0.6, 0.6).toFixed(2) }); });
        return out; },
    };
    if (G.MOTION && Array.isArray(G.MOTION.cues) && o.sfx !== false) G.MOTION.cues.push(...W.sfx(o.sfx || {}));
    return W;
  };

  /* ══ ق) الإعلان السريع (6.13 — ريل بنتا كاش باك 14 ديسمبر «واو واو واو» + نقلة خلايا العسل من ثري بيز) ══ */

  /* 110 لصقة الهوك — أول فريم مكبّر يرجع بسرعة، زحف بطيء، وبنش على الوجه مع كلمة يتبعها سكوت («خلني… أقولك شلون»).
     o: {s=0, from=1.30, rest=1.08, settle=.45, creep=.05, creepTo=2.6 (ثواني من s), punch (وقت الكلمة), punchTo=1.30, punchD=.18,
         focus=[600,880] (وسط اللقطة), punchFocus=[focus+30, focus-140] (وجهه), draw} — بريل الكلام بطبقة 'video' و draw: Y => MV.video(Y) */
  FX.hookCrash = (ctx, t, o) => {
    const { X, E } = ctx, s = pick(o, 's', 0), from = pick(o, 'from', 1.30), rest = pick(o, 'rest', 1.08), st = pick(o, 'settle', 0.45), f0 = o.focus || [600, 880];
    let z = from - (from - rest) * E.cubicOut(pr(t, s, s + st)) + pick(o, 'creep', 0.05) * pr(t, s + st, s + pick(o, 'creepTo', 2.6)), f = f0;
    if (o.punch != null) {
      const q = E.cubicOut(pr(t, o.punch, o.punch + pick(o, 'punchD', 0.18)));
      if (q > 0) { z *= 1 + (pick(o, 'punchTo', 1.30) - 1) * q; const pf = o.punchFocus || [f0[0] + 30, f0[1] - 140]; f = [lerp(f0[0], pf[0], q), lerp(f0[1], pf[1], q)]; }
      if (ctx.cue) ctx.cue('air', o.punch - 0.02, { id: 'hc@' + o.punch, d: 0.25, g: 0.03 });
    }
    X.save(); zoomAt(X, f, z); o.draw(X); X.restore();
  };

  /* 111 الرقم من الأشياء — الشاشة كلها أغراض مصفوفة من فوق (كنب، جرار، علب…) والفراغ بينها أرضية فاتحة تكتب الرقم.
     الأرقام مرسومة بخط نحيف طويل (مو خط عريض) عشان الأغراض تدخل داخل الأصفار وبين الأرقام — بالخط العريض الرقم يطلع بقعة.
     أحلى استخدام: آخر فريم للقطة مولّدة تطير من لقطته لفوق (17_gen_scenes.py — «من أول فريم لآخر فريم»).
     o: {text='2,000,000' (0-9 , . + %), sprites:[src|Image] (الغرض من فوق، طوله أفقي، خلفية شفافة), colors (بديل الصور: مستطيلات),
         L=48, D=20 (مقاس الغرض), cy=930, w=990 (عرض الرقم), dh=300 (طوله), sw=26 (سماكة الخط), floor='#D2CDC3', lit='#F6F3EC',
         s, e (بينهم زوم خفيف لـzoom=1.02), inD=0 (ظهور), seed=11} → true لو رسم (الصور لسا تتحمّل = false) */
  const NEGC = new Map(), NEGI = new Map();
  const negImg = (ctx, src) => { if (typeof src !== 'string') return src && src.complete && src.naturalWidth ? src : null;
    if (ctx.image) return ctx.image(src);
    let im = NEGI.get(src); if (!im) { im = new Image(); im.src = src; NEGI.set(src, im); } return im.complete && im.naturalWidth ? im : null; };
  const negEll = (Y, cx, cy, rx, ry, a0, a1) => { Y.moveTo(cx + rx * Math.cos(a0), cy + ry * Math.sin(a0)); Y.ellipse(cx, cy, rx, ry, 0, a0, a1); };
  function negGlyph(Y, ch, x, top, DW, DH, SW, CW) {
    const w = DW - SW, h = DH - SW, x0 = x + SW / 2, y0 = top + SW / 2, r = w / 2, cx = x0 + w / 2, PI = Math.PI;
    switch (ch) {
      case '0': Y.moveTo(x0 + r, y0); Y.roundRect(x0, y0, w, h, r); break;
      case '1': Y.moveTo(x0 + w * 0.12, y0 + h * 0.14); Y.lineTo(x0 + w * 0.62, y0); Y.lineTo(x0 + w * 0.62, y0 + h); break;
      case '2': Y.moveTo(x0, y0 + r); Y.arc(cx, y0 + r, r, PI, 0.18 * PI, false); Y.lineTo(x0, y0 + h); Y.lineTo(x0 + w + 4, y0 + h); break;
      case '3': negEll(Y, cx, y0 + h * 0.25, r, h * 0.25, PI * 1.08, PI * 2.5); Y.ellipse(cx, y0 + h * 0.75, r, h * 0.25, 0, PI * 1.5, PI * 2.92); break;
      case '4': Y.moveTo(x0 + w * 0.78, y0 + h); Y.lineTo(x0 + w * 0.78, y0); Y.lineTo(x0, y0 + h * 0.68); Y.lineTo(x0 + w + 4, y0 + h * 0.68); break;
      case '5': Y.moveTo(x0 + w, y0); Y.lineTo(x0 + w * 0.06, y0); Y.lineTo(x0, y0 + h * 0.46); Y.ellipse(cx, y0 + h * 0.69, r, h * 0.31, 0, PI * 1.22, PI * 2.86); break;
      case '6': Y.moveTo(x0 + w * 0.88, y0 + h * 0.04); Y.quadraticCurveTo(x0 + w * 0.02, y0 + h * 0.22, x0, y0 + h * 0.70); Y.ellipse(cx, y0 + h * 0.71, r, h * 0.29, 0, PI, PI * 3); break;
      case '7': Y.moveTo(x0, y0); Y.lineTo(x0 + w, y0); Y.lineTo(x0 + w * 0.28, y0 + h); break;
      case '8': negEll(Y, cx, y0 + h * 0.235, r * 0.88, h * 0.235, PI / 2, PI * 2.5); negEll(Y, cx, y0 + h * 0.73, r, h * 0.27, PI * 1.5, PI * 3.5); break;
      case '9': negEll(Y, cx, y0 + h * 0.29, r, h * 0.29, 0, PI * 2); Y.quadraticCurveTo(x0 + w, y0 + h * 0.78, x0 + w * 0.12, y0 + h * 0.96); break;
      case ',': Y.moveTo(x + CW / 2 + 4, top + DH - SW / 2 - 6); Y.lineTo(x + CW / 2 - 4, top + DH + 34); break;
      case '.': Y.moveTo(x + CW / 2, top + DH - SW / 2); Y.lineTo(x + CW / 2 + 0.5, top + DH - SW / 2); break;
      case '+': Y.moveTo(cx, y0 + h * 0.3); Y.lineTo(cx, y0 + h * 0.7); Y.moveTo(x0, y0 + h * 0.5); Y.lineTo(x0 + w, y0 + h * 0.5); break;
      case '%': case '٪': negEll(Y, x0 + w * 0.2, y0 + h * 0.16, w * 0.16, h * 0.1, 0, PI * 2); negEll(Y, x0 + w * 0.8, y0 + h * 0.84, w * 0.16, h * 0.1, 0, PI * 2);
        Y.moveTo(x0 + w, y0 + h * 0.04); Y.lineTo(x0, y0 + h * 0.96); break;
    }
  }
  function negBuild(ctx, o) {
    const W = 1080, H = 1920, txt = String(pick(o, 'text', '2,000,000')).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)), L = pick(o, 'L', 48), D = pick(o, 'D', 20);
    const cy = pick(o, 'cy', 930), TW = pick(o, 'w', 990), DH = pick(o, 'dh', 300), SW = pick(o, 'sw', 26), CW = SW + 2, dil = 10;
    const gl = [...txt].filter(c => /[0-9,.+%٪]/.test(c)), small = c => c === ',' || c === '.', nd = gl.filter(c => !small(c)).length, ns = gl.length - nd;
    const Gmin = D + 4 + dil + 4; let DW = Math.min(DH * 0.32, (TW - ns * CW - (gl.length - 1) * Gmin) / Math.max(1, nd));
    const G = gl.length > 1 ? Math.min(DW * 0.5, (TW - nd * DW - ns * CW) / (gl.length - 1)) : 0, top = cy - DH / 2, RW = nd * DW + ns * CW + G * Math.max(0, gl.length - 1);   // رقم قصير: ما تتباعد خاناته
    const path = Y => { let x = 540 - RW / 2; gl.forEach(c => { negGlyph(Y, c, x, top, DW, DH, SW, CW); x += (small(c) ? CW : DW) + G; }); };
    const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return [c, c.getContext('2d')]; };
    const stroke = (Y, lw) => { Y.strokeStyle = '#fff'; Y.lineCap = 'round'; Y.lineJoin = 'round'; Y.lineWidth = lw; Y.beginPath(); path(Y); Y.stroke(); };
    const [dc, dy] = mk(); stroke(dy, SW + dil);
    const A = dy.getImageData(0, 0, W, H).data, M = new Uint8Array(W * H), O = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) M[i] = A[i * 4 + 3] > 20 ? 1 : 0;
    const hit = (x0, y0, w, h, R) => { for (let y = Math.max(0, y0 | 0); y < Math.min(H, y0 + h); y += 3) for (let x = Math.max(0, x0 | 0); x < Math.min(W, x0 + w); x += 3) if (R[(y | 0) * W + (x | 0)]) return true; return false; };
    const mark = (x0, y0, w, h) => { for (let y = Math.max(0, y0 | 0); y < Math.min(H, y0 + h); y++) for (let x = Math.max(0, x0 | 0); x < Math.min(W, x0 + w); x++) O[y * W + x] = 1; };
    let seed = pick(o, 'seed', 11); const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const nSp = (o.sprites || o.colors || [0]).length, pickC = () => Math.floor(rnd() * nSp) % nSp, out = [];
    let y = -D, r = 0;   // 1) صفوف ظهر لظهر وممر بين كل زوج
    while (y < H + D) { const off = rnd() * (L + 6);
      for (let x = -L + off; x < W + L; x += L + 6) { const cx = x + L / 2, yy = y + D / 2;
        if (hit(cx - L / 2 - 2, yy - D / 2 - 2, L + 4, D + 4, M)) continue;
        out.push({ x: cx + (rnd() - 0.5) * 2, y: yy, a: (r % 2 ? 0 : Math.PI) + (rnd() - 0.5) * 0.04, c: pickC() }); mark(cx - L / 2, yy - D / 2, L, D); }
      y += D + 3 + (r % 2 ? 14 : 0); r++; }
    const band = (vert) => { for (let yy = cy - DH / 2 - 60; yy < cy + DH / 2 + 60; yy += 3) for (let xx = 0; xx < W; xx += 3) {   // 2) واقف داخل الأصفار وبين الأرقام 3) أفقي فوق وتحت الرقم
      const w = vert ? D : L, h = vert ? L : D;
      if (hit(xx - w / 2 - 1, yy - h / 2 - 1, w + 2, h + 2, M) || hit(xx - w / 2 - 2, yy - h / 2 - 2, w + 4, h + 4, O)) continue;
      out.push({ x: xx, y: yy, a: (vert ? (rnd() < 0.5 ? 1 : -1) * Math.PI / 2 : (rnd() < 0.5 ? 0 : Math.PI)) + (rnd() - 0.5) * 0.04, c: pickC() }); mark(xx - w / 2, yy - h / 2, w, h); } };
    band(true); band(false);
    const [fc, fy] = mk();
    fy.fillStyle = pick(o, 'floor', '#D2CDC3'); fy.fillRect(0, 0, W, H);
    const [lc, ly] = mk(); stroke(ly, SW + 8); ly.globalCompositeOperation = 'source-in'; ly.fillStyle = pick(o, 'lit', '#F6F3EC'); ly.fillRect(0, 0, W, H);
    fy.save(); fy.filter = 'blur(2px)'; fy.drawImage(lc, 0, 0); fy.restore();   // الأرضية تحت الرقم أفتح — الرقم ينقرا حتى لو الفراغ بين الأرقام ضيق
    const rr = (Y, x, y, w, h, q) => { Y.beginPath(); Y.roundRect(x, y, w, h, q); };
    const [sc, sy] = mk(); sy.fillStyle = '#000';
    out.forEach(p => { sy.save(); sy.translate(p.x + 3, p.y + 4); sy.rotate(p.a); rr(sy, -L * 0.47, -D * 0.43, L * 0.94, D * 0.86, D * 0.25); sy.fill(); sy.restore(); });
    fy.save(); fy.globalAlpha = 0.38; fy.filter = 'blur(5px)'; fy.drawImage(sc, 0, 0); fy.restore();
    fy.imageSmoothingQuality = 'high';
    const ims = o.sprites ? o.sprites.map(q => negImg(ctx, q)) : null, cols = o.colors || [ctx.P ? ctx.P.acc : '#888'];
    out.forEach(p => { fy.save(); fy.translate(p.x, p.y); fy.rotate(p.a);
      if (ims) fy.drawImage(ims[p.c], -L / 2, -D / 2, L, D); else { fy.fillStyle = cols[p.c % cols.length]; rr(fy, -L / 2, -D / 2, L, D, D * 0.3); fy.fill(); }
      fy.restore(); });
    let g = fy.createRadialGradient(260, 200, 0, 260, 200, 1600); g.addColorStop(0, 'rgba(255,250,235,.14)'); g.addColorStop(1, 'rgba(255,250,235,0)'); fy.fillStyle = g; fy.fillRect(0, 0, W, H);
    g = fy.createRadialGradient(540, 960, 700, 540, 960, 1450); g.addColorStop(0, 'rgba(30,25,20,0)'); g.addColorStop(1, 'rgba(30,25,20,.20)'); fy.fillStyle = g; fy.fillRect(0, 0, W, H);
    return { canvas: fc, n: out.length, digitW: DW, gap: G };
  }
  FX.negNumber = (ctx, t, o) => {
    if (o.sprites && o.sprites.map(q => negImg(ctx, q)).some(im => !im)) return false;   // اطلب الكل مرة وحدة (settle ينتظرهم سوا)
    const key = JSON.stringify([o.text, o.sprites && o.sprites.map(q => typeof q === 'string' ? q : q.src), o.colors, o.L, o.D, o.cy, o.w, o.dh, o.sw, o.floor, o.lit, o.seed]);
    let N = NEGC.get(key); if (!N) { N = negBuild(ctx, o); NEGC.set(key, N); }
    const { X, E } = ctx, s = pick(o, 's', 0), e = pick(o, 'e', s + 2), a = o.inD ? E.cubicOut(pr(t, s, s + o.inD)) : 1;
    const z = 1 + (pick(o, 'zoom', 1.02) - 1) * E.cubicInOut(pr(t, s, e));
    X.save(); X.globalAlpha *= a; zoomAt(X, [540, 960], z); X.drawImage(N.canvas, 0, 0); X.restore();
    return true;
  };

  /* 112 مسحة شكل البراند — خلايا بشكل هوية العميل (سداسي للعسل، دائرة، معيّن، كبسولة، مربع، أو شكلك) تتعبى بلونه خلية خلية،
     وداخلها تنفتح اللقطة الجاية. (نقلة خلايا العسل من ريل خصم ثري بيز — 13 ديسمبر)
     o: {s (لحظة القطع), A, B (ترسم الإطار كامل — بريل الكلام: قبل القطع MV.video وبعده MV.frameAt(Y, s - 1/30) للي قبله، والعكس للجاية),
         shape='hex'|'circle'|'diamond'|'pill'|'square'|(Y,cx,cy,r)=>{} , r=70, mode='up'|'down'|'rtl'|'ltr'|'radial',
         fill=[فاتح, وسط, غامق] (افتراضي لون التمييز), edge (لون حدّ الخلايا), d0=.3, d1=.3} → true وقت المسحة */
  let SWC = null;
  const swShape = (Y, shape, cx, cy, r) => {
    if (typeof shape === 'function') return shape(Y, cx, cy, r);
    if (shape === 'circle') { Y.moveTo(cx + r, cy); Y.arc(cx, cy, r, 0, Math.PI * 2); return; }
    if (shape === 'square') { Y.rect(cx - r, cy - r, 2 * r, 2 * r); return; }
    if (shape === 'pill') { Y.moveTo(cx - r * 1.3 + r * 0.55, cy - r * 0.55); Y.roundRect(cx - r * 1.3, cy - r * 0.55, r * 2.6, r * 1.1, r * 0.55); return; }
    if (shape === 'diamond') { Y.moveTo(cx, cy - r); Y.lineTo(cx + r, cy); Y.lineTo(cx, cy + r); Y.lineTo(cx - r, cy); Y.closePath(); return; }
    const a0 = -Math.PI / 2; Y.moveTo(cx + r * Math.cos(a0), cy + r * Math.sin(a0));
    for (let i = 1; i < 6; i++) { const a = a0 + i * Math.PI / 3; Y.lineTo(cx + r * Math.cos(a), cy + r * Math.sin(a)); } Y.closePath();
  };
  FX.shapeWipe = (ctx, t, o) => {
    const d0 = pick(o, 'd0', 0.3), d1 = pick(o, 'd1', 0.3), tc = o.s; if (t < tc - d0 || t > tc + d1) return false;
    const { X, E, P } = ctx, k = pr(t, tc - d0, tc + d1), r = pick(o, 'r', 70), shape = o.shape || 'hex', mode = o.mode || 'up';
    const hex = shape === 'hex', pill = shape === 'pill', dx = hex ? Math.sqrt(3) * r : (pill ? r * 2.75 : r * 1.95), dy = hex ? 1.5 * r : (pill ? r * 1.2 : r * 1.95);
    const cells = [];
    for (let row = -1; row * dy < 1920 + r; row++) for (let col = -1; col * dx < 1080 + dx; col++) {
      const cx = col * dx + (row % 2 && (hex || pill) ? dx / 2 : 0), cy = row * dy; let d;
      if (mode === 'down') d = cy / 1920; else if (mode === 'rtl') d = 1 - cx / 1080 * 0.85 - cy / 1920 * 0.15; else if (mode === 'ltr') d = cx / 1080 * 0.85 + cy / 1920 * 0.15;
      else if (mode === 'radial') d = Math.hypot(cx - 540, cy - 900) / 1150; else d = 1 - cy / 1920;
      cells.push([cx, cy, cl((k - d * 0.55) / 0.45, 0, 1)]);
    }
    const acc = (P && P.acc) || '#F2A900', fill = o.fill || [acc, acc, acc];
    o.A(X);
    const gr = X.createLinearGradient(0, 0, 0, 1920); gr.addColorStop(0, fill[0]); gr.addColorStop(0.45, fill[1] || fill[0]); gr.addColorStop(1, fill[2] || fill[1] || fill[0]);
    X.save(); X.beginPath(); for (const [cx, cy, p] of cells) { const q = E.cubicOut(Math.min(1, p * 2)); if (q > 0.01) swShape(X, shape, cx, cy, r * 1.04 * q); }
    X.fillStyle = gr; X.fill(); X.restore();
    if (!SWC) { SWC = document.createElement('canvas'); SWC.width = 1080; SWC.height = 1920; }
    const Gc = SWC.getContext('2d'); Gc.setTransform(1, 0, 0, 1, 0, 0); Gc.globalCompositeOperation = 'source-over'; Gc.clearRect(0, 0, 1080, 1920);
    Gc.beginPath(); let any = false; for (const [cx, cy, p] of cells) { const q = E.cubicOut(Math.max(0, p * 2 - 1)); if (q > 0.01) { swShape(Gc, shape, cx, cy, r * 1.06 * q); any = true; } }
    if (any) { Gc.fillStyle = '#000'; Gc.fill(); Gc.globalCompositeOperation = 'source-in'; o.B(Gc); Gc.globalCompositeOperation = 'source-over'; X.drawImage(SWC, 0, 0); }
    X.save(); X.lineWidth = 3; X.strokeStyle = o.edge || fill[0]; X.globalAlpha = 0.9 * (1 - pr(k, 0.8, 1)); X.beginPath();
    for (const [cx, cy, p] of cells) if (p > 0.05 && p < 0.98) swShape(X, shape, cx, cy, r * 1.04 * E.cubicOut(Math.min(1, p * 2)));
    X.stroke(); X.restore();
    if (ctx.cue) ctx.cue('swish', tc - 0.22, { id: 'sw@' + tc, g: 0.05 });
    return true;
  };

  G.FX = FX;
})();
