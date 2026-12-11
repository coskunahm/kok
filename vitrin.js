// Banka geneline açık tanıtım sayfasının başlangıç içeriği (TASLAK metinler).
// Buraya bütçe, adam-gün, kişi adı veya iç bulgu yazılmaz.
'use strict';
const no = (n) => n.toString(16).padStart(12, '0');

function vitrinVerisi() {
  const faz = (n, ad, donem, bas, bit, ozet, adimlar) => ({ no: no(n), ad, donem, bas, bit, ozet, adimlar: adimlar.join('\n') });
  const f = (n, tarih, baslik, metin, yayinda) => ({ no: no(n), tarih, baslik, metin, yayinda });
  const s = (n, sira, soru, cevap) => ({ no: no(n), sira, soru, cevap, yayinda: 'Evet' });
  return {
    vitrin: {
      slogan: 'Birlikte öğrenen, öğrendiğini paylaşan Halkbank',
      giris: 'KÖK (Kurumsal Öğrenme Kültürü) Dönüşüm Programı, Halkbank’ta bilginin üretilmesini, paylaşılmasını ve işe dönüşmesini güçlendirmek için yürütülen 20 aylık bir çalışmadır.',
      soru: 'Bir şubenin bugün öğrendiğini, yarın bütün Halkbank biliyor mu?',
      amac: 'Amaç, öğrenmeyi yalnızca eğitimlerle sınırlı olmayan, günlük işin parçası olan bir kurum kültürüne dönüştürmektir: deneyimlerden ders çıkaran, farklı görüşlere açık, birimler arasında bilgiyi akıtan ve bu kültürü kendi iç kapasitesiyle sürdürebilen bir Halkbank.',
      iletisim: '',
    },
    vitrinFazlari: [
      faz(101, 'Keşif', 'Ay 1–4', '2026-10-06', '2027-02-05', 'Mevcut durumu birlikte anlıyor, yönü belirliyoruz.', ['Yönetici çalıştayı', 'Anket', 'Mülakatlar ve odak grup görüşmeleri', 'Üst yönetim vizyon çalıştayı', 'Aksiyon planı']),
      faz(102, 'İnşa', 'Ay 5–9', '2027-02-06', '2027-07-05', 'Öğrenmeyi destekleyen yapıları kuruyoruz.', ['Bilgi Yönetim Merkezi', 'KÖK Lider eğitimi', 'Pilot birimler']),
      faz(103, 'Büyüme', 'Ay 10–15', '2027-07-06', '2028-01-05', 'İyi uygulamaları kurum geneline yayıyoruz.', ['KÖK Lider ağı', 'Öğrenme halkaları', 'Mentorluk', 'Öğrenme şenliği']),
      faz(104, 'Kalıcılık', 'Ay 16–20', '2028-01-06', '2028-06-05', 'Kültürü kurumun kendi gücüyle sürdürülür hâle getiriyoruz.', ['İç danışmanlık yapısı', 'İnsan kaynakları süreçleriyle bütünleşme', 'KÖK 360 değerlendirmesi']),
    ],
    faaliyetler: [
      f(201, '2026-11-28', 'Yönetici Çalıştayı gerçekleştirildi', 'Şube, bölge ve genel müdürlükten yöneticiler 14 masada, öğrenen örgütün yedi boyutunu birlikte ele aldı ve 28 öneri geliştirdi.', 'Evet'),
      f(202, '2026-12-10', 'Saha görüşmeleri başlıyor', 'Taslak: Mülakat ve odak grup görüşmelerine ilişkin duyuru metni.', 'Hayır'),
    ],
    sss: [
      s(301, 1, 'KÖK ne demek?', 'Kurumsal Öğrenme Kültürü. Programın kısa adıdır.'),
      s(302, 2, 'Bu bir eğitim programı mı?', 'Eğitim programın bir parçasıdır, tamamı değildir. KÖK, çalışma biçimini, bilgi paylaşımını, liderlik davranışlarını ve destekleyen sistemleri birlikte ele alır.'),
      s(303, 3, 'Sonraki fazlarda neler yapılacağı belli mi?', 'Genel çerçeve belli. Ayrıntılar, Keşif fazının sonunda hazırlanacak aksiyon planıyla netleşecek.'),
      s(304, 4, 'Nasıl katkı verebilirim?', 'Anket ve görüşme dönemleri duyurulduğunda deneyiminizi paylaşabilirsiniz.'),
    ],
  };
}
module.exports = { vitrinVerisi };
