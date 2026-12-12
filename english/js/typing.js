// opts: { container, title, questions, restart }
// Для одного поля внутри текста promptNode содержит элемент [data-typing-gap].
// prompt в этом случае — готовый текст для разбора ошибок.
(function () {
  'use strict';

  App.runTyping = function (opts) {
    var c = opts.container, el = App.el;
    var questions = opts.questions, total = questions.length;
    var idx = 0, score = 0, mistakes = [];

    function showQuestion() {
      var q = questions[idx];
      c.textContent = '';
      App.modeHeader(c, opts.title);

      var checked = false;
      var scoreNode = el('span', { class: 'progress-score', text: 'Верно: ' + score });
      var fill = el('div', { class: 'progress-fill', style: 'width:' + Math.round(idx / total * 100) + '%' });
      var prompt = el('div', { class: 'prompt' }, [
        q.promptNode || el('div', { class: 'prompt-title', text: q.prompt }),
        q.sub ? el('div', { class: 'prompt-detail', text: q.sub }) : null
      ]);
      var fields = el('div', { class: 'typing-fields' });
      var activeInput;
      var inputs = q.fields.map(function (field, i) {
        var input = el('input', {
          type: 'text', class: 'typing-input', lang: 'en',
          autocapitalize: 'off', autocomplete: 'off', autocorrect: 'off', spellcheck: 'false',
          enterkeyhint: i === q.fields.length - 1 ? 'done' : 'next',
          'aria-label': q.promptNode ? field.label : null,
          onfocus: function () { activeInput = input; },
          onkeydown: function (event) {
            if (event.key !== 'Enter' || event.isComposing) return;
            event.preventDefault();
            if (event.repeat) return;
            var next = !checked && inputs.slice(i + 1).find(function (candidate) {
              return !candidate.value.trim();
            });
            if (next) next.focus();
            else action.click();
          }
        });
        if (q.promptNode) {
          q.promptNode.querySelector('[data-typing-gap]').replaceWith(input);
        } else {
          fields.appendChild(el('div', {}, [
            el('label', { class: 'typing-label', lang: 'en' }, [field.label, input])
          ]));
        }
        return input;
      });
      var action = App.btn('Проверить', 'primary', function () {
        if (checked) {
          idx++;
          if (idx === total) showResult();
          else {
            window.scrollTo(0, 0);
            showQuestion();
          }
          return;
        }
        checked = true;

        var answers = inputs.map(function (input) { return input.value.trim(); });
        var correct = inputs.map(function (input, i) {
          var field = q.fields[i];
          var ok = App.checkAnswer(answers[i], field.accepted);
          input.readOnly = true;
          input.classList.add(ok ? 'correct' : 'wrong');
          if (!ok) {
            var feedbackId = 'typing-feedback-' + i;
            input.setAttribute('aria-invalid', 'true');
            input.setAttribute('aria-describedby', feedbackId);
            var wrapper = q.promptNode ? prompt : input.parentNode.parentNode;
            wrapper.appendChild(el('div', {
              id: feedbackId, class: 'typing-feedback', text: 'Правильно: ' + field.display
            }));
          }
          return ok;
        }).every(Boolean);

        if (correct) {
          score++;
        } else {
          mistakes.push({
            prompt: q.prompt,
            chosen: answers.map(function (value) { return value || '—'; }).join(' – '),
            correct: q.fields.map(function (field) { return field.display; }).join(' – ')
          });
        }
        scoreNode.textContent = 'Верно: ' + score;
        fill.style.width = Math.round((idx + 1) / total * 100) + '%';
        action.textContent = idx === total - 1 ? 'Результат' : 'Далее';
        action.focus({ preventScroll: true });
        (activeInput || inputs[0]).scrollIntoView({ block: 'nearest' });
      });
      action.addEventListener('keydown', function (event) {
        if (event.key === 'Enter' && event.repeat) event.preventDefault();
      });

      c.appendChild(el('div', { class: 'card quiz-card' }, [
        el('div', { class: 'progress-line' }, [
          el('span', { text: 'Вопрос ' + (idx + 1) + ' из ' + total }), scoreNode
        ]),
        el('div', { class: 'progress-track' }, [fill]),
        prompt,
        q.promptNode ? null : fields
      ]));
      c.appendChild(App.bar([action]));
      inputs[0].focus();
    }

    function showResult() {
      c.textContent = '';
      App.modeHeader(c, opts.title);
      var head = App.renderResultHeader(c, score, total);
      if (!mistakes.length) {
        c.appendChild(el('div', { class: 'card note-ok', text: 'Ошибок нет — отличный результат!' }));
      } else {
        c.appendChild(el('h3', { class: 'section-title', text: 'Ошибки (' + mistakes.length + ')' }));
        mistakes.forEach(function (m) {
          c.appendChild(el('div', { class: 'card mistake' }, [
            el('div', { class: 'mistake-prompt', text: m.prompt }),
            el('div', { class: 'answer wrong-text', text: 'Ваш ответ: ' + m.chosen }),
            el('div', { class: 'answer right-text', text: 'Правильно: ' + m.correct })
          ]));
        });
      }
      c.appendChild(App.bar([
        App.btn('Ещё раз', 'primary', opts.restart),
        App.btn('В меню', '', function () { App.showMenu(); })
      ]));
      App.scrollTo(head);
    }

    showQuestion();
  };
})();
