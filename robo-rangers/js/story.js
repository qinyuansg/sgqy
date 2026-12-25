// ─────────────────────────────────────────────────────────────
// story — the cast, their voices, and every dialogue scene.
// A line is [who, text] or [who, text, choices] where a choice is
// [label, reply, bondWho, bondXp]. Scenes can be replayed from
// the Journal.
// ─────────────────────────────────────────────────────────────
import { SQUAD, BOSSES } from './config.js';

export const CAST = {
  bolt:  { name: 'Bolt', css: '#35e4ff' },
  blaze: { name: 'Kira "Blaze"', css: SQUAD.blaze.css },
  patch: { name: 'Tomo "Patch"', css: SQUAD.patch.css },
  anvil: { name: 'Bruno "Anvil"', css: SQUAD.anvil.css },
  orla:  { name: 'Captain Orla', css: SQUAD.orla.css },
  nova:  { name: 'NOVA', css: '#fff2a8' },
  log:   { name: 'Orla\'s recording', css: SQUAD.orla.css },
  narr:  { name: '', css: '#c8d2e6' },
};

export const SCENES = {
  blaze: { title: 'The second-best ranger', lines: [
    ['narr', 'A red jet pack streaks across the sky and lands with a thump.'],
    ['blaze', 'So YOU are the rookie who popped the Meadow Nest? I was going to do that. Tomorrow. Probably.'],
    ['bolt', 'This is Kira. Call sign Blaze. She is the second-best ranger on the island.'],
    ['blaze', 'Second?! …Fine. Prove it, rookie. I am coming with you.', [
      ['Race you to the next nest!', 'Ha! You are ON.', 'blaze', 10],
      ['Glad to have you, Blaze.', '…Oh. Um. Thanks. Nobody ever says that.', 'blaze', 12]]],
    ['bolt', 'A squad! Tap the squad button to ask Blaze to attack, follow or hold.'],
  ] },
  cores: { title: 'Four Element Cores', lines: [
    ['bolt', 'Bad news, Ranger. I scanned the Goo Shield. Our Mega Nuke is not strong enough. Not even close.'],
    ['bolt', 'But Captain Orla left a map in my memory. Four islands. Four Element Cores: Storm, Earth, Fire and Ice.'],
    ['blaze', 'Captain Orla… she taught all of us. Even the rookie.', [
      ['What happened to her?', 'The day the goo fell, she flew straight at it. She told us to stay. Nobody has seen her since.', 'blaze', 6],
      ['Then we find the cores for her.', 'Yeah. For her. …You are all right, rookie.', 'blaze', 10]]],
    ['bolt', 'She left one more thing inside me. A message. It is locked until we hold all four cores.'],
    ['bolt', 'The Wave Skipper is waiting at the dock. Thunder Marsh is west. Let\'s sail!'],
  ] },
  storm: { title: 'Thunder Marsh', lines: [
    ['narr', 'Rain drums on the mangrove leaves. Somewhere above, the sky growls.'],
    ['bolt', 'Lightning is a giant spark jumping from cloud to ground. When you see a circle on the floor, MOVE.'],
    ['blaze', 'I don\'t like this place. Too much water. I… never learned to swim, okay?', [
      ['Stay close. I\'ve got you.', 'I am NOT scared. …But okay. Close is good.', 'blaze', 12],
      ['The best ranger can\'t swim?', 'SECOND best, remember? Ugh. Don\'t tell anyone.', 'blaze', 6]]],
  ] },
  patch: { title: 'Brave means scared and going anyway', lines: [
    ['narr', 'Under a tangle of roots, something small is fixing a Glitch Bot by torchlight.'],
    ['patch', 'D-don\'t shoot! I am a ranger too! Tomo. Call sign Patch.'],
    ['patch', 'I came to rescue the Glitch Bots. Then the thunder started and… I have been under this root for two days.', [
      ['It is okay to be scared.', 'You think so? Orla said that too. She said brave means scared AND going anyway.', 'patch', 14],
      ['We need a medic. Come with us!', 'A medic. Right. That is me. I can do that. I think!', 'patch', 10]]],
    ['patch', 'Voltra lives on top of the Storm Spire. When she roars, the whole sky answers.'],
    ['bolt', 'Patch can heal us with a bubble, and pick you up if you fall. Hooray for friends!'],
  ] },
  dune: { title: 'Scorpion Canyon', lines: [
    ['narr', 'Hot wind. Red rock. The sand itself seems to be breathing.'],
    ['bolt', 'Burrowers swim under the sand. If the ground wiggles, do not stand still!'],
    ['patch', 'And if you see a tornado, run SIDEWAYS. Never straight away from it.'],
    ['blaze', 'How do you know that?'],
    ['patch', 'I read. A lot. Mostly while hiding.'],
  ] },
  anvil: { title: 'The wall that did not hold', lines: [
    ['narr', 'At the canyon mouth, one enormous ranger stands in front of a broken water pump. Alone.'],
    ['anvil', 'Rangers. Good. The pump robots are hiding behind me. I have been holding this spot for nine days.'],
    ['blaze', 'Bruno! We thought you were… I mean… hi.'],
    ['anvil', 'I built the walls of Robo Base with my own hands. The goo went over them like they were sand castles.', [
      ['Walls can be rebuilt. Friends can\'t.', '…Orla used to say something like that. Very well. I will stand with you instead of a pump.', 'anvil', 14],
      ['We could use a wall right now.', 'Ha. Then you shall have one. Stay behind me when it gets loud.', 'anvil', 10]]],
    ['bolt', 'Anvil makes monsters look at HIM, and gives you a shield. King Skitter will not like that!'],
  ] },
  ember: { title: 'Ember Isle', lines: [
    ['narr', 'The sea steams. Ahead, a mountain glows from the inside.'],
    ['blaze', 'Home. This is where I grew up. See that black river? That used to be my school.', [
      ['We will clean it up. All of it.', 'You promise? …Okay. I am holding you to that, partner.', 'blaze', 14],
      ['Then let\'s give Magmaw detention.', 'HA! Detention! Oh, he is going to hate us.', 'blaze', 12]]],
    ['bolt', 'Lava is rock so hot it melts. Do NOT step on the glowing parts. Ice weapons cool Magmaw down.'],
  ] },
  frost: { title: 'Frostfang', lines: [
    ['narr', 'Snow swallows every sound. Even Blaze is quiet.'],
    ['anvil', 'When the blizzard comes, find a beacon and stand by its light. Cold is a slow monster.'],
    ['patch', 'Look… boot prints. Old ones. Ranger boots.'],
    ['bolt', 'Captain Orla was here.'],
  ] },
  orlaLog: { title: 'A frozen jet', lines: [
    ['narr', 'Half buried in the ice: a ranger jet, gold stripe on its tail. Its radio still blinks.'],
    ['log', 'Log three. The goo did not rise from the sea. It fell from the sky. From the Moon. I am going up.'],
    ['log', 'If my rangers are hearing this: do not follow me. It is too dangerous.'],
    ['log', '…Who am I fooling. You will follow me. You always do. Bring a warm coat.'],
    ['anvil', 'She is alive. She has to be.', [
      ['We will find her.', 'Yes. We will.', 'anvil', 10],
      ['One core left. Then the sky.', 'Then the sky.', 'anvil', 8]]],
  ] },
  fourCores: { title: 'The locked message', lines: [
    ['bolt', 'Storm. Earth. Fire. Ice. All four cores are humming inside the Mega Nuke!'],
    ['bolt', 'And… oh. Oh! The message. It is unlocking. Ranger, it is for YOU.'],
    ['log', 'Hello, littlest one. Yes, you. The one who always asked "why".'],
    ['log', 'I left you behind that day. I told myself you were too small. The truth is I was too afraid of losing you.'],
    ['log', 'I was wrong. You were always the brave one.'],
    ['log', 'Whatever is making the goo is not evil. It is lost, and very, very lonely. Do not fight it angry. Fight it kind.'],
    ['bolt', '…', [
      ['Are you crying, Bolt?', 'It is oil. Robots leak sometimes. Be quiet.', null, 0],
      ['Let\'s finish this. For her.', 'For her. Aim the nuke at that shield!', null, 0]]],
  ] },
  orla: { title: 'To the Moon', lines: [
    ['narr', 'The crater is green again. Far above, the Moon has a purple stain.'],
    ['bolt', 'The Goo King was only a puddle of something much bigger. The real source is up there.'],
    ['blaze', 'The old rocket still works. Anvil fixed it. Patch packed snacks.'],
    ['patch', 'Lots of snacks.'],
    ['anvil', 'We go together, or not at all.', [
      ['Together.', 'Together.', 'anvil', 8],
      ['Last one to the rocket is a Gloop!', 'Hey! No fair, I have short legs!', 'patch', 8]]],
  ] },
  moon: { title: 'The lonely star', lines: [
    ['narr', 'No wind. No sound. The Earth hangs in a black sky like a blue marble.'],
    ['narr', 'Beside the lander, a figure in a gold suit turns around.'],
    ['orla', 'You took your time, littlest one. …Look at you. You got tall.'],
    ['orla', 'That machine is NOVA. The first rangers built it to watch over the islands from up here. It was my friend.'],
    ['orla', 'A goo meteor hit it. Its last order was "keep them safe". So it tried to wrap the whole island in goo. Like a blanket.'],
    ['orla', 'I have kept its last kind thought awake for a year. I cannot do it alone any more.', [
      ['You are not alone now.', 'No. I suppose I am not. Thank you.', 'orla', 16],
      ['How do we save it?', 'Break the goo, not the machine. Hit the eye when it opens. And be kind.', 'orla', 12]]],
    ['bolt', 'Low gravity! You can jump as high as a house up here. Comet is on the squad!'],
  ] },
  ending: { title: 'Good morning, NOVA', lines: [
    ['narr', 'The last of the goo floats away like purple bubbles. One enormous eye blinks. Twice.'],
    ['nova', '…Orla? I had the strangest, stickiest dream.'],
    ['orla', 'Welcome back, old friend.'],
    ['nova', 'And this small one? The one who would not stop hitting me?'],
    ['orla', 'That is my best ranger. The one who asks "why".'],
    ['nova', 'Then, Ranger: why did you save me?', [
      ['Because you were lonely.', 'Lonely. Yes. I am not, any more. I will keep watch again. Properly, this time.', 'orla', 20],
      ['Because rangers fix things.', 'A good answer. I will remember it for the next thousand years.', 'orla', 20]]],
    ['bolt', 'We did it! Every island is safe. …There are still a few nests to tidy up, though. Shall we?'],
    ['narr', 'You unlocked the Champion suit. Boss Rush is open at the base. Thank you for playing, Ranger.'],
  ] },
};

// short chats in the Squad screen; one per bond level
export const TALKS = {
  blaze: [
    [['blaze', 'Why do I go so fast? Because if I slow down, I start thinking. Thinking is the worst.', [['Thinking with friends is easier.', 'Huh. Maybe. Don\'t make it weird.', 'blaze', 12], ['Then let\'s go faster!', 'NOW you are talking!', 'blaze', 10]]]],
    [['blaze', 'When this is over I am going to rebuild my school. With a slide. From the roof.', [['Can I come down the slide?', 'First go is yours, partner.', 'blaze', 14], ['Into a pool?', 'No pools! …Okay, a small one. With floaties.', 'blaze', 12]]]],
    [['blaze', 'Hey. I said I was second best. I was wrong. You are the best. I am fine with second.', [['We are a team. No numbers.', 'A team. Yeah. I like that better.', 'blaze', 20]]]],
  ],
  patch: [
    [['patch', 'I name every Glitch Bot we rescue. That one is Kevin. That one is also Kevin.', [['Hello, Kevins.', 'They like you! They said beep.', 'patch', 12], ['Why Kevin?', 'They all LOOK like Kevins.', 'patch', 10]]]],
    [['patch', 'The thunder still makes me jump. But I noticed I don\'t hide any more. I just jump and keep walking.', [['That is what brave looks like.', 'Is it? Then I am brave! Wow.', 'patch', 14]]]],
    [['patch', 'I made you something. It is a plaster. With a star on it. For after.', [['I will keep it forever.', 'It is only a plaster! …I am glad, though.', 'patch', 20]]]],
  ],
  anvil: [
    [['anvil', 'A wall is only stones that agreed to stand together. People are the same.', [['That is very wise.', 'I had nine days and a pump to think about it.', 'anvil', 12]]]],
    [['anvil', 'I will rebuild the base walls. Lower this time. With doors. Walls should let friends in.', [['I will help carry the stones.', 'Then it will be a good wall.', 'anvil', 14]]]],
    [['anvil', 'You run ahead a lot. Good. Someone must. I will always be the one behind you.', [['I know. That is why I can run.', '…Hm. Dust in my visor. Carry on.', 'anvil', 20]]]],
  ],
  orla: [
    [['orla', 'One year alone up there. Do you know what I missed most? Noise. Blaze shouting. Bolt beeping.', [['It is very noisy now.', 'It is perfect.', 'orla', 14]]]],
    [['orla', 'I used to think a captain goes first and alone. You taught me a captain goes first and TOGETHER.', [['You taught me first.', 'Then we are even, littlest one.', 'orla', 20]]]],
  ],
};

export class Story {
  constructor(G) { this.G = G; this.queue = []; this.busy = false; }
  seen(id) { return this.G.save.scenes.includes(id); }
  /** play a scene once (or again from the Journal) */
  play(id, done, again) {
    const G = this.G, sc = SCENES[id];
    if (!sc || (this.seen(id) && !again)) { if (done) done(); return false; }
    if (this.busy || G.cine || G.ui.modalOpen) { this.queue.push([id, done, again]); return true; }
    this.busy = true;
    if (!this.seen(id)) G.save.scenes.push(id);
    G.ui.dialogue(sc.lines, () => { this.busy = false; G.saveSoon(); if (done) done(); G.squad.sync(); });
    return true;
  }
  talk(id) {
    const G = this.G, m = G.squad.mates[id]; if (!m) return false;
    const key = `talk:${id}:${m.bond}`, list = TALKS[id];
    const i = Math.min(m.bond - 2, list.length - 1);
    if (i < 0 || this.seen(key)) return false;
    G.save.scenes.push(key);
    G.ui.dialogue(list[i], () => G.saveSoon());
    return true;
  }
  canTalk(id) { const m = this.G.squad.mates[id]; return !!m && m.bond >= 2 && !this.seen(`talk:${id}:${m.bond}`) && Math.min(m.bond - 2, TALKS[id].length - 1) >= 0; }
  update() {
    if (this.busy || !this.queue.length || this.G.cine || this.G.ui.modalOpen || this.G.ui.hubOpen) return;
    const [id, done, again] = this.queue.shift(); this.play(id, done, again);
  }
  journal() { return Object.keys(SCENES).filter((id) => this.seen(id)).map((id) => ({ id, title: SCENES[id].title })); }
  bossLine(id) { return BOSSES[id].intro; }
}
