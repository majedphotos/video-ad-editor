#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""48_film.py — «فيلم قصير واقعي» (6.15): لقطات مولّدة أو مصوّرة ← فيلم سينمائي بتعليق. المرجع: references/film.md

  python3 48_film.py <work> cost                      # كم بيكلّف التوليد (بلا توليد، وهالسكربت ما يولّد ولا يدفع)
  python3 48_film.py <work> strip [ملف…]              # شريط فريمات لكل لقطة ← <work>/film/strip-*.jpg (شي اختفى؟ توأم؟ إيد زايدة؟)
  python3 48_film.py <work> match <أ> <ثانية> <ب> <ثانية> [out.jpg]
                                                      # الماتش كت قبل القص: آخر الأولى · أول الثانية · الثنتين فوق بعض
  python3 48_film.py <work> measure <ملف…> [--ref تصوير_حقيقي.mp4 …]
                                                      # الإضاءة والحدة مقابل تصوير حقيقي (الذكاء يبين من الحدة العالية والظلام)
  python3 48_film.py <work> vo                        # التعليق من film.json ← motion/voice.py (صوت مولّد مجاني)
  python3 48_film.py <work> build [out.mp4]           # القص ← موازنة أصوات اللقطات ← الشكل ← التعليق ← الختام

<work>/film.json
{ "fps": 24,                    24 سينما (الافتراضي) · 25 · 30
  "frame": "full",              full = 9:16 كامل · card = صورة 4:5 بزوايا مدوّرة على أسود
  "look": "kodak",              kodak = فيلم قديم بحركة ناعمة · home = كاميرا بيت عادية · reel8 = بكرة 8 ملم مهتزة · none
  "shots": [ {"file":"clips/01.mp4", "in":0.3, "dur":2.5, "db":-3} ],       db اختياري: يعلّي أو ينزّل صوت هاللقطة عن الموازنة
  "vo": { "voice":"ar-KW-FahedNeural", "rate":"-6%", "pitch":"-4Hz", "over":15,
          "lines":[ {"shot":1, "after":0.3, "text":"…"} , {"at":12.6, "text":"…"} ] },   أو "file":"تسجيله.wav" بدل المولّد
  "end": "end.mp4",             اختياري: كرت الختام (من المحرّك)
  "gen": {"images":11, "seconds":41, "image_usd":0.05, "second_usd":0.04} }  للتكلفة بس
"""
import json, math, os, re, shutil, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
FPS_OK = (24, 25, 30)


def die(m):
    print("❌ " + m); sys.exit(2)


def run(cmd, check=True):
    r = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace", stdin=subprocess.DEVNULL)
    if check and r.returncode:
        die("فشل: %s\n%s" % (" ".join(cmd[:3]), r.stderr[-900:]))
    return r


def load(W):
    p = os.path.join(W, "film.json")
    if not os.path.exists(p):
        die("ما فيه film.json بمجلد الشغل — الصيغة بأعلى هالملف")
    try:
        return json.load(open(p, encoding="utf-8"))
    except ValueError as e:
        die("film.json فيه غلط كتابة: %s" % e)


def ab(W, p):
    return p if os.path.isabs(p) else os.path.join(W, p)


def probe(f):
    if not os.path.isfile(f):
        die("ما لقيت الملف: " + f)
    d = json.loads(run(["ffprobe", "-v", "error", "-show_entries",
                        "format=duration:stream=codec_type,width,height,color_transfer:stream_side_data=rotation", "-of", "json", f]).stdout or "{}")
    v = next((s for s in d.get("streams", []) if s.get("codec_type") == "video"), {})
    w, h = int(v.get("width") or 0), int(v.get("height") or 0)
    if any(abs(int(x.get("rotation", 0))) % 180 == 90 for x in v.get("side_data_list", [])):
        w, h = h, w
    return {"dur": float(d.get("format", {}).get("duration") or 0), "w": w, "h": h, "trc": v.get("color_transfer"),
            "audio": any(s.get("codec_type") == "audio" for s in d.get("streams", []))}


def level(f, a=0.0, d=None):
    """متوسط العلو بالديسيبل (volumedetect) — None لو صامت"""
    o = run(["ffmpeg", "-hide_banner", "-nostats", "-ss", "%.3f" % a] + (["-t", "%.3f" % d] if d else [])
            + ["-i", f, "-vn", "-af", "volumedetect", "-f", "null", "-"], check=False).stderr
    m = re.search(r"mean_volume: (-?[\d.]+) dB", o)
    return float(m.group(1)) if m and float(m.group(1)) > -80 else None


def out_dir(W):
    d = os.path.join(W, "film"); os.makedirs(d, exist_ok=True); return d


# ───────────────────────── الشكل ─────────────────────────
def look_chain(name, w, h, fps):
    """سلسلة فلاتر [p]→[q] على مقاس w×h. الحبيبات آخر شي دايماً."""
    if name == "none":
        return "[p]null[q]"
    if name == "kodak":     # ألوان شريحة 1961 + وهج حول الضوء + حبيبات ناعمة، والحركة كاملة بلا رمش ولا اهتزاز
        return ("[p]format=gbrp,curves=r='0/0.06 0.25/0.30 0.6/0.70 1/0.99':g='0/0.045 0.25/0.265 0.6/0.645 1/0.955'"
                ":b='0/0.055 0.25/0.245 0.6/0.575 1/0.86',split[a][b];[b]gblur=sigma=24,curves=all='0/0 0.6/0.03 1/0.42'[hl];"
                "[a][hl]blend=all_mode=screen:all_opacity=0.5,vignette=angle=0.42:eval=init,format=gbrp[l];"
                f"color=gray:s={w*2//3//2*2}x{h*2//3//2*2}:r={fps},noise=c0s=26:c0f=t,gblur=sigma=0.6,scale={w}:{h}:flags=bicubic,format=gbrp[g];"
                "[l][g]blend=all_mode=softlight:all_opacity=0.45:shortest=1,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[q]")
    if name == "home":      # يشيل «النظافة» الزايدة: نعومة خفيفة، أسود مرفوع، ألوان أهدى، نويز كاميرا
        return ("[p]format=yuv420p,gblur=sigma=0.7,curves=master='0/0.045 0.08/0.135 0.2/0.30 0.45/0.565 0.75/0.82 1/0.96',eq=saturation=0.80,split[a][b];"
                f"[b]scale=270:-2,curves=all='0/0 0.62/0 1/0.9',gblur=sigma=9,scale={w}:{h},format=gbrp,colorchannelmixer=rr=1:gg=0.62:bb=0.42[hl];"
                "[a]format=gbrp[a2];[a2][hl]blend=all_mode=screen:all_opacity=0.35,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,"
                "noise=c0s=6:c0f=t+u:c1s=2:c1f=t:c2s=2:c2f=t[q]")
    if name == "reel8":     # بكرة منزلية: 16 فريم، اهتزاز البوابة، رمش، حبيبات كبيرة (الصورة متقطعة عن قصد)
        return (f"[p]fps=16,scale={w//2//2*2}:-2:flags=area,gblur=sigma=0.85,scale={int(w*1.056)//2*2}:{int(h*1.056)//2*2}:flags=bicubic,"
                f"crop={w}:{h}:x='(iw-ow)/2+5*sin(n*1.7)*sin(n*0.31)+2*sin(n*5.1)':y='(ih-oh)/2+7*sin(n*1.1)*sin(n*0.23)+3*sin(n*4.3)',"
                "curves=r='0/0.10 0.25/0.33 0.6/0.74 1/1':g='0/0.075 0.25/0.29 0.6/0.68 1/0.96':b='0/0.085 0.25/0.265 0.6/0.60 1/0.86',"
                "eq=saturation=1.12:brightness='0.018*sin(n*2.3)+0.014*sin(n*0.9)':eval=frame,format=gbrp,split[a][b];"
                "[b]gblur=sigma=26,curves=all='0/0 0.6/0.05 1/0.55'[hl];[a][hl]blend=all_mode=screen:all_opacity=0.6,vignette=angle=0.5:eval=init,format=gbrp[l];"
                f"color=gray:s={w//3//2*2}x{h//3//2*2}:r=16,noise=c0s=55:c0f=t,gblur=sigma=0.7,scale={w}:{h}:flags=bicubic,format=gbrp[g];"
                f"[l][g]blend=all_mode=softlight:all_opacity=0.7:shortest=1,fps={fps},scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[q]")
    die("look مو معروف: %s (kodak · home · reel8 · none)" % name)


# ───────────────────────── الأوامر ─────────────────────────
def cmd_cost(W, a):
    g = load(W).get("gen") or {}
    im, se = float(g.get("images", 0)), float(g.get("seconds", 0))
    pi, ps = float(g.get("image_usd", 0.05)), float(g.get("second_usd", 0.04))
    once = im * pi + se * ps
    print("🧾 %g صورة × %.3f$ + %g ثانية × %.3f$ = %.2f دولار" % (im, pi, se, ps, once))
    print("   حط ببالك إعادة لقطات: بين %.2f و%.2f. الأسعار تتغيّر — اقراها من صفحة الموديل قبل ما تقول للمستخدم الرقم." % (once, once * 1.8))


def cmd_strip(W, a):
    files = [ab(W, x) for x in a] or [ab(W, s["file"]) for s in load(W).get("shots", [])]
    D = out_dir(W); seen = []
    for f in files:
        if f in seen: continue
        seen.append(f); i = probe(f)
        n = max(4, min(40, int(i["dur"] * 6))); cols = 8 if i["h"] > i["w"] else 5
        o = os.path.join(D, "strip-%s.jpg" % os.path.splitext(os.path.basename(f))[0])
        run(["ffmpeg", "-v", "error", "-y", "-i", f, "-vf", "fps=%.4f,scale=%d:-2,tile=%dx%d:padding=4" % (n / i["dur"], 220 if cols == 8 else 340, cols, math.ceil(n / cols)),
             "-frames:v", "1", "-q:v", "3", o])
        print("🎞️ %s ← %s (كل %.2f ث)" % (o, os.path.basename(f), i["dur"] / n))
    print("اقرا كل شريط من أول فريم لآخره: عدّ الأشخاص والحيوانات والأغراض. شي اختفى ورجع، أو دخل من الطرف بلا سبب = اللقطة تنعاد أو تنقص قبله.")


def cmd_match(W, a):
    if len(a) < 4: die("الاستخدام: match <أ.mp4> <ثانية> <ب.mp4> <ثانية> [out.jpg]")
    A, B = ab(W, a[0]), ab(W, a[2])
    try: a[1], a[3] = "%.3f" % float(a[1]), "%.3f" % float(a[3])
    except ValueError: die("الثانية لازم رقم: match أ.mp4 2.45 ب.mp4 0.5")
    for f, t in ((A, a[1]), (B, a[3])):
        if float(t) >= probe(f)["dur"]: die("%s أقصر من %s ث" % (os.path.basename(f), t))
    o = ab(W, a[4]) if len(a) > 4 else os.path.join(out_dir(W), "match.jpg")
    s = "scale=540:960:force_original_aspect_ratio=increase,crop=540:960,setsar=1,format=gbrp"
    g = "drawgrid=w=iw/3:h=ih/3:t=2:c=yellow@0.7"
    run(["ffmpeg", "-v", "error", "-y", "-ss", a[1], "-i", A, "-ss", a[3], "-i", B, "-filter_complex",
         f"[0:v]{s},split[a1][a2];[1:v]{s},split[b1][b2];[a2][b2]blend=all_mode=average[m];[a1]{g}[x];[b1]{g}[y];[m]{g}[z];[x][y][z]hstack=3[o]",
         "-map", "[o]", "-frames:v", "1", "-q:v", "2", o])
    print("🔗 %s — يسار: آخر الأولى · نص: أول الثانية · يمين: الثنتين فوق بعض" % o)
    print("يركب لو الشكل بنفس المربع ونفس الحجم باليمين (حد واحد، مو حدّين). ما ركب؟ حرّك الثانية بفريم فريم، أو كبّر الثانية شوي، أو عدّل صورة أول فريم.")


def cmd_measure(W, a):
    import numpy as np
    refs, files, cur = [], [], None
    for x in a:
        if x == "--ref": cur = refs; continue
        (files if cur is None else cur).append(ab(W, x))
    if not files: die("الاستخدام: measure <ملف…> [--ref تصوير_حقيقي.mp4 …]")

    def one(f):
        i = probe(f); w = 360; h = int(round(i["h"] * w / i["w"] / 2) * 2)
        n = max(6, min(24, int(i["dur"])))
        raw = subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-i", f, "-vf", "fps=%.4f,scale=%d:%d:flags=area,format=gray" % (n / i["dur"], w, h),
                              "-f", "rawvideo", "-"], capture_output=True).stdout
        x = np.frombuffer(raw, np.uint8); x = x[:len(x) // (w * h) * w * h].reshape(-1, h, w).astype(np.float32)
        if not len(x): die("ما قدرت أقرا فريمات من " + f)
        lap = 4 * x[:, 1:-1, 1:-1] - x[:, :-2, 1:-1] - x[:, 2:, 1:-1] - x[:, 1:-1, :-2] - x[:, 1:-1, 2:]
        return float(np.median(np.median(x, axis=(1, 2)))), float(np.median(lap.std(axis=(1, 2))))
    R = [one(f) for f in refs]
    for f, r in zip(refs, R): print("📷 حقيقي  %-28s إضاءة %5.0f · حدة %5.1f" % (os.path.basename(f), *r))
    for f in files:
        l, s = one(f); say = []
        if R:
            lo, hi = min(r[0] for r in R), max(r[0] for r in R)
            if l < lo * 0.85: say.append("أظلم من التصوير الحقيقي (شكل بوستر)")
            if l > hi * 1.15: say.append("أفتح من التصوير الحقيقي")
            if s > max(r[1] for r in R) * 1.15: say.append("أحدّ من التصوير الحقيقي (بشرة منحوتة)")
        print("🎬 %-36s إضاءة %5.0f · حدة %5.1f%s" % (os.path.basename(f), l, s, "  " + (("⚠️ " + "، ".join(say)) if say else "✅ داخل المدى") if R else ""))
    if not R: print("ℹ️  بلا --ref ما فيه حكم: عطه لقطة أو ثنتين من تصوير المستخدم الحقيقي.")


def starts(shots, fps):
    t, o = 0.0, []
    for s in shots:
        o.append(t); t += round(float(s["dur"]) * fps) / fps
    return o, t


def vo_plan(cfg, fps):
    st, tot = starts(cfg["shots"], fps); L = []
    for k, x in enumerate((cfg.get("vo") or {}).get("lines", []), 1):
        if "at" in x: at = float(x["at"])
        elif "shot" in x:
            if not 1 <= int(x["shot"]) <= len(st): die("سطر التعليق %d على لقطة %s وما عندنا إلا %d" % (k, x["shot"], len(st)))
            at = st[int(x["shot"]) - 1] + float(x.get("after", 0.3))
        else: die("سطر التعليق %d يبي «shot» أو «at»" % k)
        L.append((at, x["text"]))
    return L


def cmd_vo(W, a):
    cfg = load(W); v = cfg.get("vo") or {}
    if v.get("file"): print("ℹ️  التعليق تسجيله هو (%s) — ما فيه شي ينولّد" % v["file"]); return
    L = vo_plan(cfg, int(cfg.get("fps", 24)))
    if not L: die("ما فيه vo.lines بـfilm.json")
    if not v.get("voice"): die("اختر الصوت أول (vo.voice) — مثل ar-KW-FahedNeural. ما فيه صوت افتراضي.")
    P = os.path.join(out_dir(W), "voice"); os.makedirs(P, exist_ok=True)
    json.dump([{"id": "l%02d" % i, "text": t} for i, (_, t) in enumerate(L, 1)], open(os.path.join(P, "script.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    json.dump({"voice": {"name": v["voice"]}}, open(os.path.join(P, "project.json"), "w", encoding="utf-8"))
    r = subprocess.run([sys.executable, os.path.join(HERE, "..", "motion", "voice.py"), P, "--voice", v["voice"],
                        "--rate=" + v.get("rate", "-6%"), "--pitch=" + v.get("pitch", "-4Hz")])
    if r.returncode: die("ما طلع الصوت — السبب فوق. الأداة ناقصة؟ pip3 install -U 'edge-tts>=7.4.2' (اسأل المستخدم أول). الخدمة قطعت الاتصال؟ جرّب بعد دقيقة مرة وحدة.")
    print("اسمعه أو فرّغه قبل التركيب: كلمة ما تنفهم = شكّلها أو بدّلها.")


def cmd_build(W, a):
    cfg = load(W); fps = int(cfg.get("fps", 24)); shots = cfg.get("shots") or []
    if fps not in FPS_OK: die("fps لازم 24 أو 25 أو 30")
    if not shots: die("ما فيه shots بـfilm.json")
    card = cfg.get("frame", "full") == "card"; OW, OH = (1080, 1350) if card else (1080, 1920)
    D = out_dir(W); out = ab(W, a[0]) if a else os.path.join(D, "draft.mp4")
    plan = []
    for k, s in enumerate(shots, 1):
        f = ab(W, s["file"]); i = probe(f); s_in, dur = float(s.get("in", 0)), round(float(s["dur"]) * fps) / fps
        if i["trc"] in ("arib-std-b67", "smpte2084"):
            die("اللقطة %d (%s) ألوانها HDR من الآيفون — حوّلها أول بـscripts/hdr2sdr (references/film.md §6)، وإلا تطلع باهتة جنب المولّد" % (k, s["file"]))
        if s_in + dur > i["dur"] + 0.02: die("اللقطة %d تطلب لين %.2f ث والملف %.2f ث بس" % (k, s_in + dur, i["dur"]))
        plan.append({"i": k, "file": f, "name": os.path.basename(f), "in": s_in, "dur": dur, "audio": i["audio"], "w": i["w"], "h": i["h"]})
    J = os.path.join(D, "cutwork"); os.makedirs(J, exist_ok=True)
    json.dump({"clips": [], "plan": plan}, open(os.path.join(J, "montage.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    # التعليق ينفحص قبل أي رندر: ناقص أو راكب على اللي بعده = وقفة بثانية مو بدقيقة
    st, tot = starts(shots, fps); amb = all(p["audio"] for p in plan)
    end = cfg.get("end"); tail = round(probe(ab(W, end))["dur"] * fps) / fps if end else 0.0; total = tot + tail
    v = cfg.get("vo") or {}; items, ds = [], []
    if v.get("file"): items = [(float(v.get("at", 0)), ab(W, v["file"]))]
    elif v.get("lines"):
        items = [(at, os.path.join(D, "voice", "vo", "l%02d.wav" % i)) for i, (at, _) in enumerate(vo_plan(cfg, fps), 1)]
    for at, f in items:
        if not os.path.exists(f): die("ناقص صوت التعليق %s — شغّل vo أول" % os.path.basename(f))
        ds.append(probe(f)["dur"])
    for k in range(len(items)):
        e = items[k][0] + ds[k]; last = k + 1 == len(items); nx = total if last else items[k + 1][0]
        if e > nx + 0.01: die("سطر التعليق %d يخلص %.2f ث و%s %.2f — قصّره أو حرّكه" % (k + 1, e, "الفيلم يخلص" if last else "اللي بعده يبدأ", nx))
    cut = os.path.join(D, "cut.mp4")
    if subprocess.run([sys.executable, os.path.join(HERE, "12_montage.py"), J, "build", cut, "--amb", "1", "--zoom", "0", "--ar", "4:5" if card else "9:16", "--fps", str(fps)],
                      stdout=subprocess.DEVNULL).returncode: die("فشل القص")

    # 1) الشكل
    look = cfg.get("look", "none"); ins = ["-i", cut]; fc = "[0:v]null[p];" + look_chain(look, OW, OH, fps)
    if card:
        from PIL import Image, ImageDraw
        S = 4; m = Image.new("L", (OW * S // 2, OH * S // 2), 0)
        ImageDraw.Draw(m).rounded_rectangle([0, 0, m.width - 1, m.height - 1], 28 * S // 2, fill=255)
        gate = os.path.join(D, "gate.png"); m.resize((OW, OH), Image.LANCZOS).save(gate); ins += ["-i", gate]
        fc += (f";[q]format=yuva444p[qa];[1:v]format=gray[m];[qa][m]alphamerge[z];color=black:s=1080x1920:r={fps}[bg];"
               "[bg][z]overlay=0:285:shortest=1,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv[o]")
    else: fc += ";[q]format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv[o]"
    enc = ["-c:v", "libx264", "-preset", "medium", "-crf", "17", "-pix_fmt", "yuv420p", "-r", str(fps), "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", "-color_range", "tv"]
    nf = int(round(tot * fps)); pic = os.path.join(D, "pic.mp4")
    run(["ffmpeg", "-v", "error", "-y"] + ins + ["-filter_complex", fc, "-map", "[o]", "-an", "-frames:v", str(nf)] + enc + [pic])

    # 2) الختام
    if end:
        e = ab(W, end); whole = os.path.join(D, "pic-end.mp4")
        run(["ffmpeg", "-v", "error", "-y", "-i", pic, "-i", e, "-filter_complex",
             f"[0:v]setsar=1[x];[1:v]fps={fps},scale=1080:1920:in_range=auto:out_range=tv,setsar=1,format=yuv420p[y];[x][y]concat=n=2:v=1:a=0,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv[o]", "-map", "[o]", "-an"] + enc + [whole])
        pic = whole

    # 3) الأجواء: كل اللقطات لنفس العلو تقريباً (الموديل يطلّع كل لقطة بعلو)
    bed = os.path.join(D, "bed.wav"); TARGET, vols = -27.0, []
    if amb:
        for k, s in enumerate(shots):
            l = level(cut, st[k], plan[k]["dur"])
            g = (max(-16.0, min(14.0, TARGET - l)) if l is not None else 0.0) + float(s.get("db", 0))
            vols.append(round(g, 1))
        f = ",".join("volume=%.1fdB:enable='between(t,%.4f,%.4f)'" % (g, st[k], st[k] + plan[k]["dur"] - 0.0005) for k, g in enumerate(vols))
        run(["ffmpeg", "-v", "error", "-y", "-i", cut, "-vn", "-af", f + ",afade=t=out:st=%.3f:d=0.5,apad" % max(0, tot - 0.5), "-t", "%.4f" % total, "-ar", "48000", "-ac", "2", bed])
    else:
        print("ℹ️  فيه لقطة بلا صوت — الأجواء سكتت. حط ملف أجواء باسم bg-audio.mp3 قبل الماستر")
        run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-t", "%.4f" % total, "-i", "anullsrc=r=48000:cl=stereo", bed])

    # 4) التعليق
    mix = bed; gaps = []
    if items:
        pre = os.path.join(D, "vo-raw.wav"); inp = []; f = []
        for k, (at, x) in enumerate(items):
            inp += ["-i", x]; f.append("[%d:a]aresample=48000,adelay=%d:all=1[v%d]" % (k, round(at * 1000), k))
        run(["ffmpeg", "-v", "error", "-y"] + inp + ["-filter_complex", ";".join(f) + ";" + "".join("[v%d]" % k for k in range(len(items)))
             + "amix=inputs=%d:normalize=0,highpass=f=75,acompressor=threshold=-22dB:ratio=2.5:attack=12:release=160:makeup=1.6,apad[o]" % len(items),
             "-map", "[o]", "-t", "%.4f" % total, "-ar", "48000", "-ac", "2", pre])
        over = float(v.get("over", 15)); lv = []
        for k, (at, _) in enumerate(items):
            x, b = level(pre, at, ds[k]), level(bed, at, ds[k])
            if x is not None: lv.append((x, b if b is not None else -80.0))
        need = max(over - (x - b) for x, b in lv) if amb and lv else 0.0      # أصعب سطر يحكم
        g = min(12.0, max(-6.0, need)); duck = max(0.0, need - g)             # اللي يزيد عن 12 ننزّله من الأجواء بدل ما نكسر الصوت
        gaps = [x - b + g + duck for x, b in lv]; mix = os.path.join(D, "mix.wav")
        run(["ffmpeg", "-v", "error", "-y", "-i", bed, "-i", pre, "-filter_complex",
             "[0:a]volume=%.2fdB[b];[1:a]volume=%.2fdB[v];[b][v]amix=inputs=2:normalize=0,alimiter=limit=0.9:level=0[o]" % (-duck, g), "-map", "[o]", "-ar", "48000", mix])
    run(["ffmpeg", "-v", "error", "-y", "-i", pic, "-i", mix, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-t", "%.4f" % total, "-movflags", "+faststart", out])
    print("✅ %s — %.2f ث · %d فريم بالثانية · شكل %s · %d لقطة" % (out, total, fps, look, len(shots)))
    if vols: print("   أجواء اللقطات (ديسيبل): " + " ".join("%+.0f" % g for g in vols))
    if gaps and amb: print("   التعليق فوق الأجواء: %.0f لين %.0f ديسيبل" % (min(gaps), max(gaps)))
    print("↩︎ بعدها: bash scripts/06b_master.sh %s %s <النهائي.mp4> ثم python3 scripts/19_seam_check.py final <النهائي.mp4>" % (W, out))


CMDS = {"cost": cmd_cost, "strip": cmd_strip, "match": cmd_match, "measure": cmd_measure, "vo": cmd_vo, "build": cmd_build}
if __name__ == "__main__":
    if len(sys.argv) < 3 or sys.argv[2] not in CMDS:
        print(__doc__); sys.exit(1)
    for t in ("ffmpeg", "ffprobe"):
        if not shutil.which(t): die("ناقص " + t + " — شغّل scripts/00_setup.sh")
    CMDS[sys.argv[2]](os.path.abspath(sys.argv[1]), sys.argv[3:])
