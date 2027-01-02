// 512 short, simple words for a family password that is easy to say, to spell and to type.
import { random } from '../lock.js';

export const WORDS = `
apple mango banana lemon orange papaya guava melon grape cherry coconut lychee peach plum berry olive tomato potato carrot onion garlic ginger pepper
corn bean spinach cabbage pumpkin radish celery basil mint chili rice noodle bread toast butter cheese milk cream yogurt honey sugar salt sauce soup
salad curry egg fish crab prawn chicken tofu cake cookie candy jelly juice coffee cocoa water snack lunch dinner picnic pot pan bowl plate cup glass
spoon fork kettle oven stove fridge sink towel soap brush broom bucket basket box bag bottle lid tray table chair sofa bed pillow blanket sheet lamp
candle clock mirror window door floor roof wall key bell fan carpet curtain shelf drawer cushion vase garden gate fence path cat dog cow goat sheep
horse pony duck goose hen chick rabbit mouse tiger lion panda monkey zebra giraffe camel fox otter whale dolphin turtle frog lizard owl eagle parrot
pigeon swan robin peacock bee ant beetle snail shrimp koala hippo rhino hamster puppy kitten lamb sun moon star sky cloud rain rainbow thunder wind
breeze snow river lake ocean beach sand island hill valley forest jungle field farm tree leaf flower rose lily lotus orchid daisy tulip jasmine bamboo
palm grass seed root branch stone rock pebble shell pearl coral gold silver copper diamond ruby jade amber crystal shadow dawn sunset noon evening
spring summer autumn winter red blue green yellow pink purple white brown violet indigo shirt dress skirt jacket coat shoe sock boot hat cap scarf
glove belt button pocket ribbon ring watch sarong apron slipper sandal house home school shop market park road street bridge tower station airport
library castle hotel office bakery cinema museum zoo bus car train taxi boat ship ferry plane rocket bicycle scooter truck van tractor wheel ticket
map compass anchor tunnel ball doll kite drum piano guitar violin flute song music dance game puzzle block balloon bubble swing slide crayon pencil
pen paper book story letter number page ruler paint picture photo camera radio phone laptop robot magnet circle square baby child sister brother
mother father uncle auntie friend teacher doctor nurse farmer pilot sailor singer dancer artist baker painter driver tailor king queen prince hand
finger foot knee ear nose mouth smile hair heart happy sunny cloudy windy rainy warm cool fresh sweet sour spicy salty soft quiet loud quick slow big
small tall short long wide round flat deep high new old young kind brave clever funny gentle lucky proud calm clean bright shiny simple early busy
easy strong heavy pretty golden tiny magic royal merry jump run walk swim climb sing laugh sleep dream cook wash draw play share help thank give bring
carry open start listen talk visit travel build plant grow pour stir bake fold iron sweep hug clap whistle monday friday sunday morning today week
month year minute hour holiday party gift card prize medal flag present ladder hammer rope string needle thread cotton silk wool battery engine switch
screen wallet purse coin money stamp parcel bench tent camp sticker helmet blossom meadow pond canoe raft sail
`.trim().split(/\s+/);

/** Four words and a number: "river mango lamp sunny 27". More than five million million ways. */
export function suggest() {
  const b = random(10);
  const at = (i) => (b[i] << 8) | b[i + 1];
  return [0, 2, 4, 6].map((i) => WORDS[at(i) % 512]).concat(10 + (at(8) % 90)).join(' ');
}
