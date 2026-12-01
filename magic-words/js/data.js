/* Rainbow Rose — the eight big ideas. Each is played first and only named at the end:
   `done` is what the narrator says once the child has done the thing herself. */
const ASSET = 'assets/';

const WORDS = [
  {
    id: 'neuro', word: 'Neuroplasticity', host: 'bunny', hostName: 'Bunny', color: '#8b5cf6', bg: 'garden',
    done: 'You practised, and it got easier! That is neuroplasticity.',
    meaning: 'The more I practise, the easier it gets.',
    quiz: { q: 'Bunny cannot skip yet. What helps?', good: ['🔁', 'Practise again.'], bad: ['🏳️', 'Give up.'], why: 'Practise again! Every try makes the brain path stronger.' },
    grown: 'The brain rewires itself with practice. The star path wobbles and is hard the first time; each repeat makes it steadier and Bunny faster, until one tap does it. A new path starts wobbly again.',
    ask: 'What was hard at first and is easy for you now?'
  },
  {
    id: 'fin', word: 'Financial Education', host: 'piggy', hostName: 'Piggy', color: '#ff9f1c', bg: 'shop',
    done: 'You earned, you saved, and you got the scooter! That is financial education.',
    meaning: 'I earn coins, and I choose: spend now, or save for something big.',
    quiz: { q: 'Piggy wants a bike. What helps?', good: ['💰', 'Save coins.'], bad: ['🍭', 'Spend it all on candy.'], why: 'Save coins! Little by little, they become the bike.' },
    grown: 'She earns coins by doing a job, then decides coin by coin: candy now (gone in a second) or the jar (one step closer to the scooter). Spending is allowed; it just takes more days to reach the goal.',
    ask: 'What would you like to save up for?'
  },
  {
    id: 'decide', word: 'Decision-Making', host: 'princess', hostName: 'Princess', color: '#ff4f9a', bg: 'palace',
    done: 'You stopped, you thought ahead, and then you chose. That is decision-making.',
    meaning: 'I stop, I think what would happen, and then I choose.',
    quiz: { q: 'Two paths in the forest! What does Princess do first?', good: ['🤔', 'Stop and think.'], bad: ['🏃', 'Run without looking.'], why: 'Stop and think! Then choose the good path.' },
    grown: 'Tapping an option first shows what would happen (thinking ahead); tapping it again chooses it. A poor choice plays out its consequence and she simply chooses again.',
    ask: 'What did you choose today? What would have happened with the other one?'
  },
  {
    id: 'pro', word: 'Procrastination', host: 'mermaid', hostName: 'Mermaid', color: '#14b8c4', bg: 'sea',
    done: 'You did it now, so there was time to play! Saying later, later, is called procrastination.',
    meaning: 'Later makes the job bigger. I do it now, then I play.',
    quiz: { q: 'Toys on the floor, and play time is soon. What is best?', good: ['⭐', 'Tidy now.'], bad: ['😴', 'Later, later.'], why: 'Tidy now! Then all the play time is yours.' },
    grown: 'The mess grows for as long as she waits, and "later" makes it bigger still. A job that looks too big shrinks once she starts with one piece. Playtime comes after, with nothing hanging over it.',
    ask: 'What can we do right now so there is more time to play?'
  },
  {
    id: 'bias', word: 'Cognitive Bias', host: 'kitty', hostName: 'Kitty', color: '#38b6ff', bg: 'party',
    done: 'You looked closely, so your brain was not tricked. Brain tricks are called cognitive bias.',
    meaning: 'My brain guesses too fast. So I look and count before I decide.',
    quiz: { q: 'A huge box and a tiny box. How do we know which has more?', good: ['🔍', 'Look inside.'], bad: ['🙈', 'Just guess.'], why: 'Look inside! Big does not always mean more.' },
    grown: 'Mental shortcuts mislead: the big box has one sweet, the long row has fewer balloons. She guesses, gets surprised, then learns the fix: peek and count before deciding.',
    ask: 'Does the biggest present always have the best thing inside?'
  },
  {
    id: 'meta', word: 'Metacognition', host: 'carousel', hostName: 'Carousel', color: '#7c3aed', bg: 'dream',
    done: 'You checked your own thinking, and picked what helps you. That is metacognition.',
    meaning: 'I ask myself: do I know it, or do I need another look?',
    quiz: { q: 'You are not sure you remember. What helps?', good: ['👀', 'Look again.'], bad: ['🤷', 'Pretend you know.'], why: 'Look again! Knowing what you do not know is clever.' },
    grown: 'A memory game with two self-checks: before playing she says whether she knows where the cards are or needs another look, and afterwards whether it was easy or tricky, which changes the next round.',
    ask: 'How did you know you needed another look?'
  },
  {
    id: 'geo', word: 'Geopolitics', host: 'castle', hostName: 'Castle', color: '#22c58b', bg: 'ocean',
    done: 'The kingdoms traded, shared fairly, and built together. That is geopolitics.',
    meaning: 'Countries trade, share fairly, and do big things together.',
    quiz: { q: 'One kingdom has no food. What should the others do?', good: ['🤝', 'Share and trade.'], bad: ['⚔️', 'Fight.'], why: 'Share and trade! Then everyone has enough.' },
    grown: 'Three kingdoms each have something the others lack, so they trade. Then they must split gems fairly (an unfair split makes someone sad and is redone), and finally rebuild a bridge none could fix alone.',
    ask: 'What could we share with our neighbours?'
  },
  {
    id: 'epi', word: 'Epigenetics', host: 'rose', hostName: 'Rainbow Rose', color: '#f43f5e', bg: 'glass',
    done: 'Same seeds, different care! Good things switch your helpers on. That is epigenetics.',
    meaning: 'Good food, sleep, play and love switch on tiny helpers inside me.',
    quiz: { q: 'What switches on the tiny helpers inside you?', good: ['🥦', 'Good food and sleep.'], bad: ['📺', 'Screens all night.'], why: 'Good food and sleep! They switch your helpers on.' },
    grown: 'Twin roses from the same seed: only the one given sun, water and love blooms. Bad things flip a switch back off, good things flip it on again. Then the same switches appear on a girl.',
    ask: 'What good things did your body get today?'
  }
];
