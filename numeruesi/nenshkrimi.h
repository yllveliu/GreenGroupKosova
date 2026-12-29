// HMAC-SHA256: vërteton që mesazhi vjen nga kjo pajisje, pa e dërguar kurrë çelësin.
// I shkruar këtu që të punojë njësoj në çdo version të ESP32 në Arduino IDE.
#pragma once
#include <stdint.h>
#include <string.h>
#include <string>

class Sha256 {
  uint32_t h[8] = {0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19};
  uint8_t blloku[64];
  uint64_t gjithsej = 0;

  static uint32_t rr(uint32_t x, int n) { return (x >> n) | (x << (32 - n)); }

  void perpuno(const uint8_t *p) {
    static const uint32_t K[64] = {
      0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be,
      0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa,
      0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85,
      0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3,
      0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f,
      0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2};
    uint32_t w[64], v[8];
    for (int i = 0; i < 16; i++) w[i] = (uint32_t)p[4 * i] << 24 | (uint32_t)p[4 * i + 1] << 16 | (uint32_t)p[4 * i + 2] << 8 | p[4 * i + 3];
    for (int i = 16; i < 64; i++)
      w[i] = w[i - 16] + w[i - 7] + (rr(w[i - 15], 7) ^ rr(w[i - 15], 18) ^ (w[i - 15] >> 3)) + (rr(w[i - 2], 17) ^ rr(w[i - 2], 19) ^ (w[i - 2] >> 10));
    memcpy(v, h, sizeof v);
    for (int i = 0; i < 64; i++) {
      uint32_t a = v[7] + (rr(v[4], 6) ^ rr(v[4], 11) ^ rr(v[4], 25)) + ((v[4] & v[5]) ^ (~v[4] & v[6])) + K[i] + w[i];
      uint32_t b = (rr(v[0], 2) ^ rr(v[0], 13) ^ rr(v[0], 22)) + ((v[0] & v[1]) ^ (v[0] & v[2]) ^ (v[1] & v[2]));
      for (int j = 7; j > 0; j--) v[j] = v[j - 1];
      v[4] += a;
      v[0] = a + b;
    }
    for (int i = 0; i < 8; i++) h[i] += v[i];
  }

 public:
  void shto(const void *te, size_t n) {
    const uint8_t *p = (const uint8_t *)te;
    while (n--) {
      blloku[gjithsej++ % 64] = *p++;
      if (gjithsej % 64 == 0) perpuno(blloku);
    }
  }
  void mbaro(uint8_t dalja[32]) {
    uint64_t bit = gjithsej * 8;
    uint8_t b = 0x80;
    shto(&b, 1);
    b = 0;
    while (gjithsej % 64 != 56) shto(&b, 1);
    for (int i = 7; i >= 0; i--) { b = bit >> (8 * i); shto(&b, 1); }
    for (int i = 0; i < 32; i++) dalja[i] = h[i / 4] >> (24 - 8 * (i % 4));
  }
};

inline std::string hmacSha256(const std::string &celesi, const std::string &trupi) {
  uint8_t k[64] = {0}, m[64], d[32];
  if (celesi.size() > 64) { Sha256 s; s.shto(celesi.data(), celesi.size()); s.mbaro(k); }
  else memcpy(k, celesi.data(), celesi.size());

  Sha256 brenda, jashte;
  for (int i = 0; i < 64; i++) m[i] = k[i] ^ 0x36;
  brenda.shto(m, 64);
  brenda.shto(trupi.data(), trupi.size());
  brenda.mbaro(d);
  for (int i = 0; i < 64; i++) m[i] = k[i] ^ 0x5c;
  jashte.shto(m, 64);
  jashte.shto(d, 32);
  jashte.mbaro(d);

  static const char *H = "0123456789abcdef";
  std::string hex;
  for (int i = 0; i < 32; i++) { hex += H[d[i] >> 4]; hex += H[d[i] & 15]; }
  return hex;
}
