// Words that help her speak up, and small pieces of Myanmar to share with the child.
// The Burmese here was drafted for this app. Please let a native speaker read it once.

export const PHRASES = [
  {
    g: 'Asking for help', my: 'အကူအညီ တောင်းမယ်', ic: 'hand-waving', items: [
      ['Could you show me once, please? I want to do it well.', 'တစ်ခါလောက် ပြပေးပါလားရှင်။ သေသေချာချာ လုပ်ချင်လို့ပါ။'],
      ['I did not understand. Could you say it slowly, please?', 'နားမလည်လိုက်လို့ပါ။ ဖြည်းဖြည်း ပြောပေးပါရှင်။'],
      ['Which one should I do first?', 'ဘယ်ဟာကို အရင်လုပ်ရမလဲရှင်။'],
      ['This is too high for me. Can someone help, please?', 'မြင့်လွန်းလို့ မလှမ်းနိုင်ပါဘူး။ ကူညီပေးပါလားရှင်။'],
      ['I do not know this machine yet.', 'ဒီစက်ကို မသုံးတတ်သေးပါဘူးရှင်။'],
    ],
  },
  {
    g: 'When plans change', my: 'အစီအစဉ် ပြောင်းတဲ့အခါ', ic: 'calendar-check', items: [
      ['I cannot finish this today. May I do it tomorrow?', 'ဒီနေ့ မပြီးနိုင်သေးပါဘူး။ မနက်ဖြန် လုပ်လို့ ရမလားရှင်။'],
      ['I will do it after {child} sleeps.', 'ကလေး အိပ်သွားရင် လုပ်ပါမယ်ရှင်။'],
      ['Something broke. I am sorry. I want to tell you now.', 'ပစ္စည်းတစ်ခု ကွဲသွားလို့ တောင်းပန်ပါတယ်။ အခုပဲ ပြောပြချင်လို့ပါ။'],
      ['We are almost out of this. Shall I buy it?', 'ဒါလေး ကုန်တော့မယ်။ ဝယ်ရမလားရှင်။'],
    ],
  },
  {
    g: 'About {child}', my: 'ကလေးအကြောင်း', ic: 'baby', items: [
      ['{child} ate well today.', 'ကလေး ဒီနေ့ ကောင်းကောင်း စားပါတယ်ရှင်။'],
      ['{child} feels warm. I will take {hers} temperature now.', 'ကလေး ကိုယ်နွေးနေပါတယ်။ အခု အပူချိန် တိုင်းကြည့်ပါမယ်။'],
      ['{child} fell. {She} is fine now, but I want you to know.', 'ကလေး ချော်လဲသွားပါတယ်။ အဆင်ပြေပါတယ်၊ သိစေချင်လို့ပါ။'],
      ['{child} is tired. May we go home now?', 'ကလေး ပင်ပန်းနေပြီ။ အိမ်ပြန်လို့ ရမလားရှင်။'],
    ],
  },
  {
    g: 'About me', my: 'ကျွန်မအကြောင်း', ic: 'heart', items: [
      ['I do not feel well today.', 'ဒီနေ့ နေမကောင်းပါဘူးရှင်။'],
      ['May I see a doctor, please?', 'ဆရာဝန် သွားပြလို့ ရမလားရှင်။'],
      ['May I rest for twenty minutes?', 'မိနစ် ၂၀ လောက် နားလို့ ရမလားရှင်။'],
      ['May I call my family tonight?', 'ဒီည မိသားစုဆီ ဖုန်းဆက်လို့ ရမလားရှင်။'],
      ['Can we talk for five minutes when you are free?', 'အားတဲ့အချိန် ငါးမိနစ်လောက် စကားပြောလို့ ရမလားရှင်။'],
    ],
  },
  {
    g: 'Kind words', my: 'စကားကောင်း', ic: 'flower', items: [
      ['Thank you for teaching me.', 'သင်ပေးတာ ကျေးဇူးတင်ပါတယ်ရှင်။'],
      ['What would you like for dinner?', 'ညစာ ဘာစားချင်ပါသလဲရှင်။'],
      ['Have a good day at work.', 'အလုပ်မှာ အဆင်ပြေပါစေရှင်။'],
    ],
  },
];

// One word a week for the child. [Burmese, how to say it, English]
export const WORDS = [
  ['မင်္ဂလာပါ', 'min-ga-la-ba', 'hello'], ['ကျေးဇူး', 'kyay-zu', 'thank you'], ['ပန်း', 'pan', 'flower'], ['လ', 'la', 'moon'], ['နေ', 'nay', 'sun'],
  ['ရေ', 'yay', 'water'], ['ကြောင်', 'kyaung', 'cat'], ['ခွေး', 'khway', 'dog'], ['ငါး', 'nga', 'fish'], ['ဆင်', 'sin', 'elephant'],
  ['ငှက်', 'hnget', 'bird'], ['လိပ်ပြာ', 'leik-pya', 'butterfly'], ['သစ်ပင်', 'thit-pin', 'tree'], ['ကြယ်', 'kyeh', 'star'], ['မိုး', 'moe', 'rain'],
  ['အနီ', 'a-ni', 'red'], ['အဝါ', 'a-wa', 'yellow'], ['အစိမ်း', 'a-sein', 'green'], ['တစ်', 'tit', 'one'], ['နှစ်', 'hnit', 'two'], ['သုံး', 'thone', 'three'],
  ['ထမင်း', 'hta-min', 'rice'], ['ငှက်ပျောသီး', 'nga-pyaw-thee', 'banana'], ['ယုန်', 'yone', 'rabbit'], ['စာအုပ်', 'sa-oke', 'book'], ['အိမ်', 'ein', 'house'],
  ['လက်', 'let', 'hand'], ['သူငယ်ချင်း', 'tha-nge-gyin', 'friend'], ['ချစ်တယ်', 'chit-teh', 'I love you'],
];

/* ---------- sleep: kind words by how long she slept ---------- */

export function sleepWords(min, { nights = 0, avg = 0 } = {}) {
  if (min >= 420) {
    return {
      k: 'good', t: min >= 540 ? 'A long, deep rest' : 'Well rested', my: 'အိပ်ရေးဝတယ်',
      d: 'Your body had time to repair. Today your hands are quick and your mind is patient.',
      tips: [['Keep the same bedtime tonight', 'moon-stars'], ['Morning light helps your body clock', 'sun']],
    };
  }
  if (min >= 360) {
    return {
      k: 'ok', t: 'A little short', my: 'နည်းနည်း လိုသေးတယ်',
      d: 'You can still have a good day. Most adults feel best with 7 hours or more.',
      tips: [['Rest when the little one naps', 'tea-bag'], ['Try 30 minutes earlier tonight', 'moon-stars'], ['Coffee before lunch, not after', 'coffee']],
    };
  }
  if (min >= 300) {
    return {
      k: 'low', t: 'A short night', my: 'အိပ်ရေးနည်းတယ်',
      d: 'After a short night we react more slowly and small mistakes come easily. Be gentle with yourself today.',
      tips: [['Take extra care with hot oil, the iron and roads', 'fire'], ['Do the heavy jobs another day', 'scales'], ['Lie down for 20 minutes after lunch', 'bed']],
      lighter: true,
    };
  }
  return {
    k: 'low', t: 'A very short night', my: 'ဒီနေ့ နားပါဦး',
    d: 'Please do only what matters most. It is good to tell the family: they would want to know.',
    tips: [['Keep meals and child care, move the rest', 'scales'], ['Ask someone to help with hot cooking', 'cooking-pot'], ['Lie down when the little one naps', 'bed']],
    lighter: true, tell: 'I slept only a little last night. I am fine, but I will go slowly today.',
  };
}

export const SLEEP_WHY = [
  { t: 'For your body', d: 'Sleep helps your body fight colds and repair sore muscles.', ic: 'heart' },
  { t: 'For your mood', d: 'After good sleep it is easier to be patient, with a child and with yourself.', ic: 'smiley' },
  { t: 'For safe hands', d: 'With too little sleep we react more slowly. Knives, hot oil and roads need a clear mind.', ic: 'hand-palm' },
  { t: 'It adds up', d: 'Losing one or two hours for many nights can feel like a whole night without sleep.', ic: 'hourglass-medium' },
];

// What keeps her awake? She chooses. Sharing it is up to her.
export const AWAKE = [
  { id: 'late', t: 'Work ends late', ic: 'clock', tip: 'This is good to talk about. Maybe one evening job can move to the morning.', say: 'My work often ends late and I sleep short. Could we move one evening job to the morning?' },
  { id: 'phone', t: 'My phone', ic: 'device-mobile', tip: 'Put the phone to charge away from your bed. Yangon is 1 hour 30 minutes behind, so call home a little earlier.' },
  { id: 'home', t: 'I miss home', ic: 'airplane-tilt', tip: 'It means you love them. A short call before 9:30 pm can help you sleep. You are not alone here.', say: 'I feel homesick these days. May I call my family a bit longer this week?' },
  { id: 'child', t: 'The child wakes up', ic: 'baby', tip: 'Broken sleep is tiring. Ask to take turns, or sleep when the little one naps.', say: 'The little one woke up at night, so I slept short. May I rest during the nap today?' },
  { id: 'room', t: 'Hot, noisy or bright', ic: 'fan', tip: 'A fan, a dark cloth or a softer pillow can change a lot. Ask, it is a small thing.', say: 'It is hot and noisy at night. Could I have a fan or a curtain, please?' },
  { id: 'worry', t: 'I worry', ic: 'chat-circle-text', tip: 'Write the worry down, then close the page. If it stays for many days, talk to someone you trust or call one of the helplines in Me.' },
];

/* ---------- good to know, and who to call ---------- */

export const RIGHTS = [
  { t: 'One rest day each week', d: 'Agree the day with the family. At least one rest day in each month must be a real day off. It cannot be changed for money.', ic: 'calendar-star' },
  { t: 'If you work on a rest day', d: 'Only if you agree. You get another rest day in the same month, or at least one extra day’s pay.', ic: 'hand-coins' },
  { t: 'Salary every month', d: 'Not later than 7 days after the end of the month you worked. Keep the record together.', ic: 'money' },
  { t: 'Medical check every 6 months', d: 'Your employer pays for it.', ic: 'heartbeat' },
  { t: 'Enough sleep and three meals a day', d: 'You need both to stay well. Say so if something is missing.', ic: 'bed' },
  { t: 'Your passport and work permit card', d: 'They are yours. Keep them with you.', ic: 'identification-card' },
  { t: 'House work only, at the registered home', d: 'Not in a shop, an office or another family’s house.', ic: 'house-line' },
  { t: 'Windows', d: 'Clean the outside only if the grilles are locked and an adult from the family stands with you. Never stand on a chair near a window.', ic: 'frame-corners' },
];

export const HELP = [
  { t: 'Ambulance and fire', n: '995', ic: 'ambulance', big: true },
  { t: 'Police', n: '999', ic: 'siren', big: true },
  { t: 'Ministry of Manpower, for domestic workers', n: '1800 339 5505', d: 'Monday to Friday, 8:30 am to 5:30 pm', ic: 'identification-card' },
  { t: 'Centre for Domestic Employees', n: '1800 2255 233', d: '24 hours', ic: 'phone-call' },
  { t: 'FAST helpline', n: '1800 339 4357', d: '24 hours', ic: 'phone-call' },
  { t: 'HOME', n: '+65 9787 3122', d: 'Help for migrant workers', ic: 'hand-heart' },
  { t: 'Embassy of Myanmar', n: '+65 6735 0209', d: '15 St Martin’s Drive', ic: 'map-pin' },
];

// MOM prints its own handy guide in both languages.
export const MOM_GUIDE = 'https://www.mom.gov.sg/-/media/mom/documents/publications/guides/mdw-handy-guide-english-burmese.pdf';

// What the family sees. The same list is shown on both sides.
export const SHARED = {
  // title, what she reads, what the family reads
  yes: [
    ['Jobs', 'done, moved, and the reason you wrote', 'done, moved, and the reason she wrote'],
    ['Messages', 'notes you send, shopping, the evening message', 'notes she sends, shopping, the evening message'],
    ['Sleep times', 'bedtime, wake-up and hours', 'bedtime, wake-up and hours'],
    ['Tea talk', 'the weekly talk, both sides', 'the weekly talk, both sides'],
    ['{child}’s day', 'water, outside time, books, mood', 'water, outside time, books, mood'],
  ],
  no: [
    ['Private page', 'your savings and your own notes', 'her savings and her own notes'],
    ['Places', 'this app never uses location', 'this app never uses location'],
    ['Phone', 'calls, photos, other apps', 'calls, photos, other apps'],
    ['What keeps you awake', 'unless you press Send', 'she decides if she tells you', 'What keeps her awake'],
  ],
};

export const TEA = [
  { id: 'cook', t: 'Cooking', ic: 'bowl-steam' },
  { id: 'clean', t: 'Cleaning', ic: 'broom' },
  { id: 'wash', t: 'Laundry', ic: 't-shirt' },
  { id: 'child', t: 'Child care', ic: 'baby' },
  { id: 'talk', t: 'Telling us things', ic: 'chats-circle' },
];
export const TEA_HER = [
  { id: 'clear', t: 'I know what to do each day', ic: 'list-checks' },
  { id: 'rest', t: 'I have enough rest', ic: 'moon' },
  { id: 'home', t: 'I feel at home here', ic: 'house-line' },
];
export const STARS = ['', 'Still learning', 'Getting there', 'Good', 'Very good', 'Excellent'];
