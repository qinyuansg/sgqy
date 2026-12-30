'use strict';
/**
 * Short interface texts. The English string is the key; ZH holds the Simplified Chinese, EN holds English wording
 * that differs from its key (keys that live in files with other owners, or that are not words). Longer texts are
 * [Chinese, English] pairs in texts.js. `node tools/ui/check-texts.js` finds missing and unused entries, and
 * tools/ui/build_fonts.py has to run again when a new character appears.
 */
var ZH = {
  /* ---- title, loading, errors */
  'SHARDFALL': '碎星对决',
  'Folding the paper...': '正在折纸……',
  'Ready': '好了',
  'Tip': '小记',
  'Could not load the arena. Check your connection and try again.': '场地没有加载成功，请检查网络后再试。',
  'Something went wrong. Back to the lobby.': '出了点问题，已回到大厅。',
  'The reward of your last run has been booked.': '上一趟远行的奖励已经记下。',
  'Duels of paper and fire, right inside WeChat': '折纸为信，一决先后。点开就能玩。',

  /* ---- lobby */
  'Play': '出发',
  'Duel': '单挑', 'Doubles': '双人', 'Trios': '三人', 'The Crossing': '远行', 'Paper soldier': '纸兵', "Today's Twist": '今日奇局', 'The Letter of Eight Folds': '八折信',
  'Ranked': '排位', 'Casual': '切磋',
  'Results change your renown': '胜负会影响名望',
  'Your renown stays as it is': '名望不会变化',
  'The first duel is not ranked': '第一场不计名望',
  'Next step at {n}': '名望满 {n} 升阶',
  'The highest tally': '已是最高一阶',
 
 
  'Level {n}': '{n} 级', 'XP': '经验', 'renown': '名望',
 
  'The Letter': '八折信', 'A fold is open': '这一折，拆开了', 'Delivered': '已送达',
  'Foldfire Book': '折火册', 'Book of Folds': '折谱', 'Armoury': '兵器架', 'Attire': '行装', 'Errands': '今日差事', 'Cases': '漆匣', 'Lacquer Cases': '漆匣',
  'Settings': '设置', 'Credits': '致谢', 'Privacy': '隐私', 'Unwrapping the weapons...': '兵器正在拆封……',
  '{n} to collect': '{n} 件待领取',
  "Maker's Seals unlock weapons. Levels, gifts, the book and the story bring them.": '匠印用来解锁兵器，升级、小礼、折火册和故事中都能获得。',
  'Stardust buys lacquer cases and robe dyes.': '星屑可以换漆匣和袍色。',
  'Stardust': '星屑', "Maker's Seal": '匠印', 'Lacquer case': '漆匣',

  /* ---- settings, about, guide */
  'Look sensitivity': '视角灵敏度', 'Auto-fire': '自动射击', 'Aim assist': '辅助瞄准',
  'Shoots when your aim rests on a rival': '准星停在对手身上时自动出手',
  'Slows your aim gently near a rival': '准星靠近对手时略微放慢',
  'Button size': '按钮大小', 'Mirror the controls': '左右对调', 'Stick on the right, buttons on the left': '摇杆在右，按钮在左',
  'Sound effects': '音效', 'Music': '音乐', 'Vibration': '震动',
  'Reduce motion': '减少镜头晃动', 'The view stays calm': '奔跑、开火时画面更稳',
  'Auto-fire (mouse)': '自动射击（鼠标）', 'Aim assist (mouse)': '辅助瞄准（鼠标）', 'Show where sounds come from': '显示声音方向', 'Play record': '试玩记录',
  'Behind cover': '被掩体挡住', 'Your rival starts over there': '对手从这边来', 'You hear him over there': '听见他在这边',
  'Tap: straight into the next round': '点一下，立刻再来', 'Two rounds lost: you start with a layer of paper armour': '连输两局：这一局开场送你一层护纸',
  'Hold the mouse button and drag to look around': '按住鼠标拖动，转动视角', 'Better aim than usual': '比平时更准', 'Quicker to the first hit': '首次命中更快',
  'Graphics': '画质', 'Auto': '自动', 'Low': '低', 'Medium': '中', 'High': '高', 'Language': '语言',
  'Reset progress': '重置进度', 'Tap again to erase everything': '再点一次，清空全部进度', 'Progress erased': '进度已清空',
  'Age rating': '适龄提示',
  'HEALTHY GAMING': '健康游戏忠告',
  'Play in moderation and take regular breaks.': '请适度游戏，注意休息。',
  "SHARDFALL is a simple arena shooter for ages 12 and up, set in a fictional world of masked paper couriers. Whoever loses a duel folds into paper and drifts away; there is no realistic violence. There is no chat with strangers and no paid content. Minors should play in moderation, with a guardian's guidance.":
    '本游戏是一款玩法简单的竞技射击类单机游戏，适用于年满 12 周岁及以上的用户，建议未成年人在家长监护下使用。游戏基于架空的幻想世界观，角色均为戴面具的纸信使，落败者会化作折纸随风离场，画面不含血腥、恐怖内容；剧情简单且积极向上，没有基于真实历史和现实事件的改编。游戏依靠操作与反应，没有基于文字或语音的陌生人社交系统，也没有任何付费内容。请合理安排游戏时间，注意休息。',
  'SHARDFALL is a single-player game. Every rival and partner is an AI, and no personal data is collected. Lacquer cases are given for playing, or can be bought with Stardust earned in play; the odds are shown on their page.':
    '《碎星对决》是一款单机游戏，所有对手和同伴均由电脑控制，不收集任何个人信息。漆匣可通过升级、差事、小礼、折火册和故事免费获得，也可用游戏中获得的星屑兑换；出现概率在漆匣页公示。',
  'Got it': '知道了',
  'How to duel': '对决指南',
  'Left thumb: move. Right thumb: look.': '左手移动，右手转动视角。', 'Right thumb: move. Left thumb: look.': '右手移动，左手转动视角。',
  'WASD to move, Space to jump, mouse to look.': 'WASD 移动，空格跳跃，鼠标转动视角。',
  'Fire by yourself, or let auto-fire do it when your aim is true.': '可以自己射击，也可以开启自动射击，瞄准就出手。',
  'Left button fires, right button aims.': '鼠标左键射击，右键瞄准。',
  'Aim down the sights for a steadier shot.': '举起瞄准再出手，准头更好。',
  'R reloads, 1 2 3 change weapons, Esc pauses.': 'R 装填，1 2 3 切换兵器，Esc 暂停。',
  'Crouch while sprinting to slide.': '疾跑时蹲下，就是滑铲。',
  'Shift or C crouches; while sprinting it slides.': 'Shift 或 C 下蹲，疾跑时变成滑铲。',
  'Run or jump at a low wall to climb over it.': '跑向或跳向矮墙，就能翻过去。',
  'Your tool recharges by itself. Use it every round.': '道具会自己恢复，每回合都别忘了用。',
  'Q or E uses your tool. It recharges by itself.': 'Q 或 E 使用道具，用完会自己恢复。',
  'Catch the Golden Crane: more damage, more speed.': '接住金鹤：伤害更高，跑得更快。',
  'Fold every rival to win the round. When time runs out, more couriers standing win, then more health left.': '击败所有对手，就赢下回合。时间到，先比场上人数，再比剩余体力。',
  'First win today: +150 XP': '今日首胜：经验 +150',
  'A new level': '升级了', 'Collect': '收下',

  /* ---- the letter and the book */
  'Prologue': '序', 'Epilogue': '尾声', 'Skip': '跳过',
  'Fold {n}': '第{n}折',
  'This fold is still sealed.': '这一折还封着。',
  'Open fold {n} first': '先拆开第{n}折',
  'Play it again whenever you like.': '随时可以再走一遍。',
  'First win': '首胜', 'First to 3 rounds': '先胜三回合',
  'Accept the duel': '应战', 'Duel again': '再战一场', 'Next fold': '下一折',
  'At the Gate': '叩关', 'Xiaoman': '小满', 'Gate Apprentice': '守关学徒',
  'An Old Dye': '旧染', 'Madam Qian': '茜娘', 'Master Dyer': '染坊主',
  'A Lantern Left Lit': '留灯', 'Tingxue': '听雪', 'Lantern Keeper': '守灯人',
  'The Unfinished Game': '残局', 'Luozi': '洛子', 'Go Player': '棋痴',
  'Outrunning the Wind': '追风', 'Chiyu': '驰羽', 'Fastest in Saffron': '番红第一快',
  'The Wrong Drawer': '错屉', 'Mo Shou': '墨守', 'Keeper of Letters': '掌卷人',
  'The Silent Bell': '哑钟', 'Zhenyue': '震岳', 'Bell Striker': '司钟人',
  'Plum Blossom Night': '归梅', 'Wenren Ji': '闻人寂', 'Master of the Bell': '白钟旧主',
  'Foldfire': '折火',
  'Pages collected': '已集书页', 'Page {n}': '第 {n} 页', 'Every page is yours': '整册已集齐',
  '{n} XP to the next page': '再得 {n} 经验，翻到下一页',
  'Any mode earns XP. The book has no deadline.': '任何玩法都能积累经验，没有截止日期。',
  'Collect all': '全部收下', 'A new finish': '新漆作', 'A new dye': '新袍色', 'Finish': '漆作', 'Robe dye': '袍色',

  /* ---- armoury */
  'Primary': '主手', 'Secondary': '副手', 'Melee': '近身', 'Tool': '道具',
  'Repeater': '连发', 'Single shot': '单发', 'Three-shot': '三连发', 'Scatter shot': '散射', 'Long shot': '远射', 'Rocket': '火箭',
  'Close combat': '近战', 'Thrown': '投掷', 'Remedy': '回气', 'Paper art': '纸术',
  'Damage': '伤害', 'Rate': '射速', 'Range': '射程', 'Mobility': '灵便',
  'Muzzle speed': '初速', 'Top speed': '极速', 'Dart': '矢重', 'Shot': '弹重', 'Rocket weight': '箭重', 'Magazine': '装填', 'Weight': '自重', 'Length': '全长', '/min': '发/分',
  'One stroke': '一击', 'Reach': '攻距', 'Throw': '投速', 'Fuse': '引线', 'Radius': '波及', 'Ready again': '恢复', 'Restores': '体力', 'Takes': '用时', 'Replays': '重走',
  'Carried': '已带上', 'Owned': '已拥有', 'Carry this': '带上它', 'Unlock': '解锁', 'Mastery {n}': '熟练 {n} 阶',
  "Not enough Maker's Seals": '匠印不够', '{n} is yours': '{n}归你了',
  'Sunspindle': '旋日弩', 'Swallowtail': '燕尾连弩', 'Bellmouth': '钟口铳', 'Three-Eye': '三眼铳', 'Inkneedle': '墨针', 'Firecrow': '神火飞鸦',
  'Sparrow': '雀舌弩', 'Cicada': '鸣蝉', 'Gavel': '惊堂铳', 'Papercut': '裁纸刀', 'Gale Fan': '疾风扇', 'Toll': '撞钟槌',
  'Firecracker': '霹雳爆竹', 'Soul Bell': '定魂铃', 'Tea Gourd': '药茶葫芦', 'Paper Echo': '纸影',

  /* ---- attire and cases */
  'Courier': '信使', 'Ibis': '白鹮', 'Hart': '玄鹿',
  'Road name': '名号', 'Another name': '换一个', 'Drag to turn': '拖动旋转', 'Worn': '使用中',
  'Partners always match your robe.': '同伴的袍色总与你一致。',
  'Waits at the end of the letter': '拆完八折信后获得', 'Waits inside the letter': '在八折信中获得', 'Waits in the Foldfire Book': '在折火册中获得',
  'Found in lacquer cases': '开漆匣可得', 'Not enough Stardust': '星屑不够',
  'The Book': '折火册', 'House Colours': '本门衣色', 'Pine Soot': '松烟', 'Gardenia': '栀子', 'Madder': '茜红', 'Young Bamboo': '竹青', 'Gromwell': '紫草', 'Morning Glow': '朝霞', 'One Robe': '同袍',
  "Maker's Own": '匠作本色', 'Black Lacquer': '玄漆', 'Bamboo Skin': '竹皮', 'Old Verdigris': '铜绿', 'Vermilion Lacquer': '朱漆', 'Frosted Silver': '霜银',
  'Gilt Black': '描金黑漆', 'Blue Calico': '蓝印花布', 'Fallen Plum': '落梅', 'Amber Lacquer': '琥珀漆', 'Mother-of-Pearl': '螺钿', 'Carved Cinnabar': '剔红',
  'Celadon': '青瓷', 'Gold Leaf': '贴金', 'Star Glaze': '曜变', 'Gold-Mended': '金缮', 'Blue & White': '青花',
  'Plain': '寻常', 'Fine': '精良', 'Rare': '珍稀', 'Masterpiece': '传世',
  'One finish in every case. A duplicate turns into Stardust.': '每只漆匣有一件漆作，重复的会化作星屑。',
  'Open': '打开', 'Another case': '再添一只', 'Next case': '下一只', 'Done': '收好',
  'Odds': '出现概率', 'Duplicates pay Stardust': '重复时化作星屑', 'Collection': '收藏',
  'You have this one already. It turns into Stardust.': '这件已经有了，化作星屑。',
  'Goes on any weapon. Choose it under Attire.': '任何兵器都能用，在「行装」里更换。',

  /* ---- errands and gifts */
  'Win {n} matches': '赢下 {n} 场对局', 'Win {n} match': '赢下 {n} 场对局', 'Play {n} matches': '完成 {n} 场对局', 'Win {n} rounds': '赢下 {n} 个回合',
  'Beat {n} rivals': '击败 {n} 名对手', 'Beat {n} rivals with a hit to the mask': '命中面具，击败 {n} 名对手', 'Deal {n} damage': '累计造成 {n} 点伤害',
  'Beat {n} rivals with your primary weapon': '用主手兵器击败 {n} 名对手', 'Beat {n} rivals with your secondary weapon': '用副手兵器击败 {n} 名对手',
  'Beat {n} rivals up close': '近身击败 {n} 名对手', 'Use your tool {n} times': '使用道具 {n} 次',
  'Win a round without a scratch': '毫发无损赢下一个回合', 'Catch {n} Golden Cranes': '接住 {n} 只金鹤', 'Earn {n} honours': '获得 {n} 次嘉奖',
  'Errand done': '差事办妥', 'Under way': '进行中', 'All three done': '三件全办妥', 'One lacquer case on top': '再添一只漆匣', 'A day well run': '今日圆满',
  'Gifts of the road': '沿途小礼', 'A small gift for each day you stop by. No hurry.': '哪天来都有一份小礼，不用赶。',
  'Day {n}': '第{n}天', "Take today's gift": '领取今天的小礼', "Today's gift is already in your bag.": '今天的小礼已经收好了。',

  /* ---- results */
  'Victory': '胜', 'Defeat': '负', 'You left the duel': '你离开了对决',
  'Lobby': '大厅', 'Play again': '再来一局',
  'Score': '得分', 'Folded': '击败', 'Lost': '落败', 'AI': '电脑', 'You': '你',
  'Earned': '收获', '{n} wins in a row': '{n} 连胜', 'Honours': '嘉奖',
  'Match played': '完成对局', 'Rounds won': '回合取胜', 'Rivals folded': '击败对手', 'Hits to the mask': '命中面具', 'Duel won': '对局获胜',
  "First win in Today's Twist": '今日奇局首胜', 'First win of the day': '今日首胜',
  'Bamboo Tally': '竹符', 'Iron Tally': '铁符', 'Bronze Tally': '铜符', 'Silver Tally': '银符', 'Gold Tally': '金符', 'Jade Tally': '玉符', 'Crane Tally': '鹤符',
  'step1': '下', 'step2': '中', 'step3': '上',

  /* ---- honours */
  'First Strike': '先声夺人', 'Bullseye': '正中眉心', 'Thunderclap': '平地惊雷', 'Crane Catcher': '金鹤入怀', 'Mid-Air': '凌空一击', 'A Hundred Paces': '百步穿杨',
  'By a Thread': '千钧一发', 'Up Close': '短兵相接', 'On the Wing': '乘势而上', 'Return to Sender': '原样奉还', 'Not a Crease': '片纸未损', 'Double Fold': '一箭双雕',
  'On Fire': '势如破竹', 'Triple Fold': '连下三城', 'Unstoppable': '所向披靡', 'Against the Odds': '力挽狂澜', 'Clean Sweep': '横扫全场', 'Turned Tide': '柳暗花明',
  'In teams, make the first fold of a round': '组队时，回合中率先击败对手', 'Fold a rival with a hit to the mask': '最后一击命中面具', 'Fold a rival with a blast': '用火药击败对手',
  'Touch a Golden Crane, or bring it down': '碰到金鹤，或把它打下来', 'Fold a rival while in the air': '身在半空时击败对手', 'Fold a rival over 20 metres away': '击败 20 米以外的对手',
  'Fold a rival with a fifth of your health or less': '体力不到两成时击败对手', 'Fold a rival with a melee weapon': '用近身兵器击败对手', "Fold a rival while you have the crane's favour": '借着鹤势击败对手',
  'In teams, fold the rival who last folded you': '组队时，击败上次胜过你的对手', 'Fold two rivals within 4.5 seconds': '4.5 秒内击败两名对手', 'Fold three rivals within 4.5 seconds': '4.5 秒内击败三名对手',
  'Fold three rivals without being folded': '连续击败三名对手，自己未曾落败', 'Fold five rivals without being folded': '连续击败五名对手，自己未曾落败',
  'Win a round as the last of your side': '同伴都已落败，仍赢下这一回合', 'In teams, fold every rival of a round yourself': '一回合内独自击败对方全队', 'Come back from far behind and win': '大比分落后，最终反败为胜',

  /* ---- rules of the day */
  'Mountain Wind': '山风', 'A gale sweeps the court. Darts drift, so aim upwind.': '大风过场，箭矢会偏，往上风处瞄。',
  'Thin Paper': '薄纸', 'Everyone is folded from thin paper. Every hit counts double.': '人人都是薄纸折的，每一下伤害加倍。',
  'Flight of Cranes': '群鹤', 'One Golden Crane after another, all round long.': '金鹤一只接一只，整个回合不停。',
  'Light Packs': '轻装', 'No luggage today. Everyone moves and reloads faster.': '今天不背行囊，跑得更快，装填也更快。',
  'Second Wind': '回气', 'Every hit you land gives you back some of your strength.': '每次命中，自己也能缓过一口气。',
  'Night of Firecrows': '火鸦夜', 'A Firecrow for everyone. Keep off the walls.': '人手一架神火飞鸦，别贴着墙站。',
  'Between the Eyes': '点睛', 'Hits to the mask count for far more.': '命中面具，伤害大增。',

  /* ---- courts */
  'Whitebell Pass': '白钟隘', 'Saffron Works': '番红染坊', 'Moonfall Orchard': '月落梅园', 'Sunken Bell': '沉钟',

  /* ---- in the match */
  'Round {n}': '第{n}回合', 'Begin!': '请', 'Draw': '平', 'Round won': '回合胜', 'Round lost': '回合负',
  'This round can decide it': '本回合可定胜负', 'The next round can decide it': '下一回合可定胜负',
  "Time's up · still standing {n}": '时间到 · 场上人数 {n}', "Time's up · health left {n}": '时间到 · 剩余体力 {n}',
  'First to {n} rounds': '先胜 {n} 回合', 'Every rival here is an AI': '对手均由电脑控制',
  'Tap to skip': '轻触跳过', 'Tap to continue': '轻触继续',
  'Reloading': '装填中', 'Empty': '空了', 'Swap': '换位', 'Drinking': '饮茶',
  'Rival folded': '击败对手', 'Folded by': '败于', 'your own blast': '自己的火药', 'Health left': '对手余力', 'Watching': '观战',
  'A Golden Crane': '金鹤来了', 'Touch it, or bring it down': '碰到它，或把它打下来',
  "The crane's favour": '鹤势', 'Hit harder and run faster': '出手更重，脚步更快',
  'A rival has the crane': '对手得了鹤势', 'Your partner has the crane': '同伴得了鹤势',
  'Wading: slow and loud': '涉水：走得慢，水声也大',
  'Your first duel is a warm-up: rivals go easy on you': '第一场是热身，对手会手下留情',
  'Move with W A S D': '用 W A S D 移动', 'Drag here to move': '在这里拖动，控制移动',
  'Look around with the mouse': '移动鼠标，转动视角', 'Click the game, then aim with the mouse': '点一下画面，再用鼠标瞄准', 'Drag here to look around': '在这里拖动，转动视角',
  'Aim at your rival: it shoots by itself': '准星对准对手，会自动射击', 'Aim at your rival and hold the red seal': '准星对准对手，按住红色印章射击', 'Aim at your rival and hold the left mouse button': '准星对准对手，按住鼠标左键射击',
  'Press Space to jump': '按空格跳跃', 'Tap here to jump': '点这里跳跃',
  'Run, then press Shift or C to slide': '跑起来，再按 Shift 或 C 滑铲', 'Run, then tap here to slide': '跑起来，再点这里滑铲',
  'Hold the right mouse button to aim. The mask counts for more': '按住鼠标右键瞄准，命中面具伤害更高', 'Tap here to aim. The mask counts for more': '点这里瞄准，命中面具伤害更高',
  'Press R to reload': '按 R 装填', 'Tap here to reload': '点这里装填', 'Press 1, 2 or 3 to change weapons': '按 1、2、3 换兵器', 'Tap here to change weapons': '点这里换兵器',
  'Press Q to throw your firecracker': '按 Q 扔出爆竹', 'Tap here to throw your firecracker': '点这里扔出爆竹', 'Press Q to use your tool': '按 Q 使用道具', 'Tap here to use your tool': '点这里使用道具',
  'Paused': '暂歇', 'Take your time. Every rival here is an AI.': '不着急，对手都由电脑控制。',
  'Back to the duel': '回到场上', 'Leave the duel': '离开对决', 'Tap again: leaving counts as a loss': '再点一次离开，本局记负',

  /* ---- names of the other couriers */
  'Kestrel': '红隼', 'Thrush': '画眉', 'Magpie': '喜鹊', 'Heron': '苍鹭', 'Oriole': '黄鹂', 'Skylark': '云雀', 'Old Crow': '老鸦', 'White Egret': '白鹭', 'Night Heron': '夜鹭', 'Swift': '雨燕',
  'Juniper': '青桧', 'Old Pine': '老松', 'Sweet Olive': '木樨', 'Wild Ginger': '野姜', 'Reed Flute': '芦笛', 'Water Chestnut': '菱角', 'Lotus Root': '莲藕', 'Maple': '红枫', 'Bitter Tea': '苦茶', 'Persimmon': '柿子',
  'First Snow': '初雪', 'Late Frost': '晚霜', 'Drizzle': '细雨', 'Thaw': '春融', 'South Wind': '南风', 'Morning Star': '启明', 'Thin Mist': '薄雾', 'Harvest Moon': '秋月', 'Dew': '白露', 'Long Night': '长夜',
  'Paper Kite': '纸鸢', 'Inkstone': '砚台', 'Straw Hat': '斗笠', 'Oil Lamp': '油灯', 'Bamboo Raft': '竹筏', 'Copper Coin': '铜钱', 'Wax Seal': '火漆', 'Clay Whistle': '陶哨', 'Tea Smoke': '茶烟', 'Stone Lion': '石狮'
};

var EN = {
  'Could not load the arena. Check your connection and try again.': 'Could not load the court. Check your connection and try again.',
  'step1': 'I', 'step2': 'II', 'step3': 'III'
};

var NUM_ZH = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
var NUM_EN = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];

// English is written with straight apostrophes and shown with round ones; every text is changed only once
var round = {};
function fine(s) { return s.indexOf("'") < 0 ? s : (round[s] || (round[s] = s.replace(/'/g, '\u2019'))); }

/** Text for a key in the current language; n takes the place of {n}. */
function T(s, n) {
  var out = (T.lang === 'zh' ? ZH : EN)[s];
  if (out === undefined) out = s;
  if (T.lang !== 'zh') out = fine(out);
  return n === undefined ? out : out.replace('{n}', n);
}

T.lang = 'en';
T.ZH = ZH;
T.EN = EN;
/** 《健康游戏忠告》: on the title screen in every language, under the note on the age rating in Chinese. */
T.ADVICE = ['抵制不良游戏，拒绝盗版游戏。注意自我保护，谨防受骗上当。', '适度游戏益脑，沉迷游戏伤身。合理安排时间，享受健康生活。'];
T.setLang = function (l) { T.lang = l === 'zh' ? 'zh' : 'en'; };
/** One of a [Chinese, English] pair from texts.js */
T.of = function (pair) { return T.lang === 'zh' ? pair[0] : fine(pair[1]); };
/** Small number as a word: 三 or Three */
T.num = function (n) { return (T.lang === 'zh' ? NUM_ZH : NUM_EN)[n] || String(n); };
/** Courier names are stored in English ("Courier1234", "Kestrel"), or as the player typed them. */
T.who = function (s) {
  if (T.lang !== 'zh') return s;
  return ZH[s] || String(s).replace(/^Courier(\d+)$/, '信使$1');
};

module.exports = T;
