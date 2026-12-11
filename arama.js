// Akıllı arama: yalnızca bu sunucuda çalışır, dışarıya veri göndermez.
'use strict';
const fs = require('fs');

// Büyük/küçük harf ve Türkçe karakter farkı gözetilmez (egitmen = Eğitmen).
const HARF = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' };
const sade = (s) => String(s).toLocaleLowerCase('tr-TR').replace(/[çğıöşüâîû]/g, (h) => HARF[h]);
const sozcukler = (s) => sade(s).match(/[a-z0-9]+/g) || [];

// Sık geçen çekim ekleri; kök en az 4 harf kalır.
const EKLER = ['larinin', 'lerinin', 'larinda', 'lerinde', 'larina', 'lerine', 'larin', 'lerin', 'lari', 'leri', 'lar', 'ler',
  'sinin', 'inin', 'unun', 'nin', 'nun', 'inda', 'unda', 'nda', 'nde', 'dan', 'den', 'tan', 'ten', 'da', 'de', 'ta', 'te', 'si', 'su', 'in', 'un', 'yi', 'yu', 'i', 'u'];
function kok(s) {
  for (const ek of EKLER) if (s.endsWith(ek) && s.length - ek.length >= 4) return s.slice(0, -ek.length);
  return s;
}

// Birlikte aranacak karşılıklar. Her satırdaki ifadelerden biri yazılırsa hepsi aranır.
const ES = [
  ['yapay zeka', 'yapay zekâ', 'halkai'],
  ['mentor', 'mentör', 'koçluk', 'usta çırak'],
  ['rotasyon', 'görev değişimi'],
  ['oryantasyon', 'işe alıştırma', 'yeni başlayan'],
  ['sertifika', 'sertifikasyon'],
  ['ödül', 'takdir', 'teşvik'],
].map((g) => g.map(sade));

let bellek = { zaman: 0, kayitlar: [], olusturma: null };
function yukle(dosya) {
  if (!fs.existsSync(dosya)) return (bellek = { zaman: 0, kayitlar: [], olusturma: null });
  const zaman = fs.statSync(dosya).mtimeMs;
  if (zaman !== bellek.zaman) {
    const p = JSON.parse(fs.readFileSync(dosya, 'utf8'));
    bellek = { zaman, olusturma: p.olusturma, kayitlar: p.kayitlar.map((k) => {
      const b = sade(k.baslik), m = sade([k.metin, k.tema || '', k.kod || '', k.masa ? 'masa ' + k.masa : ''].join(' '));
      return { k, b, m, tum: ' ' + (b + ' ' + m).replace(/[^a-z0-9]+/g, ' ') + ' ' };
    }) };
  }
  return bellek;
}

// Paket yüklenmeden önce biçim denetimi.
function paketDenetle(p) {
  if (!p || p.surum !== 1 || !Array.isArray(p.kayitlar) || !p.kayitlar.length || p.kayitlar.length > 50000) return false;
  return p.kayitlar.every((k) => k && typeof k.kaynak === 'string' && typeof k.baslik === 'string' && typeof k.metin === 'string');
}

// Sorguyu "her biri bulunmalı" gruplarına çevirir; grup içindekilerden biri yeter.
function gruplar(q) {
  const sonuc = [];
  let kalan = sade(q).replace(/"([^"]+)"/g, (_, ifade) => { sonuc.push([' ' + sozcukler(ifade).join(' ')]); return ' '; });
  for (const g of ES) {
    const bulunan = g.find((x) => (' ' + kalan + ' ').includes(' ' + x));
    if (bulunan) { sonuc.push(g.map((x) => ' ' + x)); kalan = kalan.replace(new RegExp(bulunan + '[a-z0-9]*'), ' '); }
  }
  for (const s of sozcukler(kalan)) if (s.length > 1) sonuc.push([' ' + kok(s)]);
  return sonuc;
}

const SINIR = 60;
function ara(dosya, { q = '', kaynak = '', masa = '', yon = '', sirala = '' }) {
  const { kayitlar, olusturma } = yukle(dosya);
  const say = (alan) => [...new Set(kayitlar.map((x) => x.k[alan]).filter(Boolean))];
  const cevap = { kurulu: kayitlar.length > 0, olusturma, kayitSayisi: kayitlar.length, kaynaklar: say('kaynak'), masalar: say('masa').sort(), toplam: 0, dagilim: {}, sonuclar: [], kismi: false, vurgu: [] };
  const g = gruplar(String(q).slice(0, 200));
  if (!g.length && !kaynak && !masa && !yon) return cevap;

  const suzulen = kayitlar.filter(({ k }) => (!masa || k.masa === masa) && (!yon || k.yon === yon));
  const puanla = (x) => {
    let eslesen = 0, puan = 0;
    for (const grup of g) {
      const t = grup.find((s) => x.tum.includes(s));
      if (!t) continue;
      eslesen++;
      puan += Math.min(5, x.tum.split(t).length - 1) + (x.b.includes(t.trim()) ? 5 : 0);
    }
    return { k: x.k, eslesen, puan };
  };
  let bulunan = suzulen.map(puanla).filter((x) => x.eslesen === g.length);
  // Hepsini birden içeren yoksa, en çok sözcüğü içerenler gösterilir.
  if (!bulunan.length && g.length > 1) {
    const hepsi = suzulen.map(puanla).filter((x) => x.eslesen);
    const en = Math.max(0, ...hepsi.map((x) => x.eslesen));
    bulunan = hepsi.filter((x) => x.eslesen === en);
    cevap.kismi = bulunan.length > 0;
  }
  for (const x of bulunan) cevap.dagilim[x.k.kaynak] = (cevap.dagilim[x.k.kaynak] || 0) + 1;
  bulunan = bulunan.filter((x) => !kaynak || x.k.kaynak === kaynak);
  const oy = (x) => x.k.oy || 0;
  const ONCE = ['Öneri (28)', 'Bulgu (oylama)', 'Çalıştay raporu', 'Bildirge', 'Bireysel fikir', 'Post-it (fotoğraf)', 'Fikir formu'];
  bulunan.sort(sirala === 'oy' ? (a, b) => oy(b) - oy(a) || b.puan - a.puan
    : (a, b) => b.puan - a.puan || ONCE.indexOf(a.k.kaynak) - ONCE.indexOf(b.k.kaynak) || oy(b) - oy(a));
  cevap.toplam = bulunan.length;
  cevap.sonuclar = bulunan.slice(0, SINIR).map((x) => x.k);
  cevap.vurgu = g.flat().map((s) => s.trim());
  return cevap;
}

module.exports = { ara, paketDenetle };
