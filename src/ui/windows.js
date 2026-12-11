// Toggleable windows: character sheet, bags, spellbook, talents, quest log, settings, zone map. In a run with the start
// camp the quest log is the contract tracker (docs/specs/expedition.md 9.3; prep.js); the settings hold "Expedition map
// with start camp" (the map new runs get). Sound (audio.js, docs/specs/audio.md): mute and the master, effects and interface
// volumes, saved like every setting.
// D150 (owner 2026-11-14, text pass): talents show their points one way (no gate numbers or tree totals); the
// spellbook keeps the bar's "right-click a slot to clear it" (spell tooltips do not).
// R7-3 (draft): the menu's first row in a run is "Save and quit to title" (SAVE_QUIT: the run saved, the title offers it first).
import { h, clear, fmtNum, moneyEl, pct, lv, lvLearn, econShown } from './util.js'; // lv, lvLearn: Legacy's hero scale (identity off)
import { spellIcon, itemIcon, slotIcon, talentIcon, icon } from './icons.js'; // art A1: Lantern icons behind ?art=lantern
import { drawHumanoid, HERO_LOOKS } from './art-actors.js';
import { drawHero, lanternOn } from './looks.js'; // art A4: the character sheet's hero as the Lantern figure
import { tip, itemTip, spellTip, talentTip, SLOT_NAMES, hideIn } from './tooltip.js';
import { dragSource, dropTarget } from './hud.js';
import { buildMap } from './screens.js';
import { settings } from './settings.js';
import { DEMO_TEXT, demoOn } from './demo.js';
import { buildContractLog } from './prep.js';
import { resurrectText, econLine, AUTO_MODE, AUTO_PICK_LABEL, AUTO_PICK_NOTE, RESUME_TEXT, QUEST_LOG } from './ui-text.js';
import { flags } from './engine-bridge.js';
import { hints } from './onboarding.js';

const TREE_BG = {
  bladework: ['#3a3f4a', '#14161c'], shadowcraft: ['#2e2440', '#0e0a16'], venomcraft: ['#24361a', '#0a1208'],
  pyromancy: ['#4a1e10', '#160806'], rimecraft: ['#16324a', '#060e18'], arcanism: ['#2e1a4a', '#0c0618'],
  beastbond: ['#3a2c18', '#120c06'], marksmanship: ['#2c3a1e', '#0c1208'], wildcraft: ['#1e3a2e', '#08140e'],
};
/** Art overhaul A4 (draft): the trees' grounds in gouache under Lantern: no red (Pyromancy ember umber) and no violet (Arcanism
 * periwinkle, Shadowcraft dusk; violet is the Dimming's, D120). */
const TREE_BG_LANTERN = {
  bladework: ['#3e3b35', '#16140f'], shadowcraft: ['#303843', '#10131a'], venomcraft: ['#36421f', '#10160a'],
  pyromancy: ['#56311a', '#1a0e08'], rimecraft: ['#25494b', '#0b1a1c'], arcanism: ['#2e3568', '#0e1024'],
  beastbond: ['#47361f', '#160f07'], marksmanship: ['#3b4525', '#10140a'], wildcraft: ['#2b4537', '#0b1610'],
};

const num2 = (x) => (Math.round(x * 100) / 100).toLocaleString('en-US', { maximumFractionDigits: 2 });
const signPct = (x) => `${x >= 0 ? '+' : '−'}${(Math.round(Math.abs(x) * 1000) / 10).toLocaleString('en-US', { maximumFractionDigits: 1 })} %`;
/**
 * The character sheet's Damage block (owner feedback 2026-11-11 11:58): R.damageView's damage bonus, the main attack's
 * hit range and average with crits, the Hunter pet's; hover for the crit range and chance. No damage maths here.
 */
function damageBlock(dv) {
  const line = (cls, label, a, sub) => {
    const el = h('div.dmrow' + cls, h('span.dk', label), h('b.dr', `${fmtNum(a.lo)}–${fmtNum(a.hi)}`), h('span.da', `avg ${num2(a.avg)}`));
    el.dataset.lo = String(a.lo); el.dataset.hi = String(a.hi); el.dataset.avg = String(a.avg);
    tip(el, () => h('div', h('div.tt-name', label), h('div.tt-line', `A hit: ${fmtNum(a.lo)}–${fmtNum(a.hi)} damage`),
      h('div.tt-line', `A critical hit: ${fmtNum(a.critLo)}–${fmtNum(a.critHi)} (${pct(a.crit, 1)} chance, × ${a.critMult.toFixed(2)})`),
      h('div.tt-line', `Average per use: ${num2(a.avg)}, critical hits included`),
      a.pct ? h('div.tt-line', `Damage bonus on it: ${signPct(a.pct)}`) : null, sub ? h('div.tt-sub', sub) : null,
      h('div.tt-hint', 'On a foe of your level with no armour. Armour, level and misses change what lands.')));
    return el;
  };
  const bonus = h('span.dmbonus', h('span.dk', 'bonus'), h('b.dr', signPct(dv.pct)));
  bonus.dataset.pct = String(dv.pct);
  tip(bonus, () => h('div', h('div.tt-name', 'Damage bonus'), h('div.tt-line', 'Every bonus to your damage added up: talents, boons, elixirs and, in a fight, your buffs.'), h('div.tt-sub', `Now ${signPct(dv.pct)} on every attack`)));
  return h('div.dmgblock', h('div.dmhead', h('span', 'Damage'), bonus),
    line('.dmmain', dv.main.name, dv.main, `Your main attack, trained to level ${lv(dv.main.tl)}`),
    dv.pet ? line('.dmpet', `${dv.pet.name} (pet)`, dv.pet, 'Your pet\'s attack') : null);
}

/**
 * Bag slots that stay put (blind panel 2026-11-13, item 9: "bag items move after each equip"; the second click hit another
 * item). While the window is open, the bags show each item in the slot it had when the window last drew it: one that leaves
 * (equipped, used, sold, discarded) leaves a gap. Closing the bags forgets the layout, so they open compact. A new item that takes the engine's place of one that left (equipping over a worn piece puts the
 * old piece there) takes that one's slot; any other new item the first free slot. Pure. prev: the last result or null;
 * bag: the view's bag (items then nulls, the engine's order). Returns { uids (a uid or null per slot), order (the bag's uids) }.
 */
export function stableBag(prev, bag) {
  const cap = bag.length;
  const order = bag.map((it) => (it ? it.uid : null));
  const have = new Set(order.filter((u) => u != null));
  const slots = Array(cap).fill(null);
  if (prev) prev.uids.forEach((u, i) => { if (u != null && have.has(u) && i < cap) slots[i] = u; });
  const placed = new Set(slots.filter((u) => u != null));
  order.forEach((u, j) => {
    if (u == null || placed.has(u)) return;
    let at = -1;
    const gone = prev && prev.order ? prev.order[j] : null;
    if (gone != null && !have.has(gone)) { const k = prev.uids.indexOf(gone); if (k >= 0 && k < cap && slots[k] == null) at = k; }
    if (at < 0) at = slots.indexOf(null);
    if (at < 0) slots.push(u); else slots[at] = u; // more items than slots (never in the engine): none is lost
    placed.add(u);
  });
  return { uids: slots, order };
}

/**
 * R7-2 items 6 and 11 (draft): the quest log's block for an expedition zone: its known quest places (open first, then done, then
 * lost to the Dimming), each with its title and level, and the zone story's line where it pays (the zone's `story`: R.storyChain),
 * with its count and, once told, that the rare reward was given; sq: STORY_QUESTS (the rules table). Read from the map view only.
 */
function zoneQuests(v, sq = 3) {
  const z = v.zone; const mv = z.exp;
  const here = v.node && v.node.type === 'quest' ? v.node : null;
  const places = (mv.nodes || []).filter((n) => n.type === 'quest' && n.know !== 'none');
  const state = (n) => (n.done ? 'done' : n.lost || n.dimmed ? 'lost' : 'open');
  const order = { open: 0, done: 1, lost: 2 };
  places.sort((a, b) => order[state(a)] - order[state(b)] || (a.hops || 0) - (b.hops || 0));
  const box = h('div.ql', { style: { marginTop: '.4rem' } });
  box.appendChild(h('div.title.ql-h', { style: { fontSize: '1.5rem' } }, QUEST_LOG.head(z.name)));
  if (here) box.appendChild(h('div.ql-now', QUEST_LOG.now(here.title)));
  if (!places.length) box.appendChild(h('div.muted.ql-none', QUEST_LOG.none));
  for (const n of places) {
    const st = state(n);
    box.appendChild(h(`div.ql-row.${st}`, { dataset: { node: n.id, status: st } }, h('span.ql-t', n.title || QUEST_LOG.untitled), n.cl ? h('span.ql-l', ` · level ${lv(n.cl)}`) : null, h('span.ql-s', ` · ${QUEST_LOG.status[st]}`)));
  }
  if (z.story) box.appendChild(h('div.dim.ql-story', { dataset: { done: String(Math.min(sq, z.questsDone)), story: z.storyDone ? 'told' : 'open' } }, QUEST_LOG.storyLine(Math.min(sq, z.questsDone), sq, !!z.storyDone)));
  return box;
}

export function createWindows(root, ctx) {
  const layer = h('div#windows');
  root.appendChild(layer);
  const open = new Map(); // name -> element
  let ctxMenu = null;
  const bagMem = { key: null, prev: null }; // the bags' slots as last drawn (stableBag), per run

  function frame(name, title, sub, body) {
    const el = h('div.win.panel#win-' + name, h('div.wtitle', h('div', h('div.title', title), sub ? h('div.subtitle', sub) : null), closeX(name)), body);
    return el;
  }
  function closeX(name) { const b = h('button.xbtn', { 'aria-label': 'Close' }, '×'); b.addEventListener('click', () => close(name)); return b; }

  const builders = {
    character(v) {
      const p = v.player;
      const slotEl = (s) => {
        const it = p.equip[s];
        const el = h('div.slot' + (it ? '.q-' + it.rarity : ''), h('img', { src: it ? itemIcon(it) : slotIcon(s), alt: '' }));
        tip(el, () => (it ? itemTip(it, ctx, { compare: false, hint: v.legal.outOfCombat ? 'Right-click to unequip' : null }) : h('div', h('div.tt-name', SLOT_NAMES[s]), h('div.tt-sub', 'Empty'))));
        el.addEventListener('contextmenu', (e) => { e.preventDefault(); if (it) ctx.act({ type: 'UNEQUIP', slot: s }); });
        return el;
      };
      const model = h('div.model');
      if (lanternOn()) {
        // art overhaul A4 (draft): the hero as its Lantern figure (A2), whole and at its own proportions, on the painted ground of
        // lantern.css (.paperdoll .model.lg-fig), standing on an umber pool (style guide 3.6), lit from the upper right
        model.classList.add('lg-fig');
        const cv = h('canvas', { width: 420, height: 560 });
        model.appendChild(cv);
        const g = cv.getContext('2d');
        const pool = g.createRadialGradient(214, 524, 6, 214, 524, 132);
        pool.addColorStop(0, 'rgba(21,15,10,0.62)'); pool.addColorStop(0.45, 'rgba(21,15,10,0.36)'); pool.addColorStop(1, 'rgba(21,15,10,0)');
        g.fillStyle = pool; g.beginPath(); g.ellipse(214, 524, 132, 22, 0, 0, Math.PI * 2); g.fill();
        drawHero(g, 204, 522, 4.1, p.classId, { t: 1.2 });
      } else {
      const cv = h('canvas', { width: 520, height: 700 });
      model.appendChild(cv);
      const g = cv.getContext('2d');
      const bg = g.createRadialGradient(260, 260, 40, 260, 340, 420);
      bg.addColorStop(0, '#4a3a26'); bg.addColorStop(1, '#0c0a08'); g.fillStyle = bg; g.fillRect(0, 0, 520, 700);
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.ellipse(260, 640, 120, 20, 0, 0, Math.PI * 2); g.fill();
      drawHumanoid(g, 250, 636, 4.6, HERO_LOOKS[p.classId], { t: 1.2 });
      }
      const s = p.stats;
      const stat = (k, val) => h('div', h('span', k), h('b', val));
      // the damage block (owner feedback 2026-11-11 11:58): every number from the engine (R.damageView), none worked out here
      const dv = ctx.bridge.damageView ? ctx.bridge.damageView() : null;
      const perTip = (el, name, per) => { if (dv) tip(el, () => h('div', h('div.tt-name', name), per > 0 ? h('div.tt-line', `1 ${name} = +${num2(per)} damage on ${dv.main.name}`) : h('div.tt-line', `${name} does not add to ${dv.main.name}`), h('div.tt-sub', 'Average per use, critical hits included, on a foe of your level with no armour'))); return el; };
      const resName = { energy: 'Energy', mana: 'Mana', focus: 'Focus' }[p.res.kind];
      // resurrect charges (rules 9, M2 v3): what a death would use now; Second Breath not in the final fight
      const rt = resurrectText(p, !!(v.combat && v.combat.isBoss && !v.combat.over));
      const body = h('div', h('div.paperdoll', h('div.colslots', ['head', 'neck', 'chest', 'hands', 'legs'].map(slotEl)), model, h('div.colslots', ['feet', 'ring', 'trinket', 'weapon', 'offhand'].map(slotEl))),
        h('div.statgrid', stat('Health', `${fmtNum(p.hp)} / ${fmtNum(p.maxHp)}`), stat(resName, `${fmtNum(p.res.cur)} / ${fmtNum(p.res.max)}`),
          stat('Stamina', fmtNum(s.sta)), stat('Agility', fmtNum(s.agi)), stat('Intellect', fmtNum(s.int)), stat('Spirit', fmtNum(s.spi)),
          perTip(stat('Power', fmtNum(s.power)), 'Power', dv && dv.perPower), stat('Critical strike', pct(s.crit, 1)), stat('Dodge', pct(s.dodge, 1)), stat('Armor', fmtNum(s.armor)),
          perTip(stat('Weapon damage', fmtNum(s.wd || 0)), 'Weapon damage', dv && dv.perWd), stat('Crit damage', `× ${(s.critMult || 1.5).toFixed(2)}`),
          // D150 naming rule: the revive by its own name (Ember of Return), never "Resurrections"
          h('div.wide.resline', h('span', 'On death'), h('b', rt.list)), rt.note ? h('div.wide.resnote', rt.note) : null),
        dv ? damageBlock(dv) : null);
      return frame('character', `${p.name}`, `Level ${lv(p.level)} ${p.className}`, body);
    },
    bags(v) {
      const p = v.player;
      const grid = h('div.baggrid');
      // the slots stay put across equips (stableBag); data-uid names the item in each slot (browser checks)
      const key = `${v.seed}|${p.classId}|${p.name}`;
      const lay = stableBag(bagMem.key === key ? bagMem.prev : null, p.bag);
      bagMem.key = key; bagMem.prev = lay;
      const byUid = new Map(p.bag.filter(Boolean).map((it) => [it.uid, it]));
      lay.uids.map((u) => (u == null ? null : byUid.get(u) || null)).forEach((it) => {
        if (!it) { grid.appendChild(h('div.slot', { style: { cursor: 'default' } })); return; }
        const up = ctx.bridge.upgrade(it).up; // blind Legacy v2 (s0502): never for another class's main stat
        const el = h('div.slot.q-' + it.rarity, { dataset: { uid: it.uid } }, h('img', { src: itemIcon(it), alt: '' }), it.count > 1 ? h('span.cnt', String(it.count)) : null, up ? h('span.upg', '▲') : null);
        // blind panel 2026-11-13: an item's tip goes beside the grid, never over its neighbours
        tip(el, () => itemTip(it, ctx, { hint: it.kind === 'gear' ? 'Right-click to equip · click for options' : it.kind === 'consumable' ? 'Right-click to use · drag to the item bar' : 'Click for options' }), { avoid: '#win-bags .baggrid .slot' });
        el.addEventListener('contextmenu', (e) => { e.preventDefault(); quick(it); });
        el.addEventListener('click', (e) => { if (!ctx.ui.dragging) menu(e, it, v, el); });
        if (it.kind === 'consumable') dragSource(el, ctx, () => ({ kind: 'item', item: it, icon: itemIcon(it) }));
        grid.appendChild(el);
      });
      const used = p.bag.filter(Boolean).length;
      return frame('bags', 'Bags', `${used} / ${p.bag.length} slots`, h('div', grid, h('div.bagfoot', h('span.muted', 'Gold'), moneyEl(p.gold))));
    },
    spellbook(v) {
      const p = v.player; const d = ctx.data;
      const list = h('div.splist', p.spells.map((k) => {
        const sp = d.spells[k.id];
        const slot = p.bar.indexOf(k.id);
        const row = h('div.sprow' + (slot >= 0 ? '.onbar' : ''), h('img', { src: spellIcon(k.id, sp), alt: '' }), h('div', h('div.nm', sp.name), h('div.meta', `Rank ${k.rank}${sp.cd ? ` · ${sp.cd} round cooldown` : ''}`)), slot >= 0 ? h('span.pill', `Slot ${slot + 1}`) : h('span.pill.muted', 'Not on bar'));
        tip(row, () => spellTip(k.id, ctx, { hint: v.legal.outOfCombat ? 'Drag onto the action bar (slots 1–7); right-click a bar slot to clear it.' : 'Bar changes only out of combat' }));
        dragSource(row, ctx, () => (v.legal.outOfCombat ? { kind: 'spell', id: k.id, icon: spellIcon(k.id, sp) } : null));
        return row;
      }));
      const unknown = Object.values(d.spells).filter((s) => s.cls === p.classId && !(s.fx && (s.fx.meta || s.fx.talent)) && !p.spells.some((k) => k.id === s.id));
      const next = unknown.sort((a, b) => a.lvl - b.lvl).slice(0, 3);
      return frame('spellbook', 'Spellbook', `${p.spells.length} spells known · 7 bar slots`, h('div', list, next.length ? h('div.muted', { style: { padding: '0 1.4rem 1.2rem', fontSize: '1.15rem' } }, `Next at a trainer: ${next.map((s) => `${s.name} (${lvLearn(s.lvl)})`).join(', ')}`) : null));
    },
    talents(v) {
      const p = v.player; const d = ctx.data; const cls = d.classes[p.classId];
      const L = v.legal.talents || {};
      const trees = h('div.trees');
      for (const [treeId, treeName] of cls.trees) {
        const bgc = (lanternOn() ? TREE_BG_LANTERN : TREE_BG)[treeId] || ['#2a2a2a', '#0a0a0a'];
        const spent = (p.talentSpent || {})[treeId] || 0;
        const tiers = h('div.tiers');
        for (let tier = 1; tier <= 5; tier++) {
          // D150 (talents show points one way): no tier gate numbers; a locked talent's tooltip says what it needs
          const row = h('div.tier', h('span.gate', ''));
          for (const t of Object.values(d.talents).filter((x) => x.tree === treeId && x.tier === tier)) {
            const st = L[t.id] || { rank: p.talents[t.id] || 0 };
            const rank = p.talents[t.id] || 0;
            const cls2 = rank >= t.ranks ? '.max' : st.canSpend ? '.can' + (rank ? '.some' : '') : st.locked ? '.locked' : rank ? '.some' : '';
            const el = h('div.tal' + cls2, { dataset: { id: t.id } }, h('img', { src: talentIcon(t), alt: '' }), h('span.rk', `${rank}/${t.ranks}`));
            tip(el, () => talentTip(t, L[t.id], ctx));
            el.addEventListener('click', () => { if (st.canSpend) ctx.act({ type: 'SPEND_TALENT', talentId: t.id }); });
            row.appendChild(el);
          }
          tiers.appendChild(row);
        }
        trees.appendChild(h('div.tree', { dataset: { spent }, style: { background: `radial-gradient(ellipse at 50% 0%, ${bgc[0]}, ${bgc[1]} 80%)` } }, h('div.th', h('div.title', treeName)), tiers));
      }
      // engine-2026-11-15 UI need 6 (newcomer check s0108): the rule line is content's (texts.progress), filled from the engine
      const ru = ctx.data.rules || {}; const first = ru.talentFirst ?? 10; const step = ru.talentStep ?? 2;
      const pt = (ctx.data.content && ctx.data.content.texts && ctx.data.content.texts.progress) || {};
      // Legacy (legacy.md 1.8; draft line): points come with the hero's level, sometimes two at once; levels on the hero scale
      const legacy = p.heroLevel != null;
      const fillP = (t) => t.replace('{first}', String(legacy ? lv(first) : first)).replace('{step}', String(step));
      const rule = p.level < first ? fillP(pt.talents_locked || 'Talents unlock at level {first}.') : legacy ? fillP('Points come with your level from level {first}. Reset at a trainer.') : fillP(pt.talent_points || 'One point at level {first}, then one every {step} levels. Reset at a trainer.');
      const foot = h('div.talfoot', h('span', 'Unspent points: ', h('b', String(p.talentPoints))), h('span.muted', rule));
      return frame('talents', 'Talents', `${p.className} · level ${lv(p.level)}`, h('div', trees, foot));
    },
    questlog(v) {
      // R7-2 item 11 (draft; blind round 7 returning: "the quest log always read 'No active quest'"): on the expedition map a
      // quest is one fight at its place, so the log lists the zone's known quest places (open, done, lost) and the zone story
      // (only where it pays: R.storyChain via the zone's `story`; item 6); a run with the start camp keeps its contracts first
      // (expedition.md 9.3), the zone's quests under them
      const z = v.zone; const exp = !!(z && z.exp);
      if (v.contracts) return frame('questlog', 'Contracts', z ? z.name : null, h('div', buildContractLog(v, ctx), exp ? zoneQuests(v, ctx.data.rules.storyQuests) : null));
      const n = v.node;
      const body = h('div.col', { style: { padding: '1.2rem 1.6rem 1.6rem' } });
      if (n && n.type === 'quest') body.appendChild(h('div', h('div.title', { style: { fontSize: '1.6rem' } }, n.title), h('div.dim', n.text)));
      else if (!exp) body.appendChild(h('div.muted', 'No active quest. Quests are taken at quest places on the zone map.'));
      if (exp) body.appendChild(zoneQuests(v, ctx.data.rules.storyQuests));
      else if (z) { const sq = ctx.data.rules.storyQuests; body.appendChild(h('div', h('div.title', { style: { fontSize: '1.5rem', marginTop: '.6rem' } }, `${z.name}: story`), h('div.dim', `Complete ${sq} quests in this zone for a rare reward and bonus experience. Done: ${Math.min(sq, z.questsDone)} / ${sq}${z.storyDone ? ' (finished)' : ''}.`))); }
      return frame('questlog', 'Quest log', null, body);
    },
    settings() {
      const s = settings.all();
      const seg = (key, opts) => {
        const el = h('div.seg', opts.map(([val, label]) => { const b = h('button' + (s[key] === val ? '.on' : ''), label); b.addEventListener('click', () => { settings.set(key, val); refresh('settings'); }); return b; }));
        return el;
      };
      // reduceMotion shows what is in force (the system's setting until the player chooses)
      const on = (key) => (key === 'reduceMotion' ? settings.reduceMotion : !!s[key]);
      const LABEL = { speedrun: 'Speedrun mode', skipTravel: 'Skip travel scenes', shake: 'Screen shake', reduceMotion: 'Reduce motion', showLog: 'Combat log', devTools: 'Dev tools', soundMuted: 'Mute sound', autoWalk: AUTO_MODE.walk, autoPick: AUTO_PICK_LABEL };
      const devRow = flags.dev && ctx.bridge.mode === 'engine';
      // a volume slider (0-100 %): sets the setting as it moves; the window is not rebuilt while it is dragged
      const vol = (key, label) => {
        const cap = h('span', `${label} ${Math.round(s[key] * 100)} %`);
        const inp = h('input', { type: 'range', min: '0', max: '100', step: '5', value: String(Math.round(s[key] * 100)), 'aria-label': `${label} volume`, dataset: { sound: key }, style: { width: '8.6rem', accentColor: '#d9a441' } });
        inp.addEventListener('input', () => { settings.set(key, Number(inp.value) / 100); cap.textContent = `${label} ${inp.value} %`; });
        return h('label', { style: { display: 'flex', flexDirection: 'column', gap: '.2rem', fontSize: '1.2rem' } }, cap, inp);
      };
      const tog = (key) => { const b = h('div.toggle' + (on(key) ? '.on' : ''), { role: 'switch', 'aria-checked': on(key) ? 'true' : 'false', 'aria-label': LABEL[key] || key }, h('div.sw')); b.addEventListener('click', () => { settings.set(key, !on(key)); refresh('settings'); }); return b; };
      const hintsSeg = () => h('div.seg.hintseg', [[false, 'On'], [true, 'Off']].map(([off, label]) => { const b = h('button' + (hints.off === off ? '.on' : ''), label); b.addEventListener('click', () => { if (ctx.coach) ctx.coach.setOff(off); else hints.setOff(off); refresh('settings'); }); return b; }));
      const resetHints = h('button.btn.small', { type: 'button' }, 'Reset hints');
      resetHints.addEventListener('click', () => { if (ctx.coach) ctx.coach.reset(); else hints.reset(); ctx.toast('Every first-time hint shows again.', 'info'); refresh('settings'); });
      const guideAgain = h('button.btn.small', { type: 'button' }, 'Play the guide again');
      guideAgain.addEventListener('click', () => { ctx.act({ type: 'GUIDE_AGAIN' }).then((r) => { if (r && r.ok) ctx.toast(ctx.view.phase === 'CREATE' ? 'This run is the guided run.' : 'Your next run is the guided run.', 'good'); }); });
      // Legacy (legacy.md 1.5; engine-2026-11-18 UI need 7; draft lines): "Abandon run" in a Legacy run, asked once: the
      // first click asks, the second sends ABANDON_RUN (the run ends as a death where the hero stands; the summary pays)
      const vv = ctx.view;
      const canAbandon = ctx.bridge.mode === 'engine' && vv.player && vv.player.heroLevel != null && !['CREATE', 'SUMMARY'].includes(vv.phase);
      let abandonRow = null;
      if (canAbandon) {
        const ab = h('button.btn.small', { type: 'button', dataset: { abandon: 'ask' } }, 'Abandon run');
        const note = h('div.muted', 'Ends this run where your hero stands, as a death.');
        ab.addEventListener('click', () => {
          // Economy v2 (legacy.md 4.7 E6.3; content abandon_confirm, draft): the confirmation says what is kept and lost
          const ask = econShown() ? `${econLine(ctx.data.content && ctx.data.content.texts, 'abandon_confirm')} Click again to end it.` : 'Abandon this run? Click again to end it.';
          if (ab.dataset.abandon === 'ask') { ab.dataset.abandon = 'sure'; ab.classList.add('danger'); ab.textContent = 'Abandon: click again'; note.textContent = ask; return; }
          ab.disabled = true; close('settings'); ctx.act({ type: 'ABANDON_RUN' });
        });
        abandonRow = h('div.setrow.abandon', h('div', h('div', 'Abandon run'), note), ab);
      }
      // R7-3 (draft; blind round 7 returning: "no Save and quit"): every run in progress, one click (nothing is lost): the run is
      // saved as it stands and the title offers it first (Continue)
      let quitRow = null;
      if (ctx.bridge.mode === 'engine' && vv.player && !['CREATE', 'SUMMARY'].includes(vv.phase)) {
        const qb = h('button.btn.small', { type: 'button', dataset: { savequit: '1' } }, 'Save and quit');
        qb.addEventListener('click', () => { qb.disabled = true; close('settings'); ctx.act({ type: 'SAVE_QUIT' }); });
        quitRow = h('div.setrow.savequit', h('div', h('div', RESUME_TEXT.quit), h('div.muted', RESUME_TEXT.quitNote)), qb);
      }
      // the demo (demo.md 2.4; draft lines): "Start over", asked once: the first click asks, the second clears the demo's keys
      // (heroes, Legacy unlocks, hints, history, settings) and returns to hero select with a new profile
      let startOverRow = null;
      if (ctx.data.demo && ctx.bridge.mode === 'engine') {
        const so = h('button.btn.small', { type: 'button', dataset: { startover: 'ask' } }, DEMO_TEXT.startOver);
        const note = h('div.muted', DEMO_TEXT.startOverNote);
        so.addEventListener('click', () => {
          if (so.dataset.startover === 'ask') { so.dataset.startover = 'sure'; so.classList.add('danger'); so.textContent = DEMO_TEXT.startOverConfirm; note.textContent = DEMO_TEXT.startOverAsk; return; }
          so.disabled = true; close('settings');
          ctx.act({ type: 'START_OVER' }).then((r) => {
            if (!r || !r.ok) return;
            settings.resetAll();
            if (ctx.coach) { ctx.coach.setOff(false); ctx.coach.reset(); } else { hints.setOff(false); hints.reset(); }
            if (ctx.ui.closeMeta) ctx.ui.closeMeta();
          });
        });
        startOverRow = h('div.setrow.startover', h('div', h('div', DEMO_TEXT.startOver), note), so);
      }
      const body = h('div.col', { style: { padding: '1rem 1.6rem 1.6rem', gap: 0 } },
        quitRow,
        abandonRow,
        h('div.setrow', h('div', h('div', 'Animation speed'), h('div.muted', 'Space or a click skips to the end of the hit on screen. A key pressed while a round plays becomes your next action.')), seg('speed', [[1, '1×'], [2, '2×'], [4, '4×'], [0, 'Instant']])),
        h('div.setrow', h('div', h('div', 'Speedrun mode'), h('div.muted', 'Instant animations, no travel scenes, fast autoplay.')), tog('speedrun')),
        h('div.setrow', h('div', 'Skip travel scenes'), tog('skipTravel')),
        // R5-2c E1 (draft): Autoplay's mode, kept between runs
        h('div.setrow', h('div', h('div', AUTO_MODE.walk), h('div.muted', 'Autoplay also walks the map. Off: Autoplay plays the fights only.')), tog('autoWalk')),
        h('div.setrow', h('div', h('div', AUTO_PICK_LABEL), h('div.muted', AUTO_PICK_NOTE)), tog('autoPick')), // R6-1 item 6 (draft)
        h('div.setrow', h('div', h('div', 'Autoplay pace'), h('div.muted', 'Pause between autoplay rounds.')), seg('autoDelay', [[700, 'Calm'], [350, 'Normal'], [120, 'Quick'], [40, 'Rush']])),
        h('div.setrow', h('div', 'Screen shake'), tog('shake')),
        h('div.setrow', h('div', h('div', 'Reduce motion'), h('div.muted', 'No screen shake, smaller recoil, numbers without the slam.')), tog('reduceMotion')),
        h('div.setrow', h('div', 'Combat log'), tog('showLog')),
        // M3 (m3-onboarding.md 3.1, 2.2): first-time hints on or off, all of them again, and the guided run again
        h('div.setrow', h('div', h('div', 'Hints'), h('div.muted', 'One short line the first time you meet something new.')), hintsSeg()),
        h('div.setrow', h('div', 'First-time hints and the guide'), h('div', { style: { display: 'flex', gap: '.6rem' } }, resetHints, guideAgain)),
        h('div.setrow', h('div', h('div', 'Mute sound'), h('div.muted', 'Sound starts with your first click or key. Everything it tells you is also on screen.')), tog('soundMuted')),
        h('div.setrow', h('div', 'Volume'), h('div', { style: { display: 'flex', gap: '1.2rem' } }, vol('soundMaster', 'Master'), vol('soundSfx', 'Effects'), vol('soundUi', 'Interface'))),
        // the Dev menu (dev-menu.js): one line, so the window keeps clear of the Heat meter (#win-settings.dev); none with
        // ?dev=0 or the mock engine
        devRow ? h('div.setrow', h('div', 'Dev tools (the DEV tab and the ` key)'), tog('devTools')) : null,
        startOverRow,
        // D116: new runs start at the start camp on the expedition map; the classic map (old) is in the Dev menu only (World)
        h('div', { style: { marginTop: '1.2rem' } }, h('div.title', { style: { fontSize: '1.5rem', marginBottom: '.6rem' } }, 'Keys'),
          h('div.keys', h('span.kbd', '1–7'), 'Spells', h('span.kbd', '8 9 0'), 'Items', h('span.kbd', 'A'), 'Basic attack', h('span.kbd', 'Tab'), 'Next target',
            h('span.kbd', 'Z'), 'Autoplay', h('span.kbd', 'V'), 'Speed', h('span.kbd', 'F F'), 'Flee', h('span.kbd', 'X'), 'Pass', h('span.kbd', 'Space'), 'Skip a hit / take loot',
            h('span.kbd', 'C B P'), 'Character, bags, spells', h('span.kbd', 'N L M'), 'Talents, quests, map')),
        demoOn(ctx) ? null : h('div.muted', { style: { marginTop: '1.2rem', fontSize: '1.1rem' } }, `Engine: ${ctx.bridge.mode}${globalThis.__BUILD__ ? ` · build ${globalThis.__BUILD__}` : ''}`)); // L4: not in the demo
      const win = frame('settings', 'Menu and settings', null, body);
      if (devRow) win.classList.add('dev');
      return win;
    },
    map(v) {
      // an expedition zone has no rows: its map is the fog map (zone.exp), read-only here
      if (!v.zone || (!v.zone.exp && (!v.zone.rows || !v.zone.rows.length))) return frame('map', 'Map', null, h('div.muted', { style: { padding: '2rem' } }, 'No zone map here.'));
      const el = buildMap(v, ctx, true);
      el.classList.add('win');
      return el;
    },
  };

  function quick(it) {
    if (it.kind === 'gear') ctx.act({ type: 'EQUIP', uid: it.uid });
    else if (it.kind === 'consumable') ctx.act({ type: 'USE_ITEM', uid: it.uid });
  }
  function menu(e, it, v, slotEl = null) {
    closeMenu();
    const items = [];
    const ooc = v.legal.outOfCombat;
    if (it.kind === 'gear') items.push(['Equip', ooc, () => ctx.act({ type: 'EQUIP', uid: it.uid })]);
    if (it.kind === 'consumable') {
      const c = ctx.data.consumables[it.id];
      if (c && (c.use === 'out' || c.use === 'both')) items.push(['Use', ooc, () => ctx.act({ type: 'USE_ITEM', uid: it.uid })]);
      if (c && (c.use === 'combat' || c.use === 'both')) {
        for (let s = 0; s < 3; s++) items.push([`Put on item slot ${['8', '9', '0'][s]}`, ooc, () => ctx.act({ type: 'SET_ITEM_BAR', slot: s, itemId: it.id })]);
      }
    }
    items.push(['Discard', ooc, () => ctx.act({ type: 'DISCARD', uid: it.uid })]);
    ctxMenu = h('div.ctxmenu.panel', items.map(([label, ok, fn]) => { const b = h('button', label); b.disabled = !ok; b.addEventListener('click', () => { closeMenu(); fn(); }); return b; }));
    ctxMenu.style.left = `${e.clientX}px`; ctxMenu.style.top = `${e.clientY}px`;
    document.body.appendChild(ctxMenu);
    // keep the whole menu inside the window: its size grows with the UI scale and the number of entries. Blind panel
    // 2026-11-13: it covered the clicked item and its neighbours; it now opens beside the bag grid, level with the slot
    // (left of the grid, else right, below, above), and at the pointer only when none of those fits
    const r = ctxMenu.getBoundingClientRect(); const pad = 6; const W = window.innerWidth; const H = window.innerHeight;
    const fits = ([x, y]) => x >= pad && y >= pad && x + r.width <= W - pad && y + r.height <= H - pad;
    const grid = slotEl && slotEl.closest('.baggrid');
    const g = grid ? grid.getBoundingClientRect() : null; const sr = slotEl ? slotEl.getBoundingClientRect() : null;
    const yAt = sr ? Math.max(pad, Math.min(sr.top, H - r.height - pad)) : 0;
    const spots = g && sr ? [[g.left - r.width - 8, yAt], [g.right + 8, yAt], [sr.left, g.bottom + 8], [sr.left, g.top - r.height - 8]] : [];
    const at = spots.find(fits) || [Math.max(pad, Math.min(e.clientX, W - r.width - pad)), Math.max(pad, Math.min(e.clientY, H - r.height - pad))];
    ctxMenu.style.left = `${Math.round(at[0])}px`; ctxMenu.style.top = `${Math.round(at[1])}px`;
    setTimeout(() => window.addEventListener('pointerdown', onAway), 0);
  }
  function onAway(e) { if (ctxMenu && !ctxMenu.contains(e.target)) closeMenu(); }
  function closeMenu() { if (ctxMenu) { ctxMenu.remove(); ctxMenu = null; window.removeEventListener('pointerdown', onAway); } }

  function render(name) {
    const v = ctx.view; if (!v.player && name !== 'settings') return null;
    const el = builders[name](v);
    const old = open.get(name);
    if (old) old.replaceWith(el); else layer.appendChild(el);
    open.set(name, el);
    return el;
  }
  // R5-1 item 10 (draft): the bags have one fixed place (style.css #win-bags), left of the right-hand panels: no placement
  // by what is open, so they never open elsewhere or jump when a panel closes (newcomer check 2026-11-15 s0028 still holds:
  // they do not cover the loot window's Continue)
  function refresh(name) { if (open.has(name)) render(name); }
  function toggle(name) { if (open.has(name)) close(name); else openWin(name); }
  function openWin(name) {
    if (!builders[name]) return;
    // in an expedition run the fog map is the map screen itself: on that screen M says so instead of a second copy
    const v = ctx.view;
    if (name === 'map' && v && v.phase === 'MAP' && v.zone && v.zone.exp) { ctx.toast('The zone map is the screen you are on. M opens it in fights, places and the hub.', 'info'); return; }
    if (name === 'talents' || name === 'settings' || name === 'map') for (const n of ['talents', 'settings', 'map']) if (n !== name) close(n);
    if (name === 'character' || name === 'spellbook' || name === 'questlog') for (const n of ['character', 'spellbook', 'questlog']) if (n !== name) close(n);
    if (name === 'bags' && !open.has('bags')) bagMem.prev = null; // a fresh open shows the bags compact (the engine's order)
    if (name === 'bags' && ctx.hud) ctx.hud.noteNewItems(0); // newcomer check 2026-11-15: the "+N items" note is read
    render(name);
  }
  // a tip of something in the window goes with it (blind panel 2026-11-13: a bag item's tip stayed after B closed the bags)
  // blind round 2 (ui-2026-11-14e 2.3): the gaps that equips leave in the bags (stableBag keeps slots put while the window is
  // open, so a second click hits the item it aimed at) close up when the bags close: the next open is compact
  function close(name) { const el = open.get(name); if (el) { hideIn(el); el.remove(); open.delete(name); } if (name === 'bags') bagMem.prev = null; closeMenu(); }
  function closeAll() { for (const n of [...open.keys()]) close(n); }
  function update() { for (const n of open.keys()) render(n); }
  return { toggle, open: openWin, close, closeAll, update, isOpen: (n) => open.has(n), anyOpen: () => open.size > 0 };
}
