// KÖK Proje Portalı (yerel prototip). Bağımlılık yok; yalnızca Node.js 20+.
// Yalnızca 127.0.0.1 üzerinde dinler: ağdaki başka cihazlar erişemez.
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { ornekVeri } = require('./ornek');
const { vitrinVerisi } = require('./vitrin');
const { katilim } = require('./lime');
const { ara, paketDenetle } = require('./arama');

const PORT = Number(process.env.PORT || 4100);
// Yayın ayarları (varsayılanlar yerel kullanım içindir; sunucuda ortam değişkeniyle açılır).
const HOST = process.env.HOST || '127.0.0.1';
const IZINLI = (process.env.ALLOWED_HOSTS || 'localhost,127.0.0.1').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
const GUVENLI = process.env.SECURE_COOKIE === '1';
const PROXY = process.env.TRUST_PROXY === '1';
const DATA = path.resolve(process.env.DATA_DIR || path.join(__dirname, 'data'));
const DOSYA = path.join(DATA, 'belgeler');
const STATE = path.join(DATA, 'state.json');
const LOG = path.join(DATA, 'erisim.log');
const OTURUM_MS = 8 * 3600 * 1000;
const MAX_BELGE = 20 * 1024 * 1024;
const ARAMA = path.join(DATA, 'arama.json'); // akıllı arama verisi (yalnız adminler)
const MAX_PAKET = 8 * 1024 * 1024;
// Alt adreste yayın (ör. BASE_PATH=/proje). Boş bırakılırsa kökten çalışır.
const TABAN = (process.env.BASE_PATH || '').replace(/\/+$/, '');
const COOKIE_YOLU = TABAN || '/';

fs.mkdirSync(DOSYA, { recursive: true, mode: 0o700 });

const ozet = (s) => crypto.createHash('sha256').update(s).digest('hex');
const yeniNo = () => crypto.randomBytes(6).toString('hex');
const ALFABE = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const parca = () => Array.from({ length: 4 }, () => ALFABE[crypto.randomInt(ALFABE.length)]).join('');
const yeniKimlik = () => `KOK-${parca()}-${parca()}-${parca()}`;
const kimlikOzeti = (k) => ozet(String(k).toUpperCase().replace(/[^A-Z0-9]/g, ''));

let S;
function kaydet() {
  fs.writeFileSync(STATE + '.tmp', JSON.stringify(S, null, 1), { mode: 0o600 });
  fs.renameSync(STATE + '.tmp', STATE);
}
if (fs.existsSync(STATE)) {
  S = JSON.parse(fs.readFileSync(STATE, 'utf8'));
} else {
  const girisler = [];
  S = ornekVeri((uye) => {
    const kimlik = yeniKimlik();
    girisler.push(`${kimlik}   ${uye.rol === 'admin' ? 'Proje admini' : 'Çekirdek ekip'}   ${uye.ad}`);
    return kimlikOzeti(kimlik);
  });
  kaydet();
  fs.writeFileSync(path.join(DATA, 'ilk_girisler.txt'), girisler.join('\n') + '\n', { mode: 0o600 });
}

// Giriş ID'lerini dağıtım ayarından yenile (yalnızca SHA-256 özetleri). Aynı ayar bir kez uygulanır;
// sonradan portaldan yapılan ID değişiklikleri korunur.
const ID_AYARI = { admin: process.env.ID_OZET_ADMIN, ekip: process.env.ID_OZET_EKIP };
const ID_SURUMU = ozet(`${ID_AYARI.admin || ''}|${ID_AYARI.ekip || ''}`);
if ((ID_AYARI.admin || ID_AYARI.ekip) && S.idSurumu !== ID_SURUMU) {
  for (const [rol, h] of Object.entries(ID_AYARI)) {
    const u = h && S.uyeler.find((x) => x.rol === rol);
    if (u) Object.assign(u, { kimlik: h, aktif: true });
  }
  S.idSurumu = ID_SURUMU;
  kaydet();
}

// Tanıtım sayfası sonradan eklendi: var olan veriye dokunmadan eksik bölümleri tamamla.
if (!S.vitrin) { Object.assign(S, vitrinVerisi()); kaydet(); }

function logla(kim, olay, ayrinti = '') {
  const satir = { zaman: new Date().toISOString(), kim, olay, ayrinti };
  fs.appendFileSync(LOG, JSON.stringify(satir) + '\n', { mode: 0o600 });
}
function loglar() {
  if (!fs.existsSync(LOG)) return [];
  return fs.readFileSync(LOG, 'utf8').trim().split('\n').slice(-300).reverse().map((s) => JSON.parse(s));
}

// ---- Alan tanımları: admin'in yönettiği kayıtlar ve doğrulama ----
const METIN = (max = 200, zorunlu = true) => ({ tip: 'metin', max, zorunlu });
const TARIH = { tip: 'tarih', zorunlu: true };
const SAYI = { tip: 'sayi', zorunlu: true };
const SECIM = (...secenek) => ({ tip: 'secim', secenek, zorunlu: true });
const DURUM = SECIM('Bekliyor', 'Sürüyor', 'Tamamlandı');
const SEMA = {
  fazlar: { ad: METIN(120), bas: TARIH, bit: TARIH, aciklama: METIN(600, false) },
  isler: { fazId: { tip: 'faz', zorunlu: true }, ad: METIN(160), bas: TARIH, bit: TARIH, durum: DURUM },
  toplantilar: { baslik: METIN(160), tarih: TARIH, saat: METIN(20, false), yer: METIN(120, false), katilimcilar: { tip: 'uyeler' } },
  gorevler: { baslik: METIN(200), sorumlu: { tip: 'uye', zorunlu: true }, termin: TARIH, durum: DURUM },
  duyurular: { baslik: METIN(160), metin: METIN(1000), tarih: TARIH, kitle: SECIM('ekip', 'admin') },
  riskler: { baslik: METIN(200), duzey: SECIM('Düşük', 'Orta', 'Yüksek'), onlem: METIN(600, false) },
  faaliyetler: { baslik: METIN(160), tarih: TARIH, metin: METIN(1000), yayinda: SECIM('Hayır', 'Evet') },
  sss: { soru: METIN(200), cevap: METIN(1000), sira: SAYI, yayinda: SECIM('Hayır', 'Evet') },
  vitrinFazlari: { ad: METIN(80), donem: METIN(40), bas: TARIH, bit: TARIH, ozet: METIN(400), adimlar: METIN(600) },
  vitrin: { slogan: METIN(160), giris: METIN(800), soru: METIN(200), amac: METIN(1500), iletisim: METIN(160, false) },
  hakedis: { fazId: { tip: 'faz', zorunlu: true }, planlanan: SAYI, harcanan: SAYI, durum: SECIM('Başlamadı', 'Hazırlanıyor', 'Onayda', 'Ödendi') },
};

class Hata extends Error { constructor(kod, mesaj) { super(mesaj); this.kod = kod; } }

function dogrula(kol, g) {
  const cikti = {};
  for (const [alan, k] of Object.entries(SEMA[kol])) {
    let v = g[alan];
    if (k.tip === 'uyeler') {
      v = Array.isArray(v) ? v.filter((id) => S.uyeler.some((u) => u.no === id)) : [];
    } else {
      v = String(v ?? '').trim();
      if (!v && k.zorunlu) throw new Hata(400, `"${alan}" boş olamaz.`);
      if (k.tip === 'metin' && v.length > k.max) throw new Hata(400, `"${alan}" en çok ${k.max} karakter olabilir.`);
      if (k.tip === 'tarih' && v && !/^\d{4}-\d{2}-\d{2}$/.test(v)) throw new Hata(400, 'Tarih geçersiz.');
      if (k.tip === 'secim' && !k.secenek.includes(v)) throw new Hata(400, `"${alan}" geçersiz.`);
      if (k.tip === 'faz' && !S.fazlar.some((f) => f.no === v)) throw new Hata(400, 'Faz bulunamadı.');
      if (k.tip === 'uye' && !S.uyeler.some((u) => u.no === v)) throw new Hata(400, 'Üye bulunamadı.');
      if (k.tip === 'sayi') { v = Number(v); if (!Number.isFinite(v) || v < 0) throw new Hata(400, `"${alan}" sayı olmalı.`); }
    }
    cikti[alan] = v;
  }
  if (cikti.bas && cikti.bit && cikti.bit < cikti.bas) throw new Hata(400, 'Bitiş tarihi başlangıçtan önce olamaz.');
  return cikti;
}

// Girişsiz tanıtım sayfasının alabildiği tek veri. İç portal kayıtları buraya eklenmez.
function vitrinGorunumu() {
  const yayinda = (l) => l.filter((x) => x.yayinda === 'Evet').map(({ no, yayinda: _, ...x }) => x);
  return {
    metin: S.vitrin,
    fazlar: [...S.vitrinFazlari].sort((a, b) => a.bas.localeCompare(b.bas)).map(({ no, ...x }) => x),
    faaliyetler: yayinda(S.faaliyetler).sort((a, b) => b.tarih.localeCompare(a.tarih)),
    sss: yayinda(S.sss).sort((a, b) => a.sira - b.sira),
  };
}

const uyeGorunumu = (u) => ({ no: u.no, ad: u.ad, rol: u.rol, gorev: u.gorev });

// Her rol yalnızca burada döndürülen veriyi alır. Gizleme arayüzde değil, burada yapılır.
function gorunum(ben) {
  const admin = ben.rol === 'admin';
  const adBul = (no) => S.uyeler.find((u) => u.no === no)?.ad || '—';
  const v = {
    ben: uyeGorunumu(ben),
    fazlar: S.fazlar,
    isler: S.isler,
    toplantilar: S.toplantilar.map((t) => ({ ...t, katilimciAdlari: t.katilimcilar.map(adBul) })),
    gorevler: S.gorevler.filter((g) => admin || g.sorumlu === ben.no).map((g) => ({ ...g, sorumluAdi: adBul(g.sorumlu) })),
    duyurular: S.duyurular.filter((d) => admin || d.kitle === 'ekip'),
    belgeler: S.belgeler.filter((b) => admin || b.kitle === 'ekip').map(({ yol, ...b }) => b),
    ekip: S.uyeler.filter((u) => u.aktif).map(uyeGorunumu),
  };
  if (admin) {
    v.riskler = S.riskler;
    v.hakedis = S.hakedis;
    v.uyeler = S.uyeler.map(({ kimlik, ...u }) => u);
    v.loglar = loglar().map((l) => ({ ...l, kimAdi: S.uyeler.find((u) => u.no === l.kim)?.ad || l.kim }));
    v.sema = SEMA;
    Object.assign(v, { vitrin: S.vitrin, vitrinFazlari: S.vitrinFazlari, faaliyetler: S.faaliyetler, sss: S.sss });
  }
  return v;
}

// LimeSurvey ayarı yalnızca bu dosyada durur; arayüze gönderilmez. Sonuç 30 sn bellekte tutulur.
let katilimOnbellek = { son: 0, soz: null };
function katilimGetir() {
  const dosya = path.join(DATA, 'lime.json');
  if (!fs.existsSync(dosya)) return Promise.resolve({ kurulu: false });
  if (Date.now() - katilimOnbellek.son > 30000) {
    katilimOnbellek = { son: Date.now(), soz: (async () => {
      try {
        const veri = await katilim(JSON.parse(fs.readFileSync(dosya, 'utf8')));
        return { kurulu: true, zaman: new Date().toISOString(), ...veri };
      } catch (e) {
        return { kurulu: true, hata: e instanceof SyntaxError ? 'lime.json okunamadı (biçim hatası).' : e.message };
      }
    })() };
  }
  return katilimOnbellek.soz;
}

// ---- Oturum ve giriş sınırı (bellekte) ----
const oturumlar = new Map();
const denemeler = new Map(); // IP başına hatalı giriş zamanları
let genelDeneme = [];
function ipAl(req) {
  if (PROXY) {
    const cf = req.headers['cf-connecting-ip'];
    if (cf) return String(cf).trim();
    const xf = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
    if (xf) return xf;
  }
  return req.socket.remoteAddress || '?';
}
function oturum(req) {
  const m = /(?:^|;\s*)kok=([a-f0-9]{64})/.exec(req.headers.cookie || '');
  const o = m && oturumlar.get(m[1]);
  if (!o || o.son < Date.now()) return null;
  const uye = S.uyeler.find((u) => u.no === o.no && u.aktif);
  return uye ? { uye, jeton: m[1] } : null;
}
const oturumKapat = (no) => { for (const [j, o] of oturumlar) if (o.no === no) oturumlar.delete(j); };

const BASLIK = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Cache-Control': 'no-store',
  'Content-Security-Policy': "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
  ...(GUVENLI ? { 'Strict-Transport-Security': 'max-age=31536000' } : {}),
};
function yanit(res, kod, veri, ek = {}) {
  res.writeHead(kod, { ...BASLIK, 'Content-Type': 'application/json; charset=utf-8', ...ek });
  res.end(JSON.stringify(veri));
}
function govde(req, sinir) {
  return new Promise((coz, red) => {
    let boy = 0; const p = [];
    req.on('data', (c) => { boy += c.length; if (boy > sinir) { red(new Hata(413, 'Dosya çok büyük.')); req.destroy(); } else p.push(c); });
    req.on('end', () => {
      try { coz(JSON.parse(Buffer.concat(p).toString('utf8') || '{}') || {}); } catch { red(new Hata(400, 'Geçersiz istek.')); }
    });
  });
}

const STATIK = { '/': ['index.html', 'text/html'], '/app.js': ['app.js', 'text/javascript'], '/style.css': ['style.css', 'text/css'],
  '/tanitim': ['proje.html', 'text/html'], '/proje': ['proje.html', 'text/html'], '/proje.js': ['proje.js', 'text/javascript'], '/proje.css': ['proje.css', 'text/css'],
  '/kok-logo.png': ['kok-logo.png', 'image/png'],
  '/kok-logo-disi.png': ['kok-logo-disi.png', 'image/png'], '/kok-logo-erkek.png': ['kok-logo-erkek.png', 'image/png'] };

for (const n of ['acilis', 'grup', 'oylama', 'postit', 'yoneticiler']) STATIK['/foto/' + n + '.jpg'] = ['foto/' + n + '.jpg', 'image/jpeg'];

async function isle(req, res) {
  const host = (req.headers.host || '').split(':')[0];
  if (!IZINLI.includes(host.toLowerCase())) throw new Hata(403, 'Bu adresten erişim yok.');
  let url = new URL(req.url, 'http://localhost').pathname;
  if (TABAN) {
    // Kök adres ve sondaki eğik çizgisi olmayan alt adres, portala yönlendirilir.
    if (url === '/' || url === TABAN) { res.writeHead(302, { ...BASLIK, Location: TABAN + '/' }); return res.end(); }
    if (!url.startsWith(TABAN + '/')) throw new Hata(404, 'Bulunamadı.');
    url = url.slice(TABAN.length);
  }

  if (req.method === 'GET' && STATIK[url]) {
    const [ad, tip] = STATIK[url];
    res.writeHead(200, { ...BASLIK, 'Content-Type': tip.startsWith('text/') ? tip + '; charset=utf-8' : tip });
    return res.end(fs.readFileSync(path.join(__dirname, 'public', ad)));
  }
  if (!url.startsWith('/api/')) throw new Hata(404, 'Bulunamadı.');
  // Başka sitelerden gönderilen istekleri engelle.
  if (req.method !== 'GET' && req.headers['x-kok'] !== '1') throw new Hata(403, 'İstek reddedildi.');

  if (url === '/api/vitrin' && req.method === 'GET') return yanit(res, 200, vitrinGorunumu());

  if (url === '/api/giris' && req.method === 'POST') {
    const simdi = Date.now(); const ip = ipAl(req);
    genelDeneme = genelDeneme.filter((z) => z > simdi - 600000);
    const benimki = (denemeler.get(ip) || []).filter((z) => z > simdi - 600000);
    denemeler.set(ip, benimki);
    if (benimki.length >= 8 || genelDeneme.length >= 300) throw new Hata(429, 'Çok fazla hatalı deneme. 10 dakika sonra tekrar deneyin.');
    const { kimlik } = await govde(req, 2000);
    const h = kimlikOzeti(kimlik || '');
    const uye = S.uyeler.find((u) => u.aktif && u.kimlik === h);
    if (!uye) { benimki.push(simdi); denemeler.set(ip, benimki); genelDeneme.push(simdi); logla('—', 'hatalı giriş', ip); throw new Hata(401, 'ID tanınmadı.'); }
    const jeton = crypto.randomBytes(32).toString('hex');
    oturumlar.set(jeton, { no: uye.no, son: simdi + OTURUM_MS });
    uye.sonGiris = new Date().toISOString(); kaydet(); logla(uye.no, 'giriş');
    return yanit(res, 200, { tamam: true }, { 'Set-Cookie': `kok=${jeton}; HttpOnly; SameSite=Strict; Path=${COOKIE_YOLU}; Max-Age=${OTURUM_MS / 1000}${GUVENLI ? '; Secure' : ''}` });
  }

  const o = oturum(req);
  if (!o) throw new Hata(401, 'Giriş yapın.');
  const ben = o.uye;

  if (url === '/api/cikis' && req.method === 'POST') {
    oturumlar.delete(o.jeton); logla(ben.no, 'çıkış');
    return yanit(res, 200, { tamam: true }, { 'Set-Cookie': `kok=; Path=${COOKIE_YOLU}; Max-Age=0${GUVENLI ? '; Secure' : ''}` });
  }
  if (url === '/api/veri' && req.method === 'GET') return yanit(res, 200, gorunum(ben));

  let m;
  if ((m = /^\/api\/belge\/([a-f0-9]{12})$/.exec(url)) && req.method === 'GET') {
    const b = S.belgeler.find((x) => x.no === m[1]);
    // Yetkisiz kişiye belgenin varlığı da belli edilmez.
    if (!b || (b.kitle === 'admin' && ben.rol !== 'admin')) throw new Hata(404, 'Belge bulunamadı.');
    const icerik = fs.readFileSync(path.join(DOSYA, b.yol));
    logla(ben.no, 'belge indirdi', b.ad);
    res.writeHead(200, { ...BASLIK, 'Content-Type': 'application/octet-stream', 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(b.dosyaAdi)}` });
    return res.end(icerik);
  }
  // Çekirdek ekibin yazabildiği tek şey: kendi görevinin durumu.
  if ((m = /^\/api\/gorev\/([a-f0-9]{12})\/durum$/.exec(url)) && req.method === 'POST') {
    const g = S.gorevler.find((x) => x.no === m[1]);
    if (!g || (ben.rol !== 'admin' && g.sorumlu !== ben.no)) throw new Hata(404, 'Görev bulunamadı.');
    const { durum } = await govde(req, 2000);
    if (!DURUM.secenek.includes(durum)) throw new Hata(400, 'Durum geçersiz.');
    g.durum = durum; kaydet(); logla(ben.no, 'görev durumu', `${g.baslik}: ${durum}`);
    return yanit(res, 200, { tamam: true });
  }

  if (!url.startsWith('/api/admin/')) throw new Hata(404, 'Bulunamadı.');
  if (ben.rol !== 'admin') { logla(ben.no, 'yetkisiz istek', url); throw new Hata(403, 'Bu işlem için yetkiniz yok.'); }
  const [kol, no, eylem] = url.slice('/api/admin/'.length).split('/');

  if (kol === 'uyeler') {
    if (req.method === 'POST' && !no) {
      const g = await govde(req, 5000);
      const ad = String(g.ad || '').trim().slice(0, 80);
      if (!ad || !['admin', 'ekip'].includes(g.rol)) throw new Hata(400, 'Ad ve rol gerekli.');
      const kimlik = yeniKimlik();
      S.uyeler.push({ no: yeniNo(), ad, rol: g.rol, gorev: String(g.gorev || '').slice(0, 120), kimlik: kimlikOzeti(kimlik), aktif: true, sonGiris: null });
      kaydet(); logla(ben.no, 'üye ekledi', ad);
      return yanit(res, 200, { kimlik });
    }
    const u = S.uyeler.find((x) => x.no === no);
    if (!u || req.method !== 'POST') throw new Hata(404, 'Üye bulunamadı.');
    if (eylem === 'yeni-id') {
      const kimlik = yeniKimlik(); u.kimlik = kimlikOzeti(kimlik); oturumKapat(u.no);
      kaydet(); logla(ben.no, 'yeni ID verdi', u.ad);
      return yanit(res, 200, { kimlik, kendi: u.no === ben.no });
    }
    if (eylem === 'aktiflik') {
      if (u.no === ben.no) throw new Hata(400, 'Kendi erişiminizi kapatamazsınız.');
      u.aktif = !u.aktif; if (!u.aktif) oturumKapat(u.no);
      kaydet(); logla(ben.no, u.aktif ? 'erişim açtı' : 'erişim kapattı', u.ad);
      return yanit(res, 200, { tamam: true });
    }
    throw new Hata(404, 'Bulunamadı.');
  }

  if (kol === 'belgeler') {
    if (req.method === 'POST' && !no) {
      const g = await govde(req, MAX_BELGE * 1.4);
      const ad = String(g.ad || '').trim().slice(0, 160);
      const dosyaAdi = path.basename(String(g.dosyaAdi || '')).slice(0, 160);
      const icerik = Buffer.from(String(g.icerik || ''), 'base64');
      if (!ad || !dosyaAdi || !icerik.length || !['ekip', 'admin'].includes(g.kitle)) throw new Hata(400, 'Ad, dosya ve görünürlük gerekli.');
      if (icerik.length > MAX_BELGE) throw new Hata(413, 'Dosya 20 MB sınırını aşıyor.');
      const bno = yeniNo();
      fs.writeFileSync(path.join(DOSYA, bno), icerik, { mode: 0o600 });
      S.belgeler.push({ no: bno, yol: bno, ad, dosyaAdi, aciklama: String(g.aciklama || '').slice(0, 300), kitle: g.kitle, boyut: icerik.length, tarih: new Date().toISOString().slice(0, 10) });
      kaydet(); logla(ben.no, 'belge yükledi', `${ad} (${g.kitle})`);
      return yanit(res, 200, { tamam: true });
    }
    const i = S.belgeler.findIndex((x) => x.no === no);
    if (i < 0 || req.method !== 'DELETE') throw new Hata(404, 'Belge bulunamadı.');
    const [b] = S.belgeler.splice(i, 1);
    fs.rmSync(path.join(DOSYA, b.yol), { force: true });
    kaydet(); logla(ben.no, 'belge sildi', b.ad);
    return yanit(res, 200, { tamam: true });
  }

  // Akıllı arama: bu yolların tamamı yukarıdaki admin denetiminin arkasındadır.
  if (kol === 'arama' && !no) {
    if (req.method === 'GET') {
      const p = new URL(req.url, 'http://localhost').searchParams;
      return yanit(res, 200, ara(ARAMA, Object.fromEntries(p)));
    }
    if (req.method === 'POST') {
      const g = await govde(req, MAX_PAKET);
      if (!paketDenetle(g)) throw new Hata(400, 'Dosya arama paketi biçiminde değil.');
      fs.writeFileSync(ARAMA + '.tmp', JSON.stringify(g), { mode: 0o600 });
      fs.renameSync(ARAMA + '.tmp', ARAMA);
      logla(ben.no, 'arama verisi yükledi', `${g.kayitlar.length} kayıt`);
      return yanit(res, 200, { tamam: true, kayit: g.kayitlar.length });
    }
    if (req.method === 'DELETE') {
      fs.rmSync(ARAMA, { force: true }); logla(ben.no, 'arama verisini sildi');
      return yanit(res, 200, { tamam: true });
    }
    throw new Hata(404, 'Bulunamadı.');
  }

  if (kol === 'katilim' && req.method === 'GET' && !no) return yanit(res, 200, await katilimGetir());

  if (kol === 'vitrin') {
    if (req.method !== 'PUT' || no) throw new Hata(404, 'Bulunamadı.');
    S.vitrin = dogrula('vitrin', await govde(req, 20000));
    kaydet(); logla(ben.no, 'güncelledi', 'tanıtım metinleri');
    return yanit(res, 200, { tamam: true });
  }
  if (!Object.hasOwn(SEMA, kol)) throw new Hata(404, 'Bulunamadı.');
  const liste = S[kol];
  if (req.method === 'POST' && !no) {
    liste.push({ no: yeniNo(), ...dogrula(kol, await govde(req, 10000)) });
  } else {
    const i = liste.findIndex((x) => x.no === no);
    if (i < 0) throw new Hata(404, 'Kayıt bulunamadı.');
    if (req.method === 'PUT') liste[i] = { no, ...dogrula(kol, await govde(req, 10000)) };
    else if (req.method === 'DELETE') {
      if (kol === 'fazlar' && [...S.isler, ...S.hakedis].some((x) => x.fazId === no)) throw new Hata(400, 'Bu faza bağlı iş veya hakediş kaydı var.');
      liste.splice(i, 1);
    } else throw new Hata(404, 'Bulunamadı.');
  }
  kaydet(); logla(ben.no, `${req.method === 'DELETE' ? 'sildi' : req.method === 'PUT' ? 'güncelledi' : 'ekledi'}`, kol);
  return yanit(res, 200, { tamam: true });
}

http.createServer((req, res) => {
  isle(req, res).catch((e) => {
    if (!e.kod) console.error(e);
    if (!res.headersSent && !res.destroyed) yanit(res, e.kod || 500, { hata: e.kod ? e.message : 'Sunucu hatası.' });
  });
}).listen(PORT, HOST, () => {
  console.log(`KÖK Proje Portalı: ${HOST}:${PORT} (izinli adresler: ${IZINLI.join(', ')})`);
  console.log(`İlk giriş ID'leri: ${path.join(DATA, 'ilk_girisler.txt')}`);
});
