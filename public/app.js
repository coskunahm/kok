'use strict';
// Tüm metinler textContent ile yazılır; veri HTML olarak yorumlanmaz.
const kok = document.getElementById('uygulama');
let V = null;
let sekme = 'genel';

function el(etiket, ozellik = {}, ...cocuk) {
  const e = document.createElement(etiket);
  for (const [k, v] of Object.entries(ozellik)) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...cocuk.flat().filter((c) => c != null && c !== false));
  return e;
}
async function api(yol, yontem = 'GET', veri) {
  const r = await fetch('api/' + yol, { method: yontem, headers: { 'Content-Type': 'application/json', 'X-Kok': '1' }, body: veri && JSON.stringify(veri) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j.hata || 'İşlem başarısız.'); e.kod = r.status; throw e; }
  return j;
}
const dene = (fn) => async (...a) => { try { await fn(...a); } catch (e) { if (e.kod === 401) girisEkrani(e.message); else alert(e.message); } };
const gun = (t) => t ? new Date(t + 'T12:00:00').toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
const bugun = () => new Date().toLocaleDateString('sv-SE');
const RENK = { 'Tamamlandı': 'iyi', 'Sürüyor': 'dikkat', 'Ödendi': 'iyi', 'Onayda': 'dikkat', 'Yüksek': 'kotu', 'Orta': 'dikkat' };
const etiket = (m, r = RENK[m] || '') => el('span', { class: 'etiket ' + r }, m);
const satir = (baslik, alt, ...sag) => el('div', { class: 'satir' }, el('div', {}, el('div', {}, baslik), alt && el('div', { class: 'soluk' }, alt)), ...sag);
const kart = (baslik, ...c) => el('section', { class: 'kart' }, baslik && el('h2', {}, baslik), ...c);
const bos = (m) => el('p', { class: 'soluk' }, m);
const liste = (dizi, fn, yok) => dizi.length ? dizi.map(fn) : bos(yok);
const adminMi = () => V.ben.rol === 'admin';
const fazAdi = (no) => V.fazlar.find((f) => f.no === no)?.ad || '—';

function girisEkrani(mesaj = '') {
  V = null; sekme = 'genel';
  const hata = el('p', { class: 'hata' }, mesaj === 'Giriş yapın.' ? '' : mesaj);
  const alan = el('input', { name: 'kimlik', placeholder: 'KOK-XXXX-XXXX-XXXX', autocomplete: 'off', autocapitalize: 'characters', required: true });
  kok.replaceChildren(el('div', { class: 'giris-sayfa' }, el('img', { class: 'giris-logo', src: 'kok-logo-disi.png', alt: 'Halkbank KÖK Kurumsal Öğrenme Kültürü' }), el('div', { class: 'giris' }, kart(null,
    el('h1', {}, 'Proje Portalı'),
    el('form', { onsubmit: async (e) => {
      e.preventDefault();
      try { await api('giris', 'POST', { kimlik: alan.value }); await yukle(); } catch (x) { hata.textContent = x.message; }
    } }, el('label', {}, 'Size verilen kişisel ID', alan), el('button', {}, 'Giriş yap'), hata), el('p', {}, el('a', { href: 'tanitim' }, 'Proje tanıtım sayfası')))), el('p', { class: 'giris-not' }, 'Yalnızca KÖK proje ekibi içindir.')));
  alan.focus();
}

async function yukle() { V = await api('veri'); ciz(); }

// ---- Ortak ekranlar ----
function gorevSatiri(g, duzenle) {
  const sec = el('select', { class: 'kisa', 'aria-label': 'Durum', onchange: dene(async (e) => { await api(`gorev/${g.no}/durum`, 'POST', { durum: e.target.value }); await yukle(); }) },
    ['Bekliyor', 'Sürüyor', 'Tamamlandı'].map((d) => el('option', { value: d, selected: d === g.durum }, d)));
  const gecikti = g.durum !== 'Tamamlandı' && g.termin < bugun();
  return satir(g.baslik, `${adminMi() ? g.sorumluAdi + ' · ' : ''}Termin: ${gun(g.termin)}`, gecikti && etiket('Gecikti', 'kotu'), sec, duzenle);
}
const toplantiSatiri = (t, d) => satir(t.baslik, [gun(t.tarih), t.saat, t.yer, t.katilimciAdlari.join(', ')].filter(Boolean).join(' · '), d);
const duyuruSatiri = (d, x) => satir(d.baslik, `${gun(d.tarih)} · ${d.metin}`, d.kitle === 'admin' && etiket('Yalnız admin', 'dikkat'), x);
const siraliToplanti = () => [...V.toplantilar].sort((a, b) => (a.tarih + a.saat).localeCompare(b.tarih + b.saat));
const siraliGorev = () => [...V.gorevler].sort((a, b) => a.termin.localeCompare(b.termin));

// Admin için ekle/düzenle/sil düğmeleri
const duzenle = (kol, kayit) => adminMi() && el('span', {},
  el('button', { class: 'ikincil', onclick: () => form(kol, kayit) }, 'Düzenle'), ' ',
  el('button', { class: 'tehlike', onclick: dene(async () => { if (confirm('Bu kayıt silinsin mi?')) { await api(`admin/${kol}/${kayit.no}`, 'DELETE'); await yukle(); } }) }, 'Sil'));
const ekle = (kol, ad) => adminMi() && el('p', {}, el('button', { onclick: () => form(kol) }, '+ ' + ad));

const ETIKETLER = { ad: 'Ad', bas: 'Başlangıç', bit: 'Bitiş', aciklama: 'Açıklama', fazId: 'Faz', durum: 'Durum', baslik: 'Başlık', tarih: 'Tarih', saat: 'Saat', yer: 'Yer', katilimcilar: 'Katılımcılar', sorumlu: 'Sorumlu', termin: 'Termin', metin: 'Metin', kitle: 'Kimler görsün (ekip: herkes)', duzey: 'Düzey', onlem: 'Önlem', yayinda: 'Tanıtım sayfasında yayınlansın mı?', soru: 'Soru', cevap: 'Cevap', sira: 'Sıra', donem: 'Dönem', ozet: 'Özet', adimlar: 'Adımlar (her satıra bir tane)', slogan: 'Slogan', giris: 'Giriş metni', amac: 'Projenin amacı', iletisim: 'İletişim adresi', planlanan: 'Planlanan adam-gün', harcanan: 'Harcanan adam-gün' };

function pencere(...icerik) {
  const d = el('dialog', {}, ...icerik);
  d.addEventListener('close', () => d.remove());
  document.body.append(d); d.showModal(); return d;
}
function form(kol, kayit) {
  const alanlar = {};
  const govde = Object.entries(V.sema[kol]).map(([ad, k]) => {
    const deger = kayit?.[ad] ?? '';
    if (k.tip === 'uyeler') {
      const kutular = V.ekip.map((u) => el('input', { type: 'checkbox', value: u.no, checked: (kayit?.[ad] || []).includes(u.no) }));
      alanlar[ad] = () => kutular.filter((c) => c.checked).map((c) => c.value);
      return el('div', {}, el('div', { class: 'soluk' }, ETIKETLER[ad]), el('div', { class: 'satir' }, V.ekip.map((u, i) => el('label', { class: 'onay' }, kutular[i], u.ad))));
    }
    let g;
    const secenek = k.tip === 'secim' ? k.secenek.map((s) => [s, s]) : k.tip === 'faz' ? V.fazlar.map((f) => [f.no, f.ad]) : k.tip === 'uye' ? V.ekip.map((u) => [u.no, u.ad]) : null;
    if (secenek) g = el('select', {}, secenek.map(([v, m]) => el('option', { value: v, selected: v === deger }, m)));
    else if (k.max > 300) { g = el('textarea', { rows: 3, maxlength: k.max, required: k.zorunlu }); g.value = deger; }
    else g = el('input', { type: k.tip === 'tarih' ? 'date' : k.tip === 'sayi' ? 'number' : 'text', min: k.tip === 'sayi' ? 0 : null, maxlength: k.max, value: deger, required: k.zorunlu });
    alanlar[ad] = () => g.value;
    return el('label', {}, ETIKETLER[ad] || ad, g);
  });
  const hata = el('p', { class: 'hata' });
  const d = pencere(el('h2', {}, kayit || kol === 'vitrin' ? 'Kaydı düzenle' : 'Yeni kayıt'), el('form', { onsubmit: async (e) => {
    e.preventDefault();
    const veri = Object.fromEntries(Object.entries(alanlar).map(([a, f]) => [a, f()]));
    try { await api(`admin/${kol}${kayit?.no ? '/' + kayit.no : ''}`, kayit ? 'PUT' : 'POST', veri); d.close(); await yukle(); } catch (x) { hata.textContent = x.message; }
  } }, govde, hata, el('div', { class: 'eylemler' }, el('button', { type: 'button', class: 'ikincil', onclick: () => d.close() }, 'Vazgeç'), el('button', {}, 'Kaydet'))));
}

// ---- Sekmeler ----
const EKRAN = {
  genel() {
    const t = bugun();
    const faz = V.fazlar.find((f) => f.bas <= t && t <= f.bit);
    const gelecek = siraliToplanti().filter((x) => x.tarih >= t).slice(0, 4);
    const acik = siraliGorev().filter((g) => g.durum !== 'Tamamlandı');
    const ozet = faz && Math.round((new Date(t) - new Date(faz.bas)) / Math.max(1, new Date(faz.bit) - new Date(faz.bas)) * 100);
    return [
      kart(faz ? faz.ad : 'Etkin faz yok', faz && bos(`${gun(faz.bas)} – ${gun(faz.bit)} · sürenin %${ozet}'i geçti. ${faz.aciklama}`)),
      el('div', { class: 'izgara' },
        kart(adminMi() ? 'Açık görevler (tüm ekip)' : 'Görevlerim', liste(acik.slice(0, 5), (g) => gorevSatiri(g), 'Açık görev yok.')),
        kart('Yaklaşan toplantılar', liste(gelecek, (x) => toplantiSatiri(x), 'Planlı toplantı yok.'))),
      el('div', { style: null }, kart('Duyurular', liste([...V.duyurular].reverse(), (d) => duyuruSatiri(d, duzenle('duyurular', d)), 'Duyuru yok.'), ekle('duyurular', 'Duyuru ekle'))),
    ];
  },
  plan() {
    return V.fazlar.map((f) => {
      const isler = V.isler.filter((i) => i.fazId === f.no).sort((a, b) => a.bas.localeCompare(b.bas));
      const a = new Date(f.bas), uz = Math.max(864e5, new Date(f.bit) - a + 864e5);
      const yuzde = (d) => Math.min(100, Math.max(0, (new Date(d) - a) / uz * 100));
      const t = bugun();
      return kart(f.ad, bos(`${gun(f.bas)} – ${gun(f.bit)} · ${f.aciklama}`), duzenle('fazlar', f),
        liste(isler, (i) => {
          const cubuk = el('div', { class: 'cubuk ' + i.durum });
          cubuk.style.left = yuzde(i.bas) + '%';
          cubuk.style.width = (yuzde(new Date(new Date(i.bit).getTime() + 864e5)) - yuzde(i.bas)) + '%';
          const simdi = f.bas <= t && t <= f.bit && el('div', { class: 'bugun', title: 'Bugün' });
          if (simdi) simdi.style.left = yuzde(t) + '%';
          return el('div', { class: 'cubuk-satiri' },
            el('div', {}, el('div', {}, i.ad), el('div', { class: 'soluk' }, `${gun(i.bas)} – ${gun(i.bit)} · ${i.durum}`), duzenle('isler', i)),
            el('div', { class: 'ray' }, cubuk, simdi));
        }, 'Bu faz için henüz iş kalemi yok.'));
    }).concat(adminMi() ? [el('div', {}, ekle('isler', 'İş kalemi ekle'), ekle('fazlar', 'Faz ekle'))] : []);
  },
  toplantilar: () => [kart('Toplantı ve görüşmeler', liste(siraliToplanti(), (t) => toplantiSatiri(t, duzenle('toplantilar', t)), 'Kayıt yok.'), ekle('toplantilar', 'Toplantı ekle'))],
  gorevler: () => [kart(adminMi() ? 'Tüm görevler' : 'Görevlerim', liste(siraliGorev(), (g) => gorevSatiri(g, duzenle('gorevler', g)), 'Görev yok.'), ekle('gorevler', 'Görev ekle'))],
  belgeler() {
    return [kart('Belgeler', liste(V.belgeler, (b) => satir(b.ad, [b.aciklama, b.dosyaAdi, Math.ceil(b.boyut / 1024) + ' KB', gun(b.tarih)].filter(Boolean).join(' · '),
      b.kitle === 'admin' && etiket('Yalnız admin', 'dikkat'),
      el('a', { class: 'dugme', href: 'api/belge/' + b.no }, 'İndir'),
      adminMi() && el('button', { class: 'tehlike', onclick: dene(async () => { if (confirm('Belge kalıcı olarak silinsin mi?')) { await api('admin/belgeler/' + b.no, 'DELETE'); await yukle(); } }) }, 'Sil')), 'Henüz belge yok.')),
    adminMi() && belgeFormu()];
  },
  ekip: () => [kart('Proje ekibi', V.ekip.map((u) => satir(u.ad, u.gorev, etiket(u.rol === 'admin' ? 'Proje admini' : 'Çekirdek ekip'))))],
  uyeler() {
    const ad = el('input', { required: true, maxlength: 80 }), gorev = el('input', { maxlength: 120 });
    const rol = el('select', {}, el('option', { value: 'ekip' }, 'Çekirdek ekip'), el('option', { value: 'admin' }, 'Proje admini'));
    return [kart('Üyeler ve erişim', V.uyeler.map((u) => satir(u.ad,
      [u.gorev, u.rol === 'admin' ? 'Proje admini' : 'Çekirdek ekip', u.sonGiris ? 'Son giriş: ' + new Date(u.sonGiris).toLocaleString('tr-TR') : 'Hiç girmedi'].filter(Boolean).join(' · '),
      !u.aktif && etiket('Erişim kapalı', 'kotu'),
      el('button', { class: 'ikincil', onclick: dene(async () => {
        if (!confirm(`${u.ad} için yeni ID üretilsin mi? Eski ID çalışmaz.`)) return;
        const r = await api(`admin/uyeler/${u.no}/yeni-id`, 'POST', {});
        kimlikGoster(u.ad, r.kimlik, r.kendi);
      }) }, 'Yeni ID'),
      u.no !== V.ben.no && el('button', { class: u.aktif ? 'tehlike' : 'ikincil', onclick: dene(async () => { await api(`admin/uyeler/${u.no}/aktiflik`, 'POST', {}); await yukle(); }) }, u.aktif ? 'Erişimi kapat' : 'Erişimi aç')))),
    kart('Yeni üye', el('form', { onsubmit: dene(async (e) => {
      e.preventDefault();
      const r = await api('admin/uyeler', 'POST', { ad: ad.value, gorev: gorev.value, rol: rol.value });
      const isim = ad.value; await yukle(); kimlikGoster(isim, r.kimlik);
    }) }, el('label', {}, 'Ad soyad', ad), el('label', {}, 'Projedeki görevi', gorev), el('label', {}, 'Yetki', rol), el('button', {}, 'Ekle ve ID üret')))];
  },
  yonetim: () => [
    kart('Hakediş ve adam-gün', liste(V.hakedis, (h) => satir(fazAdi(h.fazId), `${h.harcanan} / ${h.planlanan} adam-gün`, etiket(h.durum), duzenle('hakedis', h)), 'Kayıt yok.'), ekle('hakedis', 'Hakediş kaydı ekle')),
    kart('Riskler', liste(V.riskler, (r) => satir(r.baslik, r.onlem, etiket(r.duzey), duzenle('riskler', r)), 'Kayıt yok.'), ekle('riskler', 'Risk ekle')),
  ],
  iletisim() {
    const durum = (x) => etiket(x.yayinda === 'Evet' ? 'Yayında' : 'Taslak', x.yayinda === 'Evet' ? 'iyi' : 'dikkat');
    return [
      kart('Tanıtım sayfası', bos('Banka geneline açık, giriş istemeyen sayfa. Buraya yazdıklarınız herkese görünür; kişisel veri ve gizli bilgi yazmayın.'),
        el('p', {}, el('a', { class: 'dugme', href: 'tanitim', target: '_blank', rel: 'noopener' }, 'Sayfayı aç'), ' ',
          el('button', { class: 'ikincil', onclick: () => form('vitrin', V.vitrin) }, 'Slogan ve metinleri düzenle'))),
      kart('Faaliyetler ve haberler', liste([...V.faaliyetler].sort((a, b) => b.tarih.localeCompare(a.tarih)), (x) => satir(x.baslik, `${gun(x.tarih)} · ${x.metin}`, durum(x), duzenle('faaliyetler', x)), 'Kayıt yok.'), ekle('faaliyetler', 'Faaliyet ekle')),
      kart('Sık sorulan sorular', liste([...V.sss].sort((a, b) => a.sira - b.sira), (x) => satir(x.soru, x.cevap, durum(x), duzenle('sss', x)), 'Kayıt yok.'), ekle('sss', 'Soru ekle')),
      kart('Sayfadaki fazlar', liste(V.vitrinFazlari, (x) => satir(`${x.ad} (${x.donem})`, x.ozet, duzenle('vitrinFazlari', x)), 'Kayıt yok.'), ekle('vitrinFazlari', 'Faz ekle')),
    ];
  },
  arama: () => aramaEkrani(),
  katilim() {
    const alan = el('div', {}, bos('Yükleniyor…'));
    const oran = (t, d) => d ? Math.round(t / d * 100) : 0;
    const cubuk = (y) => { const c = el('div', { class: 'cubuk' }); c.style.width = y + '%'; return el('div', { class: 'ray' }, c); };
    const doldur = dene(async () => {
      const k = await api('admin/katilim');
      if (!k.kurulu) return alan.replaceChildren(kart('Anket bağlantısı kurulmadı', bos('lime.ornek.json dosyasını data/lime.json adıyla kopyalayıp doldurun. Adımlar README içinde.')));
      if (k.hata) return alan.replaceChildren(kart('Katılım alınamadı', el('p', { class: 'hata' }, k.hata)));
      alan.replaceChildren(
        kart('Anket katılımı', el('h1', {}, `%${oran(k.tamamlayan, k.davetli)}`), cubuk(oran(k.tamamlayan, k.davetli)),
          el('p', {}, `${k.davetli} davetli · ${k.tamamlayan} tamamlayan · ${k.yarim} yarıda · ${Math.max(0, k.davetli - k.tamamlayan - k.yarim)} başlamamış`),
          bos('Son güncelleme: ' + new Date(k.zaman).toLocaleTimeString('tr-TR') + ' · dakikada bir yenilenir')),
        k.gruplar.length ? kart(k.grupAdi + ' bazında', k.gruplar.map((g) => el('div', { class: 'cubuk-satiri' },
          el('div', {}, el('div', {}, g.ad), el('div', { class: 'soluk' }, `${g.tamamlayan} / ${g.davetli} · %${oran(g.tamamlayan, g.davetli)}`)), cubuk(oran(g.tamamlayan, g.davetli))))) : '');
    });
    doldur();
    const zamanlayici = setInterval(() => { if (alan.isConnected) doldur(); else clearInterval(zamanlayici); }, 60000);
    return [alan];
  },
  kayitlar: () => [kart('Erişim kayıtları (son 300)', liste(V.loglar, (l) => satir(`${l.kimAdi} · ${l.olay}`, [new Date(l.zaman).toLocaleString('tr-TR'), l.ayrinti].filter(Boolean).join(' · ')), 'Kayıt yok.'))],
};

function kimlikGoster(ad, kimlik, kendi) {
  const d = pencere(el('h2', {}, ad + ' için yeni ID'), el('p', { class: 'kimlik' }, kimlik),
    bos('Bu ID bir daha gösterilmez. Şimdi kopyalayıp kişiye iletin.'),
    el('div', { class: 'eylemler' }, el('button', { onclick: () => d.close() }, 'Kopyaladım, kapat')));
  d.addEventListener('close', dene(async () => { if (kendi) girisEkrani('Yeni ID ile tekrar girin.'); else await yukle(); }));
}

// ---- Akıllı arama (yalnız admin) ----
const sorgu = { q: '', kaynak: '', masa: '', yon: '', sirala: '' };

// Eşleşen yerleri <mark> ile gösterir. Karşılaştırma Türkçe karakter ayrımı yapmaz.
const HARF = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' };
const sade = (s) => [...s].map((h) => { const k = h.toLocaleLowerCase('tr-TR'); return HARF[k] || k[0]; }).join('');
function vurgula(metin, terimler) {
  const harfler = [...metin], duz = sade(metin), isaret = new Array(harfler.length).fill(false);
  for (const t of terimler) {
    for (let i = duz.indexOf(t); i >= 0 && t; i = duz.indexOf(t, i + 1)) {
      if (i === 0 || !/[a-z0-9]/.test(duz[i - 1])) isaret.fill(true, i, i + t.length);
    }
  }
  const parcalar = [];
  for (let i = 0, j; i < harfler.length; i = j) {
    for (j = i + 1; j < harfler.length && isaret[j] === isaret[i]; j++);
    const p = harfler.slice(i, j).join('');
    parcalar.push(isaret[i] ? el('mark', {}, p) : p);
  }
  return parcalar;
}

function sonucKarti(k, terimler) {
  const bilgi = [k.kaynak, k.masa && 'Masa ' + k.masa, k.tema, k.yon && k.yon + ' yan', k.oy != null && k.oy + ' oy', k.kod && 'Bulgu: ' + k.kod].filter(Boolean).join(' · ');
  const parcalar = k.metin.split(' || ');
  return el('article', { class: 'sonuc' }, el('div', {}, el('strong', {}, vurgula(k.baslik, terimler)), ' ', k.ilk5 && etiket('Masada ilk 5', 'iyi')),
    el('div', { class: 'soluk' }, bilgi), parcalar.map((p) => el('p', {}, vurgula(p, terimler))));
}

function aramaEkrani() {
  const sonucAlani = el('div', {}), durum = el('p', { class: 'soluk' }, 'Yükleniyor…');
  const girdi = el('input', { type: 'search', value: sorgu.q, placeholder: 'Örn. rotasyon, iç eğitmen, "usta çırak"', 'aria-label': 'Aranacak sözcük', maxlength: 200 });
  const secim = (ad, bosAd) => el('select', { class: 'kisa', 'aria-label': bosAd, onchange: (e) => { sorgu[ad] = e.target.value; calistir(); } }, el('option', { value: '' }, bosAd));
  const doldur = (s, ad, degerler, yaz = (d) => d) => {
    s.replaceChildren(s.firstChild, ...degerler.map((d) => el('option', { value: d }, yaz(d))));
    s.value = sorgu[ad];
  };
  const kaynak = secim('kaynak', 'Tüm kaynaklar'), masa = secim('masa', 'Tüm masalar'), yon = secim('yon', 'Güçlü ve zayıf'), sirala = secim('sirala', 'En ilgili önce');
  doldur(yon, 'yon', ['Güçlü', 'Zayıf'], (d) => 'Yalnız ' + d.toLocaleLowerCase('tr-TR'));
  doldur(sirala, 'sirala', ['oy'], () => 'En çok oy önce');

  const calistir = dene(async () => {
    const c = await api('admin/arama?' + new URLSearchParams(sorgu));
    doldur(kaynak, 'kaynak', c.kaynaklar, (d) => c.dagilim[d] ? `${d} (${c.dagilim[d]})` : d);
    doldur(masa, 'masa', c.masalar, (d) => 'Masa ' + d);
    const aktif = sorgu.q.trim() || sorgu.kaynak || sorgu.masa || sorgu.yon;
    durum.textContent = !c.kurulu ? 'Arama verisi henüz yüklenmedi. Aşağıdan arama paketini yükleyin.'
      : !aktif ? `${c.kayitSayisi} kayıt aranabilir · veri tarihi ${new Date(c.olusturma).toLocaleDateString('tr-TR')}`
      : !c.toplam ? 'Sonuç bulunamadı.'
      : `${c.toplam} sonuç${c.toplam > c.sonuclar.length ? `, ilk ${c.sonuclar.length} gösteriliyor` : ''}${c.kismi ? ' · sözcüklerin hepsini birden içeren kayıt yok, kısmi eşleşmeler' : ''}`;
    sonucAlani.replaceChildren(...c.sonuclar.map((k) => sonucKarti(k, c.vurgu)));
  });

  const dosya = el('input', { type: 'file', accept: '.json', required: true });
  const yukleme = el('details', { class: 'kart' }, el('summary', {}, 'Arama verisini yükle veya sil'),
    el('form', { onsubmit: dene(async (e) => {
      e.preventDefault();
      let paket;
      try { paket = JSON.parse(await dosya.files[0].text()); } catch { throw new Error('Dosya okunamadı.'); }
      const r = await api('admin/arama', 'POST', paket);
      alert(r.kayit + ' kayıt yüklendi.'); calistir();
    }) }, el('label', {}, 'Arama paketi (KOK_Arama_Paketi_….json). Eski verinin yerine geçer.', dosya), el('button', {}, 'Yükle'), ' ',
    el('button', { type: 'button', class: 'tehlike', onclick: dene(async () => { if (confirm('Arama verisi sunucudan silinsin mi?')) { await api('admin/arama', 'DELETE'); calistir(); } }) }, 'Veriyi sil')));

  const form = el('form', { class: 'arama', onsubmit: (e) => { e.preventDefault(); sorgu.q = girdi.value; sorgu.kaynak = ''; calistir(); } }, girdi, el('button', {}, 'Ara'));
  calistir();
  return [kart('Akıllı arama', form, el('div', { class: 'suzgec' }, kaynak, masa, yon, sirala), durum, sonucAlani), yukleme];
}

function belgeFormu() {
  const ad = el('input', { required: true, maxlength: 160 }), ac = el('input', { maxlength: 300 }), dosya = el('input', { type: 'file', required: true });
  const kitle = el('select', {}, el('option', { value: 'admin' }, 'Yalnız proje adminleri'), el('option', { value: 'ekip' }, 'Adminler ve çekirdek ekip'));
  return kart('Belge yükle', el('form', { onsubmit: dene(async (e) => {
    e.preventDefault();
    const f = dosya.files[0];
    if (f.size > 20 * 1024 * 1024) throw new Error('Dosya 20 MB sınırını aşıyor.');
    const icerik = await new Promise((coz, red) => { const r = new FileReader(); r.onload = () => coz(r.result.split(',')[1]); r.onerror = red; r.readAsDataURL(f); });
    await api('admin/belgeler', 'POST', { ad: ad.value, aciklama: ac.value, kitle: kitle.value, dosyaAdi: f.name, icerik });
    await yukle();
  }) }, el('label', {}, 'Belge adı', ad), el('label', {}, 'Kısa açıklama', ac), el('label', {}, 'Kimler görsün', kitle), el('label', {}, 'Dosya (en çok 20 MB)', dosya), el('button', {}, 'Yükle')));
}

const SEKMELER = [['genel', 'Genel bakış'], ['plan', 'Zaman planı'], ['toplantilar', 'Toplantılar'], ['gorevler', 'Görevler'], ['belgeler', 'Belgeler'], ['ekip', 'Ekip']];
const ADMIN_SEKMELER = [['arama', 'Akıllı arama'], ['katilim', 'Anket katılımı'], ['iletisim', 'Tanıtım sayfası'], ['yonetim', 'Hakediş ve riskler'], ['uyeler', 'Üyeler ve erişim'], ['kayitlar', 'Erişim kayıtları']];

function ciz() {
  const sekmeler = adminMi() ? [...SEKMELER, ...ADMIN_SEKMELER] : SEKMELER;
  if (!sekmeler.some(([k]) => k === sekme)) sekme = 'genel';
  kok.replaceChildren(
    el('header', {}, el('img', { class: 'ust-logo', src: 'kok-logo-disi.png', alt: 'KÖK' }), el('strong', {}, 'Proje Portalı'), el('span', {}, V.ben.ad),
      el('span', { class: 'rozet' + (adminMi() ? ' admin' : '') }, adminMi() ? 'Proje admini' : 'Çekirdek ekip'),
      el('button', { class: 'ikincil', onclick: dene(async () => { await api('cikis', 'POST', {}); girisEkrani(); }) }, 'Çıkış')),
    el('nav', {}, sekmeler.map(([k, m]) => el('button', { class: [k === sekme && 'acik', ADMIN_SEKMELER.some(([a]) => a === k) && 'yonetim'].filter(Boolean).join(' '), onclick: dene(async () => { sekme = k; await yukle(); }) }, m))),
    el('main', {}, EKRAN[sekme]().filter(Boolean)));
}

yukle().catch((e) => girisEkrani(e.message));
