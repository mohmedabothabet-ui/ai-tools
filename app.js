/* ============================================================
   أدوات الذكاء الاصطناعي — منطق التطبيق
   الملف ده هو اللي بيبني الصفحة. البيانات نفسها في tools.json
   ============================================================ */

/* بيانات الأدوات + الفئات — بتتحمّل من tools.json */
let DATA = [];
let CATS = [];

const BOT = "https://t.me/instinct_telegram_bot";
const RKEY = "ai_tools_recent_v1";

const STATUS = {
  "مربوطة ومتحققة": {cls:"p-ok", label:"مربوطة وشغالة"},
  "جاهزة بجوجل":    {cls:"p-g",  label:"جاهزة — جوجل"},
  "محتاجة باسورد":  {cls:"p-pw", label:"محتاجة باسورد"},
  "جاهزة من غير حساب": {cls:"p-free", label:"من غير حساب"},
  "مش متأكد":       {cls:"p-unk", label:"مش متأكد"},
  "اتقفلت":         {cls:"p-closed", label:"اتقفلت"},
  "اتدمجت":         {cls:"p-merged", label:"اتدمجت"},
  "اتغيّرت":        {cls:"p-changed", label:"غيّرت منتجها"}
};
const st = (s) => STATUS[s] || {cls:"p-free", label: s || "—"};
const isClosed = (t) => !!t.closed;

const norm = (s) => (s||"").toString().toLowerCase()
  .replace(/[\u064B-\u0652\u0670\u0640]/g,"")
  .replace(/[أإآٱ]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه")
  .replace(/[^\w\u0600-\u06FF\s.+]/g," ")
  .replace(/\s+/g," ").trim();

DATA.forEach(t => { t._s = norm([t.name,t.cat,t.login,t.note,t.status,t.price].join(" ")); });

const el = (id) => document.getElementById(id);
const listEl = el("list"), chipsEl = el("chips"), qEl = el("q"), askEl = el("ask");
let curCat = null;

function esc(s){ return (s==null?"":String(s)).replace(/[&<>"']/g, m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m])); }
const tg = (text) => BOT + "?text=" + encodeURIComponent(text);

/* ---------- آخر الطلبات: بتتحفظ في المتصفح (localStorage) ---------- */
function getRecent(){
  try { return JSON.parse(localStorage.getItem(RKEY) || "[]"); } catch(e){ return []; }
}
function addRecent(txt){
  let r = getRecent().filter(x => x !== txt);
  r.unshift(txt);
  r = r.slice(0, 6);
  try { localStorage.setItem(RKEY, JSON.stringify(r)); } catch(e){}
  renderRecent();
}
function renderRecent(){
  const r = getRecent();
  const box = el("recents");
  if(!r.length){ box.hidden = true; box.innerHTML = ""; return; }
  box.hidden = false;
  box.innerHTML = r.map(x => '<button class="recent" data-recent="'+esc(x)+'">'+esc(x)+'</button>').join("");
}
el("recents").addEventListener("click", (e)=>{
  const b = e.target.closest("[data-recent]");
  if(!b) return;
  askEl.value = b.dataset.recent;
  sendRequest();
});

/* ---------- إرسال الطلب: بيفتح تليجرام بالطلب جاهز + بينسخه ---------- */
function sendRequest(){
  const txt = askEl.value.trim();
  if(!txt){ askEl.focus(); toast("اكتب طلبك الأول"); return; }
  addRecent(txt);
  const url = tg(txt);
  try { navigator.clipboard.writeText(txt); } catch(e){}
  const a = document.createElement("a");
  a.href = url; a.target = "_blank"; a.rel = "noopener";
  document.body.appendChild(a); a.click(); a.remove();
  toast("لو الرسالة مش مكتوبة في تليجرام، الطلب اتنسخ — الصقه");
}
el("send").addEventListener("click", sendRequest);
askEl.addEventListener("keydown", (e)=>{
  if((e.ctrlKey || e.metaKey) && e.key === "Enter") sendRequest();
});

/* ---------- رسم كروت الأدوات ---------- */
function askHref(t){
  return tg("أنا في تطبيق الأدوات — عايز أشغّل " + t.name + " (" + t.url + ")");
}
function cardHTML(t){
  const s = st(t.status);
  const note = t.note ? '<p class="note">'+esc(t.note)+'</p>' : '';
  return '<article class="card" data-n="'+t.n+'">' +
    '<div class="top">' +
      '<a class="nm" href="'+esc(t.url)+'" target="_blank" rel="noopener noreferrer">'+esc(t.name)+
        '<span class="go">↗</span></a>' +
      '<span class="pill '+s.cls+'">'+esc(s.label)+'</span>' +
    '</div>' +
    '<div class="sub"><i>'+esc(t.cat)+'</i><i>'+esc(t.price)+'</i></div>' +
    '<p class="need">محتاج: <b>'+esc(t.login)+'</b></p>' + note +
    '<div class="acts">' +
      '<a class="btn open" href="'+esc(t.url)+'" target="_blank" rel="noopener noreferrer">افتح الأداة</a>' +
      '<a class="btn ask" href="'+askHref(t)+'" target="_blank" rel="noopener" data-ask="'+t.n+'">اسألني</a>' +
    '</div>' +
  '</article>';
}

function chipHTML(cat, label, count){
  return '<button class="chip'+(cat===curCat?" on":"")+'" data-cat="'+(cat===null?"":esc(cat))+'">'+esc(label)+
         (count!=null?' <b>'+count+'</b>':'')+'</button>';
}
function renderChips(){
  const live = DATA.filter(t=>!isClosed(t));
  let h = chipHTML(null, "الكل", live.length);
  for(const c of CATS){
    const n = live.filter(t=>t.cat===c).length;
    if(n) h += chipHTML(c, c, n);
  }
  chipsEl.innerHTML = h;
}
chipsEl.addEventListener("click", (e)=>{
  const b = e.target.closest(".chip"); if(!b) return;
  curCat = b.dataset.cat || null;
  renderChips(); render();
});

function renderTap(){
  const taps = DATA.filter(t => t.tap);
  if(!taps.length) return;
  el("tapSec").hidden = false;
  el("tapCount").textContent = taps.length + " أدوات";
  el("tapGrid").innerHTML = taps.map(t =>
    '<div class="taprow"><span class="t">'+esc(t.name)+'</span>'+
    '<span class="w">'+esc(t.login)+'</span>'+
    '<a href="'+esc(t.url)+'" target="_blank" rel="noopener noreferrer">افتح</a></div>').join("");
}

function render(){
  const q = norm(qEl.value);
  el("clr").classList.toggle("show", !!qEl.value);
  const live = DATA.filter(t=>!isClosed(t));
  let items = live;
  if(curCat) items = items.filter(t=>t.cat===curCat);
  if(q) items = items.filter(t=>t._s.includes(q));

  let html = "";
  if(q || curCat){
    html = '<div class="sec"><div class="sec-h"><h2>'+(q ? 'نتايج البحث' : esc(curCat))+
      '</h2><span>'+items.length+' أداة</span></div>'+
      '<div class="grid">'+items.map(cardHTML).join("")+'</div></div>';
  } else {
    for(const c of CATS){
      const g = items.filter(t=>t.cat===c);
      if(!g.length) continue;
      html += '<section class="sec"><div class="sec-h"><h2>'+esc(c)+'</h2><span>'+g.length+'</span></div>'+
              '<div class="grid">'+g.map(cardHTML).join("")+'</div></section>';
    }
  }
  if(!items.length) html = '<div class="empty"><b>مفيش نتايج</b>جرّب اسم تاني أو اختار «الكل»</div>';

  const closed = DATA.filter(isClosed);
  if(closed.length && !q && !curCat){
    html += '<details class="off"><summary>اتقفلت أو اتغيرت ('+closed.length+') — مطلعتش من القائمة</summary>'+
      '<div class="body"><div class="grid">'+closed.map(cardHTML).join("")+'</div></div></details>';
  }
  listEl.innerHTML = html;
  el("metaTxt").textContent = (q||curCat) ? items.length + " من " + live.length + " أداة" : live.length + " أداة";
  el("brandsub").textContent = live.length + " أداة شغالة + " + closed.length + " اتقفلت أو اتغيرت";
}

qEl.addEventListener("input", render);

/* زر «اسألني» جوه كل أداة: بينسخ رسالة فيها اسم الأداة */
document.addEventListener("click", async (e)=>{
  const a = e.target.closest("[data-ask]");
  if(!a) return;
  const t = DATA.find(x=>String(x.n)===a.dataset.ask);
  if(!t) return;
  try { await navigator.clipboard.writeText("أنا في تطبيق الأدوات — عايز أشغّل " + t.name + " (" + t.url + ")"); toast("الطلب اتنسخ — الصقه في تليجرام"); }
  catch(err){}
});

let toastT;
function toast(msg){
  const t = el("toast"); t.textContent = msg; t.classList.add("show");
  clearTimeout(toastT); toastT = setTimeout(()=>t.classList.remove("show"), 3000);
}

/* التثبيت على الشاشة الرئيسية */
let deferred = null;
const installBtn = el("installBtn");
window.addEventListener("beforeinstallprompt", (e)=>{
  e.preventDefault(); deferred = e; installBtn.classList.add("show");
});
installBtn.addEventListener("click", async ()=>{
  if(deferred){ deferred.prompt(); await deferred.userChoice; deferred = null; installBtn.classList.remove("show"); }
  else { el("sheet").classList.add("show"); }
});
el("sheetClose").addEventListener("click", ()=> el("sheet").classList.remove("show"));
el("sheet").addEventListener("click", (e)=>{ if(e.target.id==="sheet") el("sheet").classList.remove("show"); });

/* شريط «مفيش نت» */
function net(){ el("offline").classList.toggle("show", !navigator.onLine); }
window.addEventListener("online", net); window.addEventListener("offline", net); net();

/* تشغيل الـ service worker (اللي بيخلي التطبيق يشتغل أوفلاين) */
if("serviceWorker" in navigator){
  window.addEventListener("load", ()=> navigator.serviceWorker.register("./sw.js").catch(()=>{}));
}

/* تنبيه آيفون: إزاي يضيف التطبيق للشاشة الرئيسية */
const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform==="MacIntel" && navigator.maxTouchPoints>1);
if(isIOS && !window.matchMedia("(display-mode: standalone)").matches && !navigator.standalone){
  setTimeout(()=>{ if(!localStorage.getItem("iosHint")){ localStorage.setItem("iosHint","1"); el("sheet").classList.add("show"); } }, 2500);
}

/* ============================================================
   التشغيل: نحمّل الأدوات من tools.json وبعدين نرسم الصفحة
   لو عايز تضيف أداة: افتح tools.json وزوّد عنصر جديد في الآخر
   ============================================================ */
async function boot(){
  try {
    const res = await fetch('./tools.json', {cache: 'no-cache'});
    DATA = await res.json();
  } catch (e) {
    listEl.innerHTML = '<div class="empty"><b>البيانات مش موجودة</b>افتح الصفحة مرة تانية والنت شغال</div>';
    return;
  }
  CATS = [];
  for (const t of DATA) if (!CATS.includes(t.cat)) CATS.push(t.cat);
  DATA.forEach(t => { t._s = norm([t.name,t.cat,t.login,t.note,t.status,t.price].join(" ")); });
  renderChips(); renderTap(); renderRecent(); render();
}
boot();
