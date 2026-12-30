/* Geometry kernel of the courier workshop: ray casting, nearest points, ambient occlusion, signed distance fields, cloth, texel raster.
 * Compiled on first use by native.py:  cc -O3 -march=native -fopenmp -shared -fPIC native.c -o <cache>/native-<hash>.so -lm
 * All arrays are plain C order float32 / int32. */
#include <math.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
#ifdef _OPENMP
#include <omp.h>
#endif

typedef struct { float lo[3], hi[3]; int a, b; } Node;              /* leaf: a = ~first, b = count;  inner: children a, b */
typedef struct { float c[3], n[3], r; } Dip;                        /* dipole of a node for the winding number */
typedef struct { int nv, nf, nn; float *v; int *f; Node *nd; int *ix; Dip *dp; } Mesh;

static inline float dot(const float *a, const float *b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
static inline void sub(const float *a, const float *b, float *o) { o[0] = a[0] - b[0]; o[1] = a[1] - b[1]; o[2] = a[2] - b[2]; }
static inline void cross(const float *a, const float *b, float *o) {
    float x = a[1] * b[2] - a[2] * b[1], y = a[2] * b[0] - a[0] * b[2], z = a[0] * b[1] - a[1] * b[0];
    o[0] = x; o[1] = y; o[2] = z;
}

/* ---------------------------------------------------------------- bounding volume tree */
static int build(Mesh *m, float *cen, int s, int n) {
    int id = m->nn++;
    Node *q = &m->nd[id];
    float cl[3] = {1e30f, 1e30f, 1e30f}, ch[3] = {-1e30f, -1e30f, -1e30f};
    for (int k = 0; k < 3; k++) { q->lo[k] = 1e30f; q->hi[k] = -1e30f; }
    for (int i = s; i < s + n; i++) {
        int t = m->ix[i];
        for (int k = 0; k < 3; k++) {
            float c = cen[t * 3 + k];
            if (c < cl[k]) cl[k] = c;
            if (c > ch[k]) ch[k] = c;
            for (int j = 0; j < 3; j++) {
                float x = m->v[m->f[t * 3 + j] * 3 + k];
                if (x < q->lo[k]) q->lo[k] = x;
                if (x > q->hi[k]) q->hi[k] = x;
            }
        }
    }
    if (n <= 4) { q->a = ~s; q->b = n; return id; }
    int ax = 0;
    float e[3] = {ch[0] - cl[0], ch[1] - cl[1], ch[2] - cl[2]};
    if (e[1] > e[0]) ax = 1;
    if (e[2] > e[ax]) ax = 2;
    int mid;
    /* binned surface area split */
    enum { B = 12 };
    float bestc = 1e30f; int bests = -1;
    if (e[ax] > 1e-12f) {
        int cnt[B] = {0};
        float bl[B][3], bh[B][3];
        for (int b = 0; b < B; b++) for (int k = 0; k < 3; k++) { bl[b][k] = 1e30f; bh[b][k] = -1e30f; }
        float sc = B * 0.9999f / e[ax];
        for (int i = s; i < s + n; i++) {
            int t = m->ix[i], b = (int)((cen[t * 3 + ax] - cl[ax]) * sc);
            cnt[b]++;
            for (int j = 0; j < 3; j++) for (int k = 0; k < 3; k++) {
                float x = m->v[m->f[t * 3 + j] * 3 + k];
                if (x < bl[b][k]) bl[b][k] = x;
                if (x > bh[b][k]) bh[b][k] = x;
            }
        }
        for (int cut = 1; cut < B; cut++) {
            float al[3] = {1e30f, 1e30f, 1e30f}, ah[3] = {-1e30f, -1e30f, -1e30f}, dl[3] = {1e30f, 1e30f, 1e30f}, dh[3] = {-1e30f, -1e30f, -1e30f};
            int na = 0, nb = 0;
            for (int b = 0; b < B; b++) if (cnt[b]) {
                float *L = b < cut ? al : dl, *H = b < cut ? ah : dh;
                if (b < cut) na += cnt[b]; else nb += cnt[b];
                for (int k = 0; k < 3; k++) { if (bl[b][k] < L[k]) L[k] = bl[b][k]; if (bh[b][k] > H[k]) H[k] = bh[b][k]; }
            }
            if (!na || !nb) continue;
            float x = ah[0] - al[0], y = ah[1] - al[1], z = ah[2] - al[2], X = dh[0] - dl[0], Y = dh[1] - dl[1], Z = dh[2] - dl[2];
            float c = na * (x * y + y * z + z * x) + nb * (X * Y + Y * Z + Z * X);
            if (c < bestc) { bestc = c; bests = cut; }
        }
        if (bests > 0) {
            int i = s, j = s + n - 1;
            while (i <= j) {
                if ((int)((cen[m->ix[i] * 3 + ax] - cl[ax]) * sc) < bests) i++;
                else { int t = m->ix[i]; m->ix[i] = m->ix[j]; m->ix[j] = t; j--; }
            }
            mid = i;
        }
    }
    if (bests <= 0) mid = s + n / 2;
    int a = build(m, cen, s, mid - s), b = build(m, cen, mid, s + n - mid);
    m->nd[id].a = a; m->nd[id].b = b;
    return id;
}

static void dipole(Mesh *m, int id) {
    Node *q = &m->nd[id];
    Dip *d = &m->dp[id];
    float A = 0;
    memset(d, 0, sizeof *d);
    if (q->a < 0) {
        for (int i = 0; i < q->b; i++) {
            int *f = &m->f[m->ix[~q->a + i] * 3];
            float *p = &m->v[f[0] * 3], *r = &m->v[f[1] * 3], *s = &m->v[f[2] * 3], e[3], g[3], n[3];
            sub(r, p, e); sub(s, p, g); cross(e, g, n);
            float w = 0.5f * sqrtf(dot(n, n));
            for (int k = 0; k < 3; k++) { d->n[k] += 0.5f * n[k]; d->c[k] += w * (p[k] + r[k] + s[k]) / 3; }
            A += w;
        }
    } else {
        for (int j = 0; j < 2; j++) {
            int c = j ? q->b : q->a;
            dipole(m, c);
            Dip *e = &m->dp[c];
            float w = e->r;                                          /* r holds the area until the parent is done */
            for (int k = 0; k < 3; k++) { d->n[k] += e->n[k]; d->c[k] += w * e->c[k]; }
            A += w;
        }
    }
    for (int k = 0; k < 3; k++) d->c[k] = A > 0 ? d->c[k] / A : 0.5f * (q->lo[k] + q->hi[k]);
    d->r = A;
}
static void radii(Mesh *m) {
    for (int i = 0; i < m->nn; i++) {
        Node *q = &m->nd[i];
        float s = 0;
        for (int k = 0; k < 3; k++) { float a = fabsf(m->dp[i].c[k] - q->lo[k]), b = fabsf(m->dp[i].c[k] - q->hi[k]); a = a > b ? a : b; s += a * a; }
        m->dp[i].r = sqrtf(s);
    }
}

void *mesh_new(const float *v, int nv, const int *f, int nf) {
    Mesh *m = calloc(1, sizeof *m);
    m->nv = nv; m->nf = nf;
    m->v = malloc(sizeof(float) * 3 * (nv + 1)); memcpy(m->v, v, sizeof(float) * 3 * nv);
    m->f = malloc(sizeof(int) * 3 * (nf + 1)); memcpy(m->f, f, sizeof(int) * 3 * nf);
    m->ix = malloc(sizeof(int) * (nf + 1));
    m->nd = malloc(sizeof(Node) * (2 * nf + 2));
    m->dp = malloc(sizeof(Dip) * (2 * nf + 2));
    float *cen = malloc(sizeof(float) * 3 * (nf + 1));
    for (int i = 0; i < nf; i++) {
        m->ix[i] = i;
        for (int k = 0; k < 3; k++) cen[i * 3 + k] = (v[f[i * 3] * 3 + k] + v[f[i * 3 + 1] * 3 + k] + v[f[i * 3 + 2] * 3 + k]) / 3;
    }
    if (nf) { build(m, cen, 0, nf); dipole(m, 0); radii(m); }
    free(cen);
    return m;
}
void mesh_free(void *h) { Mesh *m = h; free(m->v); free(m->f); free(m->ix); free(m->nd); free(m->dp); free(m); }

static inline int slab(const Node *q, const float *o, const float *inv, float t1, float *tn) {
    float a = 0, b = t1;
    for (int k = 0; k < 3; k++) {
        float x = (q->lo[k] - o[k]) * inv[k], y = (q->hi[k] - o[k]) * inv[k];
        if (x > y) { float t = x; x = y; y = t; }
        if (x > a) a = x;
        if (y < b) b = y;
    }
    *tn = a;
    return a <= b * 1.0000004f;
}

/* face: 0 both sides, 1 only triangles facing the ray origin, -1 only backs. any: stop at the first hit */
static int cast(const Mesh *m, const float *o, const float *d, float t0, float t1, int face, int any, float *T, float *U, float *W) {
    float inv[3];
    for (int k = 0; k < 3; k++) inv[k] = 1.0f / (fabsf(d[k]) > 1e-12f ? d[k] : (d[k] < 0 ? -1e-12f : 1e-12f));
    int st[96], n = 0, hit = -1;
    float tn;
    if (!m->nf || !slab(&m->nd[0], o, inv, t1, &tn)) return -1;
    st[n++] = 0;
    while (n) {
        const Node *q = &m->nd[st[--n]];
        if (!slab(q, o, inv, t1, &tn)) continue;
        if (q->a < 0) {
            for (int i = 0; i < q->b; i++) {
                int t = m->ix[~q->a + i];
                const float *p = &m->v[m->f[t * 3] * 3], *r = &m->v[m->f[t * 3 + 1] * 3], *s = &m->v[m->f[t * 3 + 2] * 3];
                float e[3], g[3], h[3], w[3], c[3];
                sub(r, p, e); sub(s, p, g); cross(d, g, h);
                float a = dot(e, h);
                if (fabsf(a) < 1e-14f) continue;
                if (face > 0 && a < 0) continue;                      /* a > 0: ray meets the front (counter-clockwise) side */
                if (face < 0 && a > 0) continue;
                float fi = 1 / a;
                sub(o, p, w);
                float u = fi * dot(w, h);
                if (u < -1e-5f || u > 1.00001f) continue;
                cross(w, e, c);
                float v = fi * dot(d, c);
                if (v < -1e-5f || u + v > 1.00001f) continue;
                float x = fi * dot(g, c);
                if (x >= t0 && x < t1) { t1 = x; hit = t; *T = x; *U = u; *W = v; if (any) return t; }
            }
        } else {
            float ta, tb;
            int ha = slab(&m->nd[q->a], o, inv, t1, &ta), hb = slab(&m->nd[q->b], o, inv, t1, &tb);
            if (ha && hb) { if (ta < tb) { st[n++] = q->b; st[n++] = q->a; } else { st[n++] = q->a; st[n++] = q->b; } }
            else if (ha) st[n++] = q->a;
            else if (hb) st[n++] = q->b;
        }
    }
    return hit;
}

void mesh_ray(void *h, int n, const float *o, const float *d, float t0, const float *t1, int face, float *t, int *tri, float *uv) {
    Mesh *m = h;
#pragma omp parallel for schedule(dynamic, 512) if (n > 3000)
    for (int i = 0; i < n; i++) { t[i] = -1; uv[i * 2] = uv[i * 2 + 1] = 0; tri[i] = cast(m, o + i * 3, d + i * 3, t0, t1[i], face, 0, &t[i], &uv[i * 2], &uv[i * 2 + 1]); }
}

/* ambient occlusion: share of cosine weighted rays that stay free up to `dist` (occluders fade out linearly with distance) */
void mesh_ao(void *h, int n, const float *p, const float *nr, int rays, float dist, float bias, float *out) {
    Mesh *m = h;
#pragma omp parallel for schedule(dynamic, 256) if (n > 400)
    for (int i = 0; i < n; i++) {
        const float *N = nr + i * 3;
        float a[3] = {0, 0, 0}, x[3], y[3], o[3], s = 0;
        a[fabsf(N[0]) < 0.6f ? 0 : 1] = 1;
        cross(N, a, x);
        float l = 1 / sqrtf(dot(x, x) + 1e-20f);
        x[0] *= l; x[1] *= l; x[2] *= l;
        cross(N, x, y);
        for (int k = 0; k < 3; k++) o[k] = p[i * 3 + k] + N[k] * bias;
        uint32_t r = (uint32_t)i * 2654435761u + 12345u;
        r ^= r >> 15; r *= 2246822519u; r ^= r >> 13;
        float j0 = (r & 0xffff) / 65536.0f, j1 = (r >> 16) / 65536.0f;
        for (int k = 0; k < rays; k++) {
            float u = (k + j0) / rays, v = fmodf(k * 0.61803398875f + j1, 1.0f) * 6.2831853f, q = sqrtf(u), z = sqrtf(1 - u), d[3], t, U, W;
            float cx = q * cosf(v), cy = q * sinf(v);
            for (int c = 0; c < 3; c++) d[c] = x[c] * cx + y[c] * cy + N[c] * z;
            if (cast(m, o, d, 0, dist, 0, 0, &t, &U, &W) >= 0) s += 1 - t / dist;
        }
        out[i] = 1 - s / rays;
    }
}

/* nearest point on a triangle (Ericson) */
static float tri_near(const float *p, const float *a, const float *b, const float *c, float *u, float *v) {
    float ab[3], ac[3], ap[3], bp[3], cp[3];
    sub(b, a, ab); sub(c, a, ac); sub(p, a, ap);
    float d1 = dot(ab, ap), d2 = dot(ac, ap);
    if (d1 <= 0 && d2 <= 0) { *u = 0; *v = 0; goto done; }
    sub(p, b, bp);
    float d3 = dot(ab, bp), d4 = dot(ac, bp);
    if (d3 >= 0 && d4 <= d3) { *u = 1; *v = 0; goto done; }
    float vc = d1 * d4 - d3 * d2;
    if (vc <= 0 && d1 >= 0 && d3 <= 0) { *u = d1 / (d1 - d3); *v = 0; goto done; }
    sub(p, c, cp);
    float d5 = dot(ab, cp), d6 = dot(ac, cp);
    if (d6 >= 0 && d5 <= d6) { *u = 0; *v = 1; goto done; }
    float vb = d5 * d2 - d1 * d6;
    if (vb <= 0 && d2 >= 0 && d6 <= 0) { *u = 0; *v = d2 / (d2 - d6); goto done; }
    float va = d3 * d6 - d5 * d4;
    if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { float w = (d4 - d3) / ((d4 - d3) + (d5 - d6)); *u = 1 - w; *v = w; goto done; }
    { float k = 1 / (va + vb + vc); *u = vb * k; *v = vc * k; }
done:;
    float s = 0;
    for (int k = 0; k < 3; k++) { float q = a[k] + ab[k] * *u + ac[k] * *v - p[k]; s += q * q; }
    return s;
}
static inline float boxd(const Node *q, const float *p) {
    float s = 0;
    for (int k = 0; k < 3; k++) { float d = p[k] < q->lo[k] ? q->lo[k] - p[k] : p[k] > q->hi[k] ? p[k] - q->hi[k] : 0; s += d * d; }
    return s;
}
static int nearest(const Mesh *m, const float *p, float maxd, float *D, float *U, float *V) {
    int st[96], n = 0, best = -1;
    float b2 = maxd * maxd;
    if (!m->nf) return -1;
    st[n++] = 0;
    while (n) {
        const Node *q = &m->nd[st[--n]];
        if (boxd(q, p) >= b2) continue;
        if (q->a < 0) {
            for (int i = 0; i < q->b; i++) {
                int t = m->ix[~q->a + i];
                float u, v, s = tri_near(p, &m->v[m->f[t * 3] * 3], &m->v[m->f[t * 3 + 1] * 3], &m->v[m->f[t * 3 + 2] * 3], &u, &v);
                if (s < b2) { b2 = s; best = t; *U = u; *V = v; }
            }
        } else {
            float da = boxd(&m->nd[q->a], p), db = boxd(&m->nd[q->b], p);
            if (da < db) { st[n++] = q->b; st[n++] = q->a; } else { st[n++] = q->a; st[n++] = q->b; }
        }
    }
    *D = sqrtf(b2);
    return best;
}
void mesh_near(void *h, int n, const float *p, float maxd, float *dist, int *tri, float *uv) {
    Mesh *m = h;
#pragma omp parallel for schedule(dynamic, 256) if (n > 2000)
    for (int i = 0; i < n; i++) { uv[i * 2] = uv[i * 2 + 1] = 0; dist[i] = maxd; tri[i] = nearest(m, p + i * 3, maxd, &dist[i], &uv[i * 2], &uv[i * 2 + 1]); }
}

/* generalized winding number (robust inside test, open meshes allowed) */
static float winding(const Mesh *m, const float *p) {
    int st[96], n = 0;
    float w = 0;
    if (!m->nf) return 0;
    st[n++] = 0;
    while (n) {
        int id = st[--n];
        const Node *q = &m->nd[id];
        const Dip *d = &m->dp[id];
        float e[3];
        sub(d->c, p, e);
        float r2 = dot(e, e);
        if (r2 > 6.25f * d->r * d->r) { w += dot(d->n, e) / (r2 * sqrtf(r2) + 1e-20f); continue; }
        if (q->a < 0) {
            for (int i = 0; i < q->b; i++) {
                int *f = &m->f[m->ix[~q->a + i] * 3];
                float a[3], b[3], c[3], x[3];
                sub(&m->v[f[0] * 3], p, a); sub(&m->v[f[1] * 3], p, b); sub(&m->v[f[2] * 3], p, c);
                float la = sqrtf(dot(a, a)), lb = sqrtf(dot(b, b)), lc = sqrtf(dot(c, c));
                cross(b, c, x);
                w += 2 * atan2f(dot(a, x), la * lb * lc + dot(a, b) * lc + dot(b, c) * la + dot(c, a) * lb);
            }
        } else { st[n++] = q->a; st[n++] = q->b; }
    }
    return w / (4 * 3.14159265f);
}
void mesh_winding(void *h, int n, const float *p, float *w) {
    Mesh *m = h;
#pragma omp parallel for schedule(dynamic, 256) if (n > 2000)
    for (int i = 0; i < n; i++) w[i] = winding(m, p + i * 3);
}
/* signed distance on a grid (x fastest): negative inside; clamped to +-band */
void mesh_sdf(void *h, const float *org, float cell, const int *n, float band, float *out) {
    Mesh *m = h;
    int nx = n[0], ny = n[1], nz = n[2];
#pragma omp parallel for schedule(dynamic, 1)
    for (int z = 0; z < nz; z++) for (int y = 0; y < ny; y++) for (int x = 0; x < nx; x++) {
        float p[3] = {org[0] + x * cell, org[1] + y * cell, org[2] + z * cell}, d = band, u, v;
        nearest(m, p, band, &d, &u, &v);
        if (winding(m, p) > 0.5f) d = -d;
        out[((size_t)z * ny + y) * nx + x] = d;
    }
}

/* ---------------------------------------------------------------- cloth: extended position based dynamics with small steps */
typedef struct { float o[3], cell; int n[3]; const float *d; } Sdf;

static float sdf_at(const Sdf *s, const float *p, float *g) {
    float q[3]; int i[3];
    for (int k = 0; k < 3; k++) {
        q[k] = (p[k] - s->o[k]) / s->cell;
        if (q[k] < 0 || q[k] >= s->n[k] - 1.001f) return 1e9f;
        i[k] = (int)q[k]; q[k] -= i[k];
    }
    const float *d = s->d + ((size_t)i[2] * s->n[1] + i[1]) * s->n[0] + i[0];
    size_t X = 1, Y = s->n[0], Z = (size_t)s->n[0] * s->n[1];
    float a = d[0], b = d[X], c = d[Y], e = d[X + Y], A = d[Z], B = d[Z + X], C = d[Z + Y], E = d[Z + X + Y];
    float x = q[0], y = q[1], z = q[2];
    float p0 = a + (b - a) * x, p1 = c + (e - c) * x, p2 = A + (B - A) * x, p3 = C + (E - C) * x;
    float r0 = p0 + (p1 - p0) * y, r1 = p2 + (p3 - p2) * y;
    g[0] = ((b - a) * (1 - y) + (e - c) * y) * (1 - z) + ((B - A) * (1 - y) + (E - C) * y) * z;
    g[1] = (p1 - p0) * (1 - z) + (p3 - p2) * z;
    g[2] = r1 - r0;
    float l = 1 / sqrtf(dot(g, g) + 1e-12f);
    g[0] *= l; g[1] *= l; g[2] *= l;
    return r0 + (r1 - r0) * z;
}
void sdf_sample(const float *grid, const float *org, float cell, const int *n, int np, const float *p, float *d, float *g) {
    Sdf s = {{org[0], org[1], org[2]}, cell, {n[0], n[1], n[2]}, grid};
#pragma omp parallel for schedule(static) if (np > 60000)
    for (int i = 0; i < np; i++) d[i] = sdf_at(&s, p + i * 3, g + i * 3);
}

typedef struct {
    int nv, ne, nb, nt, npin, frames, sub, selfon, nsdf, nf, collide_every;
    float dt, gx, gy, gz, damp, thick, mu, selfr, selfmu, wx, wy, wz, drag, vmax;
} Cfg;

/* x, v: positions and velocities (in/out). w: inverse mass.  e/L/ec: springs (i, j), rest length, compliance for stretch and for compression (2 per edge).
 * b/br/bc: hinges (4 vertices: shared edge 0-1, opposite 2, 3), rest angle, compliance.  t/tl: tethers (i, anchor), longest distance.
 * pin/pt0/pt1/pc: attached vertices, target at start and end of the run, compliance.  tk: per vertex extra distance to the collision fields.
 * grp: vertices of the same group that are close in the rest state (rx) do not repel each other.  tri: faces for wind. */
int cloth(const Cfg *c, float *x, float *v, const float *w, const int *e, const float *L, const float *ec, const int *b, const float *br, const float *bc,
          const int *t, const float *tl, const int *pin, const float *pt0, const float *pt1, const float *pc,
          const float *const *sd, const float *so, const float *sc, const int *sn, const float *tk, const float *rx, const int *tri) {
    int nv = c->nv;
    float h = c->dt / c->sub, ih2 = 1 / (h * h);
    float *p = malloc(sizeof(float) * 3 * nv), *f = calloc(3 * nv, sizeof(float));
    Sdf S[8];
    for (int i = 0; i < c->nsdf; i++) { S[i].d = sd[i]; S[i].cell = sc[i]; for (int k = 0; k < 3; k++) { S[i].o[k] = so[i * 3 + k]; S[i].n[k] = sn[i * 3 + k]; } }
    /* neighbour pairs for self collision */
    int cap = nv * 24, np = 0;
    int *pairs = c->selfon ? malloc(sizeof(int) * 2 * cap) : NULL;
    int hs = 1; while (hs < nv * 2) hs <<= 1;
    int *head = c->selfon ? malloc(sizeof(int) * hs) : NULL, *next = c->selfon ? malloc(sizeof(int) * nv) : NULL;
    float r = c->selfr, rs = r * 1.0f;
    int total = c->frames * c->sub, step = 0, bad = 0;
    for (int fr = 0; fr < c->frames && !bad; fr++) {
        if (c->selfon) {
            float m = r * 0.9f, R = r + m, cs = R, R2 = R * R;            /* list with margin, rebuilt every frame */
            memset(head, -1, sizeof(int) * hs);
#define HASH(X, Y, Z) (((uint32_t)(X) * 73856093u ^ (uint32_t)(Y) * 19349663u ^ (uint32_t)(Z) * 83492791u) & (uint32_t)(hs - 1))
            for (int i = 0; i < nv; i++) {
                uint32_t k = HASH((int)floorf(x[i * 3] / cs), (int)floorf(x[i * 3 + 1] / cs), (int)floorf(x[i * 3 + 2] / cs));
                next[i] = head[k]; head[k] = i;
            }
            np = 0;
            for (int i = 0; i < nv; i++) {
                int X = (int)floorf(x[i * 3] / cs), Y = (int)floorf(x[i * 3 + 1] / cs), Z = (int)floorf(x[i * 3 + 2] / cs);
                for (int a = -1; a < 2; a++) for (int d = -1; d < 2; d++) for (int g = -1; g < 2; g++) {
                    for (int j = head[HASH(X + a, Y + d, Z + g)]; j >= 0; j = next[j]) {
                        if (j <= i) continue;
                        float q[3]; sub(x + i * 3, x + j * 3, q);
                        if (dot(q, q) > R2) continue;
                        if ((int)floorf(x[j * 3] / cs) != X + a || (int)floorf(x[j * 3 + 1] / cs) != Y + d || (int)floorf(x[j * 3 + 2] / cs) != Z + g) continue;
                        float u[3]; sub(rx + i * 3, rx + j * 3, u);
                        if (dot(u, u) < rs * rs * 1.21f) continue;         /* neighbours in the cloth itself */
                        if (np < cap) { pairs[np * 2] = i; pairs[np * 2 + 1] = j; np++; }
                    }
                }
            }
        }
        for (int s = 0; s < c->sub; s++, step++) {
            float al = total > 1 ? (float)step / (total - 1) : 1;
            if (c->drag > 0 && c->nf) {                                    /* air: force along the face normals */
                memset(f, 0, sizeof(float) * 3 * nv);
                for (int i = 0; i < c->nf; i++) {
                    const int *q = tri + i * 3;
                    float a[3], d[3], n[3], u[3];
                    sub(x + q[1] * 3, x + q[0] * 3, a); sub(x + q[2] * 3, x + q[0] * 3, d); cross(a, d, n);
                    for (int k = 0; k < 3; k++) u[k] = (k == 0 ? c->wx : k == 1 ? c->wy : c->wz) - (v[q[0] * 3 + k] + v[q[1] * 3 + k] + v[q[2] * 3 + k]) / 3;
                    float l = sqrtf(dot(n, n) + 1e-20f), z = c->drag * dot(u, n) / l / 6;
                    for (int j = 0; j < 3; j++) for (int k = 0; k < 3; k++) f[q[j] * 3 + k] += n[k] * z;
                }
            }
            float kd = 1 - c->damp * h; if (kd < 0) kd = 0;
            for (int i = 0; i < nv; i++) {
                float *X = x + i * 3, *V = v + i * 3, *P = p + i * 3;
                P[0] = X[0]; P[1] = X[1]; P[2] = X[2];
                if (w[i] <= 0) continue;
                V[0] = (V[0] + h * (c->gx + w[i] * f[i * 3])) * kd; V[1] = (V[1] + h * (c->gy + w[i] * f[i * 3 + 1])) * kd; V[2] = (V[2] + h * (c->gz + w[i] * f[i * 3 + 2])) * kd;
                float s2 = dot(V, V);
                if (s2 > c->vmax * c->vmax) { float k = c->vmax / sqrtf(s2); V[0] *= k; V[1] *= k; V[2] *= k; }
                X[0] += h * V[0]; X[1] += h * V[1]; X[2] += h * V[2];
            }
            for (int i = 0; i < c->npin; i++) {
                float *X = x + pin[i] * 3, k = pc[i] <= 0 ? 1 : w[pin[i]] / (w[pin[i]] + pc[i] * ih2);
                if (w[pin[i]] <= 0) k = 1;
                for (int j = 0; j < 3; j++) X[j] += k * (pt0[i * 3 + j] + (pt1[i * 3 + j] - pt0[i * 3 + j]) * al - X[j]);
            }
            int rev = step & 1;
            for (int ii = 0; ii < c->ne; ii++) {
                int i = rev ? c->ne - 1 - ii : ii;
                int a = e[i * 2], d = e[i * 2 + 1];
                float wa = w[a], wd = w[d], W = wa + wd, q[3];
                if (W <= 0) continue;
                float *A = x + a * 3, *D = x + d * 3;
                sub(A, D, q);
                float l = sqrtf(dot(q, q)), C = l - L[i];
                float co = ec[i * 2 + (C < 0)];
                if (co > 1e5f || l < 1e-9f) continue;
                float z = -C / (W + co * ih2) / l;
                for (int k = 0; k < 3; k++) { A[k] += wa * z * q[k]; D[k] -= wd * z * q[k]; }
            }
            for (int i = 0; i < c->nt; i++) {
                int a = t[i * 2], d = t[i * 2 + 1];
                float q[3], W = w[a] + w[d];
                if (W <= 0) continue;
                sub(x + a * 3, x + d * 3, q);
                float l = sqrtf(dot(q, q));
                if (l <= tl[i]) continue;
                float z = -(l - tl[i]) / l / W;
                for (int k = 0; k < 3; k++) { x[a * 3 + k] += w[a] * z * q[k]; x[d * 3 + k] -= w[d] * z * q[k]; }
            }
            for (int i = 0; i < c->nb; i++) {                              /* hinges */
                const int *q = b + i * 4;
                float *A = x + q[0] * 3, *B = x + q[1] * 3, *C = x + q[2] * 3, *D = x + q[3] * 3;
                float E[3], ac[3], ad[3], bc_[3], bd[3], n1[3], n2[3];
                sub(B, A, E); sub(C, A, ac); sub(D, A, ad); sub(C, B, bc_); sub(D, B, bd);
                cross(ac, bc_, n1); cross(bd, ad, n2);
                float el = sqrtf(dot(E, E)), a1 = dot(n1, n1), a2 = dot(n2, n2);
                if (el < 1e-8f || a1 < 1e-18f || a2 < 1e-18f) continue;
                float ie = 1 / el;
                float u1[3], u2[3], u3[3], u4[3];
                for (int k = 0; k < 3; k++) {
                    u1[k] = n1[k] * el / a1; u2[k] = n2[k] * el / a2;        /* gradients of the angle for C and D */
                }
                float k1 = dot(bc_, E) * ie, k2 = dot(bd, E) * ie, k3 = dot(ac, E) * ie, k4 = dot(ad, E) * ie;
                for (int k = 0; k < 3; k++) {
                    u3[k] = k1 * n1[k] / a1 + k2 * n2[k] / a2;               /* A */
                    u4[k] = -(k3 * n1[k] / a1 + k4 * n2[k] / a2);            /* B */
                }
                float l1 = 1 / sqrtf(a1), l2 = 1 / sqrtf(a2), co = dot(n1, n2) * l1 * l2;
                co = co > 1 ? 1 : co < -1 ? -1 : co;
                float ph = acosf(co), cx[3];
                cross(n1, n2, cx);
                if (dot(cx, E) < 0) ph = -ph;
                float Cc = ph - br[i];
                while (Cc > 3.14159265f) Cc -= 6.2831853f;
                while (Cc < -3.14159265f) Cc += 6.2831853f;
                float W = w[q[2]] * dot(u1, u1) + w[q[3]] * dot(u2, u2) + w[q[0]] * dot(u3, u3) + w[q[1]] * dot(u4, u4);
                if (W <= 0) continue;
                float z = Cc / (W + bc[i] * ih2);                          /* the gradient is minus u */
                for (int k = 0; k < 3; k++) {
                    C[k] += w[q[2]] * z * u1[k]; D[k] += w[q[3]] * z * u2[k];
                    A[k] += w[q[0]] * z * u3[k]; B[k] += w[q[1]] * z * u4[k];
                }
            }
            if (c->selfon) {
                float r2 = r * r;
                for (int i = 0; i < np; i++) {
                    int a = pairs[i * 2], d = pairs[i * 2 + 1];
                    float *A = x + a * 3, *D = x + d * 3, q[3], W = w[a] + w[d];
                    sub(A, D, q);
                    float s2 = dot(q, q);
                    if (s2 >= r2 || W <= 0 || s2 < 1e-16f) continue;
                    float l = sqrtf(s2), z = (r - l) / l / W;
                    for (int k = 0; k < 3; k++) { A[k] += w[a] * z * q[k]; D[k] -= w[d] * z * q[k]; }
                    if (c->selfmu > 0) {                                   /* friction: pull the relative motion together */
                        float g = c->selfmu * 0.5f;
                        for (int k = 0; k < 3; k++) {
                            float va = A[k] - p[a * 3 + k], vd = D[k] - p[d * 3 + k], m = (va + vd) * 0.5f;
                            if (w[a] > 0) A[k] += (m - va) * g;
                            if (w[d] > 0) D[k] += (m - vd) * g;
                        }
                    }
                }
            }
            for (int j = 0; j < c->nsdf; j++) {
                for (int i = 0; i < nv; i++) {
                    if (w[i] <= 0) continue;
                    float g[3], *X = x + i * 3, T = c->thick + tk[i], d = sdf_at(&S[j], X, g);
                    if (d >= T) continue;
                    float q = T - d;
                    if (q > 0.02f) q = 0.02f;                              /* gentle when deep inside */
                    for (int k = 0; k < 3; k++) X[k] += g[k] * q;
                    float u[3]; sub(X, p + i * 3, u);
                    float z = dot(u, g), m[3];
                    for (int k = 0; k < 3; k++) m[k] = u[k] - g[k] * z;
                    float l = sqrtf(dot(m, m));
                    if (l > 1e-9f) { float y = c->mu * q / l; if (y > 1) y = 1; for (int k = 0; k < 3; k++) X[k] -= m[k] * y; }
                }
            }
            float ih = 1 / h;
            for (int i = 0; i < nv; i++) for (int k = 0; k < 3; k++) v[i * 3 + k] = w[i] > 0 ? (x[i * 3 + k] - p[i * 3 + k]) * ih : 0;
        }
        for (int i = 0; i < nv * 3; i += 97) if (!(fabsf(x[i]) < 100)) bad = 1;
    }
    free(p); free(f);
    if (c->selfon) { free(pairs); free(head); free(next); }
    return bad;
}

/* ---------------------------------------------------------------- texel raster: which triangle covers each sample of a picture */
void raster(int nt, const float *uv, int W, int H, int *tri, float *bary) {
    for (long i = 0; i < (long)W * H; i++) tri[i] = -1;
    for (int t = 0; t < nt; t++) {
        const float *q = uv + t * 6;
        float ax = q[0] * W, ay = q[1] * H, bx = q[2] * W, by = q[3] * H, cx = q[4] * W, cy = q[5] * H;
        float D = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
        if (fabsf(D) < 1e-12f) continue;
        float iD = 1 / D;
        int x0 = (int)floorf(fminf(ax, fminf(bx, cx)) - 0.5f), x1 = (int)ceilf(fmaxf(ax, fmaxf(bx, cx)) - 0.5f);
        int y0 = (int)floorf(fminf(ay, fminf(by, cy)) - 0.5f), y1 = (int)ceilf(fmaxf(ay, fmaxf(by, cy)) - 0.5f);
        if (x0 < 0) x0 = 0;
        if (y0 < 0) y0 = 0;
        if (x1 > W - 1) x1 = W - 1;
        if (y1 > H - 1) y1 = H - 1;
        for (int y = y0; y <= y1; y++) for (int x = x0; x <= x1; x++) {
            float px = x + 0.5f - ax, py = y + 0.5f - ay;
            float u = (px * (cy - ay) - (cx - ax) * py) * iD, v = ((bx - ax) * py - px * (by - ay)) * iD;
            if (u < -1e-4f || v < -1e-4f || u + v > 1.0001f) continue;
            long i = (long)y * W + x;
            tri[i] = t; bary[i * 2] = u; bary[i * 2 + 1] = v;
        }
    }
}
