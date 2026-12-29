// Numëruesi i paketimeve, Green Group Kosova
// ESP32 + sensor infra i kuq (FC-51 ose E18-D80NK)
//
// Tri punë që nuk e pengojnë njëra-tjetrën:
//  1. detyraSensorit: lexon sensorin çdo 2 ms dhe numëron. Punon gjithmonë, edhe pa internet.
//  2. detyraMemories: e ruan menjëherë çdo paketë, që të mos humbet nëse ikën rryma.
//  3. loop: i dërgon paketat e ruajtura në server.
// Përveç tyre, detyraFaqes e tregon numrin në telefon në të njëjtin Wi-Fi, edhe pa internet.
// Paketa fshihet nga memoria vetëm kur serveri konfirmon se e ka marrë.

#include <WiFi.h>
#include <WiFiMulti.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <Preferences.h>
#include <LittleFS.h>
#include <WebServer.h>
#include <ESPmDNS.h>
#include <time.h>
#include <string>
#include "konfigurimi.h"
#include "numerimi.h"
#include "nenshkrimi.h"
#include "faqja.h"

#define VERSIONI        "1.4"

// Prova ka memorie dhe emër të vet, që të mos përzihet me paketat e vërteta.
#define PINI_BOOT       0             // në provë edhe butoni BOOT numërohet si paketë
#if PROVA
  #define EMRI          "prova"
  #define MEMORIA       "prova"
  #define SKEDARI       "/prova.bin"
#else
  #define EMRI          PAJISJA
  #define MEMORIA       "numeruesi"
  #define SKEDARI       "/radha.bin"
#endif

#define PAKO            50          // sa paketa dërgohen njëherësh
#define DERGO_CDO_MS    5000UL      // gjatë punës
#define SINJAL_PUNE_MS  60000UL     // "jam gjallë" gjatë punës
#define SINJAL_PUSHIM_MS 3600000UL  // "jam gjallë" kur shiriti rri (kursen databazën falas)
#define PUSHIM_PAS_MS   900000UL    // 15 minuta pa paketa: quhet pushim

struct Kalimi { uint32_t ms; uint32_t zgjatja; };   // nga sensori te memoria
struct Paketa { uint32_t nr; uint32_t koha; uint32_t zgjatja; uint32_t ndezja; };  // në memorie

Numeruesi numeruesi(MIN_PAKETA_MS, MIN_HAPESIRA_MS);
QueueHandle_t kalimet;
SemaphoreHandle_t celesiSkedarit;   // memoria dhe dërgimi nuk e prekin skedarin njëkohësisht
WiFiMulti wifi;
WiFiClientSecure klienti;
HTTPClient http;
Preferences memoria;
WebServer faqja(80);

std::string epoka;           // identiteti i kësaj memorieje, krijohet një herë
uint32_t ndezja = 0;         // sa herë është ndezur pajisja
uint32_t nrFundit = 0;       // numri rendor i paketës së fundit
volatile uint32_t neSkedar = 0;       // sa paketa janë në skedar
uint32_t teDerguara = 0;     // sa prej tyre i ka konfirmuar serveri
volatile uint32_t mbuluarMs = 0;
volatile uint32_t loopGjalle = 0;
volatile uint32_t paketaFundit = 0;
volatile uint32_t zgjatjaFundit = 0;  // sa e mbuloi sensorin paketa e fundit, për kalibrim
volatile uint32_t bazaFaqes = 0;      // nga cili numër nis numri në faqen e vogël

// ---------- 1. Sensori ----------

void detyraSensorit(void *) {
  TickType_t zgjimi = xTaskGetTickCount();
  for (;;) {
    uint32_t tani = millis();
    bool sheh = digitalRead(PINI_SENSORIT) == SENSORI_SHEH || (PROVA && digitalRead(PINI_BOOT) == LOW);
    uint32_t zgjatja = numeruesi.lexo(sheh, tani);
    if (zgjatja) {
      Kalimi k = {tani, zgjatja};
      xQueueSend(kalimet, &k, 0);
    }
    mbuluarMs = numeruesi.saKoheEmbuluar(tani);
    digitalWrite(PINI_DRITES, sheh ? HIGH : LOW);

    // Roja: nëse pjesa e internetit ngec 3 minuta, pajisja rindizet vetë. Radha është e ruajtur.
    if (tani - loopGjalle > 180000UL && tani > loopGjalle) ESP.restart();
    vTaskDelayUntil(&zgjimi, pdMS_TO_TICKS(2));
  }
}

// ---------- 2. Koha dhe memoria ----------

bool kohaDihet() { return time(nullptr) > 1700000000; }

void ruaj(const Kalimi &k) {
  // Pa internet pas ndezjes ora nuk dihet: ruhet koha nga ndezja dhe kthehet në orë kur të dihet.
  uint32_t koha = kohaDihet() ? (uint32_t)time(nullptr) - (millis() - k.ms) / 1000 : k.ms / 1000;
  Paketa p = {nrFundit + 1, koha, k.zgjatja, ndezja};
  File f = LittleFS.open(SKEDARI, "a");
  if (!f || f.write((uint8_t *)&p, sizeof p) != sizeof p) {
    Serial.println("GABIM: memoria nuk shkruhet");
    if (f) f.close();
    return;
  }
  f.close();
  nrFundit = p.nr;
  neSkedar = neSkedar + 1;
  paketaFundit = millis();
  zgjatjaFundit = k.zgjatja;
  memoria.putUInt("nr", nrFundit);
  Serial.printf("Paketimi %u, %u ms, ne pritje %u\n", (unsigned)p.nr, (unsigned)p.zgjatja, (unsigned)(neSkedar - teDerguara));
}

void detyraMemories(void *) {
  Kalimi k;
  for (;;) {
    if (xQueueReceive(kalimet, &k, portMAX_DELAY) != pdTRUE) continue;
    xSemaphoreTake(celesiSkedarit, portMAX_DELAY);
    ruaj(k);
    xSemaphoreGive(celesiSkedarit);
  }
}

void hapMemorien() {
  memoria.begin(MEMORIA);
  char e[17] = "";
  if (memoria.getString("epoka", e, sizeof e) == 0) {
    snprintf(e, sizeof e, "%08x%08x", (unsigned)esp_random(), (unsigned)esp_random());
    memoria.putString("epoka", e);
  }
  epoka = e;
  ndezja = memoria.getUInt("ndezja") + 1;
  memoria.putUInt("ndezja", ndezja);
  nrFundit = memoria.getUInt("nr");
  bazaFaqes = memoria.getUInt("baza");

  LittleFS.begin(true);
  File f = LittleFS.open(SKEDARI, "r");
  if (f) {
    neSkedar = f.size() / sizeof(Paketa);
    Paketa p;
    if (neSkedar && f.seek((neSkedar - 1) * sizeof p) && f.read((uint8_t *)&p, sizeof p) == sizeof p && p.nr > nrFundit) nrFundit = p.nr;
    f.close();
  }
}

// ---------- 3. Dërgimi ----------

// Dërgon deri në 50 paketa. Kthen true vetëm kur serveri e konfirmon marrjen.
bool dergo() {
  char b[96];
  uint32_t n = 0;
  std::string t = "{\"pajisja\":\"" EMRI "\",\"versioni\":\"" VERSIONI "\",\"epoka\":\"" + epoka + "\",\"paketat\":[";

  xSemaphoreTake(celesiSkedarit, portMAX_DELAY);
  File f = LittleFS.open(SKEDARI, "r");
  if (f) {
    f.seek(teDerguara * sizeof(Paketa));
    Paketa p;
    while (n < PAKO && f.read((uint8_t *)&p, sizeof p) == sizeof p) {
      uint32_t koha = p.koha;
      if (koha < 1700000000) {  // koha nga ndezja
        bool kthehet = p.ndezja == ndezja && kohaDihet();
        koha = kthehet ? (uint32_t)time(nullptr) - (millis() / 1000 - p.koha) : 0;
      }
      snprintf(b, sizeof b, "%s[%u,%u,%u]", n ? "," : "", (unsigned)p.nr, (unsigned)koha, (unsigned)p.zgjatja);
      t += b;
      n++;
    }
    f.close();
  }
  xSemaphoreGive(celesiSkedarit);
  snprintf(b, sizeof b, "],\"ne_pritje\":%u,\"bllokuar\":%s,\"rssi\":%d}", (unsigned)(neSkedar - teDerguara - n),
           mbuluarMs > BLLOKIM_MS ? "true" : "false", (int)WiFi.RSSI());
  t += b;

  // Pas një pauze lidhja e vjetër zakonisht është mbyllur, prandaj hapet e re.
  static uint32_t dergimiFundit = 0;
  if (millis() - dergimiFundit > 20000UL) klienti.stop();
  http.setReuse(true);
  http.setConnectTimeout(8000);
  http.setTimeout(10000);
  if (!http.begin(klienti, API_ADRESA)) return false;
  http.addHeader("Content-Type", "application/json");
  http.addHeader("X-Nenshkrimi", hmacSha256(API_CELESI, t).c_str());
  int kodi = http.POST((uint8_t *)t.data(), t.size());
  if (kodi > 0) http.getString();  // zbraz përgjigjen, që lidhja të përdoret prapë
  http.end();

  if (kodi != 200) {
    Serial.printf("Dergimi deshtoi (%d)%s\n", kodi, kodi == 401 ? ": celesi nuk perputhet" : "");
    return false;
  }
  dergimiFundit = millis();
  xSemaphoreTake(celesiSkedarit, portMAX_DELAY);
  teDerguara += n;
  if (teDerguara >= neSkedar) {  // krejt u morën: skedari zbrazet
    LittleFS.remove(SKEDARI);
    neSkedar = 0;
    teDerguara = 0;
  }
  xSemaphoreGive(celesiSkedarit);
  return true;
}

// ---------- 4. Faqja e vogël në telefon ----------

void detyraFaqes(void *) {
  faqja.on("/", []() { faqja.send_P(200, "text/html; charset=utf-8", FAQJA_HTML); });
  faqja.on("/te-dhena", []() {
    char b[320];
    uint32_t nr = nrFundit, ruajtur = neSkedar, derguar = teDerguara;
    snprintf(b, sizeof b, "{\"n\":%u,\"gjithsej\":%u,\"pritje\":%u,\"fundit\":%d,\"zgjatja\":%u,\"shkurter\":%u,\"rssi\":%d,\"sheh\":%s,\"prova\":%s}",
             (unsigned)(nr - bazaFaqes), (unsigned)nr, (unsigned)(ruajtur > derguar ? ruajtur - derguar : 0),
             paketaFundit ? (int)((millis() - paketaFundit) / 1000) : -1,
             (unsigned)zgjatjaFundit, (unsigned)numeruesi.tePavlefshme, (int)WiFi.RSSI(), mbuluarMs ? "true" : "false", PROVA ? "true" : "false");
    faqja.sendHeader("Cache-Control", "no-store");
    faqja.send(200, "application/json", b);
  });
  faqja.on("/zero", HTTP_POST, []() {
    bazaFaqes = nrFundit;
    memoria.putUInt("baza", bazaFaqes);
    faqja.send(200, "text/plain", "ok");
  });
  faqja.onNotFound([]() { faqja.send(404, "text/plain", "S'ka faqe ketu"); });
  bool hapur = false;
  for (;;) {
    if (!hapur && WiFi.status() == WL_CONNECTED) {
      faqja.begin();
      MDNS.begin("numeruesi");
      hapur = true;
    }
    if (hapur) faqja.handleClient();
    vTaskDelay(pdMS_TO_TICKS(5));
  }
}

// ---------- 5. Nisja dhe puna ----------

void setup() {
  Serial.begin(115200);
  pinMode(PINI_SENSORIT, INPUT_PULLUP);
  if (PROVA) pinMode(PINI_BOOT, INPUT_PULLUP);
  pinMode(PINI_DRITES, OUTPUT);
  hapMemorien();
  Serial.printf("Numeruesi %s, paketimi i fundit %u, ne pritje %u\n", VERSIONI, (unsigned)nrFundit, (unsigned)neSkedar);

  Serial.printf("Sensori ne D%d. %s\n", PINI_SENSORIT, PROVA ? "PROVE: keto paketime nuk hyjne ne numrat e fermes" : "PUNE E VERTETE");

  // Numërimi nis para Wi-Fi, që të mos humbet asnjë paketë.
  loopGjalle = millis();
  kalimet = xQueueCreate(64, sizeof(Kalimi));
  celesiSkedarit = xSemaphoreCreateMutex();
  xTaskCreatePinnedToCore(detyraMemories, "memoria", 6144, nullptr, 4, nullptr, 1);
  xTaskCreatePinnedToCore(detyraSensorit, "sensori", 4096, nullptr, 5, nullptr, 1);

  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(true);
  wifi.addAP(WIFI_1_EMRI, WIFI_1_FJALA);
  wifi.addAP(WIFI_2_EMRI, WIFI_2_FJALA);
  configTzTime("CET-1CEST,M3.5.0,M10.5.0/3", "pool.ntp.org", "time.google.com");

  // Të dhënat nuk janë sekret dhe çdo mesazh është i nënshkruar, prandaj certifikata
  // nuk kontrollohet. Kështu pajisja nuk ndalet kur certifikata e faqes ndërrohet.
  klienti.setInsecure();
  xTaskCreatePinnedToCore(detyraFaqes, "faqja", 6144, nullptr, 1, nullptr, 0);
}

void loop() {
  static uint32_t provaFundit = 0, sinjaliFundit = 0, prit = DERGO_CDO_MS;
  static bool sinjalPare = true, ishBllokuar = false, ishLidhur = false;
  loopGjalle = millis();

  bool lidhur = WiFi.status() == WL_CONNECTED;
  if (lidhur != ishLidhur) {
    ishLidhur = lidhur;
    if (lidhur) {
      Serial.printf("WiFi: i lidhur me %s\n", WiFi.SSID().c_str());
      Serial.printf("Hape ne telefon: http://%s  ose  http://numeruesi.local\n", WiFi.localIP().toString().c_str());
    }
    else Serial.println("WiFi: u shkeput, numerimi vazhdon");
  }

  uint32_t tani = millis();
  bool bllokuar = mbuluarMs > BLLOKIM_MS;
  // Pas ndezjes paketaFundit është 0, prandaj edhe 15 minutat e para quhen punë.
  bool pune = (int32_t)(tani - paketaFundit) < (int32_t)PUSHIM_PAS_MS;
  bool sinjal = sinjalPare || bllokuar != ishBllokuar || tani - sinjaliFundit > (pune ? SINJAL_PUNE_MS : SINJAL_PUSHIM_MS);

  if ((neSkedar > teDerguara || sinjal) && tani - provaFundit >= prit) {
    provaFundit = tani;
    if (wifi.run() == WL_CONNECTED && dergo()) {
      sinjaliFundit = millis();
      sinjalPare = false;
      ishBllokuar = bllokuar;
      prit = neSkedar > teDerguara ? 200 : DERGO_CDO_MS;  // radha e gjatë dërgohet shpejt
    } else {
      prit = prit < DERGO_CDO_MS ? DERGO_CDO_MS : (prit * 2 > 60000UL ? 60000UL : prit * 2);
    }
  }
  delay(20);
}
