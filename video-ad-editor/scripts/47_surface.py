# -*- coding: utf-8 -*-
"""الكلام على سطح المكان بمنظوره الحقيقي (6.14 — references/place-text.md)
   يلقى الأسطح اللي تصلح للكتابة (طوفة، أرض، شاشة، واجهة)، ويطلّع منظورها من خطوط المكان نفسه:
   الكلام القريب من الكاميرا كبير ومفتوح، والبعيد مضغوط — ويلحق السطح لو الكاميرا تتحرك.

   1) استكشاف — قبل أي رسم، فريم من كل لقطة:
      python3 47_surface.py <work> scan 2.4 12.5 30
      ← surf_scan_2.40.jpg: الوجه (أحمر) · المساحات الهادية مرقّمة · خطوط منظور المكان — شوفها واقترح على المستخدم
   2) تثبيت السطح (الإحداثيات على كادر 1080×1920):
      python3 47_surface.py <work> set tv    12.9 27.4 --quad "356,799 710,799 693,1112 358,1020" --size 144x81
         --quad = 4 زوايا شي مستطيل بالحقيقة (شاشة، بلاطة، باب، لوحة): فوق يسار ← فوق يمين ← تحت يمين ← تحت يسار
         --size = مقاسه الحقيقي (سم) لو معروف — يصير الوحدة سم. بلاه ينحسب التناسب من المنظور
      python3 47_surface.py <work> set wall   0 9.8 --box "60,220,1040,620"
         --box  = منطقة على طوفة/أرض ما فيها مستطيل واضح: يطلّع منظورها من خطوط المكان (الكاونتر، الرفوف، الكتابة المطبوعة)
         --h "x1,y1 x2,y2"   خط تعرفه يمشي مع السطح (لو اللي لقاه غلط) · --v "…" خط واقف · تتكرر
      ← surf.js (window.SURF) + surf_<اسم>.jpg: شبكة السطح على 3 فريمات — لازم تمشي مع خطوط المكان، شوفها قبل الرسم
      --clean "x0,y0,x1,y1 …"   كتابة مطبوعة على السطح تزاحم كلامك؟ حدد مناطقها (الكتابة بس — لا منتج ولا غرض) ← surf_clean_<اسم>.png
                                  رقعة بلون السطح نفسه ← DEPTH.clean({on, s, e})
      --at <ث> فريم القياس (الافتراضي نص المدى) · --static كاميرا ثابتة أكيد · --flip يقلب اتجاه الكلام
   3) بمشهدك: DEPTH.write({on:'wall', …}) — الأوامر بـreferences/place-text.md
   يحتاج opencv (pip3 install opencv-python-headless). الوجه: أداة الماك (Vision) لو موجودة."""
import os, sys, json, subprocess, shutil, tempfile, math
import numpy as np
try: import cv2
except ImportError: sys.exit("❌ يحتاج opencv: pip3 install opencv-python-headless")

SC = os.path.dirname(os.path.abspath(__file__)); FPS = 30; CW, CH = 1080, 1920
A = sys.argv[1:]
if len(A) < 3 or A[1] not in ("scan", "set"): print(__doc__); sys.exit(1)
W = os.path.abspath(A[0]); CMD = A[1]

def opt(k, many=False):
    v = [A[i + 1] for i, x in enumerate(A) if x == k and i + 1 < len(A)]
    return v if many else (v[0] if v else None)
pts = lambda s: np.array([[float(q) for q in p.split(",")] for p in s.split()], float)

def fid(t): return max(1, int(round(t * FPS)) + 1)
def frame(i, gray=False):
    """الفريم على كادر 1080×1920 بنفس تأطير المحرّك (cover، ورفع الوجه 0.3)"""
    p = os.path.join(W, "vfr", f"{i:05d}.jpg")
    im = cv2.imread(p, cv2.IMREAD_GRAYSCALE if gray else cv2.IMREAD_COLOR)
    if im is None: return None
    h, w = im.shape[:2]; s = max(CW / w, CH / h)
    if abs(s - 1) > 1e-6: im = cv2.resize(im, (int(round(w * s)), int(round(h * s))), interpolation=cv2.INTER_AREA if s < 1 else cv2.INTER_CUBIC)
    h, w = im.shape[:2]; x0 = (w - CW) // 2; y0 = int((h - CH) * 0.3)
    return im[y0:y0 + CH, x0:x0 + CW]

def vision(ids):
    """قصّ الشخص + الوجه لهالفريمات (bt/person لو موجود، وإلا Vision بالماك). يرجّع {فريم: (قناع 0..1 أو None، وجه أو None)}"""
    out, need = {}, []
    faces = {}
    bp = os.path.join(W, "behind.json")
    if os.path.exists(bp): faces = json.load(open(bp)).get("faces", {}) or {}
    for i in ids:
        p = os.path.join(W, "bt", "person", f"{i:05d}.png")
        if os.path.exists(p):
            a = cv2.imread(p, cv2.IMREAD_UNCHANGED)
            if a is not None and a.ndim == 3 and a.shape[2] == 4:
                f = faces.get(str(i)); out[i] = (cv2.resize(a[:, :, 3], (CW, CH)) / 255.0, [f["x"], f["y"], f["w"], f["h"]] if f else None)
                if f: continue
        need.append(i)
    if need and shutil.which("swiftc"):
        bt = os.path.join(W, "bt"); os.makedirs(bt, exist_ok=True); exe = os.path.join(bt, "personmask")
        if not os.path.exists(exe): subprocess.run(["swiftc", "-O", "-o", exe, os.path.join(SC, "personmask.swift")], capture_output=True)
        if os.path.exists(exe):
            tmp = tempfile.mkdtemp(prefix="sf_"); o = os.path.join(tmp, "o"); src = os.path.join(tmp, "i"); os.makedirs(src)
            try:
                for i in need:
                    im = frame(i)
                    if im is not None: cv2.imwrite(os.path.join(src, f"{i:05d}.jpg"), im, [cv2.IMWRITE_JPEG_QUALITY, 92])
                r = subprocess.run([exe, src, o, "balanced", "2"], capture_output=True, text=True)
                meta = {}
                for c in (os.path.join(o, "meta.json"), os.path.join(o, "faces.json")):
                    if os.path.exists(c): meta = json.load(open(c)); break
                if not meta:
                    try: meta = json.loads(r.stdout)
                    except Exception: meta = []
                fm = {int(m["f"][:5]): m.get("face") for m in meta if isinstance(m, dict) and m.get("f")} if isinstance(meta, list) else {}
                for i in need:
                    p = next((q for q in (os.path.join(o, f"{i:05d}.png"), os.path.join(o, f"{i:05d}.jpg")) if os.path.exists(q)), None)
                    m = None
                    if p:
                        a = cv2.imread(p, cv2.IMREAD_UNCHANGED); m = (a[:, :, 3] if a.ndim == 3 and a.shape[2] == 4 else (a if a.ndim == 2 else a[:, :, 0]))
                        m = cv2.resize(m, (CW, CH)) / 255.0
                    f = fm.get(i); f = [f["x"], f["y"], f["w"], f["h"]] if isinstance(f, dict) else f
                    out[i] = (m if m is not None else out.get(i, (None, None))[0], f or out.get(i, (None, None))[1])
            finally: shutil.rmtree(tmp, ignore_errors=True)
    for i in ids: out.setdefault(i, (None, None))
    return out

# ───────── خطوط المكان ونقاط التلاشي ─────────
def segments(g, mask=None, minlen=46):
    L = cv2.createLineSegmentDetector(1).detect(g)[0]
    if L is None: return np.zeros((0, 4))
    L = L.reshape(-1, 4); n = np.hypot(L[:, 2] - L[:, 0], L[:, 3] - L[:, 1]); L = L[n > minlen]
    if mask is not None and len(L):
        mx, my = ((L[:, 0] + L[:, 2]) / 2).clip(0, CW - 1).astype(int), ((L[:, 1] + L[:, 3]) / 2).clip(0, CH - 1).astype(int)
        bad = mask[my, mx] > 0.25
        for k in ((0, 1), (2, 3)): bad |= mask[L[:, k[1]].clip(0, CH - 1).astype(int), L[:, k[0]].clip(0, CW - 1).astype(int)] > 0.25
        L = L[~bad]
    return L
C0 = np.array([CW / 2, CH / 2]); S0 = 1000.0                     # نشتغل بإحداثيات مطبّعة حول وسط الكادر
norm = lambda p: (np.asarray(p, float) - C0) / S0
def hline(s):
    a, b = norm(s[:2]), norm(s[2:]); l = np.cross([a[0], a[1], 1], [b[0], b[1], 1]); return l / (np.hypot(l[0], l[1]) + 1e-12)
def vperr(v, S):
    """زاوية كل خط (درجات) عن اتجاهه لنقطة التلاشي v"""
    m = norm((S[:, :2] + S[:, 2:]) / 2); d = (S[:, 2:] - S[:, :2]); d /= np.linalg.norm(d, axis=1, keepdims=True) + 1e-9
    u = np.stack([v[0] - m[:, 0] * v[2], v[1] - m[:, 1] * v[2]], 1); u /= np.linalg.norm(u, axis=1, keepdims=True) + 1e-12
    return np.degrees(np.arcsin(np.clip(np.abs(u[:, 0] * d[:, 1] - u[:, 1] * d[:, 0]), 0, 1)))
def fitvp(S, wt=None, tol=1.6, it=900, seed=3, forced=None):
    """نقطة التلاشي اللي يمر فيها أكبر مجموع أطوال. ترجع (v، الخطوط الموافقة، الوزن)"""
    if len(S) < 2: return None
    n = np.hypot(S[:, 2] - S[:, 0], S[:, 3] - S[:, 1]); w = n if wt is None else n * wt
    H = np.array([hline(s) for s in S]); rng = np.random.default_rng(seed); P = w / w.sum(); best = (None, None, -1)
    for _ in range(it):
        i, j = rng.choice(len(S), 2, replace=False, p=P) if (P > 0).sum() > 1 else (0, 1)
        v = np.cross(H[i], H[j]); nv = np.linalg.norm(v)
        if nv < 1e-7: continue
        v /= nv
        if abs(v[2]) > 1e-9 and max(abs(v[0] / v[2]), abs(v[1] / v[2])) < 0.45 : continue          # تلاشي داخل الكادر = تقاطع صدفة
        ok = vperr(v, S) < tol; q = w[ok].sum()
        if q > best[2]: best = (v, ok, q)
    if best[0] is None: return None
    v, ok = best[0], best[1]
    for _ in range(4):                                            # تحسين بكل الخطوط الموافقة
        M = H[ok] * np.sqrt(w[ok])[:, None]; v = np.linalg.svd(M)[2][-1]; v /= np.linalg.norm(v); ok2 = vperr(v, S) < tol
        if ok2.sum() < 2: break
        ok = ok2
    return v, ok, float(w[ok].sum())
def ang(S): return np.degrees(np.arctan2(S[:, 3] - S[:, 1], S[:, 2] - S[:, 0])) % 180
def vppx(v): return None if abs(v[2]) < 1e-4 else [round(float(v[0] / v[2] * S0 + C0[0]), 1), round(float(v[1] / v[2] * S0 + C0[1]), 1)]
def focal(v1, v2):
    d = v1[2] * v2[2]
    if abs(d) < 1e-4: return None
    f2 = -(v1[0] * v2[0] + v1[1] * v2[1]) / d
    return math.sqrt(f2) if 0.45 ** 2 < f2 < 4.5 ** 2 else None    # 450..4500 بكسل على كادر 1080
F_DEF = 1.30                                                       # عدسة الآيفون العادية (26 ملم) على كادر طولي

def plane(v1, v2, at, f=None):
    """هوموقرافي السطح: (0,0) عند النقطة at، والوحدة ≈ بكسل هناك. v1 اتجاه الكلام، v2 لتحت"""
    f0 = focal(v1, v2); f = f or f0 or F_DEF
    Ki = np.diag([1 / f, 1 / f, 1]); K = np.diag([f, f, 1]); p = np.array([*norm(at), 1.0])
    r1, r2 = Ki @ v1, Ki @ v2; r1 /= np.linalg.norm(r1); r2 /= np.linalg.norm(r2); q = Ki @ p
    def step(r):                                                    # اتجاه الحركة على الشاشة عند النقطة
        a = K @ (q + r * 1e-4); return a[:2] / a[2] - p[:2]
    if step(r1)[0] < 0: r1 = -r1
    if step(r2)[1] < 0: r2 = -r2
    H = K @ np.stack([r1, r2, q], 1)
    # الوحدة: نضبط المقياس عشان √المساحة عند النقطة = بكسل واحد
    T = np.array([[S0, 0, C0[0]], [0, S0, C0[1]], [0, 0, 1]])
    H = T @ H; H /= H[2, 2]
    s = math.sqrt(abs(np.linalg.det(jac(H, 0, 0)))); H = H @ np.diag([1 / s, 1 / s, 1])
    return H / H[2, 2], f0, float(abs(r1 @ r2))
def jac(H, x, y):
    w = H[2, 0] * x + H[2, 1] * y + H[2, 2]; X = (H[0, 0] * x + H[0, 1] * y + H[0, 2]) / w; Y = (H[1, 0] * x + H[1, 1] * y + H[1, 2]) / w
    return np.array([[H[0, 0] - X * H[2, 0], H[0, 1] - X * H[2, 1]], [H[1, 0] - Y * H[2, 0], H[1, 1] - Y * H[2, 1]]]) / w
def app(H, P):
    P = np.atleast_2d(np.asarray(P, float)); q = (H @ np.c_[P, np.ones(len(P))].T).T; return q[:, :2] / q[:, 2:3]
def scale(H, x, y): return math.sqrt(abs(np.linalg.det(jac(H, x, y))))

# ───────── المساحات الهادية (وين ينكتب كلام وينقرا) ─────────
def calm(im, mask, face):
    g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY); e = cv2.magnitude(cv2.Sobel(g, cv2.CV_32F, 1, 0), cv2.Sobel(g, cv2.CV_32F, 0, 1))
    b = cv2.boxFilter((e > 60).astype(np.float32), -1, (41, 41)); bad = np.zeros((CH, CW), np.float32)
    bad[:150] = 1; bad[1620:] = 1; bad[1100:1620, 950:] = 1; bad[:, :30] = 1; bad[:, -30:] = 1
    if mask is not None: bad = np.maximum(bad, (cv2.dilate(mask.astype(np.float32), np.ones((31, 31))) > 0.3))
    if face is not None:
        x, y, w, h = face; bad[max(0, int(y - h * 0.7)):int(y + h * 1.25), max(0, int(x - w * 0.35)):int(x + w * 1.35)] = 1
    cost = np.where(bad > 0, 9.0, b * 5.0)                          # كل بكسل: 0 هادي ← يكبر مع الزحمة
    st = 30; cg = cv2.resize(cost, (CW // st, CH // st), interpolation=cv2.INTER_AREA); I = cv2.integral(cg); gh, gw = cg.shape; R = []
    for hh in range(5, 16):
        for ww in range(12, gw + 1, 2):
            for y in range(0, gh - hh + 1):
                for x in range(0, gw - ww + 1):
                    c = (I[y + hh, x + ww] - I[y, x + ww] - I[y + hh, x] + I[y, x]) / (hh * ww)
                    if c < 0.55: R.append(((1 - c) * (ww * hh) ** 0.75, x, y, ww, hh, c))
    R.sort(reverse=True); K = []
    for r in R:
        _, x, y, ww, hh, c = r
        if all((max(0, min(x + ww, a[1] + a[3]) - max(x, a[1])) * max(0, min(y + hh, a[2] + a[4]) - max(y, a[2]))) < 0.15 * min(ww * hh, a[3] * a[4]) for a in K): K.append(r)
        if len(K) == 4: break
    out = []
    for _, x, y, ww, hh, c in K:
        x0, y0, x1, y1 = x * st, y * st, (x + ww) * st, (y + hh) * st; out.append(dict(box=[x0, y0, x1, y1], busy=round(float(c), 2), lum=int(g[y0:y1, x0:x1].mean())))
    return out

def boxseg(S, box, k=0.5):
    x0, y0, x1, y1 = box; dx, dy = (x1 - x0) * k, (y1 - y0) * k
    mx, my = (S[:, 0] + S[:, 2]) / 2, (S[:, 1] + S[:, 3]) / 2
    return (mx > x0 - dx) & (mx < x1 + dx) & (my > y0 - dy) & (my < y1 + dy)

def room(S, vV, near=None):
    """المكان مبني على زوايا قايمة: من ميلان الكاميرا (الخطوط الواقفة) نعرف الأرض والأفق، ونبحث عن العدسة اللي تخلّي
    باقي الخطوط على اتجاهين متعامدين. ترجع (العدسة f، دالة الاتجاه θ ← نقطة تلاشي، زاوية كل خط بالأرض، الثقة)"""
    a = ang(S); R = S[np.abs(a - 90) > 12] if len(S) else S; H = np.array([hline(s) for s in R]) if len(R) else np.zeros((0, 3)); n = np.hypot(R[:, 2] - R[:, 0], R[:, 3] - R[:, 1]) if len(R) else np.zeros(0)
    wt = np.minimum(n, 420) * (1 if near is None else np.where(boxseg(R, near, 0.35), 3.0, 1.0)) if len(R) else n; best = None
    for f in np.geomspace(0.55, 3.0, 46):
        Ki, K = np.diag([1 / f, 1 / f, 1]), np.diag([f, f, 1]); N = Ki @ vV; N /= np.linalg.norm(N)
        e1 = np.cross(N, [0, 0, 1.0]); ne = np.linalg.norm(e1)
        if ne < 0.05: continue
        e1 /= ne; e1 = e1 if e1[0] > 0 else -e1; e2 = np.cross(N, e1); e2 = e2 if e2[2] > 0 else -e2
        vp = lambda th, K=K, e1=e1, e2=e2: (lambda v: v / np.linalg.norm(v))(K @ (math.cos(th) * e1 + math.sin(th) * e2))
        if not len(R): best = (0, f, vp, None, R); break
        D = np.cross(N, H @ K); th = np.degrees(np.arctan2(D @ e2, D @ e1)) % 180; h = np.zeros(360); np.add.at(h, (np.round((th % 90) * 4).astype(int)) % 360, wt)
        k = np.exp(-0.5 * (np.arange(-16, 17) / 5.0) ** 2); hs = np.convolve(np.r_[h[-16:], h, h[:16]], k, "valid"); pk = hs.max() / wt.sum()
        prior = max(math.exp(-(math.log(f / 1.35) / 0.28) ** 2), 0.9 * math.exp(-(math.log(f / 0.8) / 0.28) ** 2)); sc = pk * (0.80 + 0.20 * prior)
        if best is None or sc > best[0]: best = (sc, f, vp, th, R)
    if best is None: return None
    sc, f, vp, th, R = best; return f, vp, th, R, sc

def solve_box(S, box, hs=None, vs=None, floor=False):
    """نقطتي تلاشي السطح: واقف (من كل المكان) + أفقي (من خطوط قريبة من المنطقة). الأرض: من ميلان المكان + أقوى اتجاه لخطوطها"""
    a = ang(S); U = S[np.abs(a - 90) < 28] if len(S) else S; info = {}; vV = twoline(vs) if vs is not None else None; vH = twoline(hs) if hs is not None else None
    if floor:
        r = fitvp(U) if len(U) >= 3 else None; up = r[0] if r else np.array([0, 1.0, 0.02])
        q = room(S, up, box)
        if q is None: return None
        f, vp, th, R, sc = q; info["f"] = f; t0 = 0.0
        if hs is not None:                                          # خط بيدك = اتجاه الكلام على الأرض
            Ki, K = np.diag([1 / f, 1 / f, 1]), np.diag([f, f, 1]); N = Ki @ up; l = hline(hs[0]); d = np.cross(N, l @ K); v1 = K @ d; v1 /= np.linalg.norm(v1); v2 = K @ np.cross(N / np.linalg.norm(N), d); v2 /= np.linalg.norm(v2); return v1, v2, info
        if th is not None and len(th):
            nr = boxseg(R, box, 0.35); w = np.hypot(R[:, 2] - R[:, 0], R[:, 3] - R[:, 1]).clip(0, 420)
            if nr.sum() >= 2: g = np.arange(0, 90, 0.25); c = np.abs((th[nr][None] - g[:, None] + 45) % 90 - 45); t0 = float(g[(np.exp(-0.5 * (c / 1.6) ** 2) * w[nr][None]).sum(1).argmax()]); info["h"] = (R[nr], 0)
        c = [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2]; pc = norm(c); tilt = lambda v: abs(math.degrees(math.atan2(v[1] - pc[1] * v[2], v[0] - pc[0] * v[2])) % 180); t1 = min((t0, t0 + 90), key=lambda x: min(tilt(vp(math.radians(x))), 180 - tilt(vp(math.radians(x)))))
        return vp(math.radians(t1)), vp(math.radians(t1 + 90)), info
    if vV is None:
        r = fitvp(U) if len(U) >= 3 else None
        vV = r[0] if r else np.array([0, 1.0, 0]); info["v"] = (U[r[1]], r[2]) if r else None
    if vH is None:
        N = S[boxseg(S, box, 0.5) & (np.abs(a - 90) > 30)]
        if len(N) < 3: N = S[np.abs(a - 90) > 30]
        r = fitvp(N) if len(N) >= 2 else None
        if r is None: vH = np.array([1.0, 0, 0]); info["h"] = None
        else: vH = r[0]; info["h"] = (N[r[1]], r[2])
    return vH, vV, info
def twoline(L):
    """خط واحد = الاتجاه (موازي للشاشة) · خطين أو أكثر = نقطة تلاشي"""
    H = np.array([hline(s) for s in L])
    if len(H) == 1: s = L[0]; d = np.array([s[2] - s[0], s[3] - s[1], 0.0]); return d / np.linalg.norm(d)
    v = np.linalg.svd(H)[2][-1]; return v / np.linalg.norm(v)

def grid(im, H, w, h, col=(90, 255, 120), n=None, ext=0.0):
    m = 8 if n is None else n; st = max(w, h) / m; e = 1e-4 if ext else 0; xs = np.linspace(-e * w, w * (1 + e), max(2, round(w / st)) + 1); ys = np.linspace(-e * h, h * (1 + e), max(2, round(h / st)) + 1)
    ok = lambda p: (H @ np.array([p[0], p[1], 1.0]))[2] * H[2, 2] > 0
    def ln(a, b, c, t):
        P = [np.array(a) + (np.array(b) - np.array(a)) * k for k in np.linspace(0, 1, 24)]; P = [p for p in P if ok(p)]
        if len(P) > 1: cv2.polylines(im, [app(H, P).clip(-4000, 6000).round().astype(np.int32).reshape(-1, 1, 2)], False, c, t, cv2.LINE_AA)
    for x in xs: ln((x, ys[0]), (x, ys[-1]), col, 2)
    for y in ys: ln((xs[0], y), (xs[-1], y), col, 2)
    if ext == 0:
        for a, b in (((0, 0), (w, 0)), ((w, 0), (w, h)), ((w, h), (0, h)), ((0, h), (0, 0))): ln(a, b, (60, 60, 255), 4)
def tag(im, s, x, y, col=(255, 255, 255), k=1.5):
    (tw, th), _ = cv2.getTextSize(s, cv2.FONT_HERSHEY_DUPLEX, k, 3); cv2.rectangle(im, (int(x) - 10, int(y) - th - 14), (int(x) + tw + 10, int(y) + 12), (20, 20, 20), -1)
    cv2.putText(im, s, (int(x), int(y)), cv2.FONT_HERSHEY_DUPLEX, k, col, 3, cv2.LINE_AA)

# ═════════ scan ═════════
if CMD == "scan":
    ts = [float(x) for x in A[2:] if not x.startswith("--")]; ids = [fid(t) for t in ts]; V = vision(ids); rep = []
    for t, i in zip(ts, ids):
        im = frame(i)
        if im is None: print(f"⚠️ {t}: ما فيه فريم بـvfr"); continue
        m, fc = V[i]; g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY); S = segments(g, m); Z = calm(im, m, fc); o = (im * 0.62).astype(np.uint8)
        if m is not None: o = np.where(m[..., None] > 0.4, (im * 0.85 + np.array([40, 0, 0])).clip(0, 255).astype(np.uint8), o)
        print(f"\n— {t:.2f} ث — الوجه: {'x %d-%d · y %d-%d' % (fc[0], fc[0] + fc[2], fc[1], fc[1] + fc[3]) if fc else 'ما بان (شوفه بعينك)'}")
        for k, z in enumerate(Z, 1):
            b = z["box"]; cy = (b[1] + b[3]) / 2; below = cy > 1150; r = solve_box(S, b, floor=below) if len(S) > 3 else None; z["n"] = k
            col = [(90, 255, 120), (255, 200, 60), (80, 190, 255), (255, 120, 230)][k - 1]; deg = 0.0; rat = 1.0
            if r:
                H, f, sk = plane(r[0], r[1], (b[0], b[1]), r[2].get('f')); w = b[2] - b[0]; h = b[3] - b[1]
                Q = cv2.perspectiveTransform(np.array([[[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]]], np.float32), np.linalg.inv(H).astype(np.float64))[0]
                if np.abs(Q).max() < 9000:
                    sc = [scale(H, *q) for q in Q]; rat = max(sc) / max(1e-6, min(sc)); e = app(H, [[0, 0], [60, 0]]); deg = math.degrees(math.atan2(e[1][1] - e[0][1], e[1][0] - e[0][0]))
                    T = H @ np.array([[1, 0, Q[:, 0].min()], [0, 1, Q[:, 1].min()], [0, 0, 1]]); lay = o.copy(); grid(lay, T, float(np.ptp(Q[:, 0])), float(np.ptp(Q[:, 1])), col, 9, 0.0001)
                    mk = np.zeros((CH, CW), np.uint8); cv2.rectangle(mk, (b[0], b[1]), (b[2], b[3]), 255, -1); o[mk > 0] = lay[mk > 0]
            cv2.rectangle(o, (b[0], b[1]), (b[2], b[3]), col, 5); tag(o, str(k), b[0] + 24, b[1] + 62, col, 1.9)
            z.update(tilt=round(deg, 1), ratio=round(rat, 2)); ink = "أبيض" if z["lum"] < 110 else ("غامق" if z["lum"] > 170 else "أبيض مع تدرّج")
            where = "تحت/أرض" if below else ("فوق" if b[3] < 900 else "نص الكادر")
            print(f"  {k}) {where}: x {b[0]}-{b[2]} · y {b[1]}-{b[3]} · ميلان {deg:+.0f}° · القريب أكبر من البعيد {rat:.1f} مرة · كلام {ink}" + (" · فيه تفاصيل: حط تدرّج ورا الكلام" if z["busy"] > 0.25 else ""))
        if fc: x, y, w, h = [int(v) for v in fc]; cv2.rectangle(o, (x - int(w * .2), y - int(h * .5)), (x + int(w * 1.2), y + int(h * 1.12)), (40, 40, 255), 6); tag(o, "NO", x, y - int(h * .5) + 50, (80, 80, 255), 1.3)
        for (x0, y0, x1, y1) in ((0, 0, CW, 150), (0, 1620, CW, CH), (950, 1100, CW, 1620)): o[y0:y1, x0:x1] = (o[y0:y1, x0:x1] * 0.45 + np.array([40, 20, 70])).clip(0, 255).astype(np.uint8)
        p = os.path.join(W, f"surf_scan_{t:.2f}.jpg"); cv2.imwrite(p, cv2.resize(o, (720, 1280), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_JPEG_QUALITY, 88]); rep.append(p)
    print("\n🖼  " + "  ".join(os.path.basename(p) for p in rep) + "\n   شوفها: المساحات اقتراح من الكود، والاختيار من معنى الجملة (place-text.md §1). الميلان الغلط يتصلّح بـ--quad أو --h وقت set.")
    sys.exit(0)

# ═════════ set ═════════
if len(A) < 5: print(__doc__); sys.exit(1)
NAME, t0, t1 = A[2], float(A[3]), float(A[4]); quad, box = opt("--quad"), opt("--box"); size = opt("--size")
if not quad and not box: sys.exit("❌ حدد --quad (4 زوايا) أو --box (منطقة)")
at = float(opt("--at") or (t0 + t1) / 2); f0, f1 = fid(t0), fid(t1); ref = fid(at)
ids = [i for i in range(f0, f1 + 1) if os.path.exists(os.path.join(W, "vfr", f"{i:05d}.jpg"))]
if not ids: sys.exit("❌ ما فيه فريمات بـvfr لهالمدى")
ref = min(ids, key=lambda i: abs(i - ref)); im = frame(ref); pmask, face = vision([ref])[ref]; notes = []

if quad:
    Q = pts(quad)
    if Q.shape != (4, 2): sys.exit("❌ --quad يبي 4 نقاط")
    v1 = np.cross(hline([*Q[0], *Q[1]]), hline([*Q[3], *Q[2]])); v2 = np.cross(hline([*Q[0], *Q[3]]), hline([*Q[1], *Q[2]])); v1 /= np.linalg.norm(v1); v2 /= np.linalg.norm(v2)
    if size: w, h = [float(x) for x in size.lower().replace("×", "x").split("x")]
    else:
        H, f, sk = plane(v1, v2, Q[0]); c = cv2.perspectiveTransform(Q[None].astype(np.float32), np.linalg.inv(H))[0]
        w = (np.linalg.norm(c[1] - c[0]) + np.linalg.norm(c[2] - c[3])) / 2; h = (np.linalg.norm(c[3] - c[0]) + np.linalg.norm(c[2] - c[1])) / 2
        if f is None: notes.append("التناسب تقديري (العدسة ما بانت من الزوايا) — عندك المقاس الحقيقي؟ --size")
    H = cv2.getPerspectiveTransform(np.array([[0, 0], [w, 0], [w, h], [0, h]], np.float32), Q.astype(np.float32)).astype(float)
else:
    b = [float(x) for x in box.split(",")]; g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY); S = segments(g, pmask)
    ln = lambda k: np.array([pts(s).ravel() for s in opt(k, True)]) if opt(k, True) else None
    floor = "--floor" in A or ((b[1] + b[3]) / 2 > 1150 and "--wall" not in A); r = solve_box(S, b, ln("--h"), ln("--v"), floor)
    if r is None: sys.exit("❌ ما لقيت خطوط كافية حول المنطقة — عطني خط أو اثنين بـ--h أو زوايا بـ--quad")
    H, f, sk = plane(r[0], r[1], (b[0], b[1]), r[2].get('f')); f = f or r[2].get('f'); Q = cv2.perspectiveTransform(np.array([[[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]]], np.float32), np.linalg.inv(H))[0]
    if np.abs(Q).max() > 20000: sys.exit("❌ المنطقة توصل لخط التلاشي — صغّر --box")
    x0, y0, x1, y1 = Q[:, 0].min(), Q[:, 1].min(), Q[:, 0].max(), Q[:, 1].max()
    # الأركان الداخلية: أكبر مستطيل على السطح يبقى داخل المنطقة تقريباً
    xs, ys = sorted(Q[:, 0]), sorted(Q[:, 1]); x0, x1, y0, y1 = (xs[0] + xs[1]) / 2, (xs[2] + xs[3]) / 2, (ys[0] + ys[1]) / 2, (ys[2] + ys[3]) / 2
    H = H @ np.array([[1, 0, x0], [0, 1, y0], [0, 0, 1.0]]); w, h = x1 - x0, y1 - y0; H /= H[2, 2]
    s = scale(H, w / 2, h / 2); H = H @ np.diag([1 / s, 1 / s, 1]); w, h = w * s, h * s
    cnt = {k: (len(r[2][k][0]) if r[2].get(k) else 0) for k in ("h", "v")}
    print(f"📐 خطوط مع الكلام: {'بيدك' if opt('--h') else cnt['h']} (تتلاقى عند {vppx(r[0]) or 'ما لا نهاية'}) · خطوط واقفة: {'بيدك' if opt('--v') else cnt['v']} ({vppx(r[1]) or 'ما لا نهاية'})")
    if not opt("--h") and cnt["h"] < 4: notes.append("خطوط قليلة حول المنطقة — تأكد من الشبكة بالصورة، ولو ميلانها غلط عطه خط بـ--h")
    if f is None: notes.append("العدسة تقديرية (26 ملم)")
if "--flip" in A: H = H @ np.array([[-1, 0, w], [0, 1, 0], [0, 0, 1.0]])
H /= H[2, 2]
if np.linalg.det(jac(H, w / 2, h / 2)) < 0: sys.exit("❌ الكلام بيطلع معكوس — رتّب الزوايا: فوق يسار ← فوق يمين ← تحت يمين ← تحت يسار (أو --flip)")

# ── يلحق السطح لو الكاميرا تتحرك ──
def track():
    G = {i: frame(i, True) for i in ids}; a = G[ref]; m = np.zeros((CH, CW), np.uint8); c = app(H, [[-.25 * w, -.25 * h], [1.25 * w, -.25 * h], [1.25 * w, 1.25 * h], [-.25 * w, 1.25 * h]]).clip(-9000, 9000)
    cv2.fillConvexPoly(m, c.round().astype(np.int32), 255); people = np.zeros((CH, CW), np.uint8)
    pk = vision(sorted({ids[int(k)] for k in np.linspace(0, len(ids) - 1, min(12, len(ids)))} | {ref}))      # وين يتحرك الشخص بكل المدى
    for q, _ in pk.values():
        if q is not None: people |= (q > 0.2).astype(np.uint8) * 255
    people = cv2.dilate(people, np.ones((25, 25), np.uint8)); ok = cv2.bitwise_not(people); feat = lambda img, k: cv2.goodFeaturesToTrack(img, 500, 0.006, 9, mask=k, blockSize=7)
    P = feat(a, cv2.bitwise_and(m, ok)); src = "السطح نفسه"
    if P is None or len(P) < 25: P = feat(a, ok); src = "المكان كله"
    if P is None or len(P) < 12: return None, "ما لقيت نقاط كافية ألحقها"
    LK = dict(winSize=(27, 27), maxLevel=4, criteria=(cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 40, 0.01)); out = {ref: np.eye(3)}; base = m if src == "السطح نفسه" else np.full_like(m, 255)
    for seq in (ids[ids.index(ref):], ids[:ids.index(ref) + 1][::-1]):
        P0, P1, M = P.copy(), P.copy(), np.eye(3)
        for p, n in zip(seq, seq[1:]):
            q, s1, _ = cv2.calcOpticalFlowPyrLK(G[p], G[n], P1, None, **LK); bk, s2, _ = cv2.calcOpticalFlowPyrLK(G[n], G[p], q, None, **LK)
            good = (s1.ravel() == 1) & (s2.ravel() == 1) & (np.abs(bk - P1).reshape(-1, 2).max(1) < 0.8); P0, P1 = P0[good], q[good]
            if len(P1) < 10: return None, f"ضاع التتبّع عند الفريم {n} — قسّم المدى لقطتين"
            M2, inl = cv2.findHomography(P0, P1, cv2.RANSAC, 1.6)
            if M2 is None: return None, f"ضاع التتبّع عند الفريم {n}"
            M = M2; out[n] = M; keep = inl.ravel() == 1
            if keep.sum() >= 12: P0, P1 = P0[keep], P1[keep]
            if len(P1) < 60:                                        # نقاط جديدة نرجّعها لفريم القياس بنفس المصفوفة
                mk = cv2.bitwise_and(cv2.warpPerspective(base, M, (CW, CH)), ok); N = feat(G[n], mk)
                if N is not None: P0 = np.concatenate([P0, cv2.perspectiveTransform(N, np.linalg.inv(M)).astype(np.float32)]); P1 = np.concatenate([P1, N])
    return out, src
corners = np.array([[0, 0], [w, 0], [w, h], [0, h]], float); C = app(H, corners); moved = 0.0; Hs = None
if "--static" not in A and len(ids) > 2:
    tr, src = track()
    if tr is None: notes.append(src + " — اعتبرته ثابت، شوف الصورة")
    else:
        X = np.array([app(tr[i], C) for i in ids]); moved = float(np.abs(X - X[ids.index(ref)]).max())
        if moved > 1.4:
            k = np.exp(-0.5 * (np.arange(-3, 4) / 1.1) ** 2); k /= k.sum(); X = np.pad(X, ((3, 3), (0, 0), (0, 0)), mode="edge")
            X = np.stack([np.stack([np.convolve(X[:, c, j], k, mode="valid") for j in range(2)], -1) for c in range(4)], 1)
            Hs = [cv2.getPerspectiveTransform(corners.astype(np.float32), x.astype(np.float32)).astype(float) for x in X]
            print(f"🎥 الكاميرا تتحرك ({moved:.0f} بكسل) — السطح يلحقها من {src}")
        else: print("🎥 الكاميرا ثابتة")

GAIN = BASE = None
def clean():
    """الكتابة المطبوعة على السطح ← لون السطح نفسه من حولها. بإحداثيات السطح، فتمشي معه"""
    ss = min(2.0, 2200 / max(w, h), max(scale(H, *c) for c in corners)); cw, ch = int(round(w * ss)), int(round(h * ss)); M = H @ np.diag([1 / ss, 1 / ss, 1])
    inv = lambda src: cv2.warpPerspective(src, M, (cw, ch), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP)
    r = inv(im); k = max(15, int(min(cw, ch) * 0.16)) | 1; bg = cv2.medianBlur(r, min(k, 151)); d = np.abs(r.astype(np.int16) - bg).max(2)
    m = (d > 16).astype(np.uint8); q = max(3, int(min(cw, ch) * 0.02)); m = cv2.dilate(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (q * 2 + 1, q * 2 + 1)))
    inside = inv(np.full((CH, CW), 255, np.uint8)) > 250; m[~inside] = 0
    if pmask is not None: m[inv((pmask * 255).astype(np.uint8)) > 40] = 0
    zone = np.zeros((CH, CW), np.uint8)
    for r0 in opt("--clean").split(): x0, y0, x1, y1 = [int(float(v)) for v in r0.split(",")]; zone[max(0, y0):y1, max(0, x0):x1] = 255
    m[inv(zone) < 128] = 0
    f = r.astype(np.float32); ok = ((m == 0) & inside).astype(np.float32); s0 = max(6, min(cw, ch) * 0.05); fill, wt = np.zeros_like(f), np.zeros((ch, cw), np.float32)
    for z in (s0, s0 * 3, s0 * 9):                                  # لون السطح من حول الكتابة (قريب أول، وبعدين أبعد)
        g, n = cv2.GaussianBlur(f * ok[..., None], (0, 0), z), cv2.GaussianBlur(ok, (0, 0), z); t = (wt < 0.15) & (n > 0.02); fill[t] = (g / np.maximum(n, 1e-4)[..., None])[t]; wt[t] = n[t]
    sm = cv2.GaussianBlur(fill, (0, 0), s0 * 0.5); rng = np.random.default_rng(1); sd = float(np.std((f - cv2.GaussianBlur(f, (0, 0), 2))[ok > 0])) if ok.any() else 1.0
    sm += rng.normal(0, min(sd, 3.0), (ch, cw, 1)); al = cv2.GaussianBlur(m.astype(np.float32), (0, 0), q * 0.45) * 255
    cv2.imwrite(os.path.join(W, f"surf_clean_{NAME}.png"), np.dstack([sm.clip(0, 255), al]).astype(np.uint8))
    # إضاءة الجوال تتغيّر وهو يقرب؟ الرقعة تفتح وتغمق مع السطح: نسبة إضاءة ما حول الكتابة بكل فريم لفريم القياس
    ring = cv2.erode(((m == 0) & inside & (inv(zone) > 128)).astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
    if ring.sum() < 200: ring = (m == 0) & inside
    lv = []
    for k, i in enumerate(ids):
        Hi = (Hs[k] if Hs else H) @ np.diag([1 / ss, 1 / ss, 1]); q = cv2.warpPerspective(frame(i), Hi, (cw, ch), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP); lv.append(q[ring].astype(float).mean(0)[::-1])
    lv = np.array(lv); g = lv / np.maximum(1.0, lv[ids.index(ref)]); kk = np.exp(-0.5 * (np.arange(-2, 3) / 1.0) ** 2); kk /= kk.sum()      # لكل لون لحاله (الجوال يغيّر حرارة اللون بعد)
    g = np.stack([np.convolve(np.pad(g[:, c], 2, mode="edge"), kk, "valid") for c in range(3)], 1)
    global GAIN, BASE; BASE = [int(round(x)) for x in lv[ids.index(ref)]]; GAIN = [[round(float(x), 3) for x in r] for r in g] if np.abs(g - 1).max() > 0.02 else None
    return float((m > 0).mean())
if "--clean" in A and not (opt("--clean") or "").count(","): sys.exit("❌ --clean يبي منطقة الكتابة: \"x0,y0,x1,y1\" (ينظف داخلها بس — عشان ما يشيل منتج)")
if "--clean" in A: print(f"🧽 surf_clean_{NAME}.png — نظّف {clean() * 100:.0f}٪ من السطح ← DEPTH.clean({{on:'{NAME}', s:{t0:g}, e:{t1:g}, hard:true}})")
near, far = max(scale(H, *c) for c in corners), min(scale(H, *c) for c in corners)
js = os.path.join(W, "surf.js"); D = {}
if os.path.exists(js):
    try: D = json.loads(open(js, encoding="utf-8").read().split("window.SURF=", 1)[1].split(";\n", 1)[0])
    except Exception: D = {}
rd = lambda M: [float(f"{v:.9g}") for v in (M / M[2, 2]).ravel()]
mk = np.zeros((CH, CW), np.uint8); cv2.fillConvexPoly(mk, C.clip(-9000, 9000).round().astype(np.int32), 255)
if pmask is not None: mk[pmask > 0.3] = 0
lm = float(np.median(cv2.cvtColor(im, cv2.COLOR_BGR2GRAY)[mk > 0])) if (mk > 0).any() else 120.0
D[NAME] = dict(w=round(float(w), 2), h=round(float(h), 2), lum=round(lm), f0=ids[0], f1=ids[-1], H=[rd(x) for x in Hs] if Hs else rd(H))
if GAIN: D[NAME].update(gain=GAIN, base=BASE)
open(js, "w", encoding="utf-8").write("/* 47_surface.py — أسطح المكان: w×h بوحدة السطح، وH من السطح لكادر 1080×1920 (فريم بفريم لو الكاميرا تتحرك) */\nwindow.SURF=" + json.dumps(D) + ";\n")
T = []
for i in (ids[0], ref, ids[-1]):
    o = frame(i).copy(); Hi = Hs[ids.index(i)] if Hs else H; grid(o, Hi, w, h); c = app(Hi, [[0, 0]])[0]; tag(o, "TOP-LEFT", c[0] + 8, c[1] - 14, (80, 80, 255), 1.0); T.append(cv2.resize(o, (540, 960), interpolation=cv2.INTER_AREA))
cv2.imwrite(os.path.join(W, f"surf_{NAME}.jpg"), np.hstack(T), [cv2.IMWRITE_JPEG_QUALITY, 88])
print(f"✅ surf.js ← «{NAME}» {D[NAME]['w']:g}×{D[NAME]['h']:g} · القريب أكبر من البعيد {near / far:.1f} مرة · فحص: surf_{NAME}.jpg (الشبكة لازم تمشي مع خطوط المكان)")
print(f"   السطح {'غامق ← كلام أبيض' if lm < 110 else ('فاتح ← كلام غامق ينصبغ عليه' if lm > 170 else 'متوسط ← كلام أبيض مع DEPTH.scrim ورا')} · أصغر size ينقرا: {46 / near:.0f} بالجهة القريبة، {46 / far:.0f} بالبعيدة (الرقم المهم = القريبة)")
for n in notes: print("⚠️ " + n)
