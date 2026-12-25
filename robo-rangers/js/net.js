// ─────────────────────────────────────────────────────────────
// net — the seam where real multiplayer plugs in.
//
// Today every squad slot is driven locally: the hero by the
// player's input, the others by squad AI. Both produce the same
// small "intent" object (move, aim, fire, ability). To add online
// co-op, a transport (for example the page's shared `room`) only
// has to deliver other players' intents into `remote` and mark
// those slots as remote-driven; nothing else in the game changes.
// ─────────────────────────────────────────────────────────────
export class Net {
  constructor(G) {
    this.G = G;
    this.mode = 'solo';            // 'solo' | 'host' | 'guest' (the last two are reserved for online play)
    this.remote = new Map();       // mate id → latest intent received from a remote player
    this.transport = null;
  }
  /** is this squad member controlled by a remote player right now? */
  drives(mate) { return this.mode !== 'solo' && this.remote.has(mate.id); }
  /** copy the latest remote intent onto a squad member */
  intentFor(mate) { Object.assign(mate.intent, this.remote.get(mate.id)); }
  /** what this client would broadcast each tick */
  localIntent() {
    const p = this.G.player, i = this.G.input;
    return { x: p.pos.x, y: p.pos.y, z: p.pos.z, yaw: p.yaw, pitch: p.pitch, mx: i.move.x, mz: i.move.y, fire: p.firing, slot: this.G.save.slot };
  }
  /** lobby summary for the Squad screen */
  lobby() {
    const G = this.G;
    return [{ name: G.save.callsign || 'You', you: true, kind: 'player' }, ...G.squad.active.map((m) => ({ name: m.def.call, kind: 'npc', id: m.id }))];
  }
  /** reserved: attach a transport and start sharing intents */
  async connect() { return false; }
}
