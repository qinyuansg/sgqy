'use strict';
/**
 * The colour of the air in every place: what is laid over the environment that a scene file brings along. The blue goes, the
 * colour stays: Whitebell is bone and cold ash, Saffron brass dust, Moonfall a night of silver, the two desert places are painted that way already.
 *
 * One entry per scene id. Fields of env (sunCol, sky, ground, fog, exposure, grade, wind) replace those of the file, also the single
 * fields inside fog and grade; what is missing stays. lm = factor for baked light, light map and probes alike: the shade of the older
 * courts was measured under blue skies. The skies that belong to it are painted by tools/art/regrade.py.
 * foe = the light along the outline of a rival: vermilion before snow and at night, bone where the walls themselves are red or brown;
 * a fourth number says how much of it is left close by.
 */
module.exports = {
  court: {
    foe: [1.5, 0.5, 0.2, 0.25],
    lm: [1.07, 1.0, 0.80], sunCol: [3.25, 2.85, 2.25], sky: [0.74, 0.725, 0.69], ground: [0.49, 0.47, 0.44],
    fog: { col: [0.93, 0.905, 0.85], sunCol: [1.06, 0.95, 0.78] }, grade: { sat: 0.92, con: 1.04, tint: [1, 0.997, 0.985] }
  },
  foundry: {
    foe: [1.05, 0.62, 0.34, 1],
    lm: [1.07, 1.0, 0.78], sunCol: [3.45, 2.75, 1.9], sky: [0.76, 0.655, 0.475], ground: [0.50, 0.35, 0.24],
    fog: { col: [0.72, 0.60, 0.42], sunCol: [1.35, 1.08, 0.72], den: 0.0055 }, grade: { sat: 0.82, con: 1.06, tint: [1, 0.997, 0.98] }
  },
  hollow: {
    foe: [1.5, 0.5, 0.2, 0.8],
    lm: [1.0, 0.985, 0.74], sunCol: [0.60, 0.59, 0.56], sky: [0.086, 0.085, 0.081], ground: [0.034, 0.033, 0.031],
    fog: { col: [0.050, 0.049, 0.046], sunCol: [0.105, 0.102, 0.095] }, grade: { sat: 0.86, con: 1.12, tint: [1, 0.997, 0.98] }
  },
  sunken: { foe: [1.05, 0.62, 0.34, 0.12], lm: [1.85, 1.84, 1.80], grade: { sat: 0.86, con: 1.1 } },      // more of the sand's own light in the shade: a rival has to stand out against the walls
  lobby: { lm: [1, 1, 1] }
};
