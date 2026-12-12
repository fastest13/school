// Режим «Вставь в предложение».
(function () {
  'use strict';

  App.modes.sentence = {
    title: 'Вставь в предложение',
    start: function (c) {
      var el = App.el;
      App.runTyping({
        container: c,
        title: App.modes.sentence.title,
        questions: App.pickVerbs(window.VERBS, 15).map(function (verb) {
          var sentence = verb.sentence;
          var display = sentence.answer.join(' / ');
          var parts = sentence.text.split('___');
          var hintEnd = parts[1].indexOf(')') + 1;
          return {
            prompt: parts.join(display),
            promptNode: el('div', { class: 'typing-sentence', lang: 'en' }, [
              parts[0],
              el('span', { class: 'typing-gap' }, [
                el('span', { 'data-typing-gap': true }),
                parts[1].slice(0, hintEnd)
              ]),
              parts[1].slice(hintEnd)
            ]),
            fields: [{ label: 'Missing verb', accepted: sentence.answer, display: display }]
          };
        }),
        restart: function () { window.scrollTo(0, 0); App.modes.sentence.start(c); }
      });
    }
  };
})();
