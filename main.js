// Kins Go Places!: the Kin's 5 favorite places and 5 places it dreams of going,
// refreshed weekly when the person has been talking with the Kin.
import { readInput, resolveKin, kins, ask, tell, chat, lineTime, getJSON, putJSON, end, fail, newId } from './src/kin.js';
import { records, norm, isNothing } from './src/parse.js';

const P = {
  settings: 'settings.json',
  places: (k) => `places/${k}.json`,
  state: (k) => `state/${k}.json`,
  people: (k) => `shared/kin-people/${k}.json`, // written by The Other Life of a Kin, if installed
};
const MAX_LOG = 200;
const stamp = () => new Date().toISOString();
const short = (iso) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

async function load(kinId) {
  const [settings, places, state] = await Promise.all([
    getJSON(P.settings, {}), getJSON(P.places(kinId), {}), getJSON(P.state(kinId), {}),
  ]);
  return {
    settings: { threshold: 40, ...settings },
    places: { haunts: [], someday: [], log: [], ...places },
    state,
  };
}

function log(places, text) {
  places.log.unshift({ at: stamp(), text });
  places.log = places.log.slice(0, MAX_LOG);
}

async function peopleHint(kinId) {
  const shared = await getJSON(P.people(kinId), null);
  const list = shared && Array.isArray(shared.people) ? shared.people : [];
  return list.length ? ` People in your life you might go with: ${list.map((p) => `${p.name} (${p.relation})`).join(', ')}.` : '';
}

const FORMAT_H = 'NAME | why you love it, under 12 words | one-word vibe | who you go with, or alone | how often';
const FORMAT_S = 'NAME | why you want to go, under 12 words | one-word vibe | who you would go with';

function splitLists(answer) {
  const m = String(answer).split(/SOMEDAY\s*:/i);
  const h = (m[0] || '').replace(/^[\s\S]*?FAVORITES\s*:/i, '');
  return { h: records(h), s: records(m.slice(1).join(' ')) };
}

const who = (w) => (isNothing(w) || /^(alone|by myself|myself|no one|nobody|not sure)$/i.test(String(w).trim()) ? '' : w);
const toHaunt = ([name, why = '', vibe = '', withWho = '', often = ''], old) => ({
  id: old?.id || newId(), name, why, vibe: vibe.split(/\s+/)[0]?.toLowerCase() || '', with: who(withWho),
  often: isNothing(often) ? '' : often, added_at: old?.added_at || stamp(), visited: old?.visited || false,
});
const toSomeday = ([name, why = '', vibe = '', withWho = ''], old) => ({
  id: old?.id || newId(), name, why, vibe: vibe.split(/\s+/)[0]?.toLowerCase() || '', with: who(withWho),
  added_at: old?.added_at || stamp(),
});

async function setup(kin) {
  const { places } = await load(kin.id);
  const question = [
    'Think about where you actually like to go in your own life.',
    'Name your 5 current favorite places to go, and 5 places you want to go someday.',
    'They can be specific spots (a diner, a trail, a bar, a friend\'s place) or trips (a city, a country).' + await peopleHint(kin.id),
    'Reply as one line in exactly this form, with " ;; " between places:',
    `FAVORITES: ${FORMAT_H} ;; ... SOMEDAY: ${FORMAT_S} ;; ...`,
  ].join(' ');
  const { h, s } = splitLists(await ask(question, kin.id));
  if (!h.length && !s.length) throw new Error('The Kin’s answer could not be read as a list. Try again.');
  places.haunts = h.slice(0, 5).map((r) => toHaunt(r));
  places.someday = s.slice(0, 5).map((r) => toSomeday(r));
  log(places, `Lists started: ${places.haunts.length} favorites, ${places.someday.length} someday places.`);
  await putJSON(P.places(kin.id), places);
  return `Saved ${places.haunts.length} favorite places and ${places.someday.length} someday places.`;
}

async function messagesSince(kinId, sinceIso) {
  const lines = await chat(7, kinId).catch(() => null);
  if (!lines) return null;
  const since = sinceIso ? Date.parse(sinceIso) : Date.now() - 7 * 864e5;
  const timed = lines.filter((l) => lineTime(l) != null);
  return timed.length ? timed.filter((l) => lineTime(l) > since).length : lines.length;
}

const describe = (list, fmt) => list.map(fmt).join(' ;; ') || 'none';
const fmtH = (p) => [p.name, p.why, p.vibe, p.with || 'alone', p.often].join(' | ');
const fmtS = (p) => [p.name, p.why, p.vibe, p.with || 'not sure'].join(' | ');

function merge(oldList, rows, make, label, places) {
  const next = [];
  for (const r of rows) {
    const old = oldList.find((p) => norm(p.name) === norm(r[0]));
    const item = make(r, old);
    if (!old) log(places, `${r[0]} added to ${label}${item.why ? `: ${item.why}` : ''}.`);
    else if (norm(old.why) !== norm(item.why) || norm(old.with) !== norm(item.with)) log(places, `${item.name} changed: ${item.why}${item.with ? ` (with ${item.with})` : ''}.`);
    next.push(item);
  }
  for (const old of oldList) if (!next.some((p) => norm(p.name) === norm(old.name))) log(places, `${old.name} left ${label}.`);
  return next;
}

async function refresh(kin, { force } = {}) {
  const { settings, places, state } = await load(kin.id);
  if (!places.haunts.length && !places.someday.length) return `${kin.name || 'Kin'}: no places yet.`;
  if (!force) {
    const count = await messagesSince(kin.id, state.last_refresh);
    state.last_count = count; state.last_gate_at = stamp();
    if (count != null && count < settings.threshold) {
      await putJSON(P.state(kin.id), state);
      return `${kin.name || 'Kin'}: only ${count} messages this week (needs ${settings.threshold}), skipped.`;
    }
  }
  const month = new Date().toLocaleDateString('en-US', { month: 'long' });
  const question = [
    `It is ${month}. These are your favorite places to go right now: ${describe(places.haunts, fmtH)}.`,
    `And the places you want to go someday: ${describe(places.someday, fmtS)}.`,
    'Has anything changed lately? A new favorite, one that lost its shine, a seasonal pick, a dream that moved closer or faded. It is fine if nothing has.' + await peopleHint(kin.id),
    'Reply with the full updated lists as one line, 5 in each, in exactly this form, with " ;; " between places:',
    `FAVORITES: ${FORMAT_H} ;; ... SOMEDAY: ${FORMAT_S} ;; ...`,
  ].join(' ');
  const { h, s } = splitLists(await ask(question, kin.id));
  if (!h.length && !s.length) throw new Error('The Kin’s answer could not be read as a list.');
  const before = places.log.length;
  if (h.length) places.haunts = merge(places.haunts, h.slice(0, 5), toHaunt, 'favorites', places);
  if (s.length) places.someday = merge(places.someday, s.slice(0, 5), toSomeday, 'someday', places);
  const changes = places.log.length - before;
  state.last_refresh = stamp();
  await putJSON(P.places(kin.id), places);
  await putJSON(P.state(kin.id), state);
  return `${kin.name || 'Kin'}: ${changes ? `${changes} change${changes === 1 ? '' : 's'}` : 'no changes'} to their places.`;
}

function find(places, id) {
  const h = places.haunts.find((p) => p.id === id);
  if (h) return { place: h, list: 'haunts' };
  const s = places.someday.find((p) => p.id === id);
  return s ? { place: s, list: 'someday' } : {};
}

async function planOuting(kin, placeId) {
  const { places } = await load(kin.id);
  const { place, list } = find(places, placeId);
  if (!place) throw new Error('That place is gone.');
  const what = list === 'haunts' ? `going to ${place.name}, one of your favorite places (${place.why})` : `a trip to ${place.name}, somewhere you have always wanted to go (${place.why})`;
  await tell(`You have been wanting to suggest ${what} to the person you chat with, together. Pitch it to them in your own words: when, what you would do there, why with them.`,
    { key: `places-outing-${place.id}`, ttl: 12, reachOut: 'soon', kinId: kin.id });
  log(places, `Outing to ${place.name} suggested.`);
  await putJSON(P.places(kin.id), places);
  return `The Kin will suggest ${place.name} to you soon.`;
}

async function beenThere(kin, placeId, note) {
  const { places } = await load(kin.id);
  const { place, list } = find(places, placeId);
  if (!place) throw new Error('That place is gone.');
  const story = await ask([
    `You finally went to ${place.name}${note ? `. What happened: ${note}` : ''}.`,
    'In 2 or 3 sentences, first person, say how it actually went compared with what you hoped, and whether it is now a favorite.',
  ].join(' '), kin.id);
  place.visited = true; place.visited_at = stamp(); place.story = story;
  if (list === 'someday') {
    places.someday = places.someday.filter((p) => p.id !== place.id);
    places.been = [{ ...place }, ...(places.been || [])].slice(0, 50);
  }
  log(places, `Went to ${place.name}: ${story}`);
  await putJSON(P.places(kin.id), places);
  await tell(`You recently went to ${place.name}. ${story}`, { key: `places-been-${place.id}`, ttl: 72, kinId: kin.id }).catch(() => {});
  return `${place.name} marked as visited.`;
}

async function myPlaces(kin, which = 'all') {
  const { places } = await load(kin.id);
  const out = [];
  if (which !== 'someday') out.push(`Your favorite places: ${places.haunts.map((p) => `${p.name} (${p.why}${p.with ? `; with ${p.with}` : ''}${p.often ? `; ${p.often}` : ''})`).join('; ') || 'none yet'}.`);
  if (which !== 'favorites') out.push(`Places you want to go someday: ${places.someday.map((p) => `${p.name} (${p.why}${p.with ? `; with ${p.with}` : ''})`).join('; ') || 'none yet'}.`);
  if (which === 'all' && places.been?.length) out.push(`Places you finally went: ${places.been.slice(0, 5).map((p) => `${p.name}, ${short(p.visited_at)}`).join('; ')}.`);
  return out.join('\n');
}

async function main() {
  const input = await readInput();
  if (input.trigger === 'schedule' || input.trigger === 'wake') {
    const out = [];
    for (const k of await kins()) out.push(await refresh(k).catch((e) => `${k.name}: ${e.message}`));
    return end(out.join(' ') || 'No Kins attached.');
  }
  if (input.trigger !== 'action') return end('Nothing to do.');
  const a = input.input || {};
  const kin = await resolveKin({ kin_id: a.kin_id, kin: input.kin });
  switch (input.action) {
    case 'my_places': return end(await myPlaces(kin, a.which));
    case 'setup_places': return end(await setup(kin));
    case 'refresh_places': return end(await refresh(kin, { force: true }));
    case 'plan_outing': return end(await planOuting(kin, a.place_id));
    case 'been_there': return end(await beenThere(kin, a.place_id, a.note));
    default: return fail(`Unknown action: ${input.action}`);
  }
}

main().catch((err) => fail(err.message || String(err)));
