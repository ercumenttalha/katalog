// model-viewer'ın tarayıcı içi AR'ı zemini yalnızca ilk karede ölçer: ölçüm yanlışsa ürün gerçek zeminin altında ya da
// üstünde kalır ve yaklaştıkça uzaklaşıyormuş gibi kayar. Burada zemin kararlı ölçülene kadar beklenir, ürün o noktaya
// konur ve telefonun izlediği bir çapaya (XRAnchor) bağlanır; ölçüm düzeldikçe ürün de yerine oturur.
const KARARLI = 10; // ardışık ölçüm sayısı
const SAPMA = 0.025; // ölçümler arası izin verilen yükseklik farkı (m)
const BEKLEME = 12000; // zemin bulunamazsa ürünü tahmini zemine koyma süresi (ms)

export function zemineSabitle(mv) {
  const ar = bul(mv);
  if (!ar?.moveToFloor || !navigator.xr) return false;
  const iste = navigator.xr.requestSession.bind(navigator.xr);
  navigator.xr.requestSession = (tur, sec = {}) => iste(tur, { ...sec, optionalFeatures: [...new Set([...(sec.optionalFeatures ?? []), 'anchors'])] });

  const asil = ar.moveToFloor.bind(ar);
  let d = null; // bu oturumun durumu
  ar.moveToFloor = kare => {
    if (ar.xrMode !== 'screen-space' || ar.placeOnWall) return asil(kare);
    const sahne = ar.presentedScene, pivot = sahne.scenePivot, uzay = ar.threeRenderer.xr.getReferenceSpace();
    if (d?.oturum !== kare.session) {
      d = { oturum: kare.session, basla: performance.now(), y: [], kondu: false, tahmini: false, capa: null, son: null };
      pivot.visible = false;
      kare.session.addEventListener('end', () => { pivot.visible = true; }, { once: true });
    }
    if (d.capa) { // çapa oynadıysa ürün de aynı miktarda oynar
      const p = kare.getPose(d.capa.anchorSpace, uzay)?.transform.position;
      if (p) {
        if (d.son && !ar.isTranslating) { ar.goalPosition.x += p.x - d.son.x; ar.goalPosition.y += p.y - d.son.y; ar.goalPosition.z += p.z - d.son.z; }
        d.son = { x: p.x, y: p.y, z: p.z };
      }
    }
    if (d.kondu && !d.tahmini) return;
    const kaynak = ar.initialHitSource;
    const isabet = kaynak && kare.getHitTestResults(kaynak).find(h => h.getPose(uzay)?.transform.matrix[5] > 0.9);
    if (isabet) {
      const n = isabet.getPose(uzay).transform.position;
      if (d.y.length && Math.abs(d.y.at(-1) - n.y) > SAPMA) d.y = [];
      d.y.push(n.y);
      if (d.y.length < KARARLI) return;
      yerlestir(n);
      d.kondu = true;
      d.tahmini = false;
      const oturum = d.oturum;
      isabet.createAnchor?.().then(c => { if (d.oturum === oturum) d.capa = c; }, () => {});
    } else if (!d.kondu && performance.now() - d.basla > BEKLEME) { // karanlık ya da düz renkli zemin: yine de göster
      const k = sahne.getCamera().position;
      yerlestir({ x: k.x, y: k.y - 1.35, z: k.z });
      d.kondu = d.tahmini = true;
    }
  };
  function yerlestir(n) {
    const sahne = ar.presentedScene, kam = sahne.getCamera(), pivot = sahne.scenePivot, e = kam.matrixWorld.elements;
    const [g, , derin] = mv.dataset.olcu.split(' ').map(Number), enAz = Math.hypot(g, derin) / 2 + 0.7;
    let x = n.x - kam.position.x, z = n.z - kam.position.z, u = Math.hypot(x, z);
    if (u < 0.05) { x = -e[8]; z = -e[10]; u = Math.hypot(x, z) || 1; }
    const uzak = Math.min(Math.max(u, enAz), Math.max(4, enAz));
    ar.goalPosition.set(kam.position.x + x / u * uzak, n.y, kam.position.z + z / u * uzak);
    if (!d.tahmini) pivot.position.copy(ar.goalPosition).setY(n.y + 0.12); // hafifçe yere iner
    pivot.visible = true;
    ar.placementBox.show = true;
    ar.dispatchEvent({ type: 'status', status: 'object-placed' });
  }
  return true;
}
function bul(mv) {
  for (let o = mv; o && o !== HTMLElement.prototype; o = Object.getPrototypeOf(o)) {
    const s = Object.getOwnPropertySymbols(o).find(x => x.description === 'renderer');
    if (s) return mv[s]?.arRenderer;
  }
}
