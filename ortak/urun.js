const mv = document.getElementById('model');
const dugme = document.getElementById('ar');
const durum = document.getElementById('durum');
const ilkMetin = durum.textContent;
const android = /Android/i.test(navigator.userAgent);
const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

const yardim = () => {
  if (android) return 'Bu tarayıcı AR açamıyor. Sayfayı Chrome ile aç; yine olmazsa telefonunda Google Play Hizmetleri (AR) kurulu olmayabilir.';
  if (ios) return 'Bu tarayıcı AR açamıyor. Sayfayı Safari ile aç.';
  return 'AR için bu sayfayı telefonunda aç. Burada modeli döndürüp yakınlaştırabilirsin.';
};
const goster = metin => { durum.textContent = metin; };

await customElements.whenDefined('model-viewer');

const hazir = () => {
  dugme.disabled = false;
  dugme.textContent = 'Kendi odanda gör';
  if (!android && !ios) goster(yardim());
};
if (mv.loaded) hazir(); else mv.addEventListener('load', hazir, { once: true });

mv.addEventListener('error', e => {
  if (e.detail?.type !== 'loadfailure') return;
  dugme.textContent = 'Model yüklenemedi';
  goster('Bağlantını kontrol edip sayfayı yenile.');
});

// Tarayıcılar kamerayı yalnızca kullanıcının dokunuşuyla açar; bu yüzden düğme gerekli.
dugme.addEventListener('click', () => {
  if (!mv.canActivateAR) return goster(yardim());
  goster(ilkMetin);
  mv.activateAR();
});

mv.addEventListener('ar-status', e => {
  if (e.detail.status === 'failed') goster(yardim());
});
