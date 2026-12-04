# -*- coding: utf-8 -*-
"""صفحة مراجعة الحلقة — ريلات + كاروسيل بصفحة وحدة: ملاحظة · اعتمد · تحميل (references/review-page.md)
   python3 41_review.py review.json <مجلد_الصفحة>
   python3 41_review.py taste show|add|drop      ← 🆕 6.5 ملف الذوق (ملاحظة نجحت = قاعدة دايمة)
   python3 41_review.py voice <فيديو.mp4>        ← 🆕 6.12 شاشة مراجعة بالصوت: وقّف وتكلّم، والملاحظة تنحفظ بثانيتها بـreview-notes.json جنب الفيديو
   python3 41_review.py notes <فيديو.mp4> [--frames] [--done 1,2]   ← الجلسة تقرا الملاحظات (+ فريم كل وحدة) وتعلّم اللي انعملت

   review.json (المسارات نسبة لمكانه):
   { "key": "ep1",                       ← اسم ثابت للحلقة (لتخزين الطلبات بالجهاز)
     "eyebrow": "🎙️ استوديو البودكاست · الحلقة الأولى", "title": "عنوان الحلقة",
     "meta": ["بودكاست … مع …", "53 دقيقة"], "link": {"url": "https://youtu.be/…", "label": "الحلقة على يوتيوب"},
     "approve_label": "اعتمد",            ← من theme.json ← review.approve_label لو موجود
     "theme": "theme.json",               ← اختياري: ألوان الصفحة من هوية المستخدم (bg/ink/acc)
     "items": [ {"id": "R3", "kind": "reel", "title": "…", "cap": "الكابشن", "video": "reels/R3.mp4"},
                {"id": "C1", "kind": "carousel", "title": "…", "cap": "…", "slides": ["car/s1.png", "…"]} ],
     "ideas": [["6", "عنوان", "سطر"]] }   ← اختياري: مقترحات ما انعملت

   يطلّع بالمجلد: index.html + media/ (فيديو 1080×1920 تحت 14 ميقا = المعاينة والتحميل · بوستر · شرائح معاينة + أصلية للتحميل)
   ويطبع خريطة files لأداة النشر. الأصل الكامل ما ينلمس — هذي نسخة مراجعة."""
import sys, os, json, re, subprocess, shutil

if len(sys.argv) > 1 and sys.argv[1] == "taste":
    # 🆕 6.5 ملف الذوق — الملاحظات اللي نجحت قواعد دايمة:  python3 41_review.py taste show|add|drop|path
    TASTE_DOC = """"""
    sys.argv = [sys.argv[0]] + sys.argv[2:]; __doc__ = TASTE_DOC
    import os, sys, re, datetime, difflib

    P = os.environ.get("TASTE_FILE") or os.path.join(os.path.expanduser("~"), ".video-ad-editor", "taste.md")
    HEAD = ("# ملف الذوق — قواعد المونتاج اللي تعلّمناها منك\n"
            "<!-- يكتبه scripts/41_review.py taste — كل قاعدة من ملاحظة نجحت. السكل يقراه أول كل شغل ويطبّقه قبل قواعده العامة. -->\n\n")
    RX = re.compile(r"^(\d+)\. \[(.+?)\] (.+?)(?:\n   ↳ (.+))?$", re.M)

    QN = lambda n: "قاعدة وحدة" if n == 1 else ("قاعدتين" if n == 2 else (f"{n} قواعد" if 3 <= n <= 10 else f"{n} قاعدة"))
    def load():
        if not os.path.exists(P): return []
        s = open(P, encoding="utf-8").read()
        return [dict(n=int(m.group(1)), tag=m.group(2), rule=m.group(3).strip(), why=(m.group(4) or "").strip()) for m in RX.finditer(s)]

    def save(R):
        os.makedirs(os.path.dirname(P), exist_ok=True)
        body = "".join(f"{r['n']}. [{r['tag']}] {r['rule']}\n" + (f"   ↳ {r['why']}\n" if r['why'] else "") for r in R)
        open(P, "w", encoding="utf-8").write(HEAD + body)

    def arg(k, d=None):
        return sys.argv[sys.argv.index(k) + 1] if k in sys.argv and sys.argv.index(k) + 1 < len(sys.argv) else d

    cmd = sys.argv[1] if len(sys.argv) > 1 else "show"
    R = load()
    if cmd == "path": print(P)
    elif cmd == "show":
        if not R: print("ملف الذوق فاضي لسا — أول ملاحظة تنجح تنحفظ هني (41_review.py taste add)"); sys.exit(0)
        print(f"🎯 ملف الذوق ({QN(len(R))}) — طبّقها قبل القواعد العامة:")
        for r in R: print(f"  {r['n']}. [{r['tag']}] {r['rule']}" + (f"  ← {r['why']}" if r['why'] else ""))
    elif cmd == "add":
        if len(sys.argv) < 3 or sys.argv[2].startswith("--"): print(__doc__); sys.exit(1)
        rule = sys.argv[2].strip(); tag = arg("--tag", "عام"); why = arg("--why", "")
        t = arg("--t")
        if t: why = (why + f" (عند {float(t):.1f} ث)").strip()
        why = (why + " · " if why else "") + datetime.date.today().isoformat()
        near = [r for r in R if difflib.SequenceMatcher(None, r["rule"], rule).ratio() > 0.72]
        if near:
            print("⚠️ قريبة من قاعدة موجودة — ما أضفتها (عدّل القديمة بـdrop ثم add لو تبي تبدّلها):")
            for r in near: print(f"   {r['n']}. {r['rule']}")
            sys.exit(3)
        R.append(dict(n=(max([r["n"] for r in R]) + 1) if R else 1, tag=tag, rule=rule, why=why)); save(R)
        print(f"✅ قاعدة {R[-1]['n']} انحفظت بملف الذوق ({QN(len(R))}) — {P}")
    elif cmd == "drop":
        n = int(sys.argv[2]); R2 = [r for r in R if r["n"] != n]
        if len(R2) == len(R): print("ما فيه قاعدة بهالرقم"); sys.exit(2)
        save(R2); print(f"🗑️ شلت القاعدة {n} — الباقي {len(R2)}")
    else: print(__doc__); sys.exit(1)

    sys.exit(0)

if len(sys.argv) > 1 and sys.argv[1] in ("voice", "notes"):
    # 🆕 6.12 شاشة المراجعة بالصوت — يشغّل الفيديو، يوقفه بأي مكان، يتكلم، والملاحظة تنحفظ مربوطة بالثانية (references/review-page.md §صوت)
    #   python3 41_review.py voice <فيديو.mp4> [--port 8797] [--no-open]   ← صفحة محلية بكروم (المايك والتعرّف يحتاجون كروم، مو نافذة تطبيق)
    #   python3 41_review.py notes <فيديو.mp4 | review-notes.json> [--frames] [--done 3,4] [--json]   ← الجلسة تقرا الملاحظات (وفريم كل وحدة)
    VOICE_PAGE = r'''<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>مراجعة · __NAME__</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
:root{--bg:#141413;--panel:#1E1E1C;--ink:#F3F1EA;--mut:#9C988C;--acc:#D97757;--rec:#E5484D;--ok:#3FB37F}
*{box-sizing:border-box;margin:0}
body{background:var(--bg);color:var(--ink);font-family:-apple-system,"SF Arabic","Geeza Pro",Tahoma,sans-serif;height:100vh;display:flex;gap:22px;padding:22px;overflow:hidden}
#left{flex:0 0 auto;width:max(300px,calc((100vh - 200px)*9/16));display:flex;flex-direction:column;align-items:center;gap:12px;height:100%}
#stage{position:relative;width:100%;aspect-ratio:9/16;max-height:calc(100vh - 200px);background:#000;border-radius:18px;overflow:hidden}
video{width:100%;height:100%;object-fit:contain;background:#000;cursor:pointer}
#ink{position:absolute;inset:0;width:100%;height:100%;cursor:crosshair;touch-action:none}
#live{position:absolute;left:14px;right:14px;bottom:16px;background:rgba(20,20,19,.88);border:2px solid var(--rec);border-radius:16px;padding:14px 16px;font-size:22px;line-height:1.5;display:none;backdrop-filter:blur(6px)}
#live .tag{display:inline-block;background:var(--rec);color:#fff;border-radius:8px;padding:0 10px;font-size:15px;margin-left:8px;vertical-align:3px}
#live .int{color:var(--mut)}
#bar{position:relative;width:100%;height:30px;cursor:pointer}
#bar .tr{position:absolute;top:13px;left:0;right:0;height:4px;background:#3A3936;border-radius:2px}
#bar .pl{position:absolute;top:13px;right:0;height:4px;background:var(--ink);border-radius:2px}
#bar .mk{position:absolute;top:6px;width:6px;height:18px;margin-right:-3px;border-radius:3px;background:var(--acc)}
#bar .mk.done{background:var(--ok);opacity:.6}
#ctl{display:flex;align-items:center;gap:16px;width:100%;justify-content:space-between}
#tm{font:600 16px ui-monospace,Menlo,monospace;color:var(--mut);direction:ltr}
#rec{border:0;border-radius:40px;background:var(--rec);color:#fff;font-weight:800;font-size:20px;font-family:inherit;padding:14px 30px;cursor:pointer;box-shadow:0 8px 24px rgba(229,72,77,.35)}
#rec.on{background:#fff;color:var(--rec);animation:pulse 1.1s infinite}
@keyframes pulse{50%{box-shadow:0 0 0 12px rgba(229,72,77,.25)}}
#hint{color:var(--mut);font-size:13px;text-align:center;line-height:2}
kbd{background:#2B2A27;border-radius:6px;padding:1px 8px;font-family:inherit;color:var(--ink)}
#right{flex:1;min-width:260px;background:var(--panel);border-radius:18px;padding:20px;display:flex;flex-direction:column;gap:12px;height:100%}
#right h1{font-size:22px} #right .sub{color:var(--mut);font-size:14px}
#list{list-style:none;padding:0;overflow:auto;flex:1;display:flex;flex-direction:column;gap:10px}
#list li{background:#262623;border-radius:14px;padding:12px 14px;display:flex;gap:12px;align-items:flex-start;border:2px solid transparent}
#list li.cur{border-color:var(--acc)} #list li.done{opacity:.5} #list li.done .tx{text-decoration:line-through}
.t{flex:0 0 auto;background:var(--acc);color:#fff;border:0;border-radius:10px;padding:6px 10px;font:700 15px ui-monospace,Menlo,monospace;cursor:pointer;direction:ltr}
.tx{flex:1;font-size:19px;line-height:1.55;outline:none;border-radius:8px;padding:2px 6px;min-height:28px}
.tx:focus{background:#1A1A18}
.tx:empty:before{content:"(صوت بلا نص — يتفرّغ بالجلسة)";color:var(--mut)}
.ic{flex:0 0 auto;background:none;border:0;color:var(--mut);font-size:18px;cursor:pointer;padding:4px}
.ic:hover{color:var(--ink)}
#empty{color:var(--mut);text-align:center;margin-top:40px;line-height:1.9}
#err{display:none;background:#3A1C1C;border-radius:12px;padding:10px 14px;color:#FFB4B4;font-size:15px}
#saved{color:var(--ok);font-size:14px;min-height:18px}
#fin{border:0;border-radius:30px;background:var(--ok);color:#fff;font-weight:800;font-size:17px;font-family:inherit;padding:11px 22px;cursor:pointer}
#fin:disabled{opacity:.6;cursor:default}
#sent{display:none;position:fixed;inset:0;background:rgba(10,10,9,.86);color:var(--ink);font-size:30px;font-weight:800;align-items:center;justify-content:center;text-align:center;line-height:1.8;z-index:9}
</style></head><body>
<div id="left">
  <div id="stage"><video id="v" preload="auto" playsinline></video><canvas id="ink"></canvas>
    <div id="live"><span class="tag">● أسجّل</span><span id="lt"></span><span class="int" id="li"></span></div></div>
  <div id="bar"><div class="tr"></div><div class="pl" id="pl"></div></div>
  <div id="ctl"><button id="rec">🎙️ سجّل ملاحظة</button><div id="tm">0:00.0</div></div>
  <div id="hint"><kbd>Enter</kbd> وقّف وسجّل ملاحظة — وضغطة ثانية تحفظ وتكمّل الفيديو<br><kbd>مسافة</kbd> وقّف وشغّل بلا تسجيل · <kbd>مسافة</kbd> وأنت تسجّل = احفظ وكمّل · <kbd>Esc</kbd> الغِ · <kbd>→</kbd><kbd>←</kbd> ثانية<br>✏️ <b>ارسم بالماوس على الفيديو</b> دائرة على المكان اللي تقصده — ينحفظ مع الملاحظة · <kbd>⌫</kbd> يمسح آخر خط</div>
</div>
<div id="right">
  <div style="display:flex;align-items:center;justify-content:space-between;gap:12px"><h1>ملاحظاتك</h1><button id="fin">✅ خلصت — أرسل الملاحظات</button></div><div class="sub">__NAME__ · تنحفظ أول بأول بملف جنب الفيديو — اضغط الوقت يروح له، واضغط النص تعدّله</div>
  <div id="err"></div><div id="saved"></div>
  <ul id="list"></ul>
</div>
<div id="sent"><div>✅ وصلت ملاحظاتك<br><span style="font-size:20px;color:var(--mut);font-weight:600">كلود بيشتغل عليها — تقدر تسكّر الصفحة</span></div></div>
<script>
const V=document.getElementById('v'), L=document.getElementById('list'), REC=document.getElementById('rec');
V.src='/video';
let notes=[], recording=false, recT=0, curId=0, fin='', inter='', sr=null, mr=null, chunks=[], stream=null, srLang='ar-KW';
const fmt=t=>{t=Math.max(0,t||0);const m=Math.floor(t/60);return m+':'+(t-m*60).toFixed(1).padStart(4,'0')};
const err=m=>{const e=document.getElementById('err');e.textContent=m;e.style.display=m?'block':'none'};
const esc=s=>String(s||'').replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
async function load(){ try{ const d=await (await fetch('/notes')).json(); notes=d.notes||[]; render(); }catch(e){ err('ما قدرت أقرا الملاحظات'); } }
async function save(){ try{ await fetch('/notes',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({notes})});
  const s=document.getElementById('saved'); s.textContent='✓ انحفظت'; clearTimeout(save.k); save.k=setTimeout(()=>s.textContent='',1500); }
  catch(e){ err('⚠️ ما انحفظت — الخادم مسكّر؟ شغّل الأمر من جديد'); } }
function render(){
  const N=[...notes].sort((a,b)=>a.t-b.t);
  L.innerHTML=N.length?'':'<div id="empty">وقّف الفيديو عند أي لقطة واضغط الزر الأحمر وتكلّم<br>مثل: «هني وجهي صاير تحت» · «غيّر الكتابة» · «استخدم الحركة رقم 40»</div>';
  N.forEach(n=>{ const li=document.createElement('li'); li.dataset.id=n.id; if(n.status==='done') li.classList.add('done');
    li.innerHTML='<button class="t">'+fmt(n.t)+(n.marks&&n.marks.length?' ✏️':'')+'</button><div class="tx" contenteditable="true">'+esc(n.text)+'</div><button class="ic" title="انعملت">✓</button><button class="ic" title="امسح">✕</button>';
    li.querySelector('.t').onclick=()=>{ V.pause(); V.currentTime=n.t; ink=[]; ghost=n.marks||[]; draw(); };
    const tx=li.querySelector('.tx'); tx.onblur=()=>{ const v=tx.innerText.trim(); if(v!==(n.text||'')){ n.text=v; save(); } };
    tx.onkeydown=e=>{ if(e.key==='Enter'&&!e.shiftKey){ e.preventDefault(); tx.blur(); } };
    const [ok,del]=li.querySelectorAll('.ic');
    ok.onclick=()=>{ n.status=n.status==='done'?'open':'done'; save(); render(); };
    del.onclick=()=>{ if(confirm('تمسح هالملاحظة؟')){ notes=notes.filter(x=>x!==n); save(); render(); } };
    L.appendChild(li); });
  marks(); }
function marks(){ const b=document.getElementById('bar'); b.querySelectorAll('.mk').forEach(x=>x.remove()); const d=V.duration||0; if(!d) return;
  notes.forEach(n=>{ const m=document.createElement('div'); m.className='mk'+(n.status==='done'?' done':''); m.style.right=(100*n.t/d)+'%'; m.title=n.text||''; b.appendChild(m); }); }
V.addEventListener('loadedmetadata',()=>{ marks(); size(); });
// ✏️ الرسم على الفريم: سحب الماوس يرسم (ويوقف الفيديو لو شغّال)، ضغطة بلا سحب = وقّف/شغّل. الإحداثيات نسبة من صورة الفيديو نفسها (0..1)
const INK=document.getElementById('ink'), IX=INK.getContext('2d'); let ink=[], ghost=[], drag=null;
function size(){ const d=devicePixelRatio||1; INK.width=INK.clientWidth*d; INK.height=INK.clientHeight*d; draw(); }
function box(){ const W=INK.width,H=INK.height,vw=V.videoWidth||9,vh=V.videoHeight||16,k=Math.min(W/vw,H/vh); return {x:(W-vw*k)/2,y:(H-vh*k)/2,w:vw*k,h:vh*k}; }
function strokes(c,S,b,lw,a){ c.globalAlpha=a; c.lineCap=c.lineJoin='round';
  for(const [col,w] of [['rgba(0,0,0,.55)',lw*1.8],['#FF3B30',lw]]){ c.strokeStyle=col; c.lineWidth=w;
    S.forEach(s=>{ c.beginPath(); s.forEach((p,i)=>{ const x=b.x+p[0]*b.w, y=b.y+p[1]*b.h; i?c.lineTo(x,y):c.moveTo(x,y); }); if(s.length===1) c.lineTo(b.x+s[0][0]*b.w+.1,b.y+s[0][1]*b.h); c.stroke(); }); }
  c.globalAlpha=1; }
function draw(){ IX.clearRect(0,0,INK.width,INK.height); const b=box(), lw=Math.max(4,b.w*.012); strokes(IX,ghost,b,lw,.6); strokes(IX,ink,b,lw,1); }
function pt(e){ const r=INK.getBoundingClientRect(), d=devicePixelRatio||1, b=box();
  return [Math.min(1,Math.max(0,((e.clientX-r.left)*d-b.x)/b.w)), Math.min(1,Math.max(0,((e.clientY-r.top)*d-b.y)/b.h))]; }
INK.addEventListener('pointerdown',e=>{ try{ INK.setPointerCapture(e.pointerId); }catch(_){} drag={x:e.clientX,y:e.clientY,s:null}; });
INK.addEventListener('pointermove',e=>{ if(!drag) return;
  if(!drag.s){ if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5) return; pauseBack(); ghost=[]; drag.s=[pt({clientX:drag.x,clientY:drag.y})]; ink.push(drag.s); }
  drag.s.push(pt(e)); draw(); });
INK.addEventListener('pointerup',()=>{ const d=drag; drag=null; if(d&&!d.s){ V.paused?V.play():pauseBack(); } });
V.addEventListener('play',()=>{ ink=[]; ghost=[]; draw(); });
window.addEventListener('resize',size);
function shot(id,S){ try{ const c=document.createElement('canvas'); c.width=V.videoWidth; c.height=V.videoHeight; const x=c.getContext('2d');
  x.drawImage(V,0,0,c.width,c.height); strokes(x,S,{x:0,y:0,w:c.width,h:c.height},c.width*.012,1);
  c.toBlob(b=>b&&fetch('/shot?id='+id,{method:'POST',body:b}),'image/jpeg',.85); }catch(e){} }
const BACK=0.25;   // لما يوقف يرجع ربع ثانية — اللحظة اللي شافها تكون طافت
function pauseBack(){ if(V.paused) return; V.pause(); V.currentTime=Math.max(0,V.currentTime-BACK); }
V.addEventListener('click',()=>V.paused?V.play():pauseBack());
document.getElementById('bar').onclick=e=>{ const r=e.currentTarget.getBoundingClientRect(); if(V.duration) V.currentTime=V.duration*(r.right-e.clientX)/r.width; };
(function tick(){ document.getElementById('tm').textContent=fmt(V.currentTime)+' / '+fmt(V.duration||0);
  document.getElementById('pl').style.width=(V.duration?100*V.currentTime/V.duration:0)+'%';
  const near=notes.filter(n=>Math.abs(n.t-V.currentTime)<0.6).map(n=>String(n.id));
  L.querySelectorAll('li').forEach(li=>li.classList.toggle('cur',near.includes(li.dataset.id)));
  requestAnimationFrame(tick); })();
function live(){ document.getElementById('lt').textContent=fin; document.getElementById('li').textContent=inter; }
function startSR(){ const C=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!C){ err('التعرّف على الكلام يحتاج كروم — صوتك ينحفظ ويتفرّغ بالجلسة'); return; }
  sr=new C(); sr.lang=srLang; sr.continuous=true; sr.interimResults=true;
  sr.onresult=e=>{ inter=''; for(let i=e.resultIndex;i<e.results.length;i++){ const r=e.results[i]; if(r.isFinal) fin+=r[0].transcript.trim()+' '; else inter+=r[0].transcript; } live(); };
  sr.onerror=e=>{ if(e.error==='language-not-supported'&&srLang!=='ar-SA'){ srLang='ar-SA'; }
    else if(e.error==='not-allowed') err('كروم ما سمح بالمايك — اضغط القفل جنب العنوان واسمح بالمايكروفون');
    else if(e.error==='network') err('التعرّف يحتاج نت — صوتك ينحفظ ويتفرّغ بالجلسة'); };
  sr.onend=()=>{ if(recording){ try{ sr.start(); }catch(e){} } };
  try{ sr.start(); }catch(e){} }
async function start(){ if(recording) return; pauseBack(); recT=V.currentTime; fin=''; inter=''; err('');
  curId=notes.reduce((m,n)=>Math.max(m,+n.id||0),0)+1;
  try{ if(!stream) stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}}); }
  catch(e){ err('ما قدرت أفتح المايك — اسمح له من القفل جنب العنوان'); return; }
  recording=true; REC.classList.add('on'); REC.textContent='⏹️ خلّصت'; document.getElementById('live').style.display='block'; live();
  chunks=[]; try{ mr=new MediaRecorder(stream); mr.ondataavailable=e=>e.data.size&&chunks.push(e.data); mr.start(1000); }catch(e){ mr=null; }
  startSR(); }
async function stop(resume, cancel){ if(!recording) return; recording=false; REC.classList.remove('on'); REC.textContent='🎙️ سجّل ملاحظة';
  try{ sr&&sr.stop(); }catch(e){}
  const id=curId, t=+recT.toFixed(2);
  await new Promise(r=>setTimeout(r,500));   // آخر كلمة توصل من التعرّف
  document.getElementById('live').style.display='none';
  const text=(fin+' '+inter).replace(/\s+/g,' ').trim();
  if(mr&&mr.state!=='inactive'){ const m=mr; m.onstop=()=>{ if(cancel) return; const b=new Blob(chunks,{type:m.mimeType||'audio/webm'});
    if(b.size>2000) fetch('/audio?id='+id,{method:'POST',body:b}); }; m.stop(); }
  if(cancel) return;
  const mk=ink.map(s=>s.map(p=>[+p[0].toFixed(4),+p[1].toFixed(4)]));
  if(!text&&!(chunks.length)&&!mk.length){ return; }
  const nn={id,t,text,status:'open',created:new Date().toISOString()}; if(mk.length) nn.marks=mk;
  notes.push(nn); if(mk.length) shot(id,mk); await save(); render();
  if(resume) V.play(); }
REC.onclick=()=>recording?stop(false):start();
document.addEventListener('keydown',e=>{ const tg=e.target; if(tg.isContentEditable||/INPUT|TEXTAREA/.test(tg.tagName)) return;
  if(e.code==='Enter'||e.code==='NumpadEnter'){ e.preventDefault(); if(recording) stop(true); else start(); return; }   // زر الملاحظة السريعة: يوقف ويفتح المايك، وضغطة ثانية تحفظ وتكمّل
  if(e.code==='Space'){ e.preventDefault(); if(recording) stop(true); else V.paused?V.play():pauseBack(); }
  else if((e.code==='Backspace'||e.code==='Delete')&&ink.length){ e.preventDefault(); ink.pop(); draw(); }
  else if(e.key==='Escape'&&recording){ stop(false,true); }
  else if(e.code==='ArrowRight'){ V.currentTime=Math.min(V.duration||0,V.currentTime+1); }
  else if(e.code==='ArrowLeft'){ V.currentTime=Math.max(0,V.currentTime-1); } });
document.getElementById('fin').onclick=async()=>{ if(recording) await stop(false); const b=document.getElementById('fin'); b.disabled=true;
  try{ await save(); await fetch('/finish',{method:'POST'}); document.getElementById('sent').style.display='flex'; V.pause(); }
  catch(e){ b.disabled=false; err('⚠️ ما وصلت — الخادم مسكّر؟'); } };
window.addEventListener('pagehide',()=>navigator.sendBeacon('/bye'));
load();
</script></body></html>
'''
    import os, sys, json, time, threading, subprocess, datetime, re, urllib.parse
    from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler

    def _a(k, d=None):
        return sys.argv[sys.argv.index(k) + 1] if k in sys.argv and sys.argv.index(k) + 1 < len(sys.argv) else d

    def notes_path(video):
        d, stem = os.path.dirname(os.path.abspath(video)), os.path.splitext(os.path.basename(video))[0]
        p = os.path.join(d, "review-notes.json")
        if os.path.exists(p):
            try:
                if json.load(open(p, encoding="utf-8")).get("video") not in (None, os.path.basename(video)):
                    return os.path.join(d, stem + ".review-notes.json")   # مسودة ثانية بنفس المجلد — ملفها لحاله
            except Exception: pass
        return p

    def load_notes(p, video):
        if os.path.exists(p):
            try: return json.load(open(p, encoding="utf-8"))
            except Exception: pass
        return {"video": os.path.basename(video), "notes": []}

    def save_notes(p, obj):
        obj["updated"] = datetime.datetime.now().isoformat(timespec="seconds")
        tmp = p + ".tmp"; json.dump(obj, open(tmp, "w", encoding="utf-8"), ensure_ascii=False, indent=1); os.replace(tmp, p)

    fmt = lambda t: "%d:%04.1f" % divmod(float(t), 60)

    if sys.argv[1] == "notes":
        if len(sys.argv) < 3: print(__doc__); sys.exit(1)
        src = os.path.abspath(sys.argv[2])
        if src.endswith(".json"): p = src; obj = json.load(open(p, encoding="utf-8")); video = os.path.join(os.path.dirname(p), obj.get("video", ""))
        else: video = src; p = notes_path(video); obj = load_notes(p, video)
        N = sorted(obj.get("notes", []), key=lambda n: n["t"])
        if _a("--done"):
            ids = {x.strip() for x in _a("--done").split(",")}
            for n in obj["notes"]:
                if str(n["id"]) in ids: n["status"] = "done"
            save_notes(p, obj); print(f"✅ علّمت {len(ids)} ملاحظة «انعملت»")
        if "--json" in sys.argv: print(json.dumps(N, ensure_ascii=False, indent=1)); sys.exit(0)
        if not N: print(f"ما فيه ملاحظات بعد — {p}"); sys.exit(0)
        fd = os.path.join(os.path.dirname(p), "review-frames")
        DUR = 0
        if "--frames" in sys.argv and os.path.exists(video):
            os.makedirs(fd, exist_ok=True)
            try: DUR = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", video], capture_output=True, text=True).stdout.strip())
            except Exception: DUR = 0
        print(f"🎙️ {len(N)} {'ملاحظة' if len(N) == 1 or len(N) > 10 else ('ملاحظتين' if len(N) == 2 else 'ملاحظات')} على {obj.get('video')} ({p}):")
        for n in N:
            fr = ""
            sh = os.path.join(os.path.dirname(p), n["shot"]) if n.get("shot") else ""
            if sh and os.path.exists(sh): fr = sh   # رسم على الفريم = هذا اللي يقصده بالضبط
            elif "--frames" in sys.argv and os.path.exists(video):
                fr = os.path.join(fd, f"n{n['id']}_{n['t']:.1f}.jpg")
                subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-y", "-ss", f"{(min(n['t'], DUR - 0.15) if DUR else n['t']):.2f}", "-i", video, "-frames:v", "1", "-vf", "scale=540:-2:out_range=full,format=yuvj420p", "-strict", "unofficial", "-q:v", "4", fr])
            au = (" 🔊 " + os.path.join(os.path.dirname(p), n["audio"])) if n.get("audio") and not n.get("text") else ""
            print(f"  {'✅' if n.get('status') == 'done' else '•'} #{n['id']}  {fmt(n['t'])}  {n.get('text') or '(صوت بلا نص — فرّغه بـ18_long_transcribe أو whisper)'}{au}" + (f"\n      {'✏️ رسم' if fr == sh else 'فريم'}: {fr}" if fr else ""))
        sys.exit(0)

    if len(sys.argv) < 3 or not os.path.exists(sys.argv[2]): print("❌ الاستخدام: 41_review.py voice <فيديو.mp4>"); sys.exit(1)
    VIDEO = os.path.abspath(sys.argv[2]); NP = notes_path(VIDEO); AUD = os.path.join(os.path.dirname(NP), "review-audio")
    LOCK = threading.Lock(); LAST = [time.time()]
    obj = load_notes(NP, VIDEO); obj.setdefault("video", os.path.basename(VIDEO)); save_notes(NP, obj)

    class H(BaseHTTPRequestHandler):
        def log_message(self, *a): pass
        def _send(self, code, body, ctype="application/json; charset=utf-8", extra=None):
            if isinstance(body, (dict, list)): body = json.dumps(body, ensure_ascii=False)
            if isinstance(body, str): body = body.encode("utf-8")
            self.send_response(code); self.send_header("Content-Type", ctype); self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            for k, v in (extra or {}).items(): self.send_header(k, v)
            self.end_headers(); self.wfile.write(body)
        def do_GET(self):
            LAST[0] = time.time(); u = urllib.parse.urlparse(self.path)
            if u.path == "/":
                return self._send(200, VOICE_PAGE.replace("__NAME__", os.path.basename(VIDEO).replace("<", "")), "text/html; charset=utf-8")
            if u.path == "/notes":
                with LOCK: return self._send(200, load_notes(NP, VIDEO))
            if u.path == "/video":   # مع Range — بلاه كروم ما يقدر يقفز بالفيديو
                size = os.path.getsize(VIDEO); rng = self.headers.get("Range"); a, b = 0, size - 1
                m = re.match(r"bytes=(\d*)-(\d*)", rng or "")
                if m:
                    if m.group(1): a = int(m.group(1)); b = int(m.group(2)) if m.group(2) else size - 1
                    else: a = max(0, size - int(m.group(2)))
                b = min(b, size - 1, a + 8 * 1024 * 1024 - 1)
                ext = os.path.splitext(VIDEO)[1].lower(); ct = {".mov": "video/quicktime", ".webm": "video/webm"}.get(ext, "video/mp4")
                self.send_response(206 if m else 200); self.send_header("Content-Type", ct); self.send_header("Accept-Ranges", "bytes")
                self.send_header("Content-Length", str(b - a + 1))
                if m: self.send_header("Content-Range", f"bytes {a}-{b}/{size}")
                self.end_headers()
                with open(VIDEO, "rb") as f:
                    f.seek(a); left = b - a + 1
                    try:
                        while left > 0:
                            chunk = f.read(min(262144, left))
                            if not chunk: break
                            self.wfile.write(chunk); left -= len(chunk)
                    except (BrokenPipeError, ConnectionResetError): pass
                return
            self._send(404, {"ok": False})
        def do_POST(self):
            LAST[0] = time.time(); u = urllib.parse.urlparse(self.path); q = urllib.parse.parse_qs(u.query)
            body = self.rfile.read(int(self.headers.get("Content-Length") or 0))
            if u.path == "/notes":
                data = json.loads(body.decode("utf-8") or "{}")
                with LOCK:
                    o = load_notes(NP, VIDEO); old = {str(n["id"]): n for n in o.get("notes", [])}
                    o["notes"] = [{**old.get(str(n["id"]), {}), **n} for n in data.get("notes", []) if isinstance(n.get("t"), (int, float))]
                    save_notes(NP, o)
                for n in data.get("notes", []):
                    k = str(n.get("id"))
                    if k not in old or old[k].get("text") != n.get("text"): print(f"🎙️ #{k} {fmt(n.get('t', 0))} — {n.get('text') or '(صوت)'}", flush=True)
                return self._send(200, {"ok": True, "file": NP})
            if u.path == "/audio":
                nid = re.sub(r"[^0-9A-Za-z_-]", "", (q.get("id") or ["x"])[0]); os.makedirs(AUD, exist_ok=True)
                open(os.path.join(AUD, f"n{nid}.webm"), "wb").write(body)
                with LOCK:
                    o = load_notes(NP, VIDEO)
                    for n in o["notes"]:
                        if str(n["id"]) == nid: n["audio"] = f"review-audio/n{nid}.webm"
                    save_notes(NP, o)
                return self._send(200, {"ok": True})
            if u.path == "/shot":   # الفريم مع رسمته — من الصفحة نفسها (نفس الفريم اللي شافه بالضبط)
                nid = re.sub(r"[^0-9A-Za-z_-]", "", (q.get("id") or ["x"])[0]); fd = os.path.join(os.path.dirname(NP), "review-frames"); os.makedirs(fd, exist_ok=True)
                open(os.path.join(fd, f"n{nid}_mark.jpg"), "wb").write(body)
                with LOCK:
                    o = load_notes(NP, VIDEO)
                    for n in o["notes"]:
                        if str(n["id"]) == nid: n["shot"] = f"review-frames/n{nid}_mark.jpg"
                    save_notes(NP, o)
                print(f"✏️ #{nid} رسم على الفريم — review-frames/n{nid}_mark.jpg", flush=True)
                return self._send(200, {"ok": True})
            if u.path == "/finish":   # زر «خلصت»: يعلّم الملف ويطبع الملاحظات ويطفي — الجلسة (اللي شغّلته بالخلفية) توصلها إشعار
                with LOCK:
                    o = load_notes(NP, VIDEO); o["finished"] = datetime.datetime.now().isoformat(timespec="seconds"); save_notes(NP, o)
                print(f"✅ خلص المراجعة — {len(o['notes'])} ملاحظة بـ{NP}\n   اقراها: python3 41_review.py notes '{VIDEO}' --frames", flush=True)
                threading.Timer(1.0, lambda: os._exit(0)).start()
                return self._send(200, {"ok": True})
            if u.path == "/bye":
                threading.Timer(4.0, lambda: (time.time() - LAST[0] > 3.5) and os._exit(0)).start()   # تحديث الصفحة ما يسكّر الخادم
                return self._send(200, {"ok": True})
            self._send(404, {"ok": False})

    port = int(_a("--port", "8797")); srv = None
    for pp in range(port, port + 20):   # منفذ ثابت = كروم يتذكر إذن المايك
        try: srv = ThreadingHTTPServer(("127.0.0.1", pp), H); port = pp; break
        except OSError: continue
    if not srv: sys.exit("❌ ما لقيت منفذ فاضي")
    url = f"http://localhost:{port}/"
    print(f"🎙️ شاشة المراجعة: {url}\n   الفيديو: {VIDEO}\n   الملاحظات تنحفظ أول بأول: {NP}\n   (Enter = وقّف وسجّل، وEnter ثانية تحفظ وتكمّل · مسافة = وقّف/شغّل بس)", flush=True)
    if "--no-open" not in sys.argv:
        chrome = "/Applications/Google Chrome.app"
        if sys.platform == "darwin" and os.path.exists(chrome): subprocess.Popen(["open", "-a", chrome, url])
        else: __import__("webbrowser").open(url)
    threading.Thread(target=lambda: [time.sleep(60) or (time.time() - LAST[0] > 6 * 3600 and os._exit(0)) for _ in iter(int, 1)], daemon=True).start()
    try: srv.serve_forever()
    except KeyboardInterrupt: pass
    sys.exit(0)

CAP_MB = 14.0                     # حد ملف المنشور 15 ميقا — نخلي هامش
if len(sys.argv) < 3:
    print(__doc__); sys.exit(1)
SRC = os.path.abspath(sys.argv[1]); BASE = os.path.dirname(SRC); OUT = os.path.abspath(sys.argv[2])
R = json.load(open(SRC, encoding="utf-8"))
HERE = os.path.dirname(os.path.abspath(__file__))
os.makedirs(os.path.join(OUT, "media"), exist_ok=True)
p = lambda rel: rel if os.path.isabs(rel) else os.path.join(BASE, rel)
safe = lambda s: re.sub(r"[^A-Za-z0-9_-]", "_", s) or "x"

def dur(f):
    o = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f], capture_output=True, text=True).stdout
    return float(o.strip() or 0)

def enc_reel(src, dst, d):
    # نفس الفيديو للمعاينة والتحميل: crf 21، ولو بيعدّي الحد نسقّف البت ريت على المدة
    br = int((CAP_MB * 8e6 / max(d, 1)) - 160e3)
    args = ["ffmpeg", "-nostdin", "-v", "error", "-y", "-i", src,
            "-vf", "scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2",
            "-c:v", "libx264", "-preset", "slow", "-crf", "21", "-maxrate", str(min(br, 8_000_000)), "-bufsize", str(2 * min(br, 8_000_000)),
            "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", dst]
    subprocess.run(args, check=True)

theme = {}
tp = p(R["theme"]) if R.get("theme") else None
if tp and os.path.exists(tp):
    theme = json.load(open(tp, encoding="utf-8"))
approve = R.get("approve_label") or (theme.get("review") or {}).get("approve_label") or "اعتمد"
files, items, warn = {"index.html": os.path.join(OUT, "index.html")}, [], []

for it in R.get("items", []):
    iid = safe(it["id"]); o = dict(id=it["id"], kind=it["kind"], title=it.get("title", ""), cap=it.get("cap", ""))
    if it["kind"] == "reel":
        src = p(it["video"]); d = dur(src)
        mp4, jpg = f"media/{iid}.mp4", f"media/{iid}.jpg"
        enc_reel(src, os.path.join(OUT, mp4), d)
        subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-y", "-ss", str(min(1.2, d / 2)), "-i", src, "-frames:v", "1",
                        "-vf", "scale=540:-2", "-q:v", "4", os.path.join(OUT, jpg)], check=True)
        o.update(video=mp4, poster=jpg, download=mp4, dur=it.get("dur") or "%d:%02d" % divmod(round(d), 60))
        for f in (mp4, jpg): files[f] = os.path.join(OUT, f)
    else:
        slides, full = [], []
        for i, s in enumerate(it.get("slides", []), 1):
            s = p(s); ext = os.path.splitext(s)[1].lower()
            ext = ext if ext in (".png", ".jpg", ".jpeg", ".webp") else ".png"
            f = f"media/{iid}_f{i}{ext}"                                # التحميل = الشرائح الأصلية بجودتها (الصفحة تجمعها zip)
            if ext == os.path.splitext(s)[1].lower(): shutil.copy(s, os.path.join(OUT, f))
            else: subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-y", "-i", s, os.path.join(OUT, f)], check=True)
            rel = f"media/{iid}_s{i}.jpg"                               # المعاينة jpg خفيف
            subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-y", "-i", s, "-vf", "scale=720:-2", "-q:v", "3",
                            os.path.join(OUT, rel)], check=True)
            slides.append(rel); full.append(f); files[rel] = os.path.join(OUT, rel); files[f] = os.path.join(OUT, f)
        o.update(slides=slides, download=f"{iid}.zip", download_files=full, dur=it.get("dur") or f"{len(slides)} شرائح")
    items.append(o)

data = dict(key=R.get("key") or R.get("title", ""), eyebrow=R.get("eyebrow", ""), title=R.get("title", ""), meta=R.get("meta", []),
            link=R.get("link"), how=R.get("how"), approve_label=approve, items=items, ideas=R.get("ideas", []))
tpl = open(os.path.join(HERE, "review.TEMPLATE.html"), encoding="utf-8").read()
css = "".join(f"--{k}:{theme[k]};" for k in ("bg", "ink", "acc") if isinstance(theme.get(k), str) and theme[k].startswith("#"))
html = (tpl.replace("__TITLE__", (R.get("title") or "مراجعة").replace("<", "&lt;"))
           .replace("/*__THEME__*/", css)
           .replace("/*__DATA__*/", json.dumps(data, ensure_ascii=False).replace("</", "<\\/")))
open(os.path.join(OUT, "index.html"), "w", encoding="utf-8").write(html)

for rel, f in files.items():
    mb = os.path.getsize(f) / 1e6
    if mb > 15: warn.append(f"{rel} {mb:.1f} ميقا — فوق حد النشر 15")
print(f"✅ {OUT}/index.html — {len(items)} عنصر، {len(files)} ملف، {sum(os.path.getsize(f) for f in files.values()) / 1e6:.1f} ميقا")
for w in warn: print("⚠️ ", w)
rel_out = {k: v for k, v in files.items() if k != "index.html"}
json.dump(rel_out, open(os.path.join(OUT, "files.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(f"   files (للنشر): {OUT}/files.json")
