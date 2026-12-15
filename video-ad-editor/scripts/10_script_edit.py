# -*- coding: utf-8 -*-
"""شيل أي جملة من الفيديو بحذفها من النص.

    python 10_script_edit.py <work> show              # يطبع الجُمل مرقّمة (وأول مرة يشيل الجُمل المعادة بروحه)
    python 10_script_edit.py <work> dupes             # الجُمل المعادة وحدها
    python 10_script_edit.py <work> retakes           # الجملة المعادة (مرتين، ثلاث…) تنشال والأخيرة تبقى — show يسويها بروحه أول مرة
         1 3                                          #   رقم من قائمة «مو أكيد» = شيله بعد · --vo=aud/voice.wav فويس فوق لقطات ← vo_clean.wav
         --keep-retakes                               #   مع show: لا تشيل شي
    python 10_script_edit.py <work> drop 3 7 12       # يشيل هالجُمل من الفيديو
    python 10_script_edit.py <work> keep 1 2 5 6      # يبقي هذي بس ويشيل الباقي
    python 10_script_edit.py <work> apply             # يقرأ script.txt المعدّل ويشيل الناقص منه
    python 10_script_edit.py <work> undo              # يرجّع آخر تعديل
    python 10_script_edit.py <work> tighten           # 6.13: أي سكتة بين كلمتين أطول من 0.16 ث تصير 0.10 (إيقاع الإعلان بلا هوا)
         --gap=0.10 --over=0.16                       #   (الطول اللي يبقى · من وين تبدأ تنشد)
         --vo=aud/voice.wav                           #   فويس فوق لقطات: يشد الصوت نفسه قبل المونتاج ← vo_tight.wav + a.json/caps.json بالأوقات الجديدة
         --db=-35                                     #   حد السكوت (صوت فيه ضجيج غرفة؟ ارفعه لـ-30)
    (أضف --dry لأي أمر: يوريك النتيجة بلا ما يغيّر شي)

    صوت بلا فيديو (الموشن `voice.py --own` يناديها بروحه، وريل المراجعة):
    python 10_script_edit.py <الصوت> voice <script.json|.txt> [--out نظيف.wav] [--json retakes.json]
        نفس كشف الجملة المعادة (_sim) على تسجيل الصوت مقابل السكربت: الأخيرة تبقى واللي قبلها تنشال،
        القص بأهدأ نقطة بسكتة بس، الزيادة برّا السكربت تبقى، وكلمة أو كلمتين قبل أول سطر أو بعد آخر سطر
        («داير؟»، «هم؟») تنشال. يطبع اللي انشال · --json يطلع keep جاهز لـplan.json ← voice.keep.

الفكرة: الجملة اللي تنحذف من النص ينحذف مقطعها من الفيديو والصوت، وكل اللي بعدها ينزاح لمكانه.
يعدّل: cut.json (مقاطع الفيديو) · caps.json (الكابشن) · sfx.json (أوقات المؤثرات).
بعده: أعد بناء الفيديو ← 03_cut_zoom.py ثم استخراج الفريمات ثم الرسم.
"""
# ── توافق ويندوز/UTF-8 (مضاف) ─────────────────────────────────────
import sys as _sys, builtins as _bi
try:
    _sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    _sys.stderr.reconfigure(encoding="utf-8", errors="replace")
except Exception:
    pass
_real_open = _bi.open
def _utf8_open(f, mode="r", *a, **k):
    if "b" not in mode:
        k.setdefault("encoding", "utf-8")
    return _real_open(f, mode, *a, **k)
_bi.open = _utf8_open
# ──────────────────────────────────────────────────────────────────
import json, os, sys, shutil

W = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else ""
CMD = sys.argv[2] if len(sys.argv) > 2 else "show"
DRY = "--dry" in sys.argv
ARGS = [a for a in sys.argv[3:] if not a.startswith("--")]
P = lambda n: os.path.join(W, n)
PAD_L, PAD_R, MIN_SEG = 0.08, 0.12, 0.20

def load(n): return json.load(open(P(n), encoding="utf-8"))
def save(n, d):
    if DRY: return
    if os.path.exists(P(n)):
        if not os.path.exists(P(n + ".orig")): shutil.copy(P(n), P(n + ".orig"))
        shutil.copy(P(n), P(n + ".bak"))
    json.dump(d, open(P(n), "w", encoding="utf-8"), ensure_ascii=False, indent=1)


# ── كشف الجملة المعادة ─────────────────────────────────────────────────────
# لما يعيد صياغة جملة، الغالب إن الأولى هي الغلط والثانية هي التصحيح.
import re as _re, difflib
_STOP = {"في","من","على","الى","إلى","عن","مع","هذا","هذي","هذه","ذلك","اللي","الي",
         "و","او","أو","ثم","بس","يا","ان","أن","إن","ما","لا","كل","كان","صار","هو","هي"}
def _norm(w):
    w = _re.sub(r"[\u064B-\u0652\u0640]", "", w)          # تشكيل وتطويل
    w = w.replace("أ","ا").replace("إ","ا").replace("آ","ا").replace("ة","ه").replace("ى","ي")
    if len(w) > 4 and w.startswith("ال"): w = w[2:]
    return w
def _words(c): return [_norm(x["t"]) for x in c["w"]]
def _sim(a, b):
    """تشابه جملتين: نسبة الكلمات المشتركة من الأقصر + تشابه الحروف"""
    wa, wb = [w for w in a if w not in _STOP], [w for w in b if w not in _STOP]
    if not wa or not wb: return 0.0
    shared = len(set(wa) & set(wb)) / min(len(wa), len(wb))
    chars  = difflib.SequenceMatcher(None, " ".join(a), " ".join(b)).ratio()
    return max(shared, chars)
def find_dupes(cards, win=2, th=0.60):
    out = []
    for i in range(len(cards) - 1):
        for j in range(i + 1, min(i + 1 + win, len(cards))):
            r = _sim(_words(cards[i]), _words(cards[j]))
            if r >= th: out.append((i, j, r)); break
    return out


# ── الصوت بلا فيديو: نفس كشف الجملة المعادة على تسجيل صوت مقابل سكربته ─────────────────
# (الموشن voice.py --own ينادي detect/apply/report من هنا — الصورة ما فيها caps.json)
import re, argparse
import numpy as np
SR = 48000
HOP = 480                 # 10 مللي
SIL_DB = -42              # تحت هذا = سكتة (نفس voice.py)
MIN_SIL = 0.45            # السكتة العادية اللي ينقص فيها
MIN_PAUSE = 0.20          # وقفة أقصر تنقبل بس لو أهدأ نقطة فيها ≤ QUIET_DB (هدوء تام، مو ذيل كلمة)
QUIET_DB = -55
TH_COV = 0.6              # نسبة كلمات السطر اللي لازم تنسمع عشان النسخة تنحسب «كاملة»
TH_PREC = 0.5
FADE = int(0.008 * SR)

_DIAC = re.compile(r'[ً-ٰٟـ]')


def _vnorm(w):
    w = _DIAC.sub('', w)
    w = re.sub(r'[إأآٱ]', 'ا', w); w = w.replace('ة', 'ه').replace('ى', 'ي').replace('ؤ', 'و').replace('ئ', 'ي')
    w = re.sub(r'[^\w]', '', w, flags=re.UNICODE)
    return w.lower()


def _variants(w):
    v = {w}
    for p in ('وال', 'ال', 'و', 'ب', 'ف'):
        if w.startswith(p) and len(w) - len(p) >= 2: v.add(w[len(p):])
    return v


_EQ = {}
def same(a, b):
    """كلمتين نفس الشي رغم غلط وِسبر البسيط (اليديدة/الجديدة، وكل/كل)"""
    k = (a, b)
    if k in _EQ: return _EQ[k]
    r = False
    if a == b or (_variants(a) & _variants(b)): r = True
    elif min(len(a), len(b)) >= 3:
        r = difflib.SequenceMatcher(None, a, b).ratio() >= 0.75 or (min(len(a), len(b)) >= 4 and (a in b or b in a))
    _EQ[k] = r
    return r


def _arabic(t):
    letters = re.findall(r'[^\W\d_]', t, flags=re.UNICODE)
    return bool(letters) and sum('\u0600' <= c <= '\u06ff' for c in letters) / len(letters) >= 0.9


def load_script(path):
    """script.json ([{text}] أو {"lines":[...]}) أو نص: سطر لكل جملة (يتجاهل # والعناوين والأسطر الفاضية)"""
    if path.endswith('.json'):
        d = json.load(open(path, encoding='utf-8'))
        if isinstance(d, dict): d = d.get('lines') or d.get('script') or []
        return [L['text'] if isinstance(L, dict) else str(L) for L in d]
    out = []
    for ln in open(path, encoding='utf-8'):
        ln = re.sub(r'\[[^\]]*\]', ' ', ln).strip(' \t\n-*>•')   # رموز الإلقاء [نبضة] تنشال
        if not ln or ln.startswith('#') or ln.startswith('|'): continue
        out.append(ln)
    return out


def _lcs(S, W):
    """طول أطول تطابق مرتب بين كلمات السطر وكلمات النافذة"""
    prev = [0] * (len(W) + 1)
    for s in S:
        cur = [0] * (len(W) + 1)
        for j, w in enumerate(W):
            cur[j + 1] = prev[j] + 1 if same(s, w) else max(prev[j + 1], cur[j])
        prev = cur
    return prev[-1]


def _best_window(S, H, e, lo):
    """أحسن بداية لنافذة تنتهي عند e: (تغطية، دقة، بداية)"""
    n = len(S); best = (0, 0, e)
    if not any(same(s, H[e]) for s in S): return best
    for L in range(1, n + 4):
        st = e - L + 1
        if st < lo: break
        if not any(same(s, H[st]) for s in S): continue
        m = _lcs(S, H[st:e + 1]); c, p = m / n, m / L
        if (c, p) > best[:2]: best = (c, p, st)
    return best


def match_lines(lines, heard):
    """من آخر سطر لأوله: كل سطر ياخذ آخر نسخة كاملة منه قبل بداية السطر اللي بعده.
    يرجّع لكل سطر (بداية، نهاية) بفهارس كلمات وِسبر أو None لو ما انسمع."""
    H = [_vnorm(h['w']) for h in heard]
    found = [None] * len(lines); limit = len(H)
    for li in range(len(lines) - 1, -1, -1):
        S = [t for t in (_vnorm(w) for w in lines[li].split()) if t]
        if not S: continue
        hit = None
        for e in range(limit - 1, -1, -1):
            c, p, st = _best_window(S, H, e, 0)
            if c >= TH_COV and p >= TH_PREC: hit = e; break
        if hit is None: continue
        cand = []                                        # نفس النسخة: النهاية الأدق (بلا كلام زيادة بآخرها)
        for e in range(hit, max(-1, hit - len(S) - 4), -1):
            c, p, st = _best_window(S, H, e, 0)
            if c >= TH_COV and p >= TH_PREC: cand.append((c, p, e, st))
        c, p, e, st = max(cand)
        found[li] = (st, e, round(c, 2)); limit = st
    return found


def _frames_db(x):
    n = len(x) // HOP
    return 20 * np.log10(np.sqrt(np.mean(x[:n * HOP].reshape(n, HOP) ** 2, axis=1)) + 1e-9)


def _silences(db, min_sil=MIN_SIL):
    """وقفات يصير القص فيها: [(بداية، نهاية، أهدأ فريم)] بالفريمات.
    ≥min_sil تحت SIL_DB، أو ≥MIN_PAUSE وأهدأ نقطة فيها ≤QUIET_DB"""
    quiet = db < SIL_DB; out = []; i = 0; N = len(db)
    while i < N:
        if not quiet[i]: i += 1; continue
        j = i
        while j < N and quiet[j]: j += 1
        L = (j - i) * HOP / SR; v = i + int(np.argmin(db[i:j]))
        if L >= min_sil or (L >= MIN_PAUSE and db[v] <= QUIET_DB): out.append((i, j, v))
        i = j
    return out


def fill_holes(x, heard, transcribe, min_speech=1.5):
    """وِسبر أحياناً يطيّح مقطع كامل (طيّح أول 28 ث من تسجيل شاشة المراجعة). أي فراغ بين كلماته فيه
    ≥1.5 ث كلام بالطاقة ينفرّغ لحاله ويندمج. transcribe(صوت_مقطع) ← [{w,s,e}] نسبةً لبداية المقطع."""
    db = _frames_db(x); speech = db >= SIL_DB; dur = len(x) / SR
    hs = sorted(heard, key=lambda h: h['s']); holes, prev = [], 0.0
    for h in hs + [{'s': dur, 'e': dur}]:
        a, b = prev, h['s']
        if b - a > min_speech and speech[int(a * 100):int(b * 100)].sum() * HOP / SR >= min_speech: holes.append((a, b))
        prev = max(prev, h['e'])
    added = 0
    for a, b in holes:
        a0 = max(0.0, a - 0.1); ws = transcribe(x[int(a0 * SR):int(min(dur, b + 0.1) * SR)])
        new = [{'w': w['w'], 's': round(w['s'] + a0, 3), 'e': round(w['e'] + a0, 3)} for w in ws]
        new = [w for w in new if w['s'] >= a - 0.15 and w['e'] <= b + 0.15]
        hs += new; added += len(new)
        print(f'  ↪ وِسبر فوّت {a:.1f}→{b:.1f}s — فرّغته لحاله: {len(new)} كلمة')
    return sorted(hs, key=lambda h: h['s']), added


def detect(x, heard, lines, sr=SR, min_sil=MIN_SIL, verify=None):
    """x: صوت mono بـ48k · heard: كلمات وِسبر [{w,s,e}] · lines: نصوص أسطر السكربت.
    يرجّع {'drops': [{a,b,kind,text,line,db}], 'keep': [[a,b]...], 'extras': [...], 'warn': [...], 'missing': [...]}"""
    assert sr == SR
    db = _frames_db(x); sil = _silences(db, min_sil); dur = len(x) / SR
    silat = {v: (a, b) for a, b, v in sil}
    found = match_lines(lines, heard)
    owner = [None] * len(heard)
    for li, f in enumerate(found):
        if f:
            for k in range(f[0], f[1] + 1): owner[k] = li
    # جمل الكلام = المسافات بين السكتات الطويلة
    edges = [0] + [v for a, b, v in sil] + [len(db)]
    spans = []
    for a, b in zip(edges, edges[1:]):
        fa, fb = a, b
        if not np.any(db[fa:fb] >= SIL_DB): continue     # سكتة صافية
        spans.append((fa, fb))
    speech = (db >= SIL_DB).astype(np.int32); cs = np.concatenate([[0], np.cumsum(speech)])
    def span_of(h):                                      # الجملة اللي فيها أكثر صوت من الكلمة (توقيت وِسبر يزحف)
        fa, fb = int(h['s'] * SR / HOP), max(int(h['s'] * SR / HOP) + 1, int(np.ceil(h['e'] * SR / HOP)))
        best, bk = -1, None
        for k, (a, b) in enumerate(spans):
            lo, hi = max(a, fa), min(b, fb)
            ov = (cs[hi] - cs[lo]) + 1e-3 * (hi - lo) if hi > lo else -1
            if ov > best: best, bk = ov, k
        if bk is None and spans:
            m = (fa + fb) / 2; bk = min(range(len(spans)), key=lambda k: min(abs(spans[k][0] - m), abs(spans[k][1] - m)))
        return bk
    words_in = [[] for _ in spans]
    for k, h in enumerate(heard):
        sp = span_of(h)
        if sp is not None: words_in[sp].append(k)
    kept_sp = sorted({sp for sp, ks in enumerate(words_in) if any(owner[k] is not None for k in ks)})
    found_lines = [li for li, f in enumerate(found) if f]
    missing = [li for li, f in enumerate(found) if not f]
    drops, extras, warn = [], [], []
    spsec = lambda sp: (cs[spans[sp][1]] - cs[spans[sp][0]]) * HOP / SR      # ثواني الكلام بالجملة
    # ── قبل أول سطر وبعد آخر سطر: «داير؟» / «هم؟» تنشال كقطعة وحدة. على الطاقة مو توقيت وِسبر
    #    (وِسبر حط «داير؟» على 3.5 ث وهي من 0.6 لـ2.2). بشرط: السطر الأول (أو الأخير) انسمع، وكل اللي
    #    هناك ≤ كلمتين عربي و≤2 ث كلام — غير كذا يبقى (ممكن مقدمة زيادة يعتمدها، أو هلوسة وِسبر على ضجيج)
    edge = {}
    if kept_sp:
        for side, sps, ok in (('head', range(0, kept_sp[0]), found[0] is not None),
                              ('tail', range(kept_sp[-1] + 1, len(spans)), found[-1] is not None)):
            sps = list(sps); ks = [k for sp in sps for k in words_in[sp]]
            if not sps: continue
            txt = ' '.join(heard[k]['w'] for k in ks)
            if ok and len(ks) <= 2 and sum(spsec(sp) for sp in sps) <= 2.0 and (not ks or _arabic(txt)):
                edge[side] = sps; drops.append({'sps': sps, 'kind': 'cue', 'text': txt or '(صوت بلا كلام)', 'line': None})
            elif ks:
                extras.append({'t': round(heard[ks[0]]['s'], 2), 'text': txt})
    done = {sp for v in edge.values() for sp in v} | (set(range(0, kept_sp[0])) | set(range(kept_sp[-1] + 1, len(spans))) if kept_sp else set())
    # الجملة المعادة = نفس _sim حق find_dupes فوق (تشابه ≥60٪) بين الكلام الزايد والسطر اللي بعده
    OW = lambda ws: [_norm(t) for t in (_vnorm(w) for w in ws) if t]
    LW = lambda lis: OW([w for li in lis for w in lines[li].split()])
    gaps = {}                                            # الكلام الزايد بين سطرين محفوظين كله مع بعض
    for sp, ks in enumerate(words_in):
        if ks and sp not in done and all(owner[k] is None for k in ks):
            gaps.setdefault(sum(1 for q in kept_sp if q < sp), []).extend(ks)
    for sp, ks in enumerate(words_in):
        if not ks or sp in done: continue                 # بلا كلمات = نفس/صوت — يبقى
        if any(owner[k] is not None for k in ks):
            loose = [k for k in ks if owner[k] is None]
            if loose:                                    # كلمات زيادة لازقة بسطر — هل هي إعادة؟
                txt = ' '.join(heard[k]['w'] for k in loose)
                nxt = [li for li in found_lines if found[li][0] > loose[-1]][:2]
                G = OW(heard[k]['w'] for k in loose)
                if len(G) >= 2 and nxt and _sim(G, LW(nxt)) >= 0.6:
                    warn.append({'t': round(heard[loose[0]]['s'], 2), 'text': txt,
                                 'why': 'إعادة لازقة بالكلام بلا سكتة — ما انشالت، راجعها'})
            continue
        G = OW(heard[k]['w'] for k in ks); txt = ' '.join(heard[k]['w'] for k in ks)
        GG = OW(heard[k]['w'] for k in gaps.get(sum(1 for q in kept_sp if q < sp), ks))
        nxt = [li for li in found_lines if found[li][0] > ks[-1]][:3]
        prv = [li for li in found_lines if found[li][1] < ks[0]][-1:]
        gap_missing = [li for li in missing if (not prv or li > prv[0]) and (not nxt or li < nxt[0])]
        best_r, best_li = 0.0, None
        for j in range(len(nxt)):                        # يشبه السطر اللي بعده (أو السطرين، لو أعاد سطرين)
            R = LW(nxt[:j + 1]); r = _sim(G, R)
            if r < 0.6 and _sim(GG, R) >= 0.6 and set(G) & (set(R) - _STOP): r = _sim(GG, R)   # قطعة من إعادة انقسمت بوقفة
            if r > best_r + 1e-9: best_r, best_li = r, nxt[0]
        own = max([_sim(G, LW([li])) for li in gap_missing] or [0])
        m1 = len(G) == 1 and nxt and same(_vnorm(heard[ks[0]]['w']), _vnorm(lines[nxt[0]].split()[0]))
        if best_r >= 0.6 and best_r > own and (len(G) >= 2 or m1):
            drops.append({'sps': [sp], 'kind': 'retake', 'text': txt, 'line': best_li})
        else:
            extras.append({'t': round(heard[ks[0]]['s'], 2), 'text': txt})
    # ── تأكيد: كل مقطع بينشال ينفرّغ لحاله (بلا تلميح) ولازم يطابق — لو وِسبر زحف بالتوقيت ما نقص كلام غلط
    if verify:
        ok = []
        for d in drops:
            a0, b0 = spans[d['sps'][0]][0] * HOP / SR, spans[d['sps'][-1]][1] * HOP / SR
            V = OW(w['w'] for w in verify(x[int(a0 * SR):int(b0 * SR)]))
            if d['kind'] == 'cue':                       # بس لا يكون سطر من السكربت (وِسبر يهلوس على الضجيج فعدد الكلمات ما يفيد)
                good = not V or _sim(V, LW([0 if d['sps'][0] == 0 else len(lines) - 1])) < 0.5
            else:
                good = bool(V) and max(_sim(V, LW([d['line']])), _sim(V, OW(d['text'].split()))) >= 0.5
            d['heard_alone'] = ' '.join(V)
            if good: ok.append(d)
            else: warn.append({'t': round(a0, 2), 'text': d['text'], 'why': f'التفريغ الثاني ما طابق («{d["heard_alone"]}») — ما انشال، راجعه'})
        drops = ok
    drops.sort(key=lambda d: d['sps'][0])
    # نقاط القص: أهدأ نقطة بالسكتة قبل وبعد (حدود الجمل أصلاً عند أهدأ فريم)
    out = []
    for d in drops:
        a, b = spans[d['sps'][0]][0], spans[d['sps'][-1]][1]
        if a == 0: pa = 0
        elif b >= len(db) and a in silat:                # الذيل: آخر كلمة تاخذ ≥0.6 ث بعد موجتها (ذوق 25)
            r0, r1 = silat[a]; lo = min(r1 - 1, r0 + int(0.6 * SR / HOP))
            a = lo + int(np.argmin(db[lo:r1])); pa = (a + 0.5) * HOP / SR
        else: pa = (a + 0.5) * HOP / SR
        if d['kind'] == 'cue' and d['sps'][-1] == len(spans) - 1: b = len(db)   # الذيل لآخر الملف
        pb = dur if b >= len(db) else (b + 0.5) * HOP / SR
        da = float(db[a]) if a > 0 else None; dbb = float(db[b]) if b < len(db) else None
        ga = round((silat[a][1] - silat[a][0]) * HOP / SR, 2) if a in silat else None
        gb = round((silat[b][1] - silat[b][0]) * HOP / SR, 2) if b in silat else None
        if out and abs(out[-1]['b'] - pa) < 1e-6:
            out[-1]['b'] = pb; out[-1]['text'] += ' ‖ ' + d['text']; out[-1]['db'][1] = dbb; out[-1]['gap'][1] = gb; continue
        out.append({'a': round(pa, 3), 'b': round(pb, 3), 'kind': d['kind'], 'text': d['text'],
                    'line': d['line'], 'db': [da, dbb], 'gap': [ga, gb]})
    keep, t0 = [], 0.0
    for d in out:
        if d['a'] > t0: keep.append([round(t0, 3), d['a']])
        t0 = d['b']
    if t0 < dur: keep.append([round(t0, 3), round(dur, 3)])
    return {'drops': out, 'keep': keep, 'extras': extras, 'warn': warn,
            'missing': [lines[li] for li in missing], 'found': found}


def apply(x, drops):
    """يشيل فترات drops من x بتلاشي 8 مللي → (y, دالة وقت قديم→جديد أو None لو انشال)"""
    if not drops: return x, (lambda t: t)
    pieces, segs, pos, t0 = [], [], 0, 0
    cuts = [(int(d['a'] * SR), int(d['b'] * SR)) for d in drops]
    bounds = []
    for a, b in cuts:
        if a > t0: bounds.append((t0, a))
        t0 = b
    if t0 < len(x): bounds.append((t0, len(x)))
    for k, (a, b) in enumerate(bounds):
        sg = x[a:b].copy()
        if a > 0: sg[:FADE] *= np.linspace(0, 1, min(FADE, len(sg)))[:len(sg[:FADE])]
        if b < len(x): sg[-FADE:] *= np.linspace(1, 0, min(FADE, len(sg)))[-len(sg[-FADE:]):]
        pieces.append(sg); segs.append((a / SR, b / SR, pos / SR)); pos += len(sg)
    y = np.concatenate(pieces)
    def tmap(t):
        for a, b, p in segs:
            if a <= t <= b: return p + (t - a)
        return None
    return y, tmap


def report(res, lines=None):
    """يطبع اللي انشال واللي بقى — للمراجعة"""
    D = res['drops']
    if not D: print('  🔁 ما فيه جمل معادة بالتسجيل')
    else:
        gone = sum(d['b'] - d['a'] for d in D)
        print(f'  🔁 انشال {len(D)} مقطع ({gone:.1f} ث) — الأخيرة من كل جملة بقت:')
        for d in D:
            why = {'retake': 'إعادة', 'cue': 'كلمة برّا التصوير'}[d['kind']]
            ln = f' ← «{lines[d["line"]]}»' if lines and d.get('line') is not None else ''
            cut = ' · '.join(f'{v:.0f} dB بسكتة {g:.2f}ث' + (' ⚠قصيرة' if g < MIN_SIL else '')
                             for v, g in zip(d['db'], d['gap']) if v is not None)
            print(f'     ✂ {d["a"]:6.2f}→{d["b"]:6.2f}s  [{why}] «{d["text"]}»{ln}  (القص: {cut})')
    for e in res['extras']: print(f'  ➕ زيادة برّا السكربت بقت: {e["t"]:.2f}s «{e["text"]}»')
    for w in res['warn']: print(f'  ⚠ {w["t"]:.2f}s «{w["text"]}» — {w["why"]}')
    for m in res['missing']: print(f'  ⚠ سطر ما انسمع بالتسجيل (تأكد منه): «{m}»')


def whisper_chunker(model, prompt, tmpdir):
    """دالة تفريغ لمقطع صوت بوِسبر. لـfill_holes مرّر prompt=None: تلميح السكربت هو اللي يخلّي
    وِسبر small يطيّح أول التسجيل (تجربة شاشة المراجعة: بالتلميح فوّت 28 ث، بلاه فرّغها)"""
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'motion'))
    from voice import whisper_words, write_wav
    def tr(seg):
        p = os.path.join(tmpdir, '_hole.tmp.wav'); write_wav(p, seg)
        try: return whisper_words(p, model, prompt=prompt)
        finally: os.path.exists(p) and os.unlink(p)
    return tr


def _cli_voice():
    ap = argparse.ArgumentParser(prog='10_script_edit.py <الصوت> voice')
    ap.add_argument('audio'); ap.add_argument('cmd'); ap.add_argument('script')
    ap.add_argument('--out'); ap.add_argument('--json'); ap.add_argument('--whisper-model', default='small')
    ap.add_argument('--heard', help='كلمات وِسبر جاهزة (JSON [{w,s,e}]) بدل التفريغ')
    ap.add_argument('--dry', action='store_true')
    a = ap.parse_args()
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'motion'))
    from voice import decode, write_wav
    lines = load_script(a.script)
    x = decode(os.path.abspath(a.audio))
    print(f'🎙  {os.path.basename(a.audio)} ({len(x)/SR:.1f}s) · السكربت {len(lines)} سطر')
    prompt = ' '.join(lines)[:600]; tmpdir = os.path.dirname(os.path.abspath(a.out or a.json or a.audio))
    tr = whisper_chunker(a.whisper_model, prompt, tmpdir)
    heard = json.load(open(a.heard, encoding='utf-8')) if a.heard else tr(x)
    heard, _ = fill_holes(x, heard, whisper_chunker(a.whisper_model, None, tmpdir))
    res = detect(x, heard, lines, verify=whisper_chunker(a.whisper_model, None, tmpdir))
    report(res, lines)
    if a.json:
        J = {k: res[k] for k in ('drops', 'keep', 'extras', 'warn', 'missing')}
        json.dump(J, open(a.json, 'w', encoding='utf-8'), ensure_ascii=False, indent=1); print('  ✅ ' + a.json)
    if a.out and not a.dry:
        y, _ = apply(x, res['drops']); write_wav(a.out, y)
        print(f'  ✅ {a.out}  ({len(x)/SR:.1f}s ← {len(y)/SR:.1f}s)')


# ── الإعادة بفيديو الكلام (بلا سكربت) — على مستوى الكلمات، مو كروت الكابشن: جملة طويلة تنقسم على 3 كروت
#    وتنعاد ما تطلع بمقارنة كرت بكرت. كتلة A تنشال لو اللي بعدها على طول يبدأ من أولها ويقولها كاملة مرة ثانية.
def _eq(a, b):   # أضيق من same(): «تصوّر/تصير» مو نفس الكلمة، بس «قدرنا/قدرناه» غلط تفريغ
    if a == b or (_variants(a) & _variants(b)): return True
    return min(len(a), len(b)) >= 4 and difflib.SequenceMatcher(None, a, b).ratio() >= 0.8
_EQC = {}
def _eqc(a, b):
    k = (a, b)
    if k not in _EQC: _EQC[k] = _eq(a, b)
    return _EQC[k]
def _lcs_idx(A, B):
    """مواقع التطابق المرتب [(i, j)]"""
    n, m = len(A), len(B); T = [[0] * (m + 1) for _ in range(n + 1)]
    for i in range(n - 1, -1, -1):
        for j in range(m - 1, -1, -1):
            T[i][j] = T[i + 1][j + 1] + 1 if _eqc(A[i], B[j]) else max(T[i + 1][j], T[i][j + 1])
    out, i, j = [], 0, 0
    while i < n and j < m:
        if _eqc(A[i], B[j]) and T[i][j] == T[i + 1][j + 1] + 1: out.append((i, j)); i += 1; j += 1
        elif T[i + 1][j] >= T[i][j + 1]: i += 1
        else: j += 1
    return out
MAXW = 30
def _is_retake(A, B):
    """A كتلة الكلام القديمة · B الكلام اللي بعدها على طول (مطبّعة).
    'sure' = تنشال بروحها · 'maybe' = كلود يحكم من المعنى · None"""
    n = len(A); ca = [w for w in A if w not in _STOP]
    if n < 2 or not ca or len(B) < 2 or not _eqc(A[0], B[0]): return None   # لازم يرجع لأول الجملة نفسه
    if n == 2: return 'maybe' if A[0] != A[1] and _eqc(A[1], B[1]) else None   # «لو تبي | لو تبي تبيع» (وممكن «كل يوم، كل يوم»)
    best = None
    for L in range(max(2, n - 3), n + 5):                   # النسخة الجديدة ممكن تزيد أو تنقص كم كلمة
        m = _lcs_idx(A, B[:L]); k = len(m)
        if not m or k / min(L, len(B)) < 0.6: continue
        cov = k / n; cont = sum(1 for i, _ in m if A[i] not in _STOP)
        if cont < 2: continue
        if cov == 1: best = 'sure' if n >= 4 else (best or 'maybe')      # 3 كلمات ممكن تأكيد مقصود: «ما عندي وقت»
        elif n >= 4 and cov >= 0.6 and m[-1][0] == n - 1:
            ja, jb = "".join(A), "".join(B[:L]); num = lambda t: re.findall(r"\d+", t)
            close = difflib.SequenceMatcher(None, ja, jb).ratio() >= 0.9 and num(ja) == num(jb)   # نفس الكلام وغلط التفريغ بس
            best = 'sure' if close else (best or 'maybe')                 # «30 حبة / 90 حبة» مو إعادة
        if best == 'sure': break
    return best
def find_retakes(W):
    """W: كلمات مرتبة [{t,s,e}]. يرجّع (أكيد، مشكوك): [(i, j, بداية الجديدة)] — الكلمات i..j-1 نسخة قديمة.
    مرتين أو ثلاث أو أكثر: كل القديم يطلع والأخيرة تبقى."""
    N = [_vnorm(_norm(w["t"])) for w in W]; alive = [i for i in range(len(W)) if N[i]]
    sure, maybe = [], {}
    def scan():
        for q in range(len(alive) - 2, 1, -1):              # من الآخر للأول
            for p in range(max(0, q - MAXW), q - 1):         # أطول كتلة أول
                if not _eqc(N[alive[p]], N[alive[q]]): continue
                ia, ib = alive[p:q], alive[q:q + MAXW + 5]
                r = _is_retake([N[x] for x in ia], [N[x] for x in ib])
                if r == 'sure': sure.append((ia[0], ia[-1] + 1, ib[0])); del alive[p:q]; return True
                if r == 'maybe': maybe.setdefault(ia[0], (ia[0], ia[-1] + 1, ib[0]))
        return False
    while scan(): maybe.clear()
    mb = []
    for v in sorted(maybe.values()):                        # متداخلين = نفس التكرار: أولهم يكفي
        if not mb or v[0] >= mb[-1][1]: mb.append(v)
    return sorted(sure), mb


def _cli_cards():
    caps = load("caps.json"); cards = caps["cards"]
    def line(i, c):
        txt = " ".join(w["t"] for w in c["w"])
        return f"{i+1:>3}  [{int(c['s']//60):02d}:{c['s']%60:05.2f}]  {txt}"

    def maybe_print(ws, mb):
        t = lambda a, b: " ".join(w["t"] for w in ws[a:b])
        print("\n🤔 تشابه مو أكيد — احكم من المعنى: إعادة؟ شيلها بلا سؤال (retakes <رقم>). تكرار مقصود أو جملتين مختلفتين؟ خلها.")
        for k, (a, b, j) in enumerate(mb, 1): print(f"   {k})  {ws[a]['s']:.2f}s  «{t(a, b)}»  ← بعدها «{t(j, min(len(ws), j + b - a + 4))}»")

    # ── show ──────────────────────────────────────────────────────────────────
    if CMD == "show":
        mk = P("retakes.json"); src_t = os.path.getmtime(P("a.json")) if os.path.exists(P("a.json")) else 0
        if not DRY and "--keep-retakes" not in sys.argv and os.path.exists(P("cut.json")) and not (os.path.exists(mk) and os.path.getmtime(mk) >= src_t):
            import subprocess                                # أول مرة: الجمل المعادة تنشال بروحها (undo يرجعها وما تنشال ثاني مرة)
            subprocess.run([sys.executable, os.path.abspath(__file__), W, "retakes"], check=True); print()
            caps = load("caps.json"); cards = caps["cards"]
        body = ("# احذف أي سطر ما تبيه بالفيديو، واحفظ الملف، ثم:  python 10_script_edit.py <work> apply\n"
                "# (لا تغيّر الأرقام — هي اللي تربط السطر بمقطعه)\n\n"
                + "\n".join(line(i, c) for i, c in enumerate(cards)) + "\n")
        if not DRY: open(P("script.txt"), "w", encoding="utf-8").write(body)
        print(body)
        print(f"المدة الحالية: {caps['total']:.2f} ثانية · {len(cards)} جملة")
        _, mb = find_retakes([w for c in cards for w in c["w"]])
        if mb: maybe_print([w for c in cards for w in c["w"]], mb)
        sys.exit(0)

    if CMD == "dupes":
        d = find_dupes(cards)
        if not d: print("ما فيه جملة معادة."); sys.exit(0)
        for i, j, r in d:
            print(f"{i+1} ← {j+1}  (تشابه {r*100:.0f}٪)")
            print(f"   {i+1}: " + " ".join(w['t'] for w in cards[i]['w']))
            print(f"   {j+1}: " + " ".join(w['t'] for w in cards[j]['w']))
        print("\nلحذف الأولى من كل زوج:  drop " + " ".join(str(i+1) for i,_,_ in d))
        sys.exit(0)

    if CMD == "undo":
        n = 0
        for f in ("cut.json", "caps.json", "sfx.json", "a.json"):
            if os.path.exists(P(f + ".bak")): shutil.copy(P(f + ".bak"), P(f)); n += 1
        print(f"↩️ رجّعت {n} ملفاً لآخر نسخة." if n else "ما فيه نسخة سابقة.")
        sys.exit(0)

    # ── tighten: شد السكتات بين الكلمات (6.13 — ريل بنتا: «سكتات قاعدة تصير… خلهم مترابطين، الرذم سريع») ──
    def _opt(k, d):
        for a in sys.argv[3:]:
            if a.startswith("--" + k + "="): return a.split("=", 1)[1]
        return d
    def timeline_wav():                                  # صوت التايم-لاين الحالي = مقاطع cut.json من src.mov
        import subprocess, tempfile
        ck = load("cut.json")["keep"]; wav = tempfile.mktemp(suffix=".wav"); fc = []
        for i, (a, b) in enumerate(ck): fc.append(f"[0:a]atrim={a:.3f}:{b:.3f},asetpts=PTS-STARTPTS[s{i}]")
        fc.append("".join(f"[s{i}]" for i in range(len(ck))) + f"concat=n={len(ck)}:v=0:a=1[o]")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", P("src.mov"), "-filter_complex", ";".join(fc), "-map", "[o]", "-ac", "1", wav], check=True)
        return wav
    def vo_cut(name):                                    # يشيل merged من ملف الفويس ويزحف a.json وcaps.json (tighten وretakes)
        import subprocess
        src = VO if os.path.isabs(VO) else P(VO); keep, t0 = [], 0.0
        for a, b in merged:
            if a > t0: keep.append([t0, a])
            t0 = b
        keep.append([t0, caps["total"] + 5])
        fc, labs = [], []
        for i, (a, b) in enumerate(keep):
            fc.append(f"[0:a]atrim={a:.3f}:{b:.3f},asetpts=PTS-STARTPTS,afade=t=in:d=0.008,areverse,afade=t=in:d=0.008,areverse[s{i}]"); labs.append(f"[s{i}]")
        fc.append("".join(labs) + f"concat=n={len(keep)}:v=0:a=1[o]")
        out = P(name)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src, "-filter_complex", ";".join(fc), "-map", "[o]", "-ar", "48000", out], check=True)
        if os.path.exists(P("a.json")):
            aj = load("a.json")
            for sg in aj.get("segments", []):
                if CMD == "retakes" and sg.get("words"):   # كلمات النسخة القديمة تطلع من التفريغ بعد
                    sg["words"] = [w for w in sg["words"] if not inside((w["start"] + w["end"]) / 2)]
                    sg["text"] = " ".join(w["word"].strip() for w in sg["words"] if "word" in w) or sg.get("text", "")
                sg["start"], sg["end"] = round(shift(sg["start"]), 3), round(shift(sg["end"]), 3)
                for w in sg.get("words", []): w["start"], w["end"] = round(shift(w["start"]), 3), round(shift(w["end"]), 3)
            if CMD == "retakes": aj["segments"] = [g for g in aj.get("segments", []) if g.get("words") or "words" not in g]
            save("a.json", aj)
        new_cards = [{"s": round(shift(c["s"]), 3), "e": round(shift(c["e"]), 3),
                      "w": [{**w, "s": round(shift(w["s"]), 3), "e": round(shift(w["e"]), 3)} for w in c["w"]]} for c in cards]
        for i in range(len(new_cards) - 1):
            if new_cards[i]["e"] > new_cards[i + 1]["s"]: new_cards[i]["e"] = round(new_cards[i + 1]["s"] - 0.02, 3)
        save("caps.json", {"total": round(caps["total"] - gone, 3), "cards": new_cards})
    TIGHT = CMD == "tighten"
    if TIGHT:
        GAP, OVER, VO = float(_opt("gap", 0.10)), float(_opt("over", 0.16)), _opt("vo", None)
        import subprocess, tempfile, re as _re2
        DB = float(_opt("db", -35))
        ws_all = sorted((w for c in cards for w in c["w"]), key=lambda w: w["s"])
        # السكوت من موجة الصوت نفسه (نهايات الكلمات بالتفريغ ممدودة فوق السكوت — ما ينعتمد عليها)
        if VO: wav = VO if os.path.isabs(VO) else P(VO)
        else:   # صوت التايم-لاين الحالي = مقاطع cut.json من src.mov
            wav = timeline_wav()
        log = subprocess.run(["ffmpeg", "-v", "info", "-i", wav, "-af", f"silencedetect=noise={DB}dB:d={OVER}", "-f", "null", "-"], capture_output=True, text=True).stderr
        st = [float(x) for x in _re2.findall(r"silence_start: ([0-9.]+)", log)]; en = [float(x) for x in _re2.findall(r"silence_end: ([0-9.]+)", log)]
        starts = [w["s"] for w in ws_all]; merged = []
        for a, b in zip(st, en):   # بداية الكلمة بالتفريغ تسبق نطقها أحياناً — نتجاهلها؛ بس كلمة كاملة داخل السكوت = كلام واطي، لا تلمسه
            if any(a + 0.03 < w["s"] and w["e"] < b - 0.03 for w in ws_all): continue
            if not starts or b <= starts[0]: lo, hi = 0.0, b - 0.12             # هوا بأول الصوت
            elif a >= ws_all[-1]["e"]: continue                                   # آخر الصوت: يتعامل معه tail
            else: lo, hi = a + GAP * 0.6, b - GAP * 0.4                         # يبقى GAP: أكثره بعد الكلمة (النَّفَس)
            if hi - lo > 0.02: merged.append([round(max(0.0, lo), 3), round(hi, 3)])
        gone = sum(b - a for a, b in merged)
        def shift(t): return t - sum(min(t, b) - a for a, b in merged if a < t)
        def inside(t): return any(a - 1e-6 <= t <= b + 1e-6 for a, b in merged)
        print(f"🫁 {len(merged)} سكتة أطول من {OVER} ث تنشد لـ{GAP} · المدة {caps['total']:.2f} → {caps['total'] - gone:.2f} (‎-{gone:.2f})")
        if not merged: sys.exit("ما فيه سكتة تنشد — بلا تغيير.")
        if DRY: sys.exit(0)
        if VO:   # فويس فوق لقطات: نشد الصوت نفسه، والمونتاج ينبني بعدها على الأوقات الجديدة (بلا قفزات بنص اللقطة)
            vo_cut("vo_tight.wav")
            json.dump({"gap": GAP, "over": OVER, "src": VO, "cut": merged}, open(P("tight.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
            print(f"""✅ vo_tight.wav جاهز ({caps['total'] - gone:.2f} ث) · a.json وcaps.json بالأوقات الجديدة (الأصل .orig)
   الحين ابنِ المونتاج (12_montage.py) على هالأوقات: كل لقطة تبدأ على كلمة — والصوت vo_tight.wav.
   ⚠️ لقطة يتكلم فيها قدام الكاميرا: صوتها من ملفها، لا تشدّه (حطها بالمونتاج بصوتها وسنكها).""")
            sys.exit(0)
        drop = set()

    # ── retakes: الجمل المعادة تنشال والأخيرة تبقى ─────────────────────────────
    RETK = CMD == "retakes"
    if RETK:
        import subprocess, tempfile
        VO = _opt("vo", None); ws = [w for c in cards for w in c["w"]]
        sure, mb = find_retakes(ws); picked = [mb[int(a) - 1] for a in ARGS if a.isdigit() and 0 < int(a) <= len(mb)]
        if VO: wav = VO if os.path.isabs(VO) else P(VO)
        else: wav = timeline_wav()
        raw = subprocess.run(["ffmpeg", "-v", "error", "-i", wav, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
        db = _frames_db(np.frombuffer(raw, np.float32)); floor = float(np.percentile(db, 75)) - 14    # هدوء = تحت مستوى كلامه بـ14
        def quiet(lo, hi):                                   # أهدأ نقطة حول حد الجملة (توقيت وِسبر يزحف)
            a, b = max(0, int(lo * 100)), min(len(db), int(hi * 100) + 1)
            if b <= a: return None
            k = a + int(np.argmin(db[a:b])); return ((k + 0.5) / 100, float(db[k]))
        merged, gone_w, rep, glued = [], set(), [], []
        for a, b, j in sorted(sure + picked):
            pa = (0.0, -99.0) if a == 0 else quiet(min(ws[a - 1]["e"], ws[a]["s"]) - 0.12, ws[a]["s"] + 0.10)
            pb = quiet(min(ws[b - 1]["e"], ws[j]["s"]) - 0.12, ws[j]["s"] + 0.10)
            txt = " ".join(w["t"] for w in ws[a:b])
            if not pa or not pb or pa[1] > floor or pb[1] > floor or pb[0] - pa[0] < 0.1: glued.append((ws[a]["s"], txt)); continue
            merged.append([round(pa[0], 3), round(pb[0], 3)]); gone_w |= set(range(a, b)); rep.append({"a": merged[-1][0], "b": merged[-1][1], "text": txt, "kept": " ".join(w["t"] for w in ws[j:j + b - a + 3])})
        merged.sort(); mm = []
        for a, b in merged:
            if mm and a - mm[-1][1] < 0.02: mm[-1][1] = max(mm[-1][1], b)
            else: mm.append([a, b])
        merged = mm; gone = sum(b - a for a, b in merged)
        def shift(t): return t - sum(min(t, b) - a for a, b in merged if a < t)
        def inside(t): return any(a - 1e-6 <= t <= b + 1e-6 for a, b in merged)
        print(f"🔁 الجمل المعادة: انشال {len(rep)} — الأخيرة تبقى (‎-{gone:.2f} ث)" if rep else "🔁 ما فيه جملة معادة أكيدة.")
        for r in rep: print(f"   ✂️ {r['a']:.2f}→{r['b']:.2f}  «{r['text']}»  ← بقت «{r['kept']}»")
        for t, x in glued: print(f"   ⚠️ {t:.2f}s «{x}» إعادة لازقة بالكلام بلا وقفة — ما انشالت عشان ما ينقص صوته، راجعها")
        for w in ws:                                         # «تم» 1.8 ث = وِسبر بلع بداية انقطعت («عطر ليد تم شغـ… عطر ليد تم تصميمه»)
            if w["e"] - w["s"] > 1.3 and len(_vnorm(w["t"])) <= 4 and not re.search(r"\d", w["t"]):
                print(f"   👂 {w['s']:.2f}s «{w['t']}» مدتها {w['e'] - w['s']:.1f} ث — ممكن التفريغ بلع إعادة هني، فرّغ هالثواني لحالها")
        rest = [m for m in mb if m not in picked]
        if rest: maybe_print(ws, rest)
        if not DRY: json.dump({"removed": rep, "glued": [x for _, x in glued]}, open(P("retakes.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        if not rep or DRY: sys.exit(0)
        k, nc = 0, []                                        # شيل الكلمات القديمة من الكروت (الإعادة ما تمشي على حدود الكروت)
        for c in cards:
            kw = [w for q, w in enumerate(c["w"]) if k + q not in gone_w]; n0 = len(c["w"]); k += n0
            if kw: nc.append({**c, "w": kw, "s": c["s"] if kw[0] is c["w"][0] else kw[0]["s"], "e": c["e"] if kw[-1] is c["w"][-1] else kw[-1]["e"]})
        cards[:] = nc
        if VO:
            vo_cut("vo_clean.wav"); print(f"✅ vo_clean.wav جاهز ({caps['total'] - gone:.2f} ث) بلا إعادات · a.json وcaps.json بالأوقات الجديدة — كمّل عليه (tighten --vo=vo_clean.wav)")
            os.utime(P("retakes.json")); sys.exit(0)
        drop = set(); TIGHT = True                           # نفس مسار tighten تحت: فترات جاهزة بـmerged

    # ── أي جُمل تنشال؟ ────────────────────────────────────────────────────────
    if TIGHT: pass
    elif CMD == "drop":
        drop = {int(a) - 1 for a in ARGS}
    elif CMD == "keep":
        keep_i = {int(a) - 1 for a in ARGS}
        drop = {i for i in range(len(cards)) if i not in keep_i}
    elif CMD == "apply":
        if not os.path.exists(P("script.txt")): sys.exit("❌ ما فيه script.txt — شغّل show أول")
        alive = set()
        for ln in open(P("script.txt"), encoding="utf-8"):
            ln = ln.strip()
            if not ln or ln.startswith("#"): continue
            head = ln.split(None, 1)[0]
            if head.isdigit(): alive.add(int(head) - 1)
        drop = {i for i in range(len(cards)) if i not in alive}
    else:
        sys.exit("الأوامر: show · retakes · dupes · drop · keep · apply · undo · tighten")

    drop = {i for i in drop if 0 <= i < len(cards)}
    if not drop and not TIGHT: sys.exit("ما فيه جملة تنشال — بلا تغيير.")
    if len(drop) == len(cards): sys.exit("❌ هذا يشيل الفيديو كله — ألغيت.")

    # ── فترات الحذف على التايم-لاين الحالي ────────────────────────────────────
    if not TIGHT:   # drop/keep/apply: فترات الجُمل المحذوفة (tighten حسبها فوق)
        iv = []
        for i in sorted(drop):
            c = cards[i]
            a = max(0.0, c["w"][0]["s"] - PAD_L)
            b = min(caps["total"], c["w"][-1]["e"] + PAD_R)
            if i + 1 < len(cards):                       # لا تاكل بداية الجملة اللي بعدها
                b = min(b, cards[i + 1]["w"][0]["s"] - 0.02)
            if b > a: iv.append([a, b])
        iv.sort(); merged = []
        for a, b in iv:
            if merged and a - merged[-1][1] < 0.05: merged[-1][1] = max(merged[-1][1], b)
            else: merged.append([a, b])
        gone = sum(b - a for a, b in merged)

        def shift(t):                                    # وقت جديد بعد الحذف
            return t - sum(min(t, b) - a for a, b in merged if a < t)
        def inside(t):
            return any(a - 1e-6 <= t <= b + 1e-6 for a, b in merged)

        print("راح ينشال:")
        for i in sorted(drop): print("  ✂️ " + line(i, cards[i]).strip())
        print(f"المدة: {caps['total']:.2f} → {caps['total']-gone:.2f} ثانية (‎-{gone:.2f})")
        if DRY: sys.exit(0)

    # ── 1) cut.json: نقل فترات الحذف لزمن الفيديو الأصلي ─────────────────────
    cut = load("cut.json"); keep = [list(x) for x in cut["keep"]]
    off, acc = [], 0.0
    for a, b in keep: off.append(acc); acc += b - a
    src_del = []
    for ds, de in merged:
        for i, (a, b) in enumerate(keep):
            s0, s1 = off[i], off[i] + (b - a)
            lo, hi = max(ds, s0), min(de, s1)
            if hi > lo: src_del.append([a + (lo - s0), a + (hi - s0)])
    new_keep = []
    for a, b in keep:
        parts = [[a, b]]
        for ds, de in src_del:
            out = []
            for x, y in parts:
                if de <= x or ds >= y: out.append([x, y]); continue
                if ds > x: out.append([x, ds])
                if de < y: out.append([de, y])
            parts = out
        new_keep += [p for p in parts if p[1] - p[0] >= (0.04 if TIGHT else MIN_SEG)]
    cut["keep"] = new_keep
    cut["total"] = round(sum(b - a for a, b in new_keep), 3)
    save("cut.json", cut)

    # ── 2) caps.json: شيل الجُمل وازحف الباقي ────────────────────────────────
    new_cards = []
    for i, c in enumerate(cards):
        if i in drop: continue
        ws = [{**w, "s": round(shift(w["s"]), 3), "e": round(shift(w["e"]), 3)} for w in c["w"]]
        new_cards.append({"s": round(shift(c["s"]), 3), "e": round(shift(c["e"]), 3), "w": ws})
    for i in range(len(new_cards) - 1):              # لا تتداخل الكروت بعد الزحف
        if new_cards[i]["e"] > new_cards[i + 1]["s"]:
            new_cards[i]["e"] = round(new_cards[i + 1]["s"] - 0.02, 3)
    # المدة النهائية = طول الفيديو الفعلي بعد القص (لا الحساب النظري) حتى ما يطلع فريم زايد
    new_total = round(min(caps["total"] - gone, cut["total"] + float(cut.get("tail",0) or 0)), 3)
    save("caps.json", {"total": new_total, "cards": new_cards})

    # ── 3) sfx.json: أوقات المؤثرات ──────────────────────────────────────────
    if os.path.exists(P("sfx.json")):
        sfx = load("sfx.json"); moved = 0; killed = 0
        for k, v in list(sfx.items()):
            if not isinstance(v, list): continue
            out = []
            for t in v:   # رقم، أو [وقت، …] (fx/counter)
                t0 = t if isinstance(t, (int, float)) else (t[0] if isinstance(t, list) and t and isinstance(t[0], (int, float)) else None)
                if t0 is None: out.append(t); continue
                if inside(t0): killed += 1; continue
                out.append(round(shift(t0), 3) if t is t0 else [round(shift(t0), 3)] + t[1:]); moved += 1
            sfx[k] = out
        save("sfx.json", sfx)
        print(f"المؤثرات: {moved} انزاحت · {killed} انشالت")

    print(f"""
✅ تم. الحين أعد بناء الفيديو:
   python scripts/03_cut_zoom.py {W}                    (يقص ويطلّع فريمات vfr بنفسه)
   node scripts/04_render_frames.js {W} all --force     (أو 04b_remotion.sh {W} render)
⚠️ لو كنت مصمّماً مشاهد بأوقات ثابتة — أوقاتها انزاحت، راجعها.
↩️ للتراجع: python scripts/10_script_edit.py {W} undo""")


if __name__ == "__main__":
    _cli_voice() if CMD == "voice" else _cli_cards()
