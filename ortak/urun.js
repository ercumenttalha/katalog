const mv = document.getElementById('model');
const dugme = document.getElementById('ar');
const durum = document.getElementById('durum');
const ilkMetin = durum.textContent;
const android = /Android/i.test(navigator.userAgent);
const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const SV_YOK = '#ar-acilamadi';
let sahneGoruntuleyici = android && !/firefox/i.test(navigator.userAgent); // Google Scene Viewer

const yardim = () => {
  if (android) return 'Bu tarayıcı AR açamıyor. Sayfayı Chrome ile aç; yine olmazsa telefonunda Google Play Hizmetleri (AR) kurulu olmayabilir.';
  if (ios) return 'Bu tarayıcı AR açamıyor. Sayfayı Safari ile aç.';
  return 'AR için bu sayfayı telefonunda aç. Burada modeli döndürüp yakınlaştırabilirsin.';
};
const goster = metin => { durum.textContent = metin; };

await customElements.whenDefined('model-viewer');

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
// Android'de Google Scene Viewer kullanılır: ürünü gerçek zemine sabitler, telefonla yaklaşınca ürün de yaklaşır.
// Açılamazsa sayfa SV_YOK adresine döner; sonraki dokunuşta tarayıcının kendi AR'ı (WebXR) denenir.
const sahneGoruntuleyiciAc = () => {
  const geriDonus = new URL(location.href);
  geriDonus.hash = SV_YOK;
  const p = new URLSearchParams({
    file: new URL(mv.dataset.arModel, location.href).href, mode: 'ar_preferred', resizable: 'false', disable_occlusion: 'true',
    title: document.querySelector('h1').textContent
  });
  if (mv.arPlacement === 'wall') p.set('enable_vertical_placement', 'true');
  const a = document.createElement('a');
  a.href = `intent://arvr.google.com/scene-viewer/1.2?${p}#Intent;scheme=https;package=com.google.android.googlequicksearchbox;action=android.intent.action.VIEW;S.browser_fallback_url=${encodeURIComponent(geriDonus.href)};end;`;
  a.click();
  // Bazı tarayıcılar (uygulama içi pencereler, QR okuyucular) bağlantıyı sessizce yok sayar: sayfa hâlâ öndeyse yedeğe geç.
  let ayrildi = false;
  const ayril = () => { ayrildi = true; };
  document.addEventListener('visibilitychange', ayril, { once: true });
  addEventListener('blur', ayril, { once: true });
  setTimeout(() => {
    document.removeEventListener('visibilitychange', ayril);
    removeEventListener('blur', ayril);
    if (!ayrildi && document.visibilityState === 'visible') yedegeGec();
  }, 2500);
};
const yedegeGec = () => {
  sahneGoruntuleyici = false;
  dugme.textContent = mv.canActivateAR ? 'Diğer yolla aç' : 'Kendi odanda gör';
  goster(mv.canActivateAR ? 'AR açılmadıysa düğmeye bir kez daha bas.' : yardim());
};
const acilamadi = () => {
  if (location.hash !== SV_YOK) return;
  history.replaceState(null, '', location.pathname);
  yedegeGec();
};
addEventListener('hashchange', acilamadi);
if (mv.loaded) acilamadi(); else mv.addEventListener('load', acilamadi, { once: true });

// Tarayıcılar kamerayı yalnızca kullanıcının dokunuşuyla açar; bu yüzden düğme gerekli.
dugme.addEventListener('click', () => {
  if (sahneGoruntuleyici) { goster(ilkMetin); return sahneGoruntuleyiciAc(); }
  if (!mv.canActivateAR) return goster(yardim());
  goster(ilkMetin);
  mv.activateAR();
});

mv.addEventListener('ar-status', olay => {
  if (olay.detail.status === 'failed') goster(yardim());
});
