import { kitchenStage, ARGS } from './devstage.js';
import { buildCity } from './city.js';
// dev/gallery-city.html#<shot>:<lit>   shot = main | town | share ; lit = number of lit steps, or "fw" for fireworks
kitchenStage((scene, L) => {
  const city = buildCity();
  scene.add(city.group);
  city.setLayout(L);
  if (ARGS[1] === 'fw') { city.setLit(city.total); city.fireworks(8); } else city.setLit(+(ARGS[1] ?? 12));
  window.__city = city;
  return { update: (dt, t) => city.update(dt, t), city };
}, ARGS[0] || 'main');
