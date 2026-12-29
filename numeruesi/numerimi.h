// Logjika e numërimit. Nuk varet nga ESP32, prandaj testohet edhe në kompjuter.
//
// Ideja: paketa numërohet kur KALON KREJT, pra kur sensori lirohet.
//  - Një ndërprerje shumë e shkurtër (zhurmë) nuk është paketë.
//  - Nëse filmi shkëlqen dhe sensori e humb paketën për pak çaste, mbetet e njëjta paketë.
//  - Nëse shiriti ndalet me paketën para sensorit, ajo numërohet vetëm një herë.
#pragma once
#include <stdint.h>

struct Numeruesi {
  uint32_t minPaketaMs;  // më shkurt se kjo: zhurmë
  uint32_t minHapesiraMs;  // sensori duhet të jetë i lirë kaq gjatë që paketa të quhet e kaluar

  bool brenda = false;       // a ka paketë para sensorit
  uint32_t fillimi = 0;      // kur filloi paketa
  uint32_t fundi = 0;        // kur u pa paketa herën e fundit
  uint32_t tePavlefshme = 0; // sinjale më të shkurtra se minPaketaMs, për kalibrim

  Numeruesi(uint32_t paketa, uint32_t hapesira) : minPaketaMs(paketa), minHapesiraMs(hapesira) {}

  // Thirret çdo 2 ms. Kthen kohëzgjatjen e paketës kur ajo ka kaluar, përndryshe 0.
  uint32_t lexo(bool shehPakete, uint32_t tani) {
    if (shehPakete) {
      if (!brenda) { brenda = true; fillimi = tani; }
      fundi = tani;
      return 0;
    }
    if (!brenda || tani - fundi < minHapesiraMs) return 0;
    brenda = false;
    uint32_t zgjatja = fundi - fillimi;
    if (zgjatja >= minPaketaMs) return zgjatja;
    tePavlefshme++;
    return 0;
  }

  uint32_t saKoheEmbuluar(uint32_t tani) const { return brenda ? tani - fillimi : 0; }
};
