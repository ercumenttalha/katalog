import { zemineSabitle } from './ar-sabitle.js?v=7';
const mv = document.getElementById('model');
const dugme = document.getElementById('ar');
const durum = document.getElementById('durum');
const ilkMetin = durum.textContent;
const android = /Android/i.test(navigator.userAgent);
const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const SV_YOK = '#ar-acilamadi';

const yardim = () => {
  if (android) return 'Bu tarayıcı AR açamıyor. Sayfayı Chrome ile aç; yine olmazsa telefonunda Google Play Hizmetleri (AR) kurulu olmayabilir.';
  if (ios) return 'Bu tarayıcı AR açamıyor. Sayfayı Safari ile aç.';
  return 'AR için bu sayfayı telefonunda aç. Burada modeli döndürüp yakınlaştırabilirsin.';
};
const goster = metin => { durum.textContent = metin; };

await customElements.whenDefined('model-viewer');
// Düğme etkinleşmeden önce sorulur; yanıt gelmezse 1,5 sn sonra diğer yollarla sürer.
const webxr = android && navigator.xr ? await Promise.race([
  navigator.xr.isSessionSupported('immersive-ar').catch(() => false),
  new Promise(bitti => setTimeout(bitti, 1500, false))
]) : false;

// --- Kadraj: ürün kutusunun sekiz köşesini de ekrana sığdıran en yakın uzaklık ---
const [g, y, e] = mv.dataset.olcu.split(' ').map(Number);
let elle = false; // kullanıcı modeli çevirdiyse ekran boyutu değişince kadraj bozulmaz
const sahne = mv[Object.getOwnPropertySymbols(mv).find(s => s.description === 'scene')];
const kadrajla = () => {
  if (!mv.loaded || elle || !mv.clientHeight || mv.getAttribute('ar-status') === 'session-started') return;
  const { theta, phi } = mv.getCameraOrbit();
  const tv = Math.tan((sahne?.camera?.fov ?? 30) * Math.PI / 360), th = tv * mv.clientWidth / mv.clientHeight;
  const geri = [Math.sin(phi) * Math.sin(theta), Math.cos(phi), Math.sin(phi) * Math.cos(theta)];
  const sag = [Math.cos(theta), 0, -Math.sin(theta)];
  const yukari = [-Math.cos(phi) * Math.sin(theta), Math.sin(phi), -Math.cos(phi) * Math.cos(theta)];
  let r = 0;
  for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) {
    const k = [a * g / 2, b * y / 2, c * e / 2], nokta = v => v[0] * k[0] + v[1] * k[1] + v[2] * k[2];
    r = Math.max(r, nokta(geri) + 1.1 * Math.max(Math.abs(nokta(sag)) / th, Math.abs(nokta(yukari)) / tv));
  }
  mv.minCameraOrbit = mv.minCameraOrbit.replace(/\S+$/, `${(r * .4).toFixed(3)}m`);
  mv.maxCameraOrbit = mv.maxCameraOrbit.replace(/\S+$/, `${(r * 1.4).toFixed(3)}m`);
  mv.cameraOrbit = `${theta}rad ${phi}rad ${r.toFixed(3)}m`;
  mv.jumpCameraToGoal();
};
mv.addEventListener('camera-change', olay => { if (olay.detail.source === 'user-interaction') elle = true; });
new ResizeObserver(() => requestAnimationFrame(() => requestAnimationFrame(kadrajla))).observe(mv);

const hazir = () => {
  kadrajla();
  mv.style.setProperty('--progress-bar-height', '0px');
  dugme.disabled = false;
  dugme.textContent = 'Kendi odanda gör';
  if (!android && !ios) { // bilgisayarda kamera yok: düğme yerine telefona geçiren QR
    const qr = new Image(150, 150);
    qr.src = mv.dataset.qr;
    qr.alt = 'Bu sayfanın QR kodu';
    dugme.replaceWith(qr);
    goster('AR için bu kodu telefonunun kamerasıyla okut. Burada modeli çevirip yakınlaştırabilirsin.');
  }
};
if (mv.loaded) hazir(); else mv.addEventListener('load', hazir, { once: true });

mv.addEventListener('error', olay => {
  if (olay.detail?.type !== 'loadfailure') return;
  dugme.textContent = 'Model yüklenemedi';
  goster('Bağlantını kontrol edip sayfayı yenile.');
});

// --- AR ---
// Android: 1) tarayıcının kendi AR'ı (WebXR, kamera ilk dokunuşta açılır), 2) Google Scene Viewer, 3) sayfayı Chrome'da açma.
// QR okuyucuların içindeki tarayıcılar 1 ve 2'yi desteklemeyebilir; bu yüzden düğmenin altında her zaman başka bir yol durur.
zemineSabitle(mv);
const YOLLAR = [webxr && 'webxr', !/firefox/i.test(navigator.userAgent) && 'gosterici', 'chrome'].filter(Boolean);
let yol = 0;

const niyet = (adres, paket) => { const a = document.createElement('a'); a.href = `intent://${adres}#Intent;scheme=https;package=${paket};action=android.intent.action.VIEW;`; return a; };
const sahneGoruntuleyiciAc = () => {
  const geriDonus = new URL(location.href);
  geriDonus.hash = SV_YOK;
  const p = new URLSearchParams({
    file: new URL(mv.dataset.arModel, location.href).href, mode: 'ar_preferred', resizable: 'false', disable_occlusion: 'true',
    title: document.querySelector('h1').textContent
  });
  if (mv.arPlacement === 'wall') p.set('enable_vertical_placement', 'true');
  const a = niyet(`arvr.google.com/scene-viewer/1.2?${p}`, 'com.google.android.googlequicksearchbox');
  a.href += `S.browser_fallback_url=${encodeURIComponent(geriDonus.href)};end;`;
  a.click();
};
const chromeAc = () => {
  const a = niyet(location.host + location.pathname, 'com.android.chrome');
  a.href += 'end;';
  a.click();
  goster('Chrome açılmadıysa bağlantıyı kopyalayıp Chrome\'a yapıştır.');
  navigator.clipboard?.writeText(location.origin + location.pathname).then(() => goster('Chrome açılmadıysa: bağlantı kopyalandı, Chrome\'a yapıştır.'), () => {});
};
const arAc = () => {
  goster(ilkMetin);
  if (YOLLAR[yol] === 'webxr') mv.activateAR();
  else if (YOLLAR[yol] === 'gosterici') sahneGoruntuleyiciAc();
  else chromeAc();
};

const baska = document.createElement('button');
baska.type = 'button';
baska.className = 'baska';
const etiketle = () => {
  dugme.textContent = YOLLAR[yol] === 'chrome' ? 'Chrome\'da aç' : 'Kendi odanda gör';
  baska.hidden = yol >= YOLLAR.length - 1;
  baska.textContent = 'Kamera açılmadı mı? Diğer yolu dene';
};
const sonrakiYol = () => { yol = Math.min(yol + 1, YOLLAR.length - 1); etiketle(); };
if (android) {
  baska.addEventListener('click', () => { sonrakiYol(); arAc(); });
  dugme.after(baska);
  const kur = () => {
    etiketle();
    if (location.hash === SV_YOK) acilamadi();
  };
  if (mv.loaded) kur(); else mv.addEventListener('load', kur, { once: true });
}
function acilamadi() { // Scene Viewer yoksa sayfa SV_YOK adresine döner
  if (location.hash !== SV_YOK) return;
  history.replaceState(null, '', location.pathname);
  yol = Math.max(0, YOLLAR.indexOf('chrome'));
  etiketle();
  goster('Bu telefonda AR görüntüleyici açılamadı.');
}
addEventListener('hashchange', acilamadi);

// Tarayıcılar kamerayı yalnızca kullanıcının dokunuşuyla açar; bu yüzden düğme gerekli.
dugme.addEventListener('click', () => {
  if (android) return arAc();
  if (!mv.canActivateAR) return goster(yardim());
  goster(ilkMetin);
  mv.activateAR();
});

mv.addEventListener('ar-status', olay => {
  if (olay.detail.status !== 'failed') return;
  if (android && YOLLAR[yol] === 'webxr') goster('Kamera açılamadı. Yeniden dokunup kamera iznine "İzin ver" de; olmazsa alttaki düğmeyi dene.'); else goster(yardim());
});
