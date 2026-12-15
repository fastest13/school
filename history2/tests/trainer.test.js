const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

function load(location = { protocol: 'file:' }, navigator = {}, document) {
  const context = vm.createContext({ document, scrollTo() {}, location, navigator });
  context.window = context;
  for (const script of ['data', 'common']) {
    const filename = path.join(__dirname, '../js', script + '.js');
    vm.runInContext(fs.readFileSync(filename, 'utf8'), context, { filename });
  }
  return context;
}

const isText = value => typeof value === 'string' && value.trim().length > 0;
const overlap = (a, b) => a.year <= b.yearEnd && b.year <= a.yearEnd;

test('data contains 62 unique terms with valid fields', () => {
  const { TERMS } = load();
  assert.equal(TERMS.length, 62);
  assert.equal(new Set(TERMS.map(t => t.term)).size, 62);
  assert.equal(new Set(TERMS.map(t => t.def)).size, 62);
  for (const t of TERMS) {
    assert(isText(t.term) && isText(t.def) && isText(t.cat), t.term);
    if ('near' in t) assert(isText(t.near), t.term);
  }
});

test('data contains 63 events with valid fields', () => {
  const { EVENTS } = load();
  assert.equal(EVENTS.length, 63);
  for (const e of EVENTS) {
    assert(isText(e.text) && isText(e.label), e.label);
    assert(Number.isInteger(e.year) && Number.isInteger(e.yearEnd), e.label);
    assert(e.year <= e.yearEnd, e.label);
    assert(e.label.startsWith(String(e.year)), e.label);
    if ('approx' in e) assert.equal(e.approx, true, e.label);
  }
  assert.deepEqual(Array.from(load().EVENTS.filter(e => e.approx), e => e.label), ['960-е гг.']);
});

test('pickSimilarTerms returns 4 unique terms and never one with the same near mark', () => {
  const { App, TERMS } = load();
  for (const target of TERMS) {
    for (let run = 0; run < 100; run++) {
      const picked = App.pickSimilarTerms(target, 4);
      assert.equal(picked.length, 4, target.term);
      assert.equal(new Set(picked).size, 4, target.term);
      for (const t of picked) {
        assert.notEqual(t, target, target.term);
        assert.notEqual(t.def, target.def, target.term);
        if (target.near) assert.notEqual(t.near, target.near, target.term + ' / ' + t.term);
      }
    }
  }
});

test('pickNearEvents returns 4 events that do not overlap the target', () => {
  const { App, EVENTS } = load();
  for (const target of EVENTS) {
    for (let run = 0; run < 20; run++) {
      const picked = App.pickNearEvents(target, 4);
      assert.equal(picked.length, 4, target.label);
      assert.equal(new Set(picked.map(e => e.text)).size, 4, target.label);
      for (const e of picked) assert(!overlap(e, target), target.label + ' / ' + e.label);
    }
  }
});

test('pickOrderEvents returns exactly 10 pairwise non-overlapping events without approx dates', () => {
  const { App } = load();
  for (let run = 0; run < 2000; run++) {
    const picked = App.pickOrderEvents(10);
    assert.equal(picked.length, 10);
    assert.equal(new Set(picked).size, 10);
    for (let i = 0; i < picked.length; i++) {
      assert(!picked[i].approx);
      for (let j = i + 1; j < picked.length; j++) {
        assert(!overlap(picked[i], picked[j]), picked[i].label + ' / ' + picked[j].label);
      }
    }
  }
});

test('pickOrderEvents falls back to a deterministic non-overlapping set when random passes fail', () => {
  const ctx = load();
  const { App } = ctx;
  // Широкий интервал перекрывает все остальные; если shuffle всегда ставит его первым,
  // случайный проход даёт одно событие, и должен сработать запасной путь.
  const small = Array.from({ length: 12 }, (_, i) => ({ label: String(200 + i * 10), year: 200 + i * 10, yearEnd: 200 + i * 10, text: 't' + i }));
  ctx.EVENTS = [{ label: '100–900', year: 100, yearEnd: 900, text: 'wide' }].concat(small);
  App.shuffle = arr => arr.slice().sort((a, b) => (b.yearEnd - b.year) - (a.yearEnd - a.year));
  for (let run = 0; run < 5; run++) {
    const picked = App.pickOrderEvents(10);
    assert.equal(picked.length, 10);
    assert(!picked.some(e => e.text === 'wide'));
    for (let i = 0; i < picked.length; i++) {
      for (let j = i + 1; j < picked.length; j++) assert(!overlap(picked[i], picked[j]));
    }
  }
});

test('grade thresholds', () => {
  const { App } = load();
  assert.equal(App.grade(9, 10), 5);
  assert.equal(App.grade(8, 10), 4);
  assert.equal(App.grade(7, 10), 4);
  assert.equal(App.grade(6, 10), 3);
  assert.equal(App.grade(5, 10), 3);
  assert.equal(App.grade(4, 10), 2);
  assert.equal(App.grade(0, 0), 2);
  assert.equal(App.GRADE_INFO[5].phrase, 'Победа! Ты настоящий богатырь знаний!');
});

test('share text starts with the subject name and keeps the shield', () => {
  const { App } = load();
  App.modes.dates = { title: 'Что произошло в этот год?' };
  const text = App.shareText('dates', 4, 15, 20);
  assert.equal(text, 'История России: Древняя Русь — «Что произошло в этот год?»: оценка 4 (верно 15 из 20) 🛡️');
  assert(App.shareText('none', 5, 10, 10, 'Угадано').startsWith('История России: Древняя Русь: оценка 5 (угадано 10 из 10)'));
});

test('share button passes only text with the link, without index.html, to navigator.share', () => {
  const shared = [];
  const navigator = { share: data => { shared.push(data); return Promise.resolve(); } };
  const location = { protocol: 'https:', origin: 'https://fastest13.github.io', pathname: '/school/history2/index.html' };
  const listeners = {};
  const document = {
    createElement: () => ({
      style: {}, classList: { add() {} }, appendChild() {}, setAttribute() {},
      addEventListener(name, fn) { listeners[name] = fn; }
    }),
    createTextNode: text => ({ text })
  };
  const ctx = load(location, navigator, document);
  ctx.App.currentMode = 'dates';
  ctx.App.modes.dates = { title: 'Что произошло в этот год?' };
  ctx.App.renderResultHeader({ appendChild() {} }, 18, 20);
  listeners.click();
  assert.equal(shared.length, 1);
  assert.deepEqual(Object.keys(shared[0]), ['text']);
  assert(shared[0].text.startsWith('История России: Древняя Русь'));
  assert(shared[0].text.endsWith(' https://fastest13.github.io/school/history2/'));
  assert(!shared[0].text.includes('index.html'));
});
