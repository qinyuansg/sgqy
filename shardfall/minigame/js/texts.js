'use strict';
/**
 * Longer texts, both languages side by side: [Simplified Chinese, English]. Show them with T.of(pair).
 * Short interface words live in i18n.js; ids, prices and rules in data.js.
 *
 * The story: a letter without a name reaches the player. It has eight folds, and every duel won opens one.
 * Two brothers parted thirty years ago and founded two houses of couriers; one wrote to the other, and the
 * letter was put into the wrong drawer. The player delivers it. Nobody is ever harmed: whoever loses a duel
 * folds into a sheet of paper and drifts home. The player may wear either house's mask and every rival wears
 * the other one, so no line may say which house a character belongs to.
 */

/** desc = what it does, lore = one line of flavour */
var WEAPONS = {
  pulsar: { desc: ['连发弩。远近都稳，容易上手。', 'Repeating crossbow. Steady at any range and easy to control.'],
    lore: ['铜齿轮转一格，出一矢。匠人说，转满一圈，正好一个日头。', 'One click of the brass gear, one dart. A full turn, the makers say, is a full day.'] },
  hornet: { desc: ['轻型连弩，射速极快。近处凶猛，远处发散。', 'Light repeating crossbow with a furious rate. Fierce up close, loose at range.'],
    lore: ['顶匣装矢，拉杆一摇，满巢的燕子都飞了出去。', 'Work the lever and the whole nest of swallows takes flight.'] },
  breaker: { desc: ['喇叭口铜铳，一发九丸。贴身难挡，远了只听个响。', 'A bronze bell of a gun, nine pellets a shot. Fearsome up close, merely loud beyond.'],
    lore: ['铸钟剩下的铜铸了它，所以它一开口就像敲钟。', 'Cast from what was left of a bell. It still speaks like one.'] },
  tricore: { desc: ['三管并排，一扣三响。稳住手，三发落在一处。', 'Three barrels, three shots to a pull. Hold it steady and all three land together.'],
    lore: ['第一响问路，第二响敲门，第三响进屋。', 'The first shot asks the way, the second knocks, the third walks in.'] },
  farsight: { desc: ['笔锋为矢，开镜远射，自动射击只在开镜时生效。正中眉心，一发定局；打空了，就只能干等。', 'A long gun with a brass scope; auto-fire works through the scope only. One hit to the mask ends it, a miss leaves you waiting.'],
    lore: ['管里灌的是墨。写错的字，收不回来。', 'It is loaded with ink. Like a written word, a shot cannot be taken back.'] },
  comet: { desc: ['纸翼火箭。起飞慢，落地响，别冲着自己脚边放。', 'A winged paper rocket. Slow off the rail, loud on arrival. Mind your own feet.'],
    lore: ['竹骨纸翅，肚子里装着一整个除夕。', 'Bamboo bones, paper wings, and a whole New Year\'s Eve in its belly.'] },
  sidekick: { desc: ['单发手弩。出手快，沉住气就准。', 'A one-hand crossbow. Quick to draw, accurate if you stay calm.'],
    lore: ['不到一尺长，藏在袖中，静静听着。', 'Less than a foot long. It sits in the sleeve and listens.'] },
  zip: { desc: ['发条针铳，一扣就是一串。射得快，空得也快。', 'Spring-wound needle pistol that fires in a buzz. Empties as fast as it sings.'],
    lore: ['上满发条能唱一个夏天，到了场上，一秒就唱完。', 'Fully wound it could sing all summer. In a duel it is done in a second.'] },
  verdict: { desc: ['单管重铳。慢，响，一锤定音。', 'A heavy single-barrel hand cannon. Slow, loud and final.'],
    lore: ['一声落下，满堂安静。', 'One knock, and the whole hall falls silent.'] },
  shiv: { desc: ['轻刀。出手快，握着它跑得也快。', 'A light paper knife. Quick to strike, and you run faster with it in hand.'],
    lore: ['拆过一万封信，没有伤过一个字。', 'It has opened ten thousand letters and never cut a word.'] },
  arcblade: { desc: ['铁骨战扇，一劈一进。开扇的瞬间能挡下飞矢。', 'A war fan with iron ribs. Slash and step in; opening it knocks darts aside.'],
    lore: ['合上是兵器，打开是一阵风。', 'Closed, it is a weapon. Open, it is weather.'] },
  quake: { desc: ['双手撞钟槌。起手慢，落地时前方的人都站不稳。', 'A two-handed bell mallet. Slow to lift; when it lands, everyone in front staggers.'],
    lore: ['它本该撞钟。钟不许响，只好撞地。', 'It was made to strike a bell. The bell was forbidden, so it strikes the ground.'] },
  frag: { desc: ['点着引线扔出去，会弹会滚，专治躲在角落的人。', 'Light it and throw. It bounces, it rolls, it clears a corner.'],
    lore: ['响过之后落一地红纸，像大年初一的早晨。', 'Afterwards the ground is red with paper, like New Year\'s morning.'] },
  stun: { desc: ['落地一响，附近的人眼花脚软。趁势跟进。', 'Rings where it lands and leaves everyone near it dazed and slow. Follow up.'],
    lore: ['声音不大，只是正好敲在心口。', 'It is not loud. It just rings exactly where your heart is.'] },
  medi: { desc: ['喝一口，慢慢恢复体力。先躲好，再喝。', 'A sip of medicinal tea. Your strength returns over a few moments, so find cover first.'],
    lore: ['奶奶的方子。苦是真苦，灵也是真灵。', 'Grandmother\'s recipe. It is truly bitter, and it truly works.'] },
  dash: { desc: ['折出一个纸影，重走你刚才两秒多的路。再点一次，与它换位。', 'Folds a paper double that replays your last 2.4 seconds. Tap again to trade places with it.'],
    lore: ['影子走过的路，你还能再走一遍。', 'The road your shadow walked is still open to you.'] }
};

/** desc = the place, tip = something true about playing there */
var COURTS = {
  court: { desc: ['雪后的隘口：石阶、钟亭，和一片湿亮的石庭。', 'A mountain pass after snow: stone steps, a bell pavilion, a court of wet slate.'],
    lore: ['钟在这里挂了三百年。这三十年，没有人敲过它。', 'The bell has hung here for three centuries. For thirty years now, nobody has tolled it.'],
    tip: ['打中大钟，整个山口都听得见。', 'Hit the great bell and the whole pass will hear it.'] },
  foundry: { desc: ['红崖下的染坊：水车、染缸，和晾在风里的长布。', 'A dye works under red cliffs: waterwheel, deep vats, long cloths in the wind.'],
    lore: ['染娘说：颜色不是染上去的，是布自己记住的。', 'The dyers say colour is not put on the cloth. The cloth remembers it.'],
    tip: ['染缸打穿了会漏，直到缸里的水降到洞口。', 'Pierce a dye vat and it leaks until the level reaches the hole.'] },
  hollow: { desc: ['月色里的梅园：石桥、月门，和一池浅水。', 'A plum orchard by moonlight: a stone bridge, a moon gate, shallow water.'],
    lore: ['园里每夜留一盏灯，没人说得清是给谁留的。', 'Every night one lantern is left burning. Nobody will say for whom.'],
    tip: ['灯笼会晃。影子动了，不一定是人。', 'Lanterns sway. A moving shadow is not always a rival.'] },
  sunken: { desc: ['沙海里最后一座驿殿，大得自有风沙。一口巨钟，半埋沙中。', 'The last relay hall, so large it has weather of its own. A bell lies half under the sand.'],
    lore: ['每天只有一刻，日光穿过石缝，照在钟上。那是从前发信的时辰。', 'For one moment each day the sun finds the slit and touches the bell. That was the hour the letters left.'],
    tip: ['站进那道光里，谁都看得见你。站在光后面，谁也看不清你。', 'Step into the blade of light and everyone sees you. Stand behind it and no one does.'] }
};

var COURIERS = {
  ibis: { desc: ['白面长喙，黑袍朱羽。一步踏稳，才走下一步。', 'White mask and long beak, charcoal robe, vermilion feathers. One sure step, then the next.'] },
  hart: { desc: ['青面金角，紫带随风。听见风声时，他已经过去了。', 'Indigo mask and gilded antlers, a violet ribbon behind. By the time you hear the wind, he has passed.'] }
};

/** Shown in the lobby and while a court is loading. */
var TIPS = [
  ['矢要飞一会儿，也会往下坠。对手离得远，就瞄高一点。', 'Darts take time to fly, and they drop. Aim a little high at long range.'],
  ['疾跑时蹲下就是滑铲。雪地滑得最远。', 'Crouch while sprinting to slide. Snow carries you furthest.'],
  ['跑向齐胸高的矮墙，会自己翻过去。', 'Run at a chest-high wall and you will climb over it.'],
  ['矢匣空了，先换副手，比装填快。', 'Out of darts? Switching to your second weapon is faster than reloading.'],
  ['命中面具，伤害更高。准星抬高一点。', 'Hits to the mask count for more. Keep your aim high.'],
  ['纸影会重走你刚才的路。想好退路，再点一次换过去。', 'Your Paper Echo walks the road you just took. Tap again to trade places with it.'],
  ['疾风扇打开的瞬间，能挡下飞来的矢。', 'For a moment after it opens, the Gale Fan stops darts in the air.'],
  ['矢会插在木头和雪里，碰到石头和铜会弹开。', 'Darts stand in wood and snow, and glance off stone and bronze.'],
  ['水里走得慢，水声还会暴露你。', 'Water slows you down, and its sound gives you away.'],
  ['金鹤每回合都会来。碰到它，或者把它打下来，就能借到鹤势。', 'A Golden Crane comes every round. Touch it, or bring it down, and its favour is yours.'],
  ['连胜越长，得到的星屑越多。', 'A winning streak earns you more Stardust.'],
  ['折火册没有截止日期，按自己的节奏来就好。', 'The Foldfire Book never expires. Take your time.']
];

/** Cards: art = painting (see CROPS in art.js), t = at most two lines, col = light on the painting: the bell was painted by day */
var PROLOGUE = [
  { art: 'title', t: ['很久以前，一颗星坠入群山，碎成金色的星屑。\n匠人把星屑揉进纸里，折出的信便不怕风雨。', 'Long ago a star fell among the mountains and broke into golden dust.\nFolded into paper, it made letters that no storm could spoil.'] },
  { art: 'duo', t: ['两家信使替人送信：白鹮一门，玄鹿一门。\n路上相逢，谁先过，对决说了算。', 'Two houses of couriers carry them: the Ibis and the Hart.\nWhere their roads cross, a duel decides who passes first.'] },
  { art: 'echo', t: ['输的人会折成一张纸，随风飘回家。\n谁也不会受伤，只是输了一程路。', 'Whoever loses folds into a sheet of paper and drifts home on the wind.\nNo harm is done. Only the road is lost.'] },
  { art: 'letter', t: ['昨夜，你收到一封没有署名的信。\n八道折，两家的印。每赢一场，便能拆开一折。', 'Last night a letter reached you without a name on it.\nEight folds, and the seals of both houses. Win a duel, open a fold.'] }
];

/**
 * open = where we are, say = the rival's challenge (also shown before the match), win / lose = their last word,
 * fold = the line of the letter that the first victory opens
 */
var CHAPTERS = [
  { art: 'court', open: ['白钟隘，进山第一关。雪刚停，钟亭里坐着个打哈欠的少年。', 'Whitebell Pass, the first gate into the mountains. The snow has stopped. A boy sits yawning in the bell pavilion.'],
    say: ['没署名的信？稀奇。老规矩：赢了我，放你过。', 'A letter with no name? That is new. House rule: beat me and you may pass.'],
    win: ['行，你过。哎，第一折写了什么？念给我听听嘛。', 'Fine, go on. Hey, what does the first fold say? Read it to me!'],
    lose: ['别灰心，我师兄头一回也没过去。', 'Cheer up. Even our senior apprentice needed a second try.'],
    fold: ['致拾信的人：这封信，劳你送到底。', 'To the one who finds this: please carry it all the way.'] },
  { art: 'foundry', open: ['番红染坊，红崖下晾着长长的布。染坊主只看了一眼你手里的信。', 'The Saffron Works, where long cloths dry under red cliffs. The master dyer needs only one look at your letter.'],
    say: ['这纸是我染的，三十年没再做过。想问来历？先过两招。', 'I dyed that paper, and not once in thirty years since. You want answers? Show me something first.'],
    win: ['红是一家，青是一家。从前啊，哪有什么两家。', 'Red for one house, blue for the other. There used to be only one.'],
    lose: ['手上没劲，颜色就不牢。再来。', 'No grip, no colour. Again.'],
    fold: ['从前，我们穿同一种颜色。', 'Once, we wore one colour.'] },
  { art: 'hollow', open: ['月落梅园，夜风穿过月门。石桥边亮着一盏灯，像是在等人。', 'Moonfall Orchard. Night wind blows through the moon gate. By the stone bridge a lantern burns, as if for someone.'],
    say: ['脚步轻些。这盏灯我替师父守着，风再大也不许灭。', 'Walk softly. I keep this lantern for my master. No wind may put it out.'],
    win: ['听脚步就知道，你不是来寻事的。若遇见那个人，请替我们指一指路。', 'There is no malice in your step. If you meet the one we wait for, show him the way.'],
    lose: ['风太大，你没听见我。闭上眼，再听一次。', 'The wind was loud and you did not hear me. Close your eyes. Listen again.'],
    fold: ['每夜我留一盏灯，怕你找不到门。', 'Every night I leave a lantern out, in case you cannot find the door.'] },
  { art: 'bell', open: ['隘口上有一张石棋盘，落了雪也没人敢收。这局棋，下了三十年。', 'On the pass stands a stone board that nobody dares to clear, snow or not. The game on it is thirty years old.'],
    say: ['鹤落几只，你走哪步，我都数过了。请。', 'How many cranes will land, which way you will step: I have counted it all. After you.'],
    win: ['这一步，我没数到。两位先生当年就在这儿吵翻的，只差最后一子。', 'That step I did not count. The two masters quarrelled right here, one stone before the end.'],
    lose: ['第三步你就输了，只是你自己还不知道。', 'You lost on the third move. You just did not know it yet.'],
    fold: ['那盘棋我没有收。轮到你落子。', 'I never put the board away. It is still your move.'] },
  { art: 'cloth', open: ['染坊的布幔被风掀起，一道影子已经绕了你三圈。', 'The long cloths lift in the wind, and a shadow has already circled you three times.'],
    say: ['我日行三百里。你？跟得上再说话。', 'I run a hundred miles a day. You? Talk when you can keep up.'],
    win: ['行，算你快。师父说，有样东西谁也追不上：说出口的气话。', 'All right, you are fast. My master says one thing outruns us all: an angry word.'],
    lose: ['慢！太慢！绑腿扎紧了再来！', 'Slow! Far too slow! Tighten those leg wraps and come back!'],
    fold: ['我跑过千里路，追不上一句气话。', 'I have run all my life and never caught up with one angry word.'] },
  { art: 'fan', open: ['梅园深处是存信的旧阁。掌卷人记得每一封信：谁写，谁送，谁没收到。', 'Deep in the orchard stands the old archive. Its keeper remembers every letter: who wrote, who carried, who never received.'],
    say: ['不必问。信上每一折，我都背得出来。', 'Do not ask. I know every fold of that letter by heart.'],
    win: ['信没有丢，是我放错了抽屉。一时不敢说，一拖三十年。', 'It was never lost. I put it in the wrong drawer. I was afraid to say so, and then it was thirty years.'],
    lose: ['记下了：今夜，未过。明晚阁门还开着。', 'Noted: tonight, did not pass. The archive will be open tomorrow.'],
    fold: ['你若一直不回信，我只当是信丢了，不信是你不肯。', 'If no answer comes, I shall believe the letter was lost, and never that you would not write.'] },
  { art: 'bell', open: ['白钟隘的大钟，三十年没有人敲过。钟下站着一个人，手里的槌快有你高了。', 'Nobody has tolled the great bell for thirty years. Beneath it stands a man with a mallet nearly as tall as you.'],
    say: ['两家不和，钟不许响！我这槌憋了三十年，先拿你试个声！', 'No peace, no bell! This mallet has waited thirty years. Let us hear how you ring!'],
    win: ['好！去梅园吧，他今夜就在那儿。他若点头，这一槌我亲自来敲！', 'Ha! Go to the orchard, he is there tonight. If he nods, I will strike the bell myself!'],
    lose: ['闷！不响！回去吃饱了再来！', 'Dull! Not a note! Go and eat something, then come back!'],
    fold: ['钟还挂在老地方。你一到，我就听得见。', 'The bell still hangs in its old place. When you come, I will hear it.'] },
  { art: 'gate', open: ['梅花全开了。月门前站着一个人，年年走到这里，又转身回去。', 'The plums are in full bloom. A man stands before the moon gate. Every year he comes this far, and turns back.'],
    say: ['先赢我，再把信给我。我怕看，也怕不看。', 'Win first, then give me the letter. I am afraid to read it, and afraid not to.'],
    win: ['是他的字。三十年，原来他一直在叫我回家。', 'It is his hand. Thirty years, and all this time he was calling me home.'],
    lose: ['还不到时候。也许，是我自己还没准备好。', 'Not yet. Perhaps it is I who am not ready.'],
    fold: ['哥哥，梅花开了，回家吧。', 'Brother, the plums are in bloom. Come home.'] }
];

var EPILOGUE = [
  { art: 'bell', col: 0x6a7cb0, t: ['那一夜，有人敲响了白钟隘的钟。\n三十年来，第一次。', 'That night the great bell of Whitebell Pass was tolled,\nfor the first time in thirty years.'] },
  { art: 'hollow', t: ['两位老人在梅树下重新摆出那盘棋，接着下完。\n谁赢了？他们都不肯说。', 'Under the plum tree two old men set up the old game and finished it.\nWho won? Neither would say.'] },
  { art: 'duo', t: ['白鹮与玄鹿摘下面具，才发现\n两家的袍子，里衬是同一种布。', 'The Ibis and the Hart took off their masks, and found\nthat both robes were lined with the same cloth.'] },
  { art: 'title', t: ['第二天清早，新的信已经堆满了桌子。\n信使，该出发了。', 'By morning, new letters were piled high on the table.\nTime to go, courier.'] }
];

/**
 * The sheet "Credits" in the settings. {scans} = names from credits.js; tools/ui/build_credits.js checks that nobody is missing.
 * The entry on AI is a declaration: tools/build-licences.js prints the same sentences in docs/LICENCES.md, and the publishing guide repeats them.
 */
var CREDITS = [
  { head: ['设定', 'World'],
    text: ['美术设定、场地布局、角色、兵器、画作与配乐，都出自「折火」设定集（Foldfire kit）。', 'Art direction, court layouts, characters, weapons, paintings and score from the Foldfire kit.'] },
  { head: ['AI 说明', 'Use of AI'],
    text: ['标题、加载、故事与各菜单页中的画作以及游戏图标由 AI 生成，经挑选与裁切后使用。程序、文字与三维模型在 AI 工具协助下完成。',
      'The paintings on the title, loading, story and menu pages and the game icon were generated by AI, then selected and cropped. Code, texts and 3D models were made with the help of AI tools.'] },
  { head: ['动作', 'Motion'],
    text: ['动作数据取自 Ian Mason 等人的「100STYLE」（zenodo.org/records/8127870），以 CC BY 4.0 许可发布（creativecommons.org/licenses/by/4.0），本作做了挑选、重定向与修改。',
      'Motion data “100STYLE” by Ian Mason and others (zenodo.org/records/8127870), CC BY 4.0 (creativecommons.org/licenses/by/4.0), selected, retargeted and edited.'] },
  { head: ['材质', 'Materials'],
    text: ['材质扫描来自 Poly Haven（polyhaven.com），CC0。作者：{scans}。', 'Material scans by Poly Haven (polyhaven.com), CC0. Made by {scans}.'] },
  { head: ['人体', 'Anatomy'],
    text: ['人体基础网格来自 MakeHuman 项目，CC0。', 'Body base mesh by the MakeHuman project, CC0.'] },
  { head: ['字体', 'Typefaces'],
    text: ['Noto Sans SC 与 Noto Serif SC（Adobe、Google），Ma Shan Zheng（The MaShanZheng Project Authors），均以 SIL Open Font License 1.1 授权，本作使用其字符子集。',
      'Noto Sans SC and Noto Serif SC (Adobe, Google), Ma Shan Zheng (The MaShanZheng Project Authors), all under the SIL Open Font License 1.1, cut down to the characters used here.'] }
];

module.exports = {
  WEAPONS: WEAPONS, COURTS: COURTS, COURIERS: COURIERS, TIPS: TIPS,
  PROLOGUE: PROLOGUE, CHAPTERS: CHAPTERS, EPILOGUE: EPILOGUE, CREDITS: CREDITS
};
