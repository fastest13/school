// Собери три формы глагола из плиток.
(function () {
  'use strict';

  var title = 'Три формы';
  var labels = ['Infinitive', 'Past Simple', 'Past Participle'];

  function buildQuestion(verb) {
    var accepted = [[verb.inf], verb.past, verb.pp];
    var correct = [verb.inf, verb.inf === 'be' ? verb.pastText : verb.past[0], verb.pp[0]];
    var allForms = accepted.flat();
    var distractors = Array.from(new Set(verb.wrong)).filter(function (text) {
      return !App.checkAnswer(text, allForms);
    });
    return {
      prompt: verb.ru,
      accepted: accepted,
      display: [verb.inf, verb.pastText, verb.ppText],
      tiles: App.shuffle(correct.concat(App.sample(distractors, 3)))
    };
  }

  function start(c) {
    var el = App.el;
    var questions = App.pickVerbs(window.VERBS.filter(function (verb) { return !verb.pastOnly; }), 10)
      .map(buildQuestion);
    var total = questions.length;
    var index = 0, score = 0, mistakes = [];

    function showQuestion() {
      var q = questions[index];
      var checked = false;
      var placed = [null, null, null];
      c.textContent = '';
      App.modeHeader(c, title);

      var scoreNode = el('span', { class: 'progress-score', 'aria-live': 'polite', text: 'Верно: ' + score });
      var fill = el('div', { class: 'progress-fill', style: 'width:' + Math.round(index / total * 100) + '%' });
      var slots = labels.map(function (label) {
        var target = el('div', { class: 'tiles-slot-target' });
        var feedback = el('div', { class: 'typing-feedback' });
        var node = el('div', {}, [
          el('div', { class: 'tiles-label', lang: 'en', text: label }),
          target, feedback
        ]);
        return { node: node, target: target, feedback: feedback };
      });
      var tiles = q.tiles.map(function (text) {
        var tile = { text: text, home: el('div', { class: 'tiles-home' }) };
        tile.button = el('button', {
          type: 'button', class: 'option placement-piece tiles-piece', lang: 'en', text: text,
          onclick: function () { moveTile(tile); }
        });
        tile.home.appendChild(tile.button);
        return tile;
      });

      var action = App.btn('Проверить', 'primary placement-action', function () {
        if (checked) {
          index++;
          if (index === total) showResult();
          else {
            window.scrollTo(0, 0);
            showQuestion();
          }
          return;
        }

        checked = true;
        tiles.forEach(function (tile) {
          tile.button.disabled = true;
          tile.button.classList.add('locked');
        });
        var correct = placed.map(function (tile, i) {
          var ok = App.checkAnswer(tile.text, q.accepted[i]);
          tile.button.classList.add(ok ? 'correct' : 'wrong');
          if (!ok) slots[i].feedback.textContent = 'Правильно: ' + q.display[i];
          return ok;
        }).every(Boolean);
        if (correct) score++;
        else mistakes.push({
          prompt: q.prompt,
          chosen: placed.map(function (tile) { return tile.text; }).join(' – '),
          correct: q.display.join(' – ')
        });
        scoreNode.textContent = 'Верно: ' + score;
        fill.style.width = Math.round((index + 1) / total * 100) + '%';
        action.textContent = index === total - 1 ? 'Результат' : 'Далее';
      });
      action.disabled = true;

      function moveTile(tile) {
        var position = placed.indexOf(tile);
        if (position !== -1) {
          placed[position] = null;
          App.movePiece(tile.button, tile.home);
          tile.button.removeAttribute('aria-label');
        } else {
          position = placed.indexOf(null);
          if (position === -1) return;
          placed[position] = tile;
          App.movePiece(tile.button, slots[position].target);
          tile.button.setAttribute('aria-label', labels[position] + ': ' + tile.text);
        }
        action.disabled = placed.includes(null);
      }

      c.appendChild(el('div', { class: 'card quiz-card' }, [
        el('div', { class: 'progress-line' }, [
          el('span', { text: 'Вопрос ' + (index + 1) + ' из ' + total }), scoreNode
        ]),
        el('div', { class: 'progress-track' }, [fill]),
        el('div', { class: 'prompt prompt-title', text: q.prompt }),
        el('div', { class: 'tiles-grid tiles-slots' }, slots.map(function (slot) { return slot.node; })),
        el('div', { class: 'tiles-grid' }, tiles.map(function (tile) { return tile.home; }))
      ]));
      c.appendChild(App.bar([action]));
    }

    function showResult() {
      c.textContent = '';
      App.modeHeader(c, title);
      var head = App.renderResultHeader(c, score, total);
      if (!mistakes.length) {
        c.appendChild(el('div', { class: 'card note-ok', text: 'Ошибок нет — отличный результат!' }));
      } else {
        c.appendChild(el('h3', { class: 'section-title', text: 'Ошибки (' + mistakes.length + ')' }));
        mistakes.forEach(function (mistake) {
          c.appendChild(el('div', { class: 'card mistake' }, [
            el('div', { class: 'mistake-prompt', text: mistake.prompt }),
            el('div', { class: 'answer wrong-text', text: 'Ваш ответ: ' + mistake.chosen }),
            el('div', { class: 'answer right-text', text: 'Правильно: ' + mistake.correct })
          ]));
        });
      }
      c.appendChild(App.bar([
        App.btn('Ещё раз', 'primary', function () { start(c); window.scrollTo(0, 0); }),
        App.btn('В меню', '', function () { App.showMenu(); })
      ]));
      App.scrollTo(head);
    }

    showQuestion();
  }

  App.modes.tiles = { title: title, start: start };
})();
