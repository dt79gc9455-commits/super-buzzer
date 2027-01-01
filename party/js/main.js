/* Zinzin Party : menu, tableau de bord et déroulement d'une partie en solo.
   Les règles sont dans shared/party.js : ici, on répond à ce que le moteur attend, puis on montre ses événements. */
'use strict';
{
const $ = (id) => document.getElementById(id), { Party, CFG, MINIS, LEVELS, distances } = ZPEngine, { BOARDS } = ZPBoards, S = Scene, params = new URLSearchParams(location.search);
const LEVEL_NAMES = ['Tranquille', 'Sport', 'Zinzin'], TITLE_NAMES = { minijeux: 'Roi des mini-jeux', marcheur: 'Grand marcheur', depensier: 'Dépensier', malchanceux: 'Malchanceux' };
const TITLE_WHY = { minijeux: ['le plus de pièces gagnées en mini-jeu', 'pièce'], marcheur: ['le plus de cases parcourues', 'case'], depensier: ['le plus de pièces dépensées à la boutique', 'pièce'], malchanceux: ['le plus d\'arrêts sur une case rouge', 'arrêt'] };
const COIN = '<svg class="ic" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8.6" fill="#ffc21f" stroke="#2a1a2e" stroke-width="2"/><path d="M6.300 12.200c-.7-3 1.700-5.700 4.600-5.500 2.500.2 3.400 2.600 2 4.700-1.500 2.200-5.900 3.700-6.600.8z" fill="#f28a00"/><path d="M10.800 6.600c.6-1.500 2-1.900 3.200-1.500-.5 1.200-1.800 1.900-3.200 1.500z" fill="#2fa84a"/></svg>', CROWN_ICON = '<svg class="ic" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 17 1.900 6.500l4.700 3.700L10 3.500l3.400 6.700 4.700-3.700L17 17z" fill="#ffc21f" stroke="#2a1a2e" stroke-width="2" stroke-linejoin="round"/><circle cx="10" cy="13" r="1.900" fill="#e3143c"/><circle cx="5.600" cy="13.400" r="1.200" fill="#1f6fe0"/><circle cx="14.400" cy="13.400" r="1.200" fill="#1e8f3e"/></svg>';
// Objets : ce qu'ils font, en peu de mots
const TOOLS = { miel: 'Posé sur ta case, il arrête le prochain qui passe', bulle: 'Te protège du prochain objet', piment: `+${CFG.chili} cases au dé`, balle: 'Échange ta place avec un joueur au hasard', orage: `Les autres avancent de ${CFG.storm} cases au plus`, abeille: `Vole ${CFG.sting} pièces à un joueur`, trio: `Lance ${CFG.trio} dés !` };
let board = BOARDS[0], icons = {}, faces = [], g = null, me = null, shown = {}, fast = false, free = false, online = null; // online : { away, quit } pendant une partie en ligne

/* ---------- Réglages mémorisés et menu ---------- */
const save = (() => { try { return JSON.parse(localStorage.getItem('zinzin-party')) || {}; } catch (e) { return {}; } })(), pickN = (v, n, d) => (Number.isInteger(v) && v >= 0 && v < n ? v : d);
const sel = { boards: pickN(save.boards, BOARDS.length, 0), racers: pickN(save.racers, RACERS.length, 0), rounds: pickN(save.rounds, 3, 0), level: pickN(save.level, 3, 1) };
// Change de plateau ; tout le reste (flèches, distances, décor) suit « board ».
function useBoard(id, night) { const day = ZPBoards.get(id) || BOARDS[0], b = (night && day.nuit) || day; if (b === S.world?.board) return; board = b; S.load(b); S.world.setCrown(b.couronnes[0]); }
function radio(id, list) {
  const host = $(id); host.innerHTML = list.map((h, i) => `<button role="radio" aria-checked="${sel[id] === i}" tabindex="${sel[id] === i ? 0 : -1}">${h}</button>`).join('');
  const choose = (i) => { sel[id] = i; if (id === 'boards') { useBoard(BOARDS[i].id); Son.prepare(board.id); } [...host.children].forEach((b, j) => { b.setAttribute('aria-checked', String(i === j)); b.tabIndex = i === j ? 0 : -1; }); host.children[i].focus(); try { localStorage.setItem('zinzin-party', JSON.stringify(sel)); } catch (e) { /* stockage indisponible */ } };
  [...host.children].forEach((b, i) => { b.onclick = () => choose(i); b.onkeydown = (e) => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); choose((i + d + list.length) % list.length); } }; });
}
// Partie en cours, gardée sur l'appareil à chaque fois que le moteur attend une réponse. Une sauvegarde illisible est ignorée.
const GAME = 'zinzin-party-jeu', store = (v) => { try { if (v) localStorage.setItem(GAME, JSON.stringify(v)); else localStorage.removeItem(GAME); return true; } catch (e) { return false; } };
let kept = false, seen = [], playing = null; // kept : la partie affichée est bien enregistrée ; seen : mini-jeux dont les règles ont été lues ; playing : mini-jeu en cours
function stored() {
  try {
    const d = JSON.parse(localStorage.getItem(GAME)), s = d && d.s; if (s && Array.isArray(s.minis) && Array.isArray(s.bag)) { for (const k of ['minis', 'bag']) s[k] = s[k].filter((id) => id !== 'quiz'); if (s.wait && s.wait.game === 'quiz') s.wait.game = 'pile-dix'; } // Quiz Éclair, retiré le 27 décembre : la partie en cours continue sans lui
    if (!s || s.v !== 1 || !ZPBoards.get(s.board) || !s.wait || s.result || !Array.isArray(s.bag) || s.players.length !== CFG.players || !s.players.some((p) => p.id === d.me && !p.bot)) return null;
    return s.players.every((p) => RACERS[p.racer] && ZPBoards.get(s.board).cases[p.pos] && Number.isFinite(p.coins)) && s.minis.every((id) => ZPMinis[id]) ? d : null;
  } catch (e) { return null; }
}
const pic = (type) => { const c = document.createElement('canvas'); c.width = c.height = 80; drawCase(c.getContext('2d'), 80, type); return c.toDataURL(); };
let pics = null;
const help = () => { pics = pics || ['bleue', 'rouge', 'surprise', 'boutique', 'duel', 'tremplin'].map((t) => [pic(t), CASES[t].name, { bleue: '3 pièces de plus', rouge: '3 pièces de moins', surprise: 'bonne ou mauvaise', boutique: 'achète un objet', duel: 'défie un joueur', tremplin: 'saute plus loin' }[t]]); return card(`<h3>Comment jouer</h3><ol class="how"><li>Arrête le dé et avance sur le plateau.</li><li>Après chaque tour, gagne des pièces dans un mini-jeu. Le tout premier décide qui commence.</li><li>Va à la Couronne ${CROWN_ICON} et achète-la : ${CFG.crownPrice} pièces ${COIN}.</li><li>À la fin, 2 Couronnes bonus sont offertes, puis le plus de Couronnes gagne !</li>${board && board.volcan ? '<li>Tous les 4 tours, le <b>sirop</b> déborde : il emporte ceux qui sont sur les cases cerclées de rouge.</li>' : ''}${board && board.pingouin ? `<li>Passe sur la case du <b>pingouin</b> : ${CFG.fish} pièces !</li>` : ''}${board && board.peage ? '<li>Les <b>raccourcis</b> à travers la crème se paient.</li>' : ''}${board && board.def.theme === 'manoir' ? '<li>À la moitié de la partie, <b>minuit</b> sonne : les cases changent et on marche dans l\'autre sens.</li>' : ''}</ol><div class="cases">${pics.map(([src, n, t]) => `<div><img src="${src}" alt=""><b>${n}</b><span>${t}</span></div>`).join('')}</div><div class="row"><button class="big">Compris</button></div>`); };
$('help').onclick = () => help();
// Son : deux réglages séparés, qu'on entend tout de suite
const sound = () => { const seg = (k, t) => `<div class="son"><b id="son-${k}">${t}</b><div class="seg" role="radiogroup" aria-labelledby="son-${k}">${['Coupé', 'Doux', 'Fort'].map((n, i) => `<button role="radio" data-k="${k}" data-n="${i}" aria-checked="${Son.reglages[k] === i}">${n}</button>`).join('')}</div></div>`; return card(`<h3>Son</h3>${seg('musique', 'Musique')}${seg('bruits', 'Bruitages')}<p>Tu n'entends rien ? Regarde si ton téléphone est en silencieux.</p><div class="row"><button class="big">Compris</button></div>`, (b) => { if (!b.dataset.k) return true; Son.regle(b.dataset.k, Number(b.dataset.n)); for (const x of b.parentNode.children) x.setAttribute('aria-checked', String(x === b)); return false; }); };
$('sound').onclick = sound;
const home = (v) => { $('home').hidden = !v; $('setup').hidden = v; $('menu').classList.toggle('poster', v); $('menu').classList.toggle('set', !v); }; // accueil avec l'affiche, puis réglages de la partie
function menu() {
  Son.bas(false); Son.air('menu'); S.clear(); useBoard(BOARDS[sel.boards].id); S.setWide(true); $('game').hidden = true; $('menu').hidden = false; home(true); S.world.setCrown(board.couronnes[0]); S.world.showCrown(true);
  radio('boards', BOARDS.map((b) => b.name)); radio('racers', RACERS.map((r, i) => `<img src="${faces[i]}" alt="">${r.name}`)); radio('rounds', CFG.rounds.map((n) => n + ' tours')); radio('level', LEVEL_NAMES);
  const d = stored(); $('resume').hidden = !d; $('go').classList.toggle('alt', !!d); $('go').textContent = d ? 'Nouvelle' : 'Jouer'; if (d) $('resume').textContent = `Reprendre (tour ${d.s.round}/${d.s.rounds})`;
}
$('resume').onclick = () => { const d = stored(); if (d) start(d); else menu(); };
$('go').onclick = async () => { if (!stored() || await card('<h3>Nouvelle partie ?</h3><p>Ta partie en cours sera effacée.</p><div class="row"><button class="big" data-v="1">Commencer</button><button data-v="">Retour</button></div>')) { home(false); $('play').focus({ preventScroll: true }); } };
$('play').onclick = () => start(); $('back').onclick = () => home(true);
let genre = 'solo'; // l'onglet ouvert dans la liste des mini-jeux
$('minis').onclick = async () => { // jouer à un seul mini-jeu, sans le plateau
  const show = (k) => { genre = k; for (const b of $('card-in').querySelectorAll('[data-genre]')) b.setAttribute('aria-checked', String(b.dataset.genre === k)); $('card-in').querySelector('.pick').innerHTML = Minis.list.filter((m) => ZPEngine.MINIS.find((q) => q.id === m.id).kind === k).map((m) => `<button data-v="${m.id}">${m.name.replace(/ ([!?])/g, '\u00a0$1')}</button>`).join(''); };
  const wait = card(`<h3>Choisis un mini-jeu</h3><div class="genres" role="radiogroup" aria-label="Sorte de mini-jeu">${[['solo', 'Chacun pour soi'], ['team', '2 contre 2'], ['giant', '1 contre 3']].map(([k, t]) => `<button role="radio" data-genre="${k}">${t}</button>`).join('')}<button data-v="">Retour</button></div><div class="pick"></div>`, (b) => (b.dataset.genre ? (show(b.dataset.genre), false) : true)); show(genre); const id = await wait; if (!id) return;
  const list = [sel.racers, ...RACERS.map((_, i) => i).filter((i) => i !== sel.racers).sort(() => Math.random() - .5).slice(0, 3)]; $('menu').hidden = true; free = true; playing = ZPMinis[id]; S.speed = TEST; let skipRules = false, again;
  do { again = (await Minis.run({ game: ZPMinis[id], me: RACERS[sel.racers].id, faces, seed: Math.floor(Math.random() * 1e9), players: list.map((r, i) => ({ id: RACERS[r].id, name: RACERS[r].name, racer: r, bot: i ? LEVELS[sel.level] : null })), onPause: pause, skipRules, free })).again; skipRules = true; } while (again);
  free = false; playing = null; menu();
};

/* ---------- Tableau de bord : il suit les événements, pas l'état du moteur, qui a déjà tout calculé ---------- */
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';'), who = (id) => shown[id], name = (id) => (id === me ? 'Toi' : who(id).name);
const order = () => Object.values(shown).sort((a, b) => b.crowns - a.crowns || b.coins - a.coins), place = (p) => 1 + order().filter((q) => q.crowns > p.crowns || (q.crowns === p.crowns && q.coins > p.coins)).length;
// Rappel de la surprise du plateau, sous le numéro du tour
function wonder() {
  const w = $('wonder'), p = S.pilots.get(me); w.hidden = !board.train && !board.volcan && !board.nuit && !board.pingouin; if (w.hidden) return; let t = '', hot = false;
  if (board.train) { const d = p ? distances(board, p.at)[board.train[(S.world.train.at + 1) % board.train.length]] : 0; t = d ? `Train : arrêt à ${d} case${d > 1 ? 's' : ''}` : 'Le train arrive ici !'; hot = !d; }
  else if (board.nuit) { hot = nightLeft === 1; t = hot ? 'Minuit au prochain tour !' : `Minuit dans ${nightLeft} tours`; }
  else if (board.pingouin) { const d = p ? distances(board, p.at)[S.world.ami.at] : 0; t = `Pingouin à ${d} case${d > 1 ? 's' : ''}`; hot = d > 0 && d <= CFG.dice; }
  else { hot = lavaLeft === 1; t = hot ? 'Sirop au prochain tour !' : `Sirop dans ${lavaLeft} tours`; }
  w.textContent = t; w.classList.toggle('hot', hot);
}
function hud(active) {
  wonder();
  if (active !== undefined) for (const id in shown) shown[id].on = id === active;
  $('players').innerHTML = g.s.order.map((id) => { const p = who(id), n = place(p); return `<li data-id="${id}" class="${p.on ? 'on' : ''}"><img src="${faces[p.racer]}" alt=""><div><span class="n">${esc(p.name)}${id === me ? ' (toi)' : online && online.away.has(id) ? ' (robot)' : ''}</span><span class="v"><span>${CROWN_ICON}${p.crowns}</span><span>${COIN}${p.coins}</span></span></div>${p.items.length ? `<span class="it" aria-label="Objets : ${p.items.map((k) => ITEMS[k].name).join(', ')}">${p.items.map((k) => `<img src="${icons[k]}" alt="">`).join('')}</span>` : ''}<span class="pl" aria-label="Place">${n}${n === 1 ? 'er' : 'e'}</span></li>`; }).join('');
}
let bannerNo = 0; // ms : temps d'affichage ; sans ms, reste jusqu'au suivant
async function say(text, ms = 1100, gold = false) { const n = ++bannerNo, b = $('banner'); b.textContent = text; b.classList.toggle('gold', gold); b.classList.add('on'); if (ms) { await S.wait(ms); if (n === bannerNo) b.classList.remove('on'); } }
const hush = () => { bannerNo++; $('banner').classList.remove('on'); };
function float(id, text, bad) { const b = document.createElement('b'), p = S.pilots.get(id); b.textContent = text; b.className = bad ? 'bad' : ''; b.style.opacity = '0'; $('float').append(b); S.tween(1000, (k) => { const [x, y] = S.project(p.root.position, 3 + k * 1.1); b.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%) scale(${Math.min(1, .5 + k * 4)})`; b.style.opacity = String(Math.min(1, (1 - k) * 3)); }).then(() => b.remove()); }
let steps = null; // { id, n } : pas restants affichés au-dessus du pilote
S.onframe = () => {
  if (steps) { const [x, y] = S.project(S.pilots.get(steps.id).root.position, 3.3); $('left').style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`; }
  if (arrows.length) layArrows();
};
const count = (id, n) => { steps = n ? { id, n } : null; $('left').hidden = !n; $('left').textContent = n || ''; };

/* Vitesse : les robots vont plus vite que toi, et le bouton accélère tout ce qui n'est pas ton tour. */
const TEST = Number(params.get('vitesse')) || 1; // pour les essais automatiques
const pace = (id) => { S.speed = TEST * (online ? 1.5 : id === me ? 1 : fast ? 4 : 2.3); }; // en ligne : même vitesse pour tous
$('fast').onclick = () => { fast = !fast; $('fast').setAttribute('aria-pressed', String(fast)); if (g && g.s.wait && !waiting) pace(current); };
const setMap = (v) => { S.setWide(v); $('map').setAttribute('aria-pressed', String(v)); $('map').textContent = v ? 'Revenir' : 'Voir le plateau'; };
$('map').onclick = () => setMap(!S.wide);

/* ---------- Cartes et choix du joueur ---------- */
let current = null, waiting = false;
function card(html, onPick) { // renvoie la valeur data-v du bouton touché
  return new Promise((ok) => {
    const back = document.activeElement; $('card-in').innerHTML = html; $('card').hidden = false; const first = $('card-in').querySelector('.big') || $('card-in').querySelector('button'); first.focus({ preventScroll: true });
    $('card-in').onclick = (e) => { const b = e.target.closest('button'); if (!b || (onPick && onPick(b) === false)) return; $('card').hidden = true; $('card-in').onclick = null; if (back && back.isConnected) back.focus({ preventScroll: true }); ok(b.dataset.v); };
  });
}
$('card').addEventListener('keydown', (e) => { if (e.key !== 'Tab') return; const l = [...$('card-in').querySelectorAll('button')], i = l.indexOf(document.activeElement); e.preventDefault(); l[(i + (e.shiftKey ? -1 : 1) + l.length) % l.length].focus(); });
const pressed = (el) => new Promise((ok) => { el.hidden = false; el.focus({ preventScroll: true }); const key = (e) => { if ((e.key === ' ' || e.key === 'Enter') && $('card').hidden && (document.activeElement === el || document.activeElement === document.body)) { e.preventDefault(); done(); } }, done = () => { el.onclick = null; removeEventListener('keydown', key); el.hidden = true; ok(); }; el.onclick = done; addEventListener('keydown', key); });

let arrows = []; // [{ el, to }] : une flèche par chemin, posée sur la case où il mène
function layArrows() {
  const [W, H] = S.size, from = S.project(S.pilots.get(me).root.position, .5), L = arrows.map((a) => { const [x, y] = S.project(S.world.spot(a.to), .4), dx = x - from[0], dy = y - from[1], l = Math.hypot(dx, dy) || 1, r = Math.max(l, 130); return { a, x: from[0] + dx / l * r, y: from[1] + dy / l * r, turn: Math.atan2(dy, dx) * 180 / Math.PI, w: a.el.offsetWidth, h: a.el.offsetHeight }; });
  const head = S.project(S.pilots.get(me).root.position, 3.2)[1], [l0, r0] = L.slice().sort((p, q) => p.x - q.x); // jamais sur le pilote : on écarte de côté
  for (const o of L) if (Math.abs(o.x - from[0]) < o.w / 2 + 48 && o.y + o.h / 2 > head && o.y - o.h / 2 < from[1] + 10) o.x = from[0] + (o === (r0 || l0) && r0 ? 1 : -1) * (o.w / 2 + 48);
  if (L.length === 2) { const [p, q] = L[0].x < L[1].x ? L : [L[1], L[0]], gapX = (p.w + q.w) / 2 + 14 - (q.x - p.x), gapY = (p.h + q.h) / 2 + 12 - Math.abs(q.y - p.y); if (gapX > 0 && gapY > 0) { p.x -= gapX / 2; q.x += gapX / 2; } }
  for (const o of L) { const x = Math.max(o.w / 2 + 12, Math.min(W - o.w / 2 - 12, o.x)), y = Math.max(74 + o.h / 2, Math.min(H - o.h / 2 - 78, o.y)); o.a.el.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`; o.a.svg.style.transform = `rotate(${o.turn}deg)`; }
}
function choosePath(w) {
  return new Promise((ok) => {
    arrows = w.options.map((to) => { const el = document.createElement('button'), d = distances(board, to)[shownCrown] + 1; el.innerHTML = `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M4 14h15V5l17 15-17 15v-9H4z" fill="#e8262c" stroke="#2a1a2e" stroke-width="3" stroke-linejoin="round"/></svg>${board.def.routes[to] || 'Par ici'}${board.peage && board.peage[to] ? `<small>Coûte ${board.peage[to]} pièces</small>` : ''}<small>Couronne à ${d} case${d > 1 ? 's' : ''}</small>`; el.onclick = () => { $('arrows').innerHTML = ''; arrows = []; hush(); ok({ to }); }; $('arrows').append(el); return { el, to, svg: el.firstChild }; });
    say(`Choisis : encore ${w.left} case${w.left > 1 ? 's' : ''}`, 0); arrows[0].el.focus({ preventScroll: true });
  });
}
// Avant le dé : un objet au plus. Toucher un objet explique ce qu'il fait, puis on confirme.
async function rollOrUse(w) {
  const bag = $('bag'), items = w.used ? [] : who(me).items.filter((k) => !(k === 'miel' && g.s.honey.some((h) => h.at === g.p(me).pos)) && !(k === 'bulle' && g.p(me).shield)), roll = pressed($('roll')).then(() => null); Son.play('atoi'); S.dieSpin(me); say(w.used ? 'Arrête le dé !' : items.length ? 'Arrête le dé, ou utilise un objet' : 'À toi ! Arrête le dé', 0, true);
  let use = null; bag.hidden = !items.length; for (;;) {
    bag.innerHTML = items.map((k, i) => `<button data-i="${i}" aria-label="${ITEMS[k].name}"><img src="${icons[k]}" alt=""></button>`).join(''); const i = await Promise.race([roll, new Promise((ok) => { bag.onclick = (e) => { const b = e.target.closest('button'); if (b) ok(Number(b.dataset.i)); }; })]); if (i === null) break; const k = items[i], bee = k === 'abeille';
    const v = await Promise.race([roll, card(`<h3>${ITEMS[k].name}</h3><img class="tool" src="${icons[k]}" alt=""><p>${TOOLS[k]}.${bee ? ' À qui ?' : ''}</p><div class="row">${bee ? g.s.players.filter((p) => p.id !== me).map((p) => `<button class="who" data-v="${p.id}"><img src="${faces[p.racer]}" alt="">${esc(who(p.id).name)}<span>${COIN}${who(p.id).coins}</span></button>`).join('') : '<button class="big" data-v="1">Utiliser</button>'}<button data-v="">Garder</button></div>`)]);
    if (v === null) { $('card').hidden = true; break; } if (v) { use = { item: k, target: bee ? v : undefined }; break; }
  }
  bag.hidden = true; bag.onclick = null; if (use) $('roll').onclick(); hush(); return use || {};
}
async function human(w) {
  waiting = true; S.speed = TEST; let a;
  if (w.t === 'roll') a = await rollOrUse(w);
  else if (w.t === 'shop') a = { item: (await card(`<h3>Boutique</h3><div class="shop">${Object.keys(CFG.items).map((k) => `<button data-v="${k}" ${w.items.includes(k) ? '' : 'disabled'}><img src="${icons[k]}" alt=""><b>${ITEMS[k].name}</b><span>${COIN}${CFG.items[k]}</span><small>${TOOLS[k]}</small></button>`).join('')}<button class="big" data-v=""><b>Rien, merci</b><small>Tu as ${who(me).coins} pièces</small></button></div>`)) || null };
  else if (w.t === 'path') { $('left').hidden = true; a = await choosePath(w); $('left').hidden = false; }
  else if (w.t === 'buy') a = { yes: (await card(`<h3>Une Couronne à vendre !</h3><p>Elle coûte ${w.price} pièces. Tu en as ${who(me).coins}.</p><div class="row"><button class="big" data-v="1">Acheter</button><button data-v="">Non merci</button></div>`)) === '1' };
  else if (w.t === 'gift') a = { what: await card(`<h3>Un cadeau pour toi !</h3><p>Tu es dernier. Choisis de quoi te rattraper.</p><div class="row">${w.options.map((k, i) => `<button class="who" data-v="${k}">${i ? `<img src="${icons[k]}" alt="">${ITEMS[k].name}<small>${TOOLS[k]}</small>` : `<span class="lot">${COIN}</span>${CFG.gift} pièces<small>Tout de suite</small>`}</button>`).join('')}</div>`) };
  else {
    let target = w.targets.reduce((x, y) => (who(y).coins > who(x).coins ? y : x));
    const bet = await card(`<h3>Duel !</h3><p>Choisis un adversaire, puis ta mise. Le gagnant prend la mise de l'autre.</p><div class="row" role="group" aria-label="Adversaire">${w.targets.map((id) => `<button class="who" data-t="${id}" aria-checked="${id === target}" role="radio"><img src="${faces[who(id).racer]}" alt="">${esc(who(id).name)}<span>${COIN}${who(id).coins}</span></button>`).join('')}</div><div class="row">${w.bets.map((b, i) => `<button class="${i ? '' : 'big'}" data-v="${b}">Miser ${b}</button>`).join('')}</div>`, (b) => { if (!b.dataset.t) return true; target = b.dataset.t; for (const x of $('card-in').querySelectorAll('.who')) x.setAttribute('aria-checked', String(x === b)); return false; });
    a = { target, bet: Number(bet) };
  }
  if (S.wide) setMap(false); waiting = false; return a;
}

/* Mini-jeux : ceux de party/minis/ se jouent. Un duel entre deux robots se calcule sans l'afficher ; un mini-jeu absent est tiré au hasard. */
async function mini(w) {
  const seed = Math.floor(Math.random() * 1e9), game = ZPMinis[w.game];
  if (game && !w.teams.flat().includes(me)) { const ids = w.teams.flat(), sim = new game.Sim({ ids, seed, bots: Object.fromEntries(ids.map((id) => [id, g.p(id).bot])) }); while (!sim.over) sim.step(1 / 60); await say(`Ils jouent à ${game.name}…`, 1300); const tie = ZPMort.ties(game, w.kind, sim); return g.miniResult(ZPMort.resolve(game, w.kind, sim, tie && ZPMort.auto({ ids: tie, seed, bots: sim.bots }))); }
  if (game) {
    waiting = true; hush(); setMap(true); $('game').hidden = true; S.speed = TEST; const ids = w.teams.flat();
    playing = game; const result = await Minis.run({ game, me, faces, seed, skipRules: seen.includes(game.id), gain: (r) => (w.duel ? ZPEngine.duelGains(w, r) : ZPEngine.gains(w, r)), onPause: pause, debut: w.debut, order: ids, players: [me, ...ids.filter((id) => id !== me)].map((id) => ({ id, name: who(id).name, racer: who(id).racer, bot: g.p(id).bot })) });
    playing = null; if (!seen.includes(game.id)) seen.push(game.id); $('game').hidden = false; setMap(false); waiting = false; return g.miniResult(result);
  }
  const m = MINIS.find((x) => x.id === w.game), ids = w.teams.flat(), result = w.kind === 'solo' ? { scores: Object.fromEntries(ids.map((id) => [id, Math.random()])) } : { winner: Math.random() < .5 ? 0 : 1 }, gain = ZPEngine.gains(w, result); waiting = true;
  if (w.duel) await say(`${m.name} : le duel est tiré au sort pour l'instant`, 1500);
  else { setMap(true); hud(null); await card(`<h3>${m.name}</h3><p>Ce mini-jeu arrive bientôt. En attendant, les pièces sont tirées au sort.</p><table>${ids.slice().sort((a, b) => gain[b] - gain[a]).map((id) => `<tr class="${id === me ? 'me' : ''}"><td><img src="${faces[who(id).racer]}" alt=""></td><td>${who(id).name}</td><td>+${gain[id]} ${COIN}</td></tr>`).join('')}</table><div class="row"><button class="big">Continuer</button></div>`); setMap(false); }
  waiting = false; return g.miniResult(result);
}

/* ---------- Montrer les événements du moteur, un par un ---------- */
let shownCrown = 0;
let nightLeft = 0; const tune = () => board.id + (board.def.noir ? '-nuit' : ''); // la nuit, le manoir a sa musique
let lavaLeft = 0; const lava = (flow, left) => { lavaLeft = left; S.world.volcan.mark(flow); S.world.volcan.left = left; }, WHO = (l) => l.map((id) => (id === me ? 'toi' : who(id).name)).join(' et ');
const SHOW = {
  async train(e) { $('wonder').hidden = true; S.setWide(true); if (e.riders.length) { const l = e.riders.filter((id) => id !== me); say(l.length < e.riders.length ? `Le train t'emmène${l.length ? ', avec ' + WHO(l) : ''} !` : `Le train emmène ${WHO(l)} !`, 2600, true); } await S.wait(350); await S.train(e); await S.wait(250); hud(); S.setWide(false); },
  async volcan(e) { $('wonder').hidden = true; S.setWide(true); say('Le volcan déborde !', 1500, true); await S.wait(450); await S.volcano(e); if (e.hits.length) await say(`${WHO(e.hits).replace(/^t/, 'T')} : emporté${e.hits.length > 1 ? 's' : ''} par le sirop !`, 1300); else await say('Personne dans le sirop !', 900); },
  async coulee(e) { lava(e.flow, e.left); hud(); if (e.left === CFG.lava) { S.setWide(true); await say('Prochaine coulée : les cases aux gouttes rouges', 2200); S.setWide(false); } else if (e.left === 1) { S.setWide(true); await say('Attention : ça déborde au prochain tour !', 1800, true); S.setWide(false); } },
  async ami(e) { say(`${e.id === me ? 'Tu attrapes' : who(e.id).name + ' attrape'} le pingouin !`, 1500, true); await S.caught(e.id, e.to); },
  async glisse(e) { S.setWide(true); say('Le pingouin file !', 1400); await S.wait(250); await S.slide(e.path); hud(); await S.wait(250); S.setWide(false); },
  async horloge(e) { nightLeft = e.left; hud(); if (e.left === 1) { Son.prepare(board.id + '-nuit'); await say('Au prochain tour, minuit sonne : demi-tour pour tout le monde !', 2400, true); } },
  async minuit() {
    $('wonder').hidden = true; S.setWide(true); Son.play('minuit'); say('Minuit sonne…', 0, true); await S.wait(1100);
    await S.midnight(() => { useBoard(board.id, true); S.world.setCrown(shownCrown); S.world.showCrown(true); }); Son.air(g.final ? 'finale' : tune()); hud();
    await say('Demi-tour ! On marche dans l\'autre sens', 2200, true); await say('Des cases ont changé, et un passage secret traverse le manoir', 2600); S.setWide(false);
  },
  async debut() { hud(); await say(`${board.name} : ${board.def.note.replace(/^[A-ZÀÉ](?![A-Z])/, (l) => l.toLowerCase())}`, 2600, true); await say('D\'abord, un mini-jeu pour savoir qui commence !', 2200, true); },
  async order(e) { g.s.order = e.order.slice(); hud(); if (!e.debut) await say(`${board.name} : ${board.def.note.replace(/^[A-ZÀÉ](?![A-Z])/, (l) => l.toLowerCase())}`, 2600, true); await say(`${name(e.order[0])} commence${e.order[0] === me ? 's' : ''} ! Ensuite : ${e.order.slice(1).map((id) => (id === me ? 'toi' : who(id).name)).join(', ')}`, 2600, true); },
  async crown(e) { const first = !shownCrown; shownCrown = e.to; if (first) { S.follow(S.world.spot(e.to)); setMap(false); await S.wait(500); } const back = S.pilots.get(current); S.follow(S.world.spot(e.to)); if (!first) await S.wait(650); say(first ? 'La Couronne est ici !' : 'La Couronne déménage !', 1500, true); await S.crownMove(e.to); await S.wait(300); if (back) S.follow(back); },
  async round(e) { Son.play('bien', .7); $('round').textContent = `Tour ${e.n}/${g.s.rounds}`; await say(`Tour ${e.n} sur ${g.s.rounds}`, 1000); },
  async final(e) { Son.air('finale'); Son.prepare('fanfare'); setMap(true); await say('Zinzin finale ! Les cases bleues et rouges comptent double', 2600, true); setMap(false); if (e.last) { S.follow(S.pilots.get(e.last)); await say(`${e.last === me ? 'Tu es' : who(e.last).name + ' est'} dernier : un cadeau !`, 1500, true); } },
  async dice(e) {
    const l = e.dice || [e.n]; for (const [i, n] of l.entries()) { if (i) { S.dieSpin(e.id); await S.wait(260); } await S.dieStop(e.id, n, l.length > 1); }
    if (e.slow) await say(`Orage : ${e.n} cases, pas plus !`, 1300); else if (e.plus) await say(`${l[0]} + ${e.plus} = ${e.n} cases`, 1600, true); else if (l.length > 1) await say(`${l.join(' + ')} = ${e.n} cases !`, 1300, true); S.wear(e.id, 'orage', false); count(e.id, e.n);
  },
  async item(e) { who(e.id).items.push(e.item); say(`${e.id === me ? 'Tu achètes' : who(e.id).name + ' achète'} : ${ITEMS[e.item].name}`, 1200); await S.show(e.id, e.item); hud(); },
  async use(e) {
    S.dieHide();    const p = who(e.id), k = e.item, you = (id) => (id === me ? 'toi' : who(id).name); p.items.splice(p.items.indexOf(k), 1); hud(); say(`${name(e.id)} : ${ITEMS[k].name} !`, 1500, true); await S.show(e.id, k); const pop = (id) => { S.wear(id, 'bulle', false); float(id, 'Protégé !'); };
    if (k === 'miel') { Son.play('miel'); S.honey(e.at, true); await S.wait(350); } else if (k === 'bulle') { Son.play('bulle'); S.wear(e.id, 'bulle', true); await S.wait(450); }
    else if (k === 'abeille') { S.follow(S.pilots.get(e.target)); await S.fly(e.id, e.target, k, e.blocked ? '' : 'coins'); if (e.blocked) { pop(e.target); await say(`La bulle protège ${you(e.target)}`, 1200); } S.follow(S.pilots.get(e.id)); }
    else if (k === 'orage') { S.setWide(true); await S.wait(500); Son.play('orage'); for (const id of e.hits) S.wear(id, 'orage', true); e.blocked.forEach(pop); await say(e.hits.length ? `${CFG.storm} cases au plus, au prochain tour` : 'Tout le monde est protégé', 1500); S.setWide(false); }
    else if (k === 'balle') { S.setWide(true); await S.wait(500); if (e.blocked) { pop(e.target); await say(`La bulle protège ${you(e.target)}`, 1200); } else { say(`Échange avec ${you(e.target)} !`, 1500, true); await Promise.all([S.leap(e.id, e.to), S.leap(e.target, e.back)]); } S.setWide(false); }
  },
  async stuck(e) { Son.play(e.blocked ? 'bulle' : 'miel'); S.honey(e.at, false); S.burst(S.world.spot(e.at), 14, { coins: false, colors: ['#ffbf2e', '#f6a40f'], up: .6 }); if (e.blocked) { S.wear(e.id, 'bulle', false); float(e.id, 'Protégé !'); await S.wait(500); } else { count(e.id, 0); await say(e.id === me ? 'Collé dans le miel ! Tu t\'arrêtes ici' : `${who(e.id).name} est collé dans le miel !`, 1400); } },
  async step(e) { await S.hop(e.id, e.to, 330, .75); count(e.id, e.left); const p = who(e.id); if (e.to === shownCrown && p.coins < CFG.crownPrice && e.id === me) await say(`Il te faut ${CFG.crownPrice} pièces pour la Couronne`, 1300); },
  async land(e) { count(e.id, 0); const t = { bleue: 'bien', rouge: 'mal', surprise: 'surprise', boutique: 'boutique' }[e.type]; if (t) Son.play(t, e.id === me ? 1 : .6); if (e.id === me) wonder(); if (CASES[e.type]) S.ring(S.world.spot(e.at), CASES[e.type].c); },
  async jump(e) { say('Tremplin !', 1200); await S.leap(e.id, e.to); },
  async coins(e) {
    const p = who(e.id); p.coins = e.total; hud(); if (e.why !== 'couronne') Son.play(e.n < 0 ? 'perte' : Math.abs(e.n) > 1 ? 'pieces' : 'piece', e.id === me ? 1 : .55, 1, ['bleue', 'rouge'].includes(e.why) ? .16 : 0); if (e.why === 'mini') return; float(e.id, (e.n > 0 ? '+' : '') + e.n, e.n < 0); if (e.why === 'couronne' || e.why === 'boutique') return;
    if (e.why === 'pluie') { S.mood(e.id, true); return S.wait(160); }
    S.burst(S.pilots.get(e.id).root.position, Math.min(10, Math.abs(e.n)), { up: e.n > 0 ? 1 : .3 }); await S.mood(e.id, e.n > 0);
  },
  async surprise(e) {
    say('Surprise…', 900); await S.gift(e.id); const p = who(e.id), you = (id) => (id === me ? 'toi' : who(id).name), mine = e.id === me, good = !['mouette', 'couronne', 'echange'].includes(e.what), t = {
      pluie: `Pluie de pièces ! ${CFG.rain} pour tout le monde`, couronne: 'Coup de vent : la Couronne s\'envole !', cadeau: `Cadeau pour le dernier : ${CFG.help} pièces pour ${e.target && you(e.target)} !`, echange: e.target && (mine || e.target === me ? `Toi et ${who(mine ? e.target : e.id).name}, vous échangez vos objets !` : `${p.name} et ${who(e.target).name} échangent leurs objets !`),
      vent: `Grand vent ! Tout le monde avance de ${CFG.wind} cases`, tresor: `Un trésor : ${CFG.treasure} pièces !`, mouette: `Une mouette vole ${e.n} pièce${e.n > 1 ? 's' : ''} !`, boite: `Un objet gratuit : ${e.item && ITEMS[e.item].name} !`, partage: e.from && (e.from === me ? `Tu es riche : tu donnes ${e.n} pièce${e.n > 1 ? 's' : ''} à ${who(e.target).name}` : `${who(e.from).name} est riche et ${e.target === me ? 'te ' : ''}donne ${e.n} pièce${e.n > 1 ? 's' : ''}${e.target === me ? '' : ' à ' + who(e.target).name}`), toucan: `Un toucan ${mine ? 't\'' : ''}emporte ${mine ? '' : p.name + ' '}près de la Couronne !` }[e.what];
    if (e.what === 'vent') { S.setWide(true); say(t, 2400, true); await S.wait(700); for (let i = 0; i < CFG.wind; i++) await Promise.all(Object.entries(e.moves).map(([id, l]) => S.hop(id, l[i], 420, .5))); await S.wait(300); S.setWide(false); return; }
    if (e.what === 'toucan') { say(t, 2000, true); await S.wait(600); await S.leap(e.id, e.to); return S.wait(400); }
    if (e.what === 'boite') { p.items.push(e.item); say(t, 1500, true); await S.show(e.id, e.item); return hud(); }
    if (e.what === 'pluie') { say(t, 2000, true); S.setWide(true); await S.wait(500); for (const k of S.pilots.values()) S.burst(k.root.position, 12, { up: 1.2 }); return S.wait(900).then(() => S.setWide(false)); }
    await say(t, 1700, good); if (e.what === 'echange') { for (const id in e.items) who(id).items = e.items[id].slice(); hud(); await S.wait(300); }
    if (e.what === 'cadeau') S.follow(S.pilots.get(e.target)); if (e.what === 'partage') S.setWide(true); // on montre qui gagne
  },
  async gift(e) { const coins = e.what === 'pieces'; if (!coins) who(e.id).items.push(e.what); say(`${e.id === me ? 'Tu choisis' : who(e.id).name + ' choisit'} : ${coins ? CFG.gift + ' pièces' : ITEMS[e.what].name} !`, 1500, true); if (coins) await S.wait(600); else await S.show(e.id, e.what); hud(); },
  async buy(e) { who(e.id).crowns = e.crowns; say(e.id === me ? 'Tu gagnes une Couronne !' : `${who(e.id).name} gagne une Couronne !`, 2400, true); await S.crownTo(e.id); hud(); },
  async duel(e) { Son.play('duel'); S.follow(S.pilots.get(e.target)); await say(`Duel : ${name(e.id)} contre ${e.target === me ? 'toi' : who(e.target).name} ! ${e.bet ? `Mise : ${e.bet} pièces` : 'Sans mise'}`, 1700, true); S.follow(S.pilots.get(e.id)); },
  async duelEnd(e) { if (e.winner) S.follow(S.pilots.get(e.winner)); Son.play(e.winner === me ? 'victoire' : 'bien'); await say(!e.winner ? 'Égalité !' : e.winner === me ? 'Tu gagnes le duel !' : `${who(e.winner).name} gagne le duel !`, 1300, true); },
};
async function play(ev) { for (const e of ev) if (SHOW[e.t]) await SHOW[e.t](e); }

/* ---------- Une partie ---------- */
// Installe une partie, neuve ou reprise, d'après un état du moteur.
function stage(old) {
  useBoard(g.s.board, g.s.nuit); nightLeft = g.nightIn; if (S.world.ami) S.world.ami.set(g.s.ami); if (S.world.train) S.world.train.set(g.s.train); if (S.world.volcan) lava(g.s.flow, g.lavaIn);
  Son.air(old && g.final ? 'finale' : tune()); shown = {}; shownCrown = old ? g.s.crown : 0; current = turnOf = null; count(null, 0); S.clear(); for (const p of g.s.players) { shown[p.id] = { id: p.id, name: p.bot ? RACERS[p.racer].name : p.name, racer: p.racer, coins: p.coins, crowns: p.crowns, items: (p.items || []).slice(), on: false }; const k = S.pilot(p.id, p.racer, p.pos, p.id === me); k.root.position.copy(S.world.spot(p.pos)); S.wear(p.id, 'bulle', p.shield); S.wear(p.id, 'orage', p.slow); } for (const h of g.s.honey || []) S.honey(h.at, true);
  S.world.showCrown(!!old); S.world.setCrown(g.s.crown); S.settle(1); $('menu').hidden = $('salon').hidden = true; $('game').hidden = false; $('fast').hidden = !!online; $('round').textContent = old ? `Tour ${g.s.round}/${g.s.rounds}` : ''; setMap(true); hud(null); S.speed = TEST; if (old && g.s.wait && g.s.wait.left) count(g.s.wait.id, g.s.wait.left);
}
// Avant une réponse : la caméra va sur le joueur, et son dé tourne si ce n'est pas moi.
let turnOf = null;
async function intro(w) {
  if (turnOf !== w.id || w.t === 'roll') { turnOf = current = w.id; await S.settle(); hud(w.id); S.follow(S.pilots.get(w.id)); if (S.wide) setMap(false); pace(w.id); await S.wait(420); if (w.id !== me && w.t === 'roll') { S.dieSpin(w.id); await S.wait(480); } }
  if (w.t === 'path' || w.t === 'buy' || w.t === 'shop') await S.wait(150);
}
async function start(old) {
  const others = RACERS.map((_, i) => i).filter((i) => i !== sel.racers).sort(() => Math.random() - .5).slice(0, 3), level = LEVELS[sel.level], seed = params.has('graine') ? Number(params.get('graine')) : crypto.getRandomValues(new Uint32Array(1))[0];
  useBoard(old ? old.s.board : BOARDS[sel.boards].id, old && old.s.nuit); g = old ? new Party({ board: ZPBoards.get(old.s.board), state: old.s }) : new Party({ board, minis: Object.keys(ZPMinis), vus: Minis.vus, debut: true, rounds: CFG.rounds[sel.rounds], seed, players: [sel.racers, ...others].map((r, i) => ({ id: RACERS[r].id, name: RACERS[r].name, racer: r, bot: i ? level : null })) });
  me = old ? old.me : RACERS[sel.racers].id; seen = old && Array.isArray(old.seen) ? old.seen : []; online = null; stage(old);
  if (old) await say('On reprend la partie !', 1400, true); else { kept = store({ me, seen, s: g.s }); await play(g.opening); }
  while (!g.over) {
    const w = g.s.wait; let ev; kept = store({ me, seen, s: g.s });
    if (w.t === 'mini') ev = await mini(w); else { await intro(w); ev = g.act(w.id, g.p(w.id).bot ? g.botAct() : await human(w)); pace(w.id); }
    if (!ev) throw new Error('réponse refusée par le moteur'); await play(ev); await S.settle(180);
  }
  if (await ending('Rejouer', 'Menu')) start(); else menu();
}
async function ending(yes, no) {
  const R = g.s.result; S.speed = TEST; Son.air(null); hud(null); setMap(true); await say('La partie est finie ! Voici les 2 Couronnes bonus…', 2000, true);
  for (const b of R.bonus) { Son.play('roulement'); const [why, unit] = TITLE_WHY[b.title]; await say(`${TITLE_NAMES[b.title]} : ${why}…`, 2600); for (const id of b.ids) who(id).crowns++; hud(); setMap(false); S.follow(S.pilots.get(b.ids[0])); say(`${b.ids.map(name).join(' et ')}, ${b.value} ${unit}${b.value > 1 ? 's' : ''}${b.ids.length > 1 ? ' chacun' : ''} : une Couronne de plus !`, 2600, true); await S.crownTo(b.ids[0]); S.world.showCrown(true); }
  Son.air('fanfare', 'menu'); S.follow(S.pilots.get(R.winners[0])); S.burst(S.pilots.get(R.winners[0]).root.position, 60, { coins: false, ms: 2200, up: 1.4 }); await S.mood(R.winners[0], true); if (!online) { store(null); kept = false; }
  return card(`<h3>${R.winners.length > 1 ? `Victoire partagée : ${esc(R.winners.map(name).join(' et '))}` : R.winners[0] === me ? 'Tu as gagné !' : `${esc(who(R.winners[0]).name)} gagne la partie !`}</h3><table class="podium">${R.ranking.map((r) => `<tr data-id="${r.id}" class="${r.id === me ? 'me' : ''}"><td>${r.place}${r.place === 1 ? 'er' : 'e'}</td><td><img src="${faces[who(r.id).racer]}" alt=""></td><td>${esc(who(r.id).name)}</td><td>${CROWN_ICON} ${r.crowns}</td><td>${COIN} ${r.coins}</td></tr>`).join('')}</table><p class="bonus">${R.bonus.map((b) => `${CROWN_ICON} <b>${TITLE_NAMES[b.title]}</b> : ${esc(b.ids.map(name).join(' et '))}`).join('<br>')}</p><div class="row"><button class="big" data-v="1">${yes}</button><button data-v="">${no}</button></div>`);
}
async function pause() { // l'aide ramène à la pause
  if (!$('card').hidden) return; const s = S.speed; if (!online) S.speed = 0; Son.bas(true); let v; do { v = await card(`<h3>${online ? 'Menu' : 'Pause'}</h3>${free ? '' : online ? (online.look ? '<p>Tu regardes la partie. Tu peux partir quand tu veux.</p>' : '<p>La partie continue. Si tu quittes, un robot joue à ta place.</p>') : kept ? '<p>Tu peux quitter : ta partie est gardée.</p>' : '<p>Si tu quittes, la partie est perdue.</p>'}<div class="row"><button class="big" data-v="1">Continuer</button><button data-v="aide">${playing ? 'Règles' : 'Aide'}</button><button data-v="son">Son</button><button data-v="">Quitter</button></div>`); if (v === 'son') await sound(); if (v === 'aide') await (playing ? card(`<h3>${playing.name}</h3><ul class="how">${Minis.rules(playing).map((r) => `<li>${r}</li>`).join('')}</ul><div class="row"><button class="big">Compris</button></div>`) : help()); } while (v === 'aide' || v === 'son'); Son.bas(false);
  if (online) { if (!v) online.quit(); } else if (v) S.speed = s; else location.reload();
}
document.addEventListener('visibilitychange', () => { if (document.hidden && !online && $('salon').hidden && $('menu').hidden && $('app').dataset.ready && !document.querySelector('.side:not([hidden]) .big')) pause(); }); // on change d'application : pause
$('pause').onclick = pause;

useBoard(BOARDS[sel.boards].id);
Promise.all([Promise.race([CASE_ART.ready, new Promise((r) => setTimeout(r, 5000))]), Promise.race([headsReady, new Promise((r) => setTimeout(r, 8000))]), Promise.race([document.fonts ? document.fonts.load('40px "Titan One"').catch(() => {}) : 0, new Promise((r) => setTimeout(r, 3000))])]).then(() => { faces = S.portraits(); icons = S.icons(Object.keys(CFG.items)); S.redrawDie(); menu(); $('load').classList.add('off'); $('app').dataset.ready = '1'; Son.prepare(board.id); });
// Ferme la question posée au joueur quand le serveur a répondu pour lui.
const unask = () => { const b = !$('roll').hidden ? $('roll') : $('arrows').firstChild || (!$('card').hidden && ($('card-in').querySelector('.big') || $('card-in').querySelector('button'))); if (b) b.click(); };
window.ZP = { get g() { return g; }, set g(v) { g = v; }, get shown() { return shown; }, get me() { return me; }, set me(v) { me = v; }, set playing(v) { playing = v; }, get online() { return online; }, set online(v) { online = v; }, get faces() { return faces; }, S, sel, get board() { return board; }, useBoard, voir: useBoard, card, esc, say, hush, hud, menu, stage, intro, human, unask, play, ending, pace, pause, setMap, COIN, LEVEL_NAMES }; // pour salon.js et les essais
}
