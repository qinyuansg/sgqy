'use strict';
/**
 * Written by tools/art/fx_ground.js: what lies on the floor of the courts and on the things that stand there although their solids do not know it, how far upright faces stand back behind those of their
 * solids, what stands in the vats and where the rays of the sun land. y = height of the top of the solid, or of what lies on it.
 *
 *   G.at(court, x, z, y)     what one sees there: '' (the solid itself) | 'snow' | 'sand' | 'moss' | 'gravel'
 *   G.depth(court, x, z, y)  how far that stands above the top of the solid, or below it: < 0, metres; -1 = nothing is there
 *   G.thing(court, x, z, y)  the rock, chest, screen or planter there whose top is not as flat as its solid, or null: [x0, z0, x1, z1, top, ..]
 *   G.LOW, G.HIGH            the floors, steps and daises it tells about lie between these heights
 *   G.cells(court), G.things(court)     the whole tables
 *   G.side(court, w, i)      the upright faces of the solid i of the world w if they are not where one sees them or not made of what one sees, or null; t in what follows, (nx, nz) = normal of the face
 *   G.face(t, x, y, z, nx, nz)              how far in front of the solid the visible face stands there, metres, < 0: behind; -9 = nothing is there
 *   G.stuff(t, x, y, z, nx, nz)             what it is made of there: '' (what the solid is) | 'stone' | 'wood' | 'bronze' | 'plaster' | 'paper' | 'snow' ..
 *   G.meet(t, x, y, z, nx, nz, ux, uy, uz)  how far along the flight (ux, uy, uz) from the point (x, y, z) on the solid that is, < 0: before it; NaN = the flight passes by
 *   G.sides(court)           all of them
 *   G.ready(court)           unpacks what is known about a court, a few milliseconds: while it is loaded, not at the first shot
 *   G.dye(court, x, z)       [x, z, height, r, g, b] of the vat at (x, z) or next to it: the dye as one sees it from above, linear colour; or null
 *   G.sun(court, x, y, z)    share of the sun that reaches a point up to about 7 m above the floor, 0..1, or -1: not in the table
 */
var X0 = -14, Z0 = -16, NX = 112, NZ = 128, PER = 4, STEP = 0.02, NAMES = { s: 'sand', m: 'moss', g: 'gravel', a: 'snow', r: 'stone', w: 'wood', b: 'bronze', l: 'plaster', p: 'paper' };
/** Cells of a thing next to each other whose heights differ by more are an edge, not a slope; the same for upright faces. */
var EDGE = 0.16, LIP = 0.08;
/** Cells of 0.25 m, row by row; a number says how often the letter behind it is repeated. a = a film of snow, A to P = snow, 2 cm deeper with each letter. */
var MAP = {
  court: '3F3EF4EDCDDCCB3ABCDD3EFF9EC3B6CBAa8.10A4BAA3aABCDD3C3BCD8E4D8EFEAC4DCC3B3Aa6.ABCCD3EDDA3BCA3.aAaAaAAaa11.a7.aa9.a3A4aAABCD6CBC3BCBBDBDEEDaaA4a18.aABBA' +
    'a..3a54.a.aa.aa7.3aDEFECaa27.a73.3aAABFDA104.aaAEFFDA105.aAEFFCa105.aAEFFDa106.aEFFDA106.aDFFEC.aa103.aD3FECBAa102.aCE5FDBa101.aBE5FEDa68.A33.aD4FEDCa' +
    'a67.DC32.aAE4FDDaa64.DCa4.aa29.aD4FDEDA26.DEB35.BCD3.4a21.a6.aD3FDEFFD3a20.aA.GGFABa33.A4.aa22.aa6.aD3FC4FEBaa19.BC.FHFEEDa37.aa18.a3.3a.3aACE4FD4FEBa' +
    'a17.aCE.FGEDEDa37.3a22.6aADE3FEE4FEBaa18.CE.GGECCA38.Aaa22.4a..aCE3FC5FEaa19.BDAGGEAa39.Aaa23.aBA3.AD4FDFEDDCA4aA6a9.A3CDBCCBa37.Aaa23.aCCaa.aD3FEEDa1' +
    '5.a9.a3.3a38.aAa24.aCECaAAEFFECFDa11.aa.aa52.a.aAa24.ADEEDEFFEEFEDCa14.aa50.3a.aAa24.AEFDE3F3EDECaa13.aa49.aaAaa.Aa24.AEFFC4FEEFDBaa13.aa49.aaAAa.AB23' +
    '.ACC3E3FEEFDDB3a12.aa49.aaA3aAB23.ABDED4FEFECEBaa14.a49.4a.aAB23.BBDFEC6FDEBaa14.a54.aAC23.CBEECD6FDDBa15.a18.aa34.aACA22.BBEFEEFEE3FEDBa68.3a3B22.BBE' +
    'FFAFEEFFECBB68.aAaa3B22.BBEFDF3E3FAaAa15.a51.ACD3CB22.BBEFD4E3FABAa15.D50.aB3ECCB22.BBEFEC3E3FCEB16.E50.ADEFECCB22.BBEEBFDBC3FDEBB15.a50.aDEFEDCB22.BB' +
    'EDBDB.AFFEDFBC15.a50.aDEFEDBB22.BBDDCCa.a3FEDBC15.a50.aB3ECBB22.ABDEBDa.aFEFEECC15.a50.aa3ECCB22.BBDEDCa..FEEDFCC15.a50.aAEFECCB22.BBDEDA..aEEFCFCC15.' +
    'a51.aDFFDCB22.BBEEBCa.a3FEFCC15.a51.aAEECBA22.BCDEDBA.aFFEDEBC15.a52.aAECAA22.BC3EBA.a3FCEBC15.a13.a3.3a21.3a4A3BAaBECAA22.BBEFBC..AFF3EBB15.a12.aAB4D' +
    '3EDECA15.3BDFDE3FDaaCCAB22.ABEFDa..AFFDEEBB15.a12.aBDB3C6BA16.AA4BCCBEAaBBAB22.BBCDBa..A3FBEBa29.BCEEFDEDEDDCB16.BBDDED3EC.aaBAB22.BB4a..AFFEAECE29.AB' +
    '3C5A21.8A.aaBAB22.C.4a..AEFDCECC69.aaBAA22.A3.aa..AEFFBFC70.aABa31.A3EDFC69.3aAa31.AEFECEB70.aaA32.AEFEaAB71.aAa31.AEFB.aAa14.aa55.A32.aEEA.aAa14.aa55' +
    '.Aa31.AFEA.aA3a69.Aa31.AEEB.AAaa69.aA3a29.AEDA.AA5a67.A3a29.ADBa.aA4a67.aA3a21.a7.aBa3.aa15.a54.aA3a21.a8.a5.a15.a54.aA4a20.a85.aA3a29.a165.a111.CP57.' +
    'a4.3a103.aBa3.4a.a11.a30.P57.aECa.aA3a13.a29.aP57.aFEDACA4a12.a30.D4P53.aFFECCBaa13.aa31.DHGD53.a3FACBaa13.aa32.aa54.aFED.ABaa103.aEED.aAaa103.AEEC.aA' +
    'a104.ADEDaBAa104.AFEDaBB105.AFFEaCB83.a21.AFFE.BBC15.A88.AFFEaBBI81.a22.AFFEaBBa15.a65.B.3BaB.BAA11.aBFEDCDBa80.AECEED.BCCAA12.B3ECDBa80.AEBDDC.3CAA12' +
    '.BFFEDEBa80.AEB3CBDB3A12.B3FDDBa80.A4BC4BAA11.aC3FDDBa80.a4A3BAAa10.a.ACEFFDEBa26.aAABBCB4Aa23.AA5BAa4A27.a.aDEFFEDBA15.a8.aDEFE3FGFFDEB21.ACEFGE3FD3E' +
    'FC29.aDEEFDCBB15.a8.A5BCDD3CBB20.aCEB7DCCBCC29.AD3ECDBC15.a8.aDDE3FEFF3EB20.ADEFFEFFE3FEDDA29.AD3EDDBC15.aa9.4ABC3DAaa19.aA5CABBC3BAAa29.aD3ECEBC15.Aa' +
    '15.3a23.aa43.aC3EDEBH15.Ja16.a69.aCFFEDDBa15.D87.aC3FEDB104.aDFFEDAA104.aD3FBABa103.ADFFEBCBa103.ADFFEaABaa103.CFFEaABaa102.aCFFD.AA3a13.a87.aCFEA.AAa' +
    'a14.a67.aa8.aa8.aCEEa.AAaa12.3a67.AaB..BCC.BAA9.BEDa.aAaa13.aa67.AABBC3D3EC9.BEDA.aA3a11.3a67.AABBC6DB3.a5.BEEA.aAaa12.3a67.AA3BCD3EDAa8.AFEC.aA3a7.a7' +
    '3.BACBBD.FFEDAa8.AFDa87.BADC3DFFEEAa8.AFB28.BC58.CBEDEDDFFEEAa8.AEa29.D57.aCA3E5DEBa5.aa.AEaa25.D61.BBDCBC6BA.aa..a..AEA26.CD49.a.3a6.3A4BCCD3C3a.aBAA' +
    'BEA27.C44.8aA5a3.a.a3.3aBaCECBAaCEDDEA71.7aBDA5a.4a3.aACCaaBFFEDA5EA71.aB4CEFFBA9a3.aBEFE9F3EA71.aCDEED4FEB7a3.aaBE10F4ECa70.aDEFFE3FEEDAaA4a..4aE11FE' +
    'FEC71.aE7FEEC4a.a3.3aD4FE9FEC71.AE7FEDBa8.aBD5FE10FD71.AE7FEDB10.CE7FE8FD71.AE8FBA4.aa3.aB8FE7FEC70.aAE7FEED..3a4.aC7F4E5FEA70.aB7FEDFEA.aBBA..aBE7F4E' +
    '5FDA70.aD7FE3FEAaDECAaBE8F3E6FEA29.aa.6a32.aE9FEFEEB3FEE19FEaa13.5a3.4a..6aABCBa.4a26.AE10FE24FEEFEBa6.a.aa4AaaB4AaAAa..3a.aAD3EDCCDEDAABBAa9.8a3.A26F' +
    'EC9F4ECAaAABB4C8D7CBB3ABCDEFF4EF5EDCAa6.aAABCC5BACD23F4E9F3E',
  foundry: '52s3.4s..103s12.36s.36s.16s..6s14.29s3.ss4.6s..4s3.4s..12s6.8s..s5.4s15.20s..8s.4s..13s9.11s9.8s27.10s.6s3.ss21.4s11.3s3.3s11.6s30.5s7.s.s3.ss21.4s33.' +
    'ss50.ss21.4s.s81.4s21.4s28.3s52.4s21.5s82.4s21.5s82.4s21.5s.s17.s34.s27.4s21.5s82.4s21.5s65.s16.4s21.5s82.4s21.5s.s81.3s21.5s83.3s21.5s52.s31.ss21.5s7' +
    '.s76.ss21.5s83.3s10.s10.5s3.s79.3s21.5s40.s41.4s21.5s34.s..4s41.4s21.5s31.s5.4s41.4s21.5s37.4s6.s36.ss21.5s4.s32.5s16.ss24.ss21.5s3.ss32.4s43.ss21.6s.' +
    '.s7.s55.s17.s21.6s62.s43.7s59.s22.ss13.s7.6s11.s70.3s21.6s82.3s21.6s6.s43.s31.3s21.5s83.3s21.5s11.s..s64.s3.3s21.4s57.s..s47.4s6.ss11.s88.4s..6s6.6s66' +
    '.s21.3s87.s21.3s61.s47.3s35.3s17.s31.s21.3s35.3s49.s21.3s35.3s46.s..s21.3s84.s.ss21.3s87.s21.3s52.s34.s21.3s48.s25.s12.25s35.s54.22s19.s15.s16.s38.3s1' +
    '3.5s35.s11.s59.5s47.s60.4s108.4s60.s13.s33.6s10.s96.5s49.s46.s10.5s33.s8.s63.s.4s23.s84.5s60.s9.s13.s9.s13.4s84.4s6.ss12.4s84.ss9.s12.4s108.4s76.s30.4' +
    's5.s102.3s109.6s107.5s36.s42.s27.7s104.8s94.s9.ss3.ss20.s48.s34.4s67.s40.4s36.s55.s15.5s28.s22.s55.5s70.s35.7s..ss5.s..3s86.s3.8s.13s36.s53.8s..12s82.' +
    'ss.ss3.8s3.s7.s.s44.s.s31.20s3.s7.s.s69.29s3.s9.s34.s34.s21.7s9.s.s56.4s10.ss21.7s13.s54.4s11.s21.7s9.6s53.4s11.s21.7s12.3s53.4s11.s21.8s20.s38.s6.s3.' +
    's10.ss21.8s19.ss17.s43.s21.7s6.s76.s21.8s20.s22.s38.s21.8s19.ss17.ss42.s21.7s19.3s14.5s25.s3.s34.7s20.s16.4s64.6s38.4s9.s31.ss21.6s38.4s40.s23.6s38.s4' +
    '3.ss22.5s34.s3.s18.s25.s23.5s85.s21.5s11.s38.s34.s21.5s85.s21.6s84.s5.ss8.s5.6s71.s12.s5.ss14.5s85.s21.6s10.s37.s57.6s106.6s28.s4.s30.s41.3s.ss106.3s.' +
    'ss46.s6.s52.6s17.s28.s37.s21.6s33.s50.s21.6s84.s21.6s83.ss21.6s51.s31.ss21.7s81.3s21.7s36.ss44.ss21.9s57.s22.ss21.10s72.s5.3s21.10s3.s74.3s21.10s51.s2' +
    '6.3s21.9s10.s16.s51.3s21.9s35.s43.3s21.8s80.3s21.8s81.ss21.8s81.30s49.s3.s25.s..30s49.s3.s36.s.s6.13s102.ss.8s15.ss26.s17.4s5.s7.s3.5s3.3s4.6s.9s6.s.s' +
    '3.8s3.3s..s9.7s..s9.17s3.s..23s.41s3.9s9.21s3.81s3.56s',
  hollow: '21m.3m4.mm..4m3.m4.mm16.m.m..m4.10m3.9m..29m.m3.m3.mm4.3m..m..mm..m3.mm26.5m.mm.m3.mm6.m3.27m..m7.mm3.m..mm..m6.5m..m16.mm4.m21.m.mm.22m.3m..m..m6.3m1' +
    '8.m22.m.m22.3m..15m.12m31.m..m11.m6.m.mm4.m..m8.m10.15m.13m11.m9.m..4m.3m.m14.mm.m3.7m4.mm14.28m..mm4.mm5.4m3.m.mm..4m.mm15.4m4.5m5.3m4.m8.mm.13m..12m' +
    '6.m.mm..13m.m..m..m15.4m3.15m.4m4.m..16m..11m7.m..m..11m.3m.4m11.m4.4m.18m3.mm.m..16m.m3.9m4.m7.13m.8m14.m..6m.15m4.mm3.24m.6m3.m6.23m15.m.mm.20m3.m.m' +
    'm.9m.13m..4m.5m..m.m.21m.mm15.mm..21m.m3.18m.14m..mm3.m..13m3.4m20.mm.19m..m5.17m.17m8.10m..m.m26.3m..4m..mm..4m8.18m.3m.4m3.4m..m7.11m..mm3.mm.m19.m.' +
    'm3.m.m..m3.m3.m4.m..m3.m.13m4.m.mm..6m.m7.m4.mm8.m24.m6.4m.m3.m10.mm3.m.14m3.m..9m.m3.m.mm49.m10.m6.10m..9m7.mm.5m.m62.m3.m6.m6.m..m..9m3.m..m4.mm..m1' +
    '2.m3.m8.4m13.m15.m7.m15.m.6m.mm.mm6.m18.mm4.m26.mm4.m4.m3.m.mm26.mm3.m.mm6.m17.mm5.m4.m3.m25.mm5.m..m..m4.m..m16.mm.5m9.m5.m3.m3.4m3.mm..3m3.m4.m20.m3' +
    '.m.mm3.7m..m15.m3.m..3m12.3m3.mm3.12m..m.7m18.4m3.12m4.5m17.4m12.m4.mm3.5m3.3m3.6m..m13.m7.5m..6m..m3.6m16.3m14.m3.m..15m.7m..m12.m8.9m.7m..7m14.m17.m' +
    'm.mm.20m30.7m.15m..m11.m..m9.mm.8m.10m..8m9.m20.23m..m3.m7.m..m13.28m30.27m.3m7.5m11.37m19.28m.m10.mm.m11.8m.16m.9m21.19m.11m7.m..4m9.27m.6m..m20.32m8' +
    '.6m3.m6.33m..m20.m.28m.mm.3m3.m.mm.4m7.6m.29m20.m..mm6g22m3.mm5.mm.mm7.m..4m.17m7g4m20.mm..m8g20m4.m6.4m.m4.m5.m.15m12g3m24.m9g9m.5m3.mm7.6m3.m5.21m13' +
    'gmm24.11g7m3.m..m6.m7.3m13.m3.5m..6m14gmm22.mm11g4m.mm..m13.mm5.mm3.m15.mm3.5m14g3m22.12g4m..4m13.m.m3.8m18.6m14gm16.m4.m..12g3.m.mm16.m..4m.m..6m14.m' +
    '.5m14g22.3m12gm..3m19.5m.12m..m11.mm.mm13gm21.3m12g6m18.14m..m6.m12.mm12gmm8.7m4.m.mm13g3m..m16.16m6.5m10.m3.m10gmm7.8m5.3m12g3m4.m8.mm7.14m..9m14.mm8' +
    'g5m18.m.mm10g4m11.9m..14m..9m14.3m5g5m20.mm.mm6g9m7.m.9m..9m.4m.10m.m4.m6.14m21.6mgg6m.mm8.mm.35m..3m9.m..mm3.8m11.m9.8m.3m.m9.mm..12m..15m..3m..5m10.' +
    'mm3.5m24.m3.mm.m.5m9.mm..24m.m.m8.4m11.mm..m..mm21.m3.m3.m..3m3.m9.mm7.5m..13m..mm..m..5m..m7.7m25.5m8.m..m10.m4.mm3.4m3.15m..8m3.m17.m24.m.mm7.mm10.m' +
    'm4.m5.20m7.m4.m21.mm21.m21.m..m12.17m7.m83.m3.m..14m3.m52.m34.12m.mm3.m..4m19.4m6.m17.mm5.3m30.3m5.m.9m.7m6.m10.3m3.m3.m3.m13.mm..6m8.m15.3m3.4m..m.m.' +
    'm26g12.12g12.12gmm10.52g10.mm12g12.12gmm8.m.52g10.mm12g12.12gmm..m5.m.52g.3m.m..m.mm12g12.12g10.m.52g.m8.mm12g12.12gmm6.m3.52gmm8.mm12g12.12gmm10.52g9' +
    'm.mm12g12.12gmm4.m4.m52g5m.3m.mm12g12.12gmm9.m52g.m6.m.mm12g12.12gmm..m.m.m.mm52gmm..m3.4m12g12.12gmm10.52gmm3.m4.mm12g12.12gmm..m3.m3.52gmm..mm5.m12g' +
    '12.12gm11.52g7.m..m.12g12.12g.m..mm..m.m.52gmm..m..m4.12g12.12g4.m3.m..m52gmm10.12g12.12g.m..m3.m..m27g.4m7.13g12.12g12.12g11.m13g.5m6.gm.mm.6m7.m.mm.' +
    '.mm..m11.3m5.m15.m3.m6.mm10.4m9.9m..mm.mm.6m9.m7.m11.3m27.m4.3m5.m.m14.9m..mm..8m23.m5.m..m25.m16.m14.9m.mm..9m28.m28.mm..m27.9m.mm.10m8.m80.12m.mm4.4' +
    'm7.m.m..m41.3m19.mm15.13m5.m7.m3.m5.mm4.m33.m.3m3.m7.m4.m10.m..14m.m3.mm3.m..m9.m8.mm25.m3.3m.9m8.m7.20m.mm.4m..6m..mm3.m4.m3.m..4m21.m..mm3.5m10.mm9.' +
    'mm.17m4g5m13.8m3.m..m10.6m6.mm.9m3.m3.m.m.mm..m..m..mm.9m..5m6g4m13.14m7.m5.4m7.11m13.6m..mm.9m..4m8g3m12.mm..9m.m12.5m7.m.9m3.3m7.25m10g4m6.m3.mm..12' +
    'm12.4m6.mm.12m..mm6.4m9g12m10g3m8.mm..13m..m.m7.3m3.m3.m..13m4.m6.3m12g9m11g.mm12.13m3.mm18.16m..mm4.mm.m14g7m13g3m8.19m18.m3.18m8.15g6m12g..3m6.19m19' +
    '.m3.13m..3m9.14g3m..m13g3m7.m3.16m18.20m10.15g3m..m13g3m7.18m..mm19.m..10m..m5.m.4m15g3m..m13g4m5.m..mm..12m3.m19.mm.9m13.3m14g3m3.m13gm..3m5.mm..15m1' +
    '7.m..13m12.m.m13g.7m..10g5m7.18m19.mm.5m.5m..m9.m3.m12g3m3.m4.9g5m6.mm..14m20.8m..4m12.m4.11g4m3.m4.8g3m7.4m.16m20.15m9.mm..3m8g6m7.3m4g5m10.20m19.13m' +
    '4.m8.7mgg7m..4m.15m..m10.12m..3m15.m.m.5m..m3.m13.15m6.3m..9m3.m12.3m4.5m..m.m10.m6.5m.4m3.m10.m..12m..m5.m..mm.9m..mm12.3m3.9m..m17.3m..m..m3.m10.14m' +
    '3.m3.3m3.16m17.10m3.m12.m.mm.4m..3m11.3m..m.9m..mm..3m3.13m.3m14.9m..3m14.m..m.8m9.m5.16m.mm.mm..mm.16m15.7m3.m15.m3.mm.mm20.11m.3m..m.mm.mm..15m16.9m' +
    '.m13.10m21.15m..3m3.17m17.11m14.3m.m..3m19.m..9m3.mm..mm5.15m18.m3.6m.m12.m.3m..4m20.10m7.mm5.m.13m7.m3.m10.6m14.m3.3m14.m7.m.10m12.3m..14m5.m5.m4.m3.' +
    '5m..m16.mm15.m6.m3.11m.mm.mm3.m3.14m24.3m16.4m11.m3.m7.m3.17m4.mm.mm..10m11.mm12.mm17.m14.4m7.10m.5m.m8.4m..4m..3m3.m3.3m.3m40.m5.4m7.m..mm3.mm.4m..m3' +
    '.m6.4m7.m.3m4.8m27.m.m14.7m6.m.m4.7m5.m10.m15.6m..m3.m40.5m.3m4.mm5.m.mm..mm..mm7.3m16.mm..3m..m3.m37.7m8.m7.m6.mm..m4.4m3.mm10.mm.m4.m3.m..3m36.7m5.m' +
    'm7.mm7.m.m..7m13.m3.3m4.m3.m.5m34.4m8.m..m8.mm.mm.m..m..m..m..m9.m3.m..mm.m7.m..5m11.m17.m6.mm7.m3.mm7.m4.m4.m.m..m..mm3.mm..m..4m.m3.mm9.3m15.m12.mm.' +
    '3m12.m3.3m..m3.m4.m4.3m..m3.10m.m..3m..3m40.m3.mm13.m.6m3.3m3.m4.m4.24m.m9.m14.m14.mm..m6.m7.m.8m.mm.10m..3m.mm..17m..mm10.m7.m23.m11.m.m..10m..11m.3m' +
    '..11m..8m.6m13.m23.m12.3m..10m.10m.11m.21m.m.m41.m..m3.mm3.60m6.m4.m14.m13.m..4m.mm3.49m..14m.m4.mm13.5m3.mm.4m.4m.54m..7m..m.3m..m..m15.mm3.mm..m3.18' +
    'm..59m.mm..m14.m3.mm3.m3.mm.78m4.m9.m3.7m..mm.16m.20m',
  sunken: '309s.111s..110s..109s4.6s..100s5.s.ss..100s8.3s4.96s10.ss..s.95s11.ss..s.4s.33s5.51s12.ss6.ss..32s5.24s4.23s13.s5.4s.33s5.24s3.24s12.s4.39s5.20s.4s..2' +
    '4s7.49s6.18s..4s..26s3.51s7.6s14.3s..26s.53s7.5s15.3s..80s7.7s13.4s.16s4.60s8.6s14.ss3.15s5.59s8.ss..3s13.ss4.10s.3s5.59s8.ss..3s21.3s.4s..ss6.58s9.ss' +
    '.4s15.s9.s13.ss.54s12.3s43.53s7.15s37.53s4.21s34.52s4.23s33.51s5.23s33.34s..13s7.23s33.34s21.24s33.34s21.25s32.34s21.25s32.34s.s18.26s32.34s.s18.26s32' +
    '.36s18.26s32.36s18.26s32.36s8.36s4.s26.35s9.37s20.9s3.34s9.37s17.49s8.38s16.50s8.38s16.50s7.38s17.50s7.37s17.51s7.36s17.52s7.7s4.24s18.53s6.7s4.8s34.5' +
    '3s6.7s4.8s22.4s8.53s6.7s4.8s17.13s4.52s7.7s4.8s15.17s..52s7.7s4.8s13.73s7.7s4.8s12.74s7.7s4.8s11.75s7.7s4.8s10.76s7.7s4.8s9.46s.30s7.7s4.8s9.46s14.17s' +
    '7.7s4.8s9.15s..29s14.17s7.7s4.8s8.16s.30s14.17s7.19s8.18s4.25s14.17s7.19s7.16s8.23s15.17s7.18s8.14s11.22s15.17s7.18s8.13s12.21s16.17s7.17s9.12s14.19s1' +
    '7.17s7.16s10.12s14.17s19.17s8.14s11.11s15.7s36.10s8.5s.5s14.11s15.8s15.8s12.10s9.3s..s18.11s15.7s14.12s10.10s9.3s..s11.18s15.7s12.15s9.11s9.ss12.21s14' +
    '.7s12.15s9.11s9.ss11.22s14.7s12.15s9.11s22.19s.3s12.8s11.17s8.11s10.5s6.21s3.s10.8s11.19s5.13s9.8s3.23s3.s8.9s11.19s5.12s9.10s..24s10.9s12.19s5.12s8.1' +
    '1s..27s4.12s12.8s4.7s4.13s8.11s..42s13.8s4.7s4.75s14.8s4.7s4.74s15.8s4.7s4.73s16.8s4.7s3.73s17.8s4.7s3.55s..14s19.8s4.7s3.55s4.9s22.8s4.7s7.51s25.s9.8' +
    's4.7s7.51s26.s8.8s4.7s7.51s26.s8.8s4.7s7.51s19.24s4.7s7.51s17.26s4.7s7.51s9.s6.38s7.51s16.38s7.50s16.38s8.49s17.38s8.34s.13s18.37s9.34s3.9s20.36s10.34' +
    's4.s27.35s11.34s4.ss26.25s21.34s4.ss26.25s21.34s4.ss26.25s21.34s5.s26.25s21.34s32.25s21.34s32.25s21.34s6.ss24.25s9.s11.34s6.3s23.25s5.14s..34s7.ss24.2' +
    '3s5.51s7.s15.s10.21s5.52s23.ss10.19s6.52s7.ss14.3s11.16s6.58s3.s49.59s3.s49.59s53.59s53.59s53.59s53.53s59.52s48.s11.51s48.3s10.50s49.3s4.ss4.31s17.s49' +
    '.4s..7s.31s16.s50.46s15.s.s21.s11.3s12.45s16.s35.3s13.13s.30s15.ss36.ss13.13s.30s15.3s35.ss13.13s..29s15.3s35.ss14.12s3.28s30.s23.s..3s9.12s5.12s..43s' +
    '.s18.45s3.567s'
};
/**
 * [x0, z0, x1, z1, top of the solid, columns, rows, heights, what one sees]: cells of about 0.125 m.
 * Heights: A, B .. = 2, 4 cm .. above the top of the solid, a, b .. = below it, ~ = nothing is there. What: as above, snow is always a.
 */
var THINGS = {
  court: [
    [-6.09, 5.765, -2.85, 6.435, 1.44, 26, 5,
      'eed.dc.bcbc.cc..ddcc.cb.cdcb18.B4.cc4.BB18.cc3.BB18.bcd3bcb3cb.4c.5cdd..e',
      '3a.a.5a3.6a.a..80a.6a3.6a..7a.'],
    [2.85, 5.765, 6.09, 6.435, 1.44, 26, 5,
      'eec.dd.3d..7d..dd.cdc10.b12.bccb7.3b11.bbccb6.5b9.bbcc3d3c3db.edcc.dd..3d..e',
      '3a.a..5a..8a.81a.6a3.6a..7a.'],
    [-4.73, -4.755, -1.49, -4.085, 1.44, 26, 5,
      'ee..cb.cdcc.bb3c3d.dc.cdb24.cb23.bcb22.bbcd..cdd..cb.7c..3d..e',
      '5a..4a3.6a3.aa.78a.7a..6a..7a.'],
    [1.49, -4.755, 4.73, -4.085, 1.44, 26, 5,
      '3ecdd.4d.cd..ded..dd.cdcb3.bb17.bcb22.bbcb10.bb8.4bcd..bcb3cb.edcc.cc..3d..e',
      '4.7a3.8a..80a.3a..a3.6a..7a.'],
    [8.3, 4.05, 10.5, 5.15, 1.2, 18, 9,
      '~7.~b9.6EBb.CD5Cb.5EDBb.B5CBb.3EDDC.b.B5C.b.5DC.b.6CBb.6CBbC4D3Cb.6CB.CDDC4Bb.4CBC..DDC5.b8~3.4b..~',
      '15.aa.26a.17a.17a.17a.17a.27a9.8a.'],
    [-5.8, -12.15, -3.8, -10.65, 1.1, 16, 12,
      'oi.4EBhhjmm3~ngCGGHGF.bccdim~ogDGHGGFDB.CB.flmgDGHGGFE4DC.fkgCGHHG3EDEEDBbmgCFHHFE3DEEDC.nhC4GE3DEED.d~hD4GFDCCEDBeg~gE4GEDBBCCdgimdF3GFEC4.hhombE3GFDB..chkm~lbEEDEC.dhjll3~',
      '..6a.aa5.a.12a..15a.64a.15a.46a.13a3.']],
  foundry: [
    [-12, 2.95, -9.8, 4.25, 1.1, 18, 10,
      '7.~5.~.fc~.BB4.~5.fdcdf.BB4.~5.fcbcf7.~.BB..cecde4.CB.~.BC..~.f.~4.B..~5.~hiid..B4.~5.igegi.BC4.~..CB.hedei7.~5.dhfhd7.7~3d~',
      '32.3s..ss11.4s9.ss3.3s5.ss3.s23.s16.3s..ss7.ss..4s14.3s19.']],
  hollow: [
    [-3.7, -9.81, -1.511, -8.91, 0.3, 18, 7,
      '5pooponppooPH.d5pnnoop4oPH.dppop3noop4oPH.dppo5nop4oPH.dppoo4nop4oPH.dppoo5np4oPH.d4po4nop3oPH.d',
      '12m6.11m6.6m3.3m7.5m3.3m7.5m4.mm7.6m3.mm7.8m.3m.5m'],
    [1.511, -9.81, 3.7, -8.91, 0.3, 18, 7,
      'd.IP4op5n4pd.IP4o4pn5pd.IP3op5o3pood.IP9o3pood.IPp9o3pod.IP10o3pod.IPop8o4p',
      '8.4m.5m8.10m7.m3.7m13.5m4.m9.4m14.4m5.m8.4m'],
    [-3.7, -9.81, -1.849, -8.91, 0.7, 15, 7,
      '12~PEf12~PEf12~PEf12~PEf12~PEf12~PEf12~PEf',
      '103.mm'],
    [1.849, -9.81, 3.7, -8.91, 0.7, 15, 7,
      'fEP12~fEP12~fEP12~fEP12~fEP12~fEP12~fEP12~',
      '61.m43.'],
    [-3.7, -9.81, -2.149, -8.91, 1.3, 12, 7,
      '11~e11~e11~e11~e11~e11~e11~e',
      '11.m71.m'],
    [2.149, -9.81, 3.7, -8.91, 1.3, 12, 7,
      'e11~e11~e11~e11~e11~e11~e11~',
      '84.'],
    [-12.195, 9.055, -9.345, 10.945, 1.18, 23, 15,
      '48.19b4.7b4.7bc4.4b10.4bc4.3b11.4bc4.4b4.H5.4bc4.c3b7.C3.3bc4.4b7.J3.3bc4.4b11.bbcc4.4b10.3bcc4.6b7.4bcc4.9b.7bcc48.',
      '45m.22m.22m.161m..21m..21m4.19m4.19m'],
    [-6.425, 5.055, -3.575, 6.945, 1.18, 23, 15,
      '48.3c3b6.7b4.5b8.6b4.4b10.5b4.4b11.4b4.4b11.4b4.4b5.B.D4.3b4.4b6.C4.4b4.bccbb4.C4.5b4.bbccbb8.bb3c4.bbccbb7.3b3c4.8b3.4b4c48.',
      'm4.20m3.249m.21m4.19m4.19m'],
    [-12.155, -5.565, -9.305, -3.675, 1.18, 23, 15,
      '~5gikn~~nh9.ji5gikn~~f10.k6hiln~~11.liih4d4c11.l3i3dcc3b11.m3jddcc3bC..9bnljjd3cbb.I3.7bd~jgd3cbb6.bb4cd~~f5c3b5.bb4c3~cc7b..D..b5cn~~4b9.b3c3dmp~12.b4c3dko~11.bd~~ol3ijn~6.bcdefgh~~pm4lm~dbcddghhijkl4~oo5~',
      '3.mm..mm5.7m5.6m..11m.m..6m..11m.22m.22m.21m..21m..20m3.20m3.21m..22m.9m4.9m.9m6.7m.m..m..3m6.mm..3m7.5m12.'],
    [-7.195, -14.475, -4.345, -12.585, 1.18, 23, 15,
      '48.7b4.7bc4.5b8.4bcc4.5b9.bb3c4.cc3b9.3bcc4.3cb5.B4.4bc4.3cb4.BB5.4b4.4cb..G7.4b4.4cb.C8.4b4.4cb10.4b4.c5b9.4b4.9b..8b48.',
      '3.8m6.mm..mm3.5m.3m..5m3.m..21m..21m..22m.195m3.20m..4m..mm'],
    [-13.705, 1.675, -10.855, 3.565, 1.18, 23, 15,
      '~d3.cegikl5~4l3kfd3.bbcdgij4~if3ghhfd4.bbcddf4~iff3ghfd4.bb3cbb4c3dgghic4.bbcbb.bb4cddfgikd4.4b3.bb3cddgilmf4.3bDI3.b4cdik~~mkd..bb..I3.bb3cdjj~~mkddccbb.C3.bbccddee~~ig3dccbb.C..4b4.~~gg3dcc7bccbb3.~~ff4d4cbb5c3b.~~ff4egj~~gffeeddccbb~~3eddgkn~~ggffeeddccb~~eddehko4~hggffeeddc~',
      '.10m5.19m4.19m4.7m.5m..14m..4m3.14m3.4m..14m.7m.14m..19m4.19m4.20m3.21m..21m..8m..11m..7m3.11m..6m5.10m.'],
    [9.345, 9.055, 12.195, 10.945, 1.18, 23, 15,
      '48.bbcc4b3.8b4.5b6.7bc4.4b8.6bc4.4b5.CH..5bc4.4b4.FB4.4bc4.4b3.4B4.3bc4.5b3.CB5.3bc4.5b9.4bc4.5b9.3bcc4.c7b6.3bcc4.cc9b..4bcc48.',
      '4m..16m.67m4.19m4.19m.m..21m..21m..20m3.19m4.19m4.19m4.19m6.19m4.19m'],
    [3.575, 5.055, 6.425, 6.945, 1.18, 23, 15,
      '48.7b3.bb.5bc4.4b9.4bcc4.3b11.3bcc4.3b11.5b4.bcbb4.F.G4.4b4.bbcb5.B5.4b4.bbcbb6.B3.4b4.5b10.4b4.5b9.5b4.3bccb7.6b4.3b3c3b.9b48.',
      '.205m.90m.19m5.18m5.'],
    [9.305, -5.565, 12.155, -3.675, 1.18, 23, 15,
      '4g4fgg7~jj3kog6cddeh3~ghhiijjkogc.bbccddegk~~fghhiijjnfc..bb3c5bcc4diinfc3.bbc3b.3bcc3dhingc4.4b4.bbccddlmpgc4.3b6.b3cd3~gee3dcb5.C.7bd3~3dccb..IJ.7b..3~3dccbbD..5b5.3~3d3cbb.4b7.~kk4d4cbb10.~6ij4~gb9.~hh5i4~jd8.b~4h~i5~p3h5gh~',
      '9.m8.5m5.5m4.3m.4m.m.9m10.m.89m3.23m3.20m3.20m3.20m.22m.6m5.11m.7m4.11m6.m6.9m.'],
    [4.345, -14.475, 7.195, -12.585, 1.18, 23, 15,
      '48.7b4.7bc4.5b7.6bc4.cc3b8.5bc4.cc3b8.B5b4.ccbb9.L.4b4.ccbb5.B4.B4b4.cc3b4.B3.B.4b4.cc3b8.C.3bc4.cc3b10.3bc4.3cbb10.3bc4.3c6b3.7b48.',
      '8m10.13m9.265m5.13m.4m5.mm4.6m'],
    [10.855, 1.675, 13.705, 3.565, 1.18, 23, 15,
      '~~ddcbb.bcei~~miijjkkm~feddcbb3.bd~~jhiijjkk~feedccb3.ce~~hhii3jkkffeddcbb..5c5djkkffeddccb.bb.b3c4dll~gfecddcbb..CDbbcc3do3~gfd3cbb.H..bbcc3d4~kgddccb6.bbc3df4~nddccbbC4.5b..d~~nidd3cbb3.4b5.~~iidd4c6b7.e3h3d5c3b9.g7ho~~b11.h3g4hn3~11.~i4gi5~f8.b~',
      '..10m..8m.12m..8m..11m..9m.8m.10m4.19m4.11m.7m5.18m6.18m5.19m4.19m..22m.m.20m4.5m..12m.3m.3m4.11m..mm8.10m.'],
    [-1.25, 4.05, 1.25, 5.75, 1.2, 20, 14,
      '9~m4ijihh~~4mo~nlgc7.3bhhilomie12.efilolid12.efilolid.CC9.efilomidGHHG8.egilomieH..H8.3klomidH..H8.~4omidGHHG8.5~mid.CC9.5~mid7.bdfhn5~mifdb.cehkmm8~nljhhkmn27~',
      '24.m20.14m.m5.13m.mm3.3m3.8m.mm4.m5.7m..m4.m3.m.7m7.m..mm.7m7.m5.7m6.mm4.8m6.mm.7m10.mm.3m14.mm33.']],
  sunken: [
    [-8.6, 7.2, -7.4, 10, 0.373, 10, 22,
      '7I3.7I3.7I3.7I3.7I3.7IB..7IE..7IG..7IF..7IF..7IE..7ID..7ID..7IC..7IC..7ID..7IE..7IF..7IG..7IG..7IH..7IH..',
      '220s'],
    [-13.4, 3.4, -10.8, 4.6, 0.373, 21, 10,
      '42.168I',
      '210s'],
    [-8.6, 7.2, -7.7, 10, 0.56, 7, 22,
      '5I..5I..5I..5I..5I..5I..5I..5I..5I..5I..5I..5I..5I..5I..5I..5I..5I..5I..5I..5I..5I..5I..',
      '154s'],
    [-13.4, 3.7, -10.8, 4.6, 0.56, 21, 7,
      '42.105I',
      '147s'],
    [-8.6, 7.2, -8, 10, 0.747, 5, 22,
      'II3.II3.II3.II3.II3.IIH..IIH..IIH..IIH..IIH..IIH..IIH..IIF..IID..IIB..II3.II3.II3.II3.II3.II3.II3.',
      '110s'],
    [-13.4, 4, -10.8, 4.6, 0.747, 21, 5,
      '42.6I3H54I',
      '105s'],
    [8.2, 2, 9.1, 5.2, 0.6, 7, 26,
      '3cdceoJjccdn~Jqjdn~~J~~l3~I6~I6~I6~I6~I6~J6~K6~K6~L6~L6~L6~L6~K6~I6~H6~F6~F6~G6~G6~H6~H6~H6~',
      '13s.5s..s..s3.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.'],
    [8.27, 2, 9.17, 5.2, 1.2, 7, 26,
      'E6~H6~H6~H6~H6~H6~G6~H6~H6~I6~I6~J6~b6~b6~b6~b6~K6~K6~K6~J6~J6~J6~J6~J6~J6~I6~',
      's6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.'],
    [7.4, -10, 8.6, -7.2, 0.373, 10, 22,
      '..8I..8I..8I..8I..8I..8I..8I..H7I3.7I3.7I3.7I3.7I3.7I3.7I3.7I3.7I3.7I3.7I3.7I3.7I3.7I..H7I',
      '220s'],
    [10.8, -4.6, 13.4, -3.4, 0.373, 21, 10,
      '147I63.',
      '210s'],
    [7.7, -10, 8.6, -7.2, 0.56, 7, 22,
      '..5I..5I..5I..5I..5I..5I..5I..5I..5I..5I..5I..5I..5I..5I..5I..5I..5I..5I..5I..5I..5I..5I',
      '154s'],
    [10.8, -4.6, 13.4, -3.7, 0.56, 21, 7,
      '105I42.',
      '147s'],
    [8, -10, 8.6, -7.2, 0.747, 5, 22,
      '..3I..3I..3I..3I..3I..3I..3I..3I..3I..3I..3I..3I..3I..3I..HII..HII..HII3.II3.II3.II3.II3.II',
      '110s'],
    [10.8, -4.6, 13.4, -4, 0.747, 21, 5,
      '42I8HGFE52.',
      '105s'],
    [-9.1, -5.2, -8.2, -2, 0.6, 7, 26,
      '~lfggiF~~kfgqF3~kn~E6~E6~D6~D6~D6~E6~F6~H6~I6~J6~J6~J6~I6~I6~H6~G6~G6~F6~G6~G6~H6~H6~H6~E',
      '.6s..5s3.ss.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s'],
    [-9.17, -5.2, -8.27, -2, 1.2, 7, 26,
      '6~H6~H6~H6~H6~H6~H6~H6~H6~H6~I6~b6~b6~b6~b6~H6~G6~G6~F6~E6~E6~E6~F6~F6~F6~F6~C',
      '6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s6.s']]
};
/**
 * [x0, z0, x1, z1, top of the solid, radius (0: a box), lowest and highest point of the grid, cells along x, along z (a column: all around it, and 0), rows, distances, what one sees]: cells of about 0.125 m,
 * rows from the bottom up; the faces to the west, east, north and south, a column once around from the east over the south.
 * Distances: A, B .. = 1, 2 cm .. in front of the solid; a .. j = 1 .. 10 cm behind its face, k .. t = 3 cm more each, u .. z = 10 cm more each; ~ = nothing is there.
 */
var SIDES = {
  court: [
    [5.87, -9.415, 12.05, -3.385, 1.08, 0, 0, 1.08, 49, 48, 9,
      '5EZZ41E6a11b5a13.a5b13a11b5a13.6b13a11b5a13.6b18a8.4a12.aa5b17a9.18a10b11a9.18a10b7ED6ED8EC120E8a8b6.8a7.7a4b8a8b6.8a7.7a4b8a8b6.8a7.7a4b7a9b20.8a4b7a8b16.17b7a8b16.17b14ED8ED72E882.', '1746.'],
    [-12.465, 3.52, -8.255, 7.48, 0.96, 0, 0, 0.96, 34, 32, 8,
      '32D9b6a9b8c9b6a9b8c9b6a9b8caa7b8c7.10a7b8c7.8a7EC8EC7EC39E32D13b8a5b6a13b8a5b6a13b8a5b6a6.21b5a6.21b5a15EC7ED40E544.', '1056.'],
    [-12.465, -7.48, -8.255, -3.52, 0.96, 0, 0, 0.96, 34, 32, 8,
      '32D14.a17b14.18b14.33b6.6b5a15b6.6b5a8EC55E32D7b6c7a8b4c7b6c7a8b4c7b6c7a8b4c11b6cb5.20b6cb5.9b8ED14ED40E544.', '1056.'],
    [5.89, -9.363, 6.746, -8.507, 8.458, 0.428, 1.08, 4, 22, 0, 23,
      'AC.ABABALDAAC.AB.BA.CA.Aa..aA.aA..Aa.AaA.aA..Aa..aA.aA..Aa.AaA.aA..Ba.AaA..A..Ba.AaA..A.3dccd4c3d3cddcc5dcdd3c4d3cddcc5dc3dcc4d3cddcc5dc3dcc5dccddc6dc3dcc9dc6dc4dc299d', '22rb3r3b3rbb3r3b3rbb3r3b3rbb3r3b3rb22r418.'],
    [5.89, -4.293, 6.746, -3.437, 8.458, 0.428, 1.08, 4, 22, 0, 23,
      'AC.AB.BA.CAAC.BB.BA.CA.Aa..aA.aA..Aa.AaA.aA..Aa..aA.aA..Aa.AaA.aA..Ba.AaA..A..Ba.AaA..A.3dc3d3c3d3cddcc5dc3dcc4d3cddcc5dc3dcc4d3cddcc5dc3dcc4d3cddcc5dc3dcc4dc5dc5dc4dc10dc10dc277d', '22rb3r3b3rbb3r3b3rbb3r3b3rbb3r3b3rb22r418.'],
    [11.174, -9.363, 12.03, -8.507, 8.458, 0.428, 1.08, 4, 22, 0, 23,
      'ACJPBABA.CAAC.AB.BA.CA.Ab..aA.aA..Aa.AaA.aA..Ab..aA.aA..Aa.AaA.aA..Ba.AaA..B..Ba.AaA..A.dd3cd3c4d3cddcc4d3cddcc5dccddcc4dcc3dcc5dccddcc4dcc3dcc5dc4dc5dc3dcc5dc4dc9dc300d', '22rb3r3b3rbb3r3b3rbb3r3b3rbb3r3b3rb22r418.'],
    [11.174, -4.293, 12.03, -3.437, 8.458, 0.428, 1.08, 4, 22, 0, 23,
      'AC.AB.BA.CAAC.AB.BCLDA.Aa..aA.aA..Aa.AaA.aA..Aa..aA.aA..Aa.AaA.aA..Ba.AaA..B..Ba.AaA..A.ddcc3dcc4dcc4dc4dcc3dcc4dcc4dc4dcc3dcc4dcc4dc4dcc3dcc4dcc4dc4dcc3dcc5dc4dc5dc3dc11dc9dc11dc266d', '22rb3r3b3rbb3r3b3rbb3r3b3rbb3r3b3rb22r418.'],
    [-12.398, 3.533, -11.83, 4.101, 5.858, 0.284, 0.96, 4, 14, 0, 24,
      '14BA.A.A.AA.A.A.A14.3bcbbc3bc6bcbbc3bccbccbbcbbccb3cbccb3cbccb6cb3cbccb6cb3cb218c', '28r308.'],
    [-12.398, 6.899, -11.83, 7.467, 5.858, 0.284, 0.96, 4, 14, 0, 24,
      '7BDME4BA.A.A.AA.A.A.A14.3bcbbc3bc3bcbccbbc3bcbbccb3cbccbbcbbccb3cbccb3cbccb3cbccb3cb9cb13cb201c', '8ra19r308.'],
    [-8.89, 3.533, -8.322, 4.101, 5.858, 0.284, 0.96, 4, 14, 0, 24,
      '14BA.B.B.AB.A.B.A14.3bcbbccbbc6bcbbccbbcc4bccbbccb3c4bccbbccb5cbb3cbccb6cb3cbccb215c', '28r308.'],
    [-8.89, 6.899, -8.322, 7.467, 5.858, 0.284, 0.96, 4, 14, 0, 24,
      '14BA.B.A.AB.B.B.A14.3bcbbccbbcc5bcbbccbbcc4b3cbccbbcc4b3cbccbbccbcb4cbccb13cb13cb201c', '28r308.'],
    [-12.398, -7.467, -11.83, -6.899, 5.858, 0.284, 0.96, 4, 14, 0, 24,
      '4BFK8BA.A.A.AA.A.A.A14.3bcbbc3bc6bcbbc3bccbccbbcbbccb3cbccb3cbccb6cb3cbccb6cb3cb218c', '28r308.'],
    [-12.398, -4.101, -11.83, -3.533, 5.858, 0.284, 0.96, 4, 14, 0, 24,
      '14BA.A.A.AA.A.A.A14.3bcbbc3bc3bcbccbbc3bcbbccb3cbccbbcbbccb3cbccb3cbccb3cbccb3cb9cb13cb201c', '28r308.'],
    [-8.89, -7.467, -8.322, -6.899, 5.858, 0.284, 0.96, 4, 14, 0, 24,
      '14BA.B.B.AB.A.B.A14.3bcbbccbbc6bcbbccbbcc4bccbbccb3c4bccbbccb5cbb3cbccb6cb3cbccb215c', '28r308.'],
    [-8.89, -4.101, -8.322, -3.533, 5.858, 0.284, 0.96, 4, 14, 0, 24,
      '14BA.B.A.AB.B.B.A14.3bcbbccbbcc5bcbbccbbcc4b3cbccbbcc4b3cbccbbccbcb4cbccb13cb13cb201c', '28r308.'],
    [-6.09, 5.765, -2.85, 6.435, 1.44, 0, 0, 1.44, 26, 5, 12,
      'ehecb5B15.4B21.5Bk3.dbBA.b5B15.4B21.5Bc.aanB.bCCDEGIK4MQQK6IG3BacdedcaA.bdeedb.BacdedcaBBbd3edbAac4ecaBbd3edbBBbd3edbAac4ecaBbd3edbBBacdedcaA.bdeedb.BacdedcaBBbd3edbAac4ecaBbd3edbBBbd3edbAac' +
      '4ecaBbd3edbBBbd3edbBac4ecaBbd3edbBBbd3edbAac4ecaBbd3edbBBbd3edbAac4ecaBbd3edbBBacdedcaB.bdeecb.BacdedcaB.acdfdca..bceecb..acdfdca.e.EIMPQP3OPQWYZMLLMYROKGDedbaAabdeecbAAbceedcaAabd3ecbBbceef' +
      'dbAAcdfeecbAbc4ecbAbceefdbAAcdfeecbAbc3edbaAabdeecbAAbceedcaAabd3ecbAbdeefdcAAcdfeecbAbc4ecbAbdeefdcAAcdfeecbAbc4ecbAbdeefdcAAcdfeecbAbc4ecbAbdeefdcAAcdfeecbAbc4ecbBbdeefdcAAcdfeecbAbc3edb.A' +
      'acdeecbAAbceedbaAabdefdba.abdfdca..acefdba.abdf', 'b3ab51.3a.b3a52.3a.b.23ab264.a3.a12.a4.b24a269.a17.'],
    [2.85, 5.765, 6.09, 6.435, 1.44, 0, 0, 1.44, 26, 5, 12,
      'bQV~M5B15.4B21.5Bk.aakFDCA.5B15.4B21.5Bc3anBAFILMP5QPPOKHEBBCCDEEFBacdedcaA.bdeedb.BacdedcaBBbd3edbAac4ecaBbd3edbBBbd3edbAac4ecaBbd3edbBBacdedcaA.bdeedb.BacdedcaBBbd3edbAac4ecaBbd3edbBBbd3ed' +
      'bAac4ecaBbd3edbBBbd3edbBac4ecaBbd3edbBBbd3edbAac4ecaBbd3edbBBbd3edbAac4ecaBbd3edbBBacdedcaB.bdeedb.BacdedcaB.acdfdca..bceecb..abdfdca.XXYWVWWQNPQSTTWWUR3T3OLEedbaAabdeecbAAbceedcaAabd3ecbAbc' +
      'eefdbAAcdfeecbAbc4ecbAbceefdbAAcdfeecbAbc3edbaAabdeecbAAbceedcaAabd3ecbAbdeefdcAAcdfeecbAbc4ecbAbdeefdcAAcdfeecbAbc4ecbAbdeefdcAAcdfeecbAbc4ecbAbdeefdcAAcdfeecbAbc4ecbAbdeefdcAAcdfeecbAbc3ed' +
      'b.AacdeecbAAbceedbaAabdefdba.abdfdca..acefdb..abdf', '3a.a51.3a.4a52.3a.b16a.3ab3ab264.a3.a12.a4.25a269.a17.'],
    [-4.73, -4.755, -1.49, -4.085, 1.44, 0, 0, 1.44, 26, 5, 12,
      'bERSR5B15.4B21.5Bk.aahu~~ub5B15.4B21.5Bc3.nBabdbba.BA7.B.3bd~~BBacdedcaA.bdeedb.BacdedcaBBbd3edbAacdeedcaBbd3edbBBbd3edbAacdeedcaBbd3edbBBacdedcaA.bdeedb.BacdedcaBBbdfeedbAbc4ecaBbd3edbBBbdf' +
      'eedbAbc4ecaBbd3edbBBbdfeedbBbc4ecaBbd3edbBBbdfeedbAbc4ecaBbd3edbBBbdfeedbAbc4ecaBbd3edbBBaceedcaB.bdeedb.BacdedcaB.acdfdba..bceecb..acdfdca.X6YUSRQPOLMNNJHGFE3~eedbaAabdeecbAAbceedbaAabd3ecb' +
      'AbceefdbAAcdfeecbAbc4ecbAbceefdbAAcdfeecbAbc3edbaAabdeecbAAbceedbaAabd3ecbAbceefdcAAcdfeecbAbc4ecbAbceefdcAAcdfeecbAbc4ecbAbceefdcAAcdfeecbAbc4ecbAbceefdcAAcdfeecbAbc4ecbAbceefdcAAcdfeecbAbc' +
      '3edb.AabdeecbAAbceedbaAabdefdb..abdfdca..acefdb..abdf', 'b4a51.3a.b..ab51.3a.b3ab3ab.7ab3ab3.b264.a3.a12.a4.21ab3.b268.a12.a4.'],
    [1.49, -4.755, 4.73, -4.085, 1.44, 0, 0, 1.44, 26, 5, 12,
      'u3~b5B15.4B21.5Bk..afCEHE6B15.4B21.5Bc3.nB3~ddcaBA.ACEGHII4MKJIHBacdedcaA.bdeedb.BacdeecaBBbd3edbAac3edcaBbd3edbBBbd3edbAac3edcaBbd3edbBBacdedcaA.bdeedb.BacdeecaBBbdfeedbAbc4ecaBbd3edbBBbdfe' +
      'edbAbc4ecaBbd3edbBBbdfeedbBbc4ecaBbd3edbBBbdfeedbAbc4ecaBbd3edbBBbdfeedbAbc4ecaBbd3edbBBacdedcaB.bdeedb.BacdedcaB.acdfdba..bceecb..acdfdca.e3~B~bddGJM3QPPONNO3POMedbaAabdeecbAAbceedbaAabd3ec' +
      'bBbceefdbAAcdfeecbAbc4ecbAbceefdbAAcdfeecbAbc3edbaAabdeecbAAbceedbaAabd3ecbAbdeefdcAAcdfeecbAbc4ecbAbdeefdcAAcdfeecbAbc4ecbAbdeefdcAAcdfeecbAbc4ecbAbdeefdcAAcdfeecbAbc4ecbBbdeefdcAAcdfeecbAb' +
      'c3edb.AabdeecbAAbceedbaAabdefdb..abdfdca..acdfdb..abdf', 'b3.b51.3a.4a52.3a.b3.b3.b.aa.13a264.a3.a12.a4.b3.b3.b16a265.a3.a17.'],
    [-12.71, -13.16, -12.39, -12.84, 7.2, 0.16, 0, 4, 8, 0, 32,
      '16CAABAAB10A3de3de3de3de3deedd3ed3ed3ed3ed7ed73e8d63effeefefe3fe3fe3fe3fe9f', '32r120.8b96.'],
    [-12.71, -0.16, -12.39, 0.16, 7.2, 0.16, 0, 4, 8, 0, 32,
      '16CAABAAB10A3de3de3de3de3deedd3ed3ed3ed3ed7ed73e8d63effeefefe3fe3fe3fe3fe9f', '32r120.8b96.'],
    [-12.71, 12.84, -12.39, 13.16, 7.2, 0.16, 0, 4, 8, 0, 32,
      '16CAABAAB10A3de3de3de3de3deedd3ed3ed3ed3ed7ed73e8d63effeefefe3fe3fe3fe3fe9f', '32r120.8b96.'],
    [12.39, -13.16, 12.71, -12.84, 7.2, 0.16, 0, 4, 8, 0, 32,
      '16CAB4AB9A3de3de3de3deedde3d3ed3ed3ed3ed3ed77e8d59ef5efeffee3fe3fe3fe3fe9f', '32r120.8b96.'],
    [12.39, -0.16, 12.71, 0.16, 7.2, 0.16, 0, 4, 8, 0, 32,
      '16CAB4AB9A3de3de3de3deedde3d3ed3ed3ed3ed3ed77e8d59ef5efeffee3fe3fe3fe3fe9f', '32r120.8b96.'],
    [12.39, 12.84, 12.71, 13.16, 7.2, 0.16, 0, 4, 8, 0, 32,
      '16CAB4AB9A3de3de3de3deedde3d3ed3ed3ed3ed3ed77e8d59ef5efeffee3fe3fe3fe3fe9f', '32r120.8b96.'],
    [-0.78, 0.07, 0.78, 1.63, 2.35, 0.78, 0, 2.35, 39, 0, 19,
      'daAbdc.BbBECBbdc..cdcA.cdbB.cdbBacdbAadhecfhhecfhgecghgddghgcdghgceghfcehhfcfhec.cedb.cedb.dedaaded.aded.bded.bdec.ce6~e12~e12~e6~6nk12nk12nk6n6id12id12id6i6e.12e.12e.6e39abcbbcbbcbbcbbcbbcb' +
      'bccbccbccbcbb5cbcc39BiAuw~~i6~i4~.i.~u3~i3~v~i4~.~kB~w~~k12~kB~~y~~k5~k4~B~A5~j12~A12~j5~B6~j12~j12~j6~k4mljl4mkk4mljl4mkk4mljl4mkk4mljl4mkk4mljl4mkk4mljl4mkhfbCdghgdCbfhhfbCdghgdCbfhhfbCdgh' +
      'gdCbfhoonmnnmnonm4onmnnmnonmom3nm4nonmoo39u', '117r276.w18.w19.w19.w215.3a10.3a3.3a4.3a44.'],
    [8.3, 4.05, 10.5, 5.15, 1.2, 0, 0, 1.2, 18, 9, 10,
      'QOSUWWSJb8cb8cb8cb8cbc8ae7fee7fee7f10ebAIJIIHFCb8cb8cb8cb8ce35f8dfB3CBB3.bcc3da.cd8edc6dcd8edc6dcd8edc6dcd8edc6d11c7edf7gd8edf7gd8edf7gd8edf7e10cNN4MVV3WUSRPNHBc8dcd6edc8dcd6edc8dcd6edc8dcd6' +
      'ed10b7edh7id8edh7id8edh7id8edh7g10c', 'a6.aa45.b8.b8.b19.6a83.5a12.b9.b6.bb9.b6.bb9.b6.bb9.b6.b7.3b7.b8.b17.b17.b9.b7.9b.17a.b9.b6.bb9.b6.bb9.b6.bb9.b6.b7.3b7.b8.b17.b17.b9.b7.9b.'],
    [8.8, 9.4, 11.6, 11.8, 0.8, 0, 0, 0.8, 22, 19, 6,
      '.CHJMMKKMPSTUW3XUQa8b6a14b9a13c5a.13c5a.19Eaa6c.B5CAABCaa10c6bca56b19E13c9b13c9baa5bc5a9baa6b5a8b.aa6b5a8b.22EDFGIK6MNNOOPTVbYWR4c4b8a4baa3bc5b8a4ba10b8a3ba10b8a3ba22E', '5.13a105.4a3.3a230.14a..aa111.'],
    [10, 10.4, 10.4, 10.8, 3.2, 0.2, 0.8, 3.2, 10, 0, 19,
      'GBBGBNHAGA..ABBA..aab.ABBA.bcbcb.AB.ac3db.AA.bceedba..abcddcc5b9c4bccdeddbbabbdeffec3acdeeddc3b4d6ceddcbbccdefecbabcdffgfcaA.beghjif.DEAeijllkbGJEhklnn~~JPH~~npr~~MTH~~q', '190.'],
    [-5.8, -12.15, -3.8, -10.65, 1.1, 0, 0, 1.1, 16, 12, 9,
      'BDDPDDVTPKEOC10DCC10DC11DCC6DCCDDC.BC3B.a.ABAfcc3dghgecbl3kjk3lkjho3n3onnmllBD8EDB.DD6EDDAcDD5EDDCagDD5EDDCdkCD4E3DBfnAD3E3DBdmskBDEDDCBdlswokbCCBbckswzuokdbdnqtuyC5D5EDDB.cC10EDCAaeDD8EDDC.' +
      'cg3D6EDDCAbei4D4E3DB.dhkC4D3EDDC.cgjlfC3DEEDDCAcfjln~aC4DCccgjklos~~BCCDCB3klmosu12NJFA.B11DCB.bC10DCB..d11DC..be10DCA.bcgC8DCA.bcelB8DBbcdhlp~6DCBcfhknot~.C3DCaejklpuvw', '8.3a77.aa11.3a86.a3.a4.3a.a.11a121.3a13.18a99.a12.a..aa7.9a'],
    [-6.72, 11.28, -6.08, 11.92, 1.9, 0.32, 0, 1.9, 16, 0, 15,
      'ADb.XWZBZDMVPZOW3DBA.CACDDACDD.3DCBCDBCDD.3DA3DB.DD3CDA3DC3DA.CDDCDDB3DCCDAdcACBBDDB3DC.BfjkjBa.DD..DC.c.ffe.cfd.efcB.egagigafihafihagikbklkbklkbklkbklkbklkbklkbklkbkl.Cab.Cab.Cab.CabAEACAEA' +
      'CCEA.AFA.hffdjkifeghifeij16~', '5.aa5.aa130.p.3p.3p.3p.3p.3p.3p.3p.pp19.a3.aa4.a..16a16.'],
    [4.28, -12.72, 4.92, -12.08, 1.9, 0.32, 0, 1.9, 16, 0, 15,
      'aQDCCOMZD.Bb.QYcCDCBDCDB.ACABD3BDCB3DB..B.C3DBD3CDDC.bB.BCDD5CDDB.bA..CDCcBBAaCDA.bA..DDbhffijgB.ab.baCcgfeAefeAefeAdedAeihafihbfihbfihbflkaklkaklkaklkaklkaklkaklkaklkakb.B.b.Bab.Bac.B.A.EB.' +
      'AEB..EB..ECeikifdejjhdhihge16~', '6.aa136.pp.3p.3p.3p.3p.3p.3p.3p.p16.a3.aa4.a4.17a16.']],
  foundry: [
    [7.905, -14.566, 13.315, -14.063, 0.37, 0, 0, 0.37, 43, 4, 3,
      '4d.7a91.7~172.', '282.'],
    [7.905, -14.066, 13.315, -13.563, 0.555, 0, 0, 0.555, 43, 4, 4,
      '8d188.aa178.', '376.'],
    [7.905, -13.566, 13.315, -13.063, 0.74, 0, 0, 0.74, 43, 4, 6,
      '9d3cd3c..aa.3a243.6a18.15a258.', '564.'],
    [7.905, -13.066, 13.315, -12.563, 0.925, 0, 0, 0.925, 43, 4, 7,
      '8d8cd3ca3.3a287.39a305.', '658.'],
    [7.905, -12.566, 13.315, -12.063, 1.11, 0, 0, 1.11, 43, 4, 9,
      '8d3cd8cedcc4d7.a338.3~12abb5a~aa4b28ab9ab17a387.', '846.'],
    [7.905, -5.537, 13.315, -5.034, 0.37, 0, 0, 0.37, 43, 4, 3,
      '4c..aa..aa184.9~a8.~~13.a15.3a34.', '282.'],
    [7.905, -6.037, 13.315, -5.534, 0.555, 0, 0, 0.555, 43, 4, 4,
      '8c3.b322.8a.6a3.4a20.', '376.'],
    [7.905, -6.537, 13.315, -6.034, 0.74, 0, 0, 0.74, 43, 4, 6,
      '16ca..b501.7a..11a5.11a.6a', '564.'],
    [7.905, -7.037, 13.315, -6.534, 0.925, 0, 0, 0.925, 43, 4, 7,
      '20ca..a3.a587.b26a4b12a', '658.'],
    [7.905, -7.537, 13.315, -7.034, 1.11, 0, 0, 1.11, 43, 4, 9,
      '28ca3.aa726.8b6a~10b3a4~b30a8b15a', '846.'],
    [7.905, 4.074, 13.315, 4.577, 0.37, 0, 0, 0.37, 43, 4, 3,
      '4c4a78.6~5.~.10~a172.', '282.'],
    [7.905, 4.574, 13.315, 5.077, 0.555, 0, 0, 0.555, 43, 4, 4,
      '3cd3cd368.', '376.'],
    [7.905, 5.074, 13.315, 5.577, 0.74, 0, 0, 0.74, 43, 4, 6,
      '12d4c247.29a5.3a264.', '564.'],
    [7.905, 5.574, 13.315, 6.077, 0.925, 0, 0, 0.925, 43, 4, 7,
      '12d8ca3.a289.13ab29a301.', '658.'],
    [7.905, 6.074, 13.315, 6.577, 1.11, 0, 0, 1.11, 43, 4, 9,
      '12dc3dc3dc3d4caa343.7a..16ac7a10b7a..16abb6a3b7a387.', '846.'],
    [7.905, 13.104, 13.315, 13.607, 0.37, 0, 0, 0.37, 43, 4, 3,
      '4c200.12~7.16~36.a6.', '282.'],
    [7.905, 12.604, 13.315, 13.107, 0.555, 0, 0, 0.555, 43, 4, 4,
      '8caa.a321.9a20.aa12.', '376.'],
    [7.905, 12.104, 13.315, 12.607, 0.74, 0, 0, 0.74, 43, 4, 6,
      'ddccddccdd6c505.a12.a6.7a8.a7.', '564.'],
    [7.905, 11.604, 13.315, 12.107, 0.925, 0, 0, 0.925, 43, 4, 7,
      '13d3cd3c4a591.39a4.', '658.'],
    [7.905, 11.104, 13.315, 11.607, 1.11, 0, 0, 1.11, 43, 4, 9,
      '28d..aa728.bb7a~3a8~7a8~6a.9ab13ab17a..', '846.'],
    [-6.99, 4.93, -4.75, 7.17, 1.3, 1.12, 0, 1.3, 56, 0, 10,
      '.aa.3a.a.a.a.10b9a8.9a.a.a.a.a..3a.a.a.a.10baa.6a8.9a.a.a.a4.3a.a.a.a.10baa.6a8.9a.a.a.a5.aa5.a.10b.a.a.a.aa8.9a.a.a.a4.3a7.10b4a.4a8.9a.a.a.abc3bgfe3c8baba4b5c6bcd8cbba6ba4bdf4c6babababbaa5' +
      'c6a6cbcbc5abbaba4bdf4c6bab7abcbcc6a4cbcbcbb9aABAABCab4BCBCBCAABA7BCBCBCB3CD6C4A5BAABABABCCab9CBABA3BCCBBCBCBCBC3D6C3A7BAB', '560.'],
    [-4.56, 5.32, -2.32, 7.56, 1.3, 1.12, 0, 1.3, 56, 0, 10,
      '5a7.a.a5.aba4babab7.ccbc6b8.aa.a8.a.a5.ababaab4a7.ccbc3babb8.aa.a8.a7.abab7a7.bcbc3babb8.b5cbcbccb4cbcbbcbcb10c3dc4dcddcbababd5b3cbcbcbcbbcbbcbcbbcbcbcbccbcb4cddcdcddcdcab4a6b3cbcbcbcbbcbbcb' +
      'cbbcbcbcbccbcbcbccddcdcddcdc6a6b3cbcbcbcbbcbbcbcbbcbcbcbccbcbcbccddcdccdcdc6a6b3cbcbcbc5bcbc6bcbccbcbcbccddcdccdcdc6a5b8BA6B4D5CDDCD7BCBCBCBC5B5ABBA7BC8B5DCDC5DBBC4B8CBC3BABBA4B', '560.'],
    [3.11, 3.02, 5.35, 5.26, 1.3, 1.12, 0, 1.3, 56, 0, 10,
      'aa18.9a3babbababaab5a.a.8a6.A11.aa.8ababaab8a.a.a.3a.4a6.A.A9.aa.3a.6abaab6a.a.a.a.a.a.3ab6.A.A9.aa.8abab3a.9a.a.3a.a.b9c9bcbcbcb8.b4c8b6.5b9c9bcbc3b8.4bc8b6.4ba9c11bc3bA7.13b6.bbabaccbcbcbc' +
      'c3ba11bA7.13b6.bbab.3CBC7B4CAaA4BA5CB5A10BAABAA6.5C7B4CBaa5B5C6A4B6CBABAA5.', '560.'],
    [4.28, -6.92, 6.52, -4.68, 1.3, 1.12, 0, 1.3, 56, 0, 10,
      'cbcbcb.a.a.a11.a.aa.a.aa.a.9abbababababcbcbcbcb.a.a.a13.aa.a.aa.a.10abababababc7b.a.a.a14.a.a.aa.a.10abababababc7b.a.a.a14.a.a4.a.12ababababc7b3.a.a14.a.a.aa.10ababababababcbdcdc3a.7a4bab5c4' +
      'bc6ab3ababa5b5.5c4.12a4bc5b.a.a.10a5b5.5c4.aa.9a4bc5b.a.a.11ababb5.cBBCBB4A.6BCCDCC11B6.4BC7DAABABBCBC5BABBCBCBCDCDCD8BCBBabab6B8D4BAB', '560.'],
    [2.64, -10.86, 4.88, -8.62, 1.3, 1.12, 0, 1.3, 56, 0, 10,
      'aabcbccbcbbcb4cbccaa.aa.aa4.A16.abab5abcbccbcbbcbcbbcbccaa.aa.a5.A16.9abcbccbcbbcbcbbcbcbaa.aa.a3.A.A.A14.9abc4bcbbcbcbbcbcb.a..a.a3.A.A.A14.9abcbccbcbbcbcbbcbcb.a.aa.a3.A.A.A14.7a7b5c6bc4b5' +
      'cbababc3baa.a.6bccbcbbaba7bc15bcbccaabaa4b3.a.bbababbcbbababa19bababcbcb5a4b5.bbaba5babab6CA6B3CBBABABA.BCBCC3Bbaa4.D3CA.A.A.A8CDCDC5BA5CABBABAB5CABB4.A..4D7AD4CD', '560.'],
    [-4.84, -11.11, -2.6, -8.87, 1.3, 1.12, 0, 1.3, 56, 0, 10,
      'AA4abbabab5aba6.ccbcbababa4A.a..5A..a.aA.3Aaa.ab10aba6.bcbcbababa3AB4.5A..a..5Aaa.ab6a.4a7.bcbcbababaAABB4.5A5.3Acd5ababbabababac6bc4a.aacc7bd15c8abaa.b3a7b3a.a.a.10b4cb9cb11a.b3a7b3a.a.a.10' +
      'b4cb4cb4cb11a.4abba4b3a.a.a.10bcbccbcbccb4cb11a.a.aabba4baa..a.a.10bcbbcbcbccbcbb11CB11C7A5CBCB18CDCDCDCD6CDCDCD5C6AB22CBCDC', '560.'],
    [-11.64, 9.32, -9.4, 11.56, 1.3, 1.12, 0, 1.3, 56, 0, 10,
      '.a..a..a.a.aa.a.abababa11c4a.5abbababa.a..a.a..a..a.a.aa.a.ab5ab10c4a.a.3abaababa.a..a.a5.a.a4.a.7ab3cb6c4a.a.3abaababa.a..a.a5.a.a4.a.7abcbcb3cbcc4a.a.a.abaababa.a..a.a..aa3.a4.a.7accb5cbcc' +
      'aa.a.a.a.bbaababa.a..abc5acbababbddcdd6.bbaba3bc4.bc3bccbcb3a7b8ababacdcdc6.ababa3b5.5bcbbcb3abbababb12acdcdc6.abababab5.10b.3ababa3BC16B3ABAA7CDCCBBCBB.6A4C5BCBCBC8BC11B5CDCDCDCBCBBAABABAAD' +
      '4CBCB', '560.'],
    [-12, 2.95, -9.8, 4.25, 1.1, 0, 0, 1.1, 18, 10, 9,
      '90bmfdfmkfdgnkdbdkkdbdmjb.bkib.cljb.bkha.bkiaAajh.Abki.Aajg.AbkiaAajg.Abkia.ajg.Abki.C.ijACbl7b6amifhl7b6alfdek7b6akdbdk7b6akdbck8b5akcbcj8b5ejcabj7b~5ekcacj7b~5ekcbcj7b~5ekbBbi8c5enkikm8c5e' +
      'mifhl8c5elgegk8c5elgefk8c5ekfdek8c5gkfdek8c5gkfdfk8c5gkfefk8c5glebdl', '504.']],
  hollow: [
    [-14, 2, 14, 16, 0, 0, -0.5, 0, 224, 112, 4,
      '1126.WURP3ONNMKJHGFFGIKMPQSUIKLXVUSQQRSTT3UTTSSTILN.bYUPKHGIKMNP5QP5OPOONMLL3M4NOO3PQQ3RSTUV3IJJKJWTQMJJLKJIHGGIKNPQPONNMKK9JKKLM7NMMNOPQPONNMMQRS3TROLJGG4H3GIKM6ONMKIHFEDEFGHGGFEEFGG12.4E7.' +
      'B3CDDB.BDEFEFF3GFCEDBDbcc.AA.caAA23.BA.ACD.CCB.HIIGEF3B.B3ba22.b.BA..3BCCDCBFGECABCDCB.B25.5A.b3cba.A.aC5DCCDE.acba.aCBA..ACEFGG12.TUVWXYZZH..B3CZZC.CDEFEFF3GFCEDBDacb.BA.caAA23.B3ACD.CCBaHI' +
      'IGEFBBA.A3ba22.S.AA.a3BCCDCBFGEBABCDCB.B25.5A.b3cba.A.aCDDEEDCCDNOPQRSTU6ZSUVWY902.', '1126.12g6.g4.gg..18g5.gg3.g3.9g.4g.gg3.gg5.14g7.3g4.3g5.6g..g4.g8.g8.g6.g3.8g..g..gg5.g9.g1367.'],
    [-14, -16, 14, -2, 0, 0, -0.5, 0, 224, 112, 4,
      '2022.IJK3MNNMMOQSUWUSQOMMLKJIG4EGHIHHGGHGFE3FGGHIKMOPQRSQOLJGEGIKMOONMKJ3IJJK3L3KJLNOQQOPPQRSRNKG8HJKMOQRR3S3QRRSUSRP3OPPQQPPQRST6S6UTRQONNPRTVJHFVSQONPQRSTTSRQPPONLKJIIJJKKLMNOPPNLIFDBBCDDC' +
      'EIM12.3de3dba..abcbaCFEDC.abccb3.aFD3C.4b3FGGH22.EDEdaAB..3bCE5GFbccbaA25.EGEBcdcbc.B4CBAaabba23.CEBABBDEE4b4ab3.AbBB5CBBababcaBAbdba.AB12.6dcb3.abcb.CFEDB.abccb.A.aFDCC..4b3FGGH22.EDEdb.B.a' +
      '3bCE5GFbccba26.EHFCcdcbcc.B3CB.aabaa23.BDAABCDEE3b3a.ab3.AaB6CBAabaabbA.beba.AB6.', '2022.16g19.g14.6g4.g3.3g5.g4.4g11.3g8.g4.9g..gg.12g.5g3.3g4.gg.g5.3g3.g.g6.10g3.g7.5g.g6.g457.'],
    [-7.405, -2, -4.595, -1.6, 0.044, 0, -0.236, 0.044, 22, 3, 2,
      '~~AQAA~~A.AA44.22K22.', '100.'],
    [-7.405, -1.6, -4.595, -1.2, 0.119, 0, -0.161, 0.119, 22, 3, 2,
      'AA~.3A.~.A23.7OKOORQQP6ONO44.', '100.'],
    [-7.405, -1.2, -4.595, -0.8, 0.175, 0, -0.105, 0.175, 22, 3, 2,
      '3~ABB3~91.', '100.'],
    [-7.405, -0.8, -4.595, -0.4, 0.212, 0, -0.068, 0.212, 22, 3, 2,
      '3~AAB3~AA89.', '100.'],
    [-7.405, -0.4, -4.595, 0, 0.231, 0, -0.049, 0.231, 22, 3, 2,
      '3~.AA3~.AA88.', '100.'],
    [-7.405, 0, -4.595, 0.4, 0.231, 0, -0.049, 0.231, 22, 3, 2,
      '3~3A3~A90.', '100.'],
    [-7.405, 0.4, -4.595, 0.8, 0.212, 0, -0.068, 0.212, 22, 3, 2,
      '3~BA.3~91.', '100.'],
    [-7.405, 0.8, -4.595, 1.2, 0.175, 0, -0.105, 0.175, 22, 3, 2,
      '~~bAA.~~b.AA88.', '100.'],
    [-7.405, 1.2, -4.595, 1.6, 0.119, 0, -0.161, 0.119, 22, 3, 2,
      '~.AA..~A.CBA66.NO3Q12O3QOO', '100.'],
    [-7.405, 1.6, -4.595, 2, 0.044, 0, -0.236, 0.044, 22, 3, 2,
      'A~uA3.~~3B22K66.', '100.'],
    [-1.405, -2, 1.405, -1.6, 0.044, 0, -0.236, 0.044, 22, 3, 2,
      '~~..AA~~A..A44.22K22.', '100.'],
    [-1.405, -1.6, 1.405, -1.2, 0.119, 0, -0.161, 0.119, 22, 3, 2,
      '..~A..AA~.AA22.ONQOOI16O44.', '100.'],
    [-1.405, -1.2, 1.405, -0.8, 0.175, 0, -0.105, 0.175, 22, 3, 2,
      '3~a..3~AAB88.', '100.'],
    [-1.405, -0.8, 1.405, -0.4, 0.212, 0, -0.068, 0.212, 22, 3, 2,
      '3~AAB3~ABA88.', '100.'],
    [-1.405, -0.4, 1.405, 0, 0.231, 0, -0.049, 0.231, 22, 3, 2,
      '3~BAB3~91.', '100.'],
    [-1.405, 0, 1.405, 0.4, 0.231, 0, -0.049, 0.231, 22, 3, 2,
      '3~3B3~91.', '100.'],
    [-1.405, 0.4, 1.405, 0.8, 0.212, 0, -0.068, 0.212, 22, 3, 2,
      '3~3B3~BAA88.', '100.'],
    [-1.405, 0.8, 1.405, 1.2, 0.175, 0, -0.105, 0.175, 22, 3, 2,
      '~~b..a~~b3A88.', '100.'],
    [-1.405, 1.2, 1.405, 1.6, 0.119, 0, -0.161, 0.119, 22, 3, 2,
      '~4A.~.ABAA66.OOPP16OQQ', '100.'],
    [-1.405, 1.6, 1.405, 2, 0.044, 0, -0.236, 0.044, 22, 3, 2,
      'A~~AA.A~~BAB22K66.', '100.'],
    [4.595, -2, 7.405, -1.6, 0.044, 0, -0.236, 0.044, 22, 3, 2,
      'r~A..AS~A..A44.22K22.', '100.'],
    [4.595, -1.6, 7.405, -1.2, 0.119, 0, -0.161, 0.119, 22, 3, 2,
      'A.~3.AA~.AA22.ON3ON8OP5OLL44.', '100.'],
    [4.595, -1.2, 7.405, -0.8, 0.175, 0, -0.105, 0.175, 22, 3, 2,
      '3~.AA3~.AA88.', '100.'],
    [4.595, -0.8, 7.405, -0.4, 0.212, 0, -0.068, 0.212, 22, 3, 2,
      '3~AA.3~3A88.', '100.'],
    [4.595, -0.4, 7.405, 0, 0.231, 0, -0.049, 0.231, 22, 3, 2,
      '3~3.3~..A88.', '100.'],
    [4.595, 0, 7.405, 0.4, 0.231, 0, -0.049, 0.231, 22, 3, 2,
      '3~BAA3~3A88.', '100.'],
    [4.595, 0.4, 7.405, 0.8, 0.212, 0, -0.068, 0.212, 22, 3, 2,
      '3~BA.3~3A88.', '100.'],
    [4.595, 0.8, 7.405, 1.2, 0.175, 0, -0.105, 0.175, 22, 3, 2,
      '~~b3.~~bBA89.', '100.'],
    [4.595, 1.2, 7.405, 1.6, 0.119, 0, -0.161, 0.119, 22, 3, 2,
      '~3ABA~..A.a66.9O11PMJ', '100.'],
    [4.595, 1.6, 7.405, 2, 0.044, 0, -0.236, 0.044, 22, 3, 2,
      'A~lBAA.~~3.22K66.', '100.'],
    [-3.7, -9.81, -1.511, -8.91, 0.3, 0, 0, 0.3, 18, 7, 2,
      'l5.pl5.m7N7d3E15D3E14D~9D7E11D6EDD~', '14.30rbb17r.16rbb15rbr.'],
    [1.511, -9.81, 3.7, -8.91, 0.3, 0, 0, 0.3, 18, 7, 2,
      '7N7dl5.sl5.m18D~DC15DCC16E~CD15E', '14r14.18r.17rbb16r.bb15r'],
    [-3.7, -9.81, -1.849, -8.91, 0.7, 0, 0.3, 0.7, 15, 7, 3,
      'l5.ml5.ml5.H7N7C7hEE11DEDdcb9.DDEdcb9.DD~9D4EDDecb9.DDEecb9.CC~', '21.36r13.rr12.rr.14rb13.br12.bb.'],
    [1.849, -9.81, 3.7, -8.91, 0.7, 0, 0.3, 0.7, 15, 7, 3,
      '7O7C7hl5.ml5.ml5.mC15DCD9.bce~DD9.bceD15EDE9.bce~DD9.bce', '21r21.b15rb14.bb12.b15rb14.bb12.'],
    [-3.7, -9.81, -2.149, -8.91, 1.3, 0, 0.7, 1.3, 12, 7, 5,
      'l5.ml5.ml5.Hl5.Hl5.m7O7H7A7c7gdcba7.Ddcba6.EDdcba6.DDdcba6.DDdcaa5.DD~dcba7.Cdcba6.DCdcba6.DDdcba6.DEdcaa5.ED~', '35.35r11.r10.rr10.br10.br9.rb12.b10.rb10.rr10.rr9.rr.'],
    [2.149, -9.81, 3.7, -8.91, 1.3, 0, 0.7, 1.3, 12, 7, 5,
      '7O7H7A7c7gl5.ml5.ml5.mk5.mk5.mD7.abcdDD6.abcdEE6.abcdEDE5.abcd~DE5.aacdD7.abceDE6.abceDD6.abcdDCD5.abcd~CD5.aacd', '35r35.b11.b11.rb10.rb11.b10.b11.r11.rb10.rb11.b10.'],
    [-3.7, -9.81, -2.35, -8.91, 2.6, 0, 1.3, 2.6, 11, 7, 10,
      'k5.mk5.ml5.ml5.ml5.ml5.Hl5.mk5.mk5.mk5.m7I7E7C7B7.7A7B7C7F7Idcba5.DDdcba5.DCdcba5.DCecba5.DDecba5.DDecba5.DEecba5.DEecba5.DDdcaa5.EDdcba5.EDdcba5.EDecba5.EDecba5.EDecba5.EEecba5.DEecba5.DEdc' +
      'ba5.DEdcaa5.DEdcba5.DCdcba5.DC', '70.70r10.b10.b10.r9.rr9.rr9.rr9.rr9.rr9.rr10.r10.r10.b10.b9.rb9.br9.bb9.rb9.rb10.b10.b'],
    [2.35, -9.81, 3.7, -8.91, 2.6, 0, 1.3, 2.6, 11, 7, 10,
      '7I7F7D7B7.7A7B7C7F7Ik5.ml5.ml5.ml5.ml5.mk5.mk5.mk5.mk5.mk5.mDD5.abceCD5.abceCC5.abceDD5.abceDD5.abceEE5.abcdDE5.abcdDE5.abcdDE5.abceDD5.abceCD5.abcdDE5.abcdDD5.abceEE5.abceDD5.abceDD5.abceDD' +
      '5.abceDD5.abcdCD5.abcdCC5.abcd', '70r70.b10.br9.rr9.br9.rr9.rr9.rr9.rr9.rr9.b10.b10.br9.b10.bb9.br9.bb9.br9.br9.br9.b10.'],
    [-3.7, -9.81, -2.149, -8.91, 3.2, 0, 2.6, 3.2, 12, 7, 5,
      'k5.mk5.ml5.ml5.ml5.n7h7d7B7G7Ndcaa5.ED~dcaa5.EDDdcba6.DEdcba6.DDdcba7.Ddcaa5.DC~dcba5.3Ddcba6.EEdcba6.EDdcba7.D', '35.35r9.rr11.rr10.br11.b11.b9.rr11.br10.rr11.b11.r'],
    [2.149, -9.81, 3.7, -8.91, 3.2, 0, 2.6, 3.2, 12, 7, 5,
      '7h7c7B7H7Ml5.ml5.ml5.ml5.ml5.m~DE5.abcd3D5.abcdED6.abcdDE6.abceD7.abce~CD5.abcd3C5.abcdDD6.abcdCD6.abcdC7.abcd', '35r36.b10.rr10.rr10.rr10.r12.r10.rr10.rr10.br10.b11.'],
    [-3.7, -9.81, -1.849, -8.91, 3.6, 0, 3.2, 3.6, 15, 7, 3,
      'l5.HH5.G~5.~7g7C7Odcba8.DD~dcba8.DDECEBB9.EDecba.B6.CC~edcb.D6.CCDCEBBa8.DC', '21.21r12.bb14.br13.rb12.rr14.rr13.rr'],
    [1.849, -9.81, 3.7, -8.91, 3.6, 0, 3.2, 3.6, 15, 7, 3,
      '7g7C7Ol5.mH5.G~5.~~DD8.abceED9.bcdeDD8.aBEEC~DD6.B.abceED7.D.abceDD9.BEEC', '21r22.rr12.rr13.rr14.rb12.rr13.br13.'],
    [-3.7, -9.81, -1.511, -8.91, 3.9, 0, 3.6, 3.9, 18, 7, 2,
      'V5~VnAW~WTm7c7OSOSRPGCC6.3D~mkjC.SQPGC6.DDSOSRPGCC6.3D~mkjC.SQPGC6.DD', 'r5.4r.22r9.rbb.7r9.bb5r9.rbb.7r9.rr'],
    [1.511, -9.81, 3.7, -8.91, 3.9, 0, 3.6, 3.9, 18, 7, 2,
      '7d7PV5~VsBW~WTn~3D6.CCGPTTKRDD6.CGPQSBFkkn~CCD6.CCGPTTKRCC6.CGPQSBFkkn', '15r5.4r.3r.3r9.7r9.7r.bb10.5rbb9.7r'],
    [-3.7, -9.81, -1.131, -8.91, 4.12, 0, 3.9, 4, 21, 7, 1,
      'wurqmux7esrsplkEARQC6.DDE~srsplkEBRQC6.DCD~', '24r7.3r.10r7.rbr.'],
    [1.131, -9.81, 3.7, -8.91, 4.12, 0, 3.9, 4, 21, 7, 1,
      '7ewurqmuw~DCD6.CQSDElmpsrs~EDD6.CQSCElmpsrs', '14r.rbr7.10r.rbb7.10r'],
    [-10.6, -9.7, -3.7, -9.02, 3.6, 0, 0, 3.6, 55, 5, 29,
      '290.25E6D18E5DO25E6D18E5DO25E6D18E5DO51.ABDE51.ABDE51.ABDE51.ABDE51.ABDE51.ABDE21.4D26.ABDE20.D4CD25.ABDE19.D5.CD24.ABDE18.D..B4.CD23.ABDE18.D4.B..CD23.ABDE18.D4.BB.CD23.ABDE18.D.B..B..CD23.' +
      'ABDE18.DC5.BD24.ABDE19.DC3.BD25.ABDE20.5D26.ABDE51.ABDE51.ABDE51.ABDE51.ABDE51.ABDE51.ABDE51.ABDE51.ABDE4.6D40HDDEGHDDHH51Z12E8D6E8D5E10D5EO12E8D6E8D5E10D5EO12E8D6E8D5E10D5EO39.10C..ABDE51.A' +
      'BDE51.ABDE51.ABDE51.ABDE51.ABDE21.4D26.ABDE20.D4CD25.ABDE19.DB4.CD24.ABDE18.D3.B.B.CD23.ABDE18.D5.B.CD23.ABDE18.D5.B.CD23.ABDE18.D7.CD23.ABDE18.DC5.BD24.ABDE19.DCB3.D25.ABDE20.5D26.ABDE51.AB' +
      'DE51.ABDE51.ABDE51.ABDE51.ABDE51.ABDE51.ABDE51.ABDE4.6C40GDDEGHCCGG51Z', '290.54r.54r.54r406.6r48.r5prr46.r7pr46.r4pwpp47.r8p46.r8p46.rr6pr47.rr3p.r49.5r531.r.45r.166r405.6r48.r5prr46.r5pwpr46.r8p46.r8p46.r8p46.rr5p.r47.rr4pr49.5r531.r.45r.r'],
    [3.7, -9.7, 10.6, -9.02, 3.6, 0, 0, 3.6, 55, 5, 29,
      '290.N43E5D6EN43E5D6EN43E5D7EDBA6.6C39.EDBA51.EDBA51.EDBA51.EDBA51.EDBA51.EDBA26.4D21.EDBA25.D4CD20.EDBA24.DC4.BD19.EDBA23.CC7.D18.EDBA23.DCBB.B3.D18.EDBA23.DC..B.3BD18.EDBA23.DC7.D18.EDBA24.' +
      'D4.B.CD18.EDBA25.D4.CD19.EDBA26.5D20.EDBA51.EDBA51.EDBA51.EDBA51.EDBA51.EDBA51.EDBA51.EDBA51.HGEDD39H6D5.52ZHDDN17D9E5D9E14DN17D9E5D9E14DN17D9E5D9E14DEDBA51.EDBA51.EDBA51.EDBA51.EDBA51.EDBA5' +
      '1.EDBA26.4D21.EDBA25.D4CD20.EDBA24.DC4.BD19.EDBA23.CC7.D18.EDBA23.DC4.B..D18.EDBA23.DC.B..B..D18.EDBA23.DC7.D18.EDBA24.D6.CD18.EDBA25.D4.CD19.EDBA26.5D20.EDBA51.EDBA51.EDBA51.EDBA51.EDBA51.E' +
      'DBA51.EDBA51.EDBA51.HGEDD39G6C5.52ZGCC', '290.165r414.6r48.rr4p.r47.r7pr47.7pr46.7pwr46.8pr46.r4pwprr47.r4prr49.5r515.r.45r.r7.54r.54r.54r414.6r48.rr5pr47.r7pr47.4pwppr46.ppw5pr47.7pr46.r6prr47.r4prr49.5r515.r.45r.r6.'],
    [-12.195, 9.055, -9.345, 10.945, 1.18, 0, 0, 1.18, 23, 15, 9,
      'CCBCCBBA.A4B3C5B4A3BCB4A4B3A3C3B11A3BA4.3A4.BB12.BB3A10.BB3.10a.A16C4B8ABDCC3B5A..ABD3CB6A..3BCC6A5.4B.4A6.4B8.aa.BBA7.4a.BBA..9a3.4CB3CBAB5C6ABB5A6B4CAA3.14ABCC3B4.3A12.CB6.AA12.BCB19.6Ba17' +
      '.BBAAaa16.3A..aa4.a11.3AC3B10CB5CB5C18BDD3C6AB6A5BDDCAA14.5A4B17.A5B17.4BA12.3a4.3BA9.8a3.BAA7.5abb4a3.15C3B5C', '684.'],
    [-6.425, 5.055, -3.575, 6.945, 1.18, 0, 0, 1.18, 23, 15, 9,
      'DD9BA5CAA5B4ACCBAA.10A3B10.ACCBB11.CCBA8.aa..BAA8.aa5A8.aa3A15CDBB5ABB7C6A4B3CBB12ACBAA10.BCBB11.4B12.BA12.AA3.5a4.3A15CD5BAABBCC6BAA3DC3B4A5B8ABC3BA.3AB3A.9A3B4.4A5.4A.4B6.AA13.4Ba3.AA12.AB' +
      '3Aa16.4A.3a18.20CB3CBBAA5B8A3B3CB6AB7A..AABCC3B..12A3.4C15.A3.4CB20.4B17.3BAA10.4a4.5A9.8a3.A4C3B12C3BC', '684.'],
    [-12.155, -5.565, -9.305, -3.675, 1.18, 0, 0, 1.18, 23, 15, 9,
      'kedcba.bc5dukedcba.ab4cdokddcba.3a3bcmjddcb7abbjkddcba6.aabkdcba..A6.akdcb..A8.leba.A~g7A7~plbA3B~vAA5.lhgffeduA5.akgfeddcs5.afkfedccbk4.aaitedccba3.4akudccbaa..a3baluhbba.baabcdefmunlkjf~ff' +
      'gijkknv~srp~~4kllms7~kA.ab3cdidccdefghij4kA..bccdeidccddefhhij3kAA.bccdfigdccdefghiijjkAA.bcdefkkdbccdefgghiikA.abcdef~~dbbccdeffghhk..bccdee~~d.abbcdeefghk.abc3de~~d3.abcddefglabccddyy~~kdA' +
      '3.abcdef3~5ywwvokcAA..abcf~kjjihgA..abbAA6.aabkjihgf.aabba6.a4bjihgfeabcba4.aa3b3cihgfedccbba.3abb4cddhgfeedcbba..lb4cddeefgfeedcbba..AA5de3fgfeedccba..AAbxudeffgghi3edcb3acehl3xv4nz~gedfhkk' +
      'llmnosv4xyyz~~', '462.m.w209.m9.'],
    [-7.195, -14.475, -4.345, -12.585, 1.18, 0, 0, 1.18, 23, 15, 9,
      'CCB7A4BDCC9A3BDC5A3.4A3CBAA7.AACCBB11.ABAA5.a5.4A5.3a4.A6.5a4.4CBB3CBB5C5BAA6BDCC6A4BACDCCAA.8ACCB6.A6.BBA10.3B3Aa8.3BA.3a9.A.5a4.aa3.4CBB10C9B3A7B5C4B11A4B4CAABA10.6A3C3A13.AA4BA6.A12.BB3A4' +
      '.A14.3A8.4a6.3A..aa3.aa4baa4.a3.18C3BCC3D7A11B4DC9ABB6ABDDC5A6.3A6.ACCBBA17.5B18.BBAA19.BBAA5.aa11.3A3.10a10.12CBB6CBBC', '684.'],
    [-13.705, 1.675, -10.855, 3.565, 1.18, 0, 0, 1.18, 23, 15, 9,
      '135.BA3.a7A.~A3.aa7.a~..aa3b6abk.abb5c4bckabbcc9dk3cddef7ek3deeffj3g3fk~e3fhn~i4hgk9~6k3.kkjihgfedba.3a5b3.jjihgeedecbabaabb3a3.ihhgeddcfd5b5a3.hgfeddcbged4b5a3.gfedcbbakxy5ba6.fedcba..k3y4b' +
      'a6.edcba..ak3yv3baa5.ecba..fkn4yi4gfg3.dbbgkmoprvx9~3.gfee4dc6g4hk3.feddcddcb6f4gk3.ed3cdba.d5e4fk3.cc4b..3c4d4ek3.3baa.A4b7cdk3.3a..gyycaa8bk7.bkyyc9.a~6.gmqyyc.8A.~4.glpuyxwvvuuspmjaBc~', '463.m..ww216.'],
    [9.345, 9.055, 12.195, 10.945, 1.18, 0, 0, 1.18, 23, 15, 9,
      'CC7BAA.AA3CBB3ABAA3.3C7A5.CCBBA11.3BA11.3A4.3a4.BBAA.9a.BBAA.aa5b3a.A17C10AB4C4A3.4ACCBA8.4ACBB11.4B10.3BAA4.3a5.3A..5a4.4A10a3.10CB5CBBAA8B4A..AAB4C3A6B3A4.AAB4C.8A6.AA4B17.A..3BA19.BB3A17.' +
      '6A16.a.3A.3a.4a6.6aACCBB22CBBAA..AA6B4ABCC5A4.AA4BAA..A3CAA8.3ABAA3.3C3B10.4A5.B3A18.4B18.3ABA5.13a.4A4.4abb6abba..9CBBCCBCBAB5C', '684.'],
    [3.575, 5.055, 6.425, 6.945, 1.18, 0, 0, 1.18, 23, 15, 9,
      'DD4A3B6CDD6A5B3CBA5.AA4BCCB7.AA6B9.AA3B13.AB.3a8.4A3b8a..15CDD3C9B4C4B7ACBA3B3A4.3CBBABAA8.3B3A8.ABA9.aa5A8.aa.AA10.aa3.15CDB11A6BCBBDDC16A4B4C14.AA4BCCA15.3A3B13.aa5.A4B6a4.5a..3A3B10abb5a.' +
      '.AA.8a5b7a.20CB3CBBAA9BA..ABB5C8A3BAA3.AB6C5.7A4.3ACBB18.4BAA17.3B3A3.3a12.4A9a.a7.3A..aa5b8a6.8CB4CB6CBBC', '684.'],
    [9.305, -5.565, 12.155, -3.675, 1.18, 0, 0, 1.18, 23, 15, 9,
      'gff4eu~fAA..jffee4d~j3.ajfee3dcc~k.aabjeeddcbaa~mbbcdjedccba..~pdcdekdccba3.~~fefgkccb4.A3~hhikcb3.AAB4~kk~~6k8~6d4.3AB~dd4c7.At4cbbaa6.dc3ba.6a..3baa..5b3ab3a..A5c3bc4e7d3cdv4k~~3eddccg6~xf' +
      'f3edd~hhgfeeA..badexkddba3.Ahgfeed3.badfyfedcbba.Agffedc..3aegyffedcba.Agfedcc5.fyyggfedca.Afedccbaa3.kyyhhfedcba.edccbaa..A.myyihgfdcba.dccbaa..AAhoyyihgfedbapccbba..AABlryyjihgfecjy~8kn4vw' +
      '5yxyzjfb3.AAfb..Af3ghiijkkjfb.a3.fa..Aeffgghii3jfbab3afa3.deeffgghhijf6bkca..cdd3e3fgke5cdq3xabcc4deefkec3deen3xaa3b4cdfoedeeffgl3xe3.aa3bcfy3fg3hxxy~md6abcg~7zxxvvuo3k3j3k', '464.ww218.'],
    [4.345, -14.475, 7.195, -12.585, 1.18, 0, 0, 1.18, 23, 15, 9,
      'DD5BAA4BCCDD9ABBCCBBA6.4ACCBBA9.ABCBB4.AA5.3B6.A5.BBAA9.a3A3.a6.aa3.4CBB9CD5B6A4DB11ADD3CA8.AA3C10.BCCB11.BCC3B4.aa5.3B3.5a3.3A.4abb4a3.15CD5B5A9B4DB9A3B4ABB3D3BA.9A3.AABAACB8.3A5.3ABBCBB18.' +
      '6B4.a14.BA..5a7.a4.AAB..7a3.8a.AACAB8CB12CBBAA6B6A5BCC4A..AAB10A6C7.4A6.6C19.CB5.A14.BCBB5.A12.3BA10.a4.4a..A10.11a..CCBB19C', '684.'],
    [10.855, 1.675, 13.705, 3.565, 1.18, 0, 0, 1.18, 23, 15, 9,
      'z.A4.au4.aby3.aabbs3.abbw.a3bcdoc..abbubbccddemf.a3bt3cdeefljcabccqcddeeffmkfbbccmde3fggqli3cdme3fggmupkecdlsoqstuuv7~135.3l4kj7bkjigf3.ll3kjih5a.ajihfe3.l3kihgfe6.ihged3.3kjhgfedc4Aihgedc3.' +
      'kkjigfdccba.vohgfedb3.kjigfdcbba..xqgfedcb3.kigeccbb..AByufedcba3.khec3ba.ABeyxmdccba3.4~baa.A.gvvxyy4z3.ddba4.eb3A3.aabc3.ddcba..agB3A..aabbc3.ddcbba.diB3A..abbcc3.ddcbbaafkB3A..abbcd3.edcb' +
      'babhkxBAA..abbcd3.edcbbadjlxxcA..abbcd3.edcbaafklxxj3.abcdd3.lecbabhk3xl3.abcdd3.5~5xwof..bccde3.', '466.mm216.'],
    [-11.07, 9.7, -10.47, 10.3, 3.3, 0.3, 1.18, 3.3, 15, 0, 17,
      'BAcefaehiefebifa..efdg4kgfige.Bfccgi3liijhfbCcddfhlml3kiheBbfhff3l3kikg.adhffk3lkkjkibabhffkkllkjkkigabifgijklkikikiaeihhihkkj3hkjdgijkkgikihggkkfijklkgijhgdfkkjjklk.hjihhbbHC3kmnTlkgBbcbQWk' +
      'lmnooniAREf~O~uur3~u~JZS5~wv13~x10~', '255.'],
    [-5.3, 5.7, -4.7, 6.3, 3.3, 0.3, 1.18, 3.3, 15, 0, 17,
      'dhifdgheb.egedch3kghgfaAdghhghklkkgefaBbfi3j3lkfcfcB.djihkmlkkfcge..aigh3klkhfieb..hghikklkihifea.ghhijllkkjggidbfhjji4kihjkgegikkhigijhhkkjihi3kgcfgfg4kjkllkkcbecegkllkk4lfaBFAdfik3lmllkdLQ' +
      'BaCBbkm3n3oYZgbJMJlmn~tuu5~MXP~v3~uv6~X~~w~', '255.'],
    [-11.03, -4.92, -10.43, -4.32, 3.3, 0.3, 1.18, 3.3, 15, 0, 17,
      'Cfgdbdcfgcabce..cgiiggkkfdabe.aahkkhi3kg.ada.Ajlkjkllkka.c..B4kllklkdab.cCjkkllkklkfcacf.gillkjjlkieaeicggklkjj3kfdhkgfgkljhijkkgfjkkhgjkjiffjkghkklkijkkjebhihjklnl5kdaghijklml4kicaDffcgikmj' +
      'IbkCFdgecDC.n~~YpqPO~~kbKLv4~3u4~wNZx5~vx7~', '255.'],
    [-6.46, -13.83, -5.86, -13.23, 3.3, 0.3, 1.18, 3.3, 15, 0, 17,
      'Ofedbikeb.cfccejkjiikkge..fddgkllkjkkigABddefklm3kjiiBAbcdehklmlkhjja..cddgk3ljhkkeb.cedgjlkkjjkkid.dfefgkkjj4kfbfgfgehkiihikkhehihjegjihfejkihijkkjhjjiech4jklmlkjikfbeikjklmkikkghAbdcciklkB' +
      'bikk.QC.CHbkkeNEfkllZnkITDmidYLlv3~3t4~B~~xx3~vv6~', '255.'],
    [-12.58, 2.32, -11.98, 2.92, 3.3, 0.3, 1.18, 3.3, 15, 0, 17,
      'hfd..gjg.efeeA.cefdeklkghffgBAAeigfkllkkffgABChidek3lkgfgaBBfgbfjlmmlihhd..dfdhhkmmkjjhfcbbhhihkllkkjhhfecfjkij4khhjhhdckkjjijkkfh3kfg3kjgfkifh3kh5kgdihefhlkj5kfehgfdfkeffe4kfbBbdfigDFDh3lfD' +
      'HajijlaOOfm~~dMMglp~~uZU5~WPu3~ywZY4~xZS4~', '255.'],
    [10.47, 9.7, 11.07, 10.3, 3.3, 0.3, 1.18, 3.3, 15, 0, 17,
      'abBikieffhjbAdfc.Dj4kjkkfacddDEhj5kljdcacBCdi4kllkgc.a..aklkk3lkkd.3cae3k4lkfaefebej5kllgdfggegijkkijlkh3fihhjikkgh3kfgj4kjkkfghjkfgkj3kikkfedhjei5kjlkiecfgeikllkkfghheb3fe4kcEAcdhhi.F3nifCN' +
      'LBkllmDSs3~cRVTd3~tsZv5~SU5~vu', '255.'],
    [4.7, 5.7, 5.3, 6.3, 3.3, 0.3, 1.18, 3.3, 15, 0, 17,
      'f.cdd.afifefdgjkecde..eijkjh4kgdd.Acfkkjk4lhbc.B.d4k4lhbea.Bb4k3lmhdebbCaj4k3ljfdbfabgj4kllkicchddfikkikjjkhcfhgefgkkijfgkhgjkkjggkkhhadkghkkllkikkigadfhhikml5kiba3d.ck4lkgiEHCd.HP.kmnmSDeKS' +
      'I~iMZ3rssVrmPY~~y3~uu3~vw8~w5~x', '255.'],
    [10.43, -4.92, 11.03, -4.32, 3.3, 0.3, 1.18, 3.3, 15, 0, 17,
      'cckkcbcee.afhgeihlmifccf..fjkkikmmkhb.e..ch4kmmkkcbda..fjjkkmmllcbdc.Aei3klmnlfdedcAchkkhkmmlkieff.cgikhh4ljeihcdehkihjkklifjjgfehkkhhikkghjkkjfi3kgeiifhjklkhjkkBgcdfhhklmlkklkMkcAICbAkmmlln' +
      'mmljeVPGRcm3nuts4~YNy3~tv~wx11~w~~x10~xx', '255.'],
    [5.86, -13.83, 6.46, -13.23, 3.3, 0.3, 1.18, 3.3, 15, 0, 17,
      'hid.b.bKbgjhcdekkjc.Ab.bhkk3j3kcBDaA.gkkl4klhBE..adillkklklkbD.abaglkklkkllcB.bc.ekklljklmgbbcead3klj3khfcegdei3kjjkjigdgjgfhhkk3ijieejkkihhkkigdhieg4kjhkkhe.figikklm4kge.fgeejlmmlkkibBcgh.H' +
      'DmnmmlhdDGbilmSH3onlbALNAm~tZ4q~~kISWB4~tst4~O', '255.'],
    [11.98, 2.32, 12.58, 2.92, 3.3, 0.3, 1.18, 3.3, 15, 0, 17,
      'ac.ffc.figfcadcbbaghhgjjkkfa3d..chj4klkdcbda.ag4kllkgc.ccb.f4klmlkd.3dBb4k3lkfbedgB.kkj3kllgdfgiacijjkijlkfgfklfehikjghkkigeklihiijjggiijgfkl3khkkgfegifjkkllkhkkhecehghk4l3kddb.FBA3khjkliEFa' +
      'CNQ~nmgBaln~PMkkVZ~vv~PIwy~Z~uu~W~w~~Z~x5~v~~', '255.'],
    [-1.25, 4.05, 1.25, 5.75, 1.2, 0, 0, 1.2, 20, 14, 10,
      'B4A..aabcCilAA5.abbddilAA4.abbcdeil4.aabbcceeila.3abbccddfil6bccddfgilc3b3cddefgkm~bbcc3d5v3~c4d5xz3~9y3~mAAK6A.adcn10.accn7.4acbo..5abaabcbo3a5b3cbjn3b4c4dmnn4c4deekw~m3d5effvz~~3e6fkw3~3f6' +
      'gu3~b5c9ABAcik3cddc3.6A..cilcc4d6.AA..acjl4deea8.abdjl3d3ed7.abbcjld5efd3.a4bccil7fjdabbcdcbcchlk3jiomlkfcddee3dhlpoo3~tnlkh3ghhgfik8~nm5lk4lm4a.gbaa5b3a.mmb3a.iaadf6ba..m3ba.kk4l4ba..Am3baa' +
      '3k3l4b..ABmc3ba5kllcba.AAimc4b5k4lhAAiptf4b5k4lmnopq5w6klmnopqqrt3x3~omklmnopqrsttu8~qoopqrst3u~', '680.'],
    [-0.36, 4.54, 0.36, 5.26, 2.7, 0.36, 1.2, 2.7, 18, 0, 12,
      'ebdebdebdebdebdebdkklkklkklkklkklkk19ljkkj5kjkkj5kdbeebedbedbeebedbekhkkhkkhkkhkkhkkhkkhkkhkkhkkhkkhkkhkc.cc.ccacc.cc.ccachchhchhchhchhchhch18kgchgcigcigchgcigcionnonnonnonnonnonn', '90.p.pp.pp.pp.pp.pp.pp.pp.pp.pp.pp.pp.p90.'],
    [-0.95, -5.65, 0.95, -5.15, 2.2, 0, 0, 2.2, 15, 4, 18,
      '8B4b24i24hjhhjmkkmuttu8B4b24i24hjhhjmkkmuttu30C15.~13d~~13d~~13d~~13d~~13d~~13d~~13d~~13d~~13d~~13d~~13d~~13d~~13d~~f11de4~f7df3~30C15.~13d~~13d~~13d~~13d~~13d~~13d~~13d~~13d~~13d~~13d~~13d~' +
      '~13d~~13d~~f11de4~f7df3~', '684.']],
  sunken: [
    [-2.651, -2.529, 2.025, 2.147, 0.3, 2.338, 0, 0.3, 118, 0, 2,
      'KKL3PQPPQQPQR5SQQPMKEAa.abcdeedcba.EJMOQPPNMKGFHLP28~..ABB.bdikl4m3nmmll3mZYUPJDDEGIKedcba..6A4.bbcddefggh3ihdefijihhggfe.FHJLKKIHEdgAJQVWW16~3baa.adfikm3n5onnmZVQZVQIAmll3kjigf', '7srrss9r8s11rs7r..5s28.29r7s53r..6s16.25r4s12r'],
    [-2.561, -2.363, 1.989, 2.187, 0.6, 2.275, 0.3, 0.6, 114, 0, 2,
      'ABB5CBBA..abcdefghij4k6l4k3l4kjhcCFHK3LK4JNSXYYZFH3JKKLLMMLJHE.fhij7kjkWTZN5kihgfedcba..CDE6FEDCBA.bcdeghi3k3l4m4nml3mn4m3lkkf.ACEF8HKPVZYWXZCAchkk4lZZmmZZYXZVI3m3l3kjigfedba.AB', '59r5s..29rss83r5s19r3s21r'],
    [-2.208, -2.125, 1.988, 2.071, 0.9, 2.098, 0.6, 0.9, 105, 0, 2,
      'GHH4IHHGGFEDCB..bbcdeff3g6h3gebCCBAADFGIJLMNORUXRSTSZYVSPONMKJHGEBB3DRdeff6g3feddcba.ABCDEFJK3LMLLKKJIHGEDCA.bcdfghhijj11kjhe.abccb.ABCDE7FEEDCBAab.DGHbgii3jkk5jihhgfedcb.ACDFGHI', '210r'],
    [-1.973, -1.997, 2.063, 2.039, 1.2, 2.018, 0.9, 1.2, 101, 0, 2,
      'FGG5HGGFFEDCBA.abcdeff6gffeedcba.ABCEFIOQQRQQP6QPPQRQQPKGEDBA.abcdeeff7gfeedcb..BCDEEIJ3KL3KJIIHFEDCB.abcdeghii6j3ihggfedcba..ABCDFGH3IHGECBB..abcdeffghhii7jihgfedca.ACDEFGH', '202r'],
    [-1.775, -1.876, 2.131, 2.03, 1.5, 1.953, 1.2, 1.5, 98, 0, 2,
      'FF6GFFEDDCBA.abcddeff8gfedcb..BCEFGIJKLMNNOOP3ONNMLKJIGFECBA.bcdee7feddcbb..ABCDEEIJJ4KJJIHGGFDCB..bcdefggh4i4jiihgfedcba.ABCDD3EF4EDDCBA.abcdeffghhii4hggfeddcb..BCDEFHH', '196r'],
    [-1.594, -1.783, 2.214, 2.025, 1.8, 1.904, 1.5, 1.8, 96, 0, 2,
      'EE6FEEDCCBA.abccdee9feedcbb..BCEFGIJKLMM6NMLKJIHFEDBA.abcdd3e6feedccba..BBCDHI6JIHHGFEDBA.abcdef3g8hggffedccba..BBC7DCCBA.abbcdeeffgg6hggffedcca.ABCDFGH', '192r'],
    [-1.424, -1.696, 2.292, 2.02, 2.1, 1.858, 1.8, 2.1, 93, 0, 2,
      'DEE4F3EDCBBA.abccdee5f3eddcba.ABCDEFGIIJKK6LKKJIHGFEDBA.abccdee7feddcba..ABCDHII4JIIHHGFECBA.abcdeff3ghh4gffeddcba..ABCC7DCCBBA..abcdeeffgg5hggfeedca.ABCDEFG', '186r'],
    [-1.27, -1.612, 2.368, 2.026, 2.4, 1.819, 2.1, 2.4, 91, 0, 2,
      'D3EF4EDDCBA..abcddee7feddcba.ACDEFGHIJKK6LKKJIHGFECBA.abcddee4f3edccba..ABCD10HGFEDCB..accdeff4ghh3gfeedcba..ABBCC7DCBBA..bbcdeef8gfeedcba.ABCDEGG', '182r'],
    [-1.122, -1.528, 2.43, 2.024, 2.7, 1.776, 2.4, 2.7, 89, 0, 2,
      'IJJ6IHGFC4.abcdd7eddccba.ABCDEFHHIJKK3L3KJIHGFEDCBA.abbcc7dccba..3AFGH9GFFGHGGEDaabcdde3f5gffeedccba..ABBCC3D3CBBA..abbcdd3e5feeddcba.AEGGHIHG', '178r'],
    [-0.983, -1.452, 2.483, 2.014, 3, 1.733, 2.7, 3, 87, 0, 2,
      'CC5D3CBAA3.ACBA.cc6dccbba.ABCDEFGGHII6JIIHGFEDCBA..abb8cbACCDB3ABBC11DCBA..4a3.b3e5feeddccba3.A3B3C4BA..aabccdd7edba.BA3a..ABCCD', '174r'],
    [-0.853, -1.356, 2.469, 1.966, 3.3, 1.661, 3, 3.3, 83, 0, 2,
      '6D10CBA5.CCB.a4.ABBCCDEFFGG3HII3HGGFFEDCCBB5ACDECB3ABCC6D8B3A8.abccdcc..ac3d3cbbaa5.4A5.aa4bccb..A.4ba..AA3.4A', '166r'],
    [-0.728, -1.247, 2.404, 1.885, 3.6, 1.566, 3.3, 3.6, 79, 0, 2,
      'FF9EDD9CBBAABBGFED3C3D3E9F4EDDEGGHDDCCDD3E5D4EFb9cbba..abb4c3bcc3dccAA..bcc4b5a3ba.ABB.abcbba3.4a6.aab', '158r'],
    [-0.57, -1.094, 2.256, 1.732, 3.9, 1.413, 3.6, 3.9, 71, 0, 2,
      '12DEEF3GFFEEFFGF3EDEEFI10JKKGG5FGHH5GHHIHGF3EDff6gf3effeedc3b7cbcc14d4cbaa6ba..abcdd3ede', '142r'],
    [-0.357, -0.877, 1.973, 1.453, 4.2, 1.165, 3.9, 4, 59, 0, 1,
      '4I4JKKLMMLLMNONMLKK5JII8H7IJKLML4KLKJJI', '59r'],
    [-14, 4.6, -8.6, 10.6, 1.12, 0, 0, 1.12, 43, 48, 9,
      '432.RF6c.CEGGFDCBAA24.JIIHHJ20c22.26c22.25cd22.25cd22.25cd22.25cd22.5c21.6Z6.10Z78.4cdd5c6.a25.4cd6c6.a25.WYUZYYXWXYZZTUWXQP25.11cbb4ab25.10cb7a25.9cbb7a25.9cbb7a17.18a27.18a12.HFEEDCCB..ab1' +
      '8caHGG3F6.ccd27c7a6.cdd27c7a6.4cd25c5a.a6.30c.4a8.30c13.4cd25c93.', '432.ss8.8s30.s494.18s265.9s371.'],
    [-8.6, 7.2, -8, 10, 0.747, 0, 0, 0.747, 5, 22, 6,
      '220.19Z3.a81.', '324.'],
    [3.1, 6.8, 5.7, 8.1, 1.2, 0, 0, 1.2, 21, 10, 10,
      '6.3abJFGI4Jbb4.aa4b4.aa4b3.3a4b3.3a4b3.aa5b3.aa5bA..aa5b3.a6bRI3.4ABI3.AA4B4.AA4B4.AA4B3.AA5B3.AA5B3.AA5B..AA6B..AA6Ba..A6B..5a17.4a14.UWYUWOPQSU4VU3WVTR9.BCDEFEGIIJIG13.AABAA3.a12.AABAA3.b3' +
      'a9.A3BAA..bb3a8.A3BAA..3baa7.AA4BAA.c3baa6.AA4BAA3.5ACDCBAA11.5A17.4A6.aa10.A7.4a17.aabaa3.AA11.aabaa3.BB3A9.ab3a..3B3A7.aabbaa..3B3A7.a4b3a4BAA6.aa5baa', '10.s89.s9.s9.s121.21s15.6s336.'],
    [-5.6, 2.4, -4.3, 4.8, 1.2, 0, 0, 1.2, 10, 19, 10,
      'a10.3ab3a.TUVWWXYXXWVUROMKIaa12.3abbaa14.3aba16.3a7.3A8.a8.3A17.4A17.3A17.3A3.aLEE3FGHJLKHFDCBAA.A9.3A3B3A12.AA3BAA13.4ABA15.4A17.AA8.3a17.4a17.3a17.3a4.baa7.cba7.Zba4.aaZPSUWYYWUTS8abb3.7a4' +
      '.6a7.3aA9.AA8.LBA5.C.BBA7.BBAA..4ABBAA..AABB8ABB3.7A4.6A5.4A.a9.baa7.', '19.16s3.s151.14s5.s200.10s69.s90.'],
    [9.7, 10.8, 11.5, 12.6, 1.2, 0, 0, 1.2, 14, 14, 10,
      '12.aaLLMMNOPQRT3UV7.AA11.4A11.3A46.a13.aa12.H10.3A13.A7.a13.3a11.a48.A12.a13.5b10acbb6a..3aVVWWZYVUSQRSTSb3a9.aba12.a3.AABA9.A5BA..A3.AA6B4A..AA4BC5B..AA5B4CBIDCBAA3B5AC3B6A.3A3B4A5.AABBAA9.' +
      '4A16.3a9.aa3baa3.a..aa6b3ab..aa4bc5b3a6b5c', '16.12s112.s167.14s98.ss138.'],
    [8.2, 2, 9.1, 5.2, 0.6, 0, 0, 0.6, 7, 26, 5,
      '18b8cXZXWVUTSQPOPSUVV3UTTUVVWH.3de11d14e3f9e14f4g8f10gRPOPP3ON7ONMLKJ4IG8D7C12D8E6D3EFF7E9F4E4F4G5F10G3F4G5H3G21.V3WYZZaA3.A.JJKKJID21.~6.', '26.25s.s77.s..23s125.7s7.6s29.'],
    [8.27, 2, 9.17, 5.2, 1.2, 0, 0.6, 1.2, 7, 26, 5,
      '5.3a8.3abb5a12b3a3b6cbcdcc6d8c9d12e5d9eg3f5g16fg.5AB4A3.3A8BAB9C6B10C19D3E4DE8F9E7FE12G3F11G28.~34.a6.', '330.'],
    [8.34, 2, 9.24, 5.2, 1.8, 0, 1.2, 1.8, 7, 26, 5,
      '10a15.ac3b4c18b11d14cd15ed10e10g15fgA8B17A12C6B7CBDD6E18DE10F10E4FE5GHH8GFF9G28.~34.a6.', '330.'],
    [8.41, 2, 9.31, 5.2, 2.4, 0, 1.8, 2.4, 7, 26, 5,
      '11a11.4acb7c15bcc12d10c4dfee6f16efhh11g8f4ghA9B12A3BA12C8B6CD8E15DED13F7E6F11H11G4H21.a6.~34.~6.', '330.'],
    [8.48, 2, 9.38, 5.2, 3, 0, 2.4, 3, 7, 26, 5,
      'dc9b12a3bfedd14cbb4cdd~~gf9e8d4ef6~g16fggh26~DCC21BCBFFE10D8C5D~~4F16E4F6~17F3G26~7.a6.t6m~6v7~21.i6.7~', '330.'],
    [8.6, -10.6, 14, -4.6, 1.12, 0, 0, 1.12, 43, 48, 9,
      '5c22.21cFDILL22.PPOONMJIHHJKLMNPTTUTS5c22.5c9d12c22.26c22.26c22.26c22.21c23.4Z503.5a16cd13c9.4a13c4dZYVXZ8c6.PUV3WXXYZV3WVWW3ZXUSOK.3caMM3NQT6.7a8cb.20c6.7a30c6.7a30c6.7a30c92.PFBA3.7bccba25' +
      '.A6.3b8c32.4bcc4bc26.6a7c4b27.5a9cbb29.3a11c29.3a11c36.9a5.12Z19.7a23.', '48.s.3s22.21s854.24s8.5s264.ss385.'],
    [8, -10, 8.6, -7.2, 0.747, 0, 0, 0.747, 5, 22, 6,
      '95.A13Za7.A13.a192.', '324.'],
    [10.8, -4.6, 13.4, -4, 0.747, 0, 0, 0.747, 21, 5, 6,
      '270.20Z22.', '312.'],
    [-5.7, -8.1, -3.1, -6.8, 1.2, 0, 0, 1.2, 21, 10, 10,
      '.A4BAA..B3CBDEEFF.AA3BAA3.AA3B3A..AA3B4A.AA4BAA..AA5BA..AA5BA..AA3B3A3.A3BAA..PIHH5GAE.a3ba5.a3baa4.a3b3a..aa3b4a.aa4b3a.aa5ba..3a4ba..aa3b3a.aa4baa.a7B3A10.aA6B3A10.aVWSVVYBAA15.3ANQRTVXWW5' +
      'VUT52.a19.aa6.4Aa8.3a5.AABAb3a3.6a4.AABBJC5baa7.AABBAba5baa11.A9a16.3a8.A20.A36.A19.3A8.a9.3A5.3ab3A4.5A5.aabc', '100.11s131.4s23.15s126.ss208.'],
    [4.3, -4.8, 5.6, -2.4, 1.2, 0, 0, 1.2, 10, 19, 10,
      '9.3a.6ZVUTSRPOMKIGECAa4.H8.8a7.A3.10a4.AA4.9a4.3A4.8a4.3A6.6a3.4A7.5a..6A7.4a3.4A9.aabJ4HGFED5A5.B6.AABB5A11.AAB7A10.10A5.a4.9A4.aa5.8A4.3a6.6A3.4a7.5A3.4a8.4Aa.6a9.A.7ba..6b3a.4ZYX3WXOPONLI' +
      'G3Faa7.aa11.3A7.AB3A4.A4B3A..A4B3A.7B3A6B3A.4B5A.7A.6A5.A22.4a4.aa4baa..7b3a', '19.9s10.s151.7s12.s200.6s164.'],
    [-11.5, -12.6, -9.7, -10.8, 1.2, 0, 0, 1.2, 14, 14, 10,
      'cbb3a8.QMNOONMLKKJJK.D3ba9.c3ba7.AAc3baa5.3A4ba6.3A5a5.3ABa3.a4.4AB9.4AB9.5ASHBBAA8.JCBBAA8.CCBBA8.aCCBBAA6.aaCCBBAA5.3a4BAA5.aabABBAA6.aab5A5.3ab9.4ab9.4ab.AA3B3CBBA4.AA3BCC3B..QQRS5TUV3W3.' +
      '3A5BCHI5.AA6BA6.AA5BA7.3A3BA8.6A10.3A7.a8.aa3bccbba5.aabbcc3ba5.aa6ba5.3a6ba5.aa6baa5.3a4baa7.aa4ba8.6a13.a6.A6.a', '14.5s9.s111.s13.s153.12s240.'],
    [-9.1, -5.2, -8.2, -2, 0.6, 0, 0, 0.6, 7, 26, 5,
      '11C8B6CB7WVVUUTT4S4RPONMC5EFF4E6D8ED4F4G3F5E9FEGG6H4G3F10GF6KMNPQPQ3POPPOOMLIC3b9d16c10e12de3d10f9e4f3e11g8f3g4f14.ZYWUTTX.BMJIIa6.~EECA23.a6.a', '26.25s79.10s6.8s..s119.5s.5s8.s34.'],
    [-9.17, -5.2, -8.27, -2, 1.2, 0, 0.6, 1.2, 7, 26, 5,
      'A8BAA3.5AB5A.10C6B9CB3D4E5DC13DE7F8E9FE10G3F13G5abb3a8.4a4.cbb5c4baa12b9d8c6dccd10e5d11eg4fgg11f5gffg34.a34.~', '330.'],
    [-9.24, -5.2, -8.34, -2, 1.8, 0, 1.2, 1.8, 7, 26, 5,
      '17A8BAB6C7B12C18D5E3DE4F10E10FE9GF9GHH5Ga16.9a18b5cbbcd15c10d11ed7ef6egffg13f9g34.a27.a6.~', '330.'],
    [-9.31, -5.2, -8.41, -2, 2.4, 0, 1.8, 2.4, 7, 26, 5,
      'ABB13A9BA5C8B13CDE15D8ED5F7E14F4H11G11H5a10.11a3c14b9c5d10c11dff16e6fefh5g8f11gh27.a6.~27.a6.~', '330.'],
    [-9.38, -5.2, -8.48, -2, 3, 0, 2.4, 3, 7, 26, 5,
      'BC21BC7D8C9DEE5F17E4F~~4G16F32~4b12a8bc3d5cb14cddeff4e9d8eff~~h3g16f32~20.a6.n7~13.b6mt6v8~', '330.']]
};
var DYES = {
  court: [],
  foundry: [[-5.87, 6.05, 1.2, 0.032, 0.032, 0.152], [-3.44, 6.44, 1.2, 0.263, 0.01, 0.012], [4.23, 4.14, 1.2, 0.568, 0.202, 0.008], [5.4, -5.8, 1.2, 0.031, 0.031, 0.151], [3.76, -9.74, 1.2, 0.264, 0.01, 0.012], [-3.72, -9.99, 1.2, 0.573, 0.2, 0.008]],
  hollow: [],
  sunken: []
};
/**
 * Where the rays of the sun land: [metres a ray moves to the east and to the south for each metre it rises, corner x, z, cells nx, nz, heights]: a ray is known by the point where it would
 * cross the plane y = 0, cells of 0.5 m; A, B .. Z, a .. z = the topmost thing on it is 0, 0.2 .. m high.
 */
var RAYS = {
  court: [1.68, -0.44, -29, -17, 92, 75,
    'uutr3qpnmigecabZYVNLI6ALJIHFEDDMKJIGFECB47AvutsrqqpnjhfRRQPPONMD10AGFEDBAABHGFDC42B6AvusqpqqljgPNMMKJJHGFGFDC6ABHBB6AHFEEG3EGEFEGEFEGGFEGGFEEG3EGFEEG3' +
    'EG3EGFEDBB5AqtrponljTRQPNMLLMLJIGFDC4ABB52AGEDBB5AqmlpoXWVTSRQRQPNMLJIGFDCHGEDB52AEGEDBB5AnbZYYXWVXWVTSQPNMLJIHMKJBAADB53AGEDBB5AdbaZZ5dcTSRPONSQPGFDC' +
    '3ADB53AGEDBB5AeeddffjigfdbTYWVMLJIGFDC3ADBAB51AGEDBB5AggffgfjigfdccbPNMLJIGFDCAAEDBBDC49ACGEDBB5Ahdc3fjigfdccbPNMLKIGFDCAFFDC3B12ABB18AEZCAA13BGEDBB5A' +
    'edd3fjigfdccbPOZZKIGFECBFEDC5B9ADF3EDB11AJIGa4A12CBGEDBB5AfeeffgjigfdccbQbaLKIHFEJHGEDBA5B8A3GFEDB13Ac4AC3D9CBGEDBB5Ag4fgjigfdccedaNLKPNMDC3ADBA4B9A3G' +
    'FEDB11Aee5A12DCBGEDBB5AhgffggjigfdcfcQUTSKIGFDC3ADBA11BAAGGF14Agf5A13ECBGEDBB5Ahgd3fjihfdccbWNMLJIGFDCAAEDBABB8CB26AEE5F6ECBGEDBB5Ahge3fjigfdccbPNMLJI' +
    'GFDC3ADBABB8CB25A13FECBGEDBB5AgfeffgjigfdccbPNMLJIGFDCAAEDCBB8DCB25AGG8FHGFECBGEDBB5AgfeffgjigfdccbPNMLJIGFEJHGEDBAB9DB21AMLKJHG5FMLJIHFECBGEDBB5Agfef' +
    'ggjigfdccbPNMLKPNMDC3ADBA9EDB18ARQPNLKIGFFSRPONL4FECBGEDBB5AgedfggjigfdccbQUTSKIGFDCAAEDBA3Fw5FEsrrA8rstAXWUTRP4AXWVUSR8FECBGEDBB5AgfefggjigfdccbWNMLJ' +
    'IGFDC3ADIHGFFxwvv3u10tuuxwvYW5AcbaYXV11FECBGEDBB5AggefggjigfdccbPNb7cdNLKI3FMMxww3v8uvvwxwvuiggihgedbAAG12FECBGEDBB5AfedfggjigfdccbPc9dbEDSRQOFFyxx12w' +
    'yxwvvutmkjhfec3AG12FECBGEDBB5AeddffgjigfdccRd8edcbWUCB4Fzz4y7xyzyxwvuttl3Afe4AG12FECBGEDBB5Aeddffgjih11gffedccADBA4F14zyxxwvutsUAACfeB3A13FECBGEDBB5Ae' +
    'ddfggfggjffj3gjkihfeedcbADBA4F14zyxwvvutsHGFFfeGFED13FECBGEDBB5Afedfgfggfg5fggkihfeddcbADBA4F14zyxwvuutsr3hgeHGACG10FGFECBGEDBB5Agfefgffg7fgfkihfeddcb' +
    'EJIHG3F14zyxwvuutsriihfeMLKJHG5FLKJIHFECBGEDBB5Ahge4fg3fg5fkihfeddcbLJCBFON15zyxwvuutsrAARfeNMKA4FQPONLJ3FECBGEDBB5Ahge3fggffgg5fkihfeedcbVUTRPEE15zyx' +
    'wvuttsrUTSfeM3AWVUTRP4E3FECBGEDBB5Ahfeff3gffgg4fgkihfeedcbW3ABD16zyxwvuutsWUAAfedbaYXV12ECBGEDBB5Aigef3gff4g3fgkihffedcc6A16zyxwvuttsrfihgedb4A12DCBGE' +
    'DBB5Aigff4gfgfggffggkihgfeddc4A18zyxwvvutsmkjh9A12CBGEDBB5Aih3fgk3jdc3jddjccdeeddcAf20zyxwvvutsl25AGEDBB5AihffggjigfdccbPNMLJIGcded5ADCA15zyxwwvuttCB2' +
    '3ACGEDBB5AihffgfjigfdccbPNMLJIgRPCB8AB14zyyxwvuutECB23AGEDBB5AhgffgfjigfdccbPOVVgTRQPOB7ACC3zy7xw3zyxwvvutFCB23AGEDBB5AgedfggjigfdccbYXWVUTSQPC6ABACCz' +
    'yxwvv9uzyxwvuGD25AGEDBB5AgedfggjigfdccbYXWVTIGFDC3AC3B3Dxwvu3tB8ALxwwv27AGEDBB5Afed3fjigfdgfcYXNLeIHFDCHGEDBAADDxEE4DB12Aw28AGEDBBAqrqpfeb3fjihfddccPO' +
    'NLQPONLeeddcbbaFF6EDB17Aj23AGEDCButsrqdcb3fjigfddcbPOTSQIGFDCAAEDBA8FEDB41AGEDBBtussqedb3fjigfddcbWOMLJIGFDC3ADIHG4FIHGFDB14Ag17A5C4AGEDBBAtsqAedc3fki' +
    'gfddcbPNb7cdNLKI3FMLKI3FDB13Af16A4GFECB3AGEDBB5AuvcffvtihfrdcbP10dbEDSRQO7FDB12Af17A4GFEC4AGEDCB5Axvv3wu4tqcc4edd3edcbWUCB9FDB10Af30AGEDBB5Awxwwxxvtvu' +
    'trqpo3hggfeddcbADBA9FDBA8FfB8A7FEDB12AGEDBB5Ay4xv4ur3qogjkihfeddcbADBA9FDB7HG10A7HF15AGEDBB5A4yxwgttsgpqffggkihfeddcbEDBA9FDB41AGEDBB5A4yxwv3tfo3fggki' +
    'hfeedcbEJIHG3FJIHGFDB41AGEDBB5A3xw3vusrqpf4gkihfeedcbLJCBFONLJ3FEDB41AGEDBB5Axgxwgvffrqqof4gkihfeddcbVUTRP8EDB41AGEDBB5Axfxwggffs5gffgkihfeddcbWD3B8DC' +
    'B41AGEDBB5Ahggfg4f5gfggkihfeddcbADB3A8CB32A6ECBAGEDBB3AVYhgffg4f8gkihffedcbADB3A9B22AS9A6ECBAGEDBB3AXZhgffggjihjddjjajkjcdcdeddbADB28AZZ3ASXW8A6ECBAGE' +
    'DBB4AUhfefggjigfddcbPNMLJIGFDddAEDB29AZYXWWXXR6AJHGFFEECBAGEDBB5AgecfggjigfddcbPNMLJIGFDCBAADB13AEDC15AYbTTVQQPONMHFF5ECBAGEDBB5AedcfggjigfdccbPNMLJIG' +
    'FDCAAEDCB9AJIFD17AbbVATSTS13ABGEDBB5AfedfggjigkdccbPNMLJIGFDCHGE12AFCDB12AcAbdbbaVTAATT3B8A3BGEDBB5Afec3fjiklkdcbPNMLJINMKC6ADC22AccbcdVZZVUAABUS3B7AB' +
    'BCGEDBB5Aeed3fjihfkdcbPOTSQIGFDCB4AB27Abd3aVU3A4B6A5BGEDBB5AfecffqkihjjdcbWUMLJIGFECB34AWZW5A4B7A4BGEDBB5Aedcfpqk4jfcb3Z3aTBACBEDC31AW7A5B5A5BGEDBB5Af' +
    'eqgplkijjfccbbfbbaaMKJIGFDB38A16BGEDBB5AeerppgjiifegfeeggfeeZLJ21AJJAABBABB5AJIAAe3A16BGEDBB5Acaagogkjigegee4faODB6A14BLLD8ABAAMLAABBAABCC5A10BGEDB6As' +
    'rrqgmklhfeddLfeefaFC5AFEEGFEEGEFEGHGGOI6GHGEDBPOIH11GFEEGEFEEGFEEHF9AddtsffkmmfQONffJaHGECB13A4MRQ5MLKJHGFORO10MLJIGFDC20AedstskWU3mPNLfHGFFEDC10A5RTT' +
    'SSRSSRPNSSRRTT8RQPOMLJIGFDC20AedbasXVmnnmPNLIHGFFEEC5A21XY3XY5XVUSRPOMLJIGFDC20AdcbZYWUmmnQOMKJIHGFECBAAb5aXXaaXXaXX3aXaXa3Xa3XabaYXVUSRPOMLJIGFDC20Ad' +
    'cbZWVUSRPOMLKKqppoo4n4m4l3mllmm3nopq9XbaYXVUSRPOMLJIGFDC20AcbaYWVTRQONMMLKrq3p4o13n3oppqqpo8XbaYXVUSRPOMLJIGFDC20AcbaYXWUTRPONMLJIr3q4p6o3po4pqqrrqpoo' +
    'badcaZXXbaYXVUSRPOMLJIGFDC20A'],
  foundry: [1.1, 0.767, -25, -23, 84, 80,
    'wxxwtfdbZXZ3VUSRQONMKJIHGFDDC4B3AONEON17ACEPPEPPDCC3s4zusmkifdYwxxwgecbZa3WUTRQJHFEDDGFEDCC5BAACEMiiMM16A3EMMDNNAA3s5zuskifdXwzxvfdcabXXWUTRQPIGF5D4C5' +
    'B3AiE7h9A7MEK13zxujiedXw3xicbaYYWVTSQPNIGE4D5C5BAAhhgE12g3AFFKJJKnJI13zyvkifdX4wucbZYXVUSRPOMHFD7C7B3AgffDBCe5fgffg3hijjklnnG14zwtiedXmkitscaYXWUTRQON' +
    'LHFCC10B3ACgAAed7Aeefee3fg3hjkkmF14zwuiecXnkipfdaYWVTSQPNMKJF11B4Agff3B10A3B3efgghiiBB14zyviecXnkihecaXVUSRQONLJIGBBA5B5ABAAeedBB7A6BRBB8A14zyvifcXmkj' +
    'hicaXVTRRQONLJHFD3AR8AgfAAdcAQ7A6BRP9A14zyviecXwkjifcaYWURRQOMLJHFCB11Afed12A6B11A14zywtecAxvtigebYWURRQONLJIFB9AgfAAdcb11A6B11A14zywtidAxvtshfdZWURRQ' +
    'PNLJIGF4ACBAAgfed4AFF5AFFA5BFB5AFF4AzAcvY3s6zxvuljhxvusqfdbYVSRQPNMKIGE6DhDEeedc4DE6DEE5CE7DE4D14zxvtnlkxvusrfdbZWURRPNMKIG4BCChgfDBCc15B5A12B14zxvtnm' +
    'lwvtsqfdbaWVTRQOMJIGB3AiAAffed34A14zyvtnmllksrqedbZVURRQOMKIFBAAihgAAed35A14zxvtnnmmkkihfdbZWURRQOMKHFj3Agfe38A14zwutsnmmkkigfdbZVTSRQOMKIkjihAAfe16Au' +
    '5t3A6t7A13zywutnmlmkkigedbZVSRRQPmlIFihhf19A4tss4A5sr6A14zwutnmkmkkigedbZWTRRQmlkjFBgg20A5sr4A5rq5AF14zwutmlkmkjigedbZXppoPNkkjiB23A5rq3A3r3qp4AGzGcat' +
    '3s6zxutlkjmkjigedbZWVonmkLKIF24A4rqq4A3q3p4A3GcaW3s6zxvtjjinkjhgedbZVURmlNKIHF19A4GAqrrqqp4Aqqppoo4A3GyvX3s6zxvtihf4pq6pRQOMJHGD19A4GEC3qppo3A3poonnAn' +
    'm4GZt3s6zxvtgeCoqooqoo5nPOMJHFDB18A4GFD3qppoAAG3poonn3A5GWWVo6zxvtfdCononoo3noonJKLJHFDB18A4GFD3qppo3A3po3n3A5GWWU6zywvtfdCo4mlmlmmKIHHGHGEDB19AGGFED3' +
    'qppo3Y3po3n3A3GcGWW7zywuhfdYnkjhLKPOiKKJKJE3DCB21A3C3qppoAXA3poonn3A4GZWW8zwuhfdXnlkiKJPNfKKGKJH4BAAVC20AqrrqqpoAAVqqppooS3A4GUWW8zxvtedWml7zDJCKJHFBB' +
    '3AUU20A4rqq3A4q3pAAOA3GbGXWV7zxvteYWnl7z4bcbb4FDARRQ17A5sr4Ars4rQPPAAF3v3wv7zywtfYWnl8zCXKIHFDCCFEWANON8A3u7ts3A9srGGF3Av6w7zywufYWnll7zKUKIHF3BFDDTRL' +
    'DKJJ6D3t7s4A9r3GDAAv3yxxw7zxvufYWmlk5zyy7QPQQEBBPPOI4H4Bss8rq3A9qpGFDBAv3zyx8zxvuedVllk4z3yxQPPQPQPQPOBAALLKKFDAED3Ar5qrrqq4A9pGEDCAw3zyx8zxvteXVljiiz' +
    'zyy3xCJJHF3BFEBAAHH4IG5Aqq3p4qp4A5op3onDCBAwxzyyx8zxvteXUkihgzzyxxwxRKJHEBBAEDB6AFAAE4A10po4A3n4onnB4Axyyxxw7zxvteXUihfezzyx3wSQOHEBBAEDB11AB3A5o4po4A' +
    'mm6nm5Aw3xww7zxvtZAAhgedzzyx3wSQPNKFEAFDB15Aoonn6o4Allmm3nmml4A5w7zywvtfAAhfdbzzyx3wSRPNLJ3FD11CD4C5n5oONNAAllmmn3ml3A3vw9zywvifAThfcazzyx3wZRPNLJH3CB' +
    '15A6n3onK3JAkl5mll3AuAc10zywulkkjhfcazzyx3wbXPNMKHC18A6n3onHGFFHkll4mll5A11zxvumllkifcazzyyxwwbZXNMKIF18A6n3onE4Aklmmn3ml5A10zywvunmlkigdb3zyyxxXYXNLK' +
    'IFB17Ao4n5oJH3Allm3nmmlnmAA10zywvunnmmlgfe6zyxZXOMLKHFB17A5o4poIHFAmm6nm6A8zyxvuonnmmlfedcYYXiXedbZPMLJHFC16Aqq3p3qppKFFE3n6on6A7zyxwuo3nmmledcbYXXifX' +
    'YbZXNLJHFCB20A6IHC3B14Aq6zxvuro3nmmldcbaYYXihe4XNLJHECB22A3FAFE17Ac6zwvsqo3nmmldcbaYYXXgfdZRPNLJHECAAB43Ac6zwuspn4mlkdbaZY5XdbZPNLJHECB45Ac6zxtrpn3mll' +
    'kcbaZYXXi3XYZXMKIGEC4A4F22AYAAYGYZG8Ap6zxtqon4lkjcbaZYXXjheXXRWMJHGEC4A4FE22AXAXWGXWF7Aco4zywtqom4kjjdbaZY3XgfdXQOMKGFDC4A4FEC22AUGUUGUFD6Ac5zywuqom5j' +
    'ijcaZYYXYXXdbZOMJHEDB5A4DC23ASGSSGSRAO3ABc5zywurolkhgghgkcbZYXXj3XaZXLJHEDB14A3G17AQPQPEQP4ADq6zwvsomkifbAXkicaYXXiheXXSRKJHEDCC12A5GF3G14AHECCB3AEE7z' +
    'xvtqmkifbYXuifdaYXYgfdXOMJIGEDCB12A10GC14AB5AG8zxwtqnljfbAAusqdaY4XdbZMJHGEDB14A9GEB14AB3AGG9zwtqnljgbZAusqomYXi3XaZ3YGYZC14ACGGFE4GEC18AGG9zyvrnljgbZ' +
    'Ausqpnlj7XKXWFXW15ABCDCBFFEDC18AGG9zywrolkhbYAtsqpnlj5XROUIUUEUC18ACBACBAB17AG10zxvsplkifZAonponlj6XPLSFRSBSR17AC23AF10zxvrpnkigeXonmlmljXWVUTVPNIQKPP' +
    'AQP38AnmAG9zxtrpnligeYonnljifYy4x3yxxwyxyyA4H4Ay3xyxyzyxxyywyx14AmGG8zywtqomkifbYonnljhfcXWUsr3stqCss3tq3HG7Asrtstursrtrss14AGG7zyxvsqomkifdYonnljhfdX' +
    'VtUhhjlhtp3hinmri8hihhihiisi3hjisii6h6AG7zywtsqnlkhfeYonnlkhfdaYUUhhi11hj20hi3hi6hg4A9zywsqpnligfaYonmlkigdZXUUhhi11hi20hi3hii5hg4A9zxwrpnmljfcaXonmlj' +
    'hgdZWUUhhi7hi3hi20hi3hi6hc3A10zywrpnlligbZXonmljhfdZVUUhhi11hi20hi4hi5hWVW11zyxtomlkigbZXonmkigecZYUThhi11hi13hi6hi10hVT12zyxuroljhfaYWonmkigebYVUThhi' +
    '11hi13hi6hi10h14zyxwromkhfZYWpmljhfdaYVUThhi11hi13hi6hi6hi17zywvromkifaXVpmljgecaXUTShij38i19zxwuspnligaYV3zjgebZXUTSi8z19j31zyxvtsqnligaYW8zYUTRj11z3' +
    'j6zjj35zyxwutrpnljgfYW69zyxvutrqonligcZWAA66zywvusrqpnmkigcZ5Aw61zyxwvusrponmljhfc7Artw31zy10zyy12zyxwvutsrponlkjhgecaW'],
  hollow: [-0.431, -1.608, -17, -17, 75, 91,
    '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' +
    '62AUWcbcYZZ5Ac53A'],
  sunken: [-2.105, -1.766, -17, -17, 98, 93,
    '3A3B4DCC8DGJMPSV20DC3ABCDDEFGHIJKLMNOPQRRSTUVWXY25ABBC3EDCC8DEHKMPTW5D14CB3ABCDEFGGHIJKLMNOPQRSTUVVWXYZ24ABBCEFF12EFHKNQUX17CB4ABCCEFGHIJKLMNNOPQRSTUV' +
    'WXYZZa23ABBCD15FGILORUYZ16B8AFGHIJKLMNOPQRSSTUVWXYZabc19AEAABBDEFGG14HJMOSVZa14B10AGIJJKLMNOPQRSTUVWXXYZabcd19AIABBDDFGH15IJMPSWZc25AJKLMNOPPQRSTUVWXY' +
    'Zaabcde19AFBBDDFGHIJ15KNQTWad25AKLMNOPQRSTUUVWXYZabcdeef19AEBDDFGHIJ16LOQUXbe25ALMNOPQRSTUVWXYYZabcdefgh18ABBFDFGHIKLM15NORUYbf25ANOPQQRSTUVWXYZabccde' +
    'fghi16A4BIFGHIKLMN15OPSVYcg25ABPQRSTUVWWXYZabcdefgghij16AEBBDKGHIKLMNOP15QSVZcg24ABBQRSTUVWXYZaabcdefghijkk15ABGCDBMHIKLMNOQ16RTWZdhj12A6B4A3BSTTUVWXY' +
    'Zabcdeefghijklmm13ABBHDAANIKLMNOQRS16TXadhl11A13BCTUVWXYYZabcdefghiijklmnn12ABBCHBAARKLMNOQRST15UVXaeim10ABB5C4B3CDDVWXYZabccdefghijkllmnop11ABBDDEGAA' +
    'OLMNPQRSUV16WYbeim7A4B12CDDEWXYZabcdefghhijklmnoppq10ABBDDEGI3AMNPQRSUVWXX4Y10XYcfjn6AB3CD14EFYZaabcdefghijkklmnopqrr9ABBDDEFHM3AOOQRSUVWXY16Zcfjo5ABC' +
    'DDEE14FGZabcdeffghijklmnoopqrst8ABBDDEGHIN3ARQRSUVWXZaa11b3abcgko4ABCCDEEF14GHJbcdefghijjklmnopqrrstu7ABBCDEFHIJR3ATRSUVWXZab16cdgkprAABCCDEFF14GHIKdd' +
    'efghijklmnnopqrstuuv6ABCCDEGHIJKT3AWSTVWXZabcd13edeehkpsABCCDEFF14GHIKLefghhijklmnopqqrstuvwx5ABBCDEGHIJKMS3AXUVWXZabce17fhlpuACCDEFF14GHIKLMfghijkllm' +
    'nopqrsttuvwxy4ABBCDEGHIJKMNT3AZVWXZabcefg16hilquABDEFF14GHJKLMNOhijklmnoppqrstuvwwxyz3ABBCDEGHIJKMNOQBBAYWXZabcefgh16ijmqvBBDEF14GHJKLMNOPjkklmnopqrst' +
    'tuvwxyzz3ABBDDEGHIJKMNOPRT3AYZabcefghjj16kmqvCDEF14GHJKLMNOPQklmnoopqrstuvwwxyzz3ABBDDEGHIJKMNOPRSX3AZabcefghjk17lmqvDEF14GHJKLMNOPQSlmnopqrsstuvwxy3z' +
    '3ABBDDEGHIJKMNOPRSTY3Abbcefgijklm17nrwyF14GHJKLMNOPQSTUnopqrstuvvwxy3z3ABBDDEGHIJKMNOPRSTVb3Accefgijkln17oprwz14GHJKLMNOPQSTUVpqrrstuvwxy4z3ABBDDEGHIJ' +
    'KMNOPRSTUWc3Agefghjklnop17qrwz13GHJKLMNOPQSTUVWqrstuvvwxy4z4ABCDEGHIJKMNOPRSTUWXc3Ahfghjklnopq17rswz12GHJKLMNOPRSTUVWXrstuvwxyy4z4ABCDEGHIJKMNOPRSTUWX' +
    'Yd3Ajghjklnopqs18twz3ABBCCDEFGHJKLMNOPRSTUVWXYauuvwxy5z4ACCDEGHIJKMNOPRSTUWXYabAABiijklnopqst18uwzAABBCCDEFGHJKLMNOPRSTUVWXYZbvwxyy5z4ACCDEGHIJKMNOPRS' +
    'TUWXYZbcdBBCjklnopqstuv18wzABBCCDEFGHJKLMNOPQSTUVWXYZbcwxy6z4ACCDEGHIJKMNOPRSTUWXYZbcdgBCDklnopqstuv18xyzzBCCDEFGHJKLMNOPQSTUVWXYZbcdxy6z4ABCDEGHIJKMN' +
    'OPRSTUWXYZbcdfiCDDmnopqstuvxy20zCCDEFGHJKLMNOPQSTUVWXYZbcdef6z4ABDDEGHIJKMNOPRSTUWXYZbcdfglDDEnopqstuvxy21zCDEFGHIKLMNOPQSTUVWXYZbcdefg5z4ABDDEGHIJKMN' +
    'OPRSTUWXYZbcdfghnEEFqpqstuvxy22zDEFGHJKLMNOPQSTUVWXYZbcdefgh4z4ABDDEGHIJKMNOPRSTUWXYZbcdfghimFFGrqstuvxy23zEFGHJKLMNOPQSTUWXXYZbcdefghi3z4ABDDEGHIJKMN' +
    'OPRSTUWXYZbcdfghiknGGHtstuvxy24zGGHJKLMNOPQSTUVXYZZbcdefghijlz4ABDDEGHIJLMNOPRSTUWXYZbcdfghiklmHHIstuvxy26zHJKLMNOPQSTUVWYZabcdefghijlm4ABDDEGHIJLMNOP' +
    'RSTUWXYZbcdfghiklmoIIJKuvxy54z4ABDDEGHIJLMNOQRSTUWXYabcdfghiklmoprJKLwxy54z4ABDDEGHIJLMNOQRSTUWXYabcdfghiklmopqsKLMxy54z4ABDDEGHIJLMNOQRSTUWXYabcdfghi' +
    'klmopqrvLMNy54z4ABDDEGHIJLMNOQRSTVWXYabcdfghiklmopqrtxMNO54z4ABCDEGHIJLMNOQRSTVWXYabcdfghiklmopqrtuxNOP53z4ABCDEGHIJLMNOQRSTVWXYabcdfghiklmopqrtuvyOPQ' +
    '52z4ABCDFGHIJLMNOQRSTVWXYabcdfghiklmopqrtuvwyOQR51z4ABDDFGHIJLMNOQRSTVWXYabcdfghiklmopqrtuvwyzPQST49z4ABCDFGHIJLMNOQRSTVWXYabcdfghiklmopqrtuvwy3zRSU48' +
    'z4ABCEFGHIJLMNOQRSTVWXYabcdfghiklmopqrtuvwy4zATU47z4ABCEFGHIJLMNOQRSTVWXYabcdfghiklmopqrtuvwy5zATV46z4ABCEFGHIJLMNOQRSTVWXYabcdfghjklmopqrtuvwy6z3A45z' +
    '4ABCEFGHIJLMNOQRSTVWXYabcdfghiklmopqrtuvwy7z3A44z4ABCEFGHIJLMNOQRSTVWXYabcefghiklmopqrtuvwy8z3A43z4ABCEFGHIJLMNOQRSTVWXYabcefghiklmopqrtuvwy9z3B42z4AB' +
    'CEFGHIJLMNOQRSTVWXYabcefghiklmopqrtuvwy10z4B40z4ABCEFGHIJLMNOQRSTVWXZabcefghjklmopqrtuvwy11z4C39z4ABCEFGHIJLMNOQRSTVWXZabcefghjklmopqrtuvxy13zDDA38z4A' +
    'BCEEGHIJKMNOQRSTVWXZabcefghjklmopqrtuvxy14z3E37z4ABCEEGHIJLMNOQRSTVWXYabcefghjkmnopqrtuvxy15z3G36z4ABCEEGHIJLMNOQRSTVWXYabcefghjkmnopqrtuvxy16zGGB35z4' +
    'ABCEEGHIJKMNOQRSTVWXYabcefghjklnopqrtuvxy17zGBC34z5ACEEGHIJLMNOPRSTVWXYabcefghjklmopqrtuvxy18zBCC33z5ACEEGHIJLMNOPRSTVWXYabcefghjklmopqrtuvxy19zCCDD31' +
    'z5ACEEGHIJLMNOQRSTVWXYabcefghjklmopqrtuvxy20zCDDE30z5ACEEGHIJLMNOQRSTVWXYabcefghjklmopqrtuvxy22zDEF29z5ACEEGHIJLMNOQRSTVWXYabcefghjklnopqstuvxy23zEFG2' +
    '8z5ACEEFHIJLMNOQRSTVWXYabcefghjklnopqstuvxy24zFGH27z5ACEEFHIJLMNOQRSTVWXYabcefghjklnopqstuvxy25zGHI26z6AEEFHIJLMNOQRSTVWXYabcefghjklmopqstuvxy26zHIJ25' +
    'z7AFFHIJKMNOQRSTVWXYabcefghjklmopqstuvxy27zJJL24z6AEFFHIJKMNOQRSTVWXYabcefghjklmopqstuvxy28zKLMN22z9AHIJKMNOQRSTVWXYabcefghjklmopqstuvxy29zLMNO21z10AI' +
    'JKMNOPRSTVWXYabcdfghjklmopqstuvxy30zMNOP20z11AJKMNOPRSTVWXYabcdfghjklmopqstuvxy32zOPQ19z12AKMNOPRSTVWXYabcdfghjklmopqstuvxy33zPQS18z13AMNOPRSTVWXYabcd' +
    'fghjklmopqstuvxy34zQRT17z14ANOPRSTVWXYabcdfghjklmopqstuvxy35zSTU16z15AOPRSTVWXYabcdfghjklmopqstuvxy36zTUV15z16APRSTVWXYabcdfghjklmopqstuvxy37zUVWX13z1' +
    '7ARSTVWXYabcdfghjklmopqstuvxy38zVWXY12z18ASTUWXYabcdfghjklmopqstuvxy39zWXYZ11z19ATVWXYabcdfghjklmopqstuvxy40zYYZa10z21AWXYabcdfghjklmopqstuvxy42zZac9z' +
    '22AXYabcdfghjklmopqstuvxy43zacd8z23AYabcdfghjklmopqstuvxy44zcde7z24Aabcdfghiklmopqstuvxy45zdef6z25Abcdfghiklmopqstuvxy46zefgh4z26Acdfghiklmopqstuvxy47' +
    'zfghj3z27Adfghiklmopqstuvxy48zghijzz28Afghiklmopqrtuvxy49ziijlz29Aghjklmopqstuvxy51zjlm30Ahjklmopqstuvxy52zlm']
};
var made = {}, NONE = [];
function full(s) { return s.replace(/(\d+)(.)/g, function (a, n, c) { return new Array(+n + 1).join(c); }); }
function cells(id) { return made[id] || (made[id] = MAP[id] ? full(MAP[id]) : ''); }
function things(id) {
  var L = THINGS[id] || NONE, i;
  if (L.length && !L.full) for (L.full = true, i = 0; i < L.length; i++) { L[i][7] = full(L[i][7]); L[i][8] = full(L[i][8]); }
  return L;
}
function sides(id) {
  var L = SIDES[id] || NONE, i, k, t, c;
  if (L.length && !L.full) for (L.full = true, i = 0; i < L.length; i++) {
    t = L[i]; t[11] = full(t[11]); t[12] = full(t[12]); t[13] = 0;                   // the last one: as far as anything stands in front of the solid
    for (k = 0; k < t[11].length; k++) { c = t[11].charCodeAt(k); if (c > 64 && c < 91) t[13] = Math.max(t[13], dist(c)); }
  }
  return L;
}
function dist(c) { var n = c - 96; return c === 126 ? -9 : (c === 46 ? 0 : (c < 91 ? (c - 64) * 0.01 : -(n < 11 ? n : (n < 21 ? 3 * n - 20 : 10 * n - 160)) * 0.01)); }
/** Where (x, y, z) lies on the face of the entry t with the normal (nx, nz): _i = first cell of the row below, of the row above, left and right cell; _f = shares of the right and the upper ones. */
var _i = [0, 0, 0, 0], _f = [0, 0];
function find(t, x, y, z, nx, nz) {
  var round = t[5] > 0, n = round || Math.abs(nx) <= Math.abs(nz) ? t[8] : t[9], at = 0, u, v = Math.max(0, Math.min(t[10] - 1, (y - t[6]) / (t[7] - t[6]) * t[10] - 0.5)), i;
  if (round) { u = Math.atan2(z - (t[1] + t[3]) / 2, x - (t[0] + t[2]) / 2) / 6.283185307; u = (u - Math.floor(u)) * n - 0.5; if (u < 0) u += n; }
  else {
    if (n === t[9] && Math.abs(nx) > Math.abs(nz)) { u = (z - t[1]) / (t[3] - t[1]); at = nx > 0 ? n * t[10] : 0; } else { u = (x - t[0]) / (t[2] - t[0]); at = (2 * t[9] + (nz > 0 ? n : 0)) * t[10]; }
    u = Math.max(0, Math.min(n - 1, u * n - 0.5));
  }
  i = Math.floor(v); _i[0] = at + i * n; _i[1] = at + Math.min(i + 1, t[10] - 1) * n; _f[1] = v - i;
  i = Math.floor(u); _i[2] = i; _i[3] = i + 1 < n ? i + 1 : (round ? 0 : i); _f[0] = u - i;
}
/** Distance in one cell next to one of the distance h: beyond an edge it goes on as here. */
function next(t, c, h) { var d = dist(t[11].charCodeAt(c)); return Math.abs(d - h) > LIP ? h : d; }
function face(t, x, y, z, nx, nz) {
  var h;
  find(t, x, y, z, nx, nz);
  h = dist(t[11].charCodeAt(_i[_f[1] < 0.5 ? 0 : 1] + _i[_f[0] < 0.5 ? 2 : 3]));
  if (h < -5) return h;
  return (next(t, _i[0] + _i[2], h) * (1 - _f[0]) + next(t, _i[0] + _i[3], h) * _f[0]) * (1 - _f[1]) + (next(t, _i[1] + _i[2], h) * (1 - _f[0]) + next(t, _i[1] + _i[3], h) * _f[0]) * _f[1];
}

/** Depth of the snow in cell (i, j), metres. */
function snow(s, i, j) { var c = i < 0 || j < 0 || i >= NX || j >= NZ ? 0 : s.charCodeAt(j * NX + i) - 64; return c > 0 && c < 27 ? c * STEP : 0; }

function thing(id, x, z, y) {
  var L, i, t, e, d = 0.4, best = null;
  if (!(y > 0)) return null;
  for (L = things(id), i = 0; i < L.length; i++) { t = L[i]; if (x >= t[0] && x <= t[2] && z >= t[1] && z <= t[3] && (e = Math.abs(y - t[4])) < d) { d = e; best = t; } }
  return best;
}
/** Where v lies along the columns (k = 0) or rows (1) of the thing t, in cells from the middle of the first. */
function along(t, v, k) { return Math.max(0, Math.min(t[5 + k] - 1, (v - t[k]) / (t[2 + k] - t[k]) * t[5 + k] - 0.5)); }
/** Height in cell (i, j) of the thing t, seen from a cell of the height h: beyond an edge it goes on as here. */
function high(t, i, j, h) {
  var c = t[7].charCodeAt(Math.min(j, t[6] - 1) * t[5] + Math.min(i, t[5] - 1)), y = c === 126 ? -1 : (c > 96 ? 96 - c : (c > 64 ? c - 64 : 0)) * STEP;
  return h !== undefined && (y > h + EDGE || y < h - EDGE) ? h : y;
}
function rise(t, x, z) {
  var u = along(t, x, 0), v = along(t, z, 1), i = Math.floor(u), j = Math.floor(v), h = high(t, Math.round(u), Math.round(v));
  if (h === -1) return h;
  u -= i; v -= j;
  return (high(t, i, j, h) * (1 - u) + high(t, i + 1, j, h) * u) * (1 - v) + (high(t, i, j + 1, h) * (1 - u) + high(t, i + 1, j + 1, h) * u) * v;
}

function rays(id) { var t = RAYS[id]; if (t && !t.full) { t.full = true; t[6] = full(t[6]); } return t; }
/** Share of the sun in cell (i, j) of the rays at the height y: all of it where they land and higher, none 0.3 m below, for the cells are coarse. */
function lit(t, i, j, y) { var c = t[6].charCodeAt(j * t[4] + i) - 65; return Math.max(0, Math.min(1, (y - (c > 25 ? c - 6 : c) * 0.2) / 0.3 + 1)); }

var G = module.exports = {
  LOW: -0.6, HIGH: 1.21, cells: cells, things: things, thing: thing, rays: rays, sides: sides, face: face,
  ready: function (id) { cells(id); things(id); rays(id); sides(id); },
  side: function (id, w, i) {
    for (var L = sides(id), k = 0, t; k < L.length; k++) { t = L[k]; if (Math.abs(t[0] - w.x0[i]) + Math.abs(t[1] - w.z0[i]) + Math.abs(t[4] - w.y1[i]) < 0.003) return t; }
    return null;
  },
  stuff: function (t, x, y, z, nx, nz) { find(t, x, y, z, nx, nz); return NAMES[t[12].charAt(_i[_f[1] < 0.5 ? 0 : 1] + _i[_f[0] < 0.5 ? 2 : 3])] || ''; },
  meet: function (t, x, y, z, nx, nz, ux, uy, uz) {
    var into = -(ux * nx + uz * nz), cx = (t[0] + t[2]) / 2, cz = (t[1] + t[3]) / 2, ax = nx, az = nz, was = 9, last = 0, step, q, d, o, px, py, pz;
    if (into < 0.05) return NaN;
    step = Math.min(0.02 / into, 0.06);
    for (q = -Math.min((t[13] + 0.02) / into, 0.5); ; q += step) {
      px = x + ux * q; py = y + uy * q; pz = z + uz * q; d = -into * q;               // d: how far in front of the face of the solid
      if (t[5] > 0) { ax = px - cx; az = pz - cz; d = Math.sqrt(ax * ax + az * az) - t[5]; }
      if (q > 0.001 && (py > t[4] || py < t[6] || (t[5] > 0 ? d > 0 : px < t[0] || px > t[2] || pz < t[1] || pz > t[3]))) return NaN;
      o = face(t, px, py, pz, ax, az);
      if (d <= o) return was < 5 && Math.abs(o - last) < LIP ? q - step * (o - d) / (o - d + was) : q;
      was = o < -5 ? 9 : d - o; last = o;
    }
  },
  sun: function (id, x, y, z) {
    var t = rays(id), u, v, i, j;
    if (!t) return -1;
    u = (x - y * t[0] - t[2]) * 2 - 0.5; v = (z - y * t[1] - t[3]) * 2 - 0.5;
    if (!(u >= 0 && v >= 0 && u < t[4] - 1 && v < t[5] - 1)) return -1;
    i = Math.floor(u); j = Math.floor(v); u -= i; v -= j;
    return (lit(t, i, j, y) * (1 - u) + lit(t, i + 1, j, y) * u) * (1 - v) + (lit(t, i, j + 1, y) * (1 - u) + lit(t, i + 1, j + 1, y) * u) * v;
  },
  at: function (id, x, z, y) {
    var s = cells(id), u = (x - X0) * PER, v = (z - Z0) * PER, c, t = thing(id, x, z, y);
    if (t) return NAMES[t[8].charAt(Math.round(along(t, z, 1)) * t[5] + Math.round(along(t, x, 0)))] || '';
    if (!s || y <= G.LOW || y >= G.HIGH || !(u >= 0 && v >= 0 && u < NX && v < NZ)) return '';
    c = NAMES[s.charAt(Math.floor(v) * NX + Math.floor(u))];
    return c || (G.depth(id, x, z) > 0.008 ? 'snow' : '');
  },
  dye: function (id, x, z) {
    var L = DYES[id], i, d, near = 1.7, v = null;
    for (i = 0; L && i < L.length; i++) if ((d = (L[i][0] - x) * (L[i][0] - x) + (L[i][1] - z) * (L[i][1] - z)) < near) { near = d; v = L[i]; }
    return v;
  },
  depth: function (id, x, z, y) {
    var s = cells(id), u = (x - X0) * PER - 0.5, v = (z - Z0) * PER - 0.5, i = Math.floor(u), j = Math.floor(v), t = thing(id, x, z, y);
    if (t) return rise(t, x, z);
    if (!s || y <= G.LOW || y >= G.HIGH + 0.33 || !(u > -1 && v > -1 && u < NX && v < NZ)) return 0;
    u -= i; v -= j;
    return (snow(s, i, j) * (1 - u) + snow(s, i + 1, j) * u) * (1 - v) + (snow(s, i, j + 1) * (1 - u) + snow(s, i + 1, j + 1) * u) * v;
  }
};
