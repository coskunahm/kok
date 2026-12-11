// İlk açılışta yüklenen ÖRNEK veri. Gerçek takvim ve ekip portaldan girilir.
'use strict';
const no = (n) => n.toString(16).padStart(12, '0');

function ornekVeri(kimlikUret) {
  const uye = (n, ad, rol, gorev) => {
    const u = { no: no(n), ad, rol, gorev, aktif: true, sonGiris: null };
    u.kimlik = kimlikUret(u);
    return u;
  };
  const uyeler = [
    uye(1, 'Örnek Yönetici 1', 'admin', 'Proje yöneticisi'),
    uye(2, 'Örnek Yönetici 2', 'admin', 'Proje yöneticisi'),
    uye(3, 'Örnek Üye A', 'ekip', 'Saha koordinasyonu'),
    uye(4, 'Örnek Üye B', 'ekip', 'Ölçme ve anket'),
    uye(5, 'Örnek Üye C', 'ekip', 'Eğitim tasarımı'),
  ];
  const fazlar = [
    { no: no(11), ad: 'Faz 1 · Keşif', bas: '2026-10-06', bit: '2027-02-05', aciklama: 'Mevcut durumun anlaşılması ve aksiyon planı.' },
    { no: no(12), ad: 'Faz 2 · İnşa', bas: '2027-02-06', bit: '2027-07-05', aciklama: 'Altyapı, lider eğitimi ve pilot birimler.' },
    { no: no(13), ad: 'Faz 3 · Büyüme', bas: '2027-07-06', bit: '2028-01-05', aciklama: 'Yaygınlaştırma ve öğrenme halkaları.' },
    { no: no(14), ad: 'Faz 4 · Kalıcılık', bas: '2028-01-06', bit: '2028-06-05', aciklama: 'Kurumsallaştırma ve ölçme.' },
  ];
  const is = (n, ad, bas, bit, durum) => ({ no: no(n), fazId: no(11), ad, bas, bit, durum });
  return {
    uyeler,
    fazlar,
    isler: [
      is(21, 'Yönetici çalıştayı', '2026-11-28', '2026-11-28', 'Tamamlandı'),
      is(22, 'Kurum verileri incelemesi', '2026-11-23', '2026-12-18', 'Sürüyor'),
      is(23, 'Mülakat ve odak gruplar', '2026-12-10', '2027-01-22', 'Bekliyor'),
      is(24, 'Anket sahası', '2027-01-04', '2027-01-18', 'Bekliyor'),
      is(25, 'Keşif atölyesi', '2027-01-28', '2027-01-29', 'Bekliyor'),
      is(26, 'Vizyon atölyesi', '2027-02-04', '2027-02-05', 'Bekliyor'),
    ],
    toplantilar: [
      { no: no(31), baslik: 'Çekirdek ekip haftalık toplantısı (örnek)', tarih: '2026-12-10', saat: '09:30', yer: 'Çevrim içi', katilimcilar: [no(1), no(2), no(3), no(4), no(5)] },
      { no: no(32), baslik: 'Saha hazırlık görüşmesi (örnek)', tarih: '2026-12-11', saat: '14:00', yer: 'Toplantı odası', katilimcilar: [no(1), no(3)] },
    ],
    gorevler: [
      { no: no(41), baslik: 'Görüşme takvimi taslağını hazırla (örnek)', sorumlu: no(3), termin: '2026-12-08', durum: 'Sürüyor' },
      { no: no(42), baslik: 'Anket maddelerini gözden geçir (örnek)', sorumlu: no(4), termin: '2026-12-17', durum: 'Bekliyor' },
      { no: no(43), baslik: 'Eğitim modülü iskeleti (örnek)', sorumlu: no(5), termin: '2027-01-15', durum: 'Bekliyor' },
    ],
    duyurular: [
      { no: no(51), baslik: 'Portala hoş geldiniz', metin: 'Bu bir yerel prototiptir. Buradaki kayıtlar örnektir.', tarih: '2026-12-04', kitle: 'ekip' },
      { no: no(52), baslik: 'Yöneticilere not (örnek)', metin: 'Bu duyuruyu yalnızca proje adminleri görür.', tarih: '2026-12-04', kitle: 'admin' },
    ],
    riskler: [
      { no: no(61), baslik: 'Saha takviminde yoğunlaşma (örnek)', duzey: 'Orta', onlem: 'Görüşmeleri haftalara yay, ikinci ekip planla.' },
    ],
    hakedis: [
      { no: no(71), fazId: no(11), planlanan: 0, harcanan: 0, durum: 'Hazırlanıyor' },
    ],
    belgeler: [],
  };
}
module.exports = { ornekVeri };
