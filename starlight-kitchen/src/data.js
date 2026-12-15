/* Starlight Kitchen: who lives in town, what is in the pantry, what can be cooked, what can be won, and every word
   on screen in both languages. Spoken lines live in lines.json (the voice tool reads the same file). */

export const FRIENDS = [
  { id: 'bunny',    en: 'Bunny',    zh: '小兔',   likes: ['soup', 'smoothie', 'stew'] },
  { id: 'monkey',   en: 'Monkey',   zh: '小猴',   likes: ['smoothie', 'pancakes', 'fruitSalad'] },
  { id: 'pig',      en: 'Piggy',    zh: '小猪',   likes: ['pizza', 'soup', 'toast'] },
  { id: 'panda',    en: 'Panda',    zh: '熊猫',   likes: ['rice', 'noodles', 'mushroomRice'] },
  { id: 'cat',      en: 'Kitty',    zh: '小猫',   likes: ['noodles', 'pizza', 'tomatoNoodles'] },
  { id: 'bear',     en: 'Bear',     zh: '小熊',   likes: ['pancakes', 'rice', 'cornSoup'] },
  { id: 'fox',      en: 'Fox',      zh: '小狐狸', likes: ['stew', 'pizza', 'noodles'] },
  { id: 'frog',     en: 'Froggy',   zh: '小青蛙', likes: ['cornSoup', 'soup', 'rice'] },
  { id: 'penguin',  en: 'Penguin',  zh: '小企鹅', likes: ['fruitSalad', 'smoothie', 'noodles'] },
  { id: 'puppy',    en: 'Puppy',    zh: '小狗',   likes: ['toast', 'rice', 'pizza'] },
  { id: 'elephant', en: 'Ellie',    zh: '小象',   likes: ['mushroomRice', 'pancakes', 'soup'] },
  { id: 'unicorn',  en: 'Unicorn',  zh: '独角兽', likes: ['tomatoNoodles', 'smoothie', 'pancakes'] },
];

export const FOODS = {
  carrot: { en: 'Carrot', zh: '胡萝卜', c: 0xff8a2a }, tomato: { en: 'Tomato', zh: '番茄', c: 0xe9413a },
  banana: { en: 'Banana', zh: '香蕉', c: 0xffe066 }, strawberry: { en: 'Strawberry', zh: '草莓', c: 0xff4f6d },
  milk: { en: 'Milk', zh: '牛奶', c: 0xfdf6ea }, bread: { en: 'Bread', zh: '面包', c: 0xe0a85a },
  cheese: { en: 'Cheese', zh: '奶酪', c: 0xffc93c }, rice: { en: 'Rice', zh: '米饭', c: 0xf7f1e3 },
  egg: { en: 'Egg', zh: '鸡蛋', c: 0xffd24a }, corn: { en: 'Corn', zh: '玉米', c: 0xffd23f },
  noodles: { en: 'Noodles', zh: '面条', c: 0xf5d590 }, fish: { en: 'Fish', zh: '鱼', c: 0x6fb7e8 },
  mushroom: { en: 'Mushroom', zh: '蘑菇', c: 0xc99a6b }, honey: { en: 'Honey', zh: '蜂蜜', c: 0xf5a623 },
  salt: { en: 'Salt', zh: '盐', c: 0xffffff }, herb: { en: 'Herbs', zh: '香草', c: 0x58b947 },
  lemon: { en: 'Lemon', zh: '柠檬', c: 0xffe14d }, ice: { en: 'Ice', zh: '冰块', c: 0xbfeaff },
  cherry: { en: 'Cherry', zh: '樱桃', c: 0xd91e36 },
  sock: { en: 'Sock', zh: '袜子', c: 0x7a8cff }, duck: { en: 'Rubber duck', zh: '小鸭子', c: 0xffd23f },
};
export const PANTRY = ['carrot', 'tomato', 'banana', 'strawberry', 'milk', 'bread', 'cheese', 'rice', 'egg', 'corn', 'noodles', 'fish', 'mushroom', 'honey'];
export const TOPPINGS = ['salt', 'herb', 'lemon', 'ice', 'cherry'];
export const SILLY = ['sock', 'duck'];

/* needs: what goes in the pot.  fix: toppings that suit the dish (one of them will be "what is missing").
   soup: the colour in the pot.  tune: which nursery tune plays while stirring.  kind: how the pot cooks it. */
export const DISHES = [
  { id: 'soup',          en: 'Carrot soup',       zh: '胡萝卜汤',   needs: ['carrot', 'tomato'],              fix: ['salt', 'herb'],    soup: 0xf08a3c, tune: 'twinkle' },
  { id: 'smoothie',      en: 'Fruit smoothie',    zh: '水果奶昔',   needs: ['banana', 'strawberry', 'milk'],  fix: ['ice', 'cherry'],   soup: 0xffa3c0, tune: 'mary' },
  { id: 'pizza',         en: 'Pizza',             zh: '披萨',       needs: ['bread', 'tomato', 'cheese'],     fix: ['herb', 'salt'],    soup: 0xf2a14a, tune: 'macdonald' },
  { id: 'rice',          en: 'Egg fried rice',    zh: '蛋炒饭',     needs: ['rice', 'egg', 'corn'],           fix: ['salt', 'herb'],    soup: 0xf6e2a0, tune: 'row' },
  { id: 'noodles',       en: 'Fish noodles',      zh: '鱼汤面',     needs: ['noodles', 'fish', 'mushroom'],   fix: ['lemon', 'herb'],   soup: 0xeed9a4, tune: 'london' },
  { id: 'pancakes',      en: 'Honey pancakes',    zh: '蜂蜜松饼',   needs: ['egg', 'milk', 'honey'],          fix: ['cherry', 'lemon'], soup: 0xf7d489, tune: 'frere' },
  { id: 'stew',          en: 'Veggie stew',       zh: '蔬菜炖锅',   needs: ['carrot', 'corn', 'mushroom'],    fix: ['herb', 'salt'],    soup: 0xd98a3d, tune: 'spider' },
  { id: 'cornSoup',      en: 'Corn soup',         zh: '玉米浓汤',   needs: ['corn', 'milk', 'egg'],           fix: ['salt', 'herb'],    soup: 0xffe08a, tune: 'ode' },
  { id: 'fruitSalad',    en: 'Fruit salad',       zh: '水果沙拉',   needs: ['strawberry', 'banana', 'honey'], fix: ['lemon', 'cherry'], soup: 0xffb0a8, tune: 'bingo' },
  { id: 'toast',         en: 'Cheese toast',      zh: '奶酪吐司',   needs: ['bread', 'cheese', 'egg'],        fix: ['salt', 'herb'],    soup: 0xf3c56a, tune: 'muffin' },
  { id: 'mushroomRice',  en: 'Mushroom rice',     zh: '蘑菇饭',     needs: ['rice', 'mushroom', 'cheese'],    fix: ['herb', 'salt'],    soup: 0xe9d6b0, tune: 'hot' },
  { id: 'tomatoNoodles', en: 'Tomato noodles',    zh: '番茄鸡蛋面', needs: ['noodles', 'tomato', 'egg'],      fix: ['herb', 'lemon'],   soup: 0xf07a52, tune: 'yankee' },
];
export const dishById = id => DISHES.find(d => d.id === id);
export const friendById = id => FRIENDS.find(f => f.id === id);

export const START_FRIENDS = ['bunny', 'monkey', 'pig', 'panda', 'cat', 'bear'];
export const START_DISHES = ['soup', 'smoothie', 'pizza', 'rice', 'noodles', 'pancakes'];
/* what the treasure chests hold, in order: a new friend, then the dish that friend loves */
export const CHESTS = [
  ['friend', 'fox'], ['dish', 'stew'], ['friend', 'frog'], ['dish', 'cornSoup'], ['friend', 'penguin'], ['dish', 'fruitSalad'],
  ['friend', 'puppy'], ['dish', 'toast'], ['friend', 'elephant'], ['dish', 'mushroomRice'], ['friend', 'unicorn'], ['dish', 'tomatoNoodles'],
];
export const JAR = 6;                    // stars that fill the jar (two dishes)
export const TOWN = 24;                  // lights in the town

export const HATS = [
  { id: 'chef', en: 'Chef hat', zh: '厨师帽' }, { id: 'party', en: 'Party hat', zh: '派对帽' }, { id: 'crown', en: 'Crown', zh: '皇冠' },
  { id: 'flower', en: 'Flower', zh: '小花' }, { id: 'propeller', en: 'Propeller cap', zh: '竹蜻蜓帽' }, { id: 'wizard', en: 'Wizard hat', zh: '魔法帽' },
  { id: 'bunny', en: 'Bunny ears', zh: '兔耳朵' }, { id: 'star', en: 'Star boppers', zh: '星星发箍' },
];
export const POTS = [
  { id: 'red', en: 'Red pot', zh: '红锅', c: 0xe5483f }, { id: 'blue', en: 'Blue pot', zh: '蓝锅', c: 0x3f7fe5 }, { id: 'mint', en: 'Mint pot', zh: '薄荷锅', c: 0x3fc9a3 },
  { id: 'yellow', en: 'Sunny pot', zh: '太阳锅', c: 0xf5b822 }, { id: 'pink', en: 'Pink pot', zh: '粉红锅', c: 0xf067a6 }, { id: 'purple', en: 'Purple pot', zh: '紫色锅', c: 0x8a5cf0 },
];
export const TOYS = [
  { id: 'duck', en: 'Rubber duck', zh: '小黄鸭' }, { id: 'cactus', en: 'Cactus', zh: '仙人掌' }, { id: 'rocket', en: 'Rocket', zh: '小火箭' },
  { id: 'snowglobe', en: 'Snow globe', zh: '雪花球' }, { id: 'teapot', en: 'Teapot', zh: '茶壶' }, { id: 'fishbowl', en: 'Goldfish', zh: '小金鱼' },
  { id: 'cupcake', en: 'Cupcake', zh: '纸杯蛋糕' }, { id: 'rainbow', en: 'Rainbow', zh: '彩虹' }, { id: 'car', en: 'Toy car', zh: '小汽车' },
  { id: 'starlamp', en: 'Star lamp', zh: '星星灯' }, { id: 'dino', en: 'Dinosaur', zh: '小恐龙' }, { id: 'balloon', en: 'Balloon', zh: '气球' },
];
/* presents, in the order they are found: a mix so that every few dishes bring a different kind of surprise */
export const GIFTS = [
  ['toy', 'duck'], ['hat', 'party'], ['pot', 'blue'], ['toy', 'rocket'], ['hat', 'crown'], ['toy', 'cupcake'], ['pot', 'mint'], ['toy', 'dino'],
  ['hat', 'flower'], ['toy', 'fishbowl'], ['pot', 'yellow'], ['toy', 'rainbow'], ['hat', 'propeller'], ['toy', 'car'], ['toy', 'cactus'], ['pot', 'pink'],
  ['hat', 'wizard'], ['toy', 'snowglobe'], ['toy', 'teapot'], ['hat', 'bunny'], ['pot', 'purple'], ['toy', 'starlamp'], ['hat', 'star'], ['toy', 'balloon'],
];

/* nursery tunes for the stirring game (all traditional, public domain); notes are steps of a major scale, 0 = do */
export const TUNES = {
  twinkle:   [0, 0, 4, 4, 5, 5, 4, -1, 3, 3, 2, 2, 1, 1, 0, -1],
  mary:      [2, 1, 0, 1, 2, 2, 2, -1, 1, 1, 1, -1, 2, 4, 4, -1],
  macdonald: [3, 3, 3, 0, 1, 1, 0, -1, 5, 5, 4, 4, 3, -1],
  row:       [0, 0, 0, 1, 2, -1, 2, 1, 2, 3, 4, -1],
  london:    [4, 5, 4, 3, 2, 3, 4, -1, 1, 2, 3, -1, 2, 3, 4, -1],
  frere:     [0, 1, 2, 0, 0, 1, 2, 0, 2, 3, 4, -1, 2, 3, 4, -1],
  spider:    [0, 0, 0, 1, 2, 2, 2, 1, 0, 1, 2, 0, -1],
  ode:       [2, 2, 3, 4, 4, 3, 2, 1, 0, 0, 1, 2, 2, 1, 1, -1],
  bingo:     [0, 3, 3, 0, 0, 1, 1, 0, 0, 3, 3, 4, 4, 5, 3, -1],
  muffin:    [0, 3, 3, 4, 5, 3, 3, 2, 1, 4, 4, 3, 2, 0, -1],
  hot:       [2, 1, 0, -1, 2, 1, 0, -1, 0, 0, 0, 0, 1, 1, 1, 1, 2, 1, 0, -1],
  yankee:    [0, 0, 1, 2, 0, 2, 1, -1, 0, 0, 1, 2, 0, -1],
};

export const STEPS = ['ask', 'pick', 'stir', 'taste', 'share'];

export const TXT = {
  en: {
    title: 'Starlight Kitchen', sub: 'Cook with Bobo for hungry friends', play: 'Play', loading: 'Getting the kitchen ready…', level: 'Chef level',
    tapStart: 'Tap to start', book: 'My book', next: 'Next friend', again: 'Play more', home: 'Home',
    steps: { ask: 'Ask', pick: 'Pick', stir: 'Stir', taste: 'Taste', share: 'Share' },
    yes: 'Yes', no: 'No', peek: 'Peek',
    tabFriends: 'Friends', tabDishes: 'Recipes', tabThings: 'Treasures', hats: 'Hats for Bobo', pots: 'Pots', toys: 'Windowsill toys', locked: 'A surprise',
    newFriend: 'A new friend!', newDish: 'A new recipe!', newHat: 'A new hat for Bobo!', newPot: 'A new pot!', newToy: 'A new toy!', bonus: 'A golden star!',
    daily: 'The moon left you 3 stars!', sleepyTitle: 'The kitchen is sleepy', sleepy: 'See you tomorrow, little chef!', grownHold: 'Grown-ups: hold to keep playing',
    gradTitle: 'Star Chef!', grad: 'The whole town is shining.',
    noGl: 'This game needs 3D graphics (WebGL), and this browser or device has it switched off.', noGl2: 'Try another browser, or turn on hardware acceleration.',
    gone: 'The picture went away.', gone2: 'Please close the game and open it again.',
    rotate: 'Tip: turn the screen sideways for a bigger kitchen',
    gButton: 'Grown-ups', gHold: 'Hold for grown-ups', gTitle: 'For grown-ups', gClose: 'Close',
    gIntro: 'Every dish follows the same five steps. They are the thinking loop from the AI-academy infographic, shrunk to a four-year-old\'s size: start from a real need, build from parts, work with a helper but keep your own judgment, test, then share widely.',
    gPlay: 'In the game', gIdea: 'The idea',
    gRows: [
      ['Your child taps the hungry friend to hear the wish. Sometimes Bobo guesses first, and guesses wrong.', 'Start from a real need. Ask the person; do not assume. Defining the problem is the scarce skill.'],
      ['Match the food to the recipe card. The same fourteen foods come back in twelve different dishes.', 'Break a problem into parts. Skills are blocks you can recombine.'],
      ['Bobo the robot offers an ingredient and your child decides: yes or no. Then your child stirs while Bobo heats.', 'Work with an AI helper, and check its work. Judgment matters more than the tool.'],
      ['One friend tastes first. Something is missing, so add it and taste again.', 'Test with one real user before you scale. Feedback beats guessing.'],
      ['Bobo remembers the recipe and makes plates for everyone, then for the town. A window lights up.', 'Automate, then amplify. One good result becomes many.'],
    ],
    gTalkTitle: 'Talk about it afterwards',
    gTalk: ['What did our friend want? How did we find out?', 'Was Bobo right every time? How did you know?', 'What was missing after the first taste?', 'Who helped us cook for everyone?'],
    gSettings: 'Settings', gLang: 'Language', gVoice: 'Voices', gMusic: 'Music', gCaptions: 'Words on screen', gLimit: 'Bedtime reminder', gLimitOff: 'Off', gMin: 'min',
    gLimitNote: 'After this much play, the kitchen "gets sleepy" at the end of a dish and says goodnight. No streaks, no timers, nothing is lost by stopping.',
    gQuality: 'Graphics', gAuto: 'Auto', gLow: 'Simple', gHigh: 'Best',
    on: 'On', off: 'Off', gReset: 'Start over', gResetAsk: 'Erase all stars, friends and presents?', gResetYes: 'Yes, erase', gResetNo: 'Keep them',
    gProgress: 'Progress so far', gDishes: 'dishes cooked', gCredits: 'Credits',
    credits: 'Music: "Carefree" and "Life of Riley" by Kevin MacLeod (incompetech.com), licensed under Creative Commons: By Attribution 4.0 (creativecommons.org/licenses/by/4.0). Wood and fabric surface scans: Poly Haven (CC0). Lettering: Fredoka (SIL Open Font License). Voices: synthetic speech made with Kokoro-82M (Apache-2.0), not recordings of people. 3D engine: three.js (MIT).',
    gShare: 'Share this game',
  },
  zh: {
    title: '星光厨房', sub: '和波波一起，为饿肚子的朋友做饭', play: '开始', loading: '厨房正在准备…', level: '厨师等级',
    tapStart: '点一下开始', book: '我的小书', next: '下一位朋友', again: '再玩一会儿', home: '回家',
    steps: { ask: '问', pick: '选', stir: '搅', taste: '尝', share: '分' },
    yes: '对', no: '不对', peek: '看一眼',
    tabFriends: '朋友', tabDishes: '菜谱', tabThings: '宝贝', hats: '波波的帽子', pots: '锅', toys: '窗台玩具', locked: '惊喜',
    newFriend: '新朋友来了！', newDish: '新菜谱！', newHat: '波波的新帽子！', newPot: '一口新锅！', newToy: '新玩具！', bonus: '一颗金色的星星！',
    daily: '月亮送给你 3 颗星星！', sleepyTitle: '厨房困了', sleepy: '明天见，小厨师！', grownHold: '家长：按住可以继续玩',
    gradTitle: '星星大厨！', grad: '整座小城都亮了。',
    noGl: '这个游戏需要 3D 图形（WebGL），但这个浏览器或设备把它关掉了。', noGl2: '换一个浏览器，或者打开硬件加速试试。',
    gone: '画面不见了。', gone2: '请关掉游戏，再重新打开。',
    rotate: '小提示：把屏幕横过来，厨房更大',
    gButton: '家长', gHold: '家长请按住', gTitle: '给爸爸妈妈', gClose: '关闭',
    gIntro: '每道菜都走同样的五步。这五步来自那张“AI 学府”信息图里的思考闭环，缩成了四岁孩子的大小：从真实需求出发，用模块搭建，和帮手协作但保留自己的判断，先验证，再大范围分享。',
    gPlay: '游戏里', gIdea: '背后的想法',
    gRows: [
      ['孩子点一点饿肚子的朋友，听听它想吃什么。有时候波波会抢先猜，而且猜错。', '从真实需求出发。去问，而不是去猜。真正稀缺的是定义问题的能力。'],
      ['照着菜谱卡找食材。同样的十四种食材，会出现在十二道不同的菜里。', '把问题拆成小块。能力是可以重组的模块。'],
      ['机器人波波递来一样食材，由孩子决定：对，还是不对。然后孩子搅拌，波波加热。', '和 AI 帮手一起工作，也要检查它做的事。判断力比工具更重要。'],
      ['先让一位朋友尝一口。少了点什么，就加上再尝。', '先用一个真实用户验证，再去放大。反馈胜过猜测。'],
      ['波波记住了菜谱，给每位朋友做一份，再送给全城。一扇窗亮了起来。', '先自动化，再放大。一个好结果变成很多个。'],
    ],
    gTalkTitle: '玩完可以聊一聊',
    gTalk: ['朋友想吃什么？我们是怎么知道的？', '波波每次都说对了吗？你是怎么知道的？', '第一次尝的时候，还少了什么？', '是谁帮我们给大家做饭的？'],
    gSettings: '设置', gLang: '语言', gVoice: '配音', gMusic: '音乐', gCaptions: '屏幕文字', gLimit: '睡觉提醒', gLimitOff: '关', gMin: '分钟',
    gLimitNote: '玩够这么久以后，做完一道菜厨房会“困了”，和孩子说晚安。没有连续签到，没有倒计时，停下来不会失去任何东西。',
    gQuality: '画质', gAuto: '自动', gLow: '简洁', gHigh: '最佳',
    on: '开', off: '关', gReset: '重新开始', gResetAsk: '清除所有星星、朋友和礼物吗？', gResetYes: '是的，清除', gResetNo: '留着',
    gProgress: '目前的进度', gDishes: '道菜已完成', gCredits: '致谢',
    credits: '音乐：Kevin MacLeod（incompetech.com）的 “Carefree” 和 “Life of Riley”，以知识共享署名 4.0 协议授权（creativecommons.org/licenses/by/4.0）。木纹与布料表面扫描：Poly Haven（CC0）。字体：Fredoka（SIL 开放字体许可）。配音：使用 Kokoro-82M（Apache-2.0）合成的语音，并非真人录音。 3D 引擎：three.js（MIT）。',
    gShare: '分享这个游戏',
  },
};
