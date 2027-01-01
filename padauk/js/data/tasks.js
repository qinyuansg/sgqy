// The job library. Household jobs only, following what Singapore's Ministry of Manpower
// says a migrant domestic worker may do: domestic chores at the registered address.
// Safety lines follow MOM's guidance on windows, ladders, laundry poles and hot pots.
//
// rule: { d: 1 } every day, { w: [1, 5] } Monday and Friday, { n: [1, 2] } first Tuesday,
//       { last: 5 } last Friday, { on: [...] } these dates only.
// p:    1 first, 2 today, 3 if there is time.
// {child} is replaced with the child's name.

export const SLOTS = [
  { id: 'm', name: 'Morning', my: 'မနက်', from: 0, to: 660 },
  { id: 'd', name: 'Midday', my: 'နေ့လယ်', from: 660, to: 870 },
  { id: 'a', name: 'Afternoon', my: 'ညနေပိုင်း', from: 870, to: 1035 },
  { id: 'e', name: 'Evening', my: 'ည', from: 1035, to: 1440 },
];
export const slotOf = (min) => SLOTS.find((s) => min >= s.from && min < s.to)?.id || 'm';
export const SLOT_START = { m: '08:00', d: '11:15', a: '14:45', e: '17:30' };

export const CATS = {
  cook: 'Cooking', clean: 'Cleaning', wash: 'Laundry', child: 'Child care', home: 'Home care', shop: 'Shopping', ask: 'Family request', mine: 'My own job',
};

export const TASKS = [
  /* ---------- every day ---------- */
  {
    id: 'breakfast', t: 'Make breakfast', my: 'မနက်စာ ပြင်မယ်', ic: 'coffee', cat: 'cook', at: '06:45', min: 30, p: 1, rule: { d: 1 },
    steps: ['See who eats at home today.', 'Put out plates, cups and {child}’s small spoon.', 'Cook or warm the food.', 'Wipe the table when everyone finishes.'],
    good: 'Everyone can sit down and eat by 7:15.', safe: 'Turn pot handles to the back of the stove.',
  },
  {
    id: 'ready', t: 'Get {child} ready', my: 'ကလေးကို ပြင်ဆင်ပေးမယ်', ic: 'tooth', cat: 'child', at: '07:20', min: 25, p: 1, rule: { d: 1 },
    steps: ['Wash face and hands.', 'Brush teeth together. Use a pea-size bit of toothpaste.', 'Let {child} choose between two sets of clothes.', 'Fill the water bottle. Take a hat.'],
    good: 'Clean teeth, comfortable clothes, happy face.', safe: 'Stay beside {child} near water.',
  },
  {
    id: 'laundry', t: 'Wash and hang clothes', my: 'အဝတ်လျှော်ပြီး လှန်းမယ်', ic: 'washing-machine', cat: 'wash', at: '08:00', min: 25, p: 2, rule: { d: 1 },
    steps: ['Check pockets. Keep white and dark clothes apart.', 'Read the small label for delicate clothes.', 'Start the machine. Hang the clothes when it stops.', 'Shake each piece once so it needs less ironing.'],
    good: 'Clothes hang straight with space between them.', safe: 'Keep both feet on the floor. Do not lean out. Put only a few wet clothes on each pole.',
  },
  {
    id: 'outside', t: 'Morning sun and play with {child}', my: 'ကလေးနဲ့ အပြင်ထွက်မယ်', ic: 'sun', cat: 'child', at: '08:45', min: 60, p: 1, rule: { d: 1 },
    steps: ['Hat, water bottle, mosquito patch if the family uses one.', 'Walk, run, climb or ride at the playground.', 'Drink water before, during and after.', 'Hold hands near roads and car parks.'],
    good: '{child} runs, laughs and gets a little sweaty.', safe: 'Stay close enough to touch {child} on high play equipment.',
  },
  {
    id: 'tidy', t: 'Tidy the rooms and sweep', my: 'အခန်းတွေ ရှင်းပြီး တံမြက်စည်းလှည်းမယ်', ic: 'broom', cat: 'clean', at: '10:00', min: 40, p: 2, rule: { d: 1 },
    steps: ['Open the curtains. Make the beds.', 'Put things back in their place.', 'Sweep or vacuum from the far corner to the door.', 'Empty the small bins.'],
    good: 'You can walk through every room with nothing on the floor.', safe: 'Pick up small toys and coins. A small child may put them in the mouth.',
  },
  {
    id: 'lunch', t: 'Cook lunch and wash up', my: 'နေ့လယ်စာ ချက်ပြီး ပန်းကန်ဆေးမယ်', ic: 'cooking-pot', cat: 'cook', at: '11:15', min: 60, p: 1, rule: { d: 1 },
    steps: ['Wash hands. Wash the vegetables well.', 'Use one board for raw meat and another for the rest.', 'Make {child}’s plate: half vegetables and fruit.', 'Cut food small. Then wash up and wipe the stove.'],
    good: 'Lunch is on the table at 12:00 and the sink is empty after.', safe: 'Keep {child} out of the kitchen when oil or soup is hot.',
  },
  {
    id: 'snack', t: 'Fruit and water for {child}', my: 'အသီးကျွေး၊ ရေတိုက်မယ်', ic: 'orange-slice', cat: 'child', at: '15:00', min: 15, p: 2, rule: { d: 1 },
    steps: ['Wash and cut soft fruit.', 'Sit together at the table.', 'Offer water, not juice.'],
    good: '{child} eats sitting down and drinks a cup of water.', safe: 'Cut grapes and other round food into small pieces. No whole nuts.',
  },
  {
    id: 'fold', t: 'Bring in and fold clothes', my: 'အဝတ်တွေ ရုပ်ပြီး ခေါက်မယ်', ic: 't-shirt', cat: 'wash', at: '15:30', min: 25, p: 2, rule: { d: 1 },
    steps: ['Check that the clothes are fully dry.', 'Fold and sort by person.', 'Put each pile in the right cupboard.'],
    good: 'Flat, neat piles. Everyone finds their own clothes.', safe: 'Stand on the floor, not on a chair.',
  },
  {
    id: 'play', t: 'Play and read with {child}', my: 'အတူကစား၊ စာဖတ်ပေးမယ်', ic: 'puzzle-piece', cat: 'child', at: '16:15', min: 45, p: 2, rule: { d: 1 },
    steps: ['Go outside again if the weather is good.', 'Let {child} choose the game.', 'Read one book. Ask “What do you see?”', 'Tidy the toys together with a song.'],
    good: '{child} talks a lot and helps to put toys away.', safe: 'No phone or TV in the background.',
  },
  {
    id: 'dinner', t: 'Cook dinner', my: 'ညစာ ချက်မယ်', ic: 'bowl-steam', cat: 'cook', at: '17:30', min: 60, p: 1, rule: { d: 1 },
    steps: ['Check who is home and what time they eat.', 'Start rice and soup first. Fry last.', 'Taste. Use less salt for {child}.', 'Cover hot food.'],
    good: 'Dinner is warm when the family sits down.', safe: 'Pot handles to the back. Never leave hot oil alone.',
  },
  {
    id: 'bath', t: 'Bath and bedtime for {child}', my: 'ရေချိုးပေးပြီး သိပ်မယ်', ic: 'bathtub', cat: 'child', at: '19:15', min: 50, p: 1, rule: { d: 1 },
    steps: ['Test the water with your elbow. Warm, not hot.', 'Bath, pyjamas, brush teeth.', 'Lights low. No screen for one hour before bed.', 'Two short books, then sleep.'],
    good: 'Calm and in bed at about 8:15.', safe: 'Never leave {child} alone in the bath, not even for one minute.',
  },
  {
    id: 'kitchen', t: 'Close the kitchen', my: 'မီးဖိုချောင် သိမ်းမယ်', ic: 'hand-soap', cat: 'clean', at: '20:20', min: 25, p: 2, rule: { d: 1 },
    steps: ['Wash or load the dishes.', 'Wipe the stove, sink and counter.', 'Put leftovers in the fridge.', 'Tie the rubbish. Check that the gas is off.'],
    good: 'The kitchen is dry, clean and ready for the morning.', safe: 'Gas off, kettle switched off, knives put away.',
  },

  /* ---------- each week ---------- */
  {
    id: 'sheets', t: 'Change the bed sheets', my: 'အိပ်ရာခင်း လဲမယ်', ic: 'bed', cat: 'wash', at: '09:55', min: 30, p: 2, rule: { w: [1] },
    steps: ['Start with {child}’s bed.', 'Wash sheets in warm water.', 'Let the mattress breathe before you put on new sheets.'],
    good: 'Smooth sheets and corners tucked in.', safe: 'Ask for help to lift a heavy mattress.',
  },
  {
    id: 'iron', t: 'Iron the clothes', my: 'မီးပူတိုက်မယ်', ic: 'coat-hanger', cat: 'wash', at: '13:45', min: 45, p: 2, rule: { w: [1, 4] },
    steps: ['Sort by heat: low for soft clothes, high for cotton.', 'Iron shirts first: collar, sleeves, body.', 'Hang shirts at once.'],
    good: 'Collars are flat and shirts hang straight.', safe: 'Iron when {child} sleeps. Switch off and let it cool up high.',
  },
  {
    id: 'mop', t: 'Mop the floor', my: 'ကြမ်းတိုက်မယ်', ic: 'drop', cat: 'clean', at: '10:30', min: 35, p: 2, rule: { w: [2, 5] },
    steps: ['Sweep first.', 'Use clean water for the bedrooms, then the living room.', 'Kitchen last. Change the water when it is grey.'],
    good: 'Dry floor, no marks, no sticky feeling.', safe: 'Wet floor is slippery. Keep {child} on the sofa until it dries.',
  },
  {
    id: 'bathrooms', t: 'Clean the bathrooms', my: 'ရေချိုးခန်း ဆေးမယ်', ic: 'toilet', cat: 'clean', at: '13:45', min: 40, p: 2, rule: { w: [2, 6] },
    steps: ['Open the window or switch on the fan.', 'Spray, then wait five minutes.', 'Toilet last, with its own cloth and gloves.', 'Dry the mirror and taps.'],
    good: 'Taps shine and the floor is dry.', safe: 'Wear gloves. Never mix bleach with any other cleaner.',
  },
  {
    id: 'fridge', t: 'Check the fridge and plan food', my: 'ရေခဲသေတ္တာ စစ်မယ်', ic: 'list-checks', cat: 'cook', at: '13:45', min: 20, p: 2, rule: { w: [3] },
    steps: ['Look at dates. Put old food in front.', 'Wipe one shelf.', 'Write what is low on the shopping list.', 'Think of three dinners and ask the family.'],
    good: 'No old food, and the shopping list is ready for Saturday.', safe: 'Raw meat stays on the lowest shelf, in a box.',
  },
  {
    id: 'dust', t: 'Dust shelves and fans', my: 'ဖုန်သုတ်မယ်', ic: 'feather', cat: 'clean', at: '10:50', min: 25, p: 3, rule: { w: [3] },
    steps: ['Top shelves first, then lower ones.', 'Use a damp cloth so dust does not fly.', 'Wipe light switches and door handles.'],
    good: 'Your finger stays clean when you touch the shelf.', safe: 'Use a long duster for high places. Never stand on a chair.',
  },
  {
    id: 'deepkitchen', t: 'Deep-clean the kitchen', my: 'မီးဖိုချောင် သေသေချာချာ ဆေးမယ်', ic: 'spray-bottle', cat: 'clean', at: '13:45', min: 45, p: 2, rule: { w: [5] },
    steps: ['Cold stove only. Lift off the rings and soak them.', 'Wipe cupboard doors and the wall near the stove.', 'Clean the sink and the drain basket.', 'Wash the kitchen cloths.'],
    good: 'No oil on the wall and no smell from the sink.', safe: 'Check that the stove is off and cold.',
  },
  {
    id: 'market', t: 'Go to the market', my: 'ဈေးသွားမယ်', ic: 'basket', cat: 'shop', at: '09:50', min: 60, p: 1, rule: { w: [6] },
    steps: ['Open the shopping list in this app.', 'Check what is already at home.', 'Buy cold food last.', 'Keep the receipt and the change.'],
    good: 'Everything on the list, and the receipt for the family.', safe: 'Carry two light bags, not one heavy bag.',
  },
  {
    id: 'toys', t: 'Wash {child}’s toys', my: 'ကစားစရာတွေ ဆေးမယ်', ic: 'lego', cat: 'child', at: '15:55', min: 20, p: 3, rule: { w: [6] },
    steps: ['Use warm water and a little soap.', 'Rinse well and dry in the sun.', 'Put aside anything broken and tell the family.'],
    good: 'Clean, dry toys with no sharp edges.', safe: 'Throw away loose small parts.',
  },
  {
    id: 'mozzie', t: 'Ten-minute mosquito check', my: 'ခြင်ပေါက်တဲ့နေရာ စစ်မယ်', ic: 'bug', cat: 'home', at: '10:55', min: 10, p: 2, rule: { w: [6] },
    steps: ['Turn over pails and water cans.', 'Empty flowerpot plates.', 'Change the water in vases.', 'Loosen hard soil in the pots.'],
    good: 'No still water anywhere at home.', safe: 'This helps to stop dengue for the whole family, and for you.',
  },

  /* ---------- each month or season ---------- */
  {
    id: 'windows', t: 'Wipe the windows, inside only', my: 'ပြတင်းပေါက် အတွင်းဘက် သုတ်မယ်', ic: 'frame-corners', cat: 'clean', at: '13:45', min: 35, p: 3, rule: { n: [2, 3] },
    steps: ['Lock the window before you start.', 'Wipe the glass from top to bottom.', 'Dry with a clean cloth.'],
    good: 'Clear glass with no lines.', safe: 'Only the inside. The outside needs locked grilles and an adult from the family standing with you.',
  },
  {
    id: 'aircon', t: 'Wash the aircon filters', my: 'အဲကွန်းဇကာ ဆေးမယ်', ic: 'wind', cat: 'home', at: '15:55', min: 40, p: 3, rule: { n: [1, 2] },
    steps: ['Switch off the aircon.', 'Take out the filters. Ask for help if they are high.', 'Rinse, dry fully in the shade, put back.'],
    good: 'The air feels fresh and cold faster.', safe: 'If you need a ladder, ask an adult in the family to do it.',
  },
  {
    id: 'washer', t: 'Clean the washing machine', my: 'အဝတ်လျှော်စက် ဆေးမယ်', ic: 'washing-machine', cat: 'home', at: '15:55', min: 20, p: 3, rule: { n: [4, 4] },
    steps: ['Empty the lint filter.', 'Wipe the rubber ring and the soap drawer.', 'Run one hot wash with nothing inside.'],
    good: 'No smell, and clothes come out fresh.', safe: 'Switch off the power before you open the filter.',
  },
  {
    id: 'medbox', t: 'Check the medicine box', my: 'ဆေးသေတ္တာ စစ်မယ်', ic: 'first-aid-kit', cat: 'home', at: '14:30', min: 15, p: 3, rule: { n: [1, 6] },
    steps: ['Look at the dates.', 'Count plasters and check that the thermometer works.', 'Tell the family what is missing.'],
    good: 'Everything in date, high up and closed.', safe: 'Give medicine to {child} only when a parent tells you.',
  },
  {
    id: 'curtains', t: 'Wash the curtains', my: 'လိုက်ကာ လျှော်မယ်', ic: 'paint-brush-household', cat: 'wash', at: '10:50', min: 45, p: 3, rule: { on: ['2027-03-18', '2027-06-17', '2027-09-16', '2027-12-16'] },
    steps: ['Ask an adult in the family to take them down.', 'Wash cold, on gentle.', 'Hang them back while slightly damp.'],
    good: 'They hang straight and smell clean.', safe: 'Do not climb to reach the rail.',
  },
  {
    id: 'oven', t: 'Clean the oven and hood', my: 'မီးဖိုနဲ့ လေစုပ်စက် ဆေးမယ်', ic: 'oven', cat: 'clean', at: '15:55', min: 40, p: 3, rule: { last: 5 },
    steps: ['Cold oven only. Switch off the power.', 'Soak the trays and the hood filter.', 'Wipe, dry and put back.'],
    good: 'No black bits, no oil dripping from the hood.', safe: 'Wear gloves and open a window.',
  },

  /* ---------- getting ready for the festive season, in small steps ---------- */
  {
    id: 'cny1', t: 'New Year cleaning: kitchen cupboards', my: 'နှစ်သစ်ကူး သန့်ရှင်းရေး ၁', ic: 'sparkle', cat: 'clean', at: '15:55', min: 35, p: 3, rule: { on: ['2027-01-19'] },
    steps: ['One cupboard at a time.', 'Check dates on tins and bottles.', 'Wipe, dry and put back neatly.'],
    good: 'The family can find everything.', safe: 'Heavy things on the lowest shelf.',
  },
  {
    id: 'cny2', t: 'New Year cleaning: wardrobes', my: 'နှစ်သစ်ကူး သန့်ရှင်းရေး ၂', ic: 'sparkle', cat: 'clean', at: '15:55', min: 35, p: 3, rule: { on: ['2027-01-21'] },
    steps: ['One wardrobe at a time.', 'Make a pile of clothes that are too small for {child}.', 'Ask the family what to give away.'],
    good: 'Space on every shelf, and a small pile to give away.', safe: 'Keep feet on the floor. Ask for help with the top shelf.',
  },
  {
    id: 'cny3', t: 'New Year cleaning: sofa and cushions', my: 'နှစ်သစ်ကူး သန့်ရှင်းရေး ၃', ic: 'sparkle', cat: 'clean', at: '15:55', min: 35, p: 3, rule: { on: ['2027-01-26'] },
    steps: ['Vacuum under the cushions.', 'Wash the covers if the label allows it.', 'Wipe the sofa legs.'],
    good: 'Fresh cushions, no crumbs.', safe: 'Do not move a heavy sofa alone.',
  },
  {
    id: 'cny4', t: 'New Year cleaning: shoes and front door', my: 'နှစ်သစ်ကူး သန့်ရှင်းရေး ၄', ic: 'sparkle', cat: 'clean', at: '15:55', min: 30, p: 3, rule: { on: ['2027-02-02'] },
    steps: ['Wipe the front door and the gate.', 'Sort the shoe shelf.', 'Ask the family about decorations.'],
    good: 'The entrance looks bright and welcoming.', safe: 'Let a family member hang things up high.',
  },
  {
    id: 'reunion', t: 'Help to prepare the reunion dinner', my: 'မိသားစု ညစာကြီး ပြင်ဆင်မယ်', ic: 'bowl-steam', cat: 'cook', at: '15:30', min: 50, p: 1, rule: { on: ['2027-02-05'] },
    steps: ['Ask two days before: how many people, what dishes?', 'Wash and cut early.', 'Set the big table.'],
    good: 'The family eats together on time.', safe: 'Ask for help to carry a big pot.',
  },

  /* ---------- off until the family switches them on ---------- */
  {
    id: 'school', t: 'Take {child} to school', my: 'ကျောင်းပို့မယ်', ic: 'backpack', cat: 'child', at: '08:15', min: 30, p: 1, rule: { w: [1, 2, 3, 4, 5] }, off: true,
    steps: ['Check the bag: water bottle, spare clothes, communication book.', 'Hold hands all the way.', 'Hand {child} to the teacher and say bye with a smile.'],
    good: 'On time and calm.', safe: 'Use the green man crossing.',
  },
  {
    id: 'pickup', t: 'Bring {child} home from school', my: 'ကျောင်းကြိုမယ်', ic: 'student', cat: 'child', at: '12:30', min: 30, p: 1, rule: { w: [1, 2, 3, 4, 5] }, off: true,
    steps: ['Arrive five minutes early.', 'Ask the teacher how the day was.', 'Bring water and a small snack.'],
    good: '{child} is happy to see you.', safe: 'Only you or a person the parents named may pick up {child}.',
  },
  {
    id: 'plants', t: 'Water the plants', my: 'အပင် ရေလောင်းမယ်', ic: 'potted-plant', cat: 'home', at: '08:35', min: 10, p: 3, rule: { w: [2, 4, 6] }, off: true,
    steps: ['Feel the soil first.', 'Water slowly until a little comes out below.', 'Empty the plate under the pot.'],
    good: 'Green leaves, no water left in the plates.', safe: 'Still water brings mosquitoes.',
  },
  {
    id: 'pet', t: 'Feed the pet', my: 'အိမ်မွေးတိရစ္ဆာန် အစာကျွေးမယ်', ic: 'heart', cat: 'home', at: '07:10', min: 10, p: 1, rule: { d: 1 }, off: true,
    steps: ['Measure the food.', 'Change the water.', 'Wash your hands.'],
    good: 'Clean bowl, fresh water.', safe: 'Keep {child} away while the pet eats.',
  },
];

// Her own time. Shown in the day, never counted, never ticked.
export const BREAKS = [
  { id: 'b1', at: '12:35', to: '13:05', t: 'Your lunch', my: 'စားပြီးပြီလား', line: 'Sit down and eat slowly.', fam: 'her lunch break', ic: 'bowl-food' },
  { id: 'b2', at: '13:05', to: '13:45', t: '{child} naps, you rest', my: 'ခဏ နားပါဦး', line: 'Put your feet up. Call home if you like.', fam: 'her rest while {child} naps', ic: 'tea-bag' },
  { id: 'b3', at: '18:45', to: '19:15', t: 'Your dinner', my: 'ထမင်းစားပါဦး', line: 'Eat while the food is warm.', fam: 'her dinner', ic: 'bowl-steam' },
];

// Reasons for a job that waits. Kind words on purpose: none of these is a fault.
export const REASONS = [
  { id: 'rain', t: 'Rain', ic: 'cloud-sun', my: 'မိုးရွာလို့' },
  { id: 'child', t: '{child} needed me', fam: '{child} needed more time', ic: 'baby', my: 'ကလေးအတွက်' },
  { id: 'time', t: 'Not enough time', ic: 'hourglass-medium', my: 'အချိန်မလောက်လို့' },
  { id: 'item', t: 'Something is missing', fam: 'Something was missing', ic: 'package', my: 'ပစ္စည်းမရှိလို့' },
  { id: 'unwell', t: 'I do not feel well', fam: 'Not feeling well', ic: 'thermometer', my: 'နေမကောင်းလို့' },
  { id: 'family', t: 'Family changed the plan', fam: 'The family changed the plan', ic: 'users-three', my: 'မိသားစုက ပြောလို့' },
  { id: 'unsure', t: 'I am not sure how', fam: 'Not sure how', ic: 'question', my: 'မသေချာလို့' },
  { id: 'other', t: 'Other', fam: 'Another reason', ic: 'chat-circle-text', my: 'တခြား' },
];
export const reason = (id) => REASONS.find((r) => r.id === id);

// "Something changed today" helps her re-plan in one tap.
export const CHANGES = [
  { id: 'unwell', t: 'I do not feel well', my: 'နေမကောင်းဘူး', ic: 'thermometer', keep: 1, why: 'unwell',
    line: 'Rest comes first. We keep only meals and {child}’s care today.', say: 'I do not feel well today. I will do the important jobs and rest. I moved the others.' },
  { id: 'rain', t: 'It is raining', my: 'မိုးရွာနေတယ်', ic: 'umbrella', keep: 0, why: 'rain', rain: true,
    line: 'Play inside, dry clothes inside, windows another day.', say: 'It is raining, so {child} plays inside today. Clothes are drying indoors.' },
  { id: 'child', t: '{child} needs me more', my: 'ကလေးက ပိုလိုအပ်တယ်', ic: 'baby', keep: 1, why: 'child',
    line: 'A clingy day is normal. The cleaning can wait.', say: '{child} needs me more today. I moved some cleaning to other days.' },
  { id: 'tired', t: 'I slept badly', my: 'အိပ်ရေးမဝဘူး', ic: 'moon', keep: 2, why: 'unwell',
    line: 'Keep the day, lose the extras. Sleep early tonight.', say: 'I slept badly, so I moved the extra jobs to another day.' },
  { id: 'busy', t: 'Too much for one day', my: 'အလုပ်များလွန်းတယ်', ic: 'scales', keep: 2, why: 'time',
    line: 'We move the jobs that can wait to your lightest days.', say: 'Today is very full. I moved the jobs that can wait.' },
];
