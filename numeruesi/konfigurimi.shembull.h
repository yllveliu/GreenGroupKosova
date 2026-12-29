// Kopjoje këtë skedar me emrin konfigurimi.h dhe plotëso vlerat.
// konfigurimi.h nuk shkon në GitHub, sepse ka fjalëkalime.
#pragma once

// Rrjetet Wi-Fi (2.4 GHz). ESP32 lidhet me cilindo që e gjen.
#define WIFI_1_EMRI   "WiFi-i i fermes"
#define WIFI_1_FJALA  "fjalekalimi"
#define WIFI_2_EMRI   "Hotspot-i i telefonit"
#define WIFI_2_FJALA  "fjalekalimi"

// Ku dërgohen numrat dhe çelësi (i njëjti si PAJISJA_CELESI në Vercel).
#define API_ADRESA    "https://www.greengroupkosova.com/api/numero"
#define API_CELESI    "vendos-celesin-ketu"
#define PAJISJA       "shiriti-1"

// 1 = PROVË: paketat ruhen veçmas dhe fshihen vetë nga paneli kur nis puna e vërtetë.
//     Numëron sensori, por edhe butoni BOOT.
// 0 = PUNË E VËRTETË në fermë.
#define PROVA 0

// Sensori
#define PINI_SENSORIT 23   // OUT i sensorit
#define SENSORI_SHEH  LOW    // FC-51 dhe E18-D80NK japin LOW kur ka paketë
#define PINI_DRITES   2      // LED-i në vetë bordin, ndizet kur sensori sheh paketën

// Kalibrimi (në milisekonda). Shiko kohëzgjatjet në Serial Monitor dhe rregulloji.
#define MIN_PAKETA_MS     200
#define MIN_HAPESIRA_MS   500   // mes paketave ka disa sekonda, prandaj 0.5 s është e sigurt
#define BLLOKIM_MS        120000UL   // paketa rri para sensorit 2 minuta: alarm në panel
