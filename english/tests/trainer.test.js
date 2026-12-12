const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

function load(scripts = [], document) {
  const context = vm.createContext({ document, scrollTo() {} });
  context.window = context;
  for (const script of ['data', 'common', ...scripts]) {
    const filename = path.join(__dirname, '../js', script + '.js');
    vm.runInContext(fs.readFileSync(filename, 'utf8'), context, { filename });
  }
  return context;
}

test('memo lists all 103 verbs once in their groups and in alphabetical order', () => {
  const { App, VERBS } = load(['pamyatka']);
  const input = Array.from(VERBS).reverse();
  const groups = App.memoGroups(input);
  assert.deepEqual(Array.from(groups, group => group.key), ['AAA', 'ABB', 'ABA', 'ABC', null]);
  const listed = groups.flatMap(group => group.verbs);
  assert.equal(listed.length, 103);
  assert.deepEqual(new Set(listed), new Set(VERBS));
  for (const { key, verbs } of groups) {
    assert(verbs.every(verb => App.group(verb) === key));
    const infs = Array.from(verbs, verb => verb.inf);
    assert.deepEqual(infs, infs.slice().sort((a, b) => a.localeCompare(b, 'en')));
  }
  assert.deepEqual(Array.from(groups.at(-1).verbs, verb => verb.inf), ['beat', 'can']);
  assert.deepEqual(input, Array.from(VERBS).reverse());
});

test('memo audio labels list the available forms for go and can', () => {
  const { App, VERBS } = load(['pamyatka']);
  assert.equal(App.speakText(VERBS.find(verb => verb.inf === 'go')), 'go, went, gone');
  assert.equal(App.speakText(VERBS.find(verb => verb.inf === 'can')), 'can, could');
});

test('memo uses a relative recording path and every verb has a recording', () => {
  const { App, VERBS } = load(['pamyatka']);
  assert.equal(App.audioSrc(VERBS.find(verb => verb.inf === 'go')), 'audio/go.m4a');
  for (const verb of VERBS) {
    assert(fs.existsSync(path.join(__dirname, '../audio', verb.inf + '.m4a')), verb.inf);
  }
});

test('data contains 103 unique verbs with valid fields and distractors', () => {
  const { App, VERBS } = load();
  const isText = value => typeof value === 'string' && value.trim().length > 0;
  assert.equal(VERBS.length, 103);
  assert.equal(new Set(VERBS.map(verb => verb.inf)).size, 103);
  for (const verb of VERBS) {
    for (const key of ['inf', 'ru', 'pastText', 'ppText']) {
      assert(isText(verb[key]), key);
    }
    for (const key of ['hint', 'clash']) {
      if (key in verb) assert(isText(verb[key]), verb.inf + ' ' + key);
    }
    for (const key of ['pastOnly', 'ppAltOk']) {
      if (key in verb) assert.equal(typeof verb[key], 'boolean', verb.inf + ' ' + key);
    }
    for (const key of ['past', 'pp', 'wrong']) {
      assert(Array.isArray(verb[key]) && verb[key].every(isText), verb.inf + ' ' + key);
      assert.equal(new Set(verb[key]).size, verb[key].length, verb.inf + ' ' + key);
    }
    assert(verb.past.length > 0, verb.inf);
    assert.equal(verb.pp.length === 0, verb.inf === 'can', verb.inf);
    assert.equal(!!verb.pastOnly, verb.inf === 'can', verb.inf);
    // These distractors are used for Past Simple and Past Participle.
    const accepted = [...verb.past, ...verb.pp, verb.pastText, verb.ppText];
    for (const wrong of verb.wrong) {
      assert(!App.checkAnswer(wrong, accepted), verb.inf + ' / ' + wrong);
    }
  }
});

test('each sentence has one gap and uses the forms in the approved list', () => {
  const { VERBS } = load();
  // The sentence sheet narrows these answers to fit the subject or meaning.
  const contextualAnswers = { be: ['were'], bear: ['born'], hang: ['hung'] };
  for (const verb of VERBS) {
    const { text, form, answer } = verb.sentence;
    assert.equal(text.split('___').length, 2, verb.inf);
    assert(text.includes('___ (' + verb.inf + ')'), verb.inf);
    assert(['past', 'pp'].includes(form), verb.inf);
    assert(Array.isArray(answer) && answer.length > 0, verb.inf);
    assert(answer.every(word => verb[form].includes(word)), verb.inf);
    assert.deepEqual(Array.from(answer), contextualAnswers[verb.inf] || Array.from(verb[form]), verb.inf);
  }
});

test('checkAnswer normalizes case and spacing and accepts the listed variants', () => {
  const { App, VERBS } = load();
  assert(App.checkAnswer('  Been   ABLE\t to ', ['been able to']));
  assert(!App.checkAnswer('been able', ['been able to']));
  assert(!App.checkAnswer('   ', ['been']));
  const be = VERBS.find(verb => verb.inf === 'be');
  for (const text of ['Was', 'were', 'was/were', 'WERE / WAS', 'was, were', 'were,was']) {
    assert(App.checkAnswer(text, be.past), text);
  }
  assert(!App.checkAnswer('was or were', be.past));
  assert(!App.checkAnswer('was / were', be.sentence.answer));
  const learn = VERBS.find(verb => verb.inf === 'learn');
  for (const forms of [learn.past, learn.pp]) {
    assert(App.checkAnswer(' Learnt ', forms));
    assert(App.checkAnswer('LEARNED', forms));
    assert(!App.checkAnswer('learn', forms));
  }
});

test('pickVerbs fills a round and excludes duplicate clash groups', () => {
  const { App, VERBS } = load();
  for (const shuffle of [App.shuffle, verbs => verbs.slice(), verbs => verbs.slice().reverse()]) {
    App.shuffle = shuffle;
    assert.equal(App.pickVerbs(VERBS, 15).length, 15);
    const all = App.pickVerbs(VERBS, VERBS.length);
    const clashes = all.filter(verb => verb.clash).map(verb => verb.clash);
    assert(clashes.length > 0);
    assert.equal(new Set(clashes).size, clashes.length);
    const listedClashes = new Set(VERBS.filter(verb => verb.clash).map(verb => verb.clash));
    assert.equal(clashes.length, listedClashes.size);
  }
});

test('form mode builds five distinct choices with exactly one correct answer', () => {
  const context = load(['mode-form']);
  const { App, VERBS } = context;
  const sample = App.sample;
  let questions;
  App.runQuiz = opts => { questions = opts.questions; };
  App.sample = (list, n) => list === VERBS ? list : sample(list, n);
  for (const roll of [0, 0.9]) {
    vm.runInContext('Math.random = () => ' + roll, context);
    App.modes.form.start({});
    assert.equal(questions.length, VERBS.length);
    VERBS.forEach((verb, i) => {
      const { detail, options } = questions[i];
      const askPast = verb.pastOnly || roll < 0.5;
      const expected = askPast ? verb.pastText : verb.ppText;
      const accepted = askPast ? verb.past : verb.pp;
      assert.equal(detail, askPast ? 'Past Simple?' : 'Past Participle?', verb.inf);
      assert.equal(options.length, 5, verb.inf);
      assert.equal(new Set(options.map(option => option.text)).size, 5, verb.inf);
      assert.deepEqual(Array.from(options.filter(o => o.correct), o => o.text), [expected], verb.inf);
      assert.deepEqual(Array.from(options.filter(o => o.text === expected ||
        App.checkAnswer(o.text, accepted)), o => o.text), [expected], verb.inf);
      if (verb.ppAltOk && !askPast) {
        assert(!options.some(option => option.text === verb.pastText), verb.inf);
      }
      if (verb.pastOnly) {
        assert(!options.some(option => option.text === verb.ppText), verb.inf);
      }
    });
  }
});

class Node {
  constructor(tag, document) {
    this.tag = tag;
    this.document = document;
    this.children = [];
    this.attrs = {};
    this.listeners = {};
    this.style = {};
    this.value = '';
    this.text = '';
    this.className = '';
    this.classList = {
      add: (...names) => { this.className += ' ' + names.join(' '); },
      remove: name => this.classList.toggle(name, false),
      toggle: (name, force) => {
        const names = this.className.split(/\s+/).filter(value => value && value !== name);
        if (force) names.push(name);
        this.className = names.join(' ');
      }
    };
  }
  set textContent(text) {
    this.text = text;
    this.children = [];
  }
  get textContent() {
    return this.text + this.children.map(child => child.textContent).join('');
  }
  setAttribute(name, value) { this.attrs[name] = String(value); }
  removeAttribute(name) { delete this.attrs[name]; }
  appendChild(child) {
    if (child.parentNode) {
      const siblings = child.parentNode.children;
      siblings.splice(siblings.indexOf(child), 1);
    }
    child.parentNode = this;
    this.children.push(child);
    return child;
  }
  replaceWith(node) {
    const parent = this.parentNode;
    parent.children[parent.children.indexOf(this)] = node;
    node.parentNode = parent;
  }
  querySelector(selector) {
    assert.equal(selector, '[data-typing-gap]');
    return descendants(this).find(node => 'data-typing-gap' in node.attrs);
  }
  addEventListener(name, fn) { this.listeners[name] = fn; }
  contains(node) {
    for (let current = node; current; current = current.parentNode) if (current === this) return true;
    return false;
  }
  focus() {
    this.document.activeElement = this;
    this.listeners.focus?.();
  }
  scrollIntoView(options) { this.scrollOptions = options; }
  click() {
    if (this.disabled) return;
    let stopped = false;
    const event = { target: this, stopPropagation: () => { stopped = true; } };
    for (let node = this; node && !stopped; node = node.parentNode) {
      node.listeners.click?.(event);
    }
  }
  enter(extra = {}) {
    let prevented = false;
    this.listeners.keydown?.({
      key: 'Enter', preventDefault: () => { prevented = true; }, ...extra
    });
    if (!prevented && this.tag === 'button') this.click();
  }
}

function descendants(node) {
  return [node, ...node.children.flatMap(descendants)];
}

function mount(scripts) {
  const document = {
    createElement: tag => new Node(tag, document),
    createTextNode: text => Object.assign(new Node('#text', document), { textContent: text })
  };
  const context = load(scripts, document);
  const container = document.createElement('main');
  return {
    ...context, document, container,
    withClass: name => descendants(container).filter(node => node.className.split(/\s+/).includes(name)),
    inputs: () => descendants(container).filter(node => node.tag === 'input'),
    button: text => {
      const button = descendants(container).find(node => node.tag === 'button' && node.textContent === text);
      assert(button, text);
      return button;
    }
  };
}

function typing(scripts) {
  return mount(['typing', ...scripts]);
}

test('memo renders 103 audio buttons without speechSynthesis and manages playback', async () => {
  const listeners = {};
  const document = {
    createElement: tag => new Node(tag, document),
    createElementNS: (ns, tag) => new Node(tag, document),
    createTextNode: text => Object.assign(new Node('#text', document), { textContent: text }),
    addEventListener: (event, fn) => { listeners[event] = fn; },
    getElementById: id => elements[id]
  };
  const elements = {
    'memo-groups': document.createElement('main'),
    'memo-print': document.createElement('button')
  };
  const context = load(['pamyatka'], document);
  context.App.track = () => {};
  listeners.DOMContentLoaded();
  const buttons = descendants(elements['memo-groups']).filter(node => node.tag === 'button');
  assert.equal(buttons.length, 103);
  const go = buttons.find(button => button.attrs['aria-label'] === 'Послушать: go, went, gone');
  const can = buttons.find(button => button.attrs['aria-label'] === 'Послушать: can, could');
  assert(go && can);

  const recordings = [];
  context.Audio = class {
    constructor(src) {
      this.src = src;
      this.listeners = {};
      recordings.push(this);
    }
    addEventListener(event, fn) { this.listeners[event] = fn; }
    play() {
      return new Promise((resolve, reject) => {
        this.resolve = resolve;
        this.reject = reject;
      });
    }
    pause() { this.paused = true; }
    start() {
      this.listeners.playing();
      this.resolve();
    }
  };
  const playing = () => buttons.filter(button => button.className.split(/\s+/).includes('is-playing'));

  go.click();
  const [first] = recordings;
  assert.equal(first.src, 'audio/go.m4a');
  assert.deepEqual(playing(), []);
  first.start();
  assert.deepEqual(playing(), [go]);

  go.click();
  const restarted = recordings[1];
  assert.equal(restarted.src, first.src);
  assert(first.paused);
  restarted.start();
  first.listeners.pause();
  assert.deepEqual(playing(), [go]);

  const row = button => {
    let node = button;
    while (node.tag !== 'tr') node = node.parentNode;
    return node;
  };
  const before = recordings.length;
  row(can).children.at(-1).click();
  assert.equal(recordings.length, before + 1, 'tap on the translation plays the row once');
  assert.equal(recordings.at(-1).src, 'audio/can.m4a');
  const goRow = row(go);
  const rowTexts = new Map(descendants(elements['memo-groups']).filter(node => node.className === 'memo-row')
    .map(tr => [tr.children[0].children[0].children[1].children[0].textContent, tr.textContent]));
  assert.equal(rowTexts.size, 103);
  for (const verb of context.VERBS) assert(rowTexts.get(verb.inf).includes(verb.ipa.inf), verb.inf);
  for (const ipa of ['/gou/', '/went/', '/gɒn/']) assert(rowTexts.get('go').includes(ipa), ipa);
  assert(rowTexts.get('can').includes('/kʊd/'));
  assert(!rowTexts.get('can').includes('/bɪn ˈeɪbᵊl tə/'));
  assert.equal(goRow.children[0].children[0].children[0], go, 'speaker icon comes before the verb');

  can.click();
  const switched = recordings.at(-1);
  assert.equal(switched.src, 'audio/can.m4a');
  assert(restarted.paused);
  assert.deepEqual(playing(), []);
  switched.start();
  assert.deepEqual(playing(), [can]);
  switched.listeners.ended();
  assert.deepEqual(playing(), []);

  for (const event of ['pause', 'error']) {
    go.click();
    const audio = recordings.at(-1);
    audio.start();
    assert.deepEqual(playing(), [go]);
    audio.listeners[event]();
    assert.deepEqual(playing(), []);
  }

  go.click();
  const interrupted = recordings.at(-1);
  can.click();
  const latest = recordings.at(-1);
  latest.start();
  interrupted.reject(new Error('Interrupted'));
  await Promise.resolve();
  assert.deepEqual(playing(), [can]);

  go.click();
  const rejected = recordings.at(-1);
  rejected.reject(new Error('Playback failed'));
  await Promise.resolve();
  assert.deepEqual(playing(), []);
});

test('typing scores whole questions, handles Enter and reviews wrong and empty fields', () => {
  const { App, container, document, inputs, button } = typing(['mode-translate']);
  const tracks = [];
  App.track = (event, params) => { tracks.push([event, params.mode, params.grade]); };
  App.currentMode = 'translate';
  App.pickVerbs = list => ['learn', 'do', 'go'].map(inf => list.find(verb => verb.inf === inf));
  const start = App.modes.translate.start;
  start(container);
  assert(container.textContent.includes('учить, учиться'));
  assert(!container.textContent.includes('(l…)'));
  const [inf, past, pp] = inputs();
  assert.equal(document.activeElement, inf);
  assert.deepEqual(inf.attrs, {
    type: 'text', lang: 'en', autocapitalize: 'off', autocomplete: 'off',
    autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'next'
  });
  assert.deepEqual(inputs().map(input => input.parentNode.textContent),
    ['Infinitive', 'Past Simple', 'Past Participle']);
  inf.value = ' LEARN ';
  past.value = 'learnt';
  inf.enter({ isComposing: true });
  assert.equal(document.activeElement, inf);
  inf.enter();
  assert.equal(document.activeElement, pp);
  pp.value = 'learned';
  pp.enter();
  assert(inputs().every(input => input.readOnly && input.className.endsWith(' correct')));
  assert(container.textContent.includes('Верно: 1'));
  assert.equal(document.activeElement, button('Далее'));
  assert.equal(pp.scrollOptions.block, 'nearest');
  document.activeElement.enter({ repeat: true });
  assert(container.textContent.includes('Вопрос 1 из 3'));
  document.activeElement.enter();

  assert(container.textContent.includes('Вопрос 2 из 3'));
  const [secondInf, secondPast, secondPp] = inputs();
  secondInf.value = 'do';
  secondPast.value = 'done';
  secondPp.focus();
  secondPp.enter();
  assert(secondInf.className.endsWith(' correct'));
  assert(secondPast.className.endsWith(' wrong'));
  assert(secondPp.className.endsWith(' wrong'));
  assert(container.textContent.includes('Правильно: did'));
  assert(container.textContent.includes('Правильно: done'));
  button('Далее').click();
  button('Проверить').click();
  button('Результат').click();
  assert(container.textContent.includes('Верно 1 из 3'));
  assert(container.textContent.includes('Ошибки (2)'));
  assert(container.textContent.includes('Ваш ответ: do – done – —'));
  assert(container.textContent.includes('Ваш ответ: — – — – —'));
  assert(container.textContent.includes('Правильно: do – did – done'));
  assert.deepEqual(tracks, [['result', 'translate', 2]]);
  button('Ещё раз').click();
  assert(container.textContent.includes('Вопрос 1 из 3'));
  assert(container.textContent.includes('Верно: 0'));
  assert.equal(document.activeElement, inputs()[0]);
});

test('typing modes pick 15 verbs and permit can only in sentences', () => {
  const { App, container } = typing(['mode-type', 'mode-translate', 'mode-sentence']);
  const pickVerbs = App.pickVerbs;
  App.shuffle = list => list.slice().sort((a, b) => Number(b.pastOnly || false) - Number(a.pastOnly || false));
  for (const mode of ['type', 'translate', 'sentence']) {
    let picks;
    let questions;
    App.pickVerbs = (list, n) => { picks = pickVerbs(list, n); return picks; };
    App.runTyping = opts => { questions = opts.questions; };
    App.modes[mode].start(container);
    assert.equal(questions.length, 15, mode);
    assert.equal(picks.some(verb => verb.inf === 'can'), mode === 'sentence', mode);
    assert(questions.every(q => q.fields.length === { type: 2, translate: 3, sentence: 1 }[mode]));
    if (mode === 'type') {
      assert.equal(questions[0].prompt, picks[0].inf + ' — ' + picks[0].ru);
      assert.equal(questions[0].fields[0].accepted, picks[0].past);
      assert.equal(questions[0].fields[1].accepted, picks[0].pp);
    }
  }
});

test('sentence renders an inline gap and fills it in the mistake review', () => {
  const { App, container, document, inputs, button } = typing(['mode-sentence']);
  App.pickVerbs = list => ['can', 'be'].map(inf => list.find(verb => verb.inf === inf));
  App.modes.sentence.start(container);
  const [input] = inputs();
  assert.equal(document.activeElement, input);
  assert.equal(input.parentNode.textContent, ' (can)');
  assert(!container.textContent.includes('___'));
  assert(!descendants(container).some(node => node.tag === 'label'));
  input.value = 'can';
  input.enter();
  assert(container.textContent.includes('Правильно: could'));
  button('Далее').click();
  inputs()[0].value = 'were';
  button('Проверить').click();
  button('Результат').click();
  assert(container.textContent.includes('Верно 1 из 2'));
  assert(container.textContent.includes('I could (can) swim when I was five.'));
  assert(container.textContent.includes('Ваш ответ: can'));
});

test('tiles picks 10 three-form verbs through pickVerbs', () => {
  const { App, container, VERBS } = mount(['mode-tiles']);
  const pickVerbs = App.pickVerbs;
  let picked;
  App.pickVerbs = (list, n) => {
    assert.equal(list.length, VERBS.length - 1);
    assert(list.every(verb => !verb.pastOnly));
    picked = pickVerbs(list, n);
    return picked;
  };
  App.modes.tiles.start(container);
  assert.equal(picked.length, 10);
  assert(container.textContent.includes('Вопрос 1 из 10'));
});

test('moving a piece keeps focus and skips the flight when reduced motion is requested', () => {
  const { App, window, document } = mount([]);
  const pool = document.createElement('div');
  const target = document.createElement('div');
  const piece = document.createElement('button');
  pool.appendChild(piece);
  piece.focus();
  piece.getBoundingClientRect = () => piece.parentNode === pool
    ? { left: 10, top: 40 }
    : { left: 20, top: 30 };
  let flights = 0;
  let cancelled = false;
  piece.animate = (frames, timing) => {
    flights++;
    assert.equal(piece.parentNode, target);
    assert.equal(frames[0].transform, 'translate(-10px, 10px)');
    assert.equal(frames.at(-1).transform, 'none');
    assert(timing.duration > 0);
    return { cancel: () => { cancelled = true; } };
  };
  App.movePiece(piece, target);
  assert.equal(flights, 1);
  assert.equal(document.activeElement, piece);
  window.matchMedia = query => ({ matches: query === '(prefers-reduced-motion: reduce)' });
  App.movePiece(piece, pool);
  assert.equal(piece.parentNode, pool);
  assert.equal(document.activeElement, piece);
  assert(cancelled);
  assert.equal(flights, 1);
});

test('tiles builds six tiles for every verb, preserving repeated forms and the combined be tile', () => {
  const { App, VERBS, container, withClass } = mount(['mode-tiles']);
  for (const verb of VERBS.filter(verb => !verb.pastOnly)) {
    App.pickVerbs = list => [list.find(item => item === verb)];
    App.modes.tiles.start(container);
    assert.equal(withClass('prompt')[0].textContent, verb.ru);
    const tiles = withClass('tiles-piece').map(node => node.textContent);
    assert.equal(tiles.length, 6, verb.inf);

    const past = verb.inf === 'be' ? 'was / were' : verb.past[0];
    for (const form of [verb.inf, past, verb.pp[0]]) {
      const index = tiles.indexOf(form);
      assert(index >= 0, verb.inf + ' / ' + form);
      tiles.splice(index, 1);
    }
    assert.equal(new Set(tiles).size, 3, verb.inf);
    for (const text of tiles) {
      assert(verb.wrong.includes(text), verb.inf);
      assert(!App.checkAnswer(text, [verb.inf, ...verb.past, ...verb.pp]), verb.inf);
    }
  }
});

test('tiles checks each position, counts only fully correct answers, and reviews mistakes', () => {
  const { App, container, withClass, button } = mount(['mode-tiles']);
  App.pickVerbs = list => ['be', 'buy'].map(inf => list.find(verb => verb.inf === inf));
  App.modes.tiles.start(container);
  assert.deepEqual(withClass('tiles-label').map(node => node.textContent),
    ['Infinitive', 'Past Simple', 'Past Participle']);
  const check = button('Проверить');
  const be = button('be');
  assert(check.disabled);
  be.click();
  assert.equal(withClass('tiles-slot-target')[0].textContent, 'be');
  be.click();
  assert.equal(withClass('tiles-slot-target')[0].textContent, '');
  assert(withClass('tiles-home').includes(be.parentNode));
  for (const text of ['be', 'was / were', 'been']) button(text).click();
  assert(!check.disabled);
  check.click();
  assert.equal(withClass('correct').length, 3);
  assert(withClass('tiles-piece').every(tile => tile.disabled));
  assert.equal(withClass('progress-score')[0].textContent, 'Верно: 1');
  button('Далее').click();

  const pool = () => withClass('tiles-home').flatMap(node => node.children);
  button('buy').click();
  const wrong = pool().find(node => node.textContent !== 'bought');
  wrong.click();
  pool().find(node => node.textContent === 'bought').click();
  button('Проверить').click();
  assert.equal(withClass('correct').length, 2);
  assert.equal(withClass('wrong').length, 1);
  assert.equal(withClass('typing-feedback')[1].textContent, 'Правильно: bought');
  assert.equal(withClass('progress-score')[0].textContent, 'Верно: 1');
  button('Результат').click();
  assert(container.textContent.includes('Верно 1 из 2'));
  assert(container.textContent.includes('Ваш ответ: buy – ' + wrong.textContent + ' – bought'));
  assert(container.textContent.includes('Правильно: buy – bought – bought'));
});

test('groups draws the required number of unique verbs in each group, excluding examples and unclassified verbs', () => {
  const { App, VERBS, container, withClass } = mount(['mode-groups']);
  const expectedCounts = { AAA: 3, ABB: 4, ABA: 2, ABC: 3 };
  const deriveGroup = verb => {
    const forms = [verb.inf, verb.past[0], verb.pp[0]];
    const distinct = [...new Set(forms)];
    return forms.map(form => 'ABC'[distinct.indexOf(form)]).join('');
  };
  for (const shuffle of [App.shuffle, list => list.slice(), list => list.slice().reverse()]) {
    App.shuffle = shuffle;
    App.modes.groups.start(container);
    const chips = withClass('groups-chip');
    const infs = chips.map(chip => chip.children[0].textContent);
    assert.equal(chips.length, 12);
    assert.equal(new Set(infs).size, 12);
    const byGroup = { AAA: [], ABB: [], ABA: [], ABC: [] };
    chips.forEach((chip, i) => {
      const inf = infs[i];
      assert(!['cut', 'buy', 'run', 'write', 'can', 'beat'].includes(inf));
      const verb = VERBS.find(verb => verb.inf === inf);
      const group = App.group(verb);
      assert.equal(group, deriveGroup(verb), inf);
      assert.equal(chip.children[1].textContent, verb.ru);
      assert.equal(chip.children.length, 2);
      byGroup[group].push(inf);
    });
    for (const key of Object.keys(expectedCounts)) assert.equal(byGroup[key].length, expectedCounts[key], key);
    assert.deepEqual(byGroup.ABA.sort(), ['become', 'come']);
  }
});

test('groups scores individual chips, locks the baskets and shows forms and corrections', () => {
  const { App, VERBS, container, withClass, button } = mount(['mode-groups']);
  const tracks = [];
  App.track = (event, params) => { tracks.push([event, params.mode, params.grade]); };
  App.currentMode = 'groups';
  App.shuffle = list => list.slice();
  App.modes.groups.start(container);
  const chips = withClass('groups-chip');
  const headers = withClass('groups-target');
  const groupKeys = ['AAA', 'ABB', 'ABA', 'ABC'];
  const check = button('Проверить');
  const pool = withClass('groups-pool')[0];
  const [first, second] = chips;
  assert(check.disabled);
  first.click();
  assert.equal(first.attrs['aria-pressed'], 'true');
  headers[0].click();
  assert.notEqual(first.parentNode, pool);
  second.click();
  first.click();
  assert.equal(first.parentNode, pool);
  assert.equal(second.attrs['aria-pressed'], 'true');
  assert(check.disabled);

  const mistakes = chips.slice(0, 2).map(chip => chip.children[0].textContent);
  chips.forEach((chip, i) => {
    const verb = VERBS.find(verb => verb.inf === chip.children[0].textContent);
    if (chip.attrs['aria-pressed'] !== 'true') chip.click();
    headers[i < 2 ? 1 : groupKeys.indexOf(App.group(verb))].click();
  });
  assert(!check.disabled);
  const last = chips.at(-1);
  last.click();
  assert(check.disabled);
  last.click();
  headers[3].click();
  assert(!check.disabled);
  check.click();
  assert.equal(withClass('correct').length, 10);
  assert.equal(withClass('wrong').length, 2);
  assert(chips.every(chip => chip.disabled));
  assert(headers.every(header => header.disabled));
  assert(container.textContent.includes('Верно 10 из 12'));
  assert(container.textContent.includes('Ошибки (2)'));
  assert.deepEqual(tracks, [['result', 'groups', 4]]);
  mistakes.forEach((inf, i) => {
    const verb = VERBS.find(verb => verb.inf === inf);
    const forms = [inf, verb.pastText, verb.ppText].join(' – ');
    assert.equal(chips[i].children[0].textContent, forms);
    assert.equal(chips[i].children[1].textContent, '→ A – A – A');
    assert(container.textContent.includes(forms + 'Ваш ответ: A – B – BПравильно: A – A – A'));
  });
  button('Ещё раз').click();
  assert.equal(withClass('groups-pool')[0].children.length, 12);
  assert(button('Проверить').disabled);
});
