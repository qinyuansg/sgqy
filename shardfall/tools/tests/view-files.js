'use strict';
/**
 * Which files the tools of the first-person view work with: the arsenal and the hands of the packed game (weapons in minigame/sub/arms or
 * sub/core), or others given in the environment: MODELS=a.bin,b.bin  HANDS=hands.bin  HANDS_IBIS=...  HANDS_HART=...
 */
const fs = require('fs'), path = require('path');
const sub = path.join(__dirname, '..', '..', 'minigame', 'sub'), E = process.env;
const find = name => ['arms', 'core'].map(d => path.join(sub, d, name)).filter(f => fs.existsSync(f))[0];
const pick = list => list.filter(f => f && fs.existsSync(f))[0];

exports.models = E.MODELS ? E.MODELS.split(',').filter(Boolean) : ['arms.bin', 'arms2.bin', 'props.bin'].map(find).filter(Boolean);
exports.hands = { hands_ibis: pick([E.HANDS_IBIS, E.HANDS, find('hands_ibis.bin'), find('hands.bin')]), hands_hart: pick([E.HANDS_HART, E.HANDS, find('hands_hart.bin'), find('hands.bin')]) };
/** Contents of a file as an ArrayBuffer. */
exports.buffer = f => { const b = fs.readFileSync(f); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
