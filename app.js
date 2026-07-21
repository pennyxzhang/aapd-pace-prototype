/* Pace — 可交互驗證原型 */
'use strict';

/* ---------- 設計 token ---------- */
const C = {
  bg:'#181726', card:'#252339', chip:'#32304a', head:'#c6c4c1', sub:'#847f99', yel:'#f7c948',
  dims:{sleep:'#6b8fd6', stress:'#e88282', mood:'#fad166', diet:'#7dcc8a', water:'#66c2e8', move:'#b5a6e8'},
  scale:['#7dcc8a','#b9d06c','#f7c948','#f2a664','#e88282'],
  ringStops:['#e88282','#7dcc8a','#f7c948','#66c2e8','#6b8fd6'],
};

const DIMS = [
  {key:'sleep',  name:'睡眠', q:'昨晚睡得怎麼樣？',   levels:['很好','還好','普通','不太好','很差']},
  {key:'stress', name:'壓力', q:'今天的壓力有多大？', levels:['很輕鬆','輕鬆','還好','有點大','很大']},
  {key:'mood',   name:'情緒', q:'今天的心情還好嗎？', levels:['很開心','開心','普通','低落','很低落']},
  {key:'diet',   name:'飲食', q:'今天吃得規律嗎？',   levels:['很規律','規律','普通','不太規律','亂吃']},
  {key:'water',  name:'補水', q:'今天水喝得夠嗎？',   levels:['6 杯以上','4–5 杯','2–3 杯','只喝 1 杯','幾乎沒喝']},
  {key:'move',   name:'運動', q:'今天有動一動嗎？',   levels:['好好運動了','走了不少','動了一點','幾乎沒動','完全沒動']},
];

const state = {
  idx:0, values:{}, completed:false, editing:false,
  startTime:null, reviewLoaded:false, justCompleted:false,
  wheelPos:2, recordedCount:0,
  // values[key]: 0-4 = 已記錄的值、null = 明確跳過（不記）、undefined = 還沒到這項
};
const DEFAULT_POS = 2;
function recordedCount(){ return DIMS.filter(d => typeof state.values[d.key] === 'number').length; }

/* ---------- 小工具 ---------- */
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const CN = '零一二三四五六七八九';
const cnNum = n => n <= 10 ? (n === 10 ? '十' : CN[n])
  : n < 20 ? '十' + CN[n % 10]
  : CN[Math.floor(n / 10)] + '十' + (n % 10 ? CN[n % 10] : '');
function cnDate(d = new Date()) {
  const wd = '日一二三四五六'[d.getDay()];
  return `${cnNum(d.getMonth() + 1)}月${cnNum(d.getDate())}日・週${wd}`;
}
function greeting() {
  const h = new Date().getHours();
  return h < 11 ? '早安' : h < 18 ? '午安' : '晚安';
}
const ease = t => 1 - Math.pow(1 - t, 3);
function hexRGB(h){ return [parseInt(h.slice(1,3),16), parseInt(h.slice(3,5),16), parseInt(h.slice(5,7),16)]; }
function lerpColor(a, b, t) {
  const A = hexRGB(a), B = hexRGB(b);
  return `rgb(${A.map((v,i)=>Math.round(v+(B[i]-v)*t)).join(',')})`;
}
function stopColor(stops, positions, t) {
  if (t <= positions[0]) return stops[0];
  for (let i = 0; i < positions.length - 1; i++) {
    if (t <= positions[i+1]) {
      const k = (t - positions[i]) / (positions[i+1] - positions[i]);
      return lerpColor(stops[i], stops[i+1], k);
    }
  }
  return stops[stops.length - 1];
}
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg; el.hidden = false;
  clearTimeout(el._t);
  el._t = setTimeout(() => el.hidden = true, 1800);
}

/* ---------- 表情 SVG ---------- */
function faceSVG(level, size = 30) {
  const col = C.scale[level];
  const F = '#181726';
  const feats = [
    // 0 很輕鬆：閉眼笑 + 大微笑
    `<path d="M12 23 q5 -7 10 0" /><path d="M34 23 q5 -7 10 0" /><path d="M17 32 q11 11 22 0" />`,
    // 1 輕鬆：閉眼笑 + 小微笑
    `<path d="M12 23 q5 -7 10 0" /><path d="M34 23 q5 -7 10 0" /><path d="M20 33 q8 7 16 0" />`,
    // 2 普通：點眼 + 平嘴
    `<circle cx="18" cy="22" r="3.2" fill="${F}" stroke="none"/><circle cx="38" cy="22" r="3.2" fill="${F}" stroke="none"/><rect x="20" y="33" width="16" height="3.6" rx="1.8" fill="${F}" stroke="none"/>`,
    // 3 有點大：憂慮眉 + 小皺眉
    `<circle cx="18" cy="25" r="3.2" fill="${F}" stroke="none"/><circle cx="38" cy="25" r="3.2" fill="${F}" stroke="none"/><path d="M13 18 L22 14"/><path d="M43 18 L34 14"/><path d="M19 38 q9 -8 18 0" />`,
    // 4 很大：陡眉 + 深皺眉
    `<circle cx="18" cy="26" r="3.2" fill="${F}" stroke="none"/><circle cx="38" cy="26" r="3.2" fill="${F}" stroke="none"/><path d="M12 20 L22 13"/><path d="M44 20 L34 13"/><path d="M18 39 q10 -10 20 0" />`,
  ];
  return `<svg viewBox="0 0 56 56" width="${size}" height="${size}"><circle cx="28" cy="28" r="28" fill="${col}"/><g fill="none" stroke="${F}" stroke-width="3" stroke-linecap="round">${feats[level]}</g></svg>`;
}

/* ---------- 圖標 ---------- */
const ICONS = {
  sun:`<svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32l1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>`,
  chat:`<svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 9h8m-8 4h6m4-9a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-5l-5 3v-3H6a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3z"/></svg>`,
  tools:`<svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594zM20 2v4m2-2h-4"/><circle cx="4" cy="20" r="2"/></svg>`,
  review:`<svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="m19 9l-5 5l-4-4l-3 3"/></svg>`,
  moon:`<svg viewBox="0 0 24 24"><path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401"/></svg>`,
  cloudOff:`<svg viewBox="0 0 24 24"><path d="M10.94 5.274A7 7 0 0 1 15.71 10h1.79a4.5 4.5 0 0 1 4.222 6.057m-2.926 2.753A4.5 4.5 0 0 1 17.5 19H9A7 7 0 0 1 5.79 5.78M2 2l20 20"/></svg>`,
};

/* ---------- 畫面路由 ---------- */
const TAB_OF = {home:'today','home-done':'today',chat:'chat',sugg:'chat',review:'review'};
let current = null;
function show(id) {
  $$('.screen').forEach(s => { s.classList.remove('on','in'); });
  const el = $('#scr-' + id);
  el.classList.add('on');
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('in')));
  current = id;
  $$('#tabbar .tab').forEach(t => t.classList.toggle('active', t.dataset.tab === TAB_OF[id]));
  const hooks = {home:enterHome, 'home-done':enterHomeDone,
    record(){ resetSwipe(); renderRecord(); },
    done:enterDone, sugg:enterSugg, chat:enterChat, review:enterReview, empty:enterEmpty};
  if (hooks[id]) hooks[id]();
}

/* ---------- 首頁圓環：順時針漸入畫出 ---------- */
const RING = { start: 4.6598, sweep: Math.PI * 2 * 0.7, thick: 20.5 };
const RING_POS = [0, .207, .414, .621, .829]; // 五色沿可見弧的位置
function drawRing(ctx, progress, {full = false} = {}) {
  const size = 240, r = size/2 - RING.thick/2 - 4;
  ctx.clearRect(0, 0, size, size);
  const sweep = full ? Math.PI * 2 : RING.sweep;
  const pos = full ? [0,.2,.4,.6,.8] : RING_POS;
  const stops = full ? [...C.ringStops, C.ringStops[0]] : C.ringStops;
  const posFull = full ? [0,.2,.4,.6,.8,1] : pos;
  const seg = Math.PI / 140;
  const end = sweep * progress;
  ctx.lineCap = 'butt';
  for (let a = 0; a < end; a += seg) {
    const t = a / sweep;
    const color = stopColor(stops, posFull, t);
    let alpha = 1;
    if (!full && t > .829) alpha = Math.max(0, 1 - (t - .829) / .171);
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = RING.thick;
    // fade 段關閉 shadow，避免半透明疊出條紋
    ctx.shadowColor = alpha > .95 ? color : 'transparent';
    ctx.shadowBlur = alpha > .95 ? 14 : 0;
    ctx.arc(size/2, size/2, r, RING.start + a - seg * .15, RING.start + Math.min(a + seg * 1.05, end));
    ctx.stroke();
  }
  ctx.globalAlpha = 1; ctx.shadowBlur = 0;
  // 起點圓頭
  if (progress > 0.02) {
    ctx.beginPath();
    ctx.fillStyle = stops[0];
    ctx.arc(size/2 + r * Math.cos(RING.start), size/2 + r * Math.sin(RING.start), RING.thick/2, 0, Math.PI*2);
    ctx.fill();
  }
}
function setupCanvas(canvas) {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = 240 * dpr; canvas.height = 240 * dpr;
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  return ctx;
}
function animateRing(canvas, {full = false, duration = 1200, target = 1, onDone} = {}) {
  const ctx = setupCanvas(canvas);
  const t0 = performance.now();
  function frame(now) {
    const p = Math.min(1, (now - t0) / duration);
    drawRing(ctx, ease(p) * target, {full});   // target<1 → 環只畫到該比例（記錄項數/6）
    if (p < 1) requestAnimationFrame(frame);
    else if (onDone) onDone();
  }
  requestAnimationFrame(frame);
}

function enterHome() {
  $('#home-date').textContent = cnDate();
  $('#home-greet').textContent = greeting() + '，Penny';
  const btn = $('#btn-record');
  btn.classList.remove('show');
  animateRing($('#ring-canvas'), {duration: 1200});
  setTimeout(() => btn.classList.add('show'), 750);
}

/* ---------- 完成態首頁：環按記錄項數閉合（B1）+ 對勾 + 煙花 ---------- */
function enterHomeDone() {
  $('#done-date').textContent = cnDate();
  $('#done-greet').textContent = greeting() + '，Penny';
  const n = state.recordedCount ?? recordedCount();
  const ratio = n / DIMS.length;
  const q = $('#scr-home-done .hero-q');
  const cap = $('#scr-home-done .hero-cap');
  const center = $('#btn-done-center');
  const canvas = $('#ring-canvas-done');

  if (n === 0) {
    // 全跳過：不慶祝、不打勾，中性溫柔收尾
    q.textContent = '今天先這樣吧';
    cap.textContent = '還沒理清今天的感受，也沒關係——我們都在認識自己的路上。';
    center.innerHTML = ICONS.moon.replace('<svg', '<svg class="moon-center" fill="none" stroke="#847f99" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"');
  } else {
    q.textContent = '今天也照顧好自己了';
    cap.textContent = n === DIMS.length
      ? '六項都記好了・輕點可查看'
      : `記了 ${n} 項，剩下的明天再說也可以・輕點可查看`;
    center.innerHTML = '<svg viewBox="0 0 24 24" class="check-svg"><path id="check-path" d="M20 6 9 17l-5-5"/></svg>';
  }
  const drawCheck = () => { const s = center.querySelector('.check-svg'); if (s) s.classList.add('draw'); };

  if (state.justCompleted) {
    animateRing(canvas, {full:true, duration:900, target:ratio, onDone(){
      drawCheck();
      if (n === DIMS.length) setTimeout(fireConfetti, 620);   // 煙花只留給圓滿的一天
    }});
    state.justCompleted = false;
  } else {
    drawRing(setupCanvas(canvas), ratio, {full:true});
    drawCheck();
  }
}

/* ---------- 小煙花 ---------- */
function fireConfetti() {
  const canvas = $('#confetti');
  const phone = $('#phone');
  const dpr = window.devicePixelRatio || 1;
  const W = phone.clientWidth, H = phone.clientHeight;
  canvas.width = W * dpr; canvas.height = H * dpr;
  canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  const wrap = $('#scr-home-done .ring-wrap').getBoundingClientRect();
  const pr = phone.getBoundingClientRect();
  const cx = wrap.left - pr.left + wrap.width/2, cy = wrap.top - pr.top + wrap.height/2;
  const colors = Object.values(C.dims);
  const parts = [];
  for (let i = 0; i < 44; i++) {
    const ang = Math.random() * Math.PI * 2;
    const v = 2.2 + Math.random() * 3.4;
    parts.push({x:cx, y:cy, vx:Math.cos(ang)*v, vy:Math.sin(ang)*v - 1.6,
      c:colors[i % colors.length], s:3 + Math.random()*3.5, rot:Math.random()*Math.PI,
      vr:(Math.random()-.5)*.25, life:1});
  }
  function frame() {
    ctx.clearRect(0, 0, W, H);
    let alive = false;
    for (const p of parts) {
      p.vy += 0.11; p.vx *= .985; p.vy *= .985;
      p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.life -= 0.014;
      if (p.life <= 0) continue;
      alive = true;
      ctx.save();
      ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.globalAlpha = Math.min(1, p.life * 1.6);
      ctx.fillStyle = p.c;
      ctx.fillRect(-p.s/2, -p.s/2, p.s, p.s * .62);
      ctx.restore();
    }
    if (alive) requestAnimationFrame(frame);
    else ctx.clearRect(0, 0, W, H);
  }
  requestAnimationFrame(frame);
}

/* ---------- 記錄流程 ---------- */
const WHEEL_UP = [{y:112,s:18,o:.65},{y:70,s:15,o:.45},{y:30,s:13,o:.3},{y:-6,s:11,o:.15}];
const WHEEL_DN = [{y:224,s:18,o:.5},{y:258,s:15,o:.35},{y:288,s:13,o:.25},{y:314,s:11,o:.15}];

function renderRecord() {
  const dim = DIMS[state.idx];
  const v = state.values[dim.key];
  // 滾輪預設停在「普通」；已記錄的項回來時停在原值。停在此位置 ≠ 已記錄
  state.wheelPos = (typeof v === 'number') ? v : DEFAULT_POS;
  // pagination
  const dots = $('#rec-dots');
  dots.innerHTML = '';
  DIMS.forEach((d, i) => {
    const dot = document.createElement('i');
    if (i < state.idx) dot.style.background = C.dims[d.key];
    else if (i === state.idx) { dot.classList.add('cur'); dot.style.background = C.dims[d.key]; }
    dots.appendChild(dot);
  });
  const left = DIMS.length - state.idx;
  $('#rec-remaining').textContent = left === 1 ? '最後 1 項，就完成今天的記錄' : `還剩 ${left} 項，就完成今天的記錄`;
  $('#rec-q').textContent = dim.q;
  $('#rec-back').classList.toggle('hide', state.idx === 0);
  const next = DIMS[state.idx + 1];
  $('#rec-next').textContent = next ? `下一項：${next.name} →` : '完成 →';
  buildWheel(dim);
}

function buildWheel(dim) {
  const wheel = $('#wheel');
  wheel.querySelectorAll('.opt').forEach(o => o.remove());
  dim.levels.forEach((label, i) => {
    const o = document.createElement('div');
    o.className = 'opt';
    o.dataset.i = i;
    o.innerHTML = `<span class="opt-face"></span><span class="opt-text"></span>`;
    o.querySelector('.opt-text').textContent = label;
    o.addEventListener('click', () => selectLevel(i));
    wheel.appendChild(o);
  });
  layoutWheel(dim, true);
}
function layoutWheel(dim, instant = false) {
  const sel = state.wheelPos;
  $('#wheel').querySelectorAll('.opt').forEach(o => {
    const i = +o.dataset.i, d = i - sel;
    const faceEl = o.querySelector('.opt-face');
    if (instant) o.style.transition = 'none';
    if (d === 0) {
      o.classList.add('sel');
      Object.assign(o.style, {top:'150px', fontSize:'30px', opacity:1});
      faceEl.innerHTML = faceSVG(sel);   // 小臉隨選中項一起排版、跟著移動，不再重疊
    } else {
      o.classList.remove('sel');
      const spec = d < 0 ? WHEEL_UP[-d-1] : WHEEL_DN[d-1];
      Object.assign(o.style, {top:spec.y+'px', fontSize:spec.s+'px', opacity:spec.o});
      faceEl.innerHTML = '';
    }
    if (instant) { void o.offsetWidth; o.style.transition = ''; } // 同步套用，避免瞬態幀
  });
  const knob = $('#track-knob');
  knob.style.top = (sel / 4) * 186 + 'px';
  knob.style.background = C.scale[sel];
}
function selectLevel(i) {
  i = Math.max(0, Math.min(4, i));
  if (i === state.wheelPos) return;
  state.wheelPos = i;
  state.values[DIMS[state.idx].key] = i;  // 撥動滾輪即視為記錄
  layoutWheel(DIMS[state.idx]);
}

/* 記錄屏手勢：滾輪上下拖=選程度、輕點檔位=直選、全屏左右滑=切換項目（內容跟手）、桌面滾輪=選程度 */
(function gestures(){
  const scr = $('#scr-record');
  const zone = $('#wheel-zone');
  let x0 = null, y0 = null, startX = null, startY = null, tapTarget = null, inWheel = false, axis = null;

  scr.addEventListener('pointerdown', e => {
    if (recAnimating) { x0 = null; return; }
    // 按鈕（下一項/←/✕/跳過）交給原生 click，不捕獲
    if (e.target.closest('button') && !e.target.closest('.opt')) { x0 = null; return; }
    x0 = startX = e.clientX;
    y0 = startY = e.clientY;
    axis = null;
    tapTarget = e.target.closest('.opt');
    inWheel = !!e.target.closest('#wheel-zone');
    scr.setPointerCapture(e.pointerId);
  });

  scr.addEventListener('pointermove', e => {
    if (x0 === null) return;
    const dxT = e.clientX - startX, dyT = e.clientY - startY;
    // 首次超過 12px 時鎖定手勢軸向
    if (!axis) {
      if (Math.abs(dxT) > 12 && Math.abs(dxT) > Math.abs(dyT)) axis = 'x';
      else if (Math.abs(dyT) > 12 && Math.abs(dyT) >= Math.abs(dxT)) axis = 'y';
    }
    // 橫向手勢已取消：只保留滾輪上下選程度，切換項目交給「下一項/跳過/←」按鈕
    if (axis === 'y' && inWheel) {
      const acc = e.clientY - y0;
      if (Math.abs(acc) > 46) {
        selectLevel(state.wheelPos + (acc < 0 ? 1 : -1));
        y0 = e.clientY;
      }
    }
  });

  scr.addEventListener('pointerup', () => {
    if (x0 === null) return;
    if (!axis && tapTarget) selectLevel(+tapTarget.dataset.i);   // 輕點檔位直選
    x0 = null; tapTarget = null; axis = null;
  });
  scr.addEventListener('pointercancel', () => { x0 = null; tapTarget = null; axis = null; });

  zone.addEventListener('wheel', e => {
    e.preventDefault();
    if (Math.abs(e.deltaY) < 8) return;
    selectLevel(state.wheelPos + (e.deltaY > 0 ? 1 : -1));
  }, {passive:false});
})();

/* 換題滑動動畫 */
let recAnimating = false;
function animateSwap(dirNext) {
  if (recAnimating) return;
  recAnimating = true;
  const sw = $('#rec-swipe');
  sw.style.transition = 'transform .18s ease-in, opacity .18s ease-in';
  sw.style.transform = `translateX(${dirNext ? -200 : 200}px)`;
  sw.style.opacity = 0;
  setTimeout(() => {
    dirNext ? state.idx++ : state.idx--;
    renderRecord();
    sw.style.transition = 'none';
    sw.style.transform = `translateX(${dirNext ? 200 : -200}px)`;
    void sw.offsetWidth;
    sw.style.transition = 'transform .26s cubic-bezier(.22,1,.36,1), opacity .26s ease-out';
    sw.style.transform = 'translateX(0)';
    sw.style.opacity = 1;
    setTimeout(() => { recAnimating = false; sw.style.transition = ''; }, 280);
  }, 180);
}
function resetSwipe() {
  const sw = $('#rec-swipe');
  sw.style.transition = 'none';
  sw.style.transform = 'translateX(0)';
  sw.style.opacity = 1;
}
// 沒撥動就前進 → 接受滾輪停著的預設值（用戶看到並默許）
function commitDefault() {
  const key = DIMS[state.idx].key;
  if (state.values[key] === undefined) state.values[key] = state.wheelPos;
}
function nextDim() {
  if (recAnimating) return;
  commitDefault();
  if (state.idx < DIMS.length - 1) animateSwap(true);
  else finishRecord();
}
function skipDim() {
  if (recAnimating) return;
  state.values[DIMS[state.idx].key] = null;  // 明確跳過：這項不記
  if (state.idx < DIMS.length - 1) animateSwap(true);
  else finishRecord();
}
function prevDim() { if (!recAnimating && state.idx > 0) animateSwap(false); }
function finishRecord() {
  resetSwipe();
  state.completed = true;
  state.recordedCount = recordedCount();
  if (state.startTime) {
    const secs = ((Date.now() - state.startTime) / 1000).toFixed(1);
    console.log(`⏱ Pace 驗證計時：記錄 ${state.recordedCount}/6 項，用時 ${secs} 秒`);
    state.elapsed = secs;
    state.startTime = null;
  }
  show('done');
}

/* ---------- 記好了 ---------- */
function enterDone() {
  $('#moon-circle').innerHTML = ICONS.moon.replace('<svg','<svg fill="none" stroke="#f7c948" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"');
  const n = state.recordedCount ?? recordedCount();
  $('#scr-done h2').textContent = n === 0 ? '今天先這樣' : '記好了';
  $('#scr-done .sub').textContent = n === 0 ? '沒關係，明天想記再回來'
    : n === DIMS.length ? '六項都記下來了，今天就到這裡'
    : `記了 ${n} 項，今天就到這裡`;
  const dots = $('#scr-done .dim-dots');
  // 已記錄的維度亮起、跳過的維度變暗
  dots.innerHTML = DIMS.map(d => {
    const on = typeof state.values[d.key] === 'number';
    return `<i style="background:${on ? C.dims[d.key] : '#32304a'}"></i>`;
  }).join('');
  const offline = new URLSearchParams(location.search).has('offline');
  const ob = $('#offline-banner');
  ob.hidden = !offline;
  if (offline) $('.ob-icon').innerHTML = ICONS.cloudOff.replace('<svg','<svg fill="none" stroke="#f7c948" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"');
}

/* ---------- 樹洞：分析文案（引用真實記錄） ---------- */
function lv(key){ const d = DIMS.find(x=>x.key===key); return d.levels[state.values[key] ?? 2]; }
function analysisHTML() {
  const heavy = (state.values.stress ?? 2) >= 3;
  const badSleep = (state.values.sleep ?? 2) >= 3;
  const obs = `壓力「${lv('stress')}」、睡眠「${lv('sleep')}」、心情「${lv('mood')}」——${
    heavy && badSleep ? '待辦的壓力和睡眠互相拉扯，這不是你不夠努力，是一個很常見的疲憊迴圈。'
    : heavy ? '壓力偏高的日子，能記下來本身就是在照顧自己。'
    : '整體還算平穩，這樣的日子值得記一筆。'}`;
  return `<div class="analysis">
    <div class="a-title">Pace 陪你</div>
    <div class="a-label">今晚的觀察</div>
    <div class="a-body">${obs}</div>
    <div class="a-label warm">今晚可以試試</div>
    <div class="a-sugg">🌙&nbsp; 睡前 10 分鐘，把明天的待辦寫下來</div>
    <div class="a-sugg">💬&nbsp; 寫完告訴自己：「寫下來了，今晚可以先放下」</div>
  </div>`;
}
function staged(container, items, gap = 550) {
  container.innerHTML = '';
  let delay = 150;
  items.forEach(item => {
    setTimeout(() => {
      const typing = document.createElement('div');
      if (item.typing) {
        typing.className = 'typing'; typing.innerHTML = '<i></i><i></i><i></i>';
        container.appendChild(typing);
        container.scrollTop = container.scrollHeight;
        setTimeout(() => { typing.remove(); container.insertAdjacentHTML('beforeend', item.html);
          container.scrollTop = container.scrollHeight; item.after && item.after(); }, item.typing);
      } else {
        container.insertAdjacentHTML('beforeend', item.html);
        container.scrollTop = container.scrollHeight;
        item.after && item.after();
      }
    }, delay);
    delay += item.typing ? item.typing + gap : gap;
  });
}

function enterSugg() {
  staged($('#sugg-area'), [
    {html:`<div class="bubble">今天記好了，辛苦了 🌙<br>我看了你剛剛的記錄，有些話想說給你聽。</div>`, typing:700},
    {html:analysisHTML(), typing:900},
    {html:`<button class="link-quiet" onclick="show('chat')">還是想聊兩句？ →</button>`},
    {html:`<div class="bubble">今晚就到這裡。明天見。</div>`, typing:600},
    {html:`<div class="rec-chip">✓ 今晚的建議已存入你的健康記憶</div>`},
  ]);
}

/* ---------- 樹洞對話（腳本） ---------- */
function enterChat() {
  const area = $('#chat-area');
  const qr = $('#quick-replies');
  qr.innerHTML = '';
  const opener = state.completed
    ? `${greeting()} 🌙 你標了壓力「${lv('stress')}」——是白天發生什麼了嗎？想說說也可以。`
    : `${greeting()} 🌙 今天有什麼想聊的嗎？說話或打字都可以。`;
  const script = [
    {pace:opener, replies:['最近工作真的很累','腦子一直停不下來','就是想倒倒垃圾']},
    {pace:'辛苦了，能說出來這件事本身就很重要。這種累是身體的累，還是腦子轉個不停的那種？',
     replies:['腦子停不下來','兩種都有']},
    {pace:'嗯，我聽到了。', analysis:true},
  ];
  let step = 0;
  function playStep(userSaid) {
    qr.innerHTML = '';
    if (userSaid) {
      area.insertAdjacentHTML('beforeend', `<div class="bubble user">${userSaid}</div>`);
      area.scrollTop = area.scrollHeight;
    }
    const s = script[step];
    if (!s) return;
    setTimeout(() => {
      const typing = document.createElement('div');
      typing.className = 'typing'; typing.innerHTML = '<i></i><i></i><i></i>';
      area.appendChild(typing); area.scrollTop = area.scrollHeight;
      setTimeout(() => {
        typing.remove();
        area.insertAdjacentHTML('beforeend', `<div class="bubble">${s.pace}</div>`);
        if (s.analysis) {
          setTimeout(() => {
            area.insertAdjacentHTML('beforeend', analysisHTML());
            area.insertAdjacentHTML('beforeend', `<div class="rec-chip">✓ 這段對話已記錄入你的健康記憶</div>`);
            area.insertAdjacentHTML('beforeend', `<div class="bubble">今晚就到這裡，好好睡。明天見 🌙</div>`);
            area.insertAdjacentHTML('beforeend', `<button class="night-pill" onclick="goodnight()">晚安 →</button>`);
            area.scrollTop = area.scrollHeight;
          }, 900);
        } else if (s.replies) {
          s.replies.forEach(r => {
            const b = document.createElement('button');
            b.className = 'qr'; b.textContent = r;
            b.onclick = () => { step++; playStep(r); };
            qr.appendChild(b);
          });
        }
        area.scrollTop = area.scrollHeight;
      }, 800);
    }, 250);
  }
  area.innerHTML = '';
  playStep(null);
}
function goodnight() { state.justCompleted = state.completed; show(state.completed ? 'home-done' : 'home'); }
window.show = show; window.goodnight = goodnight;

/* ---------- 空佇列 ---------- */
function enterEmpty() { $('#empty-face').innerHTML = faceSVG(0, 56); }

/* ---------- 回顧 ---------- */
function enterReview() {
  const body = $('#rv-body');
  if (state.reviewLoaded) { renderReview(body); return; }
  body.innerHTML = `
    <div class="sk" style="width:180px;height:12px;align-self:center"></div>
    <div class="day-strip">${'<div class="day-col"><div class="sk sk-circle" style="width:32px;height:32px"></div><div class="sk" style="width:20px;height:8px"></div></div>'.repeat(7)}</div>
    <div class="sk-card"><div class="sk" style="width:90px;height:12px"></div><div class="sk" style="width:100%;height:10px"></div><div class="sk" style="width:70%;height:10px"></div></div>
    <div class="dim-grid">${'<div class="sk-grid-card"><div class="sk" style="width:60px;height:10px"></div><div class="sk" style="width:100px;height:16px"></div><div class="sk" style="width:80px;height:10px"></div></div>'.repeat(6)}</div>`;
  setTimeout(() => { state.reviewLoaded = true; if (current === 'review') renderReview(body); }, 1400);
}
function renderReview(body) {
  const today = new Date();
  const wd = (today.getDay() + 6) % 7; // 週一=0
  const monday = new Date(today); monday.setDate(today.getDate() - wd);
  const sample = [0,1,3,1,4,0]; // 過去幾天的示例心情
  const days = '一二三四五六日'.split('').map((label, i) => {
    const d = new Date(monday); d.setDate(monday.getDate() + i);
    const isToday = i === wd, isFuture = i > wd;
    const moodLv = isToday ? (typeof state.values.mood === 'number' ? state.values.mood : null) : (isFuture ? null : sample[i % 6]);
    const color = moodLv === null ? 'rgba(50,48,74,.5)' : C.scale[moodLv];
    const moodTxt = isToday ? '今天' : (moodLv === null ? '—' : ['很開心','開心','普通','低落','很低落'][moodLv]);
    return `<div class="day-col ${isToday?'today':''}"><span>${label}</span><b style="background:${color};color:${moodLv===null?'var(--sub)':'#181726'}">${d.getDate()}</b><small>${moodTxt}</small></div>`;
  }).join('');
  const range = `${cnDate(monday).split('・')[0]} — ${cnDate(new Date(monday.getTime()+6*864e5)).split('・')[0]}`;
  const grid = DIMS.map(d => {
    const raw = state.values[d.key];
    const recorded = typeof raw === 'number';
    const v = recorded ? d.levels[raw] : '—';        // 跳過/未記錄 → 「—」
    const bars = Array.from({length:7}, (_, i) => {
      const h = 6 + ((i * 37 + d.key.length * 13) % 12);
      const isT = i === (new Date().getDay() + 6) % 7;
      return `<i style="height:${isT && recorded ? 16 : h}px;background:${C.dims[d.key]};opacity:${isT ? (recorded ? 1 : .25) : .4}"></i>`;
    }).join('');
    return `<div class="dim-card"><div class="n"><i style="background:${C.dims[d.key]}"></i>${d.name}</div><div class="v" style="${recorded?'':'color:var(--sub)'}">${v}</div><div class="bars">${bars}</div></div>`;
  }).join('');
  const n = recordedCount();
  const stressRaw = state.values.stress;
  const weekText = !state.completed
    ? '完成今天的記錄後，這裡會開始長出你的回顧。'
    : n === 0
      ? '今天沒有記錄也沒關係，明天想記的時候再回來。'
      : (typeof stressRaw === 'number')
        ? `今天記了 ${n} 項。壓力「${DIMS[1].levels[stressRaw]}」的日子，能停下來記錄，就是在照顧自己。`
        : `今天記了 ${n} 項。願意停下來記一點，就是在照顧自己。`;
  body.innerHTML = `
    <div class="rv-pager">‹&nbsp;&nbsp;${range}&nbsp;&nbsp;›</div>
    <div class="day-strip">${days}</div>
    <div class="rv-card"><div class="t">這週的你</div><p>${weekText}</p></div>
    <span class="rv-label">本週記錄</span>
    <div class="dim-grid">${grid}</div>`;
}

/* ---------- 事件接線 ---------- */
function init() {
  $$('#tabbar .ticon').forEach(el => el.innerHTML = ICONS[el.dataset.icon]);
  $$('[data-go]').forEach(el => el.addEventListener('click', () => show(el.dataset.go)));

  $('#btn-record').addEventListener('click', () => {
    state.idx = 0; state.editing = false;
    if (!state.startTime && !state.completed) state.startTime = Date.now();
    show('record');
  });
  $('#rec-next').addEventListener('click', nextDim);
  $('#rec-back').addEventListener('click', prevDim);
  $('#rec-skip').addEventListener('click', skipDim);
  $('#rec-close').addEventListener('click', () => show(state.completed ? 'home-done' : 'home'));
  $('#btn-nochat').addEventListener('click', () => show('sugg'));
  $('#btn-chat').addEventListener('click', () => show('chat'));
  $('#sugg-night').addEventListener('click', goodnight);
  $('#btn-done-center').addEventListener('click', () => show('empty'));
  $('#btn-edit').addEventListener('click', () => { state.idx = 0; state.editing = true; show('record'); });

  $$('#tabbar .tab').forEach(t => t.addEventListener('click', () => {
    const tab = t.dataset.tab;
    if (tab === 'today') show(state.completed ? 'home-done' : 'home');
    else if (tab === 'chat') show('chat');
    else if (tab === 'review') show('review');
    else toast('「工具」不在此次驗證範圍');
  }));

  show('home');
}
document.addEventListener('DOMContentLoaded', init);
