// Ten drawings, ten rides. Every ride has its own things to dodge, its own questions, one sentence worth saying aloud and its own ending.
// vo: whose voice the drawing speaks with, r (hers) or q (his).
export const LEVELS = [
  { id: 'sun', vo: 'r', paper: 'sun', move: '张开手臂', parts: ['sun'], zh: '太阳秋千', en: 'Sun Swing', song: 'a', key: 0, kinds: ['draw', 'block'], gates: ['color:yellow,blue', 'color:red,yellow', 'color:blue,red'], finale: 'swing', say: ['我们可以轮流玩', "Let's take turns"], skill: ['认颜色', '看路换道', '等待与轮流'] },
  { id: 'zebra', vo: 'q', paper: 'zebra', move: '抬高膝盖', parts: ['zebra'], zh: '斑马警车', en: 'Zebra Patrol', song: 'b', key: 2, kinds: ['block', 'draw'], gates: ['go:go,stop', 'letter:Z,O', 'letter:Z,N,A'], finale: 'zed', say: ['请你停下来', 'Please stop'], skill: ['红绿灯与字母 Z', '停下来再走', '大声说“请停下来”'] },
  { id: 'cloud', vo: 'r', paper: 'cloud', move: '动动手指', parts: ['cloud', 'smile'], zh: '彩虹雨滑梯', en: 'Rainbow Slide', song: 'c', key: 5, kinds: ['drop', 'block'], gates: ['color:blue,yellow,purple', 'color:green,red', 'color:orange,blue'], finale: 'rainbow', say: ['我有一点难过', 'I feel sad'], skill: ['六种颜色', '看影子猜落点', '说出难过'] },
  { id: 'dino', vo: 'q', paper: 'dino', move: '用力跺脚', parts: ['dino'], zh: '恐龙坦克', en: 'Dino Tank', song: 'd', key: 0, kinds: ['drop', 'block'], gates: ['size:big,small', 'who:dino,cloud', 'size:small,big'], finale: 'forest', say: ['我不喜欢这样', "I don't like that"], skill: ['比大小', '看落点', '说“我不喜欢”'] },
  { id: 'giraffe', vo: 'r', paper: 'giraffe', move: '踮起脚尖', parts: ['gir_head', 'gir_body'], zh: '长颈鹿火车', en: 'Giraffe Train', song: 'a', key: 5, kinds: ['block', 'draw'], gates: ['count:n2,n4', 'count:n3,n1', 'count:n5,n2,n3'], finale: 'stack', say: ['我还没有玩完', "I'm not finished yet"], skill: ['一个一个数 1–7', '找空出来的路', '坚持做完'] },
  { id: 'teapot', vo: 'r', paper: 'teapot', move: '弯弯腰', parts: ['teapot'], zh: '茶壶转转杯', en: 'Teacup Twirl', song: 'c', key: 0, kinds: ['roll', 'block'], gates: ['shape:heart,star', 'shape:star,flower', 'shape:flower,star,heart'], finale: 'tea', say: ['请先问我', 'Please ask me first'], skill: ['认形状', '看滚动的方向', '一人一杯（一一对应）'] },
  { id: 'snow', vo: 'r', paper: 'snow', move: '转个圈圈', parts: ['snow'], zh: '雪花冰淇淋车', en: 'Snowflake Ice Cream', song: 'b', key: -2, night: true, kinds: ['roll', 'draw'], gates: ['count:n3,n5', 'plain:circle,triangle', 'plain:square,circle,triangle'], finale: 'light', say: ['我这里不舒服', 'It hurts here'], skill: ['数量与图形', '提前看路', '说出哪里不舒服'] },
  { id: 'rocket', vo: 'q', paper: 'rocket', move: '蹲下来，跳起来', parts: ['rocket', 'flame'], zh: '火箭过山车', en: 'Rocket Coaster', song: 'd', key: -3, night: true, kinds: ['drop', 'roll'], gates: ['plain:triangle,circle', 'plain:circle,square', 'who:rocket,teapot,giraffe'], finale: 'steer', say: ['我想自己试试看', 'I want to try by myself'], skill: ['图形与方向', '一步一步给指令', '自己试一试'] },
  { id: 'glove', vo: 'q', paper: 'nn', move: '击掌', parts: [], zh: 'N 字碰碰车', en: 'Nn Bumper Car', song: 'a', key: -2, kinds: ['roll', 'block'], gates: ['n:nose,frog', 'n:nine,ball', 'n:nest,dinoc', 'n:needle,frog,ball', 'n:nail,dinoc,ball'], finale: 'catch', say: ['我需要你的帮助', 'I need your help'], skill: ['字母 N 的声音', '接球的手眼配合', '开口请人帮忙'] },
  { id: 'monkey', vo: 'q', paper: 'monkey', move: '跳一跳', parts: ['monkey'], zh: '小猴子大派对', en: 'Monkey Party', song: 'd', key: 2, party: true, kinds: ['block', 'roll', 'drop', 'draw'], gates: ['face:happy,sad', 'face:sad,wow', 'face:wow,sad,happy'], finale: 'party', say: ['我觉得不公平', "I don't think that's fair"], skill: ['认心情', '综合练习', '轮流与邀请'] },
];
export const byId = id => LEVELS.find(l => l.id === id);
export const HEX = { red: '#ea2f27', yellow: '#ffc91f', blue: '#1f86ea', green: '#2fae4e', purple: '#8747d0', orange: '#ff7f1a' };
// How a ride feels. v: speed, gap: seconds between two things to dodge, warn: seconds of steady warning, waves: before gate 1, gate 2 and the star road.
export const MODES = {
  baby: { zh: '宝宝', v: 7, gap: 3.9, warn: 2.9, waves: [2, 2, 2], stars: 2, dash: 8, gates: 2, picks: 2, lanes: 1, help: true },
  play: { zh: '普通', v: 9, gap: 2.7, warn: 2.4, waves: [3, 3, 3], stars: 2, dash: 10, gates: 3, picks: 3, lanes: 1.35, help: true },
  brave: { zh: '勇敢', v: 11, gap: 2.0, warn: 1.9, waves: [4, 4, 4], stars: 3, dash: 12, gates: 3, picks: 3, lanes: 1.7, help: false },
};
