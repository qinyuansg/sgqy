/* Rainbow Rose — the eight magic words and everything said about them. */
const ASSET = 'assets/';

const WORDS = [
  {
    id: 'neuro', word: 'Neuroplasticity',
    syl: ['Neu', 'ro', 'plas', 'ti', 'ci', 'ty'], say: ['new', 'row', 'plass', 'tih', 'sih', 'tee'],
    host: 'bunny', hostName: 'Bunny', color: '#8b5cf6', bg: 'garden',
    intro: 'Bunny wants the carrot, but she does not know the way yet. Let us practice!',
    meaning: 'My brain grows stronger every time I practice.',
    clue: 'Who practiced hopping on the star path?',
    grown: 'The brain rewires itself with practice. Each repeat of the star path made it thicker and Bunny faster.',
    ask: 'What is something that was hard at first and is easy now?'
  },
  {
    id: 'fin', word: 'Financial Education',
    syl: ['Fi', 'nan', 'cial', '', 'Ed', 'u', 'ca', 'tion'], say: ['fye', 'nan', 'shul', '', 'edge', 'you', 'kay', 'shun'],
    host: 'piggy', hostName: 'Piggy', color: '#ff9f1c', bg: 'shop',
    intro: 'Piggy is going to the balloon shop. Let us learn about money!',
    meaning: 'Learning how to earn, save and spend money.',
    clue: 'Who saved coins and bought a balloon?',
    grown: 'Money is earned, then we choose: spend some now, save some for later. The game walks through earn, spend, save.',
    ask: 'If you had five coins, what would you save for?'
  },
  {
    id: 'decide', word: 'Decision-Making',
    syl: ['De', 'ci', 'sion', '', 'Mak', 'ing'], say: ['dih', 'sih', 'zhun', '', 'may', 'king'],
    host: 'princess', hostName: 'Princess', color: '#ff4f9a', bg: 'palace',
    intro: 'Princess has to choose. Good choosers stop, think, and then choose!',
    meaning: 'I stop, I think, and then I choose.',
    clue: 'Who had to stop, think and choose?',
    grown: 'Comparing options before acting. The traffic light models the pause: stop, think, choose.',
    ask: 'What did you choose today? What else could you have picked?'
  },
  {
    id: 'pro', word: 'Procrastination',
    syl: ['Pro', 'cras', 'ti', 'na', 'tion'], say: ['pro', 'crass', 'tih', 'nay', 'shun'],
    host: 'mermaid', hostName: 'Mermaid', color: '#14b8c4', bg: 'sea',
    intro: 'Mermaid has a messy room, and she keeps saying later, later, later.',
    meaning: 'Saying later, later, later. Let us do it now, then play!',
    clue: 'Who kept saying later, later?',
    grown: 'Putting off a task makes it feel bigger. Starting with one small piece makes it easy, and play comes after.',
    ask: 'What can we do right now so we have more time to play?'
  },
  {
    id: 'bias', word: 'Cognitive Bias',
    syl: ['Cog', 'ni', 'tive', '', 'Bi', 'as'], say: ['cog', 'nih', 'tiv', '', 'bye', 'us'],
    host: 'kitty', hostName: 'Kitty', color: '#38b6ff', bg: 'party',
    intro: 'Kitty has surprise boxes. Careful! Our brains can play tricks on us.',
    meaning: 'My brain guesses too fast and gets tricked. So I look carefully.',
    clue: 'Who had the tricky surprise boxes?',
    grown: 'Mental shortcuts can mislead us: bigger looks like more, longer looks like more. Checking beats guessing.',
    ask: 'Does the biggest present always have the best thing inside?'
  },
  {
    id: 'meta', word: 'Metacognition',
    syl: ['Met', 'a', 'cog', 'ni', 'tion'], say: ['met', 'uh', 'cog', 'nih', 'shun'],
    host: 'carousel', hostName: 'Carousel', color: '#7c3aed', bg: 'dream',
    intro: 'The Carousel is hiding our friends. Use your thinking to find them!',
    meaning: 'Thinking about my own thinking.',
    clue: 'Who played the remembering game?',
    grown: 'Noticing how you think and remember. After each round the game asks: how did you remember?',
    ask: 'How did you remember where the cards were?'
  },
  {
    id: 'geo', word: 'Geopolitics',
    syl: ['Ge', 'o', 'pol', 'i', 'tics'], say: ['jee', 'oh', 'pol', 'ih', 'ticks'],
    host: 'castle', hostName: 'Castle', color: '#22c58b', bg: 'ocean',
    intro: 'Three kingdoms live by the sea. Each one has something to share.',
    meaning: 'How countries share, trade and get along.',
    clue: 'Where did the kingdoms share and trade?',
    grown: 'Countries have different resources, so they trade and cooperate. Each kingdom needed what another one had.',
    ask: 'What could our family share with the neighbours?'
  },
  {
    id: 'epi', word: 'Epigenetics',
    syl: ['Ep', 'i', 'ge', 'net', 'ics'], say: ['ep', 'ih', 'juh', 'net', 'icks'],
    host: 'rose', hostName: 'Rainbow Rose', color: '#f43f5e', bg: 'glass',
    intro: 'The Rainbow Rose has tiny sleeping switches inside. Good things wake them up!',
    meaning: 'Good food, sleep, play and love switch on tiny helpers inside me.',
    clue: 'Who has tiny switches that good things wake up?',
    grown: 'Lifestyle and environment change which genes are switched on. Sun, water and love flipped the rose\'s switches.',
    ask: 'What good things did your body get today?'
  }
];

const CHEERS = ['Yay!', 'Great job!', 'Wonderful!', 'You did it!', 'Super!', 'Amazing!'];
