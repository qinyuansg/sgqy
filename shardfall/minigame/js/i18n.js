'use strict';
/**
 * Tiny localisation layer. Source strings are English; T('text') returns the Simplified Chinese
 * version when the game language is zh and a translation exists, otherwise the English text.
 * A single {n} placeholder is supported: T('ROUND {n}', 3).
 */
var ZH = {
  // boot / generic
  'SKY ARENA DUELS': '天空竞技场对决', 'Tuning the arena...': '正在布置竞技场…', 'Ready': '准备就绪',
  'Matching you with AI rivals...': '正在为你匹配 AI 对手…', 'Something went wrong. Back to the lobby.': '出了点问题，已返回大厅。',
  'AI': 'AI', 'YOU': '你', 'LV': '等级', 'RP': '分',
  // lobby
  'LOADOUT': '武器配置', 'MISSIONS': '任务', 'CAPSULES': '补给舱', 'STYLE': '外观', 'SETTINGS': '设置',
  'PLAY': '开始对战', 'vs AI rivals': '对战 AI 对手', 'RANKED': '排位', 'CASUAL': '休闲',
  'Wins and losses move your rating': '胜负会影响你的段位分', 'Relaxed match, rating is safe': '轻松对局，不影响段位分',
  'Next rank at {n}': '下一段位：{n} 分', 'Top tier reached': '已达到最高段位',
  'Wins': '胜场', 'K/D': '击败/阵亡', 'Best streak': '最佳连胜',
  'Welcome, Striker. Your first match is a warm-up.': '欢迎你，突击者。第一场比赛是热身赛。',
  'Duel': '单挑', 'Doubles': '双人', 'Trios': '三人',
  'Headshots deal bonus damage with every gun.': '任何枪械命中头部都会造成额外伤害。',
  'Slide while sprinting to cross open ground fast.': '冲刺时滑铲，可以快速穿过开阔地带。',
  'Launch pads throw you onto high ground. Height wins duels.': '弹射板能把你送上高处，占据高点更容易取胜。',
  'Swap to your secondary instead of reloading mid-fight.': '交火中切换副武器比换弹更快。',
  'Win streaks boost the Shards you earn.': '连胜会提高你获得的晶片数量。',
  'Daily missions refresh at midnight. Finish all three for a free Capsule.': '每日任务零点刷新，全部完成可免费获得一个补给舱。',
  'Your utility recharges on a cooldown. Use it every round.': '战术道具会自动冷却恢复，每回合都别忘了用。',
  // loadout
  'PRIMARY': '主武器', 'SECONDARY': '副武器', 'MELEE': '近战', 'UTILITY': '战术道具',
  'Cores unlock weapons.': '核心可用于解锁武器。', 'Earn them by levelling up.': '升级即可获得核心。',
  'EQUIPPED': '已装备', 'OWNED': '已拥有', 'EQUIP': '装备', 'UNLOCK': '解锁', 'Not enough Cores': '核心不足', 'unlocked!': '已解锁！',
  'Mastery': '熟练度', 'FINISH': '涂装', 'Open Capsules to collect finishes': '开启补给舱可收集涂装', 'Cooldown': '冷却',
  'Damage': '伤害', 'Fire rate': '射速', 'Range': '射程', 'Mobility': '机动', 'Power': '威力', 'Radius': '范围',
  'Full auto': '全自动', 'Semi auto': '半自动', 'Burst': '点射', 'Shotgun': '霰弹枪', 'Sniper': '狙击枪', 'Launcher': '发射器',
  'Melee': '近战', 'Throwable': '投掷物', 'Support': '支援',
  // weapons
  'Pulsar': '脉冲步枪', 'Hornet': '黄蜂冲锋枪', 'Breaker': '破阵霰弹枪', 'Tricore': '三核点射步枪', 'Farsight': '远视狙击枪', 'Comet': '彗星发射器',
  'Sidekick': '伙伴手枪', 'Zip': '疾风冲锋手枪', 'Verdict': '裁决手炮', 'Shiv': '短刃', 'Arcblade': '弧光刃', 'Quake Hammer': '震地锤',
  'Frag Orb': '破片球', 'Stun Orb': '眩晕球', 'Medi-Cell': '医疗电池', 'Dash Core': '冲刺核心',
  'Balanced pulse rifle. Reliable at every range and easy to control.': '均衡的脉冲步枪，各距离都可靠，容易控制。',
  'Compact SMG with a furious fire rate. Shreds up close, fades at range.': '射速极快的紧凑型冲锋枪，近战凶猛，远距离乏力。',
  'Pump scattergun. Nine pellets of bad news for anyone within arm\'s reach.': '泵动霰弹枪，一次九发弹丸，贴身无敌。',
  'Three-round burst rifle. Land the whole burst and the duel is nearly over.': '三连发点射步枪，三发全中基本就能结束对决。',
  'Scoped rail rifle. One clean headshot ends the round. Miss and you are exposed.': '带瞄准镜的轨道步枪，爆头一击必杀，打空则暴露自己。',
  'Plasma launcher. Slow shots, big splash. Aim at their feet.': '等离子发射器，弹速慢但爆炸范围大，请瞄准脚下。',
  'Trusty sidearm. Quick to draw and accurate when you pace your shots.': '可靠的配枪，掏枪快，控制节奏时十分精准。',
  'Pocket machine pistol. Empties its mag in a blink — make it count.': '袖珍冲锋手枪，眨眼间打空弹匣，把握好每一梭子。',
  'Heavy hand cannon. Slow, loud and final.': '重型手炮，缓慢、响亮、一锤定音。',
  'Light combat knife. Fast slashes, and you sprint faster with it drawn.': '轻型战术刀，挥砍迅速，持刀时奔跑更快。',
  'Energy sabre that lunges at your target. Two cuts decide most fights.': '能量军刀，会向目标突进，两刀通常就能分出胜负。',
  'Two-handed hammer. Slow wind-up, shockwave finish that hits everything in front.': '双手重锤，蓄力较慢，落地冲击波可命中前方所有敌人。',
  'Bouncing explosive. Flush enemies out of cover.': '会弹跳的爆炸物，把敌人逼出掩体。',
  'Dazzles and slows everyone caught in the pulse. Follow up fast.': '致盲并减速范围内的所有人，记得迅速跟进。',
  'Restores 60 health over two seconds. Break line of sight first.': '两秒内恢复 60 点生命，使用前先脱离敌方视线。',
  'Instant burst of speed in the direction you are moving.': '朝移动方向瞬间加速冲刺。',
  // missions + gifts
  'DAILY MISSIONS': '每日任务', 'CLAIM': '领取', 'MISSION COMPLETE': '任务完成', 'DAILY BONUS': '每日奖励',
  'Clear all three missions': '完成全部三个任务', 'Bonus: 1 free Capsule': '额外奖励：免费补给舱 ×1',
  'DAILY GIFT': '每日礼物', 'Come back every day for bigger gifts': '每天登录，礼物越来越丰厚', 'DAY {n}': '第 {n} 天',
  'CLAIM TODAY': '领取今日礼物', 'COME BACK TOMORROW': '明天再来',
  'Win {n} matches': '赢得 {n} 场比赛', 'Win {n} match': '赢得 {n} 场比赛', 'Play {n} matches': '完成 {n} 场比赛', 'Win {n} rounds': '赢得 {n} 个回合',
  'Get {n} eliminations': '击败 {n} 名对手', 'Get {n} headshot eliminations': '爆头击败 {n} 名对手', 'Deal {n} damage': '造成 {n} 点伤害',
  'Get {n} eliminations with a primary': '用主武器击败 {n} 名对手', 'Get {n} eliminations with a secondary': '用副武器击败 {n} 名对手',
  'Get {n} melee eliminations': '用近战武器击败 {n} 名对手', 'Use your utility {n} times': '使用战术道具 {n} 次',
  'Win a round without taking damage': '无伤赢得一个回合',
  // capsules
  'Each Capsule holds one weapon finish.': '每个补给舱内含一款武器涂装。', 'Duplicates turn into Shards.': '重复的涂装会转化为晶片。',
  'OPEN': '开启', 'BUY': '购买', 'Not enough Shards': '晶片不足', 'DROP RATES': '掉落概率', 'COLLECTION': '收藏',
  'Common': '普通', 'Rare': '稀有', 'Epic': '史诗', 'Legendary': '传说',
  'Already owned': '已拥有', 'NEW!': '全新！', 'Equip it on any weapon in Loadout': '可在武器配置中装备到任意武器', 'OPEN NEXT': '继续开启', 'DONE': '完成',
  'Factory': '原厂', 'Slate': '石板', 'Dune': '沙丘', 'Moss': '苔藓', 'Rust': '铁锈', 'Frost': '霜白', 'Ember': '余烬', 'Tide': '潮汐', 'Bloom': '花语',
  'Volt': '伏特', 'Nebula': '星云', 'Magma': '熔岩', 'Aurora': '极光', 'Solaris': '日冕', 'Voidstar': '虚空之星',
  // style
  'STRIKER COLOURS': '突击者配色', 'CALLSIGN': '代号', 'New random callsign': '随机生成新代号', 'Drag to turn your Striker': '拖动可旋转角色',
  'Glacier': '冰川', 'Onyx': '黑曜', 'Citrus': '柑橘', 'Rose': '玫瑰', 'Jade': '翡翠', 'Royal': '皇家',
  // settings
  'Look sensitivity': '视角灵敏度', 'Auto-fire': '自动开火', 'Shoots when your crosshair is on a rival': '准星对准对手时自动射击',
  'Sound effects': '音效', 'Aim assist': '辅助瞄准', 'Gently slows your aim near targets': '准星靠近目标时会略微减速',
  'Music': '音乐', 'Vibration': '振动', 'Graphics': '画质', 'Auto': '自动', 'Low': '低', 'Medium': '中', 'High': '高', 'Language': '语言',
  'Reset progress': '重置进度', 'Tap again to erase everything': '再次点击将清除全部进度', 'Progress reset': '进度已重置',
  'SHARDFALL is a single-player arena shooter. Every rival and teammate is an AI. Capsules are opened only with currency earned by playing; drop rates are shown on the Capsules screen.':
    'SHARDFALL 是一款单人竞技场射击游戏，所有对手和队友均为 AI。补给舱只能用游戏中获得的货币开启，掉落概率在补给舱界面公示。',
  // match
  'FIRST TO {n}': '先赢 {n} 回合', 'ROUND {n}': '第 {n} 回合', 'MATCH POINT': '赛点', 'FIGHT!': '开战！',
  'ROUND WON': '回合胜利', 'ROUND LOST': '回合失利', 'DRAW': '平局', 'VICTORY': '胜利', 'DEFEAT': '失败', 'MATCH LEFT': '已退出比赛',
  'ELIMINATED': '击败', 'ELIMINATED BY': '你被击败：', 'DOUBLE DOWN': '双杀', 'TRIPLE DOWN': '三杀', 'HEADSHOT': '爆头', 'LEFT': '剩余',
  'SPECTATING': '正在观战', 'RELOADING': '换弹中', 'EMPTY': '弹匣已空',
  'TAP TO SKIP': '点击跳过', 'TAP TO CONTINUE': '点击继续', 'Opponents are AI rivals': '对手均为 AI',
  'Crystal Court': '水晶庭院', 'Sunset Foundry': '落日工坊', 'Neon Hollow': '霓虹谷地',
  'A sunlit sky plaza around a singing shard.': '阳光下的空中广场，环绕着一块鸣响的晶石。',
  'Cargo stacks and catwalks above the clouds.': '云端之上的货柜与栈桥。',
  'A midnight arena lit by glowing rails.': '由发光轨道照亮的午夜竞技场。',
  'Move with W A S D': '使用 W A S D 移动', 'Drag the LEFT side of the screen to move': '拖动屏幕左侧进行移动',
  'Click the game to aim with the mouse': '点击画面后用鼠标瞄准', 'Drag the RIGHT side to look around': '拖动屏幕右侧转动视角',
  'Auto-fire is on: rest the crosshair on a rival': '自动开火已开启：把准星停在对手身上',
  'Hold FIRE to shoot. Headshots hit harder': '按住开火键射击，爆头伤害更高',
  'Slide while sprinting, and ride launch pads to high ground': '冲刺时可滑铲，踩弹射板能飞上高处',
  'PAUSED': '已暂停', 'The match waits for you: every rival here is AI.': '比赛会等你回来：这里的对手都是 AI。',
  'RESUME': '继续游戏', 'Leave match': '退出比赛', 'Tap again: leaving counts as a loss': '再次点击确认：退出将判负',
  // results
  'SCOREBOARD': '计分板', 'DMG': '伤害', 'REWARDS': '奖励', 'LOBBY': '返回大厅', 'PLAY AGAIN': '再来一局',
  'Match played': '完成比赛', 'Rounds won': '回合胜利', 'Eliminations': '击败', 'Headshots': '爆头', 'Victory': '比赛胜利',
  'First win of the day': '今日首胜', 'Streak': '连胜', 'Casual match: rating unchanged': '休闲对局：段位分不变',
  'LEVEL UP': '等级提升', 'COLLECT': '收下'
};

function T(s, n) {
  var out = (T.lang === 'zh' && ZH[s]) || s;
  if (n !== undefined) out = out.replace('{n}', n);
  return out;
}

T.lang = 'en';
T.setLang = function (l) { T.lang = l === 'zh' ? 'zh' : 'en'; };

module.exports = T;
