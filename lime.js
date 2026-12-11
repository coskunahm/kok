// LimeSurvey RemoteControl (JSON-RPC) üzerinden katılım SAYILARI. Yanıt içeriği okunmaz;
// ad, e-posta ve erişim kodu bu modülün dışına çıkmaz.
'use strict';
const KUCUK_GRUP = 5;

async function cagir(url, method, params) {
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ method, params, id: 1 }), signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`LimeSurvey yanıtı: HTTP ${r.status}`);
  let j;
  try { j = await r.json(); } catch { throw new Error('LimeSurvey JSON yanıtı vermedi. JSON-RPC arayüzü açık mı?'); }
  if (j.error) throw new Error('LimeSurvey: ' + (typeof j.error === 'string' ? j.error : j.error.message || 'hata'));
  return j.result;
}

async function katilim(a) {
  const adres = new URL(a.url);
  if (adres.protocol !== 'https:' && !['127.0.0.1', 'localhost'].includes(adres.hostname)) throw new Error('LimeSurvey adresi https olmalı.');
  const anahtar = await cagir(a.url, 'get_session_key', [a.kullanici, a.sifre]);
  if (typeof anahtar !== 'string') throw new Error('LimeSurvey girişi başarısız: ' + (anahtar?.status || ''));
  try {
    const anket = Number(a.anketNo);
    const o = await cagir(a.url, 'get_summary', [anahtar, anket, 'all']);
    if (o?.completed_responses === undefined && o?.token_count === undefined) throw new Error('Özet alınamadı: ' + (o?.status || ''));
    const sayi = (x) => Number(x) || 0;
    const sonuc = {
      davetli: sayi(o.token_count),
      tamamlayan: sayi(o.token_completed),
      yarim: sayi(o.incomplete_responses),
      gruplar: [],
      grupAdi: a.kirilimAdi || 'Grup',
    };
    if (/^attribute_\d+$/.test(a.kirilim || '')) {
      const g = new Map();
      for (let bas = 0; bas < 100000; bas += 500) {
        const l = await cagir(a.url, 'list_participants', [anahtar, anket, bas, 500, false, ['completed', a.kirilim]]);
        if (!Array.isArray(l)) break;
        for (const k of l) {
          const ad = String(k[a.kirilim] || 'Belirtilmemiş');
          const s = g.get(ad) || { ad, davetli: 0, tamamlayan: 0 };
          s.davetli++;
          if (k.completed && k.completed !== 'N') s.tamamlayan++;
          g.set(ad, s);
        }
        if (l.length < 500) break;
      }
      sonuc.gruplar = gizle([...g.values()]);
    }
    return sonuc;
  } finally {
    await cagir(a.url, 'release_session_key', [anahtar]).catch(() => {});
  }
}

// Küçük gruplarda tamamlama sayısı kimin doldurduğunu açık edebilir: birleştirilir.
// Birleşik grup da küçük kalırsa (ya da toplamdan geri hesaplanabilecekse) en küçük büyük grup da eklenir.
function gizle(gruplar) {
  const buyuk = gruplar.filter((g) => g.davetli >= KUCUK_GRUP).sort((a, b) => b.davetli - a.davetli);
  const kucuk = gruplar.filter((g) => g.davetli < KUCUK_GRUP);
  if (!kucuk.length) return buyuk;
  const diger = { ad: 'Diğer (küçük gruplar)', davetli: 0, tamamlayan: 0 };
  const kat = (g) => { diger.davetli += g.davetli; diger.tamamlayan += g.tamamlayan; };
  kucuk.forEach(kat);
  while (diger.davetli < KUCUK_GRUP && buyuk.length) kat(buyuk.pop());
  return [...buyuk, diger];
}

module.exports = { katilim, gizle };
