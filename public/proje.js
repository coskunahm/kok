'use strict';
const al = (id) => document.getElementById(id);
function el(etiket, sinif, metin, ...cocuk) {
  const e = document.createElement(etiket);
  if (sinif) e.className = sinif;
  if (metin) e.textContent = metin;
  e.append(...cocuk.filter(Boolean));
  return e;
}
const gun = (t) => new Date(t + 'T12:00:00').toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });

(async () => {
  const v = await (await fetch('api/vitrin')).json();
  al('slogan').textContent = v.metin.slogan;
  al('giris').textContent = v.metin.giris;
  al('soru').textContent = v.metin.soru;
  al('amacMetni').textContent = v.metin.amac;
  al('iletisim').textContent = v.metin.iletisim;

  const t = new Date().toLocaleDateString('sv-SE');
  v.fazlar.forEach((f, i) => {
    const etkin = f.bas <= t && t <= f.bit;
    if (etkin) al('simdi').textContent = `Şu an: Faz ${i + 1} · ${f.ad}. ${f.ozet}`;
    const adimlar = el('ul');
    adimlar.append(...f.adimlar.split('\n').filter(Boolean).map((a) => el('li', '', a)));
    al('fazlar').append(el('article', 'faz' + (etkin ? ' etkin' : ''), '',
      el('span', 'rozet', etkin ? 'Şu an buradayız' : t > f.bit ? 'Tamamlandı' : f.donem),
      el('h3', '', `${i + 1}. ${f.ad}`), el('p', '', f.ozet), adimlar));
  });
  al('haberler').append(...(v.faaliyetler.length
    ? v.faaliyetler.map((h) => el('article', 'haber', '', el('time', '', gun(h.tarih)), el('div', '', '', el('h3', '', h.baslik), el('p', '', h.metin))))
    : [el('p', '', 'Henüz yayınlanmış bir haber yok.')]));
  al('sorular').append(...v.sss.map((s) => el('details', '', '', el('summary', '', s.soru), el('p', '', s.cevap))));
})().catch(() => { al('slogan').textContent = 'Sayfa şu anda yüklenemedi.'; });
