// How to care for a child of 3 to 4 years, in short plain sentences.
// Facts follow HealthHub and MOH Singapore, KKH, SCDF, WHO and CDC guidance (see SOURCES).
// {child} is the child's name. {she}, {her} and {hers} follow the setting in the child
// profile: she, he, or simply the name again, which is the clearest for a new reader.

export const RHYTHM = [
  { at: '07:00', t: 'Wake up', d: 'A hug, the toilet, a cup of water.', ic: 'sun-horizon' },
  { at: '07:20', t: 'Breakfast and teeth', d: 'Eat together. Brush after breakfast.', ic: 'tooth' },
  { at: '08:45', t: 'Sun and play outside', d: 'Hat and water. It is cooler before 10.', ic: 'sun' },
  { at: '10:00', t: 'Free play near you', d: '{child} can help you: match socks, wipe a low table.', ic: 'puzzle-piece' },
  { at: '12:00', t: 'Lunch', d: 'At the table, no screen.', ic: 'bowl-food' },
  { at: '13:00', t: 'Nap or quiet time', d: 'About one hour. If {she} cannot sleep, quiet books.', ic: 'moon' },
  { at: '15:00', t: 'Fruit and water', d: 'Cut small, eat sitting down.', ic: 'orange-slice' },
  { at: '16:15', t: 'Play, story, outside again', d: 'Run first, then sit with a book.', ic: 'park' },
  { at: '18:30', t: 'Dinner with the family', d: 'Let {her} tell one thing about today.', ic: 'bowl-steam' },
  { at: '19:15', t: 'Bath and teeth', d: 'Warm water. Lights low after this.', ic: 'bathtub' },
  { at: '19:45', t: 'Two short books', d: 'Same place, same calm voice each night.', ic: 'book-open' },
  { at: '20:15', t: 'Sleep', d: '10 to 13 hours in one day, nap included.', ic: 'moon-stars' },
];

export const GUIDES = [
  {
    id: 'eat', t: 'Eat well', my: 'ကျန်းမာစွာ စားမယ်', ic: 'bowl-food', tint: 'cook', line: 'Half the plate is vegetables and fruit',
    plate: true,
    points: [
      ['Half, quarter, quarter', 'Half vegetables and fruit. One quarter rice, noodles or bread, brown is best. One quarter fish, chicken, egg or tofu.'],
      ['You choose the food. {child} chooses how much', 'Small plate, small portion. {She} can ask for more.'],
      ['New food takes time', 'Put a little on the plate many times. No forcing, no big praise, just try again.'],
      ['Sit down, screens off', 'Eating while running or watching TV can cause choking.'],
    ],
    care: ['Cut grapes, sausages and fishballs into small pieces, long way first.', 'No whole nuts and no hard sweets.', 'Water is the everyday drink. Keep juice and sweet drinks for special days.'],
    say: ['“One small bite, then you decide.”', '“What colour is your food today?”'],
  },
  {
    id: 'move', t: 'Sun and moving', my: 'နေရောင်ခြည်နဲ့ လှုပ်ရှားမှု', ic: 'sun', tint: 'child', line: '3 hours of moving each day, 1 hour of it fast',
    points: [
      ['Three hours, in small parts', 'Walking, climbing, dancing and helping you all count. One hour should be running and jumping.'],
      ['Outside twice a day', 'Before 10 in the morning and after 4 in the afternoon are cooler. Daylight is good for young eyes.'],
      ['Hat, water, shade', 'Drink before {she} is thirsty. Come inside if {hers} face is very red or {she} is quiet and tired.'],
      ['Not sitting for more than one hour', 'In a stroller or chair, stop and let {her} walk.'],
    ],
    ideas: ['Catch a big ball', 'Jump like a frog to the next tree', 'Find three yellow things', 'Draw with chalk', 'Dance, then freeze', 'Walk on a line'],
    care: ['At the playground, put your phone away and stay close.', 'Hold hands in car parks and near roads.'],
    say: ['“Ready, steady, go!”', '“Can you hop three times?”'],
  },
  {
    id: 'play', t: 'Play, talk and learn', my: 'ကစားရင်း သင်ယူမယ်', ic: 'puzzle-piece', tint: 'home', line: 'Talk about what you do, all day long',
    points: [
      ['Let {child} be your helper', 'Children of this age love real jobs: match socks, wash carrots, put spoons on the table, pour water with you beside {her}.'],
      ['Ask questions with many answers', '“What do you see?” is better than “Is it red?”'],
      ['Praise the trying', '“You kept trying!” helps more than “Clever girl.”'],
      ['Less than one hour of screen', 'Good programmes only, together with you, never at meals or in the last hour before bed.'],
    ],
    ideas: ['Play shop with real fruit', 'Build a house from boxes', 'Sort buttons by colour with you beside', 'Act out a story', 'Draw the family', 'Teach one Myanmar word'],
    care: ['Every child grows at a different speed. If you notice something, tell the parents gently, without worry.'],
    say: ['“Tell me about your picture.”', '“What happens next?”'],
  },
  {
    id: 'calm', t: 'Big feelings, calm voice', my: 'စိတ်ရှည်ရှည်နဲ့', ic: 'heart', tint: 'ask', line: 'Get low, say the feeling, wait, give two choices',
    steps: [
      ['Get low', 'Sit or kneel so your eyes meet.'],
      ['Say the feeling', '“You are angry. You want the toy.”'],
      ['Wait', 'A hug if {she} wants one. Quiet is fine.'],
      ['Give two choices', '“Blue cup or green cup?”'],
    ],
    points: [
      ['Tell {her} before things change', '“Two more slides, then we go home.” Count them together.'],
      ['Few rules, same every day', 'Ask the parents for their three most important rules.'],
      ['No hitting, no shouting, no scary stories', 'Fear stops the crying but {child} learns nothing. Your calm voice is stronger.'],
      ['When you feel angry too', 'It happens to every carer. Put {child} somewhere safe, take ten slow breaths, call a parent.'],
    ],
    say: ['“I am here.”', '“First shoes, then playground.”'],
  },
  {
    id: 'sleep', t: 'Good sleep', my: 'အိပ်ရေးဝဝ အိပ်မယ်', ic: 'moon-stars', tint: 'rest', line: '10 to 13 hours in one day, nap included',
    points: [
      ['Same time, same order', 'Bath, teeth, two books, lights off. The order tells {hers} body that sleep is coming.'],
      ['One hour before bed', 'Screens off, lights low, quiet play.'],
      ['The nap', 'Finish before 3 o’clock so that the night is easy.'],
      ['If {she} wakes at night', 'Low light, few words, a short hug, back to bed.'],
    ],
    care: ['Nothing with strings or small parts in the bed.'],
    say: ['“Goodnight moon, goodnight {child}.”', '“I will see you in the morning.”'],
  },
  {
    id: 'clean', t: 'Clean and healthy', my: 'သန့်ရှင်းကျန်းမာ', ic: 'hand-soap', tint: 'clean', line: 'Hands often, teeth two times a day',
    points: [
      ['Wash hands with soap', 'Before food, after the toilet, after going out. Sing one short song while you wash.'],
      ['Teeth, morning and night', 'A pea-size bit of fluoride toothpaste. {child} starts, you finish. Spit, do not rinse.'],
      ['Toilet', 'Ask before you go out, before the nap and before bed. An accident is no problem: “Let us clean up together.”'],
      ['Cough into the elbow', 'Show {her} how. Throw away tissues and wash hands.'],
    ],
    care: ['Cut nails when {she} is calm, for example after the bath.', 'A new rash, many mosquito bites or loose stools: tell the parents the same day.'],
    say: ['“Tops, bottoms, front and back!”'],
  },
  {
    id: 'safe', t: 'Safe at home and outside', my: 'ဘေးကင်းလုံခြုံရေး', ic: 'shield-check', tint: 'clean', line: 'Windows, water, hot things, small things',
    points: [
      ['Windows and balcony', 'Grilles locked. No chair, bed or box near a window.'],
      ['Water', 'Always within reach of your arm: bath, pool, even a pail.'],
      ['Hot things', 'Pot handles to the back. Soup, kettle and iron far from the edge.'],
      ['Small things', 'Coins, button batteries, magnets, medicine: high up and closed.'],
      ['Never alone', 'Not at home, not in a car, not at the playground. Take {her} with you to the door or the rubbish chute.'],
    ],
    care: ['Hand {child} only to people the parents named.', 'Ask the parents before you take or share a photo.'],
    say: ['“Hot! We look with our eyes.”', '“Hold my hand, please.”'],
  },
];

export const AID = [
  {
    id: 'choke', t: 'Choking', my: 'အစာ နင်တယ်', ic: 'warning', now: true, sign: '{She} cannot cough, cry or breathe.',
    steps: [
      ['Shout for help', 'Ask someone to call 995.'],
      ['5 back blows', 'Lean {her} forward. Hit firmly between the shoulder blades with the heel of your hand.'],
      ['5 belly pushes', 'Stand or kneel behind. Fist above the belly button, below the ribs. Pull in and up.'],
      ['Repeat 5 and 5', 'Until the food comes out or {she} can breathe.'],
      ['If {she} faints', 'Lay {her} on the floor. Call 995 and start CPR. They will guide you on the phone.'],
    ],
    note: 'If {she} can cough, let {her} cough. Do not put your finger in {hers} mouth if you cannot see the food. After belly pushes, a doctor should check {her}.',
  },
  {
    id: 'burn', t: 'Burn', my: 'အပူလောင်တယ်', ic: 'fire', now: true, sign: 'Hot water, soup, oil, steam or an iron.',
    steps: [
      ['Cool running water, 20 minutes', 'Start at once. Use the tap, not ice.'],
      ['Take off clothes and rings nearby', 'Not if they are stuck to the skin.'],
      ['Cover loosely', 'Clean plastic wrap or a clean cloth.'],
      ['Call the parents', 'See a doctor if there are blisters, if it is wider than 3 cm, or if it is on the face or hands.'],
    ],
    note: 'No toothpaste, oil, butter or cream. For a large or deep burn, call 995.',
  },
  {
    id: 'fever', t: 'Fever', my: 'ဖျားတယ်', ic: 'thermometer', sign: '38 °C or more.',
    steps: [
      ['Measure and write it down', 'Time and number. The parents and the doctor will ask.'],
      ['Tell the parents', 'Medicine only when a parent says so.'],
      ['Light clothes, cool room', 'No ice, no cold bath.'],
      ['Small sips, often', 'Water, milk or soup. Food can wait.'],
    ],
    note: 'Call 995 or go to hospital if {she} is hard to wake, has trouble breathing, has a fit, has blue lips or a stiff neck. Tell the parents quickly if {she} drinks very little or has very little urine.',
  },
  {
    id: 'bump', t: 'Fall or bump on the head', my: 'ချော်လဲတယ်', ic: 'bandaids', sign: 'Every fall on the head, even a small one.',
    steps: [
      ['Sit and hold {her}', 'Let {her} cry. Crying is a good sign.'],
      ['Cold pack in a cloth', 'Ten minutes on the bump.'],
      ['Tell the parents now', 'Nobody will be angry. They need to know so they can watch {her} tonight.'],
      ['Watch for three days', 'Playing, eating and sleeping as usual is good.'],
    ],
    note: 'Go to hospital or call 995 if {she} vomits again and again, is very sleepy or hard to wake, has a fit, cannot walk straight, has a worse headache, has blood or clear water from the ear or nose, or fell from high up.',
  },
];

export const CALL995 = ['“I need an ambulance, please.”', '“A child, {age}, {problem}.”', '“The address is …” Read it from this page.', 'Do not hang up first. Send someone to wait downstairs at the lift.'];

// Blank until the parents fill them in. Never guess these.
export const FACTS = [
  { id: 'allergy', t: 'Allergies', hint: 'Or write “none”.', ic: 'warning', top: true },
  { id: 'medicine', t: 'Medicine and how much', hint: 'Name, dose, when.', ic: 'pill', top: true },
  { id: 'doctor', t: 'Doctor and clinic', hint: 'Name, phone, address.', ic: 'first-aid-kit', top: true },
  { id: 'hospital', t: 'Hospital the family prefers', hint: '', ic: 'ambulance' },
  { id: 'likes', t: 'Favourite food', hint: '', ic: 'heart' },
  { id: 'dislikes', t: 'Food {she} does not like yet', hint: '', ic: 'smiley-meh' },
  { id: 'comfort', t: 'What calms {her}', hint: 'A song, a toy, a blanket.', ic: 'hand-heart' },
  { id: 'nap', t: 'Nap', hint: 'Usual time and how long.', ic: 'moon' },
  { id: 'toilet', t: 'Toilet words and habits', hint: '', ic: 'toilet' },
  { id: 'rules', t: 'Our three family rules', hint: 'No screens at meals.', ic: 'scales' },
  { id: 'school', t: 'School and teacher', hint: 'Name, hours, phone.', ic: 'backpack' },
  { id: 'pickup', t: 'People who may pick {her} up', hint: 'Names and phone numbers.', ic: 'users-three' },
];

// A light diary of the child's day. Parents love it, and it takes ten seconds.
export const LOG = [
  { id: 'water', t: 'Water', unit: 'cups', one: 'cup', ic: 'drop', max: 8, goal: 5 },
  { id: 'veg', t: 'Fruit and vegetables', unit: 'times', one: 'time', ic: 'carrot', max: 6, goal: 4 },
  { id: 'out', t: 'Outside', unit: 'x 30 min', ic: 'sun', max: 6, goal: 4 },
  { id: 'book', t: 'Books', unit: 'read', ic: 'book-open', max: 8, goal: 2 },
];
export const MOODS = [
  { id: 'sun', t: 'Sunny', ic: 'sun' }, { id: 'ok', t: 'Calm', ic: 'cloud-sun' }, { id: 'tear', t: 'Tearful', ic: 'drop' }, { id: 'sick', t: 'Not well', ic: 'thermometer' },
];

// Foods for the plate game. g: half veg and fruit, quarter grain, quarter protein.
export const PLATE = [
  { id: 'rice', t: 'Brown rice', g: 'grain' }, { id: 'noodles', t: 'Noodles', g: 'grain' }, { id: 'bread', t: 'Brown bread', g: 'grain' }, { id: 'potato', t: 'Sweet potato', g: 'grain' },
  { id: 'fish', t: 'Fish', g: 'meat' }, { id: 'egg', t: 'Egg', g: 'meat' }, { id: 'tofu', t: 'Tofu', g: 'meat' }, { id: 'chicken', t: 'Chicken', g: 'meat' },
  { id: 'broccoli', t: 'Broccoli', g: 'veg' }, { id: 'carrot', t: 'Carrot', g: 'veg' }, { id: 'greens', t: 'Green leaves', g: 'veg' }, { id: 'tomato', t: 'Tomato', g: 'veg' },
  { id: 'papaya', t: 'Papaya', g: 'veg' }, { id: 'banana', t: 'Banana', g: 'veg' }, { id: 'orange', t: 'Orange', g: 'veg' },
];

// Myanmar tradition: the weekday of birth has its own animal.
export const BORN = ['Garuda', 'tiger', 'lion', 'elephant', 'mouse', 'guinea pig', 'dragon'];

export const SOURCES = [
  'HealthHub Singapore: My Healthy Plate, active play and teeth for young children',
  'Ministry of Health Singapore: screen use guidance, January 2025',
  'KK Women’s and Children’s Hospital: fever, burns and head bumps',
  'Singapore Civil Defence Force and the Singapore first aid guidelines 2026',
  'World Health Organization: activity and sleep for children under 5',
  'Ministry of Manpower Singapore: safety at home for domestic workers',
];
