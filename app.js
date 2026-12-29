/* ============================================================
   شغل محمد — منطق التطبيق
   البيانات: tracks.json (المسارات) · tools.json (الأدوات) · todos.json
   ============================================================ */

let TRACKS = [], TTOOLS = [], TODOS = {};
let META = {};

const BOT = "https://t.me/instinct_telegram_bot";
const RKEY = "work_recent_v1";

const TOOL_STATUS = {
  "مربوطة ومتحققة": {cls:"p-ok", label:"مربوطة وشغالة"},
  "جاهزة بجوجل":    {cls:"p-g",  label:"جاهزة — جوجل"},
  "محتاجة باسورد":  {cls:"p-pw", label:"محتاجة باسورد"},
  "جاهزة من غير حساب": {cls:"p-free", label:"من غير حساب"},
  "مش متأكد":       {cls:"p-unk", label:"مش متأكد"},
  "اتقفلت":         {cls:"p-closed", label:"اتقفلت"},
  "اتدمجت":         {cls:"p-merged", label:"اتدمجت"},
  "اتغيّرت":        {cls:"p-changed", label:"غيّرت منتجها"}
};
const tst = (s) => TOOL_STATUS[s] || {cls:"p-free", label: s || "—"};
const isClosedTool = (t) => !!t.closed;

const TRACK_STATE = {
  "شغال": "s-run",
  "خلص": "s-done",
  "واقف": "s-hold",
  "واقف على قرارك": "s-dec",
  "متوقف بقرارك": "s-stop",
  "مقفول": "s-closed"
};
const ITEM_STATE = { "مفتوح":"i-open", "مقفول":"i-done", "ملغي":"i-cancel", "مش مسجل":"i-unk", "جزئي":"i-part" };

const norm = (s) => (s||"").toString().toLowerCase()
  .replace(/[\u064B-\u0652\u0670\u0640]/g,"")
  .replace(/[أإآٱ]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه")
  .replace(/[^\w\u0600-\u06FF\s.+]/g," ")
  .replace(/\s+/g," ").trim();

const el = (id) => document.getElementById(id);
function esc(s){ return (s==null?"":String(s)).replace(/[&<>"']/g, m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m])); }
const tg = (text) => BOT + "?text=" + encodeURIComponent(text);

/* ---------- آخر الطلبات ---------- */
function getRecent(){ try { return JSON.parse(localStorage.getItem(RKEY) || "[]"); } catch(e){ return []; } }
function addRecent(txt){
  let r = getRecent().filter(x => x !== txt);
  r.unshift(txt); r = r.slice(0, 6);
  try { localStorage.setItem(RKEY, JSON.stringify(r)); } catch(e){}
  renderRecent();
}
function renderRecent(){
  const r = getRecent(), box = el("recents");
  if(!r.length){ box.hidden = true; box.innerHTML = ""; return; }
  box.hidden = false;
  box.innerHTML = r.map(x => '<button class="recent" data-recent="'+esc(x)+'">'+esc(x)+'</button>').join("");
}
el("recents").addEventListener("click", (e)=>{
  const b = e.target.closest("[data-recent]"); if(!b) return;
  el("ask").value = b.dataset.recent; sendRequest();
});

/* ---------- إرسال الطلب ---------- */
function sendRequest(){
  const txt = el("ask").value.trim();
  if(!txt){ el("ask").focus(); toast("اكتب طلبك الأول"); return; }
  addRecent(txt);
  try { navigator.clipboard.writeText(txt); } catch(e){}
  const a = document.createElement("a");
  a.href = tg(txt); a.target = "_blank"; a.rel = "noopener";
  document.body.appendChild(a); a.click(); a.remove();
  toast("لو الرسالة مش مكتوبة في تليجرام، الطلب اتنسخ — الصقه");
}
el("send").addEventListener("click", sendRequest);
el("ask").addEventListener("keydown", (e)=>{ if((e.ctrlKey || e.metaKey) && e.key === "Enter") sendRequest(); });

/* ---------- أدوات صغيرة ---------- */
let toastT;
function toast(msg){
  const t = el("toast"); t.textContent = msg; t.classList.add("show");
  clearTimeout(toastT); toastT = setTimeout(()=>t.classList.remove("show"), 3000);
}
function trackById(id){ return TRACKS.find(t => t.id === id); }
const openItems = (t) => t.items.filter(i => i.s === "مفتوح");
const doneItems = (t) => t.items.filter(i => i.s === "مقفول");
const cancelItems = (t) => t.items.filter(i => i.s === "ملغي" || i.s === "مش مسجل");

/* ============================================================
   الرئيسية: الإحصائيات + اللي مستني قرار + كروت المسارات
   ============================================================ */
function renderStats(){
  const open = TRACKS.reduce((a,t)=> a + openItems(t).length, 0);
  const dec = TRACKS.reduce((a,t)=> a + t.decisions.length, 0);
  const items = TRACKS.reduce((a,t)=> a + t.items.length, 0);
  el("stats").innerHTML =
    '<div class="stat"><b>'+TRACKS.length+'</b><span>مسار</span></div>' +
    '<div class="stat"><b>'+items+'</b><span>بند متسجل</span></div>' +
    '<div class="stat"><b>'+open+'</b><span>بند مفتوح</span></div>' +
    '<div class="stat dec"><b>'+dec+'</b><span>مستني قرارك</span></div>';
  el("brandsub").textContent = TRACKS.length + ' مسار · ' + open + ' بند مفتوح · ' + dec + ' مستني قرارك';
  const up = el("upd");
  if(up) up.textContent = 'آخر تحديث: ' + (META.updated || 'مش مسجل');
}

function renderDecisions(){
  const rows = [];
  for(const t of TRACKS){
    for(const d of t.decisions){
      rows.push('<a class="dec" href="#/t/'+t.id+'"><span class="dn">'+esc(t.num)+'</span>'+
        '<div class="dt"><b>'+esc(d.q)+'</b><span>'+esc(t.name)+'</span>'+
        (d.note?'<p>'+esc(d.note)+'</p>':'')+'</div><span class="go">›</span></a>');
    }
  }
  el("decSec").hidden = !rows.length;
  el("decCount").textContent = rows.length + ' حاجة';
  if(rows.length > 6){
    el("decList").innerHTML = rows.slice(0,6).join("") +
      '<details class="fold morefold"><summary>والباقي ('+(rows.length-6)+')</summary><div class="dec-list">' +
      rows.slice(6).join("") + '</div></details>';
  } else {
    el("decList").innerHTML = rows.join("");
  }
}

function trackCard(t){
  const o = openItems(t).length, d = t.decisions.length;
  return '<a class="tcard" href="#/t/'+t.id+'">' +
    '<div class="tc-top"><span class="tnum">'+esc(t.num)+'</span>' +
      '<h3>'+esc(t.name)+'</h3>' +
      '<span class="pill '+(TRACK_STATE[t.state]||"s-hold")+'">'+esc(t.state)+'</span></div>' +
    '<p class="tc-line">'+esc(t.line)+'</p>' +
    '<div class="tc-meta">' +
      (d ? '<span class="mdec">'+d+' مستني قرارك</span>' : '') +
      (o ? '<span>'+o+' مفتوح</span>' : '') +
      '<span>'+t.items.length+' بند</span>' +
      '<span class="since">من '+esc(t.since)+'</span>' +
    '</div></a>';
}

function renderTracks(){
  el("trackList").innerHTML = TRACKS.map(trackCard).join("");
}

/* ============================================================
   صفحة مسار
   ============================================================ */
function itemRow(i){
  return '<li class="item '+(ITEM_STATE[i.s]||"i-unk")+'">' +
    '<span class="in">'+i.n+'</span>' +
    '<span class="it">'+esc(i.t)+'</span>' +
    '<span class="is">'+esc(i.s)+'</span></li>';
}

function renderTrack(id){
  const t = trackById(id);
  if(!t){ location.hash = "#/"; return; }
  const o = openItems(t), dn = doneItems(t), cn = cancelItems(t);
  let h = '<a class="back" href="#/">‹ كل المسارات</a>';
  h += '<div class="thead">' +
        '<span class="tnum big">'+esc(t.num)+'</span>' +
        '<h2>'+esc(t.name)+'</h2>' +
        '<span class="pill '+(TRACK_STATE[t.state]||"s-hold")+'">'+esc(t.state)+'</span>' +
       '</div>';
  h += '<p class="tline">'+esc(t.line)+'</p>';
  if(t.note) h += '<p class="caveat">'+esc(t.note)+'</p>';

  if(t.numbers.length){
    h += '<section class="sec"><div class="sec-h"><h2>الأرقام</h2><span>'+t.numbers.length+'</span></div><div class="nums">' +
      t.numbers.map(n=>'<div class="numcell"><span class="nk">'+esc(n.k)+'</span>'+
        '<b class="nv">'+esc(n.v)+'</b><span class="ns">'+esc(n.s)+'</span></div>').join("") +
      '</div></section>';
  }

  if(t.decisions.length){
    h += '<section class="sec"><div class="sec-h"><h2 class="hdec">مستني قرارك</h2><span>'+t.decisions.length+'</span></div>' +
      '<div class="dec-list">' + t.decisions.map(d =>
        '<div class="dec static"><div class="dt"><b>'+esc(d.q)+'</b>'+(d.note?'<p>'+esc(d.note)+'</p>':'')+'</div></div>'
      ).join("") + '</div></section>';
  }

  if(o.length){
    h += '<section class="sec"><div class="sec-h"><h2>اللي مفتوح</h2><span>'+o.length+'</span></div>' +
      '<ul class="items">'+o.map(itemRow).join("")+'</ul></section>';
  }
  if(dn.length){
    h += '<details class="fold"><summary>اللي خلص ('+dn.length+')</summary><ul class="items">'+dn.map(itemRow).join("")+'</ul></details>';
  }
  if(cn.length){
    h += '<details class="fold"><summary>ملغي أو مش مسجل ('+cn.length+')</summary><ul class="items">'+cn.map(itemRow).join("")+'</ul></details>';
  }

  if(t.todos.length){
    h += '<section class="sec"><div class="sec-h"><h2>تودو مرتبطة</h2><span>'+t.todos.length+'</span></div>' +
      '<ul class="todos">' + t.todos.map(id => {
        const td = TODOS[id];
        return '<li class="todo'+(td && td.owner==="user"?' mine':'')+'">' +
          '<span class="tt">'+esc(td ? td.title : "مش مسجل")+'</span>' +
          '<span class="to">'+(td && td.owner==="user" ? "عليك" : "عليّ")+'</span></li>';
      }).join("") + '</ul></section>';
  }

  h += '<p class="src">آخر تحديث: '+esc(META.updated||"مش مسجل")+'</p>';
  el("viewTrack").innerHTML = h;
}

/* ============================================================
   البحث الشامل: مسارات + بنود + أدوات
   ============================================================ */
function globalSearch(q){
  const box = el("gresults");
  const n = norm(q);
  el("gclr").classList.toggle("show", !!el("gq").value);
  if(!n){ box.hidden = true; box.innerHTML = ""; el("trackList").hidden = false; return; }
  el("trackList").hidden = true;

  const tr = TRACKS.filter(t => norm([t.name,t.num,t.line,(t.numbers||[]).map(x=>x.k+" "+x.v).join(" ")].join(" ")).includes(n));
  const it = [];
  for(const t of TRACKS) for(const i of t.items) if(norm(i.t).includes(n)) it.push({t,i});
  const to = TTOOLS.filter(t => !isClosedTool(t) && norm([t.name,t.cat,t.login,t.note||""].join(" ")).includes(n));

  let h = "";
  if(tr.length) h += '<section class="sec"><div class="sec-h"><h2>مسارات</h2><span>'+tr.length+'</span></div>' +
    '<div class="tgrid">'+tr.map(trackCard).join("")+'</div></section>';
  if(it.length) h += '<section class="sec"><div class="sec-h"><h2>بنود</h2><span>'+it.length+'</span></div><ul class="items">' +
    it.slice(0,40).map(({t,i}) => '<li class="item '+(ITEM_STATE[i.s]||"i-unk")+'"><span class="in">'+esc(t.num)+'.'+i.n+'</span>' +
      '<span class="it">'+esc(i.t)+' <a class="tin" href="#/t/'+t.id+'">'+esc(t.name)+'</a></span>' +
      '<span class="is">'+esc(i.s)+'</span></li>').join("") +
    (it.length>40?'<li class="more">وفيه '+(it.length-40)+' بند كمان — ضيّق البحث</li>':'') + '</ul></section>';
  if(to.length) h += '<section class="sec"><div class="sec-h"><h2>أدوات</h2><span>'+to.length+'</span></div><ul class="toolrows">' +
    to.slice(0,40).map(t => '<li><a href="'+esc(t.url)+'" target="_blank" rel="noopener noreferrer">'+esc(t.name)+'</a>' +
      '<span>'+esc(t.cat)+'</span></li>').join("") + '</ul></section>';
  if(!h) h = '<div class="empty"><b>مفيش نتايج</b>جرّب كلمة تانية</div>';

  box.hidden = false;
  box.innerHTML = h;
}

/* ============================================================
   الأدوات (زي ما هي)
   ============================================================ */
let curCat = null;
const qEl = () => el("q");

function askHref(t){ return tg("أنا في تطبيق شغل محمد — عايز أشغّل " + t.name + " (" + t.url + ")"); }
function cardHTML(t){
  const s = tst(t.status);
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
  const live = TTOOLS.filter(t=>!isClosedTool(t));
  const cats = [];
  for(const t of TTOOLS) if(!cats.includes(t.cat)) cats.push(t.cat);
  let h = chipHTML(null, "الكل", live.length);
  for(const c of cats){
    const n = live.filter(t=>t.cat===c).length;
    if(n) h += chipHTML(c, c, n);
  }
  el("chips").innerHTML = h;
}
el("chips").addEventListener("click", (e)=>{
  const b = e.target.closest(".chip"); if(!b) return;
  curCat = b.dataset.cat || null;
  renderChips(); renderTools();
});

function renderTap(){
  const taps = TTOOLS.filter(t => t.tap);
  if(!taps.length) return;
  el("tapSec").hidden = false;
  el("tapCount").textContent = taps.length + " أدوات";
  el("tapGrid").innerHTML = taps.map(t =>
    '<div class="taprow"><span class="t">'+esc(t.name)+'</span>'+
    '<span class="w">'+esc(t.login)+'</span>'+
    '<a href="'+esc(t.url)+'" target="_blank" rel="noopener noreferrer">افتح</a></div>').join("");
}

function renderTools(){
  const q = norm(qEl().value);
  el("clr").classList.toggle("show", !!qEl().value);
  const live = TTOOLS.filter(t=>!isClosedTool(t));
  let items = live;
  if(curCat) items = items.filter(t=>t.cat===curCat);
  if(q) items = items.filter(t=>norm([t.name,t.cat,t.login,t.note||"",t.status,t.price].join(" ")).includes(q));

  const cats = [];
  for(const t of TTOOLS) if(!cats.includes(t.cat)) cats.push(t.cat);

  let html = "";
  if(q || curCat){
    html = '<div class="sec"><div class="sec-h"><h2>'+(q ? 'نتايج البحث' : esc(curCat))+
      '</h2><span>'+items.length+' أداة</span></div>'+
      '<div class="grid">'+items.map(cardHTML).join("")+'</div></div>';
  } else {
    for(const c of cats){
      const g = items.filter(t=>t.cat===c);
      if(!g.length) continue;
      html += '<section class="sec"><div class="sec-h"><h2>'+esc(c)+'</h2><span>'+g.length+'</span></div>'+
              '<div class="grid">'+g.map(cardHTML).join("")+'</div></section>';
    }
  }
  if(!items.length) html = '<div class="empty"><b>مفيش نتايج</b>جرّب اسم تاني أو اختار «الكل»</div>';

  const closed = TTOOLS.filter(isClosedTool);
  if(closed.length && !q && !curCat){
    html += '<details class="off"><summary>اتقفلت أو اتغيرت ('+closed.length+') — مطلعتش من القائمة</summary>'+
      '<div class="body"><div class="grid">'+closed.map(cardHTML).join("")+'</div></div></details>';
  }
  el("list").innerHTML = html;
  el("metaTxt").textContent = (q||curCat) ? items.length + " من " + live.length + " أداة" : live.length + " أداة";
}

document.addEventListener("click", async (e)=>{
  const a = e.target.closest("[data-ask]");
  if(!a) return;
  const t = TTOOLS.find(x=>String(x.n)===a.dataset.ask);
  if(!t) return;
  try { await navigator.clipboard.writeText("أنا في تطبيق شغل محمد — عايز أشغّل " + t.name + " (" + t.url + ")"); toast("الطلب اتنسخ — الصقه في تليجرام"); }
  catch(err){}
});

/* ============================================================
   التوجيه بين الشاشات
   ============================================================ */
function setTab(name){
  document.querySelectorAll(".tab").forEach(b => b.classList.toggle("on", b.dataset.tab === name));
}

function route(){
  const h = location.hash || "#/";
  const m = h.match(/^#\/t\/([\w-]+)/);
  el("viewHome").hidden = true; el("viewTrack").hidden = true; el("viewTools").hidden = true;

  if(m){
    renderTrack(m[1]);
    el("viewTrack").hidden = false;
    setTab("home");
  } else if(h.indexOf("#/tools") === 0){
    renderChips(); renderTools();
    el("viewTools").hidden = false;
    setTab("tools");
  } else {
    el("viewHome").hidden = false;
    setTab("home");
  }
  window.scrollTo(0, 0);
}
window.addEventListener("hashchange", route);
el("tabs").addEventListener("click", (e)=>{
  const b = e.target.closest(".tab"); if(!b) return;
  location.hash = b.dataset.tab === "tools" ? "#/tools" : "#/";
});

let gT;
el("gq").addEventListener("input", ()=>{ clearTimeout(gT); gT = setTimeout(()=>globalSearch(el("gq").value), 90); });
el("gclr").addEventListener("click", ()=>{ el("gq").value = ""; globalSearch(""); el("gq").focus(); });
el("q").addEventListener("input", renderTools);
el("clr").addEventListener("click", ()=>{ el("q").value = ""; renderTools(); el("q").focus(); });

/* التثبيت */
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

/* مفيش نت */
function net(){ el("offline").classList.toggle("show", !navigator.onLine); }
window.addEventListener("online", net); window.addEventListener("offline", net); net();

if("serviceWorker" in navigator){
  window.addEventListener("load", ()=> navigator.serviceWorker.register("./sw.js").catch(()=>{}));
}
const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform==="MacIntel" && navigator.maxTouchPoints>1);
if(isIOS && !window.matchMedia("(display-mode: standalone)").matches && !navigator.standalone){
  setTimeout(()=>{ if(!localStorage.getItem("iosHint")){ localStorage.setItem("iosHint","1"); el("sheet").classList.add("show"); } }, 2500);
}

/* ============================================================
   التشغيل
   ============================================================ */
async function getJSON(path, fallback){
  try { const r = await fetch(path, {cache:'no-cache'}); if(!r.ok) throw 0; return await r.json(); }
  catch(e){ return fallback; }
}

async function boot(){
  const [tr, tl, td] = await Promise.all([
    getJSON('./tracks.json', null),
    getJSON('./tools.json', []),
    getJSON('./todos.json', [])
  ]);
  if(!tr){
    el("trackList").innerHTML = '<div class="empty"><b>البيانات مش موجودة</b>افتح الصفحة مرة تانية والنت شغال</div>';
  } else {
    TRACKS = tr.tracks || [];
    META = tr.meta || {};
  }
  TTOOLS = tl || [];
  for(const t of (td||[])) TODOS[t.id] = t;

  renderStats(); renderDecisions(); renderTracks(); renderRecent(); renderTap(); renderChips();
  el("footSrc").textContent = 'المصدر: ' + (META.source || '') + '. أي رقم مكتوب جنبه مصدره، واللي مش مسجل مكتوب «مش مسجل».';
  route();
}
boot();
