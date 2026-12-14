#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
🖼️ 17_gen_scenes.py — مشاهد مولّدة (v3.2): صور ومقاطع قصيرة يولّدها الذكاء الاصطناعي وتدخل الفيديو كمشاهد، والمحرّك يرسم فوقها.

الاستخدام:
  python3 scripts/17_gen_scenes.py <work> cost      # كم بتكلّف الأصول المطلوبة (بلا توليد)
  python3 scripts/17_gen_scenes.py <work> fetch     # يولّد الناقص فقط → <work>/gen/ ويكتب genFrames بـstudio.json
  python3 scripts/17_gen_scenes.py <work> status    # شنو جاهز وشنو ناقص
  python3 scripts/17_gen_scenes.py <work> retime <k> 0.7,1.5,2.5,3.98 0.383,0.5,0.35 [--pad 2.8]
                                                    # 6.13: تسريع متدرّج للمقطع على إيقاع الكلام ← gen/<k>_rt.mp4 (قطعة بـmontage.json)

🛫 6.13 «من أول فريم لآخر فريم» (ريل بنتا 14 ديسمبر — «واو واو واو»): مقطع يطير من لقطته هو لصورة يرسمها المحرّك:
    {"k":"drone","kind":"video","dur":4,"res":"480p","start":"sdr/IMG_7423.mov@15.5","end":"prev/t17.00.jpg",
     "prompt":"Fast FPV drone shot, the camera starts low behind the sofa and rockets straight up… ends top-down where …"}
  start/end = "<فيديو>@<ثانية>" أو صورة. الموديل HappyWan (alibaba/happy-wan/image-to-video): 480p 0.05$/ث · 720p 0.10 · 1080p 0.20.
  ⛔ أول فريم بلا أي شخص (طالع من الكادر — الكاميرا ثابتة؟ خذ فريم من نفس اللقطة بعد ما يطلع). السكربت يفحص الوجه والجسم (ماك) ويوقف،
     بس الشخص البعيد أو نصه ورا شي ممكن يفوته — شوف الفريم بعينك قبل الدفع، دايماً.
  جرّب 480p أول وورّه المستخدم، وبعدها 1080p. (H3 Max جُرّب: قفزة بنص الحركة)

الملف: <work>/gen.json
{
  "assets": [
    {"k":"desk",  "kind":"video", "prompt":"...", "dur":5, "ar":"9:16"},
    {"k":"paper", "kind":"image", "prompt":"...", "ar":"3:4"}
  ],
  "scenes": [ {"s":"w:منو","e":"w:الجواب+","k":"paper","mode":"card","draw":[{"op":"vs","at":"w:ولا","l":"ورقة","r":"الجوال"}]} ]
}
المزوّد: fal.ai — المفتاح من FAL_KEY بالبيئة أو بملف .env (بمجلد الشغل أو المشروع أو البيت).
الموديلات: صورة = fal-ai/nano-banana (≈0.04$) · مقطع = fal-ai/wan-25-preview/text-to-video 720p (≈0.05$/ث).
⛔ يولّد فقط اللي ما هو موجود بمجلد gen/ (ما يعيد ولا يدفع مرتين). لو فشل طلب مرة، يوقف ويقول السبب — ما يكرّر.
"""
import sys, os, json, time, subprocess, urllib.request, urllib.error
VF_FRAMES, VF_ENCODE = [__import__("re").search(_n + r"='([^']+)'", open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "_compat.sh"), encoding="utf-8").read()).group(1) for _n in ("VF_FRAMES", "VF_ENCODE")]   # 🎨 ألوان مطابقة للأصل — المصدر الواحد _compat.sh

IMG_MODEL = "fal-ai/nano-banana"
VID_MODEL = "fal-ai/wan-25-preview/text-to-video"
IMG_COST, VID_COST_PER_S = 0.04, 0.05
FLF_MODEL = "alibaba/happy-wan/image-to-video"          # أول+آخر فريم (6.13)
FLF_COST = {"480p": 0.05, "720p": 0.10, "1080p": 0.20}   # دولار/ثانية (أسعار فال 14 ديسمبر 2026)
NEG = "no women, no people, no readable text, no logos, no watermark"   # قواعد المستخدم: بلا نساء وبلا شعارات مرسومة

def _key(work):
    k = os.environ.get("FAL_KEY")
    for d in (work, os.getcwd(), os.path.expanduser("~")):
        if k: break
        p = os.path.join(d, ".env")
        if os.path.exists(p):
            for line in open(p, encoding="utf-8"):
                if line.startswith("FAL_KEY="):
                    k = line.split("=", 1)[1].strip().strip('"').strip("'"); break
    return k

def _post(url, key, body, timeout=120):
    r = urllib.request.Request(url, data=json.dumps(body).encode(), headers={"Authorization": "Key " + key, "Content-Type": "application/json"})
    return json.load(urllib.request.urlopen(r, timeout=timeout))

def _get(url, key, timeout=60):
    r = urllib.request.Request(url, headers={"Authorization": "Key " + key})
    return json.load(urllib.request.urlopen(r, timeout=timeout))

def _dl(url, path):
    urllib.request.urlretrieve(url, path)

def load(work):
    p = os.path.join(work, "gen.json")
    if not os.path.exists(p):
        sys.exit("❌ ما فيه gen.json بمجلد الشغل — اكتبه أولاً (الصيغة بأعلى هذا الملف)")
    return json.load(open(p, encoding="utf-8"))

def have(work, a):
    g = os.path.join(work, "gen")
    if a.get("kind") == "video":
        return os.path.exists(os.path.join(g, a["k"] + "_0001.jpg"))
    return os.path.exists(os.path.join(g, a["k"] + ".jpg"))

def flf(a): return a.get("kind") == "video" and bool(a.get("start") or a.get("end"))
def cost1(a):
    if flf(a): return FLF_COST.get(a.get("res", "480p"), 0.20) * float(a.get("dur", 4))
    return VID_COST_PER_S * float(a.get("dur", 5)) if a.get("kind") == "video" else IMG_COST
def cost(assets):
    return sum(cost1(a) for a in assets)

def frame_img(work, spec, out):
    """«فيديو@ثانية» ← فريم 1080×1920 بألوان مطابقة · أو صورة جاهزة (تنسخ)"""
    if "@" in spec:
        src, t = spec.rsplit("@", 1); src = src if os.path.isabs(src) else os.path.join(work, src)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", t, "-i", src, "-frames:v", "1", "-vf", "scale=1080:1920," + VF_FRAMES, "-q:v", "2", out], check=True)
    else:
        src = spec if os.path.isabs(spec) else os.path.join(work, spec)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src, "-vf", "scale=1080:1920", "-q:v", "2", out], check=True)
    return out

def faces(work, img):
    """كم وجه بالصورة (Vision بالماك) — None لو ما نقدر نفحص"""
    if sys.platform != "darwin": return None
    import tempfile, shutil
    sc = os.path.dirname(os.path.abspath(__file__)); exe = os.path.join(work, "bt", "facetrack")
    if not os.path.exists(exe):
        os.makedirs(os.path.dirname(exe), exist_ok=True)
        if subprocess.run(["swiftc", "-O", "-o", exe, os.path.join(sc, "facetrack.swift")], capture_output=True).returncode: return None
    d = tempfile.mkdtemp(prefix="fc_")
    try:
        shutil.copy(img, os.path.join(d, "a.jpg")); o = os.path.join(d, "o.json")
        subprocess.run([exe, d, o], capture_output=True, timeout=120)
        rows = json.load(open(o)); r = rows[0] if isinstance(rows, list) and rows else (rows.get("frames") or [{}])[0] if isinstance(rows, dict) else {}
        return max(int(r.get("n", 1 if r.get("face") else 0)), int(r.get("people", 0)))   # وجه أو جسم شخص
    except Exception: return None
    finally: shutil.rmtree(d, ignore_errors=True)

def datauri(path):
    import base64
    return "data:image/jpeg;base64," + base64.b64encode(open(path, "rb").read()).decode()

def retime(work, k, pts, durs, pad):
    """تسريع متدرّج: المقطع بين نقاطه (ثواني بالمقطع) يتوزع على مدد (ثواني بالفيديو) + آخر فريم يتمدد لين pad"""
    g = os.path.join(os.path.abspath(work), "gen"); src = os.path.join(g, k + ".mp4"); out = os.path.join(g, k + "_rt.mp4")
    if not os.path.exists(src): sys.exit("❌ ما فيه gen/%s.mp4 — fetch أول" % k)
    P = [float(x) for x in pts.split(",")]; D = [float(x) for x in durs.split(",")]
    if len(D) != len(P) - 1: sys.exit("❌ عدد المدد لازم = عدد النقاط ناقص 1")
    n = len(D); fc = ["[0:v]scale=1080:1920:flags=lanczos,setsar=1,split=%d%s" % (n, "".join("[i%d]" % i for i in range(n)))]
    for i in range(n): fc.append("[i%d]trim=start=%.3f:end=%.3f,setpts=(PTS-STARTPTS)*%.5f[p%d]" % (i, P[i], P[i + 1], D[i] / (P[i + 1] - P[i]), i))
    tot = sum(D); pad = max(pad or tot, tot)
    fc.append("".join("[p%d]" % i for i in range(n)) + "concat=n=%d:v=1:a=0,fps=30,tpad=stop_mode=clone:stop_duration=%.3f,trim=duration=%.3f,setpts=PTS-STARTPTS,format=yuv420p[o]" % (n, pad - tot + 0.5, pad))
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src, "-filter_complex", ";".join(fc), "-map", "[o]", "-an", "-c:v", "libx264", "-crf", "12", "-preset", "slow", "-r", "30", out], check=True)
    print("✅ gen/%s_rt.mp4 — الحركة %.2f ث + ثبات لين %.2f ث. حطه قطعة بـmontage.json: {\"file\": \"%s\", \"in\": 0, \"dur\": %.3f, \"w\": 1080, \"h\": 1920}" % (k, tot, pad, out, pad))
    print("   ونفس آخر فريم ارسمه بالمحرّك (FX.negNumber أو مشهدك) يذوب فوق آخر 0.13 ث — فيطلع حاد.")

def frames_of(work, k):
    g = os.path.join(work, "gen"); n = 0
    while os.path.exists(os.path.join(g, "%s_%04d.jpg" % (k, n + 1))): n += 1
    return n

def write_studio(work, cfg):
    """يكتب scenes/genFrames بـstudio.json (يدمج بلا ما يمسح باقي الإعدادات)"""
    sp = os.path.join(work, "studio.json")
    st = json.load(open(sp, encoding="utf-8")) if os.path.exists(sp) else {}
    st["gen"] = cfg.get("scenes", [])
    st["genFrames"] = {a["k"]: frames_of(work, a["k"]) for a in cfg.get("assets", []) if a.get("kind") == "video"}
    json.dump(st, open(sp, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    return st

def main():
    if len(sys.argv) < 3: sys.exit(__doc__)
    work, cmd = sys.argv[1], sys.argv[2]
    cfg = load(work); assets = cfg.get("assets", [])
    missing = [a for a in assets if not have(work, a)]
    if cmd == "cost":
        print("الأصول: %d (ناقص %d) — التكلفة التقديرية للناقص ≈ %.2f دولار" % (len(assets), len(missing), cost(missing)))
        for a in missing: print("  •", a["k"], ("أول+آخر فريم " + a.get("res", "480p")) if flf(a) else a.get("kind", "image"), ("%ss" % a.get("dur", 5)) if a.get("kind") == "video" else "", "≈ %.2f$" % cost1(a))
        return
    if cmd == "status":
        for a in assets: print(("✅" if have(work, a) else "⏳"), a["k"], a.get("kind", "image"), (("%d فريم" % frames_of(work, a["k"])) if a.get("kind") == "video" and have(work, a) else ""))
        write_studio(work, cfg); print("studio.json ← gen:", len(cfg.get("scenes", [])), "مشهد"); return
    if cmd == "retime":
        a = [x for x in sys.argv[3:] if not x.startswith("--")]; pad = None
        if "--pad" in sys.argv: pad = float(sys.argv[sys.argv.index("--pad") + 1]); a = [x for x in a if x != str(sys.argv[sys.argv.index("--pad") + 1])]
        if len(a) < 3: sys.exit("الاستخدام: retime <k> <نقاط بالمقطع a,b,c> <مدد بالفيديو d1,d2> [--pad ثواني]")
        return retime(work, a[0], a[1], a[2], pad)
    if cmd != "fetch": sys.exit(__doc__)
    key = _key(work)
    if not key: sys.exit("❌ ما فيه مفتاح فال — حط FAL_KEY بالبيئة أو بملف .env")
    g = os.path.join(work, "gen"); os.makedirs(g, exist_ok=True)
    print("🎨 أولّد %d أصل (≈ %.2f دولار)" % (len(missing), cost(missing)))
    for a in missing:
        k, kind, prompt = a["k"], a.get("kind", "image"), a["prompt"].strip() + ", " + NEG
        t0 = time.time()
        try:
            if flf(a):   # 6.13 من أول فريم لآخر فريم
                body = {"prompt": prompt, "resolution": a.get("res", "480p"), "aspect_ratio": a.get("ar", "9:16"), "duration": int(float(a.get("dur", 4))), "audio": False}
                for side in ("start", "end"):
                    if not a.get(side): continue
                    im = frame_img(work, a[side], os.path.join(g, "%s_%s.jpg" % (k, side)))
                    nf = faces(work, im)
                    if nf and not a.get("allow_face"):
                        sys.exit("⛔ «%s» فريم %s فيه شخص (%d) — التوليد ما يمرر وجه المستخدم ولا جسمه ولا أي أحد.\n   خذ فريم من نفس اللقطة بعد ما يطلع من الكادر (أو بعيد ما يبين وجهه)،\n   و\"allow_face\": true بس لو المستخدم طلبها بنفسه." % (k, side, nf))
                    if nf is None: print("  ⚠️ ما قدرت أفحص الوجه بفريم %s — تأكد بعينك قبل الدفع" % side)
                    body[side + "_image_url"] = datauri(im)
                print("  🛫 %s: أول+آخر فريم %s %s ث ≈ %.2f$" % (k, body["resolution"], body["duration"], cost1(a)))
                q = _post("https://queue.fal.run/" + FLF_MODEL, key, body, 120); dur = str(body["duration"])
            if kind == "video":
                dur = str(int(float(a.get("dur", 5))))
                if not flf(a): q = _post("https://queue.fal.run/" + VID_MODEL, key, {"prompt": prompt, "aspect_ratio": a.get("ar", "9:16"), "duration": dur, "resolution": a.get("res", "720p"), "enable_prompt_expansion": False}, 60)
                su, ru = q["status_url"], q["response_url"]
                for _ in range(240 if flf(a) else 120):
                    st = _get(su, key).get("status")
                    if st == "COMPLETED": break
                    if st == "FAILED": raise RuntimeError("فشل توليد المقطع " + k)
                    time.sleep(5)
                res = _get(ru, key); url = res["video"]["url"]
                mp4 = os.path.join(g, k + ".mp4"); _dl(url, mp4)
                subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", mp4, "-vf", "fps=30," + VF_FRAMES, "-q:v", "1", os.path.join(g, k + "_%04d.jpg")], check=True)
                print("  ✅ %s مقطع %s ث → %d فريم (%.0f ث)" % (k, dur, frames_of(work, k), time.time() - t0))
            else:
                res = _post("https://fal.run/" + IMG_MODEL, key, {"prompt": prompt, "num_images": 1, "aspect_ratio": a.get("ar", "3:4"), "output_format": "jpeg"}, 120)
                _dl(res["images"][0]["url"], os.path.join(g, k + ".jpg"))
                print("  ✅ %s صورة (%.0f ث)" % (k, time.time() - t0))
        except urllib.error.HTTPError as e:
            body = e.read()[:300].decode("utf-8", "ignore")
            sys.exit("❌ فال رفض طلب «%s»: %s %s\n   (ما أعدت الطلب — شخّص السبب: المفتاح؟ الرصيد؟ المحتوى؟)" % (k, e.code, body))
        except Exception as e:
            sys.exit("❌ توقفت عند «%s»: %s" % (k, str(e)[:200]))
    st = write_studio(work, cfg)
    print("📝 studio.json ← gen: %d مشهد · genFrames: %s" % (len(st["gen"]), st["genFrames"]))

if __name__ == "__main__":
    main()
