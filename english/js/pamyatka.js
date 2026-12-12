(function (root) {
  'use strict';

  const App = root.App;
  const el = App.el;
  let playback;

  App.memoGroups = function (verbs) {
    const groups = [
      { key: 'AAA', title: 'Все три формы одинаковые', example: 'cut – cut – cut' },
      { key: 'ABB', title: '2-я и 3-я формы одинаковые', example: 'buy – bought – bought' },
      { key: 'ABA', title: '1-я и 3-я формы одинаковые', example: 'come – came – come' },
      { key: 'ABC', title: 'Все три формы разные', example: 'write – wrote – written' },
      { key: null, title: 'Особые глаголы' }
    ];
    const byKey = new Map(groups.map(group => [group.key, group]));
    for (const group of groups) group.verbs = [];
    for (const verb of verbs) byKey.get(App.group(verb)).verbs.push(verb);
    for (const group of groups) {
      group.verbs.sort((a, b) => a.inf.localeCompare(b.inf, 'en'));
    }
    return groups;
  };

  App.speakText = function (verb) {
    const forms = [verb.inf, verb.past[0]];
    if (!verb.pastOnly) forms.push(verb.pp[0]);
    return forms.join(', ');
  };

  App.audioSrc = function (verb) {
    return 'audio/' + verb.inf + '.m4a';
  };

  function clearPlayback(audio) {
    if (!playback || playback.audio !== audio) return;
    playback.button.classList.remove('is-playing');
    playback = null;
  }

  function speakerIcon() {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    svg.setAttribute('class', 'memo-speak-icon');
    [
      ['path', 'M11 5 6 9H3v6h3l5 4z', 'memo-speak-body'],
      ['path', 'M15.5 8.5a5 5 0 0 1 0 7', 'memo-speak-wave'],
      ['path', 'M18.5 5.5a9.5 9.5 0 0 1 0 13', 'memo-speak-wave memo-speak-wave-2']
    ].forEach(function (part) {
      const node = document.createElementNS(ns, part[0]);
      node.setAttribute('d', part[1]);
      node.setAttribute('class', part[2]);
      svg.appendChild(node);
    });
    return svg;
  }

  function speakButton(verb) {
    const button = el('button', {
      type: 'button', class: 'btn memo-speak',
      'aria-label': 'Послушать: ' + App.speakText(verb),
      onclick: function () {
        if (playback) {
          const previous = playback.audio;
          clearPlayback(previous);
          previous.pause();
        }
        const audio = new root.Audio(App.audioSrc(verb));
        playback = { audio, button };
        audio.addEventListener('playing', function () {
          if (playback && playback.audio === audio) button.classList.add('is-playing');
        });
        const clear = function () { clearPlayback(audio); };
        for (const event of ['ended', 'pause', 'error']) audio.addEventListener(event, clear);
        audio.play().catch(clear);
      }
    });
    button.appendChild(speakerIcon());
    return button;
  }

  function ipaSpan(text) {
    // Транскрипция — не английские слова, поэтому без lang="en".
    return el('span', { class: 'memo-ipa', text: text });
  }

  function verbRow(verb) {
    const button = speakButton(verb);
    return el('tr', {
      class: 'memo-row',
      // Нажатие в любом месте строки — как нажатие на кнопку звука.
      onclick: function (event) {
        if (!button.contains(event.target)) button.click();
      }
    }, [
      el('th', { scope: 'row' }, el('div', { class: 'memo-inf' }, [
        button,
        el('span', { class: 'memo-word' }, [
          el('span', { lang: 'en', text: verb.inf }),
          ' ',
          ipaSpan(verb.ipa.inf)
        ])
      ])),
      el('td', { lang: 'en' }, [verb.pastText, ' ', ipaSpan(verb.ipa.past)]),
      el('td', { lang: 'en', class: verb.pastOnly ? 'memo-missing-form' : null },
        verb.pastOnly ? '—' : [verb.ppText, ' ', ipaSpan(verb.ipa.pp)]),
      el('td', { text: verb.ru })
    ]);
  }

  function groupSection(group) {
    const id = 'memo-' + (group.key || 'special');
    const description = group.example
      ? el('p', { class: 'memo-example', lang: 'en', text: group.example })
      : el('ul', { class: 'memo-list' }, [
        el('li', null, [
          el('span', { lang: 'en', text: 'beat – beat – beaten' }),
          ' — 1-я и 2-я формы одинаковые.'
        ]),
        el('li', null, [
          el('span', { lang: 'en', text: 'can – could' }),
          ' — у него только две формы, третьей нет.'
        ])
      ]);
    return el('section', { class: 'memo-section memo-group' }, [
      el('header', { class: 'memo-group-head' }, [
        el('h2', { id, text: group.title + ' (' + group.verbs.length + ')' }),
        description
      ]),
      el('table', { class: 'memo-table', 'aria-labelledby': id }, [
        el('thead', null, el('tr', null, [
          el('th', { scope: 'col', text: 'Глагол' }),
          el('th', { scope: 'col', lang: 'en', text: 'Past Simple' }),
          el('th', { scope: 'col', lang: 'en', text: 'Past Participle' }),
          el('th', { scope: 'col', text: 'Перевод' })
        ])),
        el('tbody', null, group.verbs.map(verbRow))
      ])
    ]);
  }

  if (root.document) document.addEventListener('DOMContentLoaded', function () {
    const container = document.getElementById('memo-groups');
    for (const group of App.memoGroups(root.VERBS)) container.appendChild(groupSection(group));
    document.getElementById('memo-print').addEventListener('click', function () { root.print(); });
    App.track('mode_open', { mode: 'pamyatka' });
  });
})(window);
