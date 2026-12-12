// Разложи глаголы по тому, какие формы совпадают.
(function () {
  'use strict';

  var title = 'Разложи по группам';
  var groups = [
    { key: 'AAA', label: 'A – A – A', example: ['cut', 'cut', 'cut'], count: 3 },
    { key: 'ABB', label: 'A – B – B', example: ['buy', 'bought', 'bought'], count: 4 },
    { key: 'ABA', label: 'A – B – A', example: ['run', 'ran', 'run'], count: 2 },
    { key: 'ABC', label: 'A – B – C', example: ['write', 'wrote', 'written'], count: 3 }
  ];

  function buildRound() {
    var examples = new Set(groups.map(function (group) { return group.example[0]; }));
    var candidates = window.VERBS.filter(function (verb) { return !examples.has(verb.inf); })
      .map(function (verb) { return { verb: verb, key: App.group(verb) }; });
    return App.shuffle(groups.flatMap(function (group) {
      return App.sample(candidates.filter(function (entry) { return entry.key === group.key; }), group.count);
    }));
  }

  function start(c) {
    var el = App.el;
    var round = buildRound();
    var selected = null;
    var pool = el('div', { class: 'groups-pool' });
    var resultBox = el('div');
    var review = el('div', { class: 'groups-review' });
    var baskets = groups.map(function (group) {
      var items = el('div', { class: 'groups-items' });
      var button = el('button', { type: 'button', class: 'btn groups-target' }, [
        el('span', { lang: 'en', text: group.label }),
        el('span', { class: 'groups-example', lang: 'en', text: group.example.join(' – ') })
      ]);
      var basket = { group: group, items: items, button: button };
      basket.node = el('section', {
        class: 'card groups-basket',
        onclick: function () { placeSelected(basket); }
      }, [el('h3', {}, [button]), items]);
      return basket;
    });
    var chips = round.map(function (entry) {
      var verb = entry.verb;
      var chip = { verb: verb, key: entry.key, basket: null };
      chip.button = el('button', {
        type: 'button', class: 'option placement-piece groups-chip', 'aria-pressed': 'false',
        onclick: function (event) {
          event.stopPropagation();
          if (chip.basket) {
            chip.basket = null;
            App.movePiece(chip.button, pool);
            chip.button.setAttribute('aria-pressed', 'false');
            action.disabled = true;
          } else {
            select(chip === selected ? null : chip);
          }
        }
      }, [
        el('strong', { lang: 'en', text: verb.inf }),
        el('span', { class: 'groups-translation', text: verb.ru })
      ]);
      pool.appendChild(chip.button);
      return chip;
    });
    var action = App.btn('Проверить', 'primary placement-action', check);
    action.disabled = true;
    var bar = App.bar([action]);

    function select(chip) {
      if (selected) selected.button.setAttribute('aria-pressed', 'false');
      selected = chip;
      if (chip) chip.button.setAttribute('aria-pressed', 'true');
      baskets.forEach(function (basket) {
        basket.node.classList.toggle('groups-ready', !!chip);
      });
    }

    function placeSelected(basket) {
      if (!selected) return;
      var chip = selected;
      select(null);
      chip.basket = basket;
      chip.button.removeAttribute('aria-pressed');
      App.movePiece(chip.button, basket.items);
      action.disabled = chips.some(function (item) { return !item.basket; });
    }

    function check() {
      var mistakes = [];
      baskets.forEach(function (basket) { basket.button.disabled = true; });
      chips.forEach(function (chip) {
        var verb = chip.verb;
        var forms = [verb.inf, verb.pastText, verb.ppText].join(' – ');
        var chosen = chip.basket.group;
        var ok = chosen.key === chip.key;
        chip.button.disabled = true;
        chip.button.classList.add('locked', ok ? 'correct' : 'wrong');
        chip.button.textContent = '';
        chip.button.appendChild(el('span', { lang: 'en', text: forms }));
        if (!ok) {
          var expected = groups.find(function (group) { return group.key === chip.key; });
          chip.button.appendChild(el('span', { class: 'groups-correction', text: '→ ' + expected.label }));
          mistakes.push({ prompt: forms, chosen: chosen.label, correct: expected.label });
        }
      });

      var head = App.renderResultHeader(resultBox, chips.length - mistakes.length, chips.length);
      if (mistakes.length) {
        review.appendChild(el('h3', { class: 'section-title', text: 'Ошибки (' + mistakes.length + ')' }));
        mistakes.forEach(function (m) {
          review.appendChild(el('div', { class: 'card mistake' }, [
            el('div', { class: 'mistake-prompt', lang: 'en', text: m.prompt }),
            el('div', { class: 'answer wrong-text', text: 'Ваш ответ: ' + m.chosen }),
            el('div', { class: 'answer right-text', text: 'Правильно: ' + m.correct })
          ]));
        });
      } else {
        review.appendChild(el('div', { class: 'card note-ok', text: 'Ошибок нет — отличный результат!' }));
      }
      bar.textContent = '';
      bar.appendChild(App.btn('Ещё раз', 'primary', function () { start(c); window.scrollTo(0, 0); }));
      bar.appendChild(App.btn('В меню', '', function () { App.showMenu(); }));
      App.scrollTo(head);
    }

    c.textContent = '';
    App.modeHeader(c, title);
    c.appendChild(el('p', {
      class: 'hint', text: 'Вспомни три формы глагола и положи его в нужную корзину.'
    }));
    c.appendChild(resultBox);
    c.appendChild(pool);
    c.appendChild(el('div', { class: 'groups-baskets' }, baskets.map(function (basket) { return basket.node; })));
    c.appendChild(review);
    c.appendChild(bar);
  }

  App.modes.groups = { title: title, start: start };
})();
