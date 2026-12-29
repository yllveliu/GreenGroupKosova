# Numëruesi i paketimeve: udhëzimi

Sensori → ESP32 → Wi-Fi → `greengroupkosova.com/api/numero` → databaza → `greengroupkosova.com/paneli`

## 1. Lidhja (breadboard, 3 tela Male to Male)

| Sensori FC-51 | ESP32 | Në breadboard |
|---|---|---|
| VCC | 3V3 (**jo** VIN/5V) | a1 → f30 |
| GND | GND | a2 → f29 |
| OUT | D23 | a15 → f28 |

ESP32 rri në rreshtat **b** dhe **j**, me 3V3 te kolona 1. Sensori te **j28** (OUT), **j29** (GND), **j30** (VCC).

Kur sensori sheh paketimin, ndizet LED-i i tij dhe LED-i blu në ESP32.

## 2. Databaza dhe faqja (një herë)

1. Te [neon.com](https://neon.com) krijo një projekt falas, rajoni **Frankfurt**. Kopjo adresën **Pooled connection**.
2. Te Vercel, projekti i faqes, **Settings > Environment Variables**, shto:
   - `DATABASE_URL`: adresa nga Neon
   - `PANELI_FJALEKALIMI`: fjalëkalimi i administratës
   - `PANELI_SEKRETI`: varg i rastit, 40+ shenja
   - `PAJISJA_CELESI`: varg tjetër i rastit, 40+ shenja
3. Bëj **Redeploy**. Tabelat krijohen vetë.
4. Hape `/paneli` dhe hyr. Duhet të shkruajë "Pajisja ende nuk është lidhur".

## 3. ESP32 (Arduino IDE në Lenovo)

1. **File > Preferences > Additional boards manager URLs**, ngjit:
   `https://espressif.github.io/arduino-esp32/package_esp32_index.json`
2. **Tools > Board > Boards Manager**, kërko `esp32` (Espressif) dhe instaloje.
3. Hape `numeruesi.ino`. Te `konfigurimi.h` plotëso Wi-Fi-në dhe `API_CELESI` (i njëjti si `PAJISJA_CELESI`).
4. Zgjidh bordin **ESP32 Dev Module** dhe portën, pastaj **Upload**. Nëse ngec te "Connecting...", mbaje shtypur butonin BOOT.
5. Hape **Serial Monitor** në 115200. Kaloje kutinë para sensorit: del `Paketimi 1, 1240 ms, ne pritje 1`.

**Prova dhe puna e vërtetë:** te `konfigurimi.h`, `PROVA 1` i ruan paketimet veçmas dhe ato fshihen vetë nga databaza kur nis puna e vërtetë. Para se të mbetet në fermë, vendose `PROVA 0` dhe fute prapë programin.

Porta nuk shihet? Instalo driver-in CH9102 nga WCH, ose provo kabllo tjetër.

## 4. Montimi te shiriti

- Sensori anash, 5 deri 8 cm nga paketimi, në lartësinë e mesit të tij.
- Rrotulloje vidën e kaltër derisa LED-i ndizet vetëm kur ka paketim, jo nga ana tjetër e shiritit.
- Shiko kohëzgjatjet në Serial Monitor. `MIN_PAKETA_MS` lëre rreth një të tretën e kohëzgjatjes normale.

## 5. Faqja e vogël në telefon

Telefoni në të njëjtin Wi-Fi ose hotspot hap `http://numeruesi.local`, ose adresën që del te Serial Monitor. Punon edhe pa internet. **Nise nga zero** ndryshon vetëm numrin në atë faqe, prandaj është e mirë për testin me 200 paketime.

## 6. Testi i saktësisë (për raport dhe para se t'i besohet)

Numëro me dorë 200 paketime dhe krahaso me panelin.
Saktësia = 100 × (1 − |paneli − dora| / dora). Përsërite tri herë, në orë të ndryshme.

## 7. Para se të mbetet përgjithmonë në fermë

- Sensori **E18-D80NK** në vend të FC-51. Ai punon me 5 V, prandaj para pinit D23 duhen dy rezistorë.
- Kuti e mbyllur kundër lagështisë, adapter 5 V në vend të laptopit, tela të fiksuar.
- Një javë krahasim me regjistrimin me dorë, para se ai të ndërpritet.

## Çka ndodh kur...

| Situata | Sjellja |
|---|---|
| Ikën interneti | Numëron dhe ruan, pastaj i dërgon vetë |
| Ikën rryma | Paketimet e ruajtura mbeten. Ato që kalojnë pa rrymë nuk numërohen |
| Shiriti ndalet me paketimin para sensorit | Numërohet një herë. Pas 2 minutash del njoftim në panel |
| Dy paketime ngjitur | Numërohen si një, dhe paneli e tregon kalimin e gjatë |
