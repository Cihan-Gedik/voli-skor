# Voli Skor — Voleybol Skorbordu

Voleybol maçlarında iPad / tablet üzerinde skoru kolayca saymak için bağımsız (standalone) bir web uygulaması. Ana voleybol sitesinden tamamen ayrıdır, tek başına çalışır ve internet gerektirmez.

## Özellikler

- **Büyük dokunmatik alanlar**: Ekranın sol yarısına dokun → Takım A +1, sağ yarısına dokun → Takım B +1.
- **Bluetooth kumanda / clicker / klavye** desteği:
  - Takım A +1: `Sol ok` · `Page Up` · `Yukarı ok` · `A` · `Q`
  - Takım B +1: `Sağ ok` · `Page Down` · `Aşağı ok` · `Boşluk` · `L` · `P`
  - Geri al: `Backspace` · `Z`  •  Ayarlar: `S`  •  Tam ekran: `F`
  - Çoğu Bluetooth sunum kumandası (page turner) bu tuşları gönderir; bağla ve kullan.
- **Oyun kolu / gamepad** (Bluetooth): sol taraf tuşları A, sağ taraf tuşları B, start/select geri al.
- **Voleybol kuralları**: set başına sayı, son set sayısı, 2 sayı farkla kazanma, best-of set (3/5, 2/3), servis takibi ve gösterimi, mola hakları, setler arası taraf değişimi.
- **Hazır setler**: Salon (25 · 3/5), Plaj (21 · 2/3), Hızlı (15 · tek set), Serbest sayaç.
- **Geri al**, maç sıfırla, kazanan bandı, ses/titreşim geri bildirimi, ekranı açık tutma (Wake Lock).
- **Çevrimdışı PWA**: iPad'de "Ana Ekrana Ekle" ile tam ekran uygulama gibi açılır, internetsiz çalışır.
- Tüm ayarlar ve maç durumu cihazda saklanır (localStorage).

## iPad'de nasıl açılır

Uygulamanın çalışması için basit bir statik sunucu yeterli. Bilgisayarda proje klasöründe:

```bash
cd scoreboard
python3 -m http.server 8777 --bind 0.0.0.0
```

1. Bilgisayarın yerel IP adresini öğren (ör. `192.168.1.20`).
2. iPad'de Safari ile `http://192.168.1.20:8777/` adresini aç. (iPad ve bilgisayar aynı Wi-Fi'da olmalı.)
3. Safari'de **Paylaş → Ana Ekrana Ekle** de. Artık uygulama tam ekran, çevrimdışı açılır.
4. Bir kez yüklendikten sonra internet/sunucu olmadan da çalışır.

> Not: Servis kumandası, gamepad ve Wake Lock gibi özellikler için sayfanın `http://localhost` ya da `https` üzerinden açılması gerekir; yerel ağ IP'si üzerinden çoğu özellik yine de çalışır.

## Dosyalar

- `index.html` — arayüz ve stiller
- `app.js` — skor/maç mantığı, kontroller, ayarlar
- `manifest.webmanifest`, `sw.js`, `icons/` — PWA (çevrimdışı + ana ekran ikonu)
