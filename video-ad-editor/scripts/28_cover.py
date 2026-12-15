# -*- coding: utf-8 -*-
"""كفر الريل (v2 — 3 أكتوبر 2026) — ويتحط أول فريم بالفيديو
   python3 28_cover.py <work> "سطر أول|*سطر ثاني ملوّن*" ["سطر صغير فوقه"]
        [--photo me.png]            صورته مقصوصة (خلفية شفافة) — من عنده
        [--cut]                     صورته من الفيديو: أحسن فريم مقصوص (_cutout.py — ماك) على خلفية كريمية
        (بلا الاثنين: الفريم كامل بخلفيته — اسأل المستخدم أول: «آخذ صورتك من الفيديو ولا عندك صور تعطيني؟»)
        [--video src.mov] [--t 3.2] [--n 16]   مصدر الفريم (بدون --t: فريم فيه وجه المتكلم أكبر وأوضح — مو شخص ثاني بالبي-رول)
        [--no-bank]                 لا تاخذ من بنك الصور (لو عنده بنك)
        [--bg "#F0EEE6"]            لون الخلفية مع --photo/--cut (الافتراضي كريمي مثل كلود · "video" = لون خلفية الفيديو نفسه)
        [--x manychat.png]          شعار عليه ✕ (اللي تركته / الخطأ)
        [--ok zorcha.png]           شعار عليه ✓ (البديل / الصح)
        [--first ad-master.mp4]     يركّب الكفر أول فريم بالفيديو ← <الاسم>-cover.mp4
        [--hold 0.1]                مدة الكفر بأول الفيديو (ثواني)

   ⛔ قاعدة المربع الآمن (ماجد 3 أكتوبر): الريل 9:16 بس انستقرام يعرضه بالبروفايل 4:5 (وأحياناً 1:1).
      كل اللي لازم ينشاف — الوجه والكلام والشعارات — داخل مربع 1080×1080 بنص الصورة (y من 420 لين 1500).
      المربع وهمي: لا إطار ولا خط. برّاه خلفية بس (أو كمّلة الجسم).
   الكلام هوك مختصر (سطرين + سطر صغير) على الصدر أو تحته شوي.
   🙂 6.0: الوجه ما يتغطى أبداً — السكربت يرصد الوجه (ماك) ويصغّر الصورة المقصوصة أو يرفع الفريم لين الذقن فوق أعلى الكلام بـ30px.
   📏 أحجام تنقرا بشبكة الجوال (بحث + قياس شاشة ماجد 3 أكتوبر — references/thumbnails.md):
      الكفر ينعرض ≈ 0.12 من حجمه، وأصغر خط مقروء 11 نقطة ⇒ ولا نص تحت 91 بكسل.
      العنوان العربي ≥ 170 · السطر الصغير ≥ 110 · الشعار ≥ 200 · 5 كلمات بالكثير · بلا الحساب (ما ينقرا ومكانه البروفايل).
   ✕/✓ مو قاعدة: بس لو العنوان «من كذا لكذا» (ترك شي لشي). الشعارات صف تحت الوجه — مو على الراس.
   🖼️ 6.12 بنك الصور: لو المستخدم عنده بنك صور مفرغة (identity.photoBank بـprofile.json، أو VAE_PHOTO_BANK،
      أو ~/.video-ad-editor/photos/bank.json) — بلا --photo الكفر ياخذ من البنك الصورة اللي تناسب العنوان، ولا فريم من الفيديو أبداً
      (حتى مع --cut). بلا بنك = الطريقة القديمة. أوامر البنك:
        python3 28_cover.py bank                              القائمة بالأوصاف (+ وين البنك)
        python3 28_cover.py bank pick "موضوع الفيديو" [--n 3] [--work W] [--use p07]
              يرتّب الصور حسب الموضوع (الأوصاف والوسوم) ويبعد عن آخر المستخدمة. --work يكتبها بـtheme.json (outro.photo) لكرت الختام
        python3 28_cover.py bank add صورة.png … [--dir مجلد]   يضيف صور مفرغة (يقص الفاضي ويصغّر لـ2600) ← بعدها describe
        python3 28_cover.py bank describe p07 "وصف" --tags "كاميرا,تصوير" [--outfit "…"] [--pose "…"]
        python3 28_cover.py bank sheet                        لوحة مرقّمة بكل الصور (bank_sheet.jpg) — شوفها قبل ما تختار
   يطلّع: cover.jpg (1080×1920) + cover_grid.jpg (معاينة: 9:16 · 4:5 · 1:1 جنب بعض) — اعرض الثانية."""
import sys, os, json, subprocess, tempfile, html
import numpy as np
from PIL import Image

SQ0, SQ1 = 420, 1500          # المربع الآمن 1:1 بنص 9:16
VF_FRAMES, VF_ENCODE = [__import__("re").search(_n + r"='([^']+)'", open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "_compat.sh"), encoding="utf-8").read()).group(1) for _n in ("VF_FRAMES", "VF_ENCODE")]   # 🎨 ألوان مطابقة للأصل — المصدر الواحد _compat.sh

# ---------- 🖼️ 6.12 بنك الصور المفرغة (كفر + ختام) — المسار من إعدادات المستخدم، ولا مسار ثابت بالكود ----------
def bank_dir():
    """مجلد البنك أو None: VAE_PHOTO_BANK ← profile.identity.photoBank ← ~/.video-ad-editor/photos (لو فيه bank.json)."""
    home = os.path.join(os.path.expanduser("~"), ".video-ad-editor")
    cands = [os.environ.get("VAE_PHOTO_BANK", "")]
    try: cands.append(((json.load(open(os.path.join(home, "profile.json"), encoding="utf-8")).get("identity") or {}).get("photoBank")) or "")
    except Exception: pass
    cands.append(os.path.join(home, "photos"))
    for c in cands:
        c = os.path.expanduser(c or "")
        if c and os.path.exists(os.path.join(c, "bank.json")): return c
    return None
def bank_load(d):
    b = json.load(open(os.path.join(d, "bank.json"), encoding="utf-8"))
    return b if isinstance(b, dict) else {"photos": b}
def bank_save(d, b):
    tmp = os.path.join(d, ".bank.json.tmp"); json.dump(b, open(tmp, "w", encoding="utf-8"), ensure_ascii=False, indent=1); os.replace(tmp, os.path.join(d, "bank.json"))
def _norm(t):
    import re
    t = re.sub(r"[\u064B-\u0652\u0640]", "", str(t or "").lower())
    for a, b in (("أ", "ا"), ("إ", "ا"), ("آ", "ا"), ("ة", "ه"), ("ى", "ي")): t = t.replace(a, b)
    NUM = {"1": "واحد", "2": "اثنين", "3": "ثلاث", "١": "واحد", "٢": "اثنين", "٣": "ثلاث"}
    STOP = {"علي", "في", "من", "عن", "مع", "هذا", "هذي", "اللي", "الي", "كل", "شي", "او", "ثم", "بس", "لين", "عند", "يا", "ما", "لا", "هو", "هي", "انت", "the", "and", "for"}
    out = []
    for w in re.findall(r"[\w]+", t):
        if w in NUM: out += [NUM[w], "رقم"]; continue
        for pre in ("وبال", "وال", "بال", "فال", "كال", "لل", "ال"):
            if w.startswith(pre) and len(w) - len(pre) >= 3: w = w[len(pre):]; break
        if len(w) > 1 and w not in STOP: out.append(w)
    return out
def bank_rank(d, topic, full=False):
    b = bank_load(d); used = b.get("used", [])[-4:]; tw = _norm(topic); out = []
    for p in b.get("photos", []):
        if p.get("off") or not os.path.exists(os.path.join(d, p["file"])): continue
        words = _norm(" ".join([p.get("desc", ""), p.get("pose", ""), p.get("outfit", ""), p.get("mood", "")] + list(p.get("tags", []))))
        hit = sorted({w for w in tw for v in words if w == v or (len(w) >= 4 and len(v) >= 4 and (w.startswith(v) or v.startswith(w)))})
        sc = 2.0 * len(hit) + (0.5 if p.get("hero") else 0) - (1.5 * (used[::-1].index(p["file"]) < 2 if p["file"] in used else 0)) - (0.6 if p["file"] in used else 0)
        if full and p.get("frame") == "cut": sc -= 3     # كفر الريل: الصورة الكاملة (الجسم ينقطع عند حافة الإطار) — المقصوصة تطلع طايرة
        out.append((sc, hit, p))
    out.sort(key=lambda x: -x[0]); return out
def bank_mark_used(d, f):
    b = bank_load(d); b["used"] = (b.get("used", []) + [f])[-20:]; bank_save(d, b)
def bank_cmd(a):
    d = arg("--dir", "") or bank_dir(); cmd = a[0] if a else "list"
    if cmd == "add":
        d = d or os.path.join(os.path.expanduser("~"), ".video-ad-editor", "photos"); os.makedirs(d, exist_ok=True)
        b = bank_load(d) if os.path.exists(os.path.join(d, "bank.json")) else {"version": 1, "photos": []}
        n = max([int(p["file"][1:3]) for p in b["photos"] if p["file"][1:3].isdigit()] + [0])
        for src in [x for x in a[1:] if not x.startswith("--") and x != arg("--dir", "")]:
            im = Image.open(src).convert("RGBA"); al = np.asarray(im)[:, :, 3]
            if al.min() > 10: print(f"⚠️ {src}: مو مفرغة (ما فيها شفافية) — تخطيتها"); continue
            ys, xs = np.where(al > 20); im = im.crop((max(0, xs.min() - 20), max(0, ys.min() - 20), min(im.width, xs.max() + 21), min(im.height, ys.max() + 21)))
            if im.height > 2600: im = im.resize((round(im.width * 2600 / im.height), 2600), Image.LANCZOS)
            n += 1; f = f"p{n:02d}.png"; im.save(os.path.join(d, f), optimize=True)
            al = np.asarray(im)[:, :, 3]; cut = bool(al[-3:].max() > 40)
            fb = face_box(os.path.join(d, f), os.path.join(d, ".bt"))
            b["photos"].append({"file": f, "src": os.path.basename(src), "desc": "", "tags": [], "pose": "", "outfit": "",
                                "frame": "cut" if cut else "full", "w": im.width, "h": im.height,
                                "face": {k: round(v) for k, v in fb.items()} if fb else None})
            print(f"＋ {f} ← {os.path.basename(src)}" + ("" if fb else "  (⚠️ ما بان وجه)"))
        bank_save(d, b); print(f"✅ البنك: {d} — {len(b['photos'])} صورة. اكتب وصف كل وحدة: 28_cover.py bank describe pNN \"…\" --tags \"…\"")
        return
    if not d: print("ما فيه بنك صور — الكفر بالطريقة القديمة. تسويه: 28_cover.py bank add صور.png …"); return
    b = bank_load(d)
    if cmd == "describe":
        f = a[1] if a[1].endswith(".png") else a[1] + ".png"
        for p in b["photos"]:
            if p["file"] == f:
                p["desc"] = a[2]
                if arg("--tags", ""): p["tags"] = [t.strip() for t in arg("--tags", "").replace("،", ",").split(",") if t.strip()]
                for k in ("outfit", "pose", "mood"):
                    if arg("--" + k, ""): p[k] = arg("--" + k, "")
                if "--hero" in sys.argv: p["hero"] = True
                if "--off" in sys.argv: p["off"] = True
                bank_save(d, b); print(f"✅ {f}: {p['desc']}"); return
        sys.exit(f"❌ ما لقيت {f}")
    if cmd == "sheet":
        P = [p for p in b["photos"] if os.path.exists(os.path.join(d, p["file"]))]; cw, ch, cols = 240, 340, 8
        from PIL import ImageDraw
        sh = Image.new("RGB", (cols * cw, ((len(P) + cols - 1) // cols) * ch), (235, 232, 226)); dr = ImageDraw.Draw(sh)
        for i, p in enumerate(P):
            im = Image.open(os.path.join(d, p["file"])).convert("RGBA"); im.thumbnail((cw - 10, ch - 34))
            x, y = (i % cols) * cw, (i // cols) * ch; sh.paste(im, (x + (cw - im.width) // 2, y + 4), im); dr.text((x + 6, y + ch - 26), p["file"][:-4], fill=(200, 60, 40))
        out = os.path.join(d, "bank_sheet.jpg"); sh.save(out, quality=82); print(out); return
    if cmd == "pick":
        topic = " ".join(x for x in a[1:2]); R = bank_rank(d, topic); use = arg("--use", "")
        if use:
            R = [r for r in R if r[2]["file"] in (use, use + ".png")] or sys.exit(f"❌ ما لقيت {use}")
        if not R: sys.exit("❌ البنك فاضي")
        for sc, hit, p in R[:int(arg("--n", 3))]:
            print(f"{p['file']}  {sc:+.1f}  {p.get('desc', '')}" + (f"  ← {'، '.join(hit)}" if hit else ""))
        best = os.path.join(d, R[0][2]["file"]); print("➜", best)
        work = arg("--work", "")
        if work:
            tp = os.path.join(work, "theme.json"); t = json.load(open(tp, encoding="utf-8")) if os.path.exists(tp) else {}
            if isinstance(t.get("outro"), dict): t["outro"]["photo"] = best
            t["photo"] = best; json.dump(t, open(tp, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
            print(f"   انكتبت بـtheme.json (photo" + (" + outro.photo)" if isinstance(t.get("outro"), dict) else ")"))
        bank_mark_used(d, R[0][2]["file"]); return
    print(f"🖼️ بنك الصور: {d} — {len(b['photos'])} صورة")
    for p in b["photos"]:
        print(f"  {p['file']}{' ⛔' if p.get('off') else ''}{' ⭐' if p.get('hero') else ''}  {p.get('desc') or '(بلا وصف)'}" + (f"  [{'، '.join(p.get('tags', []))}]" if p.get("tags") else ""))

def arg(n, d):
    return type(d)(sys.argv[sys.argv.index(n) + 1]) if n in sys.argv else d
def chrome():
    for p in [os.environ.get("CHROME", ""), "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
              "C:/Program Files/Google/Chrome/Application/chrome.exe", "/usr/bin/google-chrome", "/usr/bin/chromium"]:
        if p and os.path.exists(p): return p
    sys.exit("❌ ما لقيت كروم")
def dur(f):
    return float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f], capture_output=True, text=True).stdout)
def pick(video, n, cache=None):
    """🆕 6.0 (كفر بوبيان): بدون --t كان يختار «أوضح فريم» بس — فطلع فريم بي-رول فيه شخص ثاني.
       الحين: راصد الوجه (ماك) على العيّنات ← وجه المتكلم (نفس المكان والحجم بأغلب اللقطات) والأكبر والأوضح يفوز.
       بلا وجه بأي عيّنة / مو ماك: يرجع للطريقة القديمة (الأوضح)."""
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import _cutout
    d = dur(video); tmp = tempfile.mkdtemp(); best = (-1, 1.0); sharp = {}; times = {}
    for i in range(n):
        t = 1.0 + (d - 2.0) * i / max(1, n - 1)
        p = os.path.join(tmp, f"{i:03d}.jpg")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{t:.2f}", "-i", video, "-frames:v", "1", "-q:v", "3", "-vf", "scale=540:-2", p])
        if not os.path.exists(p): continue
        a = np.asarray(Image.open(p).convert("L").resize((270, 480)), dtype=np.float32)
        lap = np.abs(a[1:-1, 1:-1] * 4 - a[:-2, 1:-1] - a[2:, 1:-1] - a[1:-1, :-2] - a[1:-1, 2:]).var()
        m = a.mean(); sharp[f"{i:03d}.jpg"] = lap * (1.0 if 60 < m < 200 else 0.5); times[f"{i:03d}.jpg"] = t
    faces = _cutout.faces_in(tmp, cache or os.path.join(tmp, "bt"))
    spk = _cutout.speaker(faces)
    if spk:
        for f in spk:   # وجه أكبر = لقطة قريبة له · شخص واحد بالصورة أحسن من اثنين
            sc = faces[f]["w"] * np.sqrt(sharp[f]) * (1.0 if faces[f]["n"] == 1 else 0.6)
            if sc > best[0]: best = (sc, times[f])
        print(f"🙂 الكفر: وجه المتكلم بان بـ{len(spk)} من {len(sharp)} عيّنة — اخترت الأكبر والأوضح (الثانية {best[1]:.2f})")
        return best[1]
    for f, sc in sharp.items():
        if sc > best[0]: best = (sc, times[f])
    print("⚠️ الكفر: ما قدرت أرصد وجه (مو ماك / ما بان وجه) — اخترت الأوضح بس؛ تأكد إنه هو مو شخص ثاني، أو حدد --t")
    return best[1]
def face_box(img_path, cache):
    """مستطيل الوجه بصورة (بكسل) — أو None. PNG شفاف ينفرش على رمادي أول (الراصد يقرا jpg)."""
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import _cutout
    tmp = tempfile.mkdtemp(); im = Image.open(img_path)
    if im.mode in ("RGBA", "LA"):
        bgi = Image.new("RGB", im.size, (128, 128, 128)); bgi.paste(im, mask=im.split()[-1]); im = bgi
    im.convert("RGB").save(os.path.join(tmp, "f.jpg"), quality=90)
    f = _cutout.faces_in(tmp, cache).get("f.jpg")
    return None if not f else {"x": f["x"] * im.width, "y": f["y"] * im.height, "w": f["w"] * im.width, "h": f["h"] * im.height}
def uri(p):
    return "file://" + html.escape(os.path.abspath(p))
def hexc(c):
    return "#%02X%02X%02X" % tuple(int(v) for v in c)

def main():
    flags = ("--video", "--t", "--n", "--photo", "--bg", "--x", "--ok", "--first", "--hold", "--topic")
    cut = "--cut" in sys.argv
    pos = [a for i, a in enumerate(sys.argv[1:], 1) if not a.startswith("--") and sys.argv[i - 1] not in flags]
    if len(pos) < 2: print(__doc__); sys.exit(1)
    W, title = os.path.abspath(pos[0]), pos[1]; eyebrow = pos[2] if len(pos) > 2 else ""
    J = lambda p: p if (not p or os.path.isabs(p)) else os.path.join(W, p)
    photo, xlogo, oklogo, first = J(arg("--photo", "")), J(arg("--x", "")), J(arg("--ok", "")), J(arg("--first", ""))
    if not photo and "--no-bank" not in sys.argv and bank_dir():
        d = bank_dir(); R = bank_rank(d, (eyebrow + " " + title).replace("*", " ").replace("|", " ") + " " + arg("--topic", ""), full=True)
        if R:
            photo = os.path.join(d, R[0][2]["file"]); bank_mark_used(d, R[0][2]["file"])
            print(f"🖼️ الكفر من بنك صورك: {R[0][2]['file']} — {R[0][2].get('desc', '')}  (غيّرها بـ--photo؛ البدائل: 28_cover.py bank pick \"…\")")
            if cut: print("   ⛔ --cut انتجاهل: عندك بنك صور، والكفر ما ياخذ فريم من الفيديو (--no-bank لو تبي الفريم)"); cut = False
    video = arg("--video", "")
    if not video:
        for c in ["src_sdr.mov", "src_fixed.mov", "src.mov", "src.mp4", "ad-master.mp4", "ad-final.mp4"]:   # المصدر أول: النسخة النهائية فيها كابشن محروق
            if os.path.exists(os.path.join(W, c)): video = os.path.join(W, c); break
    video = J(video)
    th = json.load(open(os.path.join(W, "theme.json"))) if os.path.exists(os.path.join(W, "theme.json")) else {}
    bg, ink, acc = th.get("bg", "#111111"), th.get("ink", "#FFFFFF"), th.get("acc", "#F2B33D")
    on = th.get("onAcc", "#FFFFFF"); font = th.get("font", "Tajawal"); handle = th.get("handle", "")

    tt = html.escape(title).replace('*', '<b>', 1).replace('*', '</b>', 1).replace('|', '<br>')
    longest = max(len(x.replace('*', '')) for x in title.split('|'))
    size = int(max(170, min(230, 960 / (0.62 * max(longest, 1)))))     # ⛔ أصغر شي 170 (العربي يبين أصغر من اللاتيني)
    # 🆕 6.0: أعلى الكلام (العنوان + السطر الصغير) — الوجه لازم يخلص فوقه بهامش (كان الكلام يغطي الوجه باللقطة القريبة)
    text_top = (SQ1 - 24) - (title.count('|') + 1) * size * 1.1 - ((110 * 1.15 + 22 + 16) if eyebrow else 0)
    FACE_GAP = 30
    cache = os.path.join(W, "bt")
    frame = os.path.join(W, "cover_frame.png"); t = -1.0
    if video and os.path.exists(video):
        t = arg("--t", -1.0); t = t if t >= 0 else pick(video, arg("--n", 16), cache)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{t:.2f}", "-i", video, "-frames:v", "1",
                        "-vf", "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,scale=in_color_matrix=bt709:flags=accurate_rnd+full_chroma_int+full_chroma_inp+bicubic,format=rgb24", frame], check=True)   # 🎨 فك دقيق — العادي يغمّق صورته درجتين
    elif not photo:
        sys.exit("❌ ما لقيت الفيديو — اعطه --video أو --photo")
    if cut and not photo:   # صورته من الفيديو نفسه، مقصوصة — نفس الثانية لو حددها
        sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import _cutout
        photo = os.path.join(W, "cover_cut.png")
        t = _cutout.cutout(video, photo, arg("--t", -1.0), cache=os.path.join(W, "bt"))

    if photo:
        # الخلفية من لون خلفية الفيديو نفسه (فوق الراس + الجوانب) — أو --bg
        c_in, c_out = arg("--bg", ""), ""
        if not c_in and bg.startswith("#") and sum(int(bg[i:i + 2], 16) for i in (1, 3, 5)) > 510: c_in = bg   # ثيم فاتح
        if not c_in: c_in = "#F0EEE6"   # كريمي مثل كلود — قرار ماجد 3 أكتوبر
        if c_in == "video": c_in = ""
        if not c_in and os.path.exists(frame):
            a = np.asarray(Image.open(frame).convert("RGB"), dtype=np.float32)
            top = a[60:260, 300:780].reshape(-1, 3).mean(0); side = a[700:1100, 0:110].reshape(-1, 3).mean(0)
            lo, hi = (top, side) if top.mean() < side.mean() else (side, top)
            c_in, c_out = hexc(np.minimum(hi * 1.08, 255)), hexc(lo * 0.92)
        c_in = c_in or "#EE9A6E"
        light = sum(int(c_in[i:i + 2], 16) for i in (1, 3, 5)) > 510
        c_out = c_out or (hexc([int(c_in[i:i + 2], 16) * .92 for i in (1, 3, 5)]) if light else c_in)   # الأطراف أغمق شوي
        im = Image.open(photo).convert("RGBA"); al = np.asarray(im)[:, :, 3]
        rows = np.where(al.max(1) > 40)[0]; top_y, bot_y = rows[0], rows[-1]; hb = bot_y - top_y
        band = al[top_y:top_y + int(hb * 0.12)]; cols = np.where(band.max(0) > 40)[0]; cx = (cols[0] + cols[-1]) / 2
        head_y = SQ0 + (270 if (xlogo or oklogo) else 30)   # فيه شعارات؟ صفّها أعلى المربع والراس تحتها — ولا شي على الراس
        s = (1920 - head_y) / (0.62 * hb)                 # الراس عند head_y، والجسم لين الورك يعبي تحت
        fj = photo + ".face.json"                         # من الفيديو (--cut): مكان الوجه بالصورة المقصوصة
        fc = json.load(open(fj)) if os.path.exists(fj) else face_box(photo, cache)   # --photo: نرصده (ماك)
        if fc:   # 6.0: الذقن لازم فوق أعلى الكلام الفعلي (كان رقم ثابت 1000 — باللقطة القريبة والسطر الصغير غطّى الوجه)
            s = min(s, (text_top - FACE_GAP - head_y) / max(1.0, fc["y"] + fc["h"] - top_y))
        pw, ph = im.width * s, im.height * s
        px, py = 540 - cx * s, head_y - top_y * s
        fade = ""                                         # الجسم مقطوع (حد الفريم تحت أو على الجوانب): يذوب بالخلفية بدل حواف حادة
        if py + ph < 1900 or (al[:, :3].max() > 40 and al[:, -3:].max() > 40):
            fade = "-webkit-mask-image:radial-gradient(ellipse 62% 64% at 50% 34%,#000 66%,transparent 100%);"
        visual = (f'<div class="bgc"></div><img class="me" src="{uri(photo)}" style="{fade}left:{px:.0f}px;top:{py:.0f}px;width:{pw:.0f}px;height:{ph:.0f}px">'
                  + ('' if light else '<div class="sh2"></div>'))   # الظل الغامق تحت يوسّخ الكريمي
        bgcss = f".bgc{{position:absolute;inset:0;background:radial-gradient(ellipse 80% 58% at 50% 50%,{c_in} 0%,{c_out} 100%)}}"
    else:
        # 6.0: الفريم كامل — لو الوجه نازل تحت أعلى الكلام نرفع الصورة (بس لين أعلى المربع الآمن) بدل ما يغطيه الكلام
        lift = 0; fb = face_box(frame, cache) if os.path.exists(frame) else None
        if fb:
            over = fb["y"] + fb["h"] - (text_top - FACE_GAP)
            if over > 0:
                lift = int(min(over, max(0, fb["y"] - (SQ0 + 10))))
                print(f"🙂 الكفر: الوجه كان تحت الكلام بـ{over:.0f}px — رفعت الصورة {lift}px"
                      + ("" if lift >= over else " (أكثر من كذا يطلع الراس برّا المربع — اختصر العنوان لسطر أو شيل السطر الصغير)"))
            if (xlogo or oklogo) and fb["y"] - lift < SQ0 + 260:
                print("⚠️ الكفر: صف الشعارات فوق بيغطي الراس بهالفريم — استخدم --cut أو --photo مع الشعارات")
        under = f'<img class="fr" src="{uri(frame)}" style="filter:blur(40px);transform:scale(1.1)">' if lift else ""   # الشريط اللي ينكشف تحت = نفس الفريم مغبّش
        visual = under + f'<img class="fr" src="{uri(frame)}" style="top:{-lift}px"><div class="sh"></div>'; bgcss = ""

    def badge(path, ok):
        if not path or not os.path.exists(path): return ""
        mark = ('<svg viewBox="0 0 40 40"><path d="M11 21 L18 28 L30 13" stroke="#fff" stroke-width="5.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>' if ok else
                '<svg viewBox="0 0 40 40"><path d="M13 13 L27 27 M27 13 L13 27" stroke="#fff" stroke-width="5.5" stroke-linecap="round"/></svg>')
        return (f'<div class="lg {"ok" if ok else "no"}"><img src="{uri(path)}"><div class="mk" style="background:{"#2E8B57" if ok else "#D64545"}">{mark}</div></div>')
    logos = badge(oklogo, True) + badge(xlogo, False)   # الصف ltr: ✓ يسار و✕ يمين — العين العربية تبدأ من ✕ وتنتهي عند ✓
    words = len(title.replace('|', ' ').replace('*', '').split())
    if words > 5: print(f"⚠️ العنوان {words} كلمات — الأفضل 5 بالكثير عشان ينقرا بالشبكة")
    if longest > 9: print(f"⚠️ سطر طويل ({longest} حرف) — بحجم 170 يدخل 9 أحرف بالسطر بس؛ اختصر العنوان (الشعارات والصورة تكمّل المعنى)")
    if title.count('|') > 1: print("⚠️ أكثر من سطرين — بيطلع على الوجه؛ خله سطرين بالكثير")
    page = f"""<!doctype html><html dir="ltr"><head><meta charset="utf-8"><style>
@import url('https://fonts.googleapis.com/css2?family={font.replace(' ', '+')}:wght@700;800;900&display=swap');
*{{margin:0}} html{{overflow:hidden}} body{{width:1080px;height:1920px;position:relative;overflow:hidden;direction:ltr;font-family:'{font}',Tajawal,'Geeza Pro',sans-serif;background:#000}}
{bgcss}
.fr{{position:absolute;left:0;top:0;width:1080px;height:1920px;object-fit:cover}}
.me{{position:absolute}}
.sh{{position:absolute;left:0;right:0;top:{SQ0+560}px;bottom:0;background:linear-gradient(180deg,transparent,rgba(0,0,0,.55) 40%,rgba(0,0,0,.7))}}
.sh2{{position:absolute;left:0;right:0;top:{SQ0+620}px;bottom:0;background:linear-gradient(180deg,transparent,rgba(0,0,0,.28) 45%,rgba(0,0,0,.35))}}
.box{{position:absolute;left:60px;right:60px;top:{SQ0}px;height:{SQ1-SQ0-24}px;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:16px;text-align:center;direction:rtl}}
.eb{{font-size:110px;font-weight:800;line-height:1.15;color:{on};background:{acc};padding:6px 44px 16px;border-radius:34px;box-shadow:0 10px 30px rgba(0,0,0,.25)}}
.t{{font-size:{size}px;font-weight:900;line-height:1.1;color:#fff;text-shadow:0 6px 26px rgba(0,0,0,.5)}}
.t b{{color:{acc};filter:brightness(1.25)}}
.lgs{{position:absolute;top:{SQ0+40}px;left:0;right:0;display:flex;gap:60px;justify-content:center;direction:ltr}}
.lg{{position:relative;width:400px;height:200px;background:#fff;border-radius:40px;display:flex;align-items:center;justify-content:center;box-shadow:0 12px 30px rgba(0,0,0,.25)}}
.lg img{{max-width:320px;max-height:140px}} .lg.no{{transform:rotate(3deg)}} .lg.ok{{transform:rotate(-3deg)}}
.lg.no img{{opacity:.55}}
.mk{{position:absolute;top:-40px;width:104px;height:104px;border-radius:50%;border:7px solid #fff;display:flex;align-items:center;justify-content:center}}
.lg.no .mk{{right:-36px}} .lg.ok .mk{{left:-36px}} .mk svg{{width:66px;height:66px}}
.h{{position:absolute;top:{SQ1+40}px;left:0;right:0;text-align:center;font:700 32px sans-serif;color:#fff;opacity:.8;direction:ltr}}
</style></head><body>{visual}
{f'<div class="lgs">{logos}</div>' if logos else ''}<div class="box">{f'<div class="eb">{html.escape(eyebrow)}</div>' if eyebrow else ''}<div class="t">{tt}</div></div>
</body></html>"""
    hp = os.path.join(W, "cover.html"); open(hp, "w", encoding="utf-8").write(page)
    png = os.path.join(W, "cover.png")
    subprocess.run([chrome(), "--headless=new", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files",
                    "--virtual-time-budget=5000", f"--screenshot={png}", "--window-size=1080,1920", "file://" + hp],
                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=120)   # بلا capture: عملية كروم المساعدة تمسك الأنبوب فيتعلّق السكربت
    im = Image.open(png).convert("RGB").crop((0, 0, 1080, 1920)); os.remove(png)
    # 🎨 الكفر ينحفظ بملف ألوان sRGB: هو أول فريم بالريل، ومنه ياخذ ملف التسليم ملف ألوانه (colr prof).
    # بلاه مشغّل أبل (كويك تايم/الصور) يعرض الريل كله أفتح 9 من 255 عن تصوير الآيفون.
    try:
        from PIL import ImageCms; icc = ImageCms.ImageCmsProfile(ImageCms.createProfile("sRGB")).tobytes()
    except Exception: icc = None
    cj = os.path.join(W, "cover.jpg"); im.save(cj, quality=92, **({"icc_profile": icc} if icc else {}))
    # معاينة: الكامل · قصّة 4:5 · قصّة 1:1 — بنفس الارتفاع
    g45 = im.crop((0, 285, 1080, 1635)); g11 = im.crop((0, SQ0, 1080, SQ1)); H = 720
    parts = [im.resize((405, H)), g45.resize((576, H)), g11.resize((H, H))]
    sheet = Image.new("RGB", (sum(p.width for p in parts) + 40, H), (24, 24, 24)); x = 0
    for p in parts: sheet.paste(p, (x, 0)); x += p.width + 20
    sheet.save(os.path.join(W, "cover_grid.jpg"), quality=85)
    msg = f"→ cover.jpg + cover_grid.jpg (9:16 · 4:5 · 1:1) — اعرض cover_grid.jpg عليه"
    if first and os.path.exists(first):
        hold = arg("--hold", 0.1); out = os.path.splitext(first)[0] + "-cover.mp4"
        has_a = bool(subprocess.run(["ffprobe", "-v", "error", "-select_streams", "a", "-show_entries", "stream=index", "-of", "csv=p=0", first], capture_output=True, text=True).stdout.strip())
        # 🎨 الكفر (JPEG) يتحوّل bt709 بدقة · الفيديو نفسه ما ينلمس لونه.
        # ⛔ الصورة والصوت كل واحد بفلتر مستقل (-filter_complex مرتين): لو انجمعوا بفلتر واحد ffmpeg يطيّر ملف الألوان (colr prof)
        # من الناتج ومشغّل أبل يعرض الريل أفتح 9 من 255. الفحص: tools/color-check.sh
        # 🎞️ 6.12.x: الكفر ياخذ فريمات الفيديو نفسها (فيلم موشن 60 يبقى 60) — كان ثابت 30 فيطيّح نعومة الموشن.
        fr = "30"
        for key in ("r_frame_rate", "avg_frame_rate"):
            v = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", f"stream={key}", "-of", "csv=p=0", first],
                               capture_output=True, text=True).stdout.strip().split(",")[0]
            try:
                n, d = (v.split("/") + ["1"])[:2]
                if 10 <= float(n) / float(d) <= 120: fr = v; break
            except (ValueError, ZeroDivisionError): pass
        fc = ["-filter_complex", "[1:v]" + VF_ENCODE + f",scale=1080:1920,setsar=1,fps={fr},format=yuv420p[c];[0:v]scale=1080:1920,setsar=1,fps={fr},format=yuv420p[v];[c][v]concat=n=2:v=1:a=0[ov]"]
        maps = ["-map", "[ov]"]
        if has_a:
            fc += ["-filter_complex", "[2:a]aresample=48000[s];[0:a]aresample=48000[a];[s][a]concat=n=2:v=0:a=1[oa]"]; maps += ["-map", "[oa]", "-c:a", "aac", "-b:a", "192k"]
        base = ["ffmpeg", "-v", "error", "-y", "-i", first, "-loop", "1", "-t", f"{hold}", "-framerate", fr, "-i", cj,
                "-f", "lavfi", "-t", f"{hold}", "-i", "anullsrc=r=48000:cl=stereo", *fc, *maps,
                "-c:v", "libx264", "-pix_fmt", "yuv420p",
                "-bsf:v", "h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1:video_full_range_flag=0"]   # وسوم bt709 داخل الفيديو (مثل 06_encode) — ما تمس ملف ألوان الحاوية
        # 6.1 الحجم (ريل «1000$ بيوم» 124 ث: CRF 18 طلّعه فوق 60 ميقا): هذا ملف التسليم — لازم تحت 30 ميقا.
        # أطول من 90 ث أو الناتج أكبر من MAXMB (افتراضي 29) ← ترميز بمرحلتين بمعدل محسوب من المدة، من النسخة العالية (مرة وحدة)
        maxmb = float(os.environ.get("MAXMB", 29))
        dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", first],
                                   capture_output=True, text=True).stdout.strip() or 0) + hold
        two = dur > 90
        if not two:
            subprocess.run(base + ["-crf", "18", "-preset", "medium", "-movflags", "+faststart+prefer_icc", out], check=True)
            two = os.path.getsize(out) > maxmb * 1048576
        if two:
            vb = max(600, min(6000, int((maxmb * 8388608 / dur - 192000) * 0.97 / 1000)))   # صوت 192k + هامش الحاوية 3٪
            lg = os.path.join(W, ".x264cover")
            rc = ["-preset", "slow", "-b:v", f"{vb}k", "-maxrate", f"{vb * 2}k", "-bufsize", f"{vb * 4}k", "-passlogfile", lg]
            subprocess.run(base + rc + ["-pass", "1", "-f", "null", "-"], check=True)
            subprocess.run(base + rc + ["-pass", "2", "-movflags", "+faststart+prefer_icc", out], check=True)
            for f in (lg + "-0.log", lg + "-0.log.mbtree"):
                if os.path.exists(f): os.remove(f)
            msg += f" · بمرحلتين {vb}k ({os.path.getsize(out) / 1048576:.1f} ميقا)"
        msg += f" · والكفر صار أول فريم ← {os.path.basename(out)}"
        # 6.12: شاشة المراجعة تنفتح له بعد كل مسودة — مو اختيارية
        msg += f"\n🎙️ الخطوة الجاية (لازم): شغّل بالخلفية: python3 scripts/41_review.py voice {out}  — تنفتح بكروم يكتب/يقول ملاحظاته"
    print(msg + (f" · تيك توك: الثانية {t:.2f}" if t >= 0 and not photo else ""))

if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "bank": bank_cmd(sys.argv[2:])
    else: main()
