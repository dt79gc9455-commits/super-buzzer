/* Super Buzzer — client (téléphone, tablette, navigateur) */
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const DIFFS = ['Débutant', 'Classique', 'Confirmé', 'Expert', 'All Stars'];
  const DEMO = !!window.SB_DEMO_QUESTIONS; // build démo = questions embarquées, pas de serveur
  const store = {
    get(k, d) { try { const v = localStorage.getItem('sb_' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem('sb_' + k, JSON.stringify(v)); } catch { /* stockage indisponible */ } },
  };

  // ------------------------------------------------------------------ avatars
  const AV_OPTS = {
    skin: ['#ffdcb5', '#f5c08a', '#d99a6c', '#a0673f', '#6b4226', '#4a2c17'],
    hairStyle: ['court', 'long', 'chignon', 'afro', 'crete', 'rase'],
    hair: ['#111111', '#2b1a10', '#7b3f00', '#d4a017', '#e8e8e8', '#e0457b', '#2de2e6'],
    shirt: ['#3b82f6', '#ef4444', '#22c55e', '#a855f7', '#f59e0b', '#111827', '#ec4899'],
    eyes: ['ronds', 'joyeux', 'malins'],
    acc: ['aucun', 'lunettes', 'casquette', 'bandeau'],
  };
  const AV_LABELS = { skin: 'Peau', hairStyle: 'Coiffure', hair: 'Cheveux', shirt: 'Tenue', eyes: 'Regard', acc: 'Accessoire' };
  const NAMES = { court: 'Court', long: 'Long', chignon: 'Chignon', afro: 'Afro', crete: 'Crête', rase: 'Rasé', ronds: 'Grands yeux', joyeux: 'Rieur', malins: 'Malin', aucun: 'Aucun', lunettes: 'Lunettes', casquette: 'Casquette', bandeau: 'Bandeau' };
  const randomAvatar = () => Object.fromEntries(Object.entries(AV_OPTS).map(([k, v]) => [k, v[Math.floor(Math.random() * v.length)]]));
  const fix = (av) => Object.assign({ skin: '#f5c08a', hairStyle: 'court', hair: '#2b1a10', shirt: '#3b82f6', eyes: 'ronds', acc: 'aucun' }, av || {});
  function shade(hex, f) {
    const n = parseInt(hex.slice(1), 16); const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    const m = (c) => Math.max(0, Math.min(255, Math.round(c * f)));
    return '#' + ((1 << 24) + (m(r) << 16) + (m(g) << 8) + m(b)).toString(16).slice(1);
  }
  function headParts(a, cx, cy, r) {
    const h = a.hair; const s = [];
    // cheveux arrière
    if (a.hairStyle === 'long') s.push(`<path d="M${cx - r * 1.05} ${cy}q0 ${-r * 1.25} ${r * 1.05} ${-r * 1.2}q${r * 1.05} ${-r * .05} ${r * 1.05} ${r * 1.2}v${r * 1.1}h${-r * .35}v${-r * .6}h${-r * 1.4}v${r * .6}h${-r * .35}z" fill="${h}"/>`);
    if (a.hairStyle === 'afro') s.push(`<circle cx="${cx}" cy="${cy - r * .25}" r="${r * 1.32}" fill="${h}"/>`);
    if (a.hairStyle === 'chignon') s.push(`<circle cx="${cx}" cy="${cy - r * 1.15}" r="${r * .42}" fill="${h}"/>`);
    s.push(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="${a.skin}"/>`);
    s.push(`<ellipse cx="${cx - r * .98}" cy="${cy + r * .08}" rx="${r * .16}" ry="${r * .22}" fill="${shade(a.skin, .9)}"/><ellipse cx="${cx + r * .98}" cy="${cy + r * .08}" rx="${r * .16}" ry="${r * .22}" fill="${shade(a.skin, .9)}"/>`);
    // cheveux avant
    if (['court', 'long', 'chignon'].includes(a.hairStyle)) s.push(`<path d="M${cx - r} ${cy - r * .05}q${r * .1} ${-r * 1.05} ${r} ${-r * 1.0}q${r * .95} ${-r * .05} ${r} ${r * 1.0}q${-r * .55} ${-r * .55} ${-r * 1.1} ${-r * .45}q${-r * .5} ${r * .05} ${-r * .9} ${r * .45}z" fill="${h}"/>`);
    if (a.hairStyle === 'afro') s.push(`<path d="M${cx - r} ${cy - r * .1}q${r} ${-r * .9} ${r * 2} 0q${-r * .2} ${-r * .9} ${-r} ${-r * .95}q${-r * .8} 0 ${-r} ${r * .95}z" fill="${h}"/>`);
    if (a.hairStyle === 'crete') s.push(`<path d="M${cx - r * .22} ${cy - r * .9}l${r * .1} ${-r * .55}l${r * .12} ${r * .2}l${r * .12} ${-r * .35}l${r * .12} ${r * .3}l${r * .1} ${-r * .2}l${r * .05} ${r * .65}z" fill="${h}"/>`);
    if (a.hairStyle === 'rase') s.push(`<path d="M${cx - r * .92} ${cy - r * .3}q${r * .92} ${-r * 1.15} ${r * 1.84} 0q${-r * .92} ${-r * .55} ${-r * 1.84} 0z" fill="${h}" opacity=".55"/>`);
    // yeux
    const ey = cy + r * .08, ex = r * .36;
    if (a.eyes === 'ronds') s.push(`<circle cx="${cx - ex}" cy="${ey}" r="${r * .17}" fill="#fff"/><circle cx="${cx + ex}" cy="${ey}" r="${r * .17}" fill="#fff"/><circle cx="${cx - ex + r * .04}" cy="${ey + r * .02}" r="${r * .09}" fill="#1b1030"/><circle cx="${cx + ex + r * .04}" cy="${ey + r * .02}" r="${r * .09}" fill="#1b1030"/>`);
    if (a.eyes === 'joyeux') s.push(`<path d="M${cx - ex - r * .15} ${ey + r * .04}q${r * .15} ${-r * .2} ${r * .3} 0M${cx + ex - r * .15} ${ey + r * .04}q${r * .15} ${-r * .2} ${r * .3} 0" stroke="#1b1030" stroke-width="${r * .09}" fill="none" stroke-linecap="round"/>`);
    if (a.eyes === 'malins') s.push(`<path d="M${cx - ex - r * .16} ${ey}h${r * .3}M${cx + ex - r * .14} ${ey}h${r * .3}" stroke="#1b1030" stroke-width="${r * .1}" stroke-linecap="round"/><path d="M${cx - ex - r * .2} ${ey - r * .2}l${r * .3} ${r * .08}M${cx + ex + r * .2} ${ey - r * .2}l${-r * .3} ${r * .08}" stroke="${shade(a.hair, 1)}" stroke-width="${r * .07}" stroke-linecap="round"/>`);
    s.push(`<path d="M${cx - r * .28} ${cy + r * .46}q${r * .28} ${r * .26} ${r * .56} 0" stroke="#7a2a2a" stroke-width="${r * .09}" fill="none" stroke-linecap="round"/>`);
    s.push(`<ellipse cx="${cx - r * .55}" cy="${cy + r * .38}" rx="${r * .14}" ry="${r * .08}" fill="#ff7a8a" opacity=".45"/><ellipse cx="${cx + r * .55}" cy="${cy + r * .38}" rx="${r * .14}" ry="${r * .08}" fill="#ff7a8a" opacity=".45"/>`);
    if (a.acc === 'lunettes') s.push(`<g stroke="#111" stroke-width="${r * .07}" fill="rgba(140,220,255,.25)"><circle cx="${cx - ex}" cy="${ey}" r="${r * .26}"/><circle cx="${cx + ex}" cy="${ey}" r="${r * .26}"/><path d="M${cx - ex + r * .26} ${ey}h${2 * ex - r * .52}"/></g>`);
    if (a.acc === 'casquette') s.push(`<path d="M${cx - r * 1.02} ${cy - r * .25}q${r * .05} ${-r * .95} ${r * 1.02} ${-r * .95}q${r * .97} 0 ${r * 1.02} ${r * .95}z" fill="${shade(a.shirt, .8)}"/><path d="M${cx} ${cy - r * .3}h${r * 1.45}q${r * .1} ${r * .18} ${-r * .1} ${r * .2}h${-r * 1.35}z" fill="${shade(a.shirt, .6)}"/>`);
    if (a.acc === 'bandeau') s.push(`<rect x="${cx - r}" y="${cy - r * .55}" width="${r * 2}" height="${r * .24}" fill="#ef4444"/><path d="M${cx + r * .95} ${cy - r * .45}l${r * .45} ${-r * .1}l${-r * .05} ${r * .3}z" fill="#ef4444"/>`);
    return s.join('');
  }
  function avatarSVG(av) {
    const a = fix(av);
    return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><path d="M14 104q4-30 36-30t36 30z" fill="${a.shirt}"/><path d="M40 74q10 9 20 0v-8h-20z" fill="${shade(a.skin, .88)}"/><path d="M40 76q10 8 20 0" stroke="${shade(a.shirt, .7)}" stroke-width="3" fill="none"/>${headParts(a, 50, 46, 24)}</svg>`;
  }
  function fighterSVG(av) {
    const a = fix(av); const sk = a.skin; const glove = '#e11d48';
    return `<svg viewBox="0 0 120 170" xmlns="http://www.w3.org/2000/svg"><g class="idle">
      <ellipse cx="58" cy="166" rx="34" ry="5" fill="rgba(0,0,0,.35)"/>
      <path d="M44 112l-10 52h14l10-40 8 40h14l-8-52z" fill="#1f2340"/>
      <path d="M40 116h44l-2-14H42z" fill="${shade(a.shirt, .6)}"/>
      <path d="M40 66q20-10 40 0l4 40H38z" fill="${a.shirt}"/>
      <path d="M44 72q-14 6-8 26l10 2" stroke="${sk}" stroke-width="9" fill="none" stroke-linecap="round"/>
      <circle cx="58" cy="58" r="11" fill="${glove}"/><circle cx="55" cy="54" r="4" fill="#ff7a96"/>
      ${headParts(a, 60, 38, 20)}
      <g class="arm-front"><path d="M74 74q14 4 16-12" stroke="${shade(sk, .95)}" stroke-width="10" fill="none" stroke-linecap="round"/><circle cx="92" cy="56" r="13" fill="${glove}"/><circle cx="89" cy="51" r="4.5" fill="#ff7a96"/><rect x="80" y="62" width="10" height="7" rx="2" fill="#fff"/></g>
    </g></svg>`;
  }

  // ------------------------------------------------------------------ sons (synthétisés, aucun fichier)
  const Sound = {
    ctx: null, on: store.get('sound', true),
    init() { if (!this.ctx) { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { this.on = false; } } if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); },
    tone(freq, dur, type = 'sine', vol = .2, when = 0, slide) {
      if (!this.on || !this.ctx) return; const c = this.ctx; const t = c.currentTime + when;
      const o = c.createOscillator(); const g = c.createGain(); o.type = type; o.frequency.setValueAtTime(freq, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
      o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + .02);
    },
    noise(dur, vol = .3, when = 0, freq = 800) {
      if (!this.on || !this.ctx) return; const c = this.ctx; const t = c.currentTime + when;
      const b = c.createBuffer(1, c.sampleRate * dur, c.sampleRate); const d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
      const s = c.createBufferSource(); s.buffer = b; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
      const g = c.createGain(); g.gain.value = vol; s.connect(f).connect(g).connect(c.destination); s.start(t);
    },
    buzz() { this.tone(880, .12, 'square', .12); this.tone(660, .18, 'square', .1, .08); },
    otherBuzz() { this.tone(520, .08, 'triangle', .08); },
    good() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, .22, 'triangle', .18, i * .07)); },
    bad() { this.tone(180, .45, 'sawtooth', .14, 0, 90); },
    tick() { this.tone(1200, .05, 'square', .05); },
    reveal() { this.tone(392, .15, 'triangle', .1); this.tone(523, .25, 'triangle', .1, .1); },
    jingle() { [392, 523, 659, 784, 659, 1046].forEach((f, i) => this.tone(f, .2, 'square', .08, i * .11)); },
    punch() { this.noise(.18, .5, 0, 1400); this.tone(120, .25, 'sine', .5, 0, 45); },
    ko() { this.noise(.8, .6, 0, 500); this.tone(90, 1.2, 'sawtooth', .3, 0, 30); [784, 659, 523, 392].forEach((f, i) => this.tone(f, .3, 'square', .1, .6 + i * .15)); },
    fanfare() { [523, 523, 523, 659, 784, 659, 784, 1046].forEach((f, i) => this.tone(f, i === 7 ? .7 : .18, 'square', .1, i * .14)); },
    elim() { [392, 330, 262].forEach((f, i) => this.tone(f, .3, 'triangle', .12, i * .18)); },
  };

  // ------------------------------------------------------------------ état
  const S = {
    me: null, token: store.get('token', null), pseudo: store.get('pseudo', ''), avatar: fix(store.get('avatar', null) || randomAvatar()),
    difficulty: store.get('difficulty', 2), size: store.get('size', 6), room: null, players: [], scores: {}, hp: null, round: 0, q: null, myAnswer: null,
    offset: 0, eliminated: false, timers: [], lastMode: null,
  };
  if (!S.pseudo) S.pseudo = 'Joueur' + Math.floor(Math.random() * 900 + 100);
  const serverNow = () => Date.now() + S.offset;
  const later = (ms, f) => { const t = setTimeout(f, ms); S.timers.push(t); return t; };
  const clearLater = () => { S.timers.forEach(clearTimeout); S.timers = []; };

  // ------------------------------------------------------------------ transports
  // écran logo tant que le serveur n'est pas joignable (l'offre gratuite s'endort, réveil ~1 min)
  const Boot = {
    el: document.getElementById('boot'), t0: Date.now(), timer: null,
    msg(t) { const m = document.getElementById('bootMsg'); if (m) m.textContent = t; },
    show() { if (!this.el || DEMO) return; this.t0 = Date.now(); this.el.classList.remove('out'); this.el.classList.add('on'); this.tick(); },
    hide() { clearTimeout(this.timer); this.timer = null; const el = this.el; if (!el) return; el.classList.add('out'); setTimeout(() => el.classList.remove('on'), 400); },
    tick() {
      clearTimeout(this.timer);
      const s = (Date.now() - this.t0) / 1000;
      this.msg(s < 5 ? 'Connexion…' : s < 100 ? 'Le serveur se réveille, ça peut prendre jusqu’à une minute…' : 'Le serveur met du temps. Vérifie ta connexion ou recharge la page.');
      this.timer = setTimeout(() => this.tick(), 1000);
    },
  };
  if (DEMO) { const b = document.getElementById('boot'); if (b) b.remove(); Boot.el = null; } else Boot.tick();
  const Net = {
    ws: null, retry: 0, queue: [],
    connect() {
      const url = (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws';
      const ws = new WebSocket(url); this.ws = ws; setStatus('Connexion au serveur…');
      ws.onopen = () => {
        clearTimeout(this.bootT);
        clearTimeout(this.bootT); this.retry = 0; setStatus('Connecté'); Boot.hide();
        for (let i = 0; i < 5; i++) setTimeout(() => this.send({ type: 'sync', c0: Date.now() }), i * 150);
        this.send({ type: 'hello', token: S.token, pseudo: S.pseudo, avatar: S.avatar });
        this.queue.splice(0).forEach((m) => this.send(m));
      };
      ws.onmessage = (e) => onServer(JSON.parse(e.data));
      ws.onclose = () => { setStatus('Connexion perdue — reconnexion…'); clearTimeout(this.bootT); this.bootT = setTimeout(() => Boot.show(), 3000); setTimeout(() => this.connect(), Math.min(5000, 500 * 2 ** this.retry++)); };
      if (!this.syncTimer) this.syncTimer = setInterval(() => this.send({ type: 'sync', c0: Date.now() }), 5000);
    },
    send(m) { if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(m)); else if (m.type !== 'sync' && m.type !== 'pong') this.queue.push(m); },
  };
  // horloge : on garde les échantillons au plus petit aller-retour (les plus fiables)
  const syncs = [];
  function onSync(m) {
    const now = Date.now(); const rtt = now - m.c0; syncs.push({ rtt, off: m.s + rtt / 2 - now });
    syncs.sort((a, b) => a.rtt - b.rtt); if (syncs.length > 10) syncs.pop();
    S.offset = syncs[0].off;
  }
  function onServer(m) {
    switch (m.type) {
      case 'ping': return Net.send({ type: 'pong', ts: m.ts });
      case 'sync': return onSync(m);
      case 'welcome': S.me = m.me.id; S.token = m.token; store.set('token', m.token); return;
      case 'room': return onRoom(m.room);
      case 'rematch_open': S.rematchCode = m.code; return toast(m.by + ' veut rejouer — appuie sur Rejouer');
      case 'rematch_failed': S.room = null; return play(S.lastMode === 'create' ? 'create' : 'quick');
      case 'fill_bots_at': S.fillAt = m.at; return;
      case 'ev': return onEvent(m.ev, m.data);
      case 'snapshot': return onSnapshot(m.state);
      case 'answer_ack': if (!m.ok && m.reason === 'late') toast('Trop tard !'); return;
      case 'error': return toast(m.message);
      case 'profile': return showProfile(m.profile);
      case 'leaderboard': return showBoard(m.list);
    }
  }
  function send(m) {
    if (DEMO) return Local.handle(m);
    Net.send(m);
  }

  // Mode démo : le même moteur tourne dans la page, avec 5 bots et la banque embarquée
  const Local = {
    game: null, seen: new Set(store.get('seen', [])),
    handle(m) {
      if (m.type === 'quick' || m.type === 'create') return this.start(m.difficulty);
      if (m.type === 'answer' && this.game) { const r = this.game.answer('me', m.qid, m.choice, m.reaction); if (!r.ok && r.reason === 'late') toast('Trop tard !'); }
      if (m.type === 'leave' && this.game) { this.game.clearTimers(); this.game.finished = true; this.game = null; }
    },
    start(diff) {
      S.me = 'me';
      const bank = window.SB_DEMO_QUESTIONS;
      const names = ['Lucie', 'Karim', 'Sofia', 'Maxime', 'Inès', 'Théo', 'Nadia', 'Hugo', 'Yasmine', 'Jules'].sort(() => Math.random() - .5);
      const profile = { 1: [0.72, 3800], 2: [0.66, 3400], 3: [0.6, 3100], 4: [0.56, 2900], 5: [0.52, 2700] }[diff];
      const players = [{ id: 'me', name: S.pseudo, avatar: S.avatar }];
      for (let i = 0; i < S.size - 1; i++) players.push({ id: 'bot' + i, name: names[i], avatar: randomAvatar(), bot: { skill: profile[0] + (Math.random() - .5) * .12, speed: profile[1] * (.85 + Math.random() * .3) } });
      const pool = bank.filter((q) => q[4] === diff);
      const pick = ({ used, recentCats }) => {
        const ok = (q, strict) => !used.has(q[0]) && (!strict || !this.seen.has(q[0])) && !recentCats.includes(q[5]);
        let cand = pool.filter((q) => ok(q, true));
        if (cand.length < 20) { cand = pool.filter((q) => ok(q, false)); }
        const q = cand[Math.floor(Math.random() * cand.length)];
        this.seen.add(q[0]); if (this.seen.size > 3000) this.seen = new Set([...this.seen].slice(-2000)); store.set('seen', [...this.seen]);
        return { id: q[0], text: q[1], answer: q[2], wrong: q[3], difficulty: q[4], category: q[5], explanation: q[6] || null };
      };
      S.room = null;
      const k = window.SB_TIME_SCALE; // accélération pour les tests automatiques
      const config = k ? Object.fromEntries(['introMs', 'readMinMs', 'readMaxMs', 'answerMs', 'revealMs', 'fightRevealMs', 'roundEndMs', 'choicesLeadMs'].map((n) => [n, SBEngine.DEFAULTS[n] * k])) : {};
      this.game = new SBEngine.Game({ players, pickQuestion: pick, config, emit: (t, p) => setTimeout(() => onEvent(t, p), 0) });
      this.game.start();
    },
  };

  // ------------------------------------------------------------------ écrans
  function show(id) { document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === id)); }
  function overlay(id, on) { $('#' + id).classList.toggle('show', on); }
  function setStatus(t) { $('#netStatus').textContent = DEMO ? `Démo hors ligne : toi contre ${S.size - 1} bots, avec les questions embarquées` : t; }
  let toastT; function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('show'), 2600); }
  function banner(t) { const b = $('#banner'); b.textContent = t; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); }

  function renderDiffChips(el, cur, onPick) {
    el.innerHTML = DIFFS.map((d, i) => `<button class="chip ${cur === i + 1 ? 'on' : ''}" data-d="${i + 1}">${d}</button>`).join('');
    el.onclick = (e) => { const b = e.target.closest('[data-d]'); if (b) onPick(Number(b.dataset.d)); };
  }
  function renderHome() {
    $('#homeAvatar').innerHTML = avatarSVG(S.avatar);
    $('#pseudo').value = S.pseudo;
    renderDiffChips($('#diffChips'), S.difficulty, (d) => { S.difficulty = d; store.set('difficulty', d); renderHome(); });
    $('#sizeChips').innerHTML = [6, 8].map((n) => `<button class="chip ${S.size === n ? 'on' : ''}" data-n="${n}">${n} joueurs</button>`).join('');
    $('#quickSub').textContent = (DEMO ? `solo contre ${S.size - 1} bots` : `jusqu’à ${S.size} joueurs en ligne`) + ' — ' + DIFFS[S.difficulty - 1];
  }
  function savePseudo() { S.pseudo = ($('#pseudo').value || '').trim().slice(0, 16) || S.pseudo; store.set('pseudo', S.pseudo); if (!DEMO) Net.send({ type: 'hello', token: S.token, pseudo: S.pseudo, avatar: S.avatar }); }

  function renderAvatarEditor() {
    $('#avatarPreview').innerHTML = avatarSVG(S.avatar);
    $('#avatarOpts').innerHTML = Object.entries(AV_OPTS).map(([k, vals]) => `<div class="opt-row"><span>${AV_LABELS[k]}</span><div class="chips">${vals.map((v) => v.startsWith('#')
      ? `<button class="sw ${S.avatar[k] === v ? 'on' : ''}" style="background:${v}" data-k="${k}" data-v="${v}" aria-label="${v}"></button>`
      : `<button class="chip ${S.avatar[k] === v ? 'on' : ''}" data-k="${k}" data-v="${v}">${NAMES[v] || v}</button>`).join('')}</div></div>`).join('');
  }
  $('#avatarOpts').onclick = (e) => { const b = e.target.closest('[data-k]'); if (!b) return; S.avatar[b.dataset.k] = b.dataset.v; store.set('avatar', S.avatar); renderAvatarEditor(); };

  // ------------------------------------------------------------------ salon
  function onRoom(room) {
    S.room = room;
    if (room.state === 'playing' || room.state === 'over') return;
    show('lobby');
    $('#lobbyTitle').textContent = room.private ? 'Salon privé' : 'Partie publique';
    $('#codeBox').style.display = room.private ? '' : 'none';
    $('#roomCode').textContent = room.code;
    const isHost = room.private && room.hostId && ('p' + room.hostId) === S.me;
    $('#hostCtrl').style.display = isHost ? '' : 'none';
    renderDiffChips($('#lobbyDiff'), room.difficulty, (d) => send({ type: 'set_difficulty', difficulty: d }));
    const cap = room.capacity || 6;
    $('#seats').className = 'seats' + (cap > 6 ? ' c8' : '');
    const seats = []; for (let i = 0; i < cap; i++) {
      const m = room.members[i];
      seats.push(m ? `<div class="seat"><div class="av">${avatarSVG(m.avatar)}</div><div class="nm">${esc(m.name)}${m.id === S.me ? ' (toi)' : ''}</div>${'p' + room.hostId === m.id && room.private ? '<div class="host">hôte</div>' : ''}</div>`
        : `<div class="seat empty">En attente<span class="dots"></span></div>`);
    }
    $('#seats').innerHTML = seats.join('');
    clearInterval(S.lobbyTick);
    const info = () => {
      let t = `${room.members.length}/${cap} joueurs — niveau ${room.difficultyName}`;
      if (room.startsAt) t = 'Début dans ' + Math.max(0, Math.ceil((room.startsAt - serverNow()) / 1000)) + ' s…';
      else if (!room.private && S.fillAt) t += ` — départ dans ${Math.max(0, Math.ceil((S.fillAt - serverNow()) / 1000))} s${room.members.length < 6 ? ', des bots complètent jusqu’à 6' : ''}`;
      else if (room.private && !isHost) t += ' — l’hôte lance la partie';
      $('#lobbyInfo').textContent = t;
    };
    info(); S.lobbyTick = setInterval(info, 250);
  }

  // ------------------------------------------------------------------ partie
  const pl = (id) => S.players.find((p) => p.id === id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function onEvent(ev, d) {
    const h = handlers[ev]; if (h) h(d);
  }
  const handlers = {
    game_start(d) {
      clearInterval(S.lobbyTick); clearLater();
      S.players = d.players; S.eliminated = false; S.round = 0; S.hp = null; S.scores = {};
      $('#game').className = 'screen'; show('game'); overlay('victory', false); overlay('standings', false);
      renderPodiums();
    },
    round_intro(d) {
      S.round = d.round; S.active = d.players; S.hp = d.hp; S.scores = {}; d.players.forEach((id) => { S.scores[id] = 0; });
      overlay('standings', false);
      $('#splashSmall').textContent = d.short; $('#splashTitle').textContent = d.name; $('#splashRules').textContent = d.rules;
      $('#splash').classList.toggle('fight', d.round === 3);
      overlay('splash', true); Sound.jingle();
      clearTimeout(S.splashT); S.splashT = setTimeout(() => overlay('splash', false), 4300);
      $('#roundName').textContent = d.short + ' · ' + d.name;
      $('#game').classList.toggle('fight', d.round === 3);
      S.eliminated = !d.players.includes(S.me);
      $('#game').classList.toggle('spect', S.eliminated);
      if (d.round === 3) setupFight(); else renderPodiums();
      $('#qText').textContent = ''; $('#qCat').textContent = ''; $('#answers').innerHTML = ''; $('#valueBadge').textContent = '';
    },
    question(d) {
      clearLater(); S.q = d; S.myAnswer = null; S.unlocked = false;
      overlay('splash', false); overlay('standings', false);
      $('#qCount').textContent = d.sudden ? 'Mort subite' : `${d.index + 1}/${d.total}`;
      $('#valueBadge').textContent = d.value ? `±${d.value} pt${d.value > 1 ? 's' : ''}` : '';
      $('#qCat').textContent = d.category || '';
      $('#qText').textContent = d.text; $('#qExpl').textContent = '';
      const card = $('#qcard'); card.classList.remove('enter', 'revealed'); void card.offsetWidth; card.classList.add('enter');
      document.querySelectorAll('.pod').forEach((p) => { p.classList.remove('buzzed', 'good', 'bad'); });
      $('#answers').className = 'answers'; $('#answers').innerHTML = [0, 1, 2, 3].map((i) => `<button class="ans wait" disabled><span class="k">${'ABCD'[i]}</span>…</button>`).join('');
      const f = $('#timerFill'); f.style.transition = 'none'; f.style.transform = 'scaleX(1)';
      Sound.reveal();
    },
    choices(d) {
      if (!S.q || S.q.qid !== d.qid) return;
      S.q.choices = d.choices;
      const wait = Math.max(0, d.unlockAt - serverNow());
      later(wait, () => unlock(d));
    },
    buzz(d) {
      const p = document.querySelector(`.pod[data-id="${d.playerId}"]`);
      if (p) { p.classList.add('buzzed'); p.querySelector('.order').textContent = d.order; }
      if (d.playerId !== S.me) Sound.otherBuzz();
    },
    reveal(d) {
      clearLater(); lockAnswers();
      $('#qExpl').textContent = d.explanation || ''; $('#qcard').classList.add('revealed');
      const f = $('#timerFill'); const cur = getComputedStyle(f).transform; f.style.transition = 'none'; f.style.transform = cur;
      const btns = [...document.querySelectorAll('.ans')];
      btns.forEach((b, i) => { b.classList.toggle('right', i === d.correctIndex); if (i !== d.correctIndex) b.classList.add('dim'); });
      const mine = d.results.find((r) => r.id === S.me);
      if (mine && mine.choice != null && !mine.correct && btns[mine.choice]) { btns[mine.choice].classList.remove('dim'); btns[mine.choice].classList.add('wrong'); }
      if (mine && mine.choice != null) { if (mine.correct) { Sound.good(); flash('good'); } else { Sound.bad(); flash('bad'); } } else Sound.reveal();
      if (S.round === 3) return fightReveal(d);
      S.scores = d.scores;
      for (const r of d.results) {
        const p = document.querySelector(`.pod[data-id="${r.id}"]`); if (!p) continue;
        p.classList.remove('buzzed'); if (r.choice != null) p.classList.add(r.correct ? 'good' : 'bad');
        p.querySelector('.sc').textContent = d.scores[r.id];
        const de = p.querySelector('.delta');
        if (r.delta) { de.textContent = (r.delta > 0 ? '+' : '') + r.delta; de.className = 'delta show ' + (r.delta > 0 ? 'pos' : 'neg'); }
        else de.className = 'delta';
      }
    },
    round_end(d) {
      $('#standTitle').textContent = 'Fin de la ' + (d.round === 1 ? '1re' : '2e') + ' manche';
      $('#standList').innerHTML = d.standings.map((s, i) => {
        const p = pl(s.id); const q = d.qualified.includes(s.id);
        return `<li class="${q ? 'q' : 'e'}" style="animation-delay:${i * .12}s"><div class="av">${avatarSVG(p.avatar)}</div><div class="n">${esc(p.name)}${s.id === S.me ? ' (toi)' : ''}<small>${s.correct} bonne${s.correct > 1 ? 's' : ''} réponse${s.correct > 1 ? 's' : ''}${s.tiebreak ? ' · départagé : ' + s.tiebreak : ''}</small></div><span class="tag">${q ? 'qualifié' : 'éliminé'}</span><span class="s">${s.score}</span></li>`;
      }).join('');
      $('#standActions').classList.toggle('show', d.eliminated.includes(S.me));
      overlay('standings', true);
      for (const id of d.eliminated) { const p = pl(id); if (p) p.eliminatedIn = d.round; }
      if (d.eliminated.includes(S.me)) { Sound.elim(); later(800, () => toast('Éliminé… mais tu peux regarder la suite !')); } else if (d.qualified.includes(S.me)) Sound.good();
    },
    sudden_death(d) { S.hp = d.hp; updateHP(); banner(d.reason === 'double_ko' ? 'DOUBLE K.O. ! MORT SUBITE' : 'ÉGALITÉ ! MORT SUBITE'); },
    player_left(d) { const p = document.querySelector(`.pod[data-id="${d.playerId}"]`); if (p) p.classList.add('gone'); },
    game_over(d) {
      clearLater(); overlay('standings', false);
      if (d.aborted) { toast('Partie interrompue'); return goHome(); }
      later(S.round === 3 ? 1200 : 0, () => showVictory(d));
    },
    error(d) { toast(d.message); },
  };

  function onSnapshot(st) {
    // reconnexion en pleine partie : on reconstruit l'essentiel
    S.players = st.players; S.round = st.round; S.scores = st.scores; S.hp = st.hp;
    S.eliminated = !!(pl(S.me) && pl(S.me).eliminatedIn);
    show('game'); $('#game').classList.toggle('fight', st.round === 3); $('#game').classList.toggle('spect', S.eliminated);
    $('#roundName').textContent = st.roundName || '';
    if (st.round === 3) setupFight(); else renderPodiums();
    if (st.question) { handlers.question(st.question); if (st.question.choices) handlers.choices({ qid: st.question.qid, choices: st.question.choices, unlockAt: st.question.unlockAt }); }
  }

  function renderPodiums() {
    const list = S.round >= 2 ? S.players.filter((p) => !p.eliminatedIn || p.eliminatedIn >= S.round) : S.players;
    const el = $('#podiums'); el.className = 'podiums' + ([4, 7, 8].includes(list.length) ? ' n' + list.length : '');
    el.innerHTML = list.map((p) => `<div class="pod ${p.id === S.me ? 'me' : ''} ${p.eliminatedIn && p.eliminatedIn < S.round ? 'out' : ''}" data-id="${p.id}"><div class="av">${avatarSVG(p.avatar)}</div><span class="order"></span><div class="desk"><div class="nm">${esc(p.id === S.me ? 'Toi' : p.name)}</div><div class="sc">${S.scores[p.id] ?? 0}</div></div><span class="delta"></span></div>`).join('');
  }

  function unlock(d) {
    if (!S.q || S.q.qid !== d.qid) return;
    S.unlocked = true; S.shownAt = Date.now();
    const n = d.choices.length; const el = $('#answers');
    el.className = 'answers' + (n === 2 ? ' two' : '');
    const canPlay = !S.eliminated;
    el.innerHTML = d.choices.map((c, i) => `<button class="ans" data-i="${i}" ${canPlay ? '' : 'disabled'}><span class="k">${'ABCD'[i]}</span>${esc(c)}</button>`).join('');
    // le chrono part du moment de l'ouverture côté serveur
    const left = Math.max(0, S.q.duration - (serverNow() - d.unlockAt));
    const f = $('#timerFill'); f.style.transition = 'none'; f.style.transform = `scaleX(${left / S.q.duration})`; void f.offsetWidth;
    f.style.transition = `transform ${left}ms linear`; f.style.transform = 'scaleX(0)';
    for (let s = 3; s >= 1; s--) if (left - s * 1000 > 0) later(left - s * 1000, () => { if (!S.myAnswer) Sound.tick(); });
    later(left + 50, lockAnswers);
  }
  function lockAnswers() { document.querySelectorAll('.ans').forEach((b) => { b.disabled = true; }); }
  $('#answers').addEventListener('pointerdown', (e) => {
    const b = e.target.closest('.ans'); if (!b || b.disabled || S.myAnswer != null || !S.unlocked || S.eliminated) return;
    const i = Number(b.dataset.i); const reaction = Date.now() - S.shownAt; // mesuré sur l'appareil, contrôlé par le serveur
    S.myAnswer = i; b.classList.add('mine'); lockAnswers(); Sound.init(); Sound.buzz();
    if (navigator.vibrate) navigator.vibrate(30);
    send({ type: 'answer', qid: S.q.qid, choice: i, reaction });
  });
  function flash(kind) { document.body.classList.remove('flash-good', 'flash-bad'); void document.body.offsetWidth; document.body.classList.add('flash-' + kind); }

  // ------------------------------------------------------------------ le Fight
  function setupFight() {
    const [a, b] = S.active.map(pl);
    // si je suis finaliste, je suis toujours à gauche
    S.fL = a.id === S.me || b.id !== S.me ? a : b; S.fR = S.fL === a ? b : a;
    $('#hpNameL').textContent = S.fL.id === S.me ? 'Toi' : S.fL.name; $('#hpNameR').textContent = S.fR.id === S.me ? 'Toi' : S.fR.name;
    $('#fighterL').innerHTML = fighterSVG(S.fL.avatar); $('#fighterR').innerHTML = fighterSVG(S.fR.avatar);
    $('#fighterL').className = 'fighter left'; $('#fighterR').className = 'fighter right';
    $('#fx').innerHTML = '';
    updateHP();
  }
  function updateHP() {
    if (!S.hp || !S.fL) return;
    for (const [side, p] of [['left', S.fL], ['right', S.fR]]) {
      const v = S.hp[p.id]; const box = document.querySelector('.hp.' + side);
      box.querySelector('.fill').style.transform = `scaleX(${v / 100})`;
      box.querySelector('.ghost').style.transform = `scaleX(${v / 100})`;
      box.querySelector('.hp-val').textContent = v + '%';
      box.classList.toggle('low', v <= 40);
    }
  }
  function fightReveal(d) {
    const el = (id) => (id === S.fL.id ? $('#fighterL') : $('#fighterR'));
    const fx = $('#fx');
    if (!d.hits.length) { if (!d.results.some((r) => r.choice != null)) banner('PERSONNE !'); return; }
    const isDouble = d.hits.length > 1;
    if (isDouble) banner('COUP DOUBLE !');
    d.hits.forEach((h, k) => {
      later(400 + k * (isDouble ? 0 : 250), () => {
        const atk = el(h.from), tgt = el(h.to);
        atk.classList.remove('punch'); void atk.offsetWidth; atk.classList.add('punch');
        setTimeout(() => atk.classList.remove('punch'), 650);
        later(170, () => {
          Sound.punch(); tgt.classList.remove('hit'); void tgt.offsetWidth; tgt.classList.add('hit');
          setTimeout(() => tgt.classList.remove('hit'), 600);
          $('#game').classList.remove('shake'); void $('#game').offsetWidth; $('#game').classList.add('shake');
          const right = h.to === S.fR.id; const x = right ? 70 : 30;
          fx.insertAdjacentHTML('beforeend', `<div class="burst" style="left:${x}%;top:38%"></div><div class="boom" style="left:${x - 10}%;top:12%">-${h.dmg}%</div>`);
          S.hp = Object.assign({}, S.hp, { [h.to]: d.hp[h.to] }); updateHP();
          if (navigator.vibrate) navigator.vibrate([40, 30, 60]);
          setTimeout(() => fx.querySelectorAll('.burst, .boom').forEach((n) => n.remove()), 900);
        });
      });
    });
    S.hp = d.hp;
    if (d.ko && d.ko.length === 1) {
      later(1300, () => {
        const loser = el(d.ko[0]); const winner = el(d.ko[0] === S.fL.id ? S.fR.id : S.fL.id);
        loser.classList.add('ko'); later(500, () => winner.classList.add('win'));
        fx.insertAdjacentHTML('beforeend', '<div class="ko-text">K.O.!</div>'); Sound.ko();
      });
    }
  }

  // ------------------------------------------------------------------ victoire
  function showVictory(d) {
    const w = pl(d.winner);
    $('#winHow').textContent = { ko: 'VICTOIRE PAR K.O.', points: 'VICTOIRE AUX POINTS DE VIE', rapidite: 'VICTOIRE À LA RAPIDITÉ', forfait: 'VICTOIRE PAR FORFAIT' }[d.how] || 'VICTOIRE';
    $('#winAvatar').innerHTML = avatarSVG(w.avatar);
    $('#winName').textContent = w.id === S.me ? 'Tu as gagné !' : w.name;
    $('#finalRank').innerHTML = d.ranking.map((id, i) => { const p = pl(id); return `<li style="animation-delay:${.3 + i * .1}s"><b>${i + 1}</b><div class="av">${avatarSVG(p.avatar)}</div><span class="n">${esc(p.name)}${id === S.me ? ' (toi)' : ''}</span></li>`; }).join('');
    overlay('victory', true); Sound.fanfare(); confetti();
  }
  function confetti() {
    const c = $('#confetti'); const ctx = c.getContext('2d'); const W = c.width = c.offsetWidth * devicePixelRatio; const H = c.height = c.offsetHeight * devicePixelRatio;
    const cols = ['#ffc93c', '#ff3d81', '#2de2e6', '#2bd96b', '#fff', '#a855f7'];
    const P = Array.from({ length: 160 }, () => ({ x: Math.random() * W, y: -Math.random() * H * .6, vx: (Math.random() - .5) * 3, vy: 2 + Math.random() * 4, r: Math.random() * 6, s: 6 + Math.random() * 8, c: cols[Math.floor(Math.random() * cols.length)] }));
    let f = 0; (function tick() {
      ctx.clearRect(0, 0, W, H);
      for (const p of P) { p.x += p.vx; p.y += p.vy * devicePixelRatio; p.r += .1; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); ctx.restore(); if (p.y > H) { p.y = -10; p.x = Math.random() * W; } }
      if (++f < 420 && $('#victory').classList.contains('show')) requestAnimationFrame(tick); else ctx.clearRect(0, 0, W, H);
    })();
  }

  // ------------------------------------------------------------------ profil, classement, règles
  function modal(html) { $('#modalBody').innerHTML = html; overlay('modal', true); }
  function showProfile(p) {
    if (!p) return;
    const taux = p.reponses ? Math.round(100 * p.bonnes_reponses / p.reponses) : 0;
    modal(`<h3>${esc(p.pseudo)}</h3><div class="stat-grid"><div><b>${p.classement}</b><small>points</small></div><div><b>#${p.rang}</b><small>rang</small></div><div><b>${p.parties}</b><small>parties</small></div><div><b>${p.victoires}</b><small>victoires</small></div><div><b>${p.parties - p.victoires}</b><small>défaites</small></div><div><b>${taux}%</b><small>bonnes rép.</small></div></div>
      <h4>Dernières parties</h4><ul class="list">${p.historique.map((h) => `<li><span>${new Date(h.fin).toLocaleDateString('fr-BE')} · ${DIFFS[h.difficulte - 1]}</span><b>${h.rang === 1 ? '🏆 1er' : h.rang + 'e'}</b></li>`).join('') || '<li>Pas encore de partie</li>'}</ul>`);
  }
  function showBoard(list) {
    modal(`<h3>Classement général</h3><ul class="list">${list.map((r, i) => `<li><b>${i + 1}</b><div class="av">${avatarSVG(r.avatar)}</div><span>${esc(r.pseudo)}</span><small>${r.victoires} V / ${r.parties}</small><b>${r.classement}</b></li>`).join('') || '<li>Personne pour l’instant</li>'}</ul>`);
  }
  function showRules() {
    const R = SBEngine.ROUNDS;
    modal(`<h3>Règles</h3><div class="rules"><p>6 joueurs, 3 manches. Les propositions apparaissent après la lecture de la question : touche la bonne le plus vite possible. Une seule réponse par question.</p>
      <h4>1 · ${R[1].name}</h4><p>${R[1].rules}</p><h4>2 · ${R[2].name}</h4><p>${R[2].rules}</p><h4>3 · ${R[3].name}</h4><p>${R[3].rules}</p>
      <h4>Égalités</h4><p>À score égal : le plus de bonnes réponses, puis la rapidité cumulée, puis le classement de la manche précédente.</p>
      <h4>Joueurs</h4><p>De 6 à 8 joueurs. S’il manque du monde, des bots complètent jusqu’à 6.</p>
      <h4>Crédits</h4><p>Questions : OpenQuizzDB (CC BY-SA 4.0) et Wikidata (CC0).</p></div>`);
  }

  // ------------------------------------------------------------------ navigation
  function goHome() { S.room = null; S.eliminated = false; $('#game').classList.remove('spect', 'fight'); clearLater(); clearInterval(S.lobbyTick); ['victory', 'standings', 'splash'].forEach((o) => overlay(o, false)); renderHome(); show('home'); }
  $('#sizeChips').onclick = (e) => { const b = e.target.closest('[data-n]'); if (b) { S.size = Number(b.dataset.n); store.set('size', S.size); renderHome(); setStatus(''); } };
  function play(kind) { Sound.init(); savePseudo(); S.lastMode = kind; send({ type: kind, difficulty: S.difficulty, size: S.size }); if (!DEMO) { show('lobby'); $('#seats').innerHTML = ''; $('#lobbyInfo').textContent = 'Recherche d’un salon…'; } }
  $('#btnQuick').onclick = () => play('quick');
  function onlineInfo() {
    modal(`<h3>Mode en ligne</h3><div class="rules"><p>Cette démo tourne dans ton navigateur, sans serveur : elle ne peut pas relier de vrais joueurs. Le mode en ligne (parties publiques, salons privés avec code, 6 à 8 joueurs, profil et classement) est dans le projet complet.</p><h4>Pour l’essayer</h4><p>Dans le dossier du projet : <b>npm install</b> puis <b>npm start</b>, et ouvre <b>http://IP-de-ton-ordi:8080</b> sur plusieurs téléphones du même Wi-Fi.</p><h4>Pour le mettre en ligne</h4><p>Il faut un hébergeur qui garde les connexions temps réel ouvertes (Render, Railway, Fly.io…).</p></div>`);
  }
  $('#btnCreate').onclick = () => (DEMO ? onlineInfo() : play('create'));
  $('#btnJoin').onclick = () => { if (DEMO) return onlineInfo(); const c = prompt('Code du salon'); if (c) { Sound.init(); savePseudo(); send({ type: 'join', code: c }); } };
  $('#btnStart').onclick = () => send({ type: 'start' });
  $('#btnLeaveLobby').onclick = () => { send({ type: 'leave' }); goHome(); };
  $('#btnShare').onclick = async () => {
    const url = location.origin + location.pathname + '?salon=' + S.room.code;
    const text = `Rejoins-moi sur Super Buzzer ! Code : ${S.room.code}`;
    try { if (navigator.share) await navigator.share({ title: 'Super Buzzer', text, url }); else { await navigator.clipboard.writeText(url); toast('Lien copié'); } } catch { /* annulé */ }
  };
  $('#btnAgain').onclick = () => {
    overlay('victory', false);
    const code = S.rematchCode || (S.room && S.room.code);
    if (!DEMO && code) { Sound.init(); S.rematchCode = null; show('lobby'); $('#seats').innerHTML = ''; $('#lobbyInfo').textContent = 'Retour au salon…'; send({ type: 'rematch', code }); }
    else play(S.lastMode === 'create' && !DEMO ? 'create' : 'quick');
  };
  $('#btnHome').onclick = () => { send({ type: 'leave' }); goHome(); };
  const leaveGame = () => { send({ type: 'leave' }); goHome(); };
  $('#btnSpectLeave').onclick = leaveGame;
  $('#btnStandLeave').onclick = leaveGame;
  $('#btnStandWatch').onclick = () => overlay('standings', false);
  $('#btnQuit').onclick = () => {
    if (S.eliminated) return leaveGame();
    modal(`<h3>Quitter la partie ?</h3><p>Tu seras compté comme forfait et les autres continueront sans toi.</p><div class="row"><button class="btn ghost" id="qStay">Rester</button><button class="btn gold" id="qLeave"><b>Quitter</b></button></div>`);
    $('#qStay').onclick = () => overlay('modal', false);
    $('#qLeave').onclick = () => { overlay('modal', false); leaveGame(); };
  };
  $('#btnProfile').onclick = () => (DEMO ? onlineInfo() : send({ type: 'profile' }));
  $('#btnBoard').onclick = () => (DEMO ? onlineInfo() : send({ type: 'leaderboard' }));
  $('#btnRules').onclick = showRules;
  $('#modalClose').onclick = () => overlay('modal', false);
  $('#editAvatar').onclick = $('#homeAvatar').onclick = () => { renderAvatarEditor(); show('avatarScreen'); };
  $('#avatarDone').onclick = () => { savePseudo(); goHome(); };
  $('#pseudo').onchange = savePseudo;
  document.addEventListener('pointerdown', () => Sound.init(), { once: true });

  // ------------------------------------------------------------------ démarrage
  if (DEMO) { document.body.classList.add('demo'); document.querySelectorAll('.online-only .btn').forEach((b) => b.classList.add('soft')); }
  renderHome(); setStatus('');
  if (!DEMO) {
    Net.connect();
    const code = new URLSearchParams(location.search).get('salon');
    if (code) send({ type: 'join', code });
  }
  window.SB = { S, avatarSVG, fighterSVG, onEvent, handlers }; // pour le débogage
})();
