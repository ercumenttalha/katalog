// Dijital dergi: geniş ekranda sayfa çevirme, dik telefonda üst üste düzen; ürün fotoğrafının yerinde dönen 3D model.
const SAYFA = 9; // yayındaki son sayfa
const PANEL = 0.2424; // bilgi panelinin yayılma içindeki payı
const URUNLER = [ // sol: yayılmanın sol sayfası; panel: bilgi paneli hangi yanda
  { sol: 6, panel: 'sag', ad: 'Kanepe', kod: '01-kanepe', model: 'postmodern-koltuk', olcu: [2.4, .86, 1.06], duvar: '#5a3240' },
  { sol: 8, panel: 'sol', ad: 'Desenli berjer', kod: '01-berjer', model: 'postmodern-berjer', olcu: [1.21, .99, 1.05], duvar: '#5c6b5f' }
];
const ICINDEKILER = { // sayfa: [ürünün sol sayfası, ad, x, y, genişlik, yükseklik] (0-1)
  2: [[6, 'Kanepe', 0, .5, 1, .5]],
  3: [[8, 'Desenli berjer', 0, 0, .46, .5]]
};
const YAYILMALAR = [[0, 1]];
for (let s = 2; s <= SAYFA; s += 2) YAYILMALAR.push([s, s + 1 <= SAYFA ? s + 1 : 0]);

const sahne = document.getElementById('sahne'), geri = document.getElementById('geri'), ileri = document.getElementById('ileri'), yer = document.getElementById('yer');
const dik = matchMedia('(max-aspect-ratio: 1/1)'), sakin = matchMedia('(prefers-reduced-motion: reduce)');
let simdi = Math.max(0, YAYILMALAR.findIndex(y => y.includes(Number(location.hash.slice(1)) || 1)));
let donuyor = false;

const el = (ad, ozellik = {}, ...cocuk) => { const e = Object.assign(document.createElement(ad), ozellik); e.append(...cocuk); return e; };
const yol = s => `sayfa/${String(s).padStart(2, '0')}.webp`;
const resim = s => el('img', { src: yol(s), alt: `Sayfa ${s}`, draggable: false });
const urun = i => URUNLER.find(u => u.sol === YAYILMALAR[i][0]);

// --- 3D ---
let mvHazir;
const mvYukle = () => mvHazir ??= import('../ortak/model-viewer.min.js').then(() => customElements.whenDefined('model-viewer')).then(() => { customElements.get('model-viewer').minimumRenderScale = .75; });
function kadrajla(mv, [g, y, e]) { // ürün kutusunun köşelerini sığdıran en yakın uzaklık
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
  mv.maxCameraOrbit = `auto 89deg ${(m * 1.4).toFixed(3)}m`;
  mv.cameraOrbit = `${theta}rad ${phi}rad ${m.toFixed(3)}m`;
  mv.jumpCameraToGoal();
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
      'auto-rotate': '', 'auto-rotate-delay': '1200', 'rotation-per-second': '18deg', 'camera-target': `0m ${u.olcu[1] / 2}m 0m`, 'camera-orbit': '28deg 78deg 4m', 'max-camera-orbit': 'auto 89deg 14m', 'min-camera-orbit': 'auto 20deg .2m',
      'field-of-view': '30deg', 'environment-image': '../ortak/oda.hdr', 'shadow-intensity': '1.3', 'shadow-softness': '.9', exposure: '1.3', 'tone-mapping': 'neutral' };
    if (sakin.matches) delete oz['auto-rotate'];
    for (const [k, v] of Object.entries(oz)) mv.setAttribute(k, v);
    ipucu = el('span', { className: 'ipucu', textContent: 'Çevirmek için sürükle' });
    const bu = mv;
    mv.addEventListener('load', () => { bu.style.setProperty('--progress-bar-height', '0px'); kadrajla(bu, u.olcu); dugme.disabled = false; dugme.textContent = 'Fotoğrafa dön'; }, { once: true });
    mv.addEventListener('error', () => { dugme.disabled = false; dugme.textContent = 'Fotoğrafa dön'; ipucu.textContent = 'Model yüklenemedi.'; }, { once: true });
    mv.addEventListener('camera-change', o => { if (o.detail.source === 'user-interaction') ipucu.remove(); });
    kutu.append(mv, ipucu);
  };
  kutu.style.setProperty('--duvar', u.duvar);
  kutu.append(dugme);
}
const yerlestir = (e, x, y, w, h) => Object.assign(e.style, { left: `${x * 100}%`, top: `${y * 100}%`, width: `${w * 100}%`, height: `${h * 100}%` });
const arBaglantisi = u => { const a = el('a', { className: 'vurgu', href: `../${u.kod}/`, ariaLabel: `${u.ad}: kendi odanda gör` }); yerlestir(a, .07, .77, .75, .18); return a; };
const icindekiler = (kutu, s) => { for (const [hedef, ad, ...k] of ICINDEKILER[s] ?? []) { const d = el('button', { className: 'vurgu', type: 'button', ariaLabel: `${ad} sayfasına git`, onclick: () => git(YAYILMALAR.findIndex(y => y[0] === hedef)) }); yerlestir(d, ...k); kutu.append(d); } };

// --- Geniş ekran ---
const yaprak = (s, yan) => { const y = el('div', { className: `yaprak ${yan}${s ? '' : ' bos'}` }); if (s) y.append(resim(s)); return y; };
function genisCiz() {
  const [a, b] = YAYILMALAR[simdi], u = urun(simdi), kitap = el('div', { className: 'kitap' });
  const sol = yaprak(a, 'sol'), sag = yaprak(b, 'sag');
  kitap.append(sol, sag);
  kitap.classList.toggle('kapakta', !a);
  if (a) icindekiler(sol, a);
  if (b) icindekiler(sag, b);
  if (u) {
    const foto = el('div', { className: 'bolge' }), panel = el('div', { className: 'bolge' }), solda = u.panel === 'sol';
    Object.assign(foto.style, { left: solda ? `${PANEL * 100}%` : 0, width: `${(1 - PANEL) * 100}%` });
    Object.assign(panel.style, { left: solda ? 0 : `${(1 - PANEL) * 100}%`, width: `${PANEL * 100}%` });
    ucBoyut(foto, u);
    panel.append(arBaglantisi(u));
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
  kitap.classList.toggle('kapakta', !yeni[0]);
  await donen.animate([{ transform: 'rotateY(0)' }, { transform: `rotateY(${-180 * yon}deg)` }], { duration: 750, easing: 'cubic-bezier(.45,.05,.25,1)', fill: 'forwards' }).finished;
}

// --- Dik telefon ---
function dikCiz(yon = 1) {
  const [a, b] = YAYILMALAR[simdi], u = urun(simdi), kap = el('div', { className: 'dik gir' });
  kap.style.setProperty('--yon', `${30 * yon}px`);
  const blok = (bas, son) => { // yayılmanın [bas, son] aralığını (0-1) gösterir
    const k = el('div', { className: 'blok' }), w = son - bas;
    k.style.aspectRatio = `${594 * w}/210`;
    [a, b].forEach((s, i) => { if (!s || (i + 1) / 2 <= bas || i / 2 >= son) return; const r = resim(s); Object.assign(r.style, { left: `${(i / 2 - bas) / w * 100}%`, width: `${50 / w + .1}%` }); k.append(r); });
    return k;
  };
  if (u) {
    const solda = u.panel === 'sol', foto = solda ? blok(PANEL, 1) : blok(0, 1 - PANEL), panel = solda ? blok(0, PANEL) : blok(1 - PANEL, 1);
    ucBoyut(foto, u);
    panel.append(el('a', { className: 'hap ar', href: `../${u.kod}/`, textContent: 'Kendi odanda gör' }));
    kap.append(foto, panel);
  } else [a, b].forEach((s, i) => { if (!s) return; const k = blok(i / 2, (i + 1) / 2); icindekiler(k, s); kap.append(k); });
  sahne.replaceChildren(kap);
}

function bilgi() {
  const [a, b] = YAYILMALAR[simdi];
  yer.textContent = !a ? 'Kapak' : `${a}${b ? `-${b}` : ''} / ${SAYFA}`;
  geri.disabled = simdi === 0;
  ileri.disabled = simdi === YAYILMALAR.length - 1;
  history.replaceState(null, '', a ? `#${a}` : location.pathname);
  for (const s of YAYILMALAR[simdi + 1] ?? []) if (s) new Image().src = yol(s);
}
const ciz = yon => { dik.matches ? dikCiz(yon) : genisCiz(); bilgi(); };
async function git(hedef) {
  if (donuyor || hedef === simdi || !YAYILMALAR[hedef]) return;
  donuyor = true;
  const yon = hedef > simdi ? 1 : -1;
  if (!dik.matches && !sakin.matches) await cevir(hedef);
  simdi = hedef;
  ciz(yon);
  donuyor = false;
}
geri.onclick = () => git(simdi - 1);
ileri.onclick = () => git(simdi + 1);
addEventListener('keydown', o => { if (o.target.localName === 'model-viewer') return; if (o.key === 'ArrowRight') git(simdi + 1); if (o.key === 'ArrowLeft') git(simdi - 1); });
let bas = null;
sahne.addEventListener('pointerdown', o => { bas = o.target.closest('model-viewer') ? null : [o.clientX, o.clientY]; });
sahne.addEventListener('pointerup', o => { if (!bas) return; const dx = o.clientX - bas[0], dy = o.clientY - bas[1]; bas = null; if (Math.abs(dx) > 50 && Math.abs(dx) > 1.5 * Math.abs(dy)) git(simdi + (dx < 0 ? 1 : -1)); });
dik.addEventListener('change', () => ciz(1));
ciz(1);
