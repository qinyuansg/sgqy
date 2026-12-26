/* spruce.c — grows snow-laden spruces and photographs them for the game.
 *
 *   gcc -O3 -march=native -ffast-math -fopenmp spruce.c -lm -o spruce
 *   ./spruce <outdir>          writes trees.f32 and boughs.f32
 *   python3 spruce.py <outdir> ../js/tex
 *
 * A tree is some 250 boughs; every bough carries side twigs, every twig carries
 * hanging branchlets and needles, and on top of it all lie pillows of snow.
 * Everything is drawn into a depth buffer three times finer than the picture.
 * Output per pixel: snow, tone, alpha, nx, ny, open sky (6 floats).
 *
 * trees.f32   1024 × 1024: four trees side by side, 5.6 m × 22.4 m each
 * boughs.f32  1024 × 512:  boughs from above with much, some (top row) and hardly any snow
 *             (bottom left), and the branchlets that hang below one, from the side
 *             (bottom right), 2.56 m × 1.28 m each
 */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>

#define PI 3.14159265f
#define SS 3
typedef struct { float x, y, z; } V;
static unsigned rs = 1;
static float rnd(void) { rs ^= rs << 13; rs ^= rs >> 17; rs ^= rs << 5; return (rs & 0xffffff) / 16777216.f; }
static float rr(float a, float b) { return a + (b - a) * rnd(); }
static float clampf(float v, float a, float b) { return v < a ? a : v > b ? b : v; }
static float sstep(float a, float b, float v) { float t = clampf((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }

/* ---------- the picture being drawn ---------- */
static int W, H;                      /* fine pixels */
static float PX;                      /* metres per fine pixel */
static float U0, V0;                  /* metres at the left / bottom edge */
static float *zb, *snow, *tone, *nxb, *nyb, *nzb;
static V *pt;
static int view;                      /* 0: from the front (u = x, v = y, depth = z) · 1: from above (u = x, v = z, depth = y) */
static void openPicture(int w, int h, float px, float u0, float v0, int vw) {
  W = w * SS; H = h * SS; PX = px / SS; U0 = u0; V0 = v0; view = vw;
  long n = (long)W * H;
  zb = malloc(4 * n); snow = calloc(n, 4); tone = calloc(n, 4); nxb = calloc(n, 4); nyb = calloc(n, 4); nzb = calloc(n, 4); pt = malloc(sizeof(V) * n);
  for (long i = 0; i < n; i++) zb[i] = -1e9f;
}
static void closePicture(void) { free(zb); free(snow); free(tone); free(nxb); free(nyb); free(nzb); free(pt); }

/* density grid of the whole plant, for the shade inside it */
#define VX 0.1f
#define GX 72
#define GY 240
static float grid[GX * GX * GY];
static void fill3(V p, float k) {
  int i = (int)((p.x) / VX + GX / 2), j = (int)(p.y / VX), l = (int)(p.z / VX + GX / 2);
  if (i >= 0 && i < GX && l >= 0 && l < GX && j >= 0 && j < GY) grid[(j * GX + l) * GX + i] += k;
}

static void sphere(V p, float r, float sn, float tn) {
  float u = view ? p.x : p.x, v = view ? p.z : p.y, w = view ? p.y : p.z;
  float cu = (u - U0) / PX, cv = (v - V0) / PX, R = r / PX;
  int x0 = (int)floorf(cu - R), x1 = (int)ceilf(cu + R), y0 = (int)floorf(cv - R), y1 = (int)ceilf(cv + R);
  fill3(p, sn > .5f ? 14 * r * r * r / (VX * VX * VX) : 5 * r * r / (VX * VX));
  for (int y = y0 < 0 ? 0 : y0; y <= y1 && y < H; y++) for (int x = x0 < 0 ? 0 : x0; x <= x1 && x < W; x++) {
    float du = (x + .5f - cu) / R, dv = (y + .5f - cv) / R, q = 1 - du * du - dv * dv;
    if (q <= 0) continue;
    float dz = sqrtf(q), d = w + dz * r; long i = (long)y * W + x;
    if (d <= zb[i]) continue;
    zb[i] = d; snow[i] = sn; tone[i] = tn; nxb[i] = du; nyb[i] = dv; nzb[i] = dz;
    float a = u + du * r, b = v + dv * r;
    pt[i] = view ? (V){a, d, b} : (V){a, b, d};
  }
}
/* a needle or a bare twig: a line about one fine pixel wide */
static void line(V a, V b, float tn, V n) {
  float ua = a.x, va = view ? a.z : a.y, wa = view ? a.y : a.z, ub = b.x, vb = view ? b.z : b.y, wb = view ? b.y : b.z;
  float len = fmaxf(fabsf(ub - ua), fabsf(vb - va)) / PX; int m = (int)len + 1;
  float nu = n.x, nv = view ? n.z : n.y, nw = view ? n.y : n.z;
  for (int k = 0; k <= m; k++) {
    float t = (float)k / m, u = ua + (ub - ua) * t, v = va + (vb - va) * t, w = wa + (wb - wa) * t;
    int x = (int)((u - U0) / PX), y = (int)((v - V0) / PX);
    if (x < 0 || y < 0 || x >= W || y >= H) continue;
    long i = (long)y * W + x;
    if (w <= zb[i]) continue;
    zb[i] = w; snow[i] = 0; tone[i] = tn; nxb[i] = nu; nyb[i] = nv; nzb[i] = nw;
    pt[i] = view ? (V){u, w, v} : (V){u, v, w};
  }
}

/* ---------- a bough ---------- */
static V O, Ex, Ey, Ez;               /* its frame: outward, up, sideways */
static V at(float x, float y, float z) { return (V){O.x + Ex.x * x + Ey.x * y + Ez.x * z, O.y + Ex.y * x + Ey.y * y + Ez.y * z, O.z + Ex.z * x + Ey.z * y + Ez.z * z}; }
static void needles(V a, V b, float dens, float nl, float tn) {
  float dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, len = sqrtf(dx * dx + dy * dy + dz * dz);
  int m = (int)(len * dens) + 1;
  fill3((V){(a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2}, len * .30f);
  line(a, b, tn * .7f, (V){0, .7f, .7f});
  for (int i = 0; i < m; i++) {
    float t = rnd(); V p = {a.x + dx * t, a.y + dy * t, a.z + dz * t};
    V r = {rr(-1, 1), rr(-1, 1), rr(-1, 1)}; float l = sqrtf(r.x * r.x + r.y * r.y + r.z * r.z) + 1e-3f; r.x /= l; r.y /= l; r.z /= l;
    V q = {p.x + (r.x + .55f * dx / len) * nl, p.y + (r.y + .55f * dy / len) * nl, p.z + (r.z + .55f * dz / len) * nl};
    line(p, q, tn * rr(.65f, 1.3f), (V){r.x * .5f, r.y * .5f + .35f, fabsf(r.z) * .5f + .4f});
  }
}
/* L length · load how much snow it carries 0…1 · fine 1 near, 0 for whole trees · what: 1 top, 2 curtain, 3 both */
static void bough(float L, float load, float droop, int fine, int what, float shadeTone) {
  float bend = rr(.8f, 1.2f) * droop, lift = rr(.02f, .10f), sway = rr(-.10f, .10f);
  float dens = fine ? 900 : 170, nl = fine ? .013f : .017f;
  int n = (int)(L / (fine ? .042f : .065f));
  float px = 0, py = 0, pz = 0, ph = rr(0, 6.28f), ph2 = rr(0, 6.28f);
  for (int i = 1; i <= n; i++) {
    float t = (float)i / n, x = L * t * (1 - .10f * bend * t), y = L * (lift * t - bend * t * t * (1 - .38f * t)), z = L * sway * t * t;
    float tn = shadeTone * rr(.75f, 1.2f);
    if (what & 1) needles(at(px, py, pz), at(x, y, z), dens, nl, tn * .8f);
    if (i % 2 == 0 && t < .4f && (what & 1)) sphere(at(x, y - .01f, z), .012f * (1 - t) + .004f, 0, 2);
    /* pillows of snow along the back of the bough, thick in the middle, gone at the very tip */
    float lump = .5f + .5f * sinf(ph + t * L * 5.2f) * (.6f + .4f * sinf(ph2 + t * L * 2.3f));
    float hold = load * sstep(0, .10f, t) * (1 - sstep(.80f, .99f, t));
    if ((what & 1) && rnd() < hold * sstep(.08f, .3f, lump)) for (int k = 0; k < 2; k++) {
      float r = (.034f + .075f * lump) * (.5f + .5f * L / 2.4f) * (1 - .45f * t) * rr(.8f, 1.15f);
      sphere(at(x + rr(-.02f, .02f), y + r * .45f, z + rr(-.06f, .06f) * (1 - .6f * t)), r, 1, rr(.9f, 1));
    }
    /* side twigs, left and right in turn, feather-shaped as a whole */
    float side = i & 1 ? 1 : -1, sl = L * .36f * powf(1 - t, .72f) * sstep(0, .16f, t) * rr(.75f, 1.15f) + .05f;
    float ang = rr(.72f, .98f), cx = cosf(ang), sx = sinf(ang) * side, hang = rr(.35f, .75f) * droop + .08f;
    int m = (int)(sl / (fine ? .035f : .055f)) + 1; float qx = x, qy = y, qz = z;
    float tl = load * sstep(.10f, .42f, lump + rr(-.12f, .12f));
    for (int j = 1; j <= m; j++) {
      float s = (float)j / m, l = sl * s, wx = x + cx * l, wy = y - hang * l * s, wz = z + sx * l;
      if (what & 1) needles(at(qx, qy, qz), at(wx, wy, wz), dens, nl, tn);
      if ((what & 1) && rnd() < tl * (1 - sstep(.55f, .9f, s)) * 1.2f) {
        float r = (.034f + .030f * rnd()) * (1 - .45f * s) * (.6f + .4f * L / 2.4f);
        sphere(at(wx, wy + r * .5f, wz), r * (.8f + .35f * lump), 1, rr(.88f, 1));
      }
      /* tertiary twigs, forward and to both sides */
      if (what & 1) if (sl > .16f && j < m) for (int k = -1; k <= 1; k += 2) {
        float tl2 = sl * .30f * (1 - s * .7f) * rr(.6f, 1.1f), a2 = ang * side + k * .75f;
        V e = at(wx + cosf(a2) * tl2, wy - tl2 * .35f, wz + sinf(a2) * tl2);
        needles(at(wx, wy, wz), e, dens, nl, tn * rr(.8f, 1.25f));
        if (rnd() < tl * .45f) sphere(at(wx + cosf(a2) * tl2 * .4f, wy + .01f, wz + sinf(a2) * tl2 * .4f), rr(.022f, .036f), 1, 1);
      }
      /* branchlets hanging from the twig like a curtain */
      if ((what & 2) && rnd() < (fine ? .9f : .55f)) {
        float hl = rr(.14f, .50f) * (.35f + .65f * L / 2.4f) * (1 - .6f * t) * (1 - .3f * s); V a = at(wx, wy, wz), b = {a.x + rr(-.03f, .03f), a.y - hl * .5f, a.z + rr(-.03f, .03f)}, c = {b.x + rr(-.02f, .02f), a.y - hl, b.z + rr(-.02f, .02f)};
        needles(a, b, dens, nl, tn * rr(.7f, 1.05f)); needles(b, c, dens, nl, tn * rr(.8f, 1.2f));
        if (rnd() < load * .05f) sphere(b, rr(.012f, .022f), 1, 1);
      }
      qx = wx; qy = wy; qz = wz;
    }
    px = x; py = y; pz = z;
  }
}

/* ---------- a tree ---------- */
static void frame(float az, float tilt, V o) {
  float c = cosf(az), s = sinf(az), ct = cosf(tilt), st = sinf(tilt);
  O = o; Ex = (V){c * ct, st, s * ct}; Ey = (V){-c * st, ct, -s * st}; Ez = (V){-s, 0, c};
}
static void tree(float cx, float h, float rmax, float load, float open, unsigned seed) {
  rs = seed; for (int i = 0; i < 20; i++) rnd();
  /* trunk */
  float lean = rr(-.012f, .012f);
  for (float y = 0; y < h; y += .03f) { float r = .010f + (.012f * h) * powf(1 - y / h, .9f); sphere((V){cx + lean * y, y, 0}, r, 0, 2 * rr(.85f, 1.1f)); }
  float y0 = open * h, az = rr(0, 6.28f);
  for (float y = y0; y < h - .10f; ) {
    float f = (h - y) / (h - y0);
    float tier = rr(.80f, 1.10f) * (.92f + .12f * sinf(y * 1.3f + seed));      /* good years and bad ones */
    int n = 5 + (int)(3.2f * sstep(.05f, .5f, f) + rnd());
    for (int k = 0; k < n + 2; k++) {
      int weak = k >= n;                                                      /* a few small ones between the whorls */
      float L = rmax * (powf(f, .74f) * 1.02f - .12f * sstep(.85f, 1, f)) * tier * rr(.80f, 1.10f) * (weak ? .62f : 1) + .09f;
      float tilt = .60f * (1 - sstep(.02f, .20f, f)) - .08f - .40f * load * sstep(.08f, .6f, f) + rr(-.09f, .09f);
      float yy = y + (weak ? rr(.15f, .3f) : rr(-.045f, .045f)) * (.5f + .5f * f);
      az += weak ? 2.4f : 6.2832f / n + rr(-.22f, .22f);
      if (yy > h - .06f) continue;
      frame(az, tilt, (V){cx + lean * yy, yy, 0});
      bough(L, load * rr(.55f, 1.15f), .15f + .27f * sstep(.1f, .8f, f), 0, 3, rr(.75f, 1.1f));
    }
    az += rr(.3f, .9f);
    y += rr(.40f, .56f) * (.38f + .62f * powf(f, .6f));
  }
  sphere((V){cx + lean * h, h - .02f, 0}, .045f, 1, 1); sphere((V){cx + lean * h, h + .06f, 0}, .03f, 1, 1);
}

/* open sky at a point: how much light gets through the plant from above and the sides */
static float openSky(V p) {
  static V dirs[24]; static int nd = 0;
  #pragma omp critical
  if (!nd) { for (int i = 0; i < 24; i++) { float u = (i + .5f) / 24, a = i * 2.39996f, y = u * 1.1f - .1f, r = sqrtf(fmaxf(0, 1 - y * y)); dirs[i] = (V){cosf(a) * r, y, sinf(a) * r}; } nd = 24; }
  float sum = 0, wsum = 0;
  for (int k = 0; k < 24; k++) {
    float t = 0, w = .35f + .65f * dirs[k].y; if (w < .1f) w = .1f;
    for (float l = .14f; l < 2.6f; l += .1f) {
      int i = (int)((p.x + dirs[k].x * l) / VX + GX / 2), j = (int)((p.y + dirs[k].y * l) / VX), m = (int)((p.z + dirs[k].z * l) / VX + GX / 2);
      if (i < 0 || i >= GX || m < 0 || m >= GX || j < 0 || j >= GY) break;
      t += grid[(j * GX + m) * GX + i] * VX;
    }
    sum += w * expf(-1.15f * t); wsum += w;
  }
  return sum / wsum;
}

/* smooth the snow so that pillows read as pillows, then shrink SS × SS → 1 */
static void develop(float *out, int ow, int ox, int oy, float gridU) {
  int w = W / SS, h = H / SS;
  float *hx = malloc(4L * W * H), *hy = malloc(4L * W * H);
  int R = view ? 13 : 4;
  if (view) {
    int C = 8; unsigned char *add = calloc((long)W * H, 1); float *dz = malloc(4L * W * H);
    #pragma omp parallel for schedule(dynamic, 16)
    for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) {
      long i = (long)y * W + x; if (snow[i] > .5f) continue;
      float n = 0, m = 0, z = 0, a = 0, b = 0;
      for (int dy = -C; dy <= C; dy++) for (int dx = -C; dx <= C; dx++) {
        int X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= W || Y >= H || dx * dx + dy * dy > C * C) continue;
        long j = (long)Y * W + X; n++; if (snow[j] > .5f) { m++; z += zb[j]; a += nxb[j]; b += nyb[j]; }
      }
      if (m > n * .52f) { add[i] = 1; dz[i] = z / m; hx[i] = a / m; hy[i] = b / m; }
    }
    for (long i = 0; i < (long)W * H; i++) if (add[i]) { snow[i] = 1; tone[i] = 1; zb[i] = dz[i]; nxb[i] = hx[i]; nyb[i] = hy[i]; pt[i] = (V){U0 + (i % W + .5f) * PX, dz[i], V0 + (i / W + .5f) * PX}; }
    free(add); free(dz);
  }
  #pragma omp parallel for schedule(dynamic, 16)
  for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) {
    long i = (long)y * W + x; hx[i] = nxb[i]; hy[i] = nyb[i];
    if (zb[i] < -1e8f || snow[i] < .5f) continue;
    float a = 0, b = 0, n = 0;
    for (int dy = -R; dy <= R; dy++) for (int dx = -R; dx <= R; dx++) {
      int X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
      long j = (long)Y * W + X; if (zb[j] < -1e8f || snow[j] < .5f || fabsf(zb[j] - zb[i]) > .12f) continue;
      a += nxb[j]; b += nyb[j]; n++;
    }
    hx[i] = a / n; hy[i] = b / n;
  }
  #pragma omp parallel for schedule(dynamic, 8)
  for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) {
    float c[6] = {0}, hit = 0;
    for (int j = 0; j < SS; j++) for (int i = 0; i < SS; i++) {
      long k = (long)(y * SS + j) * W + x * SS + i;
      if (zb[k] < -1e8f) continue;
      hit++; c[0] += snow[k]; c[1] += tone[k]; c[3] += hx[k]; c[4] += hy[k];
      V p = pt[k]; p.x -= gridU; c[5] += openSky(p);
    }
    float *o = out + ((long)(oy + h - 1 - y) * ow + ox + x) * 6;
    if (hit > 0) { for (int k = 0; k < 6; k++) o[k] = c[k] / hit; o[2] = hit / (SS * SS); }
  }
  free(hx); free(hy);
}

int main(int argc, char **argv) {
  const char *dir = argc > 1 ? argv[1] : "."; char path[600];
  float *img = calloc(1024L * 1024 * 6, 4);
  /*                 height  radius  snow  bare trunk (share of the height) */
  float T[4][4] = {{21.9f, 2.75f, .78f, .025f}, {21.6f, 3.05f, .52f, .070f}, {22.0f, 2.50f, .24f, .095f}, {21.7f, 3.10f, 1.02f, .012f}};
  for (int k = 0; k < 4; k++) {
    memset(grid, 0, sizeof grid);
    openPicture(256, 1024, 22.4f / 1024, -2.8f, 0, 0);
    tree(0, T[k][0], T[k][1], T[k][2], T[k][3], 77 + k * 131);
    develop(img, 1024, k * 256, 0, 0);
    closePicture();
  }
  snprintf(path, 600, "%s/trees.f32", dir); FILE *f = fopen(path, "wb"); fwrite(img, 4, 1024L * 1024 * 6, f); fclose(f);

  memset(img, 0, 1024L * 512 * 6 * 4);
  for (int k = 0; k < 4; k++) {
    memset(grid, 0, sizeof grid);
    int top = k < 3;
    rs = 991 + k * 57; for (int i = 0; i < 20; i++) rnd();
    openPicture(512, 256, 2.56f / 512, 0, top ? -.64f : 1 - 1.16f, top);
    frame(0, 0, (V){.02f, 1, 0});
    if (top) bough(2.42f, k == 0 ? 1.0f : k == 1 ? .62f : .16f, .18f, 1, 1, 1);
    else { bough(2.42f, .5f, .18f, 1, 2, 1); frame(.35f, 0, (V){.02f, 1, 0}); bough(1.9f, .5f, .2f, 1, 2, .8f); }
    develop(img, 1024, (k & 1) * 512, k < 2 ? 0 : 256, 0);
    closePicture();
  }
  snprintf(path, 600, "%s/boughs.f32", dir); f = fopen(path, "wb"); fwrite(img, 4, 1024L * 512 * 6, f); fclose(f);
  return 0;
}
