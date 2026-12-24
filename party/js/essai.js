/* Page d'essai : lance directement un mini-jeu, sans le plateau. ?jeu=mangues&robots=zinzin le démarre tout de suite ; ?vitesse=10 accélère ; ?duel=1 joue à deux. */
'use strict';
{
const $ = (id) => document.getElementById(id), q = new URLSearchParams(location.search), L = ZPEngine.LEVELS, sel = { racers: 0, level: Math.max(0, L.indexOf(q.get('robots') || 'sport')) }; let faces = [];
const radio = (id, list) => { $(id).innerHTML = list.map((h, i) => `<button role="radio" aria-checked="${sel[id] === i}">${h}</button>`).join(''); [...$(id).children].forEach((b, i) => { b.onclick = () => { sel[id] = i; [...$(id).children].forEach((x, j) => x.setAttribute('aria-checked', String(i === j))); }; }); };
async function play(game) {
  const racers = [sel.racers, ...RACERS.map((_, i) => i).filter((i) => i !== sel.racers).sort(() => Math.random() - .5).slice(0, q.has('duel') ? 1 : 3)]; $('menu').hidden = true; Scene.speed = Number(q.get('vitesse')) || 1;
  window.LAST = await Minis.run({ game, me: RACERS[sel.racers].id, faces, seed: q.has('graine') ? Number(q.get('graine')) : Math.floor(Math.random() * 1e9), players: racers.map((r, i) => ({ id: RACERS[r].id, name: RACERS[r].name, racer: r, bot: i ? L[sel.level] : null })), onPause: () => location.assign(location.pathname) }); $('menu').hidden = false;
}
Scene.load(); Promise.race([headsReady, new Promise((r) => setTimeout(r, 8000))]).then(() => {
  faces = Scene.portraits(); radio('racers', RACERS.map((r, i) => `<img src="${faces[i]}" alt="">${r.name}`)); radio('level', ['Tranquille', 'Sport', 'Zinzin']);
  for (const g of Minis.list) { const b = document.createElement('button'); b.className = 'big'; b.textContent = g.name; b.onclick = () => play(g); $('games').append(b); }
  $('menu').hidden = false; $('load').classList.add('off'); $('app').dataset.ready = '1'; const g = ZPMinis[q.get('jeu')]; if (g) play(g);
});
}
