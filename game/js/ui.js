// Everything on the page around the 3D view.
import { clamp, sizeText } from './util.js';

const $ = (id) => document.getElementById(id);
const ACROSS = 16;
const STAR = '<path d="M12 2.6l2.9 6 6.6.9-4.8 4.6 1.2 6.5-5.9-3.2-5.9 3.2 1.2-6.5L2.5 9.5l6.6-.9z"/>';

export default class Ui {
  constructor(list) {
    this.list = list;
    this.rows = Math.ceil(list.length / ACROSS);
    this.byId = Object.fromEntries(list.map((k, i) => [k.id, i]));
    this.finds = [];
    this.text = {};
  }

  view(name) {
    document.body.dataset.view = name;
    $('hud').inert = name !== 'play';
    if (name === 'play') document.activeElement?.blur(); // or the pressed button keeps the keys for a moment
  }

  on(id, act) { $(id).addEventListener('click', act); }

  icon(el, kind) {
    const [x, y] = [kind % ACROSS, Math.floor(kind / ACROSS)];
    el.style.backgroundPosition = `${(x / (ACROSS - 1)) * 100}% ${(y / (this.rows - 1)) * 100}%`; // eslint-disable-line no-param-reassign
    return el;
  }

  /** Changes a text only when it differs, so that the page is not laid out again every frame. */
  put(id, value) { if (this.text[id] !== value) { this.text[id] = value; $(id).textContent = value; } }

  /** Takes over what a level calls things. */
  enter(level) {
    this.level = level;
    this.ladder = level.ladder.map((e) => { const [id, need] = [e].flat(); return [this.byId[id], need ?? this.list[this.byId[id]].need]; }).sort((a, b) => a[1] - b[1]);
  }

  begin(timed) {
    this.next = null;
    this.finds.length = 0;
    $('find').classList.remove('show');
    $('cheer').classList.remove('show');
    $('clock').hidden = !timed;
    $('clock').className = 'clock';
    this.wish(null);
  }

  /** Returns the kind that has just come within reach, if any. */
  size(ball) {
    const [n, unit] = sizeText(ball.size);
    this.put('size', n);
    this.put('unit', unit);
    const { list, ladder } = this;
    const at = ladder.findIndex(([, need]) => need > ball.grab);
    const [now, need] = ladder[at] ?? [null];
    const from = at > 0 ? ladder[at - 1][1] : 0.03;
    const share = now === null ? 1 : clamp(Math.log(ball.size / from) / Math.log(need / from), 0, 1);
    const ring = `${(share * 100).toFixed(1)} 100`;
    if (ring !== this.ring) { this.ring = ring; $('ring').style.strokeDasharray = ring; }
    let reached = null;
    if (now !== this.next) {
      if (this.next !== null && this.next !== undefined) reached = this.next;
      this.next = now;
      $('next').hidden = now === null;
      if (now !== null) { this.icon($('nextIcon'), now); this.put('nextName', list[now].name); }
    }
    return reached;
  }

  /** How far down, in metres; nothing above ground. */
  depth(down) { this.put('depth', down >= 0.5 ? `${Math.round(down)} m down` : ''); }

  suns(n, all) { this.put('suns', `${n}/${all}`); }

  clock(left) {
    const s = Math.max(0, Math.ceil(left));
    const text = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    if (this.text.clock === text) return false;
    this.put('clock', text);
    $('clock').className = `clock${s <= 10 ? ' last' : ''}${s <= 45 && s > 10 ? ' late' : ''}`;
    return s <= 10;
  }

  find(kind, fresh, scale) {
    const { name } = this.list[kind];
    const thing = { kind, name: scale > 1.7 ? `Giant ${name.toLowerCase()}` : scale < 0.55 ? `Little ${name.toLowerCase()}` : name }; // eslint-disable-line no-nested-ternary
    if (fresh) this.finds.push(thing);
    const now = performance.now();
    if (!fresh && now < (this.holdFind ?? 0)) return;
    if (now < (this.nextFind ?? 0)) return;
    const shown = this.finds.length ? this.finds.pop() : thing;
    const isNew = fresh || shown !== thing;
    this.finds.length = Math.min(this.finds.length, 2);
    this.nextFind = now + 260;
    this.holdFind = isNew ? now + 1100 : now;
    this.icon($('findIcon'), shown.kind);
    this.put('findName', shown.name);
    $('find').className = `find show${isNew ? ' new' : ''}`;
    clearTimeout(this.findOff);
    this.findOff = setTimeout(() => $('find').classList.remove('show'), 2200);
  }

  cheer(text) {
    const c = $('cheer');
    c.classList.remove('show');
    c.textContent = text;
    c.getBoundingClientRect(); // starts the animation again
    c.classList.add('show');
  }

  hint(text) {
    if (text) $('hint').textContent = text;
    $('hint').classList.toggle('show', Boolean(text));
  }

  wish(w) {
    const el = $('wish');
    el.classList.remove('done');
    el.hidden = !w;
    if (!w) return;
    this.icon($('wishIcon'), w.kind);
    this.put('wishText', w.name);
    this.put('wishCount', `${w.have} of ${w.want} for +${w.gain} s`);
    if (w.have >= w.want) el.classList.add('done');
  }

  dash(share) {
    const v = `${Math.round(share * 100)}%`;
    if (v !== this.ready) { this.ready = v; $('dash').style.setProperty('--ready', v); }
  }

  sound(on) {
    $('sound').textContent = on ? 'Sound on' : 'Sound off';
    ['sound', 'mute'].forEach((id) => $(id).setAttribute('aria-pressed', String(on)));
  }

  title(saved) {
    const best = saved[this.level.best];
    $('best').textContent = best ? `Best ball ${sizeText(best).join(' ')}` : '';
    $('lead').textContent = this.level.lead;
    document.querySelectorAll('.levels button').forEach((b) => b.setAttribute('aria-pressed', String(b.id === this.level.id)));
    $('bookCount').textContent = saved.found.length ? `${saved.found.length}/${this.list.length}` : '';
  }

  over(r) {
    const [n, unit] = sizeText(r.size);
    $('overTitle').textContent = r.title;
    $('stars').innerHTML = [1, 2, 3].map((i) => `<svg viewBox="0 0 24 24" class="${r.stars >= i ? 'on' : ''}" aria-hidden="true">${STAR}</svg>`).join('');
    $('stars').setAttribute('aria-label', `${r.stars} of 3 stars`);
    $('overSize').textContent = `${n} ${unit}`;
    const rank = [...this.level.ranks].reverse().find(([s]) => r.size >= s)[1];
    $('overRank').textContent = `${r.best ? 'New best! ' : ''}As big as: ${rank}`;
    $('overThings').textContent = r.things;
    $('overKinds').textContent = r.kinds;
    $('overNew').textContent = r.fresh;
    $('overSuns').textContent = r.suns;
    $('overTop').replaceChildren(...r.top.map((k) => { const i = document.createElement('i'); i.className = 'icon'; i.title = this.list[k].name; return this.icon(i, k); }));
  }

  book(found) {
    const have = new Set(found);
    $('bookLine').textContent = `${have.size} of ${this.list.length} found`;
    $('shelf').replaceChildren(...this.list.map((k, i) => i).sort((a, b) => this.list[a].need - this.list[b].need).map((i) => {
      const f = document.createElement('figure');
      const known = have.has(this.list[i].id);
      f.className = known ? '' : 'hiddenOne';
      const pic = document.createElement('i');
      pic.className = 'icon';
      const name = document.createElement('figcaption');
      name.textContent = known ? this.list[i].name : '?';
      f.append(this.icon(pic, i), name);
      return f;
    }));
  }
}
