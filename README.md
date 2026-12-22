# Atış poligonu

Tarayıcıda çalışan 3D atış poligonu. Tezgâhtan bir silah al, nişan al, ateş et, şarjörü değiştir.

**Oyna:** https://atis-poligonu.vercel.app (bilgisayarda, üyelik ve kurulum yok)

![Tezgâhta yan yana duran yedi silah](kart-2.jpg)

## Neler var

- Yedi silah: Glock 17, Colt Python, MP5A2, M4A1, AKM, Remington 870, Remington 700.
- Ağırlık, çıkış hızı ve mermi yolu gerçek değerlere dayanır. Ses de yol alır: 100 metredeki çeliğin çınlaması yaklaşık 0,3 saniye sonra gelir.
- Kâğıt ve çelik hedefler, plaka yarışı, uçan plak, rüzgâr, ağır çekim.
- Dış kütüphane yok. Görüntü motoru, silah modelleri, eller ve arazi kodla yapıldı (WebGL2).

## Bilgisayarında aç

Depoyu indir, `index.html` dosyasına çift tıkla. Derleme adımı ve sunucu yok. Chrome veya Edge yeterli.

## Kontroller

| Tuş | İş | Tuş | İş |
|---|---|---|---|
| 1–7 | Silah al | E | Bakılan silahı al / bırak |
| Sol tık | Ateş et | Sağ tık | Nişan al |
| R | Şarjör değiştir | V | Seri / tekli atış |
| Shift | Nefesini tut | Tekerlek | Dürbün büyütme |
| Z X | Dürbün mesafe ayarı | F | Silahı incele |
| W A S D | Yürü | T | Hedefleri yenile |
| G | Plaka yarışı | C | Plak fırlat |
| ↑ ↓ | Kâğıt hedef mesafesi | N | Ağır çekim |
| K | Kulaklık tak | Esc | Duraklat |

## Dosyalar

| Dosya | İş |
|---|---|
| `js/core.js` | Matematik ve model kurma araçları |
| `js/shaders.js`, `js/gl.js` | Görüntü motoru |
| `js/models.js`, `js/hands.js` | Silahlar ve eller |
| `js/range.js` | Arazi, hedefler, puanlama |
| `js/weapons.js` | Silah verisi, balistik, doldurma hareketleri |
| `js/audio.js`, `js/sentez.js` | Ses çalma, yankı ve kodla üretilen sesler |
| `js/kayit.js` | Silah kayıtları (gömülü, 7,9 MB) |
| `js/game.js` | Kontrol, tepme, isabet, arayüz |

## Sesler

Kayıtlar [The Free Firearm Sound Library](https://github.com/buddingmonkey/FreeFirearmsSFXLibrary) kitaplığından gelir (CC0 1.0). Kitaplıkta bu yedi modelin hepsi yok, bu yüzden en yakın silahın kaydı kullanıldı:

| Oyundaki silah | Kayıttaki silah |
|---|---|
| M4A1 | AR-15 / M4 |
| AKM | AK-47 |
| Glock 17 | Walther PPQ |
| MP5A2 | Carl Gustav M45 |
| Colt Python | S&W 642 |
| Remington 870 | Winchester Model 12 |
| Remington 700 | Tikka T3 |

Kovan, hedef, toprak ve rüzgâr sesleri kodla üretilir.

## Kim yaptı

Fikir ve geri bildirim: [Cihan Pehlivan](https://github.com/Cihanpehlivan). Kod: Claude Opus 5.6. Silah üreticileriyle bir bağlantısı yoktur.
