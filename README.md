# KÖK Proje Portalı

Node 20, ek bağımlılık yok. `docker build -t kok-portal .` ile derlenir, 3000 portunu dinler, `/proje` altında çalışır.
Kalıcı veri birimi `/data`. İlk giriş ID leri `/data/ilk_girisler.txt` dosyasına yazılır. Depoya veri eklenmez.

Akıllı arama sekmesi yalnız proje adminlerine açıktır; arama verisi panelden yüklenir ve `/data` altında durur.
