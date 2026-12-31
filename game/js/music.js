// The music: one song at a time. A song is fetched shortly before it is wanted, and two players fade into each other.
export const THEME = 'roll-little-beetle';
export const COLLECTION = 'the-collection';
export const FREE = 'free-roll';
export const HURRY = 'last-thirty-seconds';
export const PRIZES = ['a-small-ball-is-also-a-ball', 'look-how-big', 'look-how-big', 'we-are-all-one-ball']; // by the number of stars
const ANEW = new Set([HURRY, ...PRIZES]); // always from the beginning; the others go on where they stopped
const SILENCE = 'data:audio/wav;base64,UklGRiwAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQgAAACAgICAgICAgA==';

export default class Music {
  /** Call it from a tap or a key: phones only let a player start later on if it has played once by then. */
  constructor(ctx, out) {
    this.ctx = ctx;
    this.files = {}; // song: promise of its address in memory, or of nothing when it could not be fetched
    this.song = null; // the one wanted
    this.deck = null; // the one that plays
    this.decks = [0, 1].map(() => {
      const el = new Audio(SILENCE);
      const gain = ctx.createGain();
      gain.gain.value = 0;
      ctx.createMediaElementSource(el).connect(gain).connect(out);
      return { el, gain, song: null, free: false };
    });
    this.wake();
  }

  wake() {
    this.decks.filter((d) => !d.free).forEach((d) => { d.el.play().then(() => { d.free = true; }).catch(() => {}); });
    if (this.deck?.el.paused) this.deck.el.play().catch(() => {});
  }

  /** Gets a song ready. */
  fetch(song) {
    this.files[song] ??= fetch(`music/${song}.mp3`, { priority: 'low' }).then((r) => (r.ok ? r.blob() : null)).then((b) => b && URL.createObjectURL(b)).catch(() => null);
    return this.files[song];
  }

  /** Fades over to a song, or to silence. Until it has arrived the last one plays on. */
  async to(song, loud) {
    if (song === this.song) return;
    this.song = song;
    const file = song && await this.fetch(song);
    if (song !== this.song || (song && !file)) return;
    const now = this.ctx.currentTime;
    const next = song && (this.decks.find((d) => d.song === song) ?? this.decks.find((d) => d !== this.deck));
    if (this.deck && this.deck !== next) this.leave(this.deck, now);
    this.deck = next;
    if (!next) return;
    clearTimeout(next.off);
    if (next.song !== song) {
      next.gain.gain.cancelScheduledValues(now);
      next.gain.gain.setValueAtTime(0, now);
      Object.assign(next.el, { src: file, loop: true });
      next.song = song;
    } else if (ANEW.has(song)) next.el.currentTime = 0;
    next.gain.gain.setTargetAtTime(loud, now, 0.08);
    next.el.play().catch(() => {});
  }

  leave(deck, now) {
    deck.gain.gain.setTargetAtTime(0, now, 0.28);
    deck.off = setTimeout(() => deck.el.pause(), 1600); // eslint-disable-line no-param-reassign
  }

  sleep(quiet) {
    if (quiet) this.decks.forEach((d) => d.el.pause());
    else this.deck?.el.play().catch(() => {});
  }
}
