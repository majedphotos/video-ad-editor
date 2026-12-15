/* ═══ فحص المنطقة الآمنة + الهوك ═══
   node 08_safe_check.js <workdir>            → يفحص ويطبع النتيجة
   node 08_safe_check.js <workdir> --shot     → لو الفحص فشل: يطلّع كمان safe.jpg بعرض 540 (اللقطة الأسوأ وفوقها المناطق بالأحمر)

   ليش: انستقرام يغطي أسفل الريل بالكابشن والصوت وأزرار الحساب، ويمينه بأزرار اللايك والمشاركة.
   أي نص يدخل هالمناطق ينختفي على المشاهد وأنت ما تشوفه بالمعاينة.

   شلون: نرسم الشريحة نفسها بس نبدّل صورة الفيديو (ولقطات البي-رول والصور المولّدة) بلون مسطّح — فكل ما تبقّى = رسمك أنت.
   نفس حمولة init اللي يستخدمها 04_render_frames.js (theme + studio.json + behind.json + outro) — فاللي تفحصه = اللي ينرسم.
   نعدّ بكسلات رسمك داخل كل منطقة خطرة.
   الحدود تتعدّل بملف <work>/safe.json إذا احتجت.
   🙂 6.14 الوجه: ولا حرف عليه. نلوّن مكان الوجه بالفيديو (وبالقصّ) ونشوف شنو يغطيه من رسمك بعد كل حركات الكاميرا —
   الكلام ورا راسك ما ينحسب (أنت تغطيه). الوجوه: behind.json ← face.json ← أداة الماك. --noface يتخطّاه.                */
const path=require('path'), fs=require('fs');
const W=path.resolve(process.argv[2])+path.sep;
/* 🎞️ معرض الحركات: compose.html يطلب moves.js + moves-compose.js من مجلد الشغل — لو ناقصين ننسخهم من السكل قبل الفتح
   (بدونهم FX ما يتعرّف والمشهد يتخطّى). وcompose قديم بلا الوسمين: نركّبهم بعد الفتح عشان FX/MV يشتغلون وقت الرسم. */
const MOVES_SRC={'moves.js':path.join(__dirname,'..','motion','moves.js'),'moves-compose.js':path.join(__dirname,'moves-compose.js'),'styles.js':path.join(__dirname,'..','motion','styles.js')};
function movesCopy(){ const h=fs.readFileSync(W+'compose.html','utf8');
  for(const [f,src] of Object.entries(MOVES_SRC)) if(h.includes('src="'+f+'"')&&!fs.existsSync(W+f)&&fs.existsSync(src)){ fs.copyFileSync(src,W+f); console.log('🎞️ نسخت '+f+' لمجلد الشغل'); }
  /* 🎨 ستايلات المستخدم المسروقة (35_moves.py steal): نسخة styles.js بمجلد الشغل تنكتب من جديد مسبوقة فيها — وإلا useStyle('<مسروق>') ما يلقاه */
  if(h.includes('src="styles.js"')&&fs.existsSync(MOVES_SRC['styles.js'])){ try{ fs.writeFileSync(W+'styles.js',require(MOVES_SRC['styles.js']).bundle()); }catch(e){ console.log('⚠ styles bundle: '+e.message); } }
  /* 74 آية بسكينة: الخط العثماني يتحمّل من مجلد الشغل (MV.needFont) */
  const QF=path.join(__dirname,'..','motion','fonts','AmiriQuran-Regular.ttf'); if(h.includes('ayahCalm')&&!fs.existsSync(W+'AmiriQuran-Regular.ttf')&&fs.existsSync(QF)){ fs.copyFileSync(QF,W+'AmiriQuran-Regular.ttf'); console.log('🎞️ نسخت خط Amiri Quran لمجلد الشغل'); }
  /* 🎨 بنك الستايلات: MV.useStyle يحمّل خطوط الستايل من مجلد الشغل */
  if(h.includes('useStyle')){ const FD=path.join(__dirname,'..','motion','fonts'); for(const f of fs.readdirSync(FD).filter(f=>/\.ttf$/.test(f)&&!/Quran/.test(f))) if(!fs.existsSync(W+f)) fs.copyFileSync(path.join(FD,f),W+f); } }
async function movesInject(p){ if(await p.evaluate(()=>!!(window.FX&&window.MV&&window.STYLES))) return;
  for(const f of ['styles.js','moves.js','moves-compose.js']){ const src=[W+f,MOVES_SRC[f]].find(x=>fs.existsSync(x)); if(!src) continue;
    if(f==='styles.js'&&src===MOVES_SRC[f]){ try{ await p.addScriptTag({content:require(src).bundle()}); continue; }catch(e){} } await p.addScriptTag({path:src}); } }
const SHOT=process.argv.includes('--shot');
/* وجوه فريمات الفحص بإحداثيات فريم vfr النسبية 0..1 */
function facesFor(times){
  const F={}, need=[], VD=W+'vfr/'; if(process.argv.includes('--noface')||!fs.existsSync(VD)) return F;
  const bf=(BEHIND&&BEHIND.faces)||{}; const cp=require('child_process'), os=require('os');
  for(const t of times){ const i=Math.round(t*30)+1, id=String(i).padStart(5,'0'); if(!fs.existsSync(VD+id+'.jpg')) continue; need.push(id); }
  const uniq=[...new Set(need)], exe=W+'bt/facetrack'; let ok=fs.existsSync(exe);
  if(!ok&&process.platform==='darwin'){ try{ fs.mkdirSync(W+'bt',{recursive:true}); cp.execSync('swiftc -O -o '+JSON.stringify(exe)+' '+JSON.stringify(path.join(__dirname,'facetrack.swift')),{stdio:'pipe'}); ok=true; }catch(e){} }
  if(ok){ const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'fc_')); try{ for(const id of uniq) fs.symlinkSync(fs.realpathSync(VD+id+'.jpg'),path.join(tmp,id+'.jpg'));
      cp.execFileSync(exe,[tmp,path.join(tmp,'o.json')],{stdio:'pipe',maxBuffer:1e8}); for(const r of JSON.parse(fs.readFileSync(path.join(tmp,'o.json'),'utf8'))) if(r.face&&r.face.w) F[parseInt(r.f,10)]=[r.face.x,r.face.y,r.face.w,r.face.h]; }catch(e){ ok=false; } try{ fs.rmSync(tmp,{recursive:true,force:true}); }catch(e){} }
  if(!ok) for(const id of uniq){ const q=bf[parseInt(id,10)]; if(q) F[parseInt(id,10)]=[q.x/1080,q.y/1920,q.w/1080,q.h/1920]; }
  return F; }
const CFG=JSON.parse(fs.readFileSync(W+'sfx.json','utf8'));
const THEME=fs.existsSync(W+'theme.json')?JSON.parse(fs.readFileSync(W+'theme.json','utf8')):{};
const caps=JSON.parse(fs.readFileSync(W+'caps.json','utf8'));
const BEHIND=fs.existsSync(W+'behind.json')?JSON.parse(fs.readFileSync(W+'behind.json','utf8')):null;
const STUDIO=fs.existsSync(W+'studio.json')?JSON.parse(fs.readFileSync(W+'studio.json','utf8')):null;
const FPS=30, OUT_D=Number(CFG.outro??0)||0, DUR=Number(caps.total)+OUT_D;   /* 6.0: بلا outro = 0 (كان NaN) */

/* المناطق الخطرة — نسبة الحبر المسموحة داخل كل وحدة */
const DEF={
  zones:[
    {k:'أعلى الشاشة (اسم الحساب وزر المتابعة)', x:0,   y:0,    w:1080, h:150, hard:true,  max:0.004},
    {k:'أسفل الشاشة (كابشن انستقرام والصوت)',   x:0,   y:1620, w:1080, h:300, hard:true,  max:0.002},
    {k:'حزام الأسفل الحذر',                     x:0,   y:1500, w:1080, h:120, hard:false, max:0.010},
    {k:'يمين الشاشة (لايك · تعليق · مشاركة)',   x:950, y:1100, w:130,  h:650, hard:true,  max:0.010}   /* 1٪: أقل من كذا = حافة كرت لا نص */
  ],
  hook_max:0.5            // أول كابشن لازم يظهر بأول نصف ثانية
};
const SAFE=fs.existsSync(W+'safe.json')?{...DEF,...JSON.parse(fs.readFileSync(W+'safe.json','utf8'))}:DEF;

function resolvePuppeteer(){
  for(const p of [process.env.PUPPETEER_PATH,'puppeteer-core','puppeteer',
      path.join(process.cwd(),'node_modules/puppeteer-core')]) {
    if(!p) continue; try{ return require(p); }catch(e){}
  }
  throw new Error('ما لقيت puppeteer-core — ثبّته: npm i puppeteer-core');
}
/* ── كروم: يلقاه على ويندوز وماك ولينكس (مضاف) ── */
const {pathToFileURL}=require('url');
const fileURL=p=>pathToFileURL(p).href;
function findChrome(){
  if(process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const LA=process.env.LOCALAPPDATA||'';
  const PF=process.env.ProgramFiles||'C:/Program Files';
  const P86=process.env['ProgramFiles(x86)']||'C:/Program Files (x86)';
  const cands=[
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    PF+'/Google/Chrome/Application/chrome.exe',
    P86+'/Google/Chrome/Application/chrome.exe',
    LA+'/Google/Chrome/Application/chrome.exe',
    PF+'/Microsoft/Edge/Application/msedge.exe',
    P86+'/Microsoft/Edge/Application/msedge.exe',
    '/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser'];
  for(const c of cands){ try{ if(c && fs.existsSync(c)) return c; }catch(e){} }
  throw new Error('ما لقيت كروم — حدّد CHROME_PATH');
}
const CHROME=findChrome();
/* بكسلان مصمتان (أحمر وأخضر) يحلّان محل صورة الفيديو.
   نرسم كل لحظة مرتين: البكسل اللي يتغيّر بينهما = مكان الفيديو، واللي يثبت = رسمك أنت.
   بهالطريقة الفحص ما يعتمد على ألوان الثيم إطلاقاً. */
const FLAT_A='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAF0lEQVR4nGP4z8BAEiJN9aiGUQ1DSgMAkPn/Afnh+ngAAAAASUVORK5CYII=';
const FLAT_B='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAFUlEQVR4nGNg+M9AGhrVMKph+GoAAJHq/wEkpOWMAAAAAElFTkSuQmCC';

(async()=>{
  /* ── 1) الهوك: متى يبان أول كابشن ── */
  const first=caps.cards[0];
  const hook=first?first.s:99;
  const hookOK=hook<=SAFE.hook_max;

  if(!fs.existsSync(W+'compose.html')){
    console.log('— الهوك —');
    console.log(hookOK?`✅ أول كابشن عند ${hook.toFixed(2)} ثانية`
      :`❌ أول كابشن عند ${hook.toFixed(2)} ثانية — لازم قبل ${SAFE.hook_max}`);
    console.log('ℹ️  ما فيه compose.html — فحص البكسل للمحرّك الخفيف بس.');
    console.log('   بريموشن: خلّ "guides": true بـsafe.json ثم 04b_remotion.sh <work> studio — تشوف المناطق الحمراء حيّة.');
    process.exit(hookOK?0:3);
  }

  /* ── 2) المنطقة الآمنة ── */
  const puppeteer=resolvePuppeteer();
  const b=await puppeteer.launch({executablePath:CHROME,headless:'new',
    args:['--no-sandbox','--allow-file-access-from-files','--font-render-hinting=none','--force-color-profile=srgb']});
  const p=await b.newPage();
  const _seen=new Set(), perr=m=>{ if(_seen.has(m)) return; _seen.add(m); process.stderr.write('[compose] '+m+'\n'); };
  p.on('pageerror',e=>perr('PAGEERR '+e.message));
  p.on('console',m=>{ if(m.type()==='error') perr(m.text()); });
  await p.setViewport({width:1080,height:1920,deviceScaleFactor:1});
  await p.setCacheEnabled(false);   // لا تقرأ نسخة مخبّأة من compose.html
  movesCopy();
  await p.goto(fileURL(W+'compose.html'),{waitUntil:'networkidle0'});
  await movesInject(p);
  /* 6.0: مجلد شغل قديم فيه moves-compose.js قبل 6.0 — نلف MV.frameAt/personAt هني عشان الفريم المجمّد ينحسب فيديو مو رسم */
  await p.evaluate(()=>{ if(!window.MV||!MV.frameAt||String(MV.frameAt).includes('__SAFE_FLAT')) return;
    const f0=MV.frameAt, p0=MV.personAt;
    const dh=(Y,im,R)=>{ R=R||{x:0,y:0,w:1080,h:1920}; const sw=im.naturalWidth,sh=im.naturalHeight,sc=Math.max(R.w/sw,R.h/sh),cw=R.w/sc,ch=R.h/sc,fa=typeof FACE_ANCH==='number'?FACE_ANCH:0.3;
      Y.drawImage(im,(sw-cw)/2,(sh-ch)*fa,cw,ch,R.x,R.y,R.w,R.h); };
    MV.frameAt=function(Y,t,R){ if(window.__SAFE_FLAT){ dh(Y,window.__SAFE_FLAT,R); return true; } return f0.apply(this,arguments); };
    if(p0){ MV.personAt=function(Y,t,R){ return window.__SAFE_FLAT?true:p0.apply(this,arguments); }; MV.personAt.ok=p0.ok; } });
  /* 🪝 الهوك: نفس تركيب 04_render_frames.js — لو compose.html ما فيه hook-card.js والثيم فيه hook، نركّبه عشان نفحص اللي ينرسم فعلاً */
  if(THEME.hook&&!(await p.evaluate(()=>!!window.HookCard))){ const hc=[path.join(__dirname,'hook-card.js'),W+'hook-card.js'].find(f=>fs.existsSync(f)); if(hc) await p.addScriptTag({path:hc}); }
  const FF=THEME.font||'Cairo';
  await p.evaluate(()=>new Promise(r=>{const l=document.getElementById('LOGO');
    if(!l||l.complete)return r(); l.onload=r; l.onerror=r; setTimeout(r,3000);}));
  /* نفس حمولة 04 — بدون studio يرسم المحرّك تخطيطاً غير اللي بالفيديو وتفوت الملصقات والبي-رول.
     صورة الشخص المقصوص الحقيقية ما نحطها (بكسلاته ثابتة بين اللونين فتنحسب «رسماً» غلط) — نحط بدالها صورة شفافة
     بمدى behind.json، عشان «ورا الراس/طبقات» ينرسمون وينفحصون (قبل 28 سبتمبر كانوا مخفيين عن الفحص). */
  await p.evaluate((c,o,t,b,st)=>window.init({cards:c.cards,total:c.total,outro:o,theme:t,behind:b,studio:st}),caps,OUT_D,THEME,BEHIND,STUDIO);
  /* ⚠️ بعد init لا قبلها — الخط اللي مو Cairo يُحقن داخل init (نفس علّة 04) */
  await p.evaluate(async f=>{
    const W=['400','600','700','800','900'];
    await Promise.all(W.map(w=>document.fonts.load(w+' 60px '+f,'عربي ـ 123')));   /* نص عربي إلزامي — بدونه ينزل الجزء اللاتيني بس */
    await document.fonts.ready;
  },FF);

  /* أوقات الفحص: كل 0.4 ثانية + بداية ومنتصف كل كابشن + كرت النهاية */
  const T=new Set();
  for(let t=0;t<DUR;t+=0.4) T.add(+t.toFixed(2));
  for(const c of caps.cards){T.add(+(c.s+0.25).toFixed(2));T.add(+((c.s+c.e)/2).toFixed(2));}
  for(let t=caps.total;t<DUR;t+=0.3) T.add(+t.toFixed(2));
  const times=[...T].filter(t=>t>=0&&t<DUR).sort((a,b)=>a-b);

  /* ── الوجه: رسمتين الفرق بينهم لون مكان الوجه بس. البكسل اللي ما تغيّر داخله = شي رسمته فوق الوجه ── */
  const FACES=facesFor(times), FT=times.filter(t=>FACES[Math.round(t*30)+1]);
  const faceHits=!FT.length?[]:await p.evaluate(async(FT,FACES,dirs)=>{
    const cv=document.getElementById('cv'), X=cv.getContext('2d',{willReadFrequently:true}), W=1080, H=1920;
    const VF=document.getElementById('VF'), mk=(w,h)=>{const c=document.createElement('canvas'); c.width=w; c.height=h; return c;};
    const load=src=>new Promise(r=>{const im=new Image(); im.onload=()=>r(im); im.onerror=()=>r(null); im.src=src;});
    const one=async t=>{
      const i=Math.round(t*30)+1, f=FACES[i]; if(!f) return null; const id=String(i).padStart(5,'0');
      const src=await load('vfr/'+id+'.jpg'); if(!src) return null; const w=540, h=Math.round(540*src.naturalHeight/src.naturalWidth);
      /* وسط الوجه: العيون لين الذقن (70٪ عرض × 80٪ ارتفاع) — بلا حواف الشعر */
      const R=[(f[0]+f[2]*0.15)*w,(f[1]+f[3]*0.14)*h,f[2]*0.7*w,f[3]*0.8*h];
      const per=await load('bt/person/'+id+'.png'), inR=per&&dirs.some(r=>i>=r[0]&&i<=r[1]);
      const pic=c=>{ const a=mk(w,h), y=a.getContext('2d'); y.fillStyle='#7a1f1f'; y.fillRect(0,0,w,h); y.fillStyle=c; y.fillRect(...R); return a; };
      const shot=async c=>{ const a=pic(c), u=a.toDataURL('image/png'); const im=await load(u); if(window.setPerson){ let pu=null; if(inR){ const b=mk(w,h), y=b.getContext('2d'); y.drawImage(per,0,0,w,h); y.globalCompositeOperation='source-in'; y.drawImage(a,0,0); pu=b.toDataURL('image/png'); } await window.setPerson(pu,null); }
        window.draw(t); if(window.MV&&MV.pending&&MV.pending()) await MV.settle(); await window.setFrame(u); window.__SAFE_FLAT=im; window.draw(t); const d=X.getImageData(0,0,W,H).data; window.__SAFE_FLAT=null; return d; };
      const A=await shot('#10c0ff'), B=await shot('#ffe010'); let x0=W,y0=H,x1=-1,y1=-1,n=0;
      for(let y=0;y<H;y++) for(let x=0;x<W;x++){ const k=(y*W+x)*4; if(Math.abs(A[k]-B[k])+Math.abs(A[k+1]-B[k+1])+Math.abs(A[k+2]-B[k+2])>70){ n++; if(x<x0)x0=x; if(x>x1)x1=x; if(y<y0)y0=y; if(y>y1)y1=y; } }
      if(n<600) return null;                                    /* الوجه مو ظاهر (شرح كامل، بي-رول) أو أصغر من 25 بكسل */
      const bw=x1-x0+1, bh=y1-y0+1, edge=x0<3||y0<3||x1>W-4||y1>H-4, as=R[2]/R[3]; let area=bw*bh;
      if(!edge){ const full=Math.max(bw*bw/as,bh*bh*as); if(full>area*1.12) area=full; }          /* شريط غطى نص الوجه: نكمّل المساحة من تناسبه */
      area-=bw+bh;                                               /* حواف المستطيل نص بكسل — لا تنحسب */
      return {t,cov:Math.max(0,1-n/area),box:[x0,y0,bw,bh]}; };
    const out=[];
    for(const t of FT){ const r=await one(t); if(!r||r.cov<0.03) continue;
      let keep=true; for(const d of [-0.2,0.2]){ const q=t+d; if(q<0||!FACES[Math.round(t*30)+1]) continue; const i=Math.round(q*30)+1; if(!FACES[i]) FACES[i]=FACES[Math.round(t*30)+1]; const z=await one(q); if(z&&z.cov<0.03) keep=false; }   /* انتقال سريع يمر = مو كلام واقف على الوجه */
      if(keep) out.push(r); }
    return out;
  },FT,FACES,(BEHIND&&BEHIND.ranges)||[]);

  const res=await p.evaluate(async(times,zones,bg,FA,FB,BH)=>{
    const CLEAR='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
    const person=async t=>{ if(!BH||!window.setPerson) return; const i=Math.round(t*30)+1;
      const inR=(BH.ranges||[]).some(r=>i>=r[0]&&i<=r[1]); await window.setPerson(inR?CLEAR:null,(BH.faces&&BH.faces[i])||null); };
    const cv=document.getElementById('cv'), X=cv.getContext('2d',{willReadFrequently:true});
    const hx=h=>{h=h.replace('#','');return [parseInt(h.slice(0,2),16),parseInt(h.slice(2,4),16),parseInt(h.slice(4,6),16)];};
    const B=hx(bg||"#F3EFEA"), W=1080, H=1920, EDGE=24;   /* هامش حافة الكادر — تداخل حواف الصورة يعطي إنذاراً كاذباً */
    const out=zones.map(z=>({k:z.k,hard:z.hard,max:z.max,worst:0,at:0}));
    let novid=0;
    /* لقطات البي-رول والصور المولّدة صور بعد — نبدّلها بنفس اللونين، وإلا تنحسب رسماً وتغطي الشاشة كلها */
    const mk=src=>{const im=new Image(); im.src=src; return im.decode().then(()=>im);};
    const IA=await mk(FA), IB=await mk(FB);
    const pools=[]; try{ if(typeof BR!=='undefined') for(const k in BR) pools.push(BR[k]); }catch(e){}
    try{ if(typeof GENI!=='undefined') for(const k in GENI) pools.push(GENI[k]); }catch(e){}
    const orig=pools.map(o=>o.imgs);
    const swap=im=>pools.forEach((o,j)=>{ o.imgs=orig[j].map(()=>im); });
    const near=(v,a,d)=>Math.abs(v-a)<d;
    for(const t of times){
      await person(t);
      window.draw(t); if(window.MV&&MV.pending&&MV.pending()) await MV.settle();   /* فريم بوقت ثاني/خط إضافي (65، 74) يتحمّل قبل القياس */
      /* 6.0: MV.frameAt (فريم مجمّد من vfr/ بالانتقالات) يرسم نفس اللون المسطّح — صورة فيديو مو نص (كانت إنذار كاذب) */
      await window.setFrame(FA); swap(IA); window.__SAFE_FLAT=IA; window.draw(t); const A=X.getImageData(0,0,W,H).data;
      await window.setFrame(FB); swap(IB); window.__SAFE_FLAT=IB; window.draw(t); const C=X.getImageData(0,0,W,H).data;
      window.__SAFE_FLAT=null;
      /* لقطة ما تغيّرت بين اللونين = الفيديو ما انرسم (شرح كامل R_OFF أو كرت النهاية) — ما نتخطّاها:
         تنقاس بلا قناع الفيديو، فكل بكسل غير الخلفية = رسمك. */
      let moved=0;
      for(let i=0;i<A.length;i+=16){ if(Math.abs(A[i]-C[i])>25){moved++;} }
      const vid=moved/(W*H/4) >= 0.05; if(!vid) novid++;
      // حدود كرت الفيديو (إطاره وظله) مو نصاً — نتجاهل شريطاً حولها
      let R=null; try{ R=window.vrect?window.vrect(t):null; }catch(e){}
      const onEdge=(x,y)=>{
        if(!R) return false;
        const inY = y>R.y-14 && y<R.y+R.h+14, inX = x>R.x-14 && x<R.x+R.w+14;
        return (inY && (near(x,R.x,14)||near(x,R.x+R.w,14))) || (inX && (near(y,R.y,14)||near(y,R.y+R.h,14)));
      };
      zones.forEach((z,zi)=>{
        let ink=0;
        const x1=Math.max(EDGE,z.x), x2=Math.min(W-EDGE,z.x+z.w);
        const y1=Math.max(EDGE,z.y), y2=Math.min(H-EDGE,z.y+z.h);
        for(let y=y1;y<y2;y++){
          const row=y*W*4;
          for(let x=x1;x<x2;x++){
            const i=row+x*4;
            if(onEdge(x,y)) continue;
            // تغيّر بين اللونين = الفيديو نفسه، مو رسمك
            if(vid&&(Math.abs(A[i]-C[i])>25||Math.abs(A[i+1]-C[i+1])>25||Math.abs(A[i+2]-C[i+2])>25)) continue;
            const r=A[i],g=A[i+1],b=A[i+2];
            // خلفية أو ظلّ خفيف فوقها (ظلال الكروت مو نصاً — لا تُحسب)
            if(Math.abs(r-B[0])<=50&&Math.abs(g-B[1])<=50&&Math.abs(b-B[2])<=50) continue;
            if(r<18&&g<18&&b<18) continue;                                                   // ظل أسود
            ink++;
          }
        }
        const f=ink/Math.max(1,(x2-x1)*(y2-y1));
        if(f>out[zi].worst){out[zi].worst=f;out[zi].at=t;}
      });
    }
    pools.forEach((o,j)=>{ o.imgs=orig[j]; });   // رجّع الصور الأصلية (للقطة --shot)
    return {out, novid};
  },times,SAFE.zones,THEME.bg||'#F3EFEA',FLAT_A,FLAT_B,BEHIND?{ranges:BEHIND.ranges,faces:BEHIND.faces}:null);
  const novid=res.novid||0; const zones=res.out||res;

  /* ── 3) التقرير ── */
  const pct=x=>(x*100).toFixed(2)+'٪';
  console.log('— الهوك —');
  console.log(hookOK?`✅ أول كابشن عند ${hook.toFixed(2)} ثانية`
    :`❌ أول كابشن عند ${hook.toFixed(2)} ثانية — متأخر. لازم قبل ${SAFE.hook_max} (نصف المشاهدين ينزلون بأول ثانية)`);
  console.log('— المنطقة الآمنة (عيّنة '+times.length+' لقطة'+(novid?' · منها '+novid+' بلا فيديو (شرح كامل/كرت النهاية) انقاست بلا قناع':'')+') —');
  let bad=[];
  for(const z of zones){
    const ok=z.worst<=z.max;
    if(!ok&&z.hard) bad.push(z);
    console.log(`${ok?'✅':(z.hard?'❌':'⚠️ ')} ${z.k}: ${pct(z.worst)} من المساحة عند ${z.at.toFixed(2)}ث (المسموح ${pct(z.max)})`);
  }
  if(FT.length){ const w=faceHits.slice().sort((a,b)=>b.cov-a.cov)[0];
    console.log(w?`❌ الوجه: رسمك يغطي ${Math.round(w.cov*100)}٪ منه عند ${w.t.toFixed(2)}ث${faceHits.length>1?' (و'+(faceHits.length-1)+' لحظة ثانية: '+faceHits.filter(x=>x!==w).slice(0,6).map(x=>x.t.toFixed(1)).join('، ')+')':''} — انقله ورا الراس أو على سطح بالمكان أو فوق (references/place-text.md)`
      :`✅ الوجه: ولا شي عليه (${FT.length} لقطة فيها وجه)`);
    if(w) bad.push({k:'face',hard:true,max:0.03,worst:w.cov,at:w.t}); }
  else if(!process.argv.includes('--noface')) console.log('ℹ️  الوجه ما انفحص (ما لقيت وجه، أو الجهاز مو ماك) — شوفه بعينك بورقة اللقطات');
  const worst=zones.slice().sort((a,b)=>(b.worst/b.max)-(a.worst/a.max))[0];

  if(SHOT&&worst&&bad.length){        /* لقطة حقيقية وفوقها المناطق بالأحمر — بس لو فيه فشل، وبعرض 540 */
    if(fs.existsSync(W+'vfr')){
      const NVF=fs.readdirSync(W+'vfr').filter(f=>f.endsWith('.jpg')).length;
      const i=Math.min(NVF,Math.max(1,Math.round(worst.at*FPS)+1));
      await p.evaluate(s=>window.setFrame(s),fileURL(W+'vfr/'+String(i).padStart(5,'0')+'.jpg'));
    }else{ await p.evaluate(s=>window.setFrame(s),FLAT_A); }   // بلا فريمات: اللون المسطّح يكفي للمعاينة
    const d=await p.evaluate(async(t,zones,BH)=>{
      if(BH&&window.setPerson){ const i=Math.round(t*30)+1, inR=(BH.ranges||[]).some(r=>i>=r[0]&&i<=r[1]);
        await window.setPerson(inR?'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=':null,(BH.faces&&BH.faces[i])||null); }
      window.draw(t);
      const X=document.getElementById('cv').getContext('2d');
      X.save();
      for(const z of zones){
        X.fillStyle='rgba(255,0,60,0.24)'; X.fillRect(z.x,z.y,z.w,z.h);
        X.strokeStyle='rgba(255,0,60,0.9)'; X.lineWidth=4; X.strokeRect(z.x,z.y,z.w,z.h);
      }
      X.restore();
      const sm=document.createElement('canvas'); sm.width=540; sm.height=960;
      sm.getContext('2d').drawImage(document.getElementById('cv'),0,0,540,960);
      return sm.toDataURL('image/jpeg',0.85);
    },worst.at,SAFE.zones,BEHIND?{ranges:BEHIND.ranges,faces:BEHIND.faces}:null);
    fs.writeFileSync(W+'safe.jpg',Buffer.from(d.split(',')[1],'base64'));
    console.log('🖼  '+W+'safe.jpg (540 عرض) — اللقطة عند '+worst.at.toFixed(2)+'ث والمناطق الحمراء يغطيها انستقرام');
  }else if(SHOT) console.log('ℹ️  ما فيه فشل — ما طلّعت safe.jpg');
  await Promise.race([b.close(),new Promise(r=>setTimeout(r,5000))]);   /* v3.5: كروم أحياناً ما يقفل فيعلق الفحص بعد ما ينجح */

  if(bad.length||!hookOK){ console.log('\n❌ لا تسلّم قبل الإصلاح: ارفع العنصر فوق الحزام أو صغّره.'); process.exit(3); }
  console.log('\n✅ كل شي داخل المنطقة الآمنة.');
  setTimeout(()=>process.exit(0),300);
})();
