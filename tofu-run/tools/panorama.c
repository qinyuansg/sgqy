// ─────────────────────────────────────────────────────────────
// panorama.c — builds the distant mountains and photographs them.
//
//   gcc -O3 -march=native -fopenmp panorama.c -lm -o panorama
//   ./panorama <outdir> [width=4096] [height=684]
//   python3 panorama.py <outdir> ../js/tex        (packs the result)
//
// The game does not run this; it ships the pictures it makes. What comes out
// is not a picture of one moment but the ingredients of one: for every
// direction, how much light each of three suns and the open sky put on the
// ground there, what the ground is, how far away it is. backdrop.js mixes
// those with the light of the hour.
//
// The land is in metres. x is to the rider's right, y straight downhill, the
// rider stands at (0, 0), EYE metres above the sea. Three height maps, each
// nested in the one before: 150 m cells out to 60 km, 40 m cells around the
// valley, 10 m cells on the slopes that face the rider. Rivers carve all three
// (stream-power erosion on a priority-flood drainage net), loose slopes settle.
// The twin peaks follow one fixed profile, so they look the same in every light.
// ─────────────────────────────────────────────────────────────
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#include <omp.h>

#define PI 3.14159265358979f
#define EYE 2150.f
#define FLOOR 1450.f
static inline float clampf(float v, float a, float b) { return v < a ? a : v > b ? b : v; }
static inline float mixf(float a, float b, float t) { return a + (b - a) * t; }
static inline float sstep(float a, float b, float v) { float t = clampf((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
static inline float smaxf(float a, float b, float k) { float d = fabsf(a - b); return (a > b ? a : b) + k * log1pf(expf(-d / k)); }

// ---------- noise ----------
static inline unsigned hashu(int x, int y, unsigned s) {
  unsigned h = (unsigned)x * 374761393u + (unsigned)y * 668265263u + s * 2246822519u;
  h = (h ^ (h >> 13)) * 1274126177u; h ^= h >> 16; h *= 2654435761u; return h ^ (h >> 15);
}
static inline float hash1(int x, int y, unsigned s) { return hashu(x, y, s) * (1.f / 4294967296.f); }
static float gnoise(float x, float y, unsigned s) {          // gradient noise, about -1..1
  int ix = (int)floorf(x), iy = (int)floorf(y);
  float fx = x - ix, fy = y - iy, r[4];
  for (int k = 0; k < 4; k++) {
    int dx = k & 1, dy = k >> 1;
    float a = hash1(ix + dx, iy + dy, s) * 2 * PI;
    r[k] = cosf(a) * (fx - dx) + sinf(a) * (fy - dy);
  }
  float u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  return mixf(mixf(r[0], r[1], u), mixf(r[2], r[3], u), v) * 1.5f;
}
static float fbm(float x, float y, int oct, unsigned s) {
  float a = .5f, t = 0;
  for (int i = 0; i < oct; i++) { t += a * gnoise(x, y, s + i); float nx = x * 1.6f + y * 1.2f, ny = -x * 1.2f + y * 1.6f; x = nx + 3.1f; y = ny + 1.7f; a *= .5f; }
  return t;
}
// rock lies in beds of uneven thickness: −1 … 1 along the height q through them
static float beds(float q, unsigned s) { return clampf(1.25f * gnoise(q / 54, 3.7f, s) + .75f * gnoise(q / 20, 9.1f, s + 1) + .40f * gnoise(q / 7.5f, 1.3f, s + 2), -1, 1); }
static float ridged(float x, float y, int oct, unsigned s) {  // 0..1, crests at 1
  float a = .5f, t = 0, w = 1, n = 0;
  for (int i = 0; i < oct; i++) {
    float r = 1 - fabsf(gnoise(x, y, s + i)); r *= r; r *= w;
    t += a * r; n += a; w = clampf(r * 1.6f, 0, 1);
    float nx = x * 1.6f + y * 1.2f, ny = -x * 1.2f + y * 1.6f; x = nx + 5.3f; y = ny + 2.9f; a *= .5f;
  }
  return t / n;
}

// ---------- height maps ----------
typedef struct { int w, h; float x0, y0, d; float *z, *fix; } Grid;   // fix: 1 = rivers and slides leave this cell alone
static Grid grid(float x0, float x1, float y0, float y1, float d) {
  Grid g; g.w = (int)((x1 - x0) / d) + 1; g.h = (int)((y1 - y0) / d) + 1; g.x0 = x0; g.y0 = y0; g.d = d;
  g.z = calloc((size_t)g.w * g.h, 4); g.fix = calloc((size_t)g.w * g.h, 4); return g;
}
static inline float cubic(float a, float b, float c, float d, float t) {
  return b + .5f * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
}
static float sampleC(const Grid *g, const float *z, float x, float y) {   // Catmull-Rom
  float u = clampf((x - g->x0) / g->d, 1, g->w - 2.001f), v = clampf((y - g->y0) / g->d, 1, g->h - 2.001f);
  int i = (int)u, j = (int)v; float fu = u - i, fv = v - j, r[4];
  for (int k = -1; k < 3; k++) { int jj = j + k; if (jj > g->h - 1) jj = g->h - 1; const float *p = z + (size_t)jj * g->w + i; int e = i + 2 > g->w - 1 ? 1 : 2; r[k + 1] = cubic(p[-1], p[0], p[1], p[e], fu); }
  return cubic(r[0], r[1], r[2], r[3], fv);
}
static inline float sampleB(const Grid *g, const float *z, float x, float y) {
  float u = clampf((x - g->x0) / g->d, 0, g->w - 1.001f), v = clampf((y - g->y0) / g->d, 0, g->h - 1.001f);
  int i = (int)u, j = (int)v; float fu = u - i, fv = v - j; const float *p = z + (size_t)j * g->w + i;
  return mixf(mixf(p[0], p[1], fu), mixf(p[g->w], p[g->w + 1], fu), fv);
}
static inline float insideKm(const Grid *g, float x, float y) {            // metres to the nearest edge, < 0 outside
  float a = x - g->x0, b = g->x0 + (g->w - 1) * g->d - x, c = y - g->y0, d = g->y0 + (g->h - 1) * g->d - y;
  return fminf(fminf(a, b), fminf(c, d));
}

// ---------- rivers: priority flood from the edge, then implicit stream power ----------
typedef struct { float z; int i; } Item;
static void heapPush(Item *h, int *n, Item v) { int i = (*n)++; while (i > 0) { int p = (i - 1) >> 1; if (h[p].z <= v.z) break; h[i] = h[p]; i = p; } h[i] = v; }
static Item heapPop(Item *h, int *n) {
  Item top = h[0], v = h[--(*n)]; int i = 0;
  for (;;) { int c = 2 * i + 1; if (c >= *n) break; if (c + 1 < *n && h[c + 1].z < h[c].z) c++; if (h[c].z >= v.z) break; h[i] = h[c]; i = c; }
  h[i] = v; return top;
}
static void erode(Grid *g, int steps, float k, float talus, float creep) {
  int w = g->w, h = g->h, n = w * h;
  Item *heap = malloc(sizeof(Item) * (n + 8)); int *rec = malloc(4L * n), *ord = malloc(4L * n); char *seen = malloc(n); float *A = malloc(4L * n), *t = malloc(4L * n), *lev = malloc(4L * n);   // lev: the level water would stand at
  static const int DX[8] = {1, -1, 0, 0, 1, 1, -1, -1}, DY[8] = {0, 0, 1, -1, 1, -1, 1, -1};
  for (int s = 0; s < steps; s++) {
    memset(seen, 0, n); int hn = 0, no = 0;
    for (int i = 0; i < n; i++) {
      int x = i % w, y = i / w;
      if (x == 0 || y == 0 || x == w - 1 || y == h - 1) { seen[i] = 1; rec[i] = i; lev[i] = g->z[i]; heapPush(heap, &hn, (Item){g->z[i], i}); }
    }
    while (hn) {
      Item c = heapPop(heap, &hn); ord[no++] = c.i; int x = c.i % w, y = c.i / w;
      for (int q = 0; q < 8; q++) {
        int nx = x + DX[q], ny = y + DY[q]; if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        int m = ny * w + nx; if (seen[m]) continue; seen[m] = 1; rec[m] = c.i;
        float jitter = hash1(m, s, 77) * .02f * g->d;                      // breaks up straight parallel gullies
        lev[m] = fmaxf(g->z[m] + jitter, c.z + 1e-3f);                     // hollows drain over their lowest rim, and the rim wears down
        heapPush(heap, &hn, (Item){lev[m], m});
      }
    }
    for (int i = 0; i < n; i++) A[i] = g->d * g->d;
    for (int o = n - 1; o >= 0; o--) { int i = ord[o]; if (rec[i] != i) A[rec[i]] += A[i]; }
    for (int o = 0; o < n; o++) {
      int i = ord[o], r = rec[i]; if (r == i) continue;
      int diag = (i % w != r % w) && (i / w != r / w);
      float F = k * sqrtf(A[i]) / (g->d * (diag ? 1.414f : 1)) * (1 - g->fix[i]);
      if (g->z[i] > g->z[r]) g->z[i] = (g->z[i] + F * g->z[r]) / (1 + F);
    }
    // slides: anything steeper than the talus angle lets go of its surplus
    for (int pass = 0; pass < 2; pass++) {
      memcpy(t, g->z, 4L * n);
      #pragma omp parallel for schedule(static)
      for (int y = 1; y < h - 1; y++) for (int x = 1; x < w - 1; x++) {
        int i = y * w + x; float dz = 0, z = t[i], lap = 0;
        for (int q = 0; q < 8; q++) {
          int m = i + DY[q] * w + DX[q]; float L = g->d * (q < 4 ? 1 : 1.414f), lim = talus * L, e = z - t[m];
          if (e > lim) dz -= (e - lim) * .1f; else if (e < -lim) dz += (-e - lim) * .1f;
          if (q < 4) lap += t[m] - z;
        }
        g->z[i] = z + (dz + lap * creep) * (1 - g->fix[i]);
      }
    }
  }
  for (int o = 0; o < n; o++) { int i = ord[o], r = rec[i]; if (r != i && g->z[i] < g->z[r]) g->z[i] = mixf(g->z[i], g->z[r], .35f); }   // what is still a hollow silts up
  free(heap); free(rec); free(ord); free(seen); free(A); free(t); free(lev);
}

// ---------- the lie of the land ----------
// the main valley: a polyline in km; the lake lies in its widest part
static const float VAL[][2] = {{-60, 9.5f}, {-16, 7.6f}, {-9, 5.4f}, {-4, 4.2f}, {-.6f, 3.9f}, {.95f, 4.25f}, {2.4f, 4.75f}, {3.6f, 5.3f}, {6.2f, 5.7f}, {9.5f, 5.0f}, {16, 4.6f}, {60, 7}};
static float segd(float px, float py, float ax, float ay, float bx, float by) {
  float dx = bx - ax, dy = by - ay, t = clampf(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy), 0, 1);
  return hypotf(px - ax - t * dx, py - ay - t * dy);
}
static float valleyDist(float x, float y) {      // km
  float m = 1e9f; for (int i = 0; i + 1 < (int)(sizeof VAL / sizeof VAL[0]); i++) m = fminf(m, segd(x, y, VAL[i][0], VAL[i][1], VAL[i + 1][0], VAL[i + 1][1]));
  return m;
}
// lake: a long bean with a spit on the near right shore; < 0 inside (km)
static float lakeDist(float x, float y) {
  float wx = x + .10f * gnoise(x * 2.3f, y * 2.3f, 501) + .04f * gnoise(x * 6, y * 6, 502), wy = y + .08f * gnoise(x * 2.1f + 7, y * 2.1f, 503) + .03f * gnoise(x * 7, y * 7, 504);
  float a = segd(wx, wy, 1.15f, 4.35f, 2.35f, 4.75f) - .44f, b = segd(wx, wy, 2.35f, 4.75f, 3.45f, 5.25f) - .34f;
  float d = -smaxf(-a, -b, .05f);
  float spit = segd(wx, wy, 2.75f, 4.35f, 2.45f, 4.72f) - .085f;
  return fmaxf(d, -spit);
}
#define MB (14.f * PI / 180)                      // bearing of the twin peaks
#define MR 9000.f                                 // metres to their crest
static void toMassif(float x, float y, float *mx, float *mz) {
  float cx = MR * sinf(MB), cy = MR * cosf(MB), dx = x - cx, dy = y - cy;
  *mx = dx * cosf(MB) - dy * sinf(MB); *mz = -(dx * sinf(MB) + dy * cosf(MB));   // mz > 0 on our side
}
static const float CANON[64] = {0,0,.02f,.04f,.05f,.08f,.1f,.14f,.17f,.19f,.2f,.23f,.27f,.33f,.4f,.46f,.54f,.6f,.65f,.7f,.74f,.79f,.83f,.87f,.92f,.96f,1,.95f,.76f,.57f,.38f,.27f,.37f,.58f,.75f,.89f,.94f,.87f,.85f,.8f,.75f,.69f,.64f,.59f,.54f,.47f,.41f,.37f,.34f,.3f,.25f,.21f,.18f,.15f,.12f,.1f,.09f,.07f,.07f,.06f,.04f,.02f,.01f,0};
static float crestAt(float mx) {                  // metres above the sea along the crest
  static const float EX[][2] = {{-4200, 2310}, {-3300, 2470}, {-2600, 2360}, {-2000, 2426}, {-1600, 2498}, {-1360, 2538}, {-1240, 2630}, {1280, 2630}, {1440, 2610}, {1600, 2570}, {2000, 2526}, {2700, 2590}, {3500, 2440}, {4600, 2330}};
  int n = sizeof EX / sizeof EX[0];
  float i = (mx / 400 + 3.1f) / .1f;
  if (i >= 0 && i <= 63) { int k = (int)i; if (k > 62) k = 62; float f = i - k; int a = k ? k - 1 : 0, b = k + 2 > 63 ? 63 : k + 2; return 2630 + 420 * cubic(CANON[a], CANON[k], CANON[k + 1], CANON[b], f); }
  if (mx <= EX[0][0]) return EX[0][1]; if (mx >= EX[n - 1][0]) return EX[n - 1][1];
  for (int k = 0; k + 1 < n; k++) if (mx < EX[k + 1][0]) return mixf(EX[k][1], EX[k + 1][1], sstep(0, 1, (mx - EX[k][0]) / (EX[k + 1][0] - EX[k][0])));
  return EX[n - 1][1];
}
static float massif(float x, float y, float detail) {
  float mx, mz; toMassif(x, y, &mx, &mz);
  if (fabsf(mx) > 6500 || mz > 5200 || mz < -4200) return 0;
  mz += 900 * fbm(mx / 2100 + 3, .5f, 3, 59) * sstep(1200, 2600, fabsf(mx));
  // the body: aprons below, a cliff belt, steep upper faces. Falls away from a crest at its shoulder height.
  float warp = 260 * fbm(mx / 900, mz / 1500, 3, 60);
  float ped = fabsf(mx) < 1260 ? 2630 + 105 * (1 - fabsf(mx) / 1260) : crestAt(mx);
  float zz = (mz > 0 ? mz : -.8f * mz) + warp * sstep(200, 900, fabsf(mz));
  zz = fmaxf(zz, 0);
  float drop = zz < 260 ? zz * 1.0f : 260 + (zz - 260 < 900 ? (zz - 260) * .62f : 558 + (zz - 1160) * .335f);
  float body = ped - drop;
  // the two horns: a tilted slab on the left, a sharper pyramid on the right
  float L = 3050 - fmaxf(0, fmaxf(fmaxf(.483f * (-220 - mx) + .279f * fmaxf(mz, 0), 2.0f * (mx + 180)), fmaxf(1.28f * mz, -mz)));
  float R = 3026 - fmaxf(0, fmaxf(fmaxf(.525f * (mx - 214) + .245f * fmaxf(mz, 0), 2.0f * (186 - mx)), fmaxf(1.43f * mz, -mz)));
  // a buttress carries each horn out of the face
  float bl = 90 * expf(-powf((mx + 250) / 170, 2)) * sstep(-50, 250, mz) * sstep(1700, 500, mz), br = 80 * expf(-powf((mx - 260) / 150, 2)) * sstep(-50, 250, mz) * sstep(1500, 450, mz);
  float a = smaxf(smaxf(L, R, 14), body + bl + br, 16);
  if (detail > 0) {
    float face = sstep(20, 220, fabsf(mz)) * sstep(1700, 2150, a);
    // ribs and gullies run down the fall line, wandering a little
    float wx = mx + 70 * fbm(mx / 260, mz / 420, 3, 71);
    float rib = ridged((mx + 190 * fbm(mx / 700, mz / 900, 3, 72)) / 820 + .31f, mz / 3600 + 4, 2, 73) - .45f;
    a += detail * 300 * rib * sstep(120, 900, mz) * sstep(3600, 2200, mz);
    a += detail * face * 84 * (ridged(wx / 330, mz / 1500 + 9, 3, 61) - .55f);
    a += detail * face * 34 * (ridged(wx / 118, mz / 700, 3, 65) - .55f);
    // the snow couloir that drains the notch
    float cw = 26 + .26f * fmaxf(mz, 0), c = expf(-powf((mx + 12 + .05f * mz) / cw, 2)) * sstep(0, 160, mz) * sstep(1500, 700, mz);
    a -= detail * 55 * c;
    // beds: they rise toward the notch from both sides and break into steps
    float q = a + .44f * fabsf(mx) + 60 * fbm(mx / 420, mz / 420, 3, 81) + 16 * fbm(mx / 90, mz / 90, 2, 82);
    float hold = sstep(-.12f, .25f, fbm(mx / 520, mz / 380, 3, 83)) * (1 - c) * sstep(1950, 2250, a);
    float T1 = 118, f1 = q / T1 - floorf(q / T1); a += detail * .52f * T1 * (sstep(.62f, 1, f1) - f1) * hold;
    float hold2 = (.35f + .65f * sstep(-.2f, .2f, fbm(mx / 180, mz / 140, 3, 84))) * (1 - c) * sstep(1950, 2250, a);
    float T2 = 37, f2 = q / T2 - floorf(q / T2); a += detail * .34f * T2 * (sstep(.66f, 1, f2) - f2) * hold2;
  }
  // the skyline is fixed: whatever the face does, the crest follows the profile
  return a;
}
static float ownMountain(float x, float y) {      // metres; the hill the rider is on
  float d = y >= 0 ? hypotf(x * 1.28f, y) : hypotf(x * 1.1f, y * 1.25f);
  return EYE + 6 - .300f * d - 62 * (1 - expf(-d / 260)) + 60 * fbm(x / 900, y / 900, 4, 31) * sstep(300, 1300, d);
}
// The view: land may only stand so high above the rider's horizon. Ahead lies
// the valley, low hills to the left, taller slopes to the right.
static float viewCap(float x, float y) {
  float r = hypotf(x, y) + 1, az = atan2f(x, y) * 180 / PI;
  float ahead = sstep(62, 34, fabsf(az + 4)), left = sstep(-20, -45, az) * sstep(-150, -110, az), right = sstep(30, 58, az) * sstep(130, 95, az), back = 1 - sstep(130, 95, fabsf(az));
  float a = -16.5f + 13.0f * sstep(2300, 6400, r) + 3.4f * sstep(8000, 11500, r) + 1.6f * sstep(13000, 24000, r);   // straight ahead
  float l = -16 + 13.0f * sstep(1800, 4500, r) + 2.6f * sstep(6000, 9500, r) + 1.9f * sstep(13000, 24000, r);
  float q = -16 + 13 * sstep(1700, 3300, r) + 9.5f * sstep(3000, 5400, r);
  float b = -18 + 17 * sstep(1700, 5000, r) + 3 * sstep(7000, 14000, r);
  float n = ahead + left + right + back + 1e-3f, e = (ahead * a + left * l + right * q + back * b) / n;
  return fmaxf(EYE + r * tanf(e * PI / 180), FLOOR + 30);
}
// Spurs that reach into the valley from both sides, one behind the other:
// crest lines as (km right, km ahead, metres above the sea).
static const float SPUR[][4][3] = {
  {{-6.9f, 4.7f, 2120}, {-4.4f, 3.6f, 1960}, {-2.6f, 3.0f, 1760}, {-1.35f, 2.85f, 1500}},
  {{-9.0f, 8.8f, 2330}, {-5.6f, 7.4f, 2130}, {-3.0f, 6.5f, 1900}, {-1.3f, 5.7f, 1540}},
  {{6.6f, 1.9f, 2640}, {4.6f, 2.35f, 2330}, {3.3f, 2.9f, 1930}, {2.35f, 3.35f, 1500}},
  {{.1f, 7.6f, 2040}, {.3f, 6.7f, 1900}, {.1f, 5.9f, 1720}, {-.1f, 5.35f, 1500}},
  {{9.6f, 8.2f, 2650}, {7.0f, 7.4f, 2380}, {5.2f, 6.7f, 2020}, {4.2f, 6.2f, 1560}},
};
static float spurs(float x, float y) {
  float X = x / 1000 + .22f * fbm(x / 1500, y / 1500, 3, 111), Y = y / 1000 + .22f * fbm(x / 1500 + 7, y / 1500, 3, 112), z = 0;
  for (int k = 0; k < (int)(sizeof SPUR / sizeof SPUR[0]); k++) for (int i = 0; i < 3; i++) {
    const float *a = SPUR[k][i], *b = SPUR[k][i + 1];
    float dx = b[0] - a[0], dy = b[1] - a[1], t = clampf(((X - a[0]) * dx + (Y - a[1]) * dy) / (dx * dx + dy * dy), 0, 1);
    float d = hypotf(X - a[0] - t * dx, Y - a[1] - t * dy) * 1000, h = mixf(a[2], b[2], t);
    z = fmaxf(z, h - .56f * d * d / (d + 130));
  }
  return z;
}
static float macro(float x, float y) {            // the shape the ice left: no rivers yet
  float X = x / 1000, Y = y / 1000, r = hypotf(X, Y), dv = valleyDist(X, Y);
  float far = sstep(9, 15, r), left = sstep(-1, -6, X);
  // near: hills that reach from the valley floor up to where the view allows
  float wx = X + .9f * fbm(X / 3.1f, Y / 3.1f, 3, 11), wy = Y + .9f * fbm(X / 3.1f + 9, Y / 3.1f, 3, 12), L = 4.2f - .8f * left;
  float R = ridged(wx / L, wy / L, 3, 13), hill = sstep(.10f, .86f, R);
  float wall = 1 - expf(-powf(dv / (1.15f - .25f * left), 2.2f));
  float cap = viewCap(x, y), zn = FLOOR - 1.5f * r * (1 - wall) + wall * (30 + (cap + 40 - FLOOR) * (.10f + .92f * hill)) + 26 * fbm(X / .8f, Y / .8f, 4, 15) * wall;
  // far: whole ranges, tall and well apart
  float ux = X + 3 * fbm(X / 14, Y / 14, 3, 16), uy = Y + 3 * fbm(X / 14 + 5, Y / 14, 3, 17);
  float Q = ridged(ux / 13, uy / 13, 4, 18), zf = 1440 - 1.5f * r + (1 - expf(-powf(dv / 1.7f, 2.2f))) * (1450 + 450 * sstep(16, 30, r)) * powf(sstep(.02f, .95f, Q), 1.25f) * (.75f + .5f * sstep(-.4f, .4f, fbm(X / 21, Y / 21, 2, 19)));
  return mixf(zn, zf, far);
}

// ---------- which ground is it ----------
static inline float treeline(float x, float y) { return 1930 + 150 * fbm(x / 1100, y / 1100, 3, 91); }
// 0..1: how much of the ground the forest covers here
static float forestAt(float x, float y, float z, float slope) {
  float X = x / 1000, Y = y / 1000, dv = valleyDist(X, Y);
  float f = sstep(60, -110, z - treeline(x, y)) * sstep(.95f, .78f, slope);
  float glade = fbm(x / 780, y / 780, 5, 93) + .45f * fbm(x / 170, y / 170, 4, 94);
  f *= sstep(.21f, .06f, glade);                                              // pastures
  float track = ridged(x / 520 + .4f * fbm(x / 300, y / 300, 2, 96), y / 2600, 2, 97);
  f *= 1 - sstep(.80f, .90f, track) * sstep(.42f, .60f, slope);               // avalanche tracks on the steep sides
  float flat = sstep(1.0f, .45f, dv) * sstep(FLOOR + 130, FLOOR + 40, z);      // the valley floor is farmed: only copses
  f *= 1 - flat * sstep(-.42f, -.12f, -fbm(x / 210, y / 210, 4, 95));
  return f;
}

// ---------- villages: houses with lit windows ----------
typedef struct { float x, y, w, l, h, yaw; } House;
static House HS[900]; static int nHS = 0;
static void village(float cx, float cy, int n, float r, unsigned seed) {
  for (int i = 0; i < n * 6 && n > 0 && nHS < 880; i++) {
    float a = hash1(i, 1, seed) * 2 * PI, q = powf(hash1(i, 2, seed), .8f) * r;
    float x = cx + cosf(a) * q * 1.7f, y = cy + sinf(a) * q * .8f;
    if (lakeDist(x / 1000, y / 1000) < .03f) continue;
    int ok = 1; for (int j = 0; j < nHS; j++) if (hypotf(HS[j].x - x, HS[j].y - y) < 24) ok = 0;
    if (!ok) continue;
    HS[nHS++] = (House){x, y, 9 + 5 * hash1(i, 3, seed), 11 + 8 * hash1(i, 4, seed), 6.5f + 4 * hash1(i, 5, seed), hash1(i, 6, seed) * PI};
    if (--n == 0) break;
  }
}

static Grid G0, G1, G2;
static float landRaw(float x, float y) {
  float e2 = insideKm(&G2, x, y), e1 = insideKm(&G1, x, y);
  if (e2 > 600) return sampleB(&G2, G2.z, x, y);
  float z = e1 > 0 ? sampleB(&G1, G1.z, x, y) : 0;
  if (e1 < 1500) { float z0 = sampleB(&G0, G0.z, x, y); z = e1 > 0 ? mixf(z0, z, sstep(0, 1500, e1)) : z0; }
  if (e2 > 0) z = mixf(z, sampleB(&G2, G2.z, x, y), sstep(0, 600, e2));
  return z;
}

// per-cell light, computed on the grids
typedef struct { float *s[3], *sky; } Light;
static Light L0, L1, L2;
// azimuth (right of downhill) and elevation, degrees. A little further to the side
// than the suns in the sky, so that the faces turned to the rider catch some light.
static const float SUNS[3][2] = {{-80, 7}, {-60, 32}, {64, 13}};
static float marchHorizon(float x, float y, float z, float ax, float ay, float first, float reach) {
  float best = -1; for (float r = first; r < reach; r *= 1.045f, r += first * .35f) {
    float h = landRaw(x + ax * r, y + ay * r) - r * r * 6.8e-8f; float t = (h - z) / r; if (t > best) best = t; if (3300 - z < best * r) break;
  }
  return best;
}
static void lightGrid(const Grid *g, Light *L, float reach) {
  size_t n = (size_t)g->w * g->h; for (int k = 0; k < 3; k++) L->s[k] = malloc(4 * n); L->sky = malloc(4 * n);
  #pragma omp parallel for schedule(dynamic, 8)
  for (int j = 0; j < g->h; j++) for (int i = 0; i < g->w; i++) {
    float x = g->x0 + i * g->d, y = g->y0 + j * g->d, z = g->z[(size_t)j * g->w + i] + 1.5f; size_t c = (size_t)j * g->w + i;
    for (int k = 0; k < 3; k++) {
      float a = SUNS[k][0] * PI / 180, e = tanf(SUNS[k][1] * PI / 180);
      float t = marchHorizon(x, y, z, sinf(a), cosf(a), g->d, reach);
      L->s[k][c] = sstep(e + .011f, e - .011f, t);
    }
    float v = 0; for (int q = 0; q < 10; q++) { float a = (q + .5f) * 2 * PI / 10, t = fmaxf(0, marchHorizon(x, y, z, sinf(a), cosf(a), g->d, fminf(reach, 2500))); v += 1 - t / sqrtf(1 + t * t); }
    L->sky[c] = v / 10;
  }
}

int main(int argc, char **argv) {
  const char *out = argc > 1 ? argv[1] : "."; int W = argc > 2 ? atoi(argv[2]) : 4096, H = argc > 3 ? atoi(argv[3]) : 684;
  double t0 = omp_get_wtime(); char path[600];

  // 1. the far country
  G0 = grid(-56000, 56000, -50000, 56000, 100);
  #pragma omp parallel for schedule(static)
  for (int j = 0; j < G0.h; j++) for (int i = 0; i < G0.w; i++) G0.z[(size_t)j * G0.w + i] = macro(G0.x0 + i * G0.d, G0.y0 + j * G0.d);
  erode(&G0, 30, .0030f, .85f, .006f);
  // what the ice sharpened: arêtes and horns finer than the rivers' net
  #pragma omp parallel for schedule(static)
  for (int j = 0; j < G0.h; j++) for (int i = 0; i < G0.w; i++) {
    float x = G0.x0 + i * G0.d, y = G0.y0 + j * G0.d, r = hypotf(x, y); float *z = &G0.z[(size_t)j * G0.w + i];
    float up = sstep(1700, 2500, *z) * sstep(9000, 14000, r);
    *z += up * (330 * (ridged(x / 2300, y / 2300, 5, 51) - .5f) + 120 * (ridged(x / 700, y / 700, 3, 57) - .5f));
  }
  fprintf(stderr, "far country %.1fs\n", omp_get_wtime() - t0);

  // 2. the valley and the ranges around it
  G1 = grid(-19000, 19000, -8000, 20000, 40);
  #pragma omp parallel for schedule(static)
  for (int j = 0; j < G1.h; j++) for (int i = 0; i < G1.w; i++) {
    float x = G1.x0 + i * G1.d, y = G1.y0 + j * G1.d, X = x / 1000, Y = y / 1000, dv = valleyDist(X, Y);
    float z = sampleC(&G0, G0.z, x, y);
    z += (90 * (ridged(X / 1.7f, Y / 1.7f, 4, 21) - .5f) + 26 * fbm(X / .5f, Y / .5f, 4, 22)) * (1 - expf(-powf(dv / 1.0f, 2)));
    z = smaxf(z, spurs(x, y), 20);
    float own = ownMountain(x, y), m = massif(x, y, 0), rr = hypotf(x, y);
    z = -smaxf(-z, -fmaxf(viewCap(x, y) + 140 * sstep(1500, 4000, rr), spurs(x, y) + 40), 40);
    z = smaxf(mixf(z, FLOOR, sstep(2400, 900, rr)), own, 25);                 // our hill
    if (m > 0) z = smaxf(z, m, 30);
    float fl = sstep(.85f, .25f, dv) * sstep(FLOOR + 120, FLOOR + 20, own); z = mixf(z, FLOOR + 6 + 50 * dv, fl);      // the flat valley floor
    G1.z[(size_t)j * G1.w + i] = z;
    float mx, mz; toMassif(x, y, &mx, &mz);
    G1.fix[(size_t)j * G1.w + i] = fmaxf(sstep(1500, 700, hypotf(mx, mz * 1.1f)), sstep(2600, 1200, hypotf(x, y)) * .8f);
  }
  erode(&G1, 55, .0024f, .78f, .008f);
  fprintf(stderr, "valley %.1fs\n", omp_get_wtime() - t0);

  // 3. the slopes that face the rider
  G2 = grid(-7000, 9500, 300, 11500, 10);
  #pragma omp parallel for schedule(static)
  for (int j = 0; j < G2.h; j++) for (int i = 0; i < G2.w; i++) {
    float x = G2.x0 + i * G2.d, y = G2.y0 + j * G2.d, X = x / 1000, Y = y / 1000, dv = valleyDist(X, Y);
    float z = sampleC(&G1, G1.z, x, y), hill = 1 - expf(-powf(dv / .9f, 2));
    float high = sstep(1750, 2250, z); z += hill * ((30 + 55 * high) * (ridged(X / .62f + .2f * fbm(X / .5f, Y / .5f, 2, 43), Y / .62f, 4, 41) - .5f) + (8 + 14 * high) * fbm(X / .13f, Y / .13f, 4, 42));
    float m = massif(x, y, 1), mx, mz; toMassif(x, y, &mx, &mz);
    float near = sstep(2600, 1500, hypotf(mx, mz * .9f));
    if (m > 0) z = mixf(z, smaxf(z - 60 * near, m, 14), 1);
    G2.z[(size_t)j * G2.w + i] = z;
    G2.fix[(size_t)j * G2.w + i] = fmaxf(near * .72f, sstep(1700, 900, hypotf(x, y)) * .7f);
  }
  erode(&G2, 22, .0011f, .92f, .006f);
  // lock the skyline: raise or lower each line of the crest to the profile
  for (int it = 0; it < 2; it++) {
    int K = 1300; static float top[2601];
    #pragma omp parallel for schedule(dynamic, 16)
    for (int a = -K; a <= K; a++) {
      float mx = a, best = 0; for (float mz = -260; mz < 260; mz += 5) { float x = MR * sinf(MB) + mx * cosf(MB) - mz * sinf(MB), y = MR * cosf(MB) - mx * sinf(MB) - mz * cosf(MB); best = fmaxf(best, sampleB(&G2, G2.z, x, y)); }
      top[a + K] = crestAt(mx) - best;
    }
    #pragma omp parallel for schedule(static)
    for (int j = 0; j < G2.h; j++) for (int i = 0; i < G2.w; i++) {
      float mx, mz; toMassif(G2.x0 + i * G2.d, G2.y0 + j * G2.d, &mx, &mz);
      if (fabsf(mx) >= K || fabsf(mz) > 700) continue;
      int a = (int)floorf(mx); float D = mixf(top[a + K], top[a + K + 1], mx - a) * sstep(1300, 1150, fabsf(mx));
      G2.z[(size_t)j * G2.w + i] += D * expf(-powf(mz / 170, 2));
    }
  }
  // the lake lies flat
  #pragma omp parallel for schedule(static)
  for (int j = 0; j < G2.h; j++) for (int i = 0; i < G2.w; i++) {
    float x = G2.x0 + i * G2.d, y = G2.y0 + j * G2.d, l = lakeDist(x / 1000, y / 1000); float *z = &G2.z[(size_t)j * G2.w + i];
    if (l < .5f) *z = mixf(FLOOR, fmaxf(*z, FLOOR + 1), sstep(-.004f, .5f, l) * .999f);
  }
  fprintf(stderr, "faces %.1fs\n", omp_get_wtime() - t0);
  village(1500, 3780, 60, 330, 1001); village(2900, 4260, 22, 170, 1002); village(4050, 5250, 34, 260, 1003);
  village(250, 4080, 34, 300, 1004); village(-1500, 4080, 20, 260, 1005); village(-3600, 4180, 26, 300, 1006); village(2620, 4520, 10, 80, 1007);

  // 4. light
  lightGrid(&G2, &L2, 9000); lightGrid(&G1, &L1, 16000); lightGrid(&G0, &L0, 26000);
  fprintf(stderr, "light %.1fs, %d houses\n", omp_get_wtime() - t0, nHS);

  // 5. the photograph: every column walks outward, front to back
  enum { CH = 9 };                                 // sun 0..2, sky, rock, forest, emission, distance, water
  const int SX = 3, SY = 4; const float EL0 = -24, EL1 = 12;
  float *img = calloc((size_t)W * H * (CH + 1), 4);
  House *hs = HS; int nh = nHS;
  #pragma omp parallel for schedule(dynamic, 8)
  for (int px = 0; px < W; px++) {
    int VH = H * SY; float *best = malloc(4L * VH * (CH + 1)); float *acc = calloc((size_t)H * (CH + 1), 4);
    for (int sx = 0; sx < SX; sx++) {
      memset(best, 0, 4L * VH * (CH + 1));
      float u = (px + (sx + .5f) / SX) / W * 2 - 1, au = fabsf(u);
      float az = (au < .7f ? au / .7f * 75 : 75 + (au - .7f) / .3f * 105) * (u < 0 ? -1 : 1) * PI / 180;     // the front half gets most of the pixels
      float sa = sinf(az), ca = cosf(az), front = au < .72f ? 1 : 3; int top = 0;                         // rows filled so far, from the bottom
      for (float r = 240; r < 55000 && top < VH; r += fmaxf(.4f, r * .00052f) * front) {
        float x = sa * r, y = ca * r, z = landRaw(x, y), base = z;
        float X = x / 1000, Y = y / 1000;
        const Grid *g; const Light *L; if (insideKm(&G2, x, y) > 300) { g = &G2; L = &L2; } else if (insideKm(&G1, x, y) > 500) { g = &G1; L = &L1; } else { g = &G0; L = &L0; }
        float dd = g->d * .75f, zx = (landRaw(x + dd, y) - landRaw(x - dd, y)) / (2 * dd), zy = (landRaw(x, y + dd) - landRaw(x, y - dd)) / (2 * dd);
        float slope = hypotf(zx, zy), lake = r > 3500 && r < 8500 && X > 0 ? lakeDist(X, Y) : 1;
        float canopy = 0, tone = .5f, conex = 0, coney = 0, part = 0; int tree = 0;
        float F = lake > .012f ? forestAt(x, y, z, slope) : 0;
        if (F > .02f) {
          float cell = 6.2f; int ix = (int)floorf(x / cell), iy = (int)floorf(y / cell);
          for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) {
            int cx = ix + a, cy = iy + b; if (hash1(cx, cy, 201) > F * 1.02f) continue;
            float tx = (cx + .15f + .7f * hash1(cx, cy, 202)) * cell, ty = (cy + .15f + .7f * hash1(cx, cy, 203)) * cell;
            float th = 11 + 13 * hash1(cx, cy, 204) * (.55f + .45f * hash1(cx >> 3, cy >> 3, 205)); th *= sstep(120, -160, z - treeline(x, y)) * .45f + .55f;
            float rad = th * .17f + .5f, q = hypotf(x - tx, y - ty); if (q > rad) continue;
            float hh = th * (1 - q / rad); if (hh > canopy) { canopy = hh; tree = 1; tone = hash1(cx, cy, 206); conex = (x - tx) / rad; coney = (y - ty) / rad; part = hh / th; }
          }
        }
        // houses stand in the villages
        int house = 0; float hy = 0, hyaw = 0; int hid = 0;
        if (r > 3300 && r < 8600 && fabsf(X) < 6.5f) for (int q = 0; q < nh; q++) {
          float dx = x - hs[q].x, dy = y - hs[q].y; if (fabsf(dx) > 18 || fabsf(dy) > 18) continue;
          float c = cosf(hs[q].yaw), s = sinf(hs[q].yaw), a = dx * c + dy * s, b = -dx * s + dy * c;
          if (fabsf(a) < hs[q].w * .5f && fabsf(b) < hs[q].l * .5f) { house = 1; hy = hs[q].h + (hs[q].w * .5f - fabsf(a)) * .42f; hyaw = hs[q].yaw; hid = q; canopy = 0; tree = 0; }
        }
        float ztop = base + (house ? hy : canopy), el = atan2f(ztop - EYE - r * r * 6.8e-8f, r) * 180 / PI;
        int row = (int)((el - EL0) / (EL1 - EL0) * VH); if (row <= top) continue; if (row > VH) row = VH;

        float c[CH]; float nl = 1 / sqrtf(1 + zx * zx + zy * zy), n[3] = {-zx * nl, -zy * nl, nl};
        float vis[3], sky = sampleB(g, L->sky, x, y); for (int k = 0; k < 3; k++) vis[k] = sampleB(g, L->s[k], x, y);
        float alb, rock = 0, forest = 0, emit = 0, water = 0;
        if (lake <= 0) { alb = 0; water = 1; }
        else if (tree) {
          // dark needles, snow lying on the upper side of the boughs
          float load = .05f + .15f * tone * sstep(1500, 1950, z), snow = load * (.6f + .8f * hash1((int)floorf(x * .8f), (int)floorf(ztop * .7f), 207));
          forest = 1 - snow; alb = .030f + .022f * tone + .72f * snow;
          float cl = sqrtf(conex * conex + coney * coney) + 1e-4f, k = .93f; k = .62f; n[0] = conex / cl * k; n[1] = coney / cl * k; n[2] = .78f; sky *= .45f + .55f * part;
          for (int s = 0; s < 3; s++) vis[s] *= .25f + .75f * sstep(0, .55f, part);
        } else if (house) {
          int roof = ztop > base + hs[hid].h - .1f; alb = roof ? .82f : .10f; forest = roof ? 0 : .0f; rock = roof ? 0 : 1;
          n[0] = roof ? .3f * cosf(hyaw) : -sa; n[1] = roof ? .3f * sinf(hyaw) : -ca; n[2] = roof ? .93f : .1f;
        } else {
          // snow lies until the rock is too steep to hold it: on the ledges between the beds, where the beds
          // show, and in the gullies that water has cut down the face
          float q = z + .30f * fabsf(x - MR * sinf(MB)) + 60 * fbm(x / 420, y / 420, 3, 107) + 14 * fbm(x / 60, y / 60, 2, 109);
          float show = sstep(-.12f, .28f, fbm(x / 430 + 3, z / 230, 3, 108)), bed = beds(q, 111);
          float gully = ridged(x / 95 + .35f * fbm(x / 60, z / 90, 2, 113), z / 620, 3, 112) - .45f;
          float hold = 49 + 6 * sstep(2500, 2950, z) + 8 * fbm(x / 70, y / 70, 4, 101) + 9 * fbm(x / 21, z / 13, 3, 102) + (1.5f + 6.5f * show) * bed * sstep(1900, 2300, z) + 11 * gully;
          float deg = atanf(slope) * 180 / PI; rock = sstep(hold - 1.8f, hold + 1.8f, deg);
          if (r > 11000) rock = sstep(hold - 14, hold + 2, deg + 6 * fbm(x / 260, y / 260, 3, 103));       // coarser map, gentler slopes
          float ra = .27f * (.93f + .20f * beds(q * .8f + 40, 121) + .55f * fbm(x / 23, z / 23, 3, 105));
          alb = mixf(.90f + .03f * fbm(x / 40, y / 40, 2, 106), ra, rock);
          if (F > .02f) { sky *= 1 - .38f * F; for (int s = 0; s < 3; s++) vis[s] *= 1 - .72f * F; }      // the ground between the trunks
        }
        if (house) { float w = hash1((int)floorf((x + y) * .42f), hid * 7 + (int)floorf((ztop - base) * .45f), 301); emit = ztop < base + hs[hid].h - .8f && w > .42f ? .6f + .4f * w : 0; }
        for (int k = 0; k < 3; k++) {
          float a = SUNS[k][0] * PI / 180, e = SUNS[k][1] * PI / 180, d = n[0] * sinf(a) * cosf(e) + n[1] * cosf(a) * cosf(e) + n[2] * sinf(e);
          c[k] = alb * fmaxf(0, d) * vis[k];
        }
        c[3] = alb * sky * (.55f + .45f * n[2]); c[4] = rock * (alb > 0); c[5] = forest; c[6] = emit; c[7] = logf(fmaxf(r, 600) / 600) / logf(100.f); c[8] = water;
        for (int q = top; q < row; q++) { float *p = best + (size_t)q * (CH + 1); for (int k = 0; k < CH; k++) p[k] = c[k]; p[CH] = 1; }
        top = row;
      }
      for (int q = 0; q < VH; q++) { float *a = acc + (size_t)(q / SY) * (CH + 1), *b = best + (size_t)q * (CH + 1); for (int k = 0; k <= CH; k++) a[k] += b[k]; }
    }
    for (int y = 0; y < H; y++) { float *a = acc + (size_t)y * (CH + 1), cov = a[CH], *o = img + ((size_t)(H - 1 - y) * W + px) * (CH + 1); for (int k = 0; k < CH; k++) o[k] = cov > 0 ? a[k] / cov : 0; o[CH] = cov / (SX * SY); }
    free(best); free(acc);
  }
  fprintf(stderr, "picture %.1fs\n", omp_get_wtime() - t0);
  snprintf(path, sizeof path, "%s/pano.f32", out); FILE *f = fopen(path, "wb"); fwrite(img, 4, (size_t)W * H * (CH + 1), f); fclose(f);
  snprintf(path, sizeof path, "%s/pano.txt", out); f = fopen(path, "w"); fprintf(f, "%d %d %d %g %g\n", W, H, CH + 1, EL0, EL1); fclose(f);
  // height map previews
  snprintf(path, sizeof path, "%s/g2.f32", out); f = fopen(path, "wb"); fwrite(G2.z, 4, (size_t)G2.w * G2.h, f); fclose(f);
  snprintf(path, sizeof path, "%s/g1.f32", out); f = fopen(path, "wb"); fwrite(G1.z, 4, (size_t)G1.w * G1.h, f); fclose(f);
  fprintf(stderr, "G2 %dx%d G1 %dx%d\n", G2.w, G2.h, G1.w, G1.h);
  return 0;
}
