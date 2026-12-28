// Dijital dergi: sayfa çevirme ve ürün fotoğrafının yerinde dönen 3D model. Telefonda dergi hep yatay ve tam ekrandır.
const SAYFA = 28; // yayındaki son sayfa
const PANEL = 0.2424; // bilgi panelinin yayılma içindeki payı
const URUNLER = [ // sol: yayılmanın sol sayfası; panel: bilgi paneli hangi yanda; olcu: genişlik, yükseklik, derinlik (m)
  { sol: 6, panel: 'sag', ad: 'Kanepe', kod: '01-kanepe', model: 'postmodern-koltuk', olcu: [2.4, .86, 1.06], duvar: '#5a3240' },
  { sol: 8, panel: 'sol', ad: 'Desenli berjer', kod: '01-berjer', model: 'postmodern-berjer', olcu: [1.21, .99, 1.05], duvar: '#5c6b5f' },
  { sol: 10, panel: 'sag', ad: 'Sehpa', kod: '01-sehpa', model: 'postmodern-sehpa', olcu: [1.13, .42, .93], duvar: '#7d5d4d' },
  { sol: 12, panel: 'sol', ad: 'L koltuk', kod: '02', model: 'kose-koltuk', olcu: [2.76, .89, 1.95], duvar: '#6f704f' },
  { sol: 14, panel: 'sag', ad: 'Koltuk', kod: '03', model: 'ikili-koltuk', olcu: [1.89, .81, 1.01], duvar: '#a04f38' },
  { sol: 16, panel: 'sol', ad: 'Berjer', kod: '04', model: 'berjer', olcu: [.7, .77, .71], duvar: '#b98a4c' },
  { sol: 18, panel: 'sag', ad: 'Puf', kod: '05', model: 'puf', olcu: [.6, .41, .41], duvar: '#a5b08c' },
  { sol: 20, panel: 'sol', ad: 'Lambader', kod: '06', model: 'lambader', olcu: [.41, 1.5, .41], duvar: '#2f4a4c' },
  { sol: 22, panel: 'sag', ad: 'Aydınlatma 1', kod: '07', model: 'sarkit-beton', olcu: [.58, .81, .95], alt: 1.6, aci: 50, duvar: '#5f4030' },
  { sol: 24, panel: 'sag', ad: 'Aydınlatma 2', kod: '08', model: 'sarkit-dalga', olcu: [.32, .54, .32], alt: 1.6, egim: 112, duvar: '#2c4460' },
  { sol: 26, panel: 'sag', ad: 'Aydınlatma 3', kod: '09', model: 'sarkit-katman', olcu: [.46, .79, .44], alt: 1.6, duvar: '#50231c' }
];
const ICINDEKILER = { // sayfa: [ürünün sol sayfası, x, y, genişlik, yükseklik] (0-1)
  2: [[6, 0, .5, 1, .5]],
  3: [[8, 0, 0, .46, .5], [10, .46, 0, .54, .5], [12, 0, .5, 1, .5]],
  4: [[14, 0, 0, 1, .5], [16, 0, .5, .48, .5], [18, .48, .5, .52, .5]],
  5: [[20, 0, 0, .27, 1], [22, .27, 0, .73, .5], [24, .27, .5, .34, .5], [26, .61, .5, .39, .5]]
};
const YAYILMALAR = [[0, 1]];
for (let s = 2; s <= SAYFA; s += 2) YAYILMALAR.push([s, s + 1 <= SAYFA ? s + 1 : 0]);

const sahne = document.getElementById('sahne'), geri = document.getElementById('geri'), ileri = document.getElementById('ileri'), yer = document.getElementById('yer');
const dokunmatik = matchMedia('(pointer: coarse)').matches, dikey = matchMedia('(orientation: portrait)'), sakin = matchMedia('(prefers-reduced-motion: reduce)');
let simdi = Math.max(0, YAYILMALAR.findIndex(y => y.includes(Number(location.hash.slice(1)) || 1)));
let donuyor = false;

// --- Yatay tam ekran ---
// Tarayıcı tam ekranı ve yön kilidini ancak dokunuşla verir; verilene kadar (iPhone'da her zaman) telefon dikse dergi 90 derece çevrilir.
const tamDugme = document.getElementById('tam');
const cevrik = () => document.body.classList.contains('cevrik');
const yonAyarla = () => document.body.classList.toggle('cevrik', dokunmatik && dikey.matches);
dikey.addEventListener('change', yonAyarla);
yonAyarla();
const tamDestek = !!document.documentElement.requestFullscreen && document.fullscreenEnabled;
async function tamEkran() {
  try {
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    await screen.orientation.lock('landscape');
  } catch { /* kilit yoksa çevrik görünüm sürer */ }
}
if (tamDestek) {
  tamDugme.hidden = false;
  tamDugme.onclick = o => { o.stopPropagation(); ilkDokunus = false; document.fullscreenElement ? document.exitFullscreen() : tamEkran(); };
  document.addEventListener('fullscreenchange', () => { tamDugme.ariaLabel = document.fullscreenElement ? 'Tam ekrandan çık' : 'Tam ekran'; });
}
let ilkDokunus = dokunmatik && tamDestek; // ilk dokunuş dergiyi tam ekran açar; çıkılırsa yeniden zorlanmaz
addEventListener('click', o => { if (!ilkDokunus || o.target.closest('#tam, a')) return; ilkDokunus = false; tamEkran(); }, true);
// Ekrandaki hareketi derginin kendi yatay/dikey eksenine çevirir
const eksen = (dx, dy) => cevrik() ? [dy, -dx] : [dx, dy];

const el = (ad, ozellik = {}, ...cocuk) => { const e = Object.assign(document.createElement(ad), ozellik); e.append(...cocuk); return e; };
const yol = s => `sayfa/${String(s).padStart(2, '0')}.webp`;
const resim = s => el('img', { src: yol(s), alt: `Sayfa ${s}`, draggable: false });
const urun = i => URUNLER.find(u => u.sol === YAYILMALAR[i][0]);

// --- 3D ---
let mvHazir;
const mvYukle = () => mvHazir ??= import('../ortak/model-viewer.min.js').then(() => customElements.whenDefined('model-viewer')).then(() => { customElements.get('model-viewer').minimumRenderScale = .75; });
function kadrajla(mv, { olcu: [g, y, e], alt }) { // ürün kutusunun köşelerini sığdıran en yakın uzaklık
  const { theta, phi } = mv.getCameraOrbit(), ic = mv[Object.getOwnPropertySymbols(mv).find(s => s.description === 'scene')];
  const tv = Math.tan((ic?.camera?.fov ?? 30) * Math.PI / 360), th = tv * mv.clientWidth / mv.clientHeight;
  const b = [Math.sin(phi) * Math.sin(theta), Math.cos(phi), Math.sin(phi) * Math.cos(theta)], r = [Math.cos(theta), 0, -Math.sin(theta)];
  const u = [-Math.cos(phi) * Math.sin(theta), Math.sin(phi), -Math.cos(phi) * Math.cos(theta)];
  let m = 0;
  for (let k = 0; k < 8; k++) {
    const p = [(k & 1 ? g : -g) / 2, (k & 2 ? y : -y) / 2, (k & 4 ? e : -e) / 2], n = v => v[0] * p[0] + v[1] * p[1] + v[2] * p[2];
    m = Math.max(m, n(b) + 1.18 * Math.max(Math.abs(n(r)) / th, Math.abs(n(u)) / tv));
  }
  mv.minCameraOrbit = `auto 20deg ${(m * .45).toFixed(3)}m`;
  mv.maxCameraOrbit = `auto ${alt ? 120 : 89}deg ${(m * 1.4).toFixed(3)}m`;
  mv.cameraOrbit = `${theta}rad ${phi}rad ${m.toFixed(3)}m`;
  mv.jumpCameraToGoal();
}
// model-viewer sürüklemeyi ekran eksenine göre okur; çevrik görünümde modeli biz döndürürüz
function cevrikSurukle(mv) {
  const noktalar = new Map();
  let ara = 0;
  const dur = o => { if (cevrik()) { o.stopImmediatePropagation(); o.preventDefault(); return true; } };
  mv.addEventListener('pointerdown', o => { if (!dur(o)) return; mv.setPointerCapture(o.pointerId); noktalar.set(o.pointerId, [o.clientX, o.clientY]); ara = 0; mv.autoRotate = false; mv.parentElement.querySelector('.ipucu')?.remove(); }, true);
  mv.addEventListener('pointermove', o => {
    const once = noktalar.get(o.pointerId);
    if (!once || !dur(o)) return;
    noktalar.set(o.pointerId, [o.clientX, o.clientY]);
    const y = mv.getCameraOrbit();
    if (noktalar.size === 2) {
      const [p, q] = [...noktalar.values()], yeni = Math.hypot(p[0] - q[0], p[1] - q[1]);
      if (ara) mv.cameraOrbit = `${y.theta}rad ${y.phi}rad ${y.radius * ara / yeni}m`;
      ara = yeni;
    } else {
      const [dx, dy] = eksen(o.clientX - once[0], o.clientY - once[1]), k = 2 * Math.PI / mv.clientHeight * .7;
      mv.cameraOrbit = `${y.theta - dx * k}rad ${y.phi - dy * k}rad ${y.radius}m`;
    }
    mv.jumpCameraToGoal();
  }, true);
  for (const ad of ['pointerup', 'pointercancel']) mv.addEventListener(ad, o => { if (noktalar.delete(o.pointerId)) dur(o); ara = 0; }, true);
}
function ucBoyut(kutu, u) { // kutu: fotoğrafın durduğu alan
  const dugme = el('button', { className: 'hap', type: 'button', textContent: '3D incele' });
  let mv, ipucu;
  dugme.onclick = async () => {
    if (mv) { mv.remove(); ipucu.remove(); mv = null; kutu.classList.remove('uc'); dugme.textContent = '3D incele'; return; }
    dugme.disabled = true;
    dugme.textContent = 'Yükleniyor';
    await mvYukle();
    kutu.classList.add('uc');
    mv = document.createElement('model-viewer');
    const oz = { src: `../modeller/${u.model}.glb`, alt: `${u.ad}, döndürülebilen 3D model`, 'camera-controls': '', 'disable-pan': '', 'touch-action': 'none', 'interaction-prompt': 'none',
      'auto-rotate': '', 'auto-rotate-delay': '1200', 'rotation-per-second': '18deg', 'camera-target': `0m ${(u.alt ?? 0) + u.olcu[1] / 2}m 0m`, 'camera-orbit': `${u.aci ?? (u.alt ? -25 : 28)}deg ${u.egim ?? (u.alt ? 98 : 78)}deg 4m`, 'max-camera-orbit': `auto ${u.alt ? 120 : 89}deg 14m`, 'min-camera-orbit': 'auto 20deg .2m',
      'field-of-view': '30deg', 'environment-image': '../ortak/oda.hdr', 'shadow-intensity': u.alt ? '0' : '1.3', 'shadow-softness': '.9', exposure: '1.3', 'tone-mapping': 'neutral' };
    if (sakin.matches) delete oz['auto-rotate'];
    for (const [k, v] of Object.entries(oz)) mv.setAttribute(k, v);
    ipucu = el('span', { className: 'ipucu', textContent: 'Çevirmek için sürükle' });
    const bu = mv;
    mv.addEventListener('load', () => { bu.style.setProperty('--progress-bar-height', '0px'); kadrajla(bu, u); dugme.disabled = false; dugme.textContent = 'Fotoğrafa dön'; }, { once: true });
    mv.addEventListener('error', () => { dugme.disabled = false; dugme.textContent = 'Fotoğrafa dön'; ipucu.textContent = 'Model yüklenemedi.'; }, { once: true });
    mv.addEventListener('camera-change', o => { if (o.detail.source === 'user-interaction') ipucu.remove(); });
    kutu.append(mv, ipucu);
    if (dokunmatik) cevrikSurukle(mv);
  };
  kutu.style.setProperty('--duvar', u.duvar);
  kutu.append(dugme);
}
const yerlestir = (e, x, y, w, h) => Object.assign(e.style, { left: `${x * 100}%`, top: `${y * 100}%`, width: `${w * 100}%`, height: `${h * 100}%` });
const arBaglantisi = u => { const a = el('a', { className: 'vurgu', href: `../${u.kod}/`, ariaLabel: `${u.ad}: kendi odanda gör` }); yerlestir(a, .07, .77, .75, .18); return a; };
const icindekiler = (kutu, s) => { for (const [hedef, ...k] of ICINDEKILER[s] ?? []) { const { ad } = URUNLER.find(u => u.sol === hedef); const d = el('button', { className: 'vurgu', type: 'button', ariaLabel: `${ad} sayfasına git`, onclick: () => git(YAYILMALAR.findIndex(y => y[0] === hedef)) }); yerlestir(d, ...k); kutu.append(d); } };

// --- Geniş ekran ---
const yaprak = (s, yan) => { const y = el('div', { className: `yaprak ${yan}${s ? '' : ' bos'}` }); if (s) y.append(resim(s)); return y; };
const konum = (kitap, [a, b]) => { kitap.classList.toggle('kapakta', !a); kitap.classList.toggle('arkada', !b); };
function genisCiz() {
  const [a, b] = YAYILMALAR[simdi], u = urun(simdi), kitap = el('div', { className: 'kitap' });
  const sol = yaprak(a, 'sol'), sag = yaprak(b, 'sag');
  kitap.append(sol, sag);
  konum(kitap, YAYILMALAR[simdi]);
  if (a) icindekiler(sol, a);
  if (b) icindekiler(sag, b);
  if (u) {
    const foto = el('div', { className: 'bolge' }), panel = el('div', { className: 'bolge' }), solda = u.panel === 'sol';
    Object.assign(foto.style, { left: solda ? `${PANEL * 100}%` : 0, width: `${(1 - PANEL) * 100}%` });
    Object.assign(panel.style, { left: solda ? 0 : `${(1 - PANEL) * 100}%`, width: `${PANEL * 100}%` });
    ucBoyut(foto, u);
    panel.append(dokunmatik ? el('button', { className: 'vurgu tum', type: 'button', ariaLabel: `${u.ad} bilgilerini büyüt`, onclick: () => buyut(u) }) : arBaglantisi(u));
    kitap.append(foto, panel);
  }
  sahne.replaceChildren(kitap);
}
async function cevir(hedef) {
  const yon = hedef > simdi ? 1 : -1, eski = YAYILMALAR[simdi], yeni = YAYILMALAR[hedef], kitap = sahne.firstElementChild;
  await Promise.all(yeni.filter(Boolean).map(s => { const r = new Image(); r.src = yol(s); return r.decode().catch(() => {}); }));
  const donen = el('div', { className: `donen ${yon > 0 ? 'ileri' : 'geri'}` });
  const yuz = (s, sinif) => { const d = el('div', { className: `yuz ${sinif}${s ? '' : ' bos'}` }); if (s) d.append(resim(s)); return d; };
  donen.append(yuz(yon > 0 ? eski[1] : eski[0], yon > 0 ? 'on' : 'arka'), yuz(yon > 0 ? yeni[0] : yeni[1], `ters ${yon > 0 ? 'arka' : 'on'}`));
  kitap.replaceChildren(yaprak(yon > 0 ? eski[0] : yeni[0], 'sol'), yaprak(yon > 0 ? yeni[1] : eski[1], 'sag'), donen);
  konum(kitap, yeni);
  await donen.animate([{ transform: 'rotateY(0)' }, { transform: `rotateY(${-180 * yon}deg)` }], { duration: 750, easing: 'cubic-bezier(.45,.05,.25,1)', fill: 'forwards' }).finished;
}

// --- Telefonda bilgi panelini büyütme ---
function buyut(u) {
  const bas = u.panel === 'sol' ? 0 : 1 - PANEL, sayfa = u.sol + (u.panel === 'sol' ? 0 : 1), r = resim(sayfa);
  Object.assign(r.style, { left: `${((u.panel === 'sol' ? 0 : .5) - bas) / PANEL * 100}%`, width: `${50 / PANEL}%` });
  const kart = el('div', { className: 'kart' }, r, el('a', { className: 'hap ar', href: `../${u.kod}/`, textContent: 'Kendi odanda gör' }));
  kart.style.aspectRatio = `${594 * PANEL}/210`;
  const kapat = el('button', { className: 'hap kapat', type: 'button', textContent: 'Kapat' }), perde = el('div', { className: 'perde gir' }, el('div', { className: 'kaydir' }, kart), kapat);
  kapat.onclick = () => perde.remove();
  document.body.append(perde);
}

function bilgi() {
  const [a, b] = YAYILMALAR[simdi];
  yer.textContent = !a ? 'Kapak' : !b ? 'Arka kapak' : `${a}-${b} / ${SAYFA}`;
  geri.disabled = simdi === 0;
  ileri.disabled = simdi === YAYILMALAR.length - 1;
  history.replaceState(null, '', a ? `#${a}` : location.pathname);
  for (const s of YAYILMALAR[simdi + 1] ?? []) if (s) new Image().src = yol(s);
}
const ciz = () => { genisCiz(); bilgi(); };
async function git(hedef) {
  if (donuyor || hedef === simdi || !YAYILMALAR[hedef]) return;
  donuyor = true;
  if (!sakin.matches) await cevir(hedef);
  simdi = hedef;
  ciz();
  donuyor = false;
}
geri.onclick = () => git(simdi - 1);
ileri.onclick = () => git(simdi + 1);
addEventListener('keydown', o => { if (o.target.localName === 'model-viewer') return; if (o.key === 'ArrowRight') git(simdi + 1); if (o.key === 'ArrowLeft') git(simdi - 1); });
let bas = null;
sahne.addEventListener('pointerdown', o => { bas = o.target.closest('model-viewer') ? null : [o.clientX, o.clientY]; });
sahne.addEventListener('pointerup', o => { if (!bas) return; const [dx, dy] = eksen(o.clientX - bas[0], o.clientY - bas[1]); bas = null; if (Math.abs(dx) > 50 && Math.abs(dx) > 1.5 * Math.abs(dy)) git(simdi + (dx < 0 ? 1 : -1)); });
ciz();
