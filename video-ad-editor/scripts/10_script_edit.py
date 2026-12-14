# -*- coding: utf-8 -*-
"""شيل أي جملة من الفيديو بحذفها من النص.

    python 10_script_edit.py <work> show              # يطبع الجُمل مرقّمة (وينبّه للجُمل المعادة)
    python 10_script_edit.py <work> dupes             # الجُمل المعادة وحدها
    python 10_script_edit.py <work> drop 3 7 12       # يشيل هالجُمل من الفيديو
    python 10_script_edit.py <work> keep 1 2 5 6      # يبقي هذي بس ويشيل الباقي
    python 10_script_edit.py <work> apply             # يقرأ script.txt المعدّل ويشيل الناقص منه
    python 10_script_edit.py <work> undo              # يرجّع آخر تعديل
    python 10_script_edit.py <work> tighten           # 6.13: أي سكتة بين كلمتين أطول من 0.16 ث تصير 0.10 (إيقاع الإعلان بلا هوا)
         --gap=0.10 --over=0.16                       #   (الطول اللي يبقى · من وين تبدأ تنشد)
         --vo=aud/voice.wav                           #   فويس فوق لقطات: يشد الصوت نفسه قبل المونتاج ← vo_tight.wav + a.json/caps.json بالأوقات الجديدة
         --db=-35                                     #   حد السكوت (صوت فيه ضجيج غرفة؟ ارفعه لـ-30)
    (أضف --dry لأي أمر: يوريك النتيجة بلا ما يغيّر شي)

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

W = os.path.abspath(sys.argv[1])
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

caps = load("caps.json"); cards = caps["cards"]
def line(i, c):
    txt = " ".join(w["t"] for w in c["w"])
    return f"{i+1:>3}  [{int(c['s']//60):02d}:{c['s']%60:05.2f}]  {txt}"

# ── show ──────────────────────────────────────────────────────────────────
if CMD == "show":
    body = ("# احذف أي سطر ما تبيه بالفيديو، واحفظ الملف، ثم:  python 10_script_edit.py <work> apply\n"
            "# (لا تغيّر الأرقام — هي اللي تربط السطر بمقطعه)\n\n"
            + "\n".join(line(i, c) for i, c in enumerate(cards)) + "\n")
    if not DRY: open(P("script.txt"), "w", encoding="utf-8").write(body)
    print(body)
    print(f"المدة الحالية: {caps['total']:.2f} ثانية · {len(cards)} جملة")
    d = find_dupes(cards)
    if d:
        print("\n🔁 جُمل يبدو إنك أعدتها — والغالب إن الأولى هي الغلط:")
        for i, j, r in d:
            print(f"   {i+1} ← {j+1}  (تشابه {r*100:.0f}٪)")
            print(f"      {i+1}: " + " ".join(w['t'] for w in cards[i]['w']))
            print(f"      {j+1}: " + " ".join(w['t'] for w in cards[j]['w']))
        print("   الاقتراح: drop " + " ".join(str(i+1) for i,_,_ in d) + "   (اعرضه على المستخدم قبل التنفيذ)")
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
TIGHT = CMD == "tighten"
if TIGHT:
    GAP, OVER, VO = float(_opt("gap", 0.10)), float(_opt("over", 0.16)), _opt("vo", None)
    import subprocess, tempfile, re as _re2
    DB = float(_opt("db", -35))
    ws_all = sorted((w for c in cards for w in c["w"]), key=lambda w: w["s"])
    # السكوت من موجة الصوت نفسه (نهايات الكلمات بالتفريغ ممدودة فوق السكوت — ما ينعتمد عليها)
    if VO: wav = VO if os.path.isabs(VO) else P(VO)
    else:   # صوت التايم-لاين الحالي = مقاطع cut.json من src.mov
        ck = load("cut.json")["keep"]; wav = tempfile.mktemp(suffix=".wav"); fc = []
        for i, (a, b) in enumerate(ck): fc.append(f"[0:a]atrim={a:.3f}:{b:.3f},asetpts=PTS-STARTPTS[s{i}]")
        fc.append("".join(f"[s{i}]" for i in range(len(ck))) + f"concat=n={len(ck)}:v=0:a=1[o]")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", P("src.mov"), "-filter_complex", ";".join(fc), "-map", "[o]", "-ac", "1", wav], check=True)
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
        out = P("vo_tight.wav")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src, "-filter_complex", ";".join(fc), "-map", "[o]", "-ar", "48000", out], check=True)
        if os.path.exists(P("a.json")):
            aj = load("a.json")
            for sg in aj.get("segments", []):
                sg["start"], sg["end"] = round(shift(sg["start"]), 3), round(shift(sg["end"]), 3)
                for w in sg.get("words", []): w["start"], w["end"] = round(shift(w["start"]), 3), round(shift(w["end"]), 3)
            save("a.json", aj)
        new_cards = [{"s": round(shift(c["s"]), 3), "e": round(shift(c["e"]), 3),
                      "w": [{**w, "s": round(shift(w["s"]), 3), "e": round(shift(w["e"]), 3)} for w in c["w"]]} for c in cards]
        for i in range(len(new_cards) - 1):
            if new_cards[i]["e"] > new_cards[i + 1]["s"]: new_cards[i]["e"] = round(new_cards[i + 1]["s"] - 0.02, 3)
        save("caps.json", {"total": round(caps["total"] - gone, 3), "cards": new_cards})
        json.dump({"gap": GAP, "over": OVER, "src": VO, "cut": merged}, open(P("tight.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        print(f"""✅ vo_tight.wav جاهز ({caps['total'] - gone:.2f} ث) · a.json وcaps.json بالأوقات الجديدة (الأصل .orig)
   الحين ابنِ المونتاج (12_montage.py) على هالأوقات: كل لقطة تبدأ على كلمة — والصوت vo_tight.wav.
   ⚠️ لقطة يتكلم فيها قدام الكاميرا: صوتها من ملفها، لا تشدّه (حطها بالمونتاج بصوتها وسنكها).""")
        sys.exit(0)
    drop = set()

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
    sys.exit("الأوامر: show · dupes · drop · keep · apply · undo · tighten")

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
