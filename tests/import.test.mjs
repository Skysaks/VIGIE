// Import, score et export, sur le moteur embarqué, sans navigateur ni réseau.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const lire = (f) => readFileSync(new URL(`../src/${f}.js`, import.meta.url), 'utf8');
const stock = {};
const window = {};
const ctx = vm.createContext({ window, localStorage: { getItem: (k) => stock[k] ?? null, setItem: (k, v) => { stock[k] = v; }, removeItem: (k) => { delete stock[k]; } }, document: { addEventListener() {}, getElementById() {} } });
vm.runInContext(`${['data/graine-demo', 'js/01-base', 'js/12-moteur-demo', 'js/13-import-export'].map(lire).join('\n')}
globalThis.V = { mock, mockReset, lireSocietes, lireDate, noter, cellule, csvLeads, etat: () => M, oublier() { M = null; } };
S.st = window.VIGIE_SEED.state; S.ws = 1;`, ctx);
const V = ctx.V;
const ilYa = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
const ligne = (nom, signal, jours, reste = 'logistique;120;Lyon;Ana Roche;Directrice;ana@rive.example') => `${nom};${signal};${ilYa(jours)};${reste}`;
beforeEach(() => { for (const k of Object.keys(stock)) delete stock[k]; V.mockReset(); });

test('les dates du jeu fictif suivent le calendrier et restent cohérentes avec les preuves', () => {
  for (const l of V.etat().leads) {
    const age = Math.floor((Date.now() - new Date(l.signal_date)) / 864e5);
    const dit = Number(l.score_detail.find((d) => d.critere === 'Fraîcheur').preuve.match(/\d+/)[0]);
    assert.ok(Math.abs(age - dit) <= 1, `${l.company} : ${age} jours, preuve « ${dit} jours »`);
  }
});

test('avec ou sans en-tête, avec guillemets, tabulations et colonnes dans le désordre', () => {
  assert.equal(V.lireSocietes('Rive;ouvre un site').length, 1);
  const [o] = V.lireSocietes('E-mail,Société,Actualité\na@b.example,"Rive, SA","ouvre ""le"" site"');
  assert.deepEqual([o.company, o.signal, o.contact_email], ['Rive, SA', 'ouvre "le" site', 'a@b.example']);
  assert.equal(V.lireSocietes('Société\tVille\nRive\tLyon')[0].city, 'Lyon');
  assert.equal(V.lireSocietes('').length, 0);
});

test('une société bien décrite obtient 100, une société nue ne passe pas', () => {
  const cfg = V.etat().state.workspaces[0].config;
  const s = V.noter(V.lireSocietes(ligne('Rive', "ouvre un entrepôt et va recruter 40 personnes d'ici mars", 3))[0], cfg);
  assert.equal(s.total, 100);
  assert.equal(s.detail.reduce((t, d) => t + d.max, 0), 100);
  const nu = V.noter({ company: 'Inconnue' }, cfg);
  assert.ok(nu.total < cfg.thresholds.c);
  assert.ok(nu.detail.every((d) => d.points <= d.max && d.preuve));
});

test('les statuts suivent les seuils, les exclusions, les doublons et la péremption', () => {
  const r = V.mock('/api/leads/import', { text: [
    ligne('Rive', "ouvre un entrepôt et va recruter 40 personnes d'ici mars", 3),
    ligne('RIVE', 'recrute', 3), ligne('Fermée', 'en liquidation', 3), ligne('Vieille', 'recrute 10 personnes', 90), 'Sans signal',
  ].join('\n') });
  assert.deepEqual({ ...r }, { ajoutees: 3, a_valider: 1, exclues: 1, doublons: 1 });
  const st = Object.fromEntries(V.etat().leads.map((l) => [l.company, l.status]));
  assert.deepEqual(st, { Rive: 'a_valider', Vieille: 'expire', 'Sans signal': 'ecarte' });
});

test('rien ne part sans validation, même pour une société importée', () => {
  V.mock('/api/leads/import', { text: ligne('Rive', 'ouvre un entrepôt et recrute', 3) });
  const { id } = V.etat().leads[0];
  assert.throws(() => V.mock('/api/lead/send', { id }), /sans l'humain/);
  V.mock('/api/lead/go', { id, fields: {} });
  assert.equal(V.mock('/api/lead/send', { id }).lead.status, 'envoye');
});

test('l’import survit au rechargement, et revenir à la démo l’efface', () => {
  V.mock('/api/leads/import', { text: ligne('Rive', 'ouvre un entrepôt et recrute', 3) });
  V.oublier();
  assert.equal(V.mock('/api/leads').leads[0].company, 'Rive');
  V.mock('/api/run', { ws: 1 });
  V.oublier();
  assert.equal(V.mock('/api/leads').leads.length, 5);
});

test('l’export neutralise les formules et garde les retours à la ligne', () => {
  assert.equal(V.cellule('=1+1'), "'=1+1");
  assert.equal(V.cellule('a;"b"'), '"a;""b"""');
  const csv = V.csvLeads(V.etat().leads);
  assert.equal(V.lireSocietes(csv).length, 5);
});

test('dates françaises et internationales', () => {
  assert.equal(V.lireDate('05/11/2026').slice(0, 10), '2026-11-05');
  assert.equal(V.lireDate('2026-11-05').slice(0, 10), '2026-11-05');
  assert.equal(V.lireDate('bientôt'), null);
});
