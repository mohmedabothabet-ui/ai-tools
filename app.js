/* ============================================================
   شغل محمد — منطق التطبيق
   البيانات: tracks.json · tools.json · todos.json · updates.json
   ============================================================ */

const APP_VER = "v17";

/* ============================================================
   إعدادات التوصيل — التبديل سطر واحد بس
   "telegram" = الحالي (بيفتح تليجرام)   ·   "server" = يبعت على API
   ============================================================ */
const SEND_MODE = "server";
const CHAT_HOST = "https://hearty-dedication-production-4bad3a4a.up.railway.app";
const CHAT_SEND = CHAT_HOST + "/api/chat/send";
const CHAT_REPLIES = CHAT_HOST + "/api/chat/replies";
const CHAT_POLL_MS = 5000;
const DEVKEY = "wa_device_v1";
const DKEY = "wa_draft_v1";

function getDevice(){
  let d = null;
  try{ d = localStorage.getItem(DEVKEY); }catch(e){}
  if(!d || !/^[0-9a-f]{32}$/.test(d)){
    const b = new Uint8Array(16);
    (window.crypto || window.msCrypto).getRandomValues(b);
    d = Array.prototype.map.call(b, function(x){ return ("0" + x.toString(16)).slice(-2); }).join("");
    try{ localStorage.setItem(DEVKEY, d); }catch(e){}
  }
  return d;
}

const BOT = "https://t.me/instinct_telegram_bot";
const HKEY = "work_hist_v1";
const UKEY = "work_updates_v1";

let TRACKS = [], TTOOLS = [], TODOS = {}, UPDATES = [], META = {};
let UPD_SRC = "ملف التحديثات";

const TOOL_STATUS = {
  "مربوطة وشغالة":    {cls:"p-ok",   label:"مربوطة وشغالة"},
  "جاهزة تحتاج تسجيل": {cls:"p-g",    label:"جاهزة — محتاجة تسجيل"},
  "محتاجة ضغطة":      {cls:"p-pw",   label:"محتاجة ضغطة"},
  "مدفوعة":           {cls:"p-paid", label:"مدفوعة"},
  "اتقفلت أو اتغيرت": {cls:"p-closed", label:"اتقفلت أو اتغيرت"},
  "مش متأكد":         {cls:"p-unk",  label:"مش متأكد"},
  "مربوطة ومتحققة":   {cls:"p-ok",   label:"مربوطة وشغالة"},
  "جاهزة بجوجل":      {cls:"p-g",    label:"جاهزة — محتاجة تسجيل"},
  "محتاجة باسورد":    {cls:"p-pw",   label:"محتاجة ضغطة"},
  "جاهزة من غير حساب":{cls:"p-free", label:"من غير حساب"}
};
const ACC = {
  "حساب":  {cls:"a-acct", label:"بحسابي"},
  "بدون":  {cls:"a-free", label:"من غير حساب"},
  "خطوة":  {cls:"a-step", label:"محتاجة خطوة"}
};
const tst = (s) => TOOL_STATUS[s] || {cls:"p-free", label: s || "—"};
const isClosedTool = (t) => !!t.closed;

const TRACK_STATE = {
  "شغال": "s-run", "خلص": "s-done", "واقف": "s-hold",
  "واقف على قرارك": "s-dec", "متوقف بقرارك": "s-stop", "مقفول": "s-closed"
};
const ITEM_STATE = { "مفتوح":"i-open", "مقفول":"i-done", "ملغي":"i-cancel", "مش مسجل":"i-unk", "جزئي":"i-part" };
const UPD_STATE = { "اتنفذ":"u-done", "شغال":"u-run", "مستني":"u-wait", "متعطل":"u-block", "اتأجل":"u-late" };
const HSTAT = ["مستني", "اتنفذ", "اتأجل"];

const norm = (s) => (s||"").toString().toLowerCase()
  .replace(/[\u064B-\u0652\u0670\u0640]/g,"")
  .replace(/[أإآٱ]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه")
  .replace(/[^\w\u0600-\u06FF\s.+]/g," ")
  .replace(/\s+/g," ").trim();

const el = (id) => document.getElementById(id);
function esc(s){ return (s==null?"":String(s)).replace(/[&<>"']/g, m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m])); }
const tg = (text) => BOT + "?text=" + encodeURIComponent(text);

let toastT;
function toast(msg){
  const t = el("toast"); if(!t) return;
  t.textContent = msg;
  // الحبة تفضل فوق الشريط السفلي بمسافة — مش فوقه
  let b = 20;
  const c = document.querySelector(".composer");
  if(c){
    const r = c.getBoundingClientRect();
    const fixed = getComputedStyle(c).position === "fixed";
    if(fixed && r.height && r.bottom > window.innerHeight - 6)
      b = Math.round(window.innerHeight - r.top) + 12;
  }
  t.style.bottom = "calc(" + b + "px + env(safe-area-inset-bottom))";
  t.classList.add("show");
  clearTimeout(toastT); toastT = setTimeout(()=>t.classList.remove("show"), 3000);
}

/* ---------- السجل (localStorage) ---------- */
function getHist(){ try { return JSON.parse(localStorage.getItem(HKEY) || "[]"); } catch(e){ return []; } }
function saveHist(h){ try { localStorage.setItem(HKEY, JSON.stringify(h.slice(0,300))); } catch(e){} }
function pushHist(text){
  const h = getHist();
  h.unshift({ id: "h" + Date.now(), text: text, ts: Date.now(), status: "مستني" });
  saveHist(h); renderHist(); renderSet();
}
function cycleHist(id){
  const h = getHist(), it = h.find(x => x.id === id);
  if(!it) return;
  it.status = HSTAT[(HSTAT.indexOf(it.status) + 1) % HSTAT.length];
  saveHist(h); renderHist(); toast("الحالة: " + it.status);
}
function fmtDate(ts){
  try {
    return new Date(ts).toLocaleString("ar-EG", { day:"numeric", month:"long", hour:"2-digit", minute:"2-digit" });
  } catch(e){ return ""; }
}

function renderHist(){
  const h = getHist();
  el("histCount").textContent = h.length + " طلب";
  if(!h.length){
    el("histList").innerHTML = '<div class="empty"><b>مفيش طلبات لسه</b>اكتب طلبك من الخانة اللي تحت، وهيتسجل هنا</div>';
    return;
  }
  el("histList").innerHTML = '<div class="hist">' + h.map(x =>
    '<div class="hrow"><div class="hmain"><p>' + esc(x.text) + '</p>' +
      '<span class="hdate">' + esc(fmtDate(x.ts)) + '</span></div>' +
      '<button class="hstat ' + (x.status === "اتنفذ" ? "ok" : x.status === "اتأجل" ? "late" : "wait") +
      '" data-hist="' + esc(x.id) + '">' + esc(x.status) + '</button></div>'
  ).join("") + '</div>';
}
el("histList").addEventListener("click", (e)=>{
  const b = e.target.closest("[data-hist]"); if(!b) return;
  cycleHist(b.dataset.hist);
});

/* ---------- إيه اللي بيتعمل ---------- */
function renderUpdates(){
  const u = UPDATES;
  el("updCount").textContent = u.length ? u.length + " تحديث" : "";
  if(!u.length){
    el("updList").innerHTML = '<div class="empty"><b>مفيش تحديثات</b>أول ما ينزل ملف تحديثات هيظهر هنا</div>';
    return;
  }
  let html = "";
  for(const x of u){
    html += '<div class="urow">' +
      '<div class="utop"><span class="utrack">' + esc(x.track || "—") + '</span>' +
      '<span class="ustat ' + (UPD_STATE[x.status] || "u-wait") + '">' + esc(x.status || "—") + '</span></div>' +
      '<p class="uwhat">' + esc(x.what) + '</p>' +
      '<div class="umeta"><span>' + esc(x.date || "") + (x.time ? " · " + esc(x.time) : "") + '</span>' +
      '<span class="usrc">' + esc(x.source || "مش مسجل") + '</span></div></div>';
  }
  el("updList").innerHTML = html;
}

/* ============================================================
   سجل الشات (مطفي — بيشتغل بس لما SEND_MODE = "server")
   ============================================================ */
let chatPoll = null, lastSince = 0, chatFirstLoad = true, chatError = false;
const seenIds = {};

async function sendToServer(text){
  const r = await fetch(CHAT_SEND, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ device: getDevice(), text: text })
  });
  const j = await r.json().catch(function(){ return null; });
  if(!r.ok) throw new Error((j && (j.error || j.message)) || ("HTTP " + r.status));
  return j;
}

function chatBox(){ return el("chatlog"); }

function showChat(){
  setTimeout(syncComposerPad, 0);
  const box = chatBox();
  if(!box) return;
  document.body.classList.toggle("has-chat", box.children.length > 0);
}

const BASE_TITLE = document.title;
function pendingFailed(){
  return document.querySelectorAll(".bubble.me.failed").length;
}
function updatePending(){
  const n = pendingFailed();
  document.title = (n ? "(" + n + ") " : "") + BASE_TITLE;
  const s = el("send");
  if(!s) return;
  s.classList.toggle("hasfail", n > 0);
  if(n > 1) s.setAttribute("data-fail", String(n)); else s.removeAttribute("data-fail");
  s.setAttribute("aria-label", n ? "إرسال — فيه " + n + " رسالة مبعتتش" : "إرسال");
}
function watchPending(){
  const log = chatBox ? chatBox() : null;
  if(!log || !window.MutationObserver) return;
  new MutationObserver(()=>updatePending()).observe(log, {childList:true, subtree:true});
  updatePending();
}
function addBubble(text, who, when, opts){
  const box = chatBox();
  if(!box) return null;
  const o = opts || {};
  const d = document.createElement("div");
  d.className = "bubble " + who + (o.failed ? " failed" : "");
  d.textContent = text;
  const meta = document.createElement("span");
  meta.className = "bmeta";
  meta.textContent = o.failed ? "مبعتتش" : (when ? new Date(when).toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" }) : "");
  if(meta.textContent) d.appendChild(meta);
  if(o.failed && o.retry){
    const btn = document.createElement("button");
    btn.className = "bretry";
    btn.type = "button";
    btn.textContent = "جرّب تبعتها تاني";
    btn.addEventListener("click", function(){ o.retry(d); });
    d.appendChild(btn);
  }
  box.appendChild(d);
  box.scrollTop = box.scrollHeight;
  showChat();
  return d;
}

function chatNote(text, btnLabel, onClick){
  const box = chatBox();
  if(!box) return;
  const d = document.createElement("div");
  d.className = "chatnote";
  d.textContent = text;
  if(btnLabel){
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = btnLabel;
    b.addEventListener("click", onClick);
    d.appendChild(document.createElement("br"));
    d.appendChild(b);
  }
  box.appendChild(d);
  box.scrollTop = box.scrollHeight;
  showChat();
}

function clearChatNotes(){
  const box = chatBox();
  if(!box) return;
  box.querySelectorAll(".chatnote").forEach(function(n){ n.remove(); });
  showChat();
}

async function pollReplies(){
  if(SEND_MODE !== "server") return;
  try{
    const r = await fetch(CHAT_REPLIES + "?device=" + encodeURIComponent(getDevice()) + "&since=" + lastSince, { cache: "no-store" });
    if(!r.ok) throw new Error("HTTP " + r.status);
    const j = await r.json();
    const rows = (j && j.rows) || [];
    clearChatNotes();
    chatError = false;
    for(const row of rows){
      const id = Number(row.id || 0);
      if(id && seenIds[id]) continue;
      if(id){ seenIds[id] = 1; if(id > lastSince) lastSince = id; }
      addBubble(row.text || "", row.from === "agent" ? "them" : "me", row.created_at);
    }
    if(chatFirstLoad && !rows.length && !chatBox().querySelector(".bubble")){
      chatNote("لسه مفيش ردود — أول ما محمد يرد هتلاقيها هنا");
    }
    chatFirstLoad = false;
  }catch(e){
    if(chatError) return;
    chatError = true;
    chatNote("مش قادر أجيب الردود دلوقتي — يمكن النت قطع", "جرّب تاني", function(){ chatError = false; clearChatNotes(); pollReplies(); });
  }
}

function startChatPolling(){
  if(SEND_MODE !== "server" || chatPoll) return;
  chatPoll = setInterval(function(){ if(!document.hidden) pollReplies(); }, CHAT_POLL_MS);
  pollReplies();
}

document.addEventListener("visibilitychange", function(){
  if(SEND_MODE !== "server") return;
  if(document.hidden){ if(chatPoll){ clearInterval(chatPoll); chatPoll = null; } }
  else { pollReplies(); if(!chatPoll) chatPoll = setInterval(function(){ if(!document.hidden) pollReplies(); }, CHAT_POLL_MS); }
});

/* ============================================================
   الرئيسية
   ============================================================ */
const openItems = (t) => t.items.filter(i => i.s === "مفتوح");
const doneItems = (t) => t.items.filter(i => i.s === "مقفول");
const cancelItems = (t) => t.items.filter(i => i.s === "ملغي" || i.s === "مش مسجل");
function trackById(id){ return TRACKS.find(t => t.id === id); }

function renderStats(){
  const open = TRACKS.reduce((a,t)=> a + openItems(t).length, 0);
  const dec = TRACKS.reduce((a,t)=> a + t.decisions.length, 0);
  const items = TRACKS.reduce((a,t)=> a + t.items.length, 0);
  el("stats").innerHTML =
    '<div class="stat"><b>'+TRACKS.length+'</b><span>مسار</span></div>' +
    '<div class="stat"><b>'+items+'</b><span>بند متسجل</span></div>' +
    '<div class="stat"><b>'+open+'</b><span>بند مفتوح</span></div>' +
    '<div class="stat dec"><b>'+dec+'</b><span>مستني قرارك</span></div>';
  const sub = TRACKS.length + ' مسار · ' + open + ' بند مفتوح · ' + dec + ' مستني قرارك';
  el("brandsub").textContent = sub;
  el("dsub").textContent = sub;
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
function renderTracks(){ el("trackList").innerHTML = TRACKS.map(trackCard).join(""); }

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
  h += '<div class="thead"><span class="tnum big">'+esc(t.num)+'</span>' +
        '<h2>'+esc(t.name)+'</h2>' +
        '<span class="pill '+(TRACK_STATE[t.state]||"s-hold")+'">'+esc(t.state)+'</span></div>';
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
   البحث الشامل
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
  box.hidden = false; box.innerHTML = h;
}

/* ============================================================
   الأدوات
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
    (t.acc && ACC[t.acc] ? '<div class="accrow"><span class="acc '+ACC[t.acc].cls+'">'+esc(ACC[t.acc].label)+'</span></div>' : '') +
    '<p class="need">محتاج: <b>'+esc(t.login)+'</b></p>' + note +
    '<div class="acts">' +
      '<a class="btn open" href="'+esc(t.url)+'" target="_blank" rel="noopener noreferrer">افتح الأداة</a>' +
      '<button class="btn ask" type="button" data-ask="'+t.n+'">اسألني</button>' +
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
function renderToolStats(){
  const c = {};
  for(const t of TTOOLS) c[t.status] = (c[t.status]||0) + 1;
  const acc = {"حساب":0, "بدون":0, "خطوة":0};
  for(const t of TTOOLS) if(t.acc && acc[t.acc]!==undefined) acc[t.acc]++;
  const total = TTOOLS.length;
  const strip = el("tstats");
  if(strip){
    strip.innerHTML =
      '<div class="ts"><b>'+total+'</b><span>إجمالي</span></div>' +
      '<div class="ts ok"><b>'+(c["مربوطة وشغالة"]||0)+'</b><span>مربوطة</span></div>' +
      '<div class="ts g"><b>'+(c["جاهزة تحتاج تسجيل"]||0)+'</b><span>جاهزة للتسجيل</span></div>' +
      '<div class="ts pw"><b>'+(c["محتاجة ضغطة"]||0)+'</b><span>ضغطة</span></div>' +
      '<div class="ts paid"><b>'+(c["مدفوعة"]||0)+'</b><span>مدفوعة</span></div>' +
      '<div class="ts cl"><b>'+(c["اتقفلت أو اتغيرت"]||0)+'</b><span>مقفولة</span></div>' +
      '<div class="ts unk"><b>'+(c["مش متأكد"]||0)+'</b><span>مش متأكد</span></div>' +
      '<div class="tsplit">من الـ'+(c["مربوطة وشغالة"]||0)+' المربوطة: <b>'+acc["حساب"]+'</b> بحسابي · <b>'+acc["بدون"]+'</b> من غير حساب · <b>'+acc["خطوة"]+'</b> محتاجة خطوة</div>';
  }
  const snap = el("tsnap");
  if(snap){
    snap.innerHTML = '<span class="sn-ic">⌘</span><span class="sn-t">الأدوات</span>' +
      '<span class="sn-n">'+(c["مربوطة وشغالة"]||0)+' مربوطة من '+total+' · '+
      (c["جاهزة تحتاج تسجيل"]||0)+' جاهزة للتسجيل · '+(c["محتاجة ضغطة"]||0)+' محتاجة ضغطة</span>' +
      '<span class="sn-go">›</span>';
  }
}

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
  const q = "عايز أشغّل " + t.name + " (" + t.url + ") — إيه الخطوة الجاية؟";
  const box = el("ask");
  if(box){
    box.value = q;
    try{ localStorage.setItem(DKEY, q); }catch(e){}
    grow(); box.focus();
    toast("السؤال جاهز في الخانة — ابعته لما تكون جاهز");
  }
});

/* ============================================================
   الإعدادات
   ============================================================ */
function renderSet(){
  el("setVer").textContent = APP_VER;
  el("setData").textContent = META.updated || "مش مسجل";
  el("setHist").textContent = getHist().length + " طلب";
}
el("btnRefresh").addEventListener("click", async ()=>{ await boot(); toast("البيانات اتحدثت"); });
el("btnClearHist").addEventListener("click", ()=>{ saveHist([]); renderHist(); renderSet(); toast("السجل اتمسح"); });

/* ============================================================
   خانة الكتابة (زي ChatGPT)
   ============================================================ */
let pendingImg = null;

function cchipsRender(){
  const box = el("cchips");
  if(!pendingImg){ box.hidden = true; box.innerHTML = ""; return; }
  box.hidden = false;
  box.innerHTML = '<span class="achip">صورة: ' + esc(pendingImg.name) +
    ' <button data-rmimg aria-label="شيل">×</button></span>';
}
el("cchips").addEventListener("click", (e)=>{
  if(e.target.closest("[data-rmimg]")){ pendingImg = null; cchipsRender(); }
});
el("btnImg").addEventListener("click", ()=> el("fileImg").click());
el("fileImg").addEventListener("change", (e)=>{
  const f = e.target.files && e.target.files[0];
  if(!f) return;
  pendingImg = f; cchipsRender();
  el("fileImg").value = "";
});

/* المايك — بيختفي لو المتصفح مش داعمه */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
if(SR){
  const btn = el("btnMic"); btn.hidden = false;
  let rec = null, listening = false;
  btn.addEventListener("click", ()=>{
    if(listening && rec){ rec.stop(); return; }
    try {
      rec = new SR(); rec.lang = "ar-EG"; rec.interimResults = false; rec.maxAlternatives = 1;
      rec.onresult = (ev)=>{ const t = ev.results[0][0].transcript; el("ask").value = (el("ask").value + " " + t).trim(); grow(); };
      rec.onend = ()=>{ listening = false; btn.classList.remove("on"); };
      rec.onerror = ()=>{ listening = false; btn.classList.remove("on"); toast("المايك مش شغال دلوقتي"); };
      rec.start(); listening = true; btn.classList.add("on");
    } catch(err){ toast("المايك مش متاح"); }
  });
}

function syncComposerPad(){
  const c = document.querySelector(".composer");
  if(!c) return;
  const fixed = getComputedStyle(c).position === "fixed";
  const h = fixed ? Math.round(c.getBoundingClientRect().height) : 0;
  document.body.style.setProperty("--chh", (h ? h + 12 : 0) + "px");
  document.documentElement.style.setProperty("--chh", (h ? h + 12 : 0) + "px");
}
function grow(){
  const a = el("ask");
  if(!a) return;
  a.style.height = "auto";
  const cs = getComputedStyle(a);
  const max = parseInt(cs.maxHeight, 10) || 140;
  const want = a.scrollHeight;
  a.style.height = Math.min(want, max) + "px";
  const over = want > max + 1;
  a.style.overflowY = over ? "auto" : "hidden";
  if(over && document.activeElement === a) a.scrollTop = a.scrollHeight;
  syncComposerPad();
}
el("ask").addEventListener("input", grow);
el("ask").addEventListener("focus", ()=>{ const x=el("ask"); if(x.scrollHeight > x.clientHeight + 1) x.scrollTop = x.scrollHeight; });
window.addEventListener("resize", ()=>{ grow(); });
window.addEventListener("orientationchange", ()=>{ setTimeout(grow, 120); });
el("ask").addEventListener("input", ()=>{ try{ localStorage.setItem(DKEY, el("ask").value); }catch(e){} });

async function copyImg(f){
  try {
    if(!window.ClipboardItem) return false;
    const item = new ClipboardItem({ [f.type || "image/png"]: f });
    await navigator.clipboard.write([item]);
    return true;
  } catch(e){ return false; }
}

async function sendRequest(){
  const a = el("ask");
  let txt = a.value.trim();
  if(!txt && !pendingImg){ a.focus(); toast("اكتب طلبك الأول"); return; }
  const img = pendingImg;
  let note = "";
  if(img){
    const copied = await copyImg(img);
    note = " [صورة: " + img.name + (copied ? " — اتنسخت للحافظة" : "") + "]";
  }
  const full = (txt + note).trim();
  if(!navigator.onLine){
    toast("مفيش نت — الكلام سايبه لك في الخانة، جرّب تاني لما النت يرجع");
    return;
  }
  if(SEND_MODE === "server"){
    const body = full;
    addBubble(body, "me", null, {});
    a.value = ""; pendingImg = null; cchipsRender(); grow();
    try{ localStorage.removeItem(DKEY); }catch(e){}
    const box = document.querySelector(".cbox");
    if(box){ box.classList.add("sending"); box.setAttribute("aria-busy","true"); }
    try{
      const res = await sendToServer(body);
      if(res && res.id != null && Number(res.id) > lastSince) lastSince = Number(res.id);
      pushHist(body);
      toast("اتبعت — مستني الرد…");
      maybeAskPush();
    }catch(err){
      const mine = chatBox() ? chatBox().querySelectorAll(".bubble.me") : [];
      const last = mine.length ? mine[mine.length - 1] : null;
      if(last) last.remove();
      addBubble(body, "me", null, { failed: true, retry: function(el2){
        if(el2) el2.remove();
        el("ask").value = body;
        sendRequest();
      }});
      toast("مقدرتش أبعت: " + (err && err.message ? err.message : "خطأ"));
    } finally {
      if(box){ box.classList.remove("sending"); box.removeAttribute("aria-busy"); }
    }
    return;
  }
  pushHist(full);
  try { navigator.clipboard.writeText(full); } catch(e){}
  const link = document.createElement("a");
  link.href = tg(full); link.target = "_blank"; link.rel = "noopener";
  document.body.appendChild(link); link.click(); link.remove();
  a.value = ""; pendingImg = null; cchipsRender(); grow();
  try{ localStorage.removeItem(DKEY); }catch(e){}
  toast(img ? "افتح تليجرام وابعت — والصورة اتنسخت للحافظة" : "افتح تليجرام وابعت الرسالة من هناك");
}
el("send").addEventListener("click", sendRequest);
el("ask").addEventListener("keydown", (e)=>{
  if(e.key === "Enter" && !e.shiftKey && !e.isComposing){ e.preventDefault(); sendRequest(); }
});

/* ============================================================
   مستني منك
   ============================================================ */
function renderWaiting(){
  const taps = TTOOLS.filter(t => t.status === "محتاجة ضغطة" && !isClosedTool(t));
  const decs = [];
  for(const t of TRACKS) for(const d of t.decisions) decs.push({t: t, d: d});
  const miss = [];
  for(const t of TRACKS) for(const i of t.items) if(i.s === "مش مسجل") miss.push({t: t, i: i});

  if(el("waitTools")){
    el("waitTools").innerHTML = taps.map(cardHTML).join("");
    el("waitToolsSec").hidden = !taps.length;
    el("waitToolsN").textContent = taps.length + " أداة";
  }
  if(el("waitDec")){
    el("waitDec").innerHTML = decs.map(function(x){
      return '<a class="dec" href="#/t/'+x.t.id+'"><span class="dn">'+esc(x.t.num)+'</span>'+
        '<div class="dt"><b>'+esc(x.d.q)+'</b><span>'+esc(x.t.name)+'</span>'+
        (x.d.note?'<p>'+esc(x.d.note)+'</p>':'')+'</div><span class="go">\u203a</span></a>';
    }).join("");
    el("waitDecSec").hidden = !decs.length;
    el("waitDecN").textContent = decs.length + " قرار";
  }
  if(el("waitMiss")){
    let h = miss.map(function(x){
      return '<a class="dec" href="#/t/'+x.t.id+'"><span class="dn">'+esc(x.t.num)+'</span>'+
        '<div class="dt"><b>'+esc(x.i.t)+'</b><span>'+esc(x.t.name)+'</span></div>'+
        '<span class="go">\u203a</span></a>';
    }).join("");
    const named = TRACKS.reduce(function(a,t){ return a + t.items.length; }, 0);
    const reg = (META && META.registry) || {};
    if(reg.total && reg.total > named){
      h += '<div class="dec"><span class="dn">!</span><div class="dt"><b>'+(reg.total - named)+' بند في الجرد من غير اسم</b>'+
        '<span>الجرد بيذكر '+reg.total+' بند، واللي اتسمى بالاسم '+named+' — والأسماء مش موجودة في الجرد، فمحتاجين اللوج الأصلي</span></div></div>';
    }
    el("waitMiss").innerHTML = h;
    el("waitMissSec").hidden = !h;
    el("waitMissN").textContent = miss.length + " بند";
  }
  el("waitCount").textContent = (taps.length + decs.length + miss.length) + " حاجة";
}

/* ============================================================
   التوجيه
   ============================================================ */
function setTab(name){
  document.querySelectorAll(".tab").forEach(b => b.classList.toggle("on", b.dataset.tab === name));
  document.querySelectorAll(".dnav a").forEach(a => a.classList.toggle("on", a.dataset.nav === name));
}
function showView(v){
  ["viewHome","viewTracks","viewWaiting","viewTrack","viewTools","viewHistory","viewUpdates","viewSettings"]
    .forEach(id => { el(id).hidden = (id !== v); });
  document.body.dataset.view = v.replace(/^view/, "").toLowerCase();
  requestAnimationFrame(()=>{ try { syncComposerPad(); } catch(e){} });
}
function drawer(open){
  el("drawer").classList.toggle("show", open);
  el("scrim").classList.toggle("show", open);
  el("drawer").setAttribute("aria-hidden", open ? "false" : "true");
}
el("burger").addEventListener("click", ()=> drawer(!el("drawer").classList.contains("show")));
el("scrim").addEventListener("click", ()=> drawer(false));

let navDepth = 0;
function backTarget(){
  const h = location.hash || "#/";
  if(h.indexOf("#/t/") === 0) return "#/tracks";
  return "#/";
}
function updateBack(){
  const btn = el("backBtn");
  if(!btn) return;
  const h = location.hash || "#/";
  btn.hidden = (h === "#/" || h === "" || h === "#");
}
function route(){
  const h = location.hash || "#/";
  const m = h.match(/^#\/t\/([\w-]+)/);
  drawer(false);
  if(m){ renderTrack(m[1]); showView("viewTrack"); setTab("tracks"); }
  else if(h.indexOf("#/tracks") === 0){ renderStats(); renderDecisions(); renderTracks(); showView("viewTracks"); setTab("tracks"); }
  else if(h.indexOf("#/waiting") === 0){ renderWaiting(); showView("viewWaiting"); setTab("waiting"); }
  else if(h.indexOf("#/tools") === 0){ renderChips(); renderTools(); showView("viewTools"); setTab("tools"); }
  else if(h.indexOf("#/history") === 0){ renderHist(); showView("viewHistory"); setTab("history"); }
  else if(h.indexOf("#/updates") === 0){ renderUpdates(); showView("viewUpdates"); setTab("updates"); }
  else if(h.indexOf("#/settings") === 0){ renderSet(); showView("viewSettings"); setTab(""); }
  else { showView("viewHome"); setTab("home"); }
  window.scrollTo(0, 0);
  updateBack();
}
window.addEventListener("hashchange", ()=>{ navDepth++; route(); });
const backBtn = el("backBtn");
if(backBtn) backBtn.addEventListener("click", ()=>{
  if(navDepth > 0) history.back();
  else location.hash = backTarget();
});

const moreBtn = el("cmore");
if(moreBtn) moreBtn.addEventListener("click", ()=> drawer(true));

let gT;
el("gq").addEventListener("input", ()=>{ clearTimeout(gT); gT = setTimeout(()=>globalSearch(el("gq").value), 90); });
el("gclr").addEventListener("click", ()=>{ el("gq").value = ""; globalSearch(""); el("gq").focus(); });
el("q").addEventListener("input", renderTools);
el("clr").addEventListener("click", ()=>{ el("q").value = ""; renderTools(); el("q").focus(); });

/* التثبيت */
let deferred = null;
const installBtn = el("installBtn");
const installBtn2 = el("installBtn2");
const installBtns = [installBtn, installBtn2].filter(Boolean);
function setInstall(on){ installBtns.forEach(b=>b.classList.toggle("show", !!on)); }
async function doInstall(ev){
  if(deferred){
    deferred.prompt();
    try{ await deferred.userChoice; }catch(e){}
    deferred = null; setInstall(false);
  } else if(ev && ev.currentTarget === installBtn2){
    el("sheet").classList.add("show");
  }
}
window.addEventListener("beforeinstallprompt", (e)=>{
  e.preventDefault(); deferred = e; setInstall(true);
});
window.addEventListener("appinstalled", ()=>{ deferred = null; setInstall(false); });
installBtns.forEach(b=>b.addEventListener("click", doInstall));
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
  const [tr, tl, td, up] = await Promise.all([
    getJSON('./tracks.json', null),
    getJSON('./tools.json', []),
    getJSON('./todos.json', []),
    getJSON('./updates.json', null)
  ]);
  if(!tr){
    el("trackList").innerHTML = '<div class="empty"><b>البيانات مش موجودة</b>افتح الصفحة مرة تانية والنت شغال</div>';
  } else {
    TRACKS = tr.tracks || [];
    META = tr.meta || {};
  }
  TTOOLS = tl || [];
  TODOS = {};
  for(const t of (td||[])) TODOS[t.id] = t;

  if(up && up.updates && up.updates.length){
    UPDATES = up.updates;
    try { localStorage.setItem(UKEY, JSON.stringify(up)); } catch(e){}
  } else {
    try { const c = JSON.parse(localStorage.getItem(UKEY) || "null"); UPDATES = (c && c.updates) || []; } catch(e){ UPDATES = []; }
  }

  renderStats(); renderDecisions(); renderTracks(); renderTap(); renderChips(); renderToolStats();
  renderHist(); renderUpdates(); renderSet();
  el("footSrc").textContent = 'المصدر: ' + (META.source || '') + '. أي رقم مكتوب جنبه مصدره، واللي مش مسجل مكتوب «مش مسجل».';
  try{
    const d = localStorage.getItem(DKEY);
    if(d && el("ask")){ el("ask").value = d; grow(); }
  }catch(e){}
  route();
  updateBack();
  startChatPolling();
}

/* ============================================================
   v15: الإشعارات — الفرونت بس
   المفاتيح وتخزين الاشتراكات والإرسال على السيرفر.
   ============================================================ */
const VAPID_PUBLIC = "BP1Lhv-zZlOamjx_EkbFx3JiTS2B7OAp0W1Qo5vNVkJvJZebLy3-emWg0rf2MHeYOOauNICYjDumhGbYqCOlH7I";
const PUSH_ASKED = "push_asked_v1";
const NOTIF_BAR_OFF = "notif_bar_off_v1";

function isStandalone(){
  try { return window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true; }
  catch(e){ return false; }
}
function pushSupport(){
  if(!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return "unsupported";
  if(isIOS && !isStandalone()) return "ios-needs-install";
  return "ok";
}
function notifState(){
  const sup = pushSupport();
  if(sup !== "ok") return sup;
  try { return Notification.permission; } catch(e){ return "unsupported"; }
}
function b64ToU8(base64){
  const pad = "=".repeat((4 - base64.length % 4) % 4);
  const raw = atob((base64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(raw.length);
  for(let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}
function showNotifBar(on){
  const bar = el("notifBar");
  if(!bar) return;
  let off = false;
  try { off = localStorage.getItem(NOTIF_BAR_OFF) === "1"; } catch(e){}
  bar.hidden = !(on && !off);
}
function renderNotif(){
  const st = notifState();
  const label = el("setNotif"), btn = el("btnNotif"), hint = el("notifHint");
  if(!label) return;
  let subbed = false;
  try { subbed = localStorage.getItem("push_sub_v1") === "1"; } catch(e){}
  const txt = {
    granted: subbed ? "مفعّلة" : "الإذن مفتوح — مش متسجلة على السيرفر",
    denied: "مقفولة من المتصفح",
    default: "لسه مش مفعّلة",
    unsupported: "المتصفح مش بيدعمها",
    "ios-needs-install": "على الآيفون: لازم تثبّت الأبلكيشن الأول"
  }[st] || "مش مسجل";
  label.textContent = txt;
  if(btn){
    btn.hidden = !(st === "default" || st === "denied" || (st === "granted" && !subbed));
    btn.textContent = st === "denied" ? "الإشعارات مقفولة — إزاي تفتحها" : "فعّل الإشعارات";
  }
  if(hint){
    if(st === "ios-needs-install"){
      hint.hidden = false;
      hint.textContent = "آيفون: الإشعارات بتشتغل بس لما الأبلكيشن يكون متثبت على الشاشة الرئيسية (iOS 16.4 وأحدث). ثبّته الأول من «تثبيت على الشاشة الرئيسية»، وبعدها ارجع هنا.";
    } else if(st === "unsupported"){
      hint.hidden = false;
      hint.textContent = "المتصفح ده مش بيدعم إشعارات الويب.";
    } else if(st === "denied"){
      hint.hidden = false;
      hint.textContent = "الإشعارات مقفولة من إعدادات المتصفح. افتح إعدادات الموقع في المتصفح وفعّل «الإشعارات» يدويًا.";
    } else if(st === "granted" && !subbed){
      hint.hidden = false;
      hint.textContent = "الإذن مفتوح، بس الاشتراك لسه مش متسجل على السيرفر — دوس «فعّل الإشعارات» تاني لما السيرفر يبقى جاهز.";
    } else {
      hint.hidden = true; hint.textContent = "";
    }
  }
  showNotifBar(st === "denied");
}
async function enablePush(){
  const st = notifState();
  if(st === "unsupported"){ toast("المتصفح ده مش بيدعم الإشعارات"); return null; }
  if(st === "ios-needs-install"){ toast("على الآيفون: ثبّت الأبلكيشن الأول وبعدها الإشعارات تشتغل"); return null; }
  if(st === "denied"){ toast("الإشعارات مقفولة — فعّلها من إعدادات المتصفح"); showNotifBar(true); return null; }
  let perm = "default";
  try { perm = await Notification.requestPermission(); } catch(e){}
  try { localStorage.setItem(PUSH_ASKED, "1"); } catch(e){}
  renderNotif();
  if(perm !== "granted") return null;
  if(!VAPID_PUBLIC){ toast("الإذن اتفتح — مستنيين مفتاح السيرفر"); return null; }
  let sub = null;
  try {
    const reg = await navigator.serviceWorker.ready;
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: b64ToU8(VAPID_PUBLIC)
    });
  } catch(e){ toast("مقدرتش أفعّل الإشعارات على الجهاز ده"); return null; }
  const saved = await savePushSub(sub);
  renderNotif();
  if(saved === "ok") toast("الإشعارات اتفعّلت");
  else if(saved === "not-ready") toast("الإشعارات مش مفعّلة دلوقتي — السيرفر لسه مش جاهز");
  return sub;
}

/* تسجيل الاشتراك على السيرفر — 503 معناها «مش جاهز»، مش فشل */
async function savePushSub(sub){
  let payload;
  try { payload = (sub && sub.toJSON) ? sub.toJSON() : sub; } catch(e){ payload = sub; }
  try {
    const r = await fetch(CHAT_HOST + "/api/push/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ device: getDevice(), subscription: payload })
    });
    if(r.ok){
      try { localStorage.setItem("push_sub_v1", "1"); } catch(e){}
      return "ok";
    }
    if(r.status === 503){
      try { localStorage.removeItem("push_sub_v1"); } catch(e){}
      return "not-ready";
    }
    try { localStorage.removeItem("push_sub_v1"); } catch(e){}
    return "failed:" + r.status;
  } catch(e){
    return "failed:network";
  }
}
function maybeAskPush(){
  try { if(localStorage.getItem(PUSH_ASKED) === "1") return; } catch(e){}
  if(notifState() !== "default") return;
  try { localStorage.setItem(PUSH_ASKED, "1"); } catch(e){}
  setTimeout(()=>{ enablePush(); }, 1200);
}
document.querySelectorAll("[data-openchat]").forEach(b=>b.addEventListener("click", ()=>{
  try { drawer(false); } catch(e){}
  openChatFromPush();
}));
if(el("btnNotif")) el("btnNotif").addEventListener("click", enablePush);
if(el("notifBarX")) el("notifBarX").addEventListener("click", ()=>{
  try { localStorage.setItem(NOTIF_BAR_OFF, "1"); } catch(e){}
  showNotifBar(false);
});
if("serviceWorker" in navigator){
  navigator.serviceWorker.addEventListener("message", (ev)=>{
    const d = ev.data || {};
    if(d && d.type === "open-chat") openChatFromPush();
  });
}
function openChatFromPush(){
  if(location.hash && location.hash !== "#/") location.hash = "#/";
  else { showView && showView("viewHome"); setTab && setTab(""); }
  setTimeout(()=>{ const a = el("ask"); if(a) a.focus(); }, 150);
}
/* ?chat=1 — من الإشعار */
if(/[?&]chat=1/.test(location.search)){
  window.addEventListener("load", ()=> setTimeout(openChatFromPush, 400));
}
renderNotif();

watchPending();
boot();
