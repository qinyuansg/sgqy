/* Dev only: dev/gallery-foods.html#foods  #dishes  #one:pizza:0.5:0.4  (see devstage.js)
   also #food:rice:0.5:0.4 (an ingredient whose id is also a dish) and #some:carrot,tomato,soup:0.45:0.3:4 (a row of a few; last number = columns) */
import { showcase, ARGS } from './devstage.js';
import { buildFood, FOOD_IDS, buildDish, DISH_IDS } from './foods.js';
if (ARGS[0] === 'dishes') showcase(() => DISH_IDS.map(buildDish), { cols: 4, dx: .7, dz: .75, elev: +(ARGS[1] || .55) });
else if (ARGS[0] === 'one') showcase(() => [(DISH_IDS.includes(ARGS[1]) ? buildDish : buildFood)(ARGS[1])], { elev: +(ARGS[2] || .45), azim: +(ARGS[3] || .4) });
else if (ARGS[0] === 'food') showcase(() => [buildFood(ARGS[1])], { elev: +(ARGS[2] || .45), azim: +(ARGS[3] || .4) });
else if (ARGS[0] === 'some') {
  const ids = ARGS[1].split(','), dish = ids.some(id => !FOOD_IDS.includes(id));
  showcase(() => ids.map(id => (FOOD_IDS.includes(id) && !(dish && DISH_IDS.includes(id)) ? buildFood : buildDish)(id)), { cols: +(ARGS[4] || 4), dx: dish ? .62 : .36, dz: dish ? .7 : .42, elev: +(ARGS[2] || .45), azim: +(ARGS[3] || 0), pad: .06 });
} else showcase(() => FOOD_IDS.map(buildFood), { cols: 7, dx: .42, dz: .5, elev: +(ARGS[1] || .55) });
