/* Zinzin Party en ligne : entrée, salon, puis partie menée par le serveur (server/party.js).
   Le serveur envoie des paquets d'événements numérotés. On les montre un par un avec les fonctions de main.js, on répond « ok », puis on joue si c'est notre tour. */
'use strict';
{
const $ = (id) => document.getElementById(id), P = window.ZP, S = P.S, N = Net, { Party, CFG, LEVELS, MINIS } = ZPEngine, KEY = 'zinzin-party-salon', q = new URLSearchParams(location.search), TEST = Number(q.get('vitesse')) || 1;
const read = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } }, write = (k, v) => { try { if (v) localStorage.setItem(k, JSON.stringify(v)); else localStorage.removeItem(k); } catch (e) { /* stockage indisponible */ } };
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), busy = (t) => { $('load').textContent = t; $('load').classList.toggle('off', !t); };

/* ---------- Entrée : créer, rejoindre, ou reprendre sa place ---------- */
let answer = null; const reply = () => Promise.race([new Promise((r) => { answer = r; }), wait(8000).then(() => ({ t: 'err', m: 'Le serveur ne répond pas. Réessaie.' }))]);
async function entry(err = '', code = (q.get('salon') || '').replace(/\D/g, '').slice(0, 4), look = false) { // look : on ne peut que regarder
  const keep = read(KEY); if (keep.token && !err && (!code || code === keep.code)) { // déjà dans un salon : on y retourne
    busy('Retour au salon…'); try { const a = reply(); await N.back(keep.code, keep.token); const m = await a; busy(''); if (m.t === 'room') return; } catch (e) { busy(''); return entry('Pas de serveur de jeu ici. Ouvre le jeu depuis son site.', code); }
  }
  S.upright(true); const v = await P.card(`<h3>Jouer en ligne</h3><p>Jusqu'à 4 amis, chacun sur son téléphone.</p>${err ? `<p class="err" role="alert">${P.esc(err)}</p>` : ''}<label for="on-name">Ton prénom</label><input id="on-name" maxlength="12" autocomplete="nickname" value="${P.esc(keep.name || '')}"><label for="on-code">Code du salon d'un ami</label><div class="duo"><input id="on-code" maxlength="4" inputmode="numeric" pattern="[0-9]*" autocomplete="off" placeholder="1234" value="${P.esc(code)}"><button data-v="join" class="${code && !look ? 'big' : ''}">Rejoindre</button><button data-v="watch" class="${look ? 'big' : ''}">Regarder</button></div><div class="row"><button data-v="create" class="${code ? '' : 'big'}">Créer un salon</button><button data-v="">Retour</button></div>`);
  const name = $('on-name').value.trim().slice(0, 12), c = $('on-code').value.replace(/\D/g, ''); document.activeElement && document.activeElement.blur(); S.upright(false); if (!v) return; write(KEY, { name });
  if (v !== 'create' && c.length !== 4) return entry('Le code du salon fait 4 chiffres.', c);
  busy('Connexion…'); try { const a = reply(); await N.connect(); N.send({ t: v, vus: Minis.vus, code: c, name: name || 'Joueur', racer: P.sel.racers, board: ZPBoards.BOARDS[P.sel.boards].id, rounds: CFG.rounds[P.sel.rounds], level: LEVELS[P.sel.level] }); const m = await a; busy(''); if (m.t !== 'room') return entry(m.m || 'Ce salon n\'existe plus.', c, m.look); } catch (e) { busy(''); return entry('Pas de serveur de jeu ici. Ouvre le jeu depuis son site.', c); }
}
$('card').addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'on-code') { e.preventDefault(); $('card-in').querySelector('[data-v=join]').click(); } });
$('online').onclick = () => entry();
const forget = () => write(KEY, { name: read(KEY).name });
function quit() { forget(); N.leave(); location.replace(location.pathname); }

/* ---------- Salon ---------- */
const radio = (id, list, on, set) => { $(id).innerHTML = list.map((t, i) => `<button role="radio" aria-checked="${i === on}" ${N.host ? '' : 'disabled'}>${t}</button>`).join(''); [...$(id).children].forEach((b, i) => { b.onclick = () => set(i); }); };
function room() {
  const r = N.room; if (!r || live) return; $('menu').hidden = $('game').hidden = true; $('salon').hidden = false; S.stage = null; Son.air('menu'); S.setWide(true); $('s-code').textContent = r.code;
  $('s-racers').innerHTML = RACERS.map((c, i) => { const p = r.players.find((x) => x.racer === i), mine = p && p.pid === N.pid; return `<button role="radio" aria-checked="${!!mine}" class="${p ? (p.on ? 'taken' : 'taken off') : 'free'}" ${p && !mine ? 'disabled' : ''} aria-label="${c.name}${p ? ', pris par ' + P.esc(p.name) : ''}"><img src="${P.faces[i]}" alt=""><span>${p ? P.esc(p.name) : c.name}</span></button>`; }).join('');
  [...$('s-racers').children].forEach((b, i) => { b.onclick = () => N.send({ t: 'set', racer: i }); });
  const B = ZPBoards.BOARDS; P.useBoard(r.board); radio('s-boards', B.map((b) => b.name), B.findIndex((b) => b.id === r.board), (i) => N.send({ t: 'set', board: B[i].id })); radio('s-rounds', CFG.rounds.map((n) => n + ' tours'), CFG.rounds.indexOf(r.rounds), (i) => N.send({ t: 'set', rounds: CFG.rounds[i] })); radio('s-level', P.LEVEL_NAMES, LEVELS.indexOf(r.level), (i) => N.send({ t: 'set', level: LEVELS[i] }));
  const look = !r.players.some((p) => p.pid === N.pid), eyes = r.viewers || [], full = r.players.length >= 4; $('salon').classList.toggle('look', look); if (look) for (const b of $('s-racers').children) b.disabled = true;
  $('s-role').textContent = look ? 'Jouer' : 'Regarder'; $('s-role').hidden = look ? full : r.players.length < 2;
  const n = r.players.length, h = r.players.find((p) => p.pid === r.host); $('s-go').hidden = !N.host; $('s-info').textContent = `${n} joueur${n > 1 ? 's' : ''} sur 4${n < 4 ? `, ${4 - n} robot${n < 3 ? 's' : ''}` : ''}. ${look ? `Tu regardes. ${h ? h.name : 'L\'hôte'} va lancer la partie.` : N.host ? 'Choisis ton pilote, puis lance la partie.' : `Choisis ton pilote. ${h ? h.name : 'L\'hôte'} va lancer la partie.`}${eyes.length ? ` Observateur${eyes.length > 1 ? 's' : ''} : ${eyes.map((p) => p.name).join(', ')}.` : ''}`;
}
$('s-go').onclick = () => N.send({ t: 'start' }); $('s-quit').onclick = quit; $('s-role').onclick = () => N.send({ t: 'role' });
$('s-share').onclick = async (e) => {
  const b = e.currentTarget, url = location.origin + location.pathname + '?salon=' + N.room.code; try { if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ title: 'Zinzin Party', text: `Rejoins ma partie ! Code : ${N.room.code}`, url }); else { await navigator.clipboard.writeText(url); b.textContent = 'Lien copié'; setTimeout(() => { b.textContent = 'Inviter'; }, 2000); } } catch (x) { if (x.name !== 'AbortError') b.textContent = 'Donne le code'; }
};

/* ---------- Partie ---------- */
let live = false, running = false, cur = 0, asking = null, over = null, limit = null; const queue = []; let wake = () => {};
const seatName = (id) => (P.shown[id] ? P.shown[id].name : ''), away = () => { const on = new Set(N.room ? N.room.players.filter((p) => p.on).map((p) => p.seat) : []); return new Set(P.g ? P.g.s.players.filter((p) => !p.bot && !on.has(p.id)).map((p) => p.id) : []); };
const push = (m) => { queue.push(m); if (queue.length > 1) S.speed = TEST * 8; wake(); }; // en retard, par exemple au retour d'une autre application : on rattrape vite
async function dismiss() { for (let i = 0; asking && i < 40; i++) { asking.old = true; P.unask(); await wait(15); } }
async function next(m) { // après un paquet : on se place, on dit « ok », puis on joue ou on attend
  const w = m.s.wait; if (!w) return; if (w.t === 'mini') { if (!w.duel) P.setMap(true); await P.say(`${w.duel ? 'Duel' : w.debut ? 'Qui commence ?' : 'Mini-jeu'}${w.debut ? '' : ' :'} ${MINIS.find((x) => x.id === w.game).name}`, 1200, true); } else await P.intro(w);
  N.send({ t: 'ok', n: cur }); if (queue.length || w.t === 'mini') return;
  if (w.id !== P.me) { if (!m.s.players.find((p) => p.id === w.id).bot && !away().has(w.id)) P.say(`Au tour de ${seatName(w.id)}…`, 0); return; }
  const a = asking = { n: cur, old: false }; P.human(w).then((v) => { if (!a.old) { N.send({ t: 'act', n: a.n, a: v }); P.pace(P.me); } asking = null; });
}
/* Mini-jeu en cours : M garde les messages reçus, Minis.run() les lit. */
let M = null, shownAt = -1; const seen = new Set();
const send = (n) => (o) => N.send({ ...o, n });
async function playMini(m) {
  const { net } = m, game = m.mort ? ZPMort.get(m.game) || ZPMort : ZPMinis[m.game], ids = m.mort ? m.mort.ids : m.ids, base = m.mort && ZPMinis[m.mort.game], mort = base && { game: base, kind: (MINIS.find((x) => x.id === base.id) || {}).kind, ids }; if (net.dead || net.result || !game) return; 
  S.speed = TEST; $('timer').hidden = true; P.hush(); P.setMap(true); $('game').hidden = true; P.playing = game; const order = ids.includes(P.me) ? [P.me, ...ids.filter((id) => id !== P.me)] : ids;
  const r = await Minis.run({ game, me: P.me, faces: P.faces, seed: m.seed, net, mort, skipRules: !!mort || seen.has(m.game), onPause: P.pause, players: order.map((id) => ({ id, name: seatName(id), racer: P.shown[id].racer, bot: P.g.p(id).bot })) });
  if (r || net.tie) seen.add(m.game); if (r) shownAt = m.n; P.playing = null; $('game').hidden = false; P.setMap(false);
}
N.on.mini = (m) => { if (!live) return; if (M) { M.tie = !!m.mort && !m.back; M.dead = true; } m.net = M = { n: m.n, ids: m.ids, k: m.k || 0, by: m.by, at: m.at || 0, x: m.x || 1, log: m.log, pos: m.pos, w: m.w, box: [], tom: [], result: null, dead: false, now: N.now, get plein() { return N.plein; }, send: send(m.n) }; push(m); };
N.on.mgo = (m) => { if (M && M.n === m.n) { M.x = m.x; M.at = m.at; } }; N.on.ms = (m) => { if (M && M.n === m.n && M.at) M.box.push(m); };
N.on.tom = (m) => { if (M && M.n === m.n && M.tom.length < 8) M.tom.push(m); };
const stopMini = () => { if (M) M.dead = true; M = null; };
async function miniTable(m) { // résultat d'un mini-jeu qu'on n'a pas vu jusqu'au bout
  const { game, duel, debut, gain, ids } = m.mini; if (duel || shownAt === m.n - 1) return; const name = MINIS.find((x) => x.id === game).name; let done = false;
  const c = P.card(`<h3>${name}</h3><table>${ids.slice().sort((a, b) => gain[b] - gain[a]).map((id) => `<tr class="${id === P.me ? 'me' : ''}"><td><img src="${P.faces[P.shown[id].racer]}" alt=""></td><td>${P.esc(seatName(id))}</td><td>${debut ? '' : `${gain[id] > 0 ? '+' : ''}${gain[id]} ${P.COIN}`}</td></tr>`).join('')}</table><div class="row"><button class="big">Continuer</button></div>`).then(() => { done = true; });
  await Promise.race([c, S.wait(4500)]); if (!done) P.unask();
}
async function loop() {
  if (running) return; running = true;
  while (live || queue.length) {
    const m = queue.shift(); if (!m) { await new Promise((r) => { wake = r; }); continue; }
    if (m.t === 'go') {
      await dismiss(); live = true; cur = m.n; P.me = m.me; P.online = { away: new Set(), quit, look: !m.me }; $('look').hidden = !!m.me; P.g = new Party({ board: ZPBoards.get(m.s.board), state: m.s }); /* le même moteur, pour lire l'état : il ne joue jamais ici */ P.online.away = away(); P.stage(m.back); if (!m.back) { seen.clear(); shownAt = -1; } const hi = m.me ? 'Te revoilà dans la partie !' : 'Tu regardes la partie en direct'; if (m.back && m.s.wait && m.s.wait.t === 'mini') { N.send({ t: 'ok', n: cur }); if (!queue.length) P.say(hi, 1200, true); } else if (m.back && m.s.wait) { await P.say(hi, 1200, true); await next(m); } continue;
    }
    if (m.t === 'mini') { if (m.n === cur) await playMini(m); continue; }
    if (m.n <= cur) continue; await dismiss(); cur = m.n; limit = null; P.hush(); P.pace(); if (queue.length) S.speed = TEST * 8; if (m.mini) await miniTable(m);
    await P.play(m.ev); P.g.s = m.s;
    if (m.s.result) { live = false; $('timer').hidden = true; over = P.ending('Retour au salon', 'Quitter'); const v = await over; over = null; $('look').hidden = true; if (!v && !queue.length) return quit(); P.online = null; if (!queue.length) room(); continue; }
    await S.settle(180); await next(m);
  }
  running = false;
}
setInterval(() => { // compte à rebours de la réponse, sur l'horloge du serveur
  const w = live && P.g && P.g.s.wait, s = limit && w && w.t !== 'mini' && limit.n === cur && !queue.length ? Math.ceil((limit.at - N.now()) / 1000) : 0; $('timer').hidden = s <= 0; if (s > 0) { $('timer').textContent = Math.min(20, s); $('timer').classList.toggle('hot', s <= 5); }
}, 200);

/* ---------- Messages du serveur ---------- */
N.on.you = (m) => write(KEY, { name: read(KEY).name, code: m.code, token: m.token });
N.on.room = (m) => { if (answer) { answer(m); answer = null; } if (live) { const a = away(); if (P.online && [...a].join() !== [...P.online.away].join()) { P.online.away = a; P.hud(); } } else if (!running && m.state === 'lobby') room(); };
N.on.err = (m) => { if (answer) { answer(m); answer = null; } };
N.on.go = (m) => { stopMini(); live = true; limit = null; queue.length = 0; if (over) { S.speed = TEST * 8; const t = setInterval(() => { if (!over) return clearInterval(t); if (!$('card').hidden) P.unask(); }, 60); } push(m); loop(); };
N.on.ev = (m) => { if (!live) return; push(m); if (M) { if (m.mini && m.mini.played && m.n === M.n + 1) { M.result = m.mini; S.speed = TEST; } else M.dead = true; M = null; } }; N.on.tic = (m) => { limit = m; };
N.on.cut = () => { if (live) P.say('Connexion perdue, on te reconnecte…', 0); };
N.on.lost = (m) => { // m : le serveur ne connaît plus cette place ; sans m : le réseau n'est pas revenu
  stopMini(); if (m) forget(); if (answer) { answer({ t: 'lost' }); answer = null; return; } live = false; P.card(`<h3>${m ? 'Le salon est fermé' : 'Connexion perdue'}</h3><p>${m ? 'La partie est terminée ou trop ancienne.' : 'Vérifie ton réseau, puis reviens : ta place est gardée.'}</p><div class="row"><button class="big" data-v="1">${m ? 'Menu' : 'Revenir dans la partie'}</button></div>`).then(() => location.replace(location.pathname + (m ? '' : '?salon=' + (read(KEY).code || ''))));
};
const ready = setInterval(() => { if (!$('app').dataset.ready) return; clearInterval(ready); if (q.has('salon')) entry(); }, 50);
}
