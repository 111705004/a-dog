(async () => {
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const cl = (v, a, b) => Math.min(b, Math.max(a, v)), sm = (a, b, v) => { v = cl((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const refit = [];                       // 換語言或字型載好時，每一段重新排一次

/* ---------- 中英切換 ---------- */
const all = $$('[data-zh]'), labels = $$('[data-zh-label]'), button = $('#lang');
let zh = false;
all.forEach(e => e.dataset.en = e.textContent); labels.forEach(e => e.dataset.enLabel = e.getAttribute('aria-label'));
const hops = $$('.hop').map(h => ({ h, L: [] }));
function split(o) {                     // 大字拆成一個一個，才推得開
  const lines = o.h.dataset[zh ? 'linesZh' : 'lines'].split('|');
  o.h.setAttribute('aria-label', lines.join(zh ? '' : ' '));
  o.h.innerHTML = lines.map(l => l.split(' ').map(w => `<span class="w" aria-hidden="true">${[...w].map(c => `<i>${c}</i>`).join('')}</span>`).join(' ')).join('<br>');
  o.L = $$('i', o.h).map(e => ({ e, x: 0, y: 0, r: 0, vx: 0, vy: 0, vr: 0 }));
}
function speak() {
  document.documentElement.lang = zh ? 'zh-Hant' : 'en';
  all.forEach(e => e.textContent = zh ? e.dataset.zh : e.dataset.en);
  labels.forEach(e => e.setAttribute('aria-label', zh ? e.dataset.zhLabel : e.dataset.enLabel));
  $('#bowl').textContent = zh ? '阿狗' : 'A DOG';
  button.textContent = zh ? 'English' : '中文'; button.lang = zh ? 'en' : 'zh-Hant';
  hops.forEach(split); refit.forEach(f => f());
}
try { zh = localStorage.getItem('adog-lang') === 'zh'; } catch {}
speak();
button.addEventListener('click', () => { zh = !zh; speak(); try { localStorage.setItem('adog-lang', zh ? 'zh' : 'en'); } catch {} document.fonts.ready.then(() => refit.forEach(f => f())); });

/* ---------- 剛打開：開頭那一屏的字型到了，才讓文字出現（最多等 2.5 秒） ---------- */
const root = document.documentElement;
const dressed = Promise.race([Promise.all($$('#top :is(.fat,h1,nav a,.tx,.born span,.born b)').map(e => { const c = getComputedStyle(e); return document.fonts.load(`${c.fontWeight} 40px ${zh ? c.fontFamily : c.fontFamily.split(',')[0]}`, e.textContent); })).catch(() => {}), new Promise(r => setTimeout(r, 2500))]).then(() => root.classList.remove('wait'));

/* ---------- 一點就下載，同時問要不要贊助飼料 ---------- */
const ask = $('#ask');
$$('.get-it').forEach(a => a.addEventListener('click', () => ask.showModal()));
$('#later').addEventListener('click', () => { ask.close(); $('#steps').scrollIntoView(); });
ask.addEventListener('click', e => { if (e.target !== ask) return; const b = ask.getBoundingClientRect(); if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) ask.close(); });

/* ---------- 會動的阿狗：照片貼在一張細網子上，拉網子讓耳朵、鼻子、眼睛動 ---------- */
/* 每張照片裡耳朵、眼睛、鼻子的位置（照片寬高為 1）。lim：左右耳最多轉多少 */
const POSE = {
  bite: { ar: 635 / 880, eL: [.36, .30, .27, .03, .135], eR: [.69, .36, .83, .13, .135], eye: [.545, .54, .075, .062], nose: [.32, .72], mouth: [.31, .785], head: [0, 1, .78, 1.08], piv: [.5, .95], lim: [.6, .6] },
  sit: { ar: 758 / 600, eL: [.18, .37, .18, .04, .10], eR: [.29, .42, .40, .17, .11], eye: [.265, .635, .062, .075], nose: [.155, .83], mouth: [.14, .86], head: [1, 0, .46, .74], piv: [.42, .75], lim: [.34, .13] },
  lie: { ar: 847 / 470, eL: [.239, .272, .189, .062, .09], eR: [.328, .332, .378, .074, .10], eye: [.281, .464, .065, .058], nose: [.191, .59], mouth: [.195, .656], head: [1, 0, .80, 1.05], piv: [.36, .75], lim: [.22, .22] },
  nap: { ar: 1460 / 629, eL: [0, 0, .1, .1, .001], eR: [0, 0, .1, .1, .001], eye: [2, 2, .01, .01], nose: [.96, .5], mouth: [.96, .55], head: [1, 0, -2, -1], piv: [.5, 1], lim: [0, 0] } };
for (const p of Object.values(POSE)) { const f = (x, y) => [x * p.ar + .1, y + .1]; p.L = [...f(p.eL[0], p.eL[1]), ...f(p.eL[2], p.eL[3])]; p.Lr = p.eL[4]; p.R = [...f(p.eR[0], p.eR[1]), ...f(p.eR[2], p.eR[3])]; p.Rr = p.eR[4]; p.E = f(p.eye[0], p.eye[1]); p.N = f(...p.nose); p.M = f(...p.mouth); p.P = f(...p.piv); p.B = [p.ar + .2, 1.2]; }
const MG = .16;
const VS = `attribute vec2 p;varying vec2 v;uniform vec2 B,E,Er,N,P,HS,LK;uniform vec4 L,R,H;uniform float Lr,Rr,aL,aR,HR,bl,tw,bu,br,ch;
vec2 rot(vec2 q,vec2 c,float a){float s=sin(a),o=cos(a);q-=c;return c+vec2(o*q.x-s*q.y,s*q.x+o*q.y);}
float ear(vec2 q,vec4 e,float r){vec2 d=e.zw-e.xy;float s=dot(q-e.xy,d)/dot(d,d);return smoothstep(-.12,.75,s)*(1.-smoothstep(r,r*1.5,length(q-e.xy-d*clamp(s,0.,1.2))));}
void main(){v=p;vec2 q=p*B;float w=ear(q,L,Lr),u=ear(q,R,Rr);vec2 a=rot(q,L.xy,aL*w),b=rot(q,R.xy,aR*u);q+=(a-q)+(b-q);
 vec2 e=(p*B-E)/Er;w=1.-smoothstep(.45,1.35,length(e));q+=LK*w*.010;q.y=mix(q.y,E.y+(q.y-E.y)*(1.-bl*.93),w);
 vec2 n=p*B-N;w=exp(-dot(n,n)/.0060);q+=vec2(.25,-1.)*tw*w*.014;w=exp(-dot(n,n)/.045);q+=n*bu*w;vec2 k=p*B-(N+vec2(.17,.02)),j=p*B-(N+vec2(-.13,.03));q+=k*ch*exp(-dot(k,k)/.016)+j*ch*.6*exp(-dot(j,j)/.012);
 w=1.-smoothstep(H.z,H.w,dot(p*B,H.xy));q=mix(q,rot(q,P,HR)+HS,w);q.y=1.1+(q.y-1.1)*(1.+br*.012);q.x=P.x+(q.x-P.x)*(1.-br*.006);
 vec2 c=(q+${MG})/(B+${2 * MG});gl_Position=vec4(c.x*2.-1.,1.-c.y*2.,0.,1.);}`;
const FS = 'precision mediump float;varying vec2 v;uniform sampler2D t;void main(){gl_FragColor=texture2D(t,v);}';
class Pup {
  constructor(el, imgs) {
    this.el = el; this.imgs = imgs; this.c = $('canvas', el);
    this.s = { aL: 0, aR: 0, vL: 0, vR: 0, hx: 0, hy: 0, hr: 0, lx: 0, ly: 0, bl: 0, bu: 0, vb: 0, tw: 0, ch: 0 }; this.nb = 2; this.sniff = 0; this.shut = 0;
    try { this.g = this.c.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true }); this.g && this.init(); } catch (e) { this.g = null; }
    if (!this.g) { const n = document.createElement('canvas'); this.c.replaceWith(n); this.c = n; this.x2 = n.getContext('2d'); }   // 瀏覽器不能跑 WebGL 時，改放不會動耳朵的照片
    else { this.c.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; }); this.c.addEventListener('webglcontextrestored', () => { this.init(); this.lost = false; }); }
  }
  init() {
    const g = this.g, P = this.P = g.createProgram(); this.U = {};
    for (const [t, s] of [[g.VERTEX_SHADER, VS], [g.FRAGMENT_SHADER, FS]]) { const h = g.createShader(t); g.shaderSource(h, s); g.compileShader(h); if (!g.getShaderParameter(h, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(h)); g.attachShader(P, h); }
    g.linkProgram(P); g.useProgram(P);
    const n = 110, d = []; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 0], [1, 1], [0, 1]]) d.push((x + a) / n, (y + b) / n); this.n = d.length / 2;
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array(d), g.STATIC_DRAW); const l = g.getAttribLocation(P, 'p'); g.enableVertexAttribArray(l); g.vertexAttribPointer(l, 2, g.FLOAT, false, 0, 0);
    g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 1); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); this.T = {};
    for (const k in this.imgs) { g.bindTexture(g.TEXTURE_2D, this.T[k] = g.createTexture()); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, this.imgs[k]); for (const [a, b] of [[g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_MIN_FILTER, g.LINEAR]]) g.texParameteri(g.TEXTURE_2D, a, b); }
  }
  u(n, ...a) { const l = this.U[n] ??= this.g.getUniformLocation(this.P, n); this.g['uniform' + a.length + 'f'](l, ...a); }
  set(k, h) { this.k = k; const p = this.p = POSE[k]; this.h = h; const w = (p.B[0] + 2 * MG) * h, H = (p.B[1] + 2 * MG) * h, D = Math.min(devicePixelRatio || 1, 2); if (this.w !== w || this.H !== H) { this.w = w; this.H = H; this.el.style.width = w + 'px'; this.el.style.height = H + 'px'; this.c.width = w * D; this.c.height = H * D; } }
  at(q) { const s = this.s, p = this.p, w = 1 - sm(p.head[2], p.head[3], q[0] * p.head[0] + q[1] * p.head[1]), c = Math.cos(s.hr), n = Math.sin(s.hr), x = q[0] - p.P[0], y = q[1] - p.P[1]; return [(q[0] + (p.P[0] + c * x - n * y + s.hx - q[0]) * w + MG) * this.h, (q[1] + (p.P[1] + n * x + c * y + s.hy - q[1]) * w + MG) * this.h]; }
  tick(t, dt, o) {
    const s = this.s, f = 1 - Math.exp(-dt * 9); s.hx += (o.hx - s.hx) * f; s.hy += (o.hy - s.hy) * f; s.hr += (o.hr - s.hr) * f; s.lx += (o.lx - s.lx) * f * 1.4; s.ly += (o.ly - s.ly) * f * 1.4;
    for (const k of ['L', 'R']) { s['v' + k] += ((o['e' + k] - s['a' + k]) * 170 - s['v' + k] * 11) * dt; s['a' + k] += s['v' + k] * dt; } s.vb += ((o.bu || 0) - s.bu) * 320 * dt - s.vb * 13 * dt; s.bu += s.vb * dt;
    this.nb -= dt; if (this.nb < -.16) this.nb = 1.6 + Math.random() * 3.4; const b = still ? 0 : Math.max(this.nb < 0 ? Math.sin(-this.nb / .16 * Math.PI) : 0, this.shut); s.bl += (b - s.bl) * (1 - Math.exp(-dt * 32));
    this.sniff += (o.sniff - this.sniff) * f; const burst = .25 + .75 * Math.max(0, Math.sin(t * 1.3)); s.tw = Math.sin(t * (24 + 14 * this.sniff)) * (.35 * burst + .9 * this.sniff); s.ch += (((o.chew || 0) * (.5 + .5 * Math.sin(t * 21))) * .30 - s.ch) * (1 - Math.exp(-dt * 26)); this.draw(t);
  }
  draw(t) {
    const p = this.p, s = this.s, h = this.h, D = this.c.width / this.w;
    if (this.x2) { const x = this.x2; x.setTransform(D, 0, 0, D, 0, 0); x.clearRect(0, 0, this.w, this.H); x.drawImage(this.imgs[this.k], MG * h, MG * h, p.B[0] * h, p.B[1] * h); return; }
    if (this.lost) return; const g = this.g; g.viewport(0, 0, this.c.width, this.c.height); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.bindTexture(g.TEXTURE_2D, this.T[this.k]);
    this.u('B', ...p.B); this.u('L', ...p.L); this.u('R', ...p.R); this.u('Lr', p.Lr); this.u('Rr', p.Rr); this.u('E', ...p.E); this.u('Er', p.eye[2], p.eye[3]); this.u('N', ...p.N); this.u('P', ...p.P); this.u('H', ...p.head); this.u('HS', s.hx, s.hy); this.u('HR', s.hr); this.u('LK', s.lx, s.ly);
    this.u('aL', cl(s.aL, -p.lim[0], p.lim[0])); this.u('aR', cl(s.aR, -p.lim[1], p.lim[1])); this.u('bl', s.bl); this.u('tw', s.tw); this.u('bu', s.bu); this.u('ch', s.ch); this.u('br', Math.sin(t * (this.k === 'nap' ? 1.7 : 2.6))); g.drawArrays(g.TRIANGLES, 0, this.n);
  }
}

/* ---------- 共用的小東西 ---------- */
const float = (sec, html, css, frames, ms, ease = 'ease-out') => { const e = document.createElement('div'); e.className = 'fx'; e.innerHTML = html; e.style.cssText = css; sec.append(e); e.animate(frames, { duration: ms, easing: ease }).onfinish = () => e.remove(); };
const heart = (sec, x, y, c) => { if (still) return; const z = 22 + Math.random() * 26, dx = (Math.random() - .5) * 170, r = (Math.random() - .5) * 60;
  float(sec, `<svg width="${z}" viewBox="0 0 32 29"><path fill="${c}" d="M16 28C4 19 0 13 0 8c0-5 4-8 8-8 4 0 7 2 8 5 1-3 4-5 8-5 4 0 8 3 8 8 0 5-4 11-16 20z"/></svg>`, '', [{ transform: `translate(${x - z / 2}px,${y}px) scale(.2)`, opacity: 1 }, { transform: `translate(${x + dx * .6}px,${y - 90}px) scale(1.1) rotate(${r}deg)`, opacity: 1, offset: .45 }, { transform: `translate(${x + dx}px,${y - 190}px) scale(.9) rotate(${r * 1.4}deg)`, opacity: 0 }], 1300 + Math.random() * 500, 'cubic-bezier(.2,.7,.3,1)'); };
const place = (L, sec) => { const b = sec.getBoundingClientRect(); L.forEach(l => { l.e.style.transform = ''; l.x = l.y = l.r = 0; const r = l.e.getBoundingClientRect(); l.cx = r.x - b.x + r.width / 2; l.cy = r.y - b.y + r.height / 2; }); };
const letters = (L, dt, pts) => { if (!still) L.forEach(l => { let fx = 0, fy = 0; for (const [x, y, R, F, up] of pts) { const dx = l.cx + l.x - x, dy = l.cy + l.y - y, d = Math.hypot(dx, dy) || 1; if (d < R) { const k = (1 - d / R) * F; fx += dx / d * k * (up || 1); fy += up ? -k : dy / d * k; } } l.vx += (fx - l.x * 150 - l.vx * 9) * dt; l.vy += (fy - l.y * 150 - l.vy * 9) * dt; l.vr += (fx * .05 - l.r * 130 - l.vr * 8) * dt; l.x += l.vx * dt; l.y += l.vy * dt; l.r += l.vr * dt; l.e.style.transform = Math.abs(l.x) + Math.abs(l.y) + Math.abs(l.r) > .05 ? `translate(${l.x.toFixed(1)}px,${l.y.toFixed(1)}px) rotate(${l.r.toFixed(2)}deg)` : ''; }); };
const pointer = sec => { const m = { x: 0, y: 0, t: -1e9, over: false, hold: 0 }, go = e => { const b = sec.getBoundingClientRect(); m.x = e.clientX - b.x; m.y = e.clientY - b.y; m.t = performance.now(); m.over = true; if (e.pointerType !== 'mouse') m.hold = m.t + 2600; };
  sec.addEventListener('pointermove', go); sec.addEventListener('pointerdown', go); sec.addEventListener('pointerleave', () => m.over = false); m.on = ms => { const n = performance.now(); return m.over && n - m.t < ms || n < m.hold; }; return m; };
/* 看得到的時候才跑；系統設定「減少動態」時只畫一張靜止的 */
const loop = (sec, f) => { let live = false, last = 0; const s = t => { if (!live) return; const real = last ? cl((t - last) / 1000, 0, .5) : .016, dt = Math.min(.033, real); last = t; f(t / 1000, dt, real); requestAnimationFrame(s); };
  const kick = () => { if (still) for (let i = 0; i < 70; i++) f(1, .016); }; if (still) kick(); else { f(performance.now() / 1000, .001); new IntersectionObserver(([e]) => { const w = live; live = e.isIntersecting; if (live && !w) { last = 0; requestAnimationFrame(s); } }).observe(sec); } return kick; };   // 先排好位置，再等看得到時才動
const watch = (sec, fit, kick) => { const f = () => { fit(); kick(); }; refit.push(f); new ResizeObserver(f).observe(sec); };

if (!window.POSES) await new Promise(r => document.addEventListener('DOMContentLoaded', r, { once: true }));
if (!window.POSES) { root.classList.remove('js'); return; }   // 照片沒載到，至少留下載按鈕
const load = s => new Promise((r, j) => { const i = new Image; i.onload = () => r(i); i.onerror = j; i.src = POSES[s]; });
const [bite, sit, nap, lie] = await Promise.all(['bite', 'sit', 'nap', 'lie'].map(load));
await dressed;

/* ---------- 開頭：大臉叼著紅蘿蔔，紅蘿蔔就是下載按鈕 ---------- */
{ const s = $('#top'), pup = new Pup($('.pup', s), { bite }), T = hops[0], car = $('.car', s), tx = $('.tx', s), m = pointer(s);
  let W, H, X, Y, K, rise = still ? 0 : 1, vr = 0, tug = 0, vt = 0, boop = 0, hov = 0;
  const fit = () => { W = s.clientWidth; H = s.clientHeight; const side = getComputedStyle(tx).position === 'absolute', q = side ? T.h : tx, hb = q.offsetTop + q.offsetHeight, cut = side ? .91 : .98, h = Math.min((H - hb + (side ? zh ? 2 : 30 : -26)) / cut, W * 1.18);
    pup.set('bite', h); X = W / 2 - (pup.p.ar * .47 + .1 + MG) * h; Y = H - cut * h - (.1 + MG) * h; K = cl(h / 620, .66, 1.15); s.style.setProperty('--by', hb + 14 + 'px'); place(T.L, s); };
  fit();
  s.addEventListener('pointerdown', e => { if (e.target.closest('a,button')) return; const b = s.getBoundingClientRect(), n = pup.at(pup.p.N), x = e.clientX - b.x, y = e.clientY - b.y;
    if (Math.hypot(x - X - n[0], y - Y - n[1]) < pup.h * .42) { pup.s.vb -= 5.2; pup.s.vL += 7; pup.s.vR -= 7; pup.nb = 0; for (let i = 0; i < 7; i++) setTimeout(() => heart(s, X + n[0], Y + n[1] - 20, ['#fff', '#d9164a', '#ff5b8d'][i % 3]), i * 45); } });
  car.addEventListener('click', () => { boop = 1.2; vt += 260; }); car.onpointerenter = () => { hov = 1; vt += 120; }; car.onpointerleave = () => hov = 0;
  const kick = loop(s, (t, dt, real = dt) => { const on = m.on(4000), n = pup.at(pup.p.N), nx = X + n[0], ny = Y + n[1], tx = on ? m.x : nx + (still ? 0 : Math.sin(t * .7) * 260), ty = on ? m.y : ny - 120 + (still ? 0 : Math.sin(t * 1.1) * 90), dx = tx - nx, dy = ty - ny, d = Math.hypot(dx, dy), near = 1 - sm(60, 330, d), lean = cl(dx / W, -.5, .5);
    const ear = q => { const p = pup.at([(q[0] + q[2]) / 2, (q[1] + q[3]) / 2]), a = tx - X - p[0], D = Math.hypot(a, ty - Y - p[1]); return on && D < pup.h * .24 ? (a > 0 ? -1 : 1) * (1 - D / (pup.h * .24)) * .55 : 0; };
    for (let r = real; r > 0; r -= .016) { const q = Math.min(r, .016); vr += (-rise * 95 - vr * 9.5) * q; rise += vr * q; } vt += (-tug * 210 - vt * 9) * dt; tug += vt * dt; boop = Math.max(0, boop - dt);
    pup.tick(t, dt, { hx: lean * .13, hy: cl(dy / H, -.6, .4) * .06, hr: lean * .17 + tug * .0012, lx: cl(dx / 200, -1, 1), ly: cl(dy / 200, -1, 1), eL: ear(pup.p.L) - lean * .20 + Math.sin(t * .9) * .03, eR: ear(pup.p.R) - lean * .20 + Math.sin(t * .9 + 1) * .03, sniff: near, bu: near * .10, chew: boop > 0 ? 1 : hov * .25 });
    const y = Y + rise * pup.h * 1.05, M = pup.at(pup.p.M); pup.el.style.transform = `translate(${X}px,${y}px)`;
    car.style.transform = `translate(${X + M[0] - 165}px,${y + M[1] - 52}px) rotate(${-5 + pup.s.hr * 57 + tug * .05 + Math.sin(t * 24) * pup.s.ch * 9}deg) scale(${K})`;
    const a = pup.at([pup.p.L[2], pup.p.L[3]]), b = pup.at([pup.p.R[2], pup.p.R[3]]), R = pup.h * .20; letters(T.L, dt, [[X + a[0], y + a[1], R, 3000, .12], [X + b[0], y + b[1], R, 3000, .12], ...(on ? [[m.x, m.y, 130, 4200]] : [])]); });
  watch(s, fit, kick); s.classList.add('on');
}

/* ---------- 安裝能幹嘛：跑過來、吃檔案、吐出新的 ---------- */
{ const s = $('.play'), el = $('.pup', s), pup = new Pup(el, { sit, bite, nap, lie }), T = hops[1], say = $('.say', s), bang = $('.bang', s), m = pointer(s);
  const WORDS = { drop: ['Drop a file on me', '檔案丟給我'], mine: ['Is that for me?', '給我的嗎？'], done: ['Done', '好了'], get: ['Download for Mac', '下載 Mac 版'] };
  let W, H, h, floor, x, y = 0, face = -1, hop = null, sq = 0, vs = 0, mode = 'idle', tm = 0, meal = null, wander = 0, wt = 0, idle = 0, pet = 0, talk = 'drop', tt = 6, look = null, lt = 0, bg = 0;
  const F = [['me.heic', 'me.jpg', '<img src="img/thumb.webp" alt="">'], ['song.wav', 'song.m4a', '<svg viewBox="0 0 54 54"><path fill="#d9164a" d="M20 8l28-5v32a8 7 0 1 1-6-7V15l-16 3v24a8 7 0 1 1-6-7z"/></svg>'], ['clip.mov', 'clip.mp4', '<svg viewBox="0 0 54 54"><path fill="#153a86" d="M12 7c0-4 4-5 7-3l26 19c3 2 3 6 0 8L19 50c-3 2-7 1-7-3z"/></svg>']].map(([a, b, i], k) => { const e = document.createElement('button'); e.type = 'button'; e.className = 'file'; e.innerHTML = `<span class="t">${i}</span><span class="n">${a}</span>`; s.append(e); return { e, n: $('.n', e), a, b, k, x: 0, y: 0, vx: 0, vy: 0, r: 0, sc: 1, st: 'home', out: false }; });
  const size = k => k === 'bite' ? h * 1.22 : k === 'nap' ? h * .62 : k === 'lie' ? h * .78 : h, pose = k => pup.set(k, size(k));
  let top0 = 0; const home = f => { const big = W > 700, w = big ? 150 : Math.min(112, (W - 12) / 3), y = top0 + (f.k % 2) * (big ? 34 : 10); return W > 1000 ? [W - cl(W / 2 - 600, 32, 1e4) - w * (3 - f.k) + 22, y] : [cl((W - w * 3) / 2, 0, 1e4) + f.k * w + 6, y]; };
  const fit = () => { W = s.clientWidth; H = s.clientHeight; const big = W > 700; h = Math.min(H * (big ? .37 : .33), W * .46); floor = H * .95; x ??= W * .42; x = cl(x, h * .5, W - h * .5); top0 = W > 1000 ? H * .12 : T.h.offsetTop + T.h.offsetHeight + 20; pose(pup.k || 'sit'); place(T.L, s); F.forEach(f => { if (f.st === 'home') [f.x, f.y] = home(f); f.e.setAttribute('aria-label', (zh ? '餵我 ' : 'Feed me ') + (f.out ? f.b : f.a)); }); };
  fit();
  const talkTo = (w, t) => { talk = w; tt = t; };
  const endLook = () => { if (meal && meal.st === 'held') { meal.st = 'home'; meal = null; } look = null; };
  const eat = f => { endLook(); meal = f; mode = 'eat'; tm = 0; f.st = 'eaten'; talk = ''; };
  const done = f => { f.out = true; f.e.classList.add('new'); f.n.textContent = f.b; f.st = 'fly'; f.x = x - 60; f.y = floor - h * .6; f.vy = -760; f.vx = 0; f.sc = .2; f.back = 5; talkTo('done', 2.2); for (let i = 0; i < 6; i++) setTimeout(() => heart(s, x, floor - h * 1.1, ['#fff', '#ff5b62', '#ffd84f'][i % 3]), i * 50); };
  const fetch = f => { if (f.out || mode === 'eat') return; endLook(); if (still) { done(f); kick(); return; } mode = 'fetch'; meal = f; talk = ''; };
  F.forEach(f => { let sx, sy, moved = 0; f.e.addEventListener('pointerdown', e => { if (f.st === 'eaten' || mode === 'eat') return; endLook(); f.e.setPointerCapture(e.pointerId); f.st = 'drag'; sx = e.clientX - f.x; sy = e.clientY - f.y; moved = 0; f.px = e.clientX; f.py = e.clientY; idle = 0; });
    f.e.addEventListener('pointermove', e => { if (f.st !== 'drag') return; moved += Math.abs(e.clientX - f.px) + Math.abs(e.clientY - f.py); f.r += cl((e.clientX - f.px) * .5, -8, 8); f.px = e.clientX; f.py = e.clientY; f.x = e.clientX - sx; f.y = e.clientY - sy; if (moved > 8 && !f.out) talkTo('mine', 9); });
    const up = () => { if (f.st !== 'drag') return; const cx = f.x + f.e.offsetWidth / 2, cy = f.y + f.e.offsetHeight / 2; f.st = 'home'; if (moved < 8) fetch(f); else if (!f.out && Math.abs(cx - x) < h * .95 && cy > floor - h * 1.5) still ? fetch(f) : eat(f); else talk = ''; }; f.e.addEventListener('pointerup', up); f.e.addEventListener('pointercancel', up);
    f.e.addEventListener('click', e => { if (e.detail === 0) fetch(f); }); });
  /* 下面四張小貼紙：點哪張，他就變成哪個樣子 */
  $$('[data-look]').forEach(b => b.addEventListener('click', () => { if (mode === 'eat') return; endLook(); if (mode === 'fetch') { mode = 'idle'; meal = null; } look = b.dataset.look; lt = 7; idle = 0; talk = ''; vs -= 3; if (look === 'bite') { meal = F.find(f => !f.out && f.st === 'home') || null; if (meal) meal.st = 'held'; } if (s.getBoundingClientRect().bottom < 260) s.scrollIntoView({ block: 'end' }); kick(); }));
  /* 有人真的從桌面拖檔案進來：別讓瀏覽器把檔案打開，告訴他要先下載 */
  s.addEventListener('dragover', e => { e.preventDefault(); talkTo('mine', 2); }); s.addEventListener('drop', e => { e.preventDefault(); talkTo('get', 4); });
  const kick = loop(s, (t, dt) => { const drag = F.find(f => f.st === 'drag'); if (look && (lt -= dt) < 0) endLook(); const on = !look && m.on(6000); idle = on || drag || look || mode !== 'idle' ? 0 : idle + dt; if ((tt -= dt) < 0) talk = '';
    wt -= dt; if (wt < 0) { wt = 3 + Math.random() * 3; wander = W * (.2 + Math.random() * .6); }
    const napping = !still && idle > 9, want = mode === 'eat' ? 'bite' : look || (napping ? 'nap' : 'sit'); if ((!hop || mode === 'eat') && pup.k !== want) { pose(want); vs -= 2.5; }
    const goal = still || look ? x : mode === 'fetch' ? meal.x + 60 : drag ? drag.x + 60 : on ? m.x : napping ? x : wander, gap = goal - x, stop = mode === 'fetch' ? 60 : drag ? h * .55 : h * .72;
    if (mode === 'fetch' && !hop && pup.k === 'sit' && Math.abs(gap) <= stop + 30) eat(meal);
    if (!hop && mode !== 'eat' && pup.k === 'sit' && Math.abs(gap) > stop) { face = Math.sign(gap); const d = cl(Math.abs(gap) - stop * .8, 40, 200), to = cl(x + face * d, h * .55, W - h * .55); if (Math.abs(to - x) >= 12) { hop = { t: 0, a: x, b: to, T: .30 + d / 900, z: 34 + d * .30 }; vs += 1.5; } else if (mode === 'fetch') eat(meal); } else if (!hop && Math.abs(gap) > h * .3 && mode === 'idle' && pup.k === 'sit') face = Math.sign(gap);
    let vy = 0; if (hop) { hop.t += dt / hop.T; const k = Math.min(1, hop.t); x = hop.a + (hop.b - hop.a) * k; y = 4 * hop.z * k * (1 - k); vy = 4 * hop.z * (1 - 2 * k) / hop.T; if (k === 1) { hop = null; y = 0; vs -= 3.6; } }
    else { const hw = Math.min(W / 2, pup.p.ar * pup.h / 2 + 14); x += (cl(x, hw, W - hw) - x) * (1 - Math.exp(-dt * 9)); }
    vs += ((hop ? .10 : 0) - sq) * 420 * dt - vs * 14 * dt; sq += vs * dt;
    const top = floor - h, over = on && !drag && Math.abs(m.x - x) < h * .55 && m.y > top - 10 && m.y < floor && mode === 'idle' && pup.k === 'sit'; pet = over ? pet + dt : 0; pup.shut += ((over && pet > .35 ? 1 : 0) - pup.shut) * (1 - Math.exp(-dt * 12)); if (over && pet > .35 && Math.random() < dt * 5) heart(s, x + (Math.random() - .5) * h * .6, top + 20, ['#fff', '#ff5b62', '#ff9dbb'][Math.random() * 3 | 0]);
    if (mode === 'eat' || meal && meal.st === 'held') { const M = pup.at(pup.p.M), held = mode !== 'eat', tx = x - pup.w / 2 + M[0] - meal.e.offsetWidth / 2, ty = floor - (1.1 + MG) * pup.h + M[1] - meal.e.offsetHeight / 2, k = 1 - Math.exp(-dt * 15); if (!held) tm += dt;
      meal.x += (tx - meal.x) * k; meal.y += (ty - meal.y) * k; meal.sc += ((held ? .55 : tm > 1.35 ? 0 : tm > 1 ? .2 : tm > .65 ? .34 : .5) - meal.sc) * k; if (!held && tm > 1.75) { mode = 'idle'; const f = meal; meal = null; done(f); } }
    const gx = drag ? drag.x + 60 : on ? m.x : goal, gy = drag ? drag.y + 60 : on ? m.y : floor - h * .5, lx = cl((gx - x) * -face / (h * 1.4), -1, 1), ly = cl((gy - (floor - h * .5)) / (h * 1.4), -1, 1), beg = drag ? 1 : 0;
    pup.tick(t, dt, { hx: -.02 * beg, hy: ly * .05 - .02 * beg, hr: pup.k === 'sit' ? -ly * .16 : Math.sin(t * 9) * (mode === 'eat' ? .03 : 0), lx: -lx, ly, eL: cl(vy * .0011, -.6, .6) - beg * .10 + (over ? -.55 : 0) + Math.sin(t * .8) * .04, eR: cl(vy * .0011, -.6, .6) + beg * .10 + (over ? .50 : 0) + Math.sin(t * .8 + 1) * .05, sniff: Math.max(beg, on && Math.abs(gap) < h ? .8 : 0), bu: 0, chew: mode === 'eat' && tm > .2 ? 1 : 0 });
    el.style.transformOrigin = `50% ${(1.1 + MG) * pup.h}px`; el.style.transform = `translate(${x - pup.w / 2}px,${floor - (1.1 + MG) * pup.h - y}px) scale(${(1 - sq * .7) * (pup.k === 'sit' ? -face : 1)},${1 + sq})`;
    F.forEach(f => { const [hx, hy] = home(f); if (f.st === 'home') { f.vx += ((hx - f.x) * 90 - f.vx * 13) * dt; f.vy += ((hy + (still ? 0 : Math.sin(t * 1.6 + f.k) * 5) - f.y) * 90 - f.vy * 13) * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.sc += (1 - f.sc) * .2; if (f.out && (f.back -= dt) < 0) { f.out = false; f.e.classList.remove('new'); f.n.textContent = f.a; f.sc = .7; } } else if (f.st === 'fly') { f.vy += 1500 * dt; f.x += (hx - f.x) * dt * 2.4; f.y += f.vy * dt; f.sc += (1 - f.sc) * dt * 7; f.r += dt * 400 * (f.vy < 0 ? 1 : 0); if (f.vy > 150) { f.st = 'home'; f.vx = 0; f.r = f.r % 360 > 180 ? f.r % 360 - 360 : f.r % 360; } } f.r *= Math.exp(-dt * 6); f.e.style.transform = `translate(${f.x}px,${f.y}px) rotate(${f.r + (f.k - 1) * 4}deg) scale(${Math.max(0, f.sc)})`; f.e.style.visibility = f.sc < .03 ? 'hidden' : ''; });
    const line = talk && pup.k !== 'nap' ? WORDS[talk][+zh] : ''; if (line && say.textContent !== line) say.textContent = line; say.style.opacity = line ? 1 : 0; const sw = say.offsetWidth; say.style.transform = `translate(${cl(x - sw / 2, 12, W - sw - 12)}px,${floor - pup.h * 1.1 - y - 52}px)`;
    bg += ((look === 'lie' ? 1 : 0) - bg) * (1 - Math.exp(-dt * 14)); bang.style.opacity = bg; bang.style.transform = `translate(${x + pup.h * .02}px,${floor - pup.h * 1.22 + (still ? 0 : -Math.abs(Math.sin(t * 5)) * 16)}px) scale(${bg}) rotate(8deg)`;
    if (pup.k === 'nap' && !still && Math.random() < dt * .9) { const a = x + pup.w * .27, b = floor - h * .7; float(s, 'z', 'font:400 44px/1 "Bagel Fat One";color:#153a86', [{ transform: `translate(${a}px,${b}px) scale(.4)`, opacity: 0 }, { opacity: 1, offset: .25 }, { transform: `translate(${a + 60}px,${b - 120}px) scale(1.2) rotate(14deg)`, opacity: 0 }], 2400); }
    letters(T.L, dt, [[x, floor - h * .5 - y, h * .62, 5000], ...(on ? [[m.x, m.y, 110, 3800]] : []), ...(drag ? [[drag.x + 60, drag.y + 60, 130, 4200]] : [])]); });
  watch(s, fit, kick);
}

/* ---------- 贊助：在碗前面吃飯 ---------- */
{ const s = $('#snacks'), box = $('.eat', s), pup = new Pup($('.pup', box), { bite }), go = $('.go', s), m = pointer(s); let W, H, X, Y, yum = 0, e = 0;
  const fit = () => { W = box.clientWidth; H = box.clientHeight; const h = Math.min(H * .84, W * 1.12); pup.set('bite', h); X = W / 2 - (pup.p.ar * .47 + .1 + MG) * h; Y = H - h * .985 - (.1 + MG) * h - 26; pup.el.style.transform = `translate(${X}px,${Y}px)`; }; fit();
  go.onpointerenter = () => { yum = 1; }; go.onpointerleave = () => { yum = 0; };
  box.addEventListener('pointerdown', () => { const n = pup.at(pup.p.N); pup.s.vb -= 5.2; pup.s.vL += 7; pup.s.vR -= 7; pup.nb = 0; for (let i = 0; i < 6; i++) setTimeout(() => heart(box, X + n[0], Y + n[1] - 20, ['#fff', '#d9164a', '#ff5b8d'][i % 3]), i * 45); });
  const kick = loop(s, (t, dt) => { const on = m.on(4000), n = pup.at(pup.p.N), dx = on ? m.x - box.offsetLeft - X - n[0] : 0, dy = on ? m.y - box.offsetTop - Y - n[1] : 0, busy = still ? 0 : yum || (on ? 0 : sm(-.2, .3, Math.sin(t * .8))); e += (busy - e) * (1 - Math.exp(-dt * 6)); const lean = cl(dx / 1200, -.4, .4) * (1 - e);
    pup.tick(t, dt, { hx: lean * .1, hy: e * .075 + cl(dy / 900, -.4, .2) * .06 * (1 - e), hr: lean * .15 - e * .05, lx: cl(dx / 200, -1, 1), ly: cl(dy / 200 + e, -1, 1), eL: -lean * .2 - e * .16 + Math.sin(t * .9) * .03, eR: -lean * .2 + e * .14 + Math.sin(t * .9 + 1) * .03, sniff: 0, bu: 0, chew: e > .6 ? 1 : 0 }); });
  watch(box, fit, kick);
}
document.fonts.addEventListener('loadingdone', () => refit.forEach(f => f()));   // 字型晚到，就再排一次
document.documentElement.dataset.ready = 1;
})();
