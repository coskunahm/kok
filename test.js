// Yetki testleri: geçici veri klasörüyle kendi sunucusunu açar. Çalıştırma: node test.js
'use strict';
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const veri = fs.mkdtempSync(path.join(os.tmpdir(), 'kok-test-'));
const PORT = 4199;
const taban = `http://127.0.0.1:${PORT}`;
const sunucu = spawn(process.execPath, [path.join(__dirname, 'server.js')], { env: { ...process.env, PORT, DATA_DIR: veri }, stdio: ['ignore', 'pipe', 'inherit'] });

let gecen = 0, kalan = 0;
const bekle = (ad, kosul) => { if (kosul) gecen++; else { kalan++; console.log('BAŞARISIZ:', ad); } };
async function istek(yol, { cerez, yontem = 'GET', govde, baslik = true } = {}) {
  const h = { 'Content-Type': 'application/json' };
  if (baslik) h['X-Kok'] = '1';
  if (cerez) h.Cookie = cerez;
  const r = await fetch(taban + yol, { method: yontem, headers: h, body: govde && JSON.stringify(govde) });
  const metin = await r.text();
  let j = null; try { j = JSON.parse(metin); } catch { /* dosya indirme */ }
  return { kod: r.status, j, metin, cerez: (r.headers.get('set-cookie') || '').split(';')[0] };
}

(async () => {
  await new Promise((c) => sunucu.stdout.once('data', c));
  const idler = fs.readFileSync(path.join(veri, 'ilk_girisler.txt'), 'utf8').trim().split('\n').map((s) => s.split(/\s+/)[0]);
  const gir = async (k) => (await istek('/api/giris', { yontem: 'POST', govde: { kimlik: k } })).cerez;
  const admin = await gir(idler[0]);
  const ekip = await gir(idler[2].toLowerCase());
  bekle('admin girişi', admin.startsWith('kok='));
  bekle('ekip girişi (küçük harf)', ekip.startsWith('kok='));

  bekle('oturumsuz veri yok', (await istek('/api/veri')).kod === 401);
  const a = (await istek('/api/veri', { cerez: admin })).j;
  const e = (await istek('/api/veri', { cerez: ekip })).j;
  bekle('admin her şeyi görür', a.riskler && a.hakedis && a.uyeler && a.loglar && a.gorevler.length === 3);
  bekle('ekip yönetim verisi almaz', !e.riskler && !e.hakedis && !e.uyeler && !e.loglar && !e.sema);
  bekle('ekip yalnız kendi görevini görür', e.gorevler.length === 1 && e.gorevler[0].sorumlu === e.ben.no);
  bekle('ekip admin duyurusunu görmez', e.duyurular.every((d) => d.kitle === 'ekip'));
  bekle('kimlik özeti dışarı verilmez', !JSON.stringify(a).includes('"kimlik"'));

  const yukle = (kitle, cerez) => istek('/api/admin/belgeler', { cerez, yontem: 'POST', govde: { ad: kitle, dosyaAdi: kitle + '.txt', kitle, icerik: Buffer.from('gizli-' + kitle).toString('base64') } });
  bekle('ekip belge yükleyemez', (await yukle('ekip', ekip)).kod === 403);
  await yukle('admin', admin); await yukle('ekip', admin);
  const tum = (await istek('/api/veri', { cerez: admin })).j.belgeler;
  const gizli = tum.find((b) => b.kitle === 'admin'), acik = tum.find((b) => b.kitle === 'ekip');
  bekle('ekip yalnız ekip belgesini listeler', (await istek('/api/veri', { cerez: ekip })).j.belgeler.length === 1);
  bekle('ekip admin belgesini indiremez', (await istek('/api/belge/' + gizli.no, { cerez: ekip })).kod === 404);
  bekle('ekip kendi belgesini indirir', (await istek('/api/belge/' + acik.no, { cerez: ekip })).metin === 'gizli-ekip');
  bekle('oturumsuz belge inmez', (await istek('/api/belge/' + acik.no)).kod === 401);

  bekle('ekip üye ekleyemez', (await istek('/api/admin/uyeler', { cerez: ekip, yontem: 'POST', govde: { ad: 'x', rol: 'admin' } })).kod === 403);
  bekle('ekip kayıt silemez', (await istek('/api/admin/gorevler/' + e.gorevler[0].no, { cerez: ekip, yontem: 'DELETE' })).kod === 403);
  const baska = a.gorevler.find((g) => g.sorumlu !== e.ben.no);
  bekle('ekip başkasının görevini değiştiremez', (await istek(`/api/gorev/${baska.no}/durum`, { cerez: ekip, yontem: 'POST', govde: { durum: 'Tamamlandı' } })).kod === 404);
  bekle('ekip kendi görevini günceller', (await istek(`/api/gorev/${e.gorevler[0].no}/durum`, { cerez: ekip, yontem: 'POST', govde: { durum: 'Tamamlandı' } })).kod === 200);
  bekle('özel başlıksız istek reddedilir', (await istek('/api/admin/riskler', { cerez: admin, yontem: 'POST', govde: {}, baslik: false })).kod === 403);
  bekle('hatalı kayıt reddedilir', (await istek('/api/admin/riskler', { cerez: admin, yontem: 'POST', govde: { baslik: 'x', duzey: 'yok' } })).kod === 400);
  const paket = { surum: 1, olusturma: '2026-01-01T00:00', kayitlar: [{ kaynak: 'Bildirge', baslik: 'Eğitim', metin: 'İç eğitmenler yetiştirilmeli', masa: '1A' }] };
  bekle('ekip arama verisi yükleyemez', (await istek('/api/admin/arama', { cerez: ekip, yontem: 'POST', govde: paket })).kod === 403);
  bekle('bozuk paket reddedilir', (await istek('/api/admin/arama', { cerez: admin, yontem: 'POST', govde: { surum: 1 } })).kod === 400);
  bekle('admin arama verisi yükler', (await istek('/api/admin/arama', { cerez: admin, yontem: 'POST', govde: paket })).kod === 200);
  const bul = await istek('/api/admin/arama?q=egitmen', { cerez: admin });
  bekle('Türkçe karakter ve ek farkı gözetilmez', bul.j.toplam === 1);
  bekle('ekip arama yapamaz', (await istek('/api/admin/arama?q=egitmen', { cerez: ekip })).kod === 403);
  bekle('oturumsuz arama yok', (await istek('/api/admin/arama?q=egitmen')).kod === 401);
  bekle('ekip verisinde arama kaydı yok', !JSON.stringify((await istek('/api/veri', { cerez: ekip })).j).includes('eğitmenler'));

  bekle('geçerli kayıt eklenir', (await istek('/api/admin/riskler', { cerez: admin, yontem: 'POST', govde: { baslik: 'x', duzey: 'Orta' } })).kod === 200);
  bekle('bağlı fazı silemez', (await istek('/api/admin/fazlar/' + a.fazlar[0].no, { cerez: admin, yontem: 'DELETE' })).kod === 400);
  bekle('dosya yolu dışına çıkılamaz', (await istek('/..%2fserver.js', { cerez: admin })).kod === 404);

  await istek(`/api/admin/uyeler/${e.ben.no}/aktiflik`, { cerez: admin, yontem: 'POST', govde: {} });
  bekle('erişimi kapatılanın oturumu düşer', (await istek('/api/veri', { cerez: ekip })).kod === 401);
  bekle('erişimi kapatılan giremez', !(await gir(idler[2])));
  const yeni = (await istek(`/api/admin/uyeler/${a.uyeler[3].no}/yeni-id`, { cerez: admin, yontem: 'POST', govde: {} })).j.kimlik;
  bekle('eski ID geçersiz', !(await gir(idler[3])));
  bekle('yeni ID geçerli', (await gir(yeni)).startsWith('kok='));
  const v = await istek('/api/vitrin');
  bekle('tanıtım sayfası girişsiz açılır', v.kod === 200 && (await istek('/proje')).kod === 200);
  bekle('tanıtım verisi yalnız vitrin alanlarını içerir', Object.keys(v.j).sort().join() === 'faaliyetler,fazlar,metin,sss');
  bekle('tanıtımda iç veri yok', !/Örnek Üye|hakedis|adam-gün|kimlik/i.test(v.metin));
  const taslak = { baslik: 'TASLAK-DENEME', tarih: '2026-12-01', metin: 'x', yayinda: 'Hayır' };
  await istek('/api/admin/faaliyetler', { cerez: admin, yontem: 'POST', govde: taslak });
  bekle('taslak yayınlanmaz', !(await istek('/api/vitrin')).metin.includes('TASLAK-DENEME'));
  const kayit = (await istek('/api/veri', { cerez: admin })).j.faaliyetler.find((x) => x.baslik === 'TASLAK-DENEME');
  await istek('/api/admin/faaliyetler/' + kayit.no, { cerez: admin, yontem: 'PUT', govde: { ...taslak, yayinda: 'Evet' } });
  bekle('onaylanan yayınlanır', (await istek('/api/vitrin')).metin.includes('TASLAK-DENEME'));
  bekle('oturumsuz vitrin değiştirilemez', (await istek('/api/admin/vitrin', { yontem: 'PUT', govde: {} })).kod === 401);
  bekle('admin vitrin metnini günceller', (await istek('/api/admin/vitrin', { cerez: admin, yontem: 'PUT', govde: { ...v.j.metin, slogan: 'Yeni' } })).kod === 200);

  bekle('katılım: ayar yokken', (await istek('/api/admin/katilim', { cerez: admin })).j.kurulu === false);
  const cagrilar = [];
  const sahte = require('http').createServer((rq, rs) => { let b = ''; rq.on('data', (c) => (b += c)); rq.on('end', () => {
    const { method } = JSON.parse(b); cagrilar.push(method);
    const kisi = (birim, bitti) => ({ tid: 1, token: 'GIZLIKOD', participant_info: { firstname: 'GizliAd', email: 'gizli@ornek.com' }, completed: bitti ? '2027-01-05' : 'N', attribute_1: birim });
    const liste = [...Array(8)].map((_, i) => kisi('Şube', i < 4)).concat([...Array(6)].map(() => kisi('Bölge', true)), [kisi('Küçük', true), kisi('Küçük', false)]);
    const result = { get_session_key: 'anahtar', get_summary: { token_count: '16', token_completed: '11', incomplete_responses: '2', completed_responses: '11' }, list_participants: liste, release_session_key: 'OK' }[method];
    rs.end(JSON.stringify({ id: 1, result, error: null }));
  }); });
  await new Promise((c) => sahte.listen(4198, '127.0.0.1', c));
  fs.writeFileSync(path.join(veri, 'lime.json'), JSON.stringify({ url: 'http://127.0.0.1:4198/', kullanici: 'u', sifre: 'COKGIZLI', anketNo: 1, kirilim: 'attribute_1' }));
  const k = await istek('/api/admin/katilim', { cerez: admin });
  bekle('katılım sayıları', k.j.davetli === 16 && k.j.tamamlayan === 11 && k.j.yarim === 2);
  bekle('kişisel bilgi ve şifre sızmaz', !/GizliAd|gizli@|GIZLIKOD|COKGIZLI/.test(k.metin));
  bekle('küçük grup ayrı gösterilmez', !k.metin.includes('Küçük') && k.j.gruplar.every((g) => g.davetli >= 5) && k.j.gruplar.reduce((t, g) => t + g.davetli, 0) === 16);
  bekle('oturum anahtarı bırakılır', cagrilar.includes('release_session_key'));
  bekle('ekip katılımı göremez', (await istek('/api/admin/katilim', { cerez: ekip })).kod !== 200);
  sahte.close();

  for (let i = 0; i < 12; i++) await gir('KOK-YANLIS');
  bekle('deneme sınırı', (await istek('/api/giris', { yontem: 'POST', govde: { kimlik: idler[0] } })).kod === 429);
})()
  .catch((x) => { kalan++; console.error(x); })
  .finally(() => {
    sunucu.kill();
    fs.rmSync(veri, { recursive: true, force: true });
    console.log(`${gecen} geçti, ${kalan} başarısız`);
    process.exit(kalan ? 1 : 0);
  });
