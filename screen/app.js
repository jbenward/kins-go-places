(function () {
  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const fmt = (iso) => { try { return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }); } catch { return ''; } };

  let kinId = '';
  let places = { haunts: [], someday: [], log: [] };
  let state = {};
  let settings = { threshold: 40 };
  let sel = { id: '', list: '' };
  let canSave = false;
  let busy = false;
  const P = { places: () => `places/${kinId}.json`, state: () => `state/${kinId}.json`, settings: 'settings.json' };

  function setStatus(text, kind) { $('statusText').textContent = text || ''; $('statusDot').className = 'dot ' + (kind || ''); $('status').classList.toggle('hidden', !text); }
  function setBusy(b) { busy = b; ['refresh', 'setup', 'plan', 'been', 'beenGo'].forEach((id) => { $(id).disabled = b || !kinId; }); }
  const selected = () => (places[sel.list] || []).find((p) => p.id === sel.id);

  function renderGate() {
    const empty = !places.haunts.length && !places.someday.length;
    $('setup').classList.toggle('hidden', !empty);
    if (empty) { $('gateText').textContent = 'No places yet. Ask the Kin where they love to go.'; $('gateDot').className = 'dot warn'; return; }
    const t = Number(settings.threshold);
    const last = state.last_refresh ? `Last refresh ${fmt(state.last_refresh)}` : 'Not refreshed yet';
    const gate = state.last_count != null ? ` · ${state.last_count} messages that week (needs ${t})` : ` · needs ${t} messages a week`;
    $('gateText').textContent = `${last}${gate} · next refresh Sunday`;
    $('gateDot').className = 'dot ' + (state.last_count == null || state.last_count >= t ? 'good' : 'warn');
  }

  function renderList(key, box, label, title) {
    const list = places[key] || [];
    label.textContent = `${title} · ${list.length}`;
    box.textContent = '';
    if (!list.length) box.appendChild(el('div', 'empty', key === 'haunts' ? 'Favorite places will show here.' : 'Dream places will show here.'));
    list.forEach((p) => {
      const card = el('div', 'card place' + (p.id === sel.id ? ' sel' : ''));
      const head = el('div', 'row'); head.appendChild(el('b', null, p.name));
      if (p.vibe) head.appendChild(el('span', 'badge vibe', p.vibe));
      card.appendChild(head);
      if (p.why) card.appendChild(el('div', null, p.why));
      const meta = [p.with ? `With ${p.with}` : (key === 'haunts' ? 'Alone' : ''), p.often].filter(Boolean).join(' · ');
      if (meta) card.appendChild(el('div', 'muted', meta));
      card.addEventListener('click', () => { sel = { id: p.id, list: key }; closeBoxes(); render(); });
      box.appendChild(card);
    });
  }

  function render() {
    renderList('haunts', $('haunts'), $('hLabel'), 'Favorites');
    renderList('someday', $('someday'), $('sLabel'), 'Someday');
    const p = selected();
    $('actions').classList.toggle('hidden', !p);
    if (p) { $('selName').textContent = `${p.name} selected`; $('been').classList.toggle('hidden', sel.list !== 'someday'); }
    const been = places.been || [];
    $('beenSection').classList.toggle('hidden', !been.length);
    $('beenList').textContent = '';
    been.forEach((b) => { const c = el('div', 'card'); c.append(el('b', null, `${b.name} · ${fmt(b.visited_at)}`), el('div', null, b.story || '')); $('beenList').appendChild(c); });
    $('log').textContent = '';
    (places.log || []).slice(0, 25).forEach((l) => $('log').appendChild(el('li', null, `${fmt(l.at)}: ${l.text}`)));
    if (!(places.log || []).length) $('log').appendChild(el('li', null, 'Nothing yet.'));
    renderGate(); setBusy(busy);
  }

  function closeBoxes() { $('editBox').classList.add('hidden'); $('beenBox').classList.add('hidden'); }

  async function load() {
    if (!kinId) return;
    try {
      const [pl, st, se] = await Promise.all([Kin.readJSON(P.places(), {}), Kin.readJSON(P.state(), {}), Kin.readJSON(P.settings, {})]);
      places = { haunts: [], someday: [], log: [], ...pl }; state = st; settings = { threshold: 40, ...se };
      canSave = true;
    } catch { canSave = false; setStatus('Could not read saved places. Nothing will be saved until it can.', 'bad'); }
    if (!selected()) sel = { id: '', list: '' };
    $('threshold').value = settings.threshold;
    render();
  }

  async function save(msg) {
    if (!canSave) return setStatus('Saved data could not be read, so nothing is saved.', 'bad');
    try { await Kin.writeJSON(P.places(), places); setStatus(msg, 'good'); } catch { setStatus('Could not save.', 'bad'); }
  }

  async function runAction(name, label, input) {
    if (busy) return;
    setBusy(true); setStatus(label, 'busy');
    const r = await Kin.action(name, { kin_id: kinId, ...(input || {}) });
    setBusy(false);
    setStatus(r.summary || (r.ok ? 'Done.' : 'That did not work.'), r.ok ? 'good' : 'bad');
    await load();
  }

  async function initKins(msg) {
    const list = (msg && Array.isArray(msg.kins)) ? msg.kins.filter((k) => k && k.id) : [];
    const sigOf = (l) => JSON.stringify(l.map((k) => [k.id, k.name]));
    // The host re-sends 'kins' on other events; ignore empty or unchanged lists so the choice is never lost.
    if (!list.length && initKins.sig) return;
    if (initKins.sig && sigOf(list) === initKins.sig) return;
    initKins.sig = sigOf(list);
    const s = $('kin'); s.textContent = '';
    list.forEach((k) => { const o = el('option', null, k.name); o.value = k.id; s.appendChild(o); });
    const current = msg && typeof msg.current === 'string' ? msg.current : '';
    kinId = (list.find((k) => k.id === kinId) || list.find((k) => k.id === current) || list[0] || {}).id || '';
    s.value = kinId;
    if (!list.length) { $('gateText').textContent = 'No Kin is attached yet. Open this app’s settings → Kins to add one.'; return; }
    await load();
  }

  $('kin').addEventListener('change', (e) => { kinId = e.target.value; sel = { id: '', list: '' }; closeBoxes(); load(); });
  $('setup').addEventListener('click', () => runAction('setup_places', 'Asking where they love to go… this can take a few seconds.'));
  $('refresh').addEventListener('click', () => runAction('refresh_places', 'Asking whether anything has changed…'));
  $('plan').addEventListener('click', () => { const p = selected(); if (p) runAction('plan_outing', `Having the Kin suggest ${p.name}…`, { place_id: p.id }); });
  $('been').addEventListener('click', () => { $('editBox').classList.add('hidden'); $('beenBox').classList.toggle('hidden'); });
  $('beenGo').addEventListener('click', () => { const p = selected(); if (p) { closeBoxes(); runAction('been_there', `Asking how ${p.name} went…`, { place_id: p.id, note: $('beenNote').value.trim() }); $('beenNote').value = ''; } });
  $('edit').addEventListener('click', () => {
    const p = selected(); if (!p) return;
    $('beenBox').classList.add('hidden');
    $('eName').value = p.name || ''; $('eWhy').value = p.why || ''; $('eVibe').value = p.vibe || ''; $('eWith').value = p.with || ''; $('eOften').value = p.often || '';
    $('oftenWrap').classList.toggle('hidden', sel.list !== 'haunts');
    $('editBox').classList.toggle('hidden');
  });
  $('eCancel').addEventListener('click', closeBoxes);
  $('eSave').addEventListener('click', async () => {
    const p = selected(); if (!p) return;
    const old = p.name;
    Object.assign(p, { name: $('eName').value.trim() || p.name, why: $('eWhy').value.trim(), vibe: $('eVibe').value.trim().toLowerCase(), with: $('eWith').value.trim() });
    if (sel.list === 'haunts') p.often = $('eOften').value.trim();
    places.log.unshift({ at: new Date().toISOString(), text: `${old === p.name ? p.name : `${old} renamed ${p.name}`} edited by you.` });
    closeBoxes(); await save('Saved.'); render();
  });
  let armed = 0;
  $('del').addEventListener('click', async () => {
    const p = selected(); if (!p) return;
    if (Date.now() - armed > 4000) { armed = Date.now(); $('del').textContent = 'Press again'; setTimeout(() => { $('del').textContent = 'Delete'; }, 4100); return; }
    places[sel.list] = places[sel.list].filter((x) => x.id !== p.id);
    places.log.unshift({ at: new Date().toISOString(), text: `${p.name} removed by you.` });
    sel = { id: '', list: '' }; closeBoxes(); await save('Deleted.'); render();
  });
  document.querySelectorAll('[data-add]').forEach((b) => b.addEventListener('click', async () => {
    if (!kinId) return;
    const key = b.dataset.add;
    const p = key === 'haunts'
      ? { id: newId(), name: 'New place', why: '', vibe: '', with: '', often: '', added_at: new Date().toISOString() }
      : { id: newId(), name: 'New place', why: '', vibe: '', with: '', added_at: new Date().toISOString() };
    places[key].push(p); sel = { id: p.id, list: key };
    await save('Added. Fill it in and press Save.'); render(); $('edit').click(); $('eName').select();
  }));
  $('saveSettings').addEventListener('click', async () => {
    settings = { threshold: Math.max(0, Number($('threshold').value) || 0) };
    try { await Kin.writeJSON(P.settings, settings); setStatus('Settings saved.', 'good'); } catch { setStatus('Could not save settings.', 'bad'); }
    renderGate();
  });

  Kin.onKins(initKins);
  Kin.kins().then(initKins);
})();
