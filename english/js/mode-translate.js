// Режим «Переведи и напиши три формы».
(function () {
  'use strict';

  App.modes.translate = {
    title: 'Переведи и напиши три формы',
    start: function (c) {
      var verbs = App.pickVerbs(window.VERBS.filter(function (verb) { return !verb.pastOnly; }), 15);
      App.runTyping({
        container: c,
        title: App.modes.translate.title,
        questions: verbs.map(function (verb) {
          return {
            prompt: verb.ru,
            fields: [
              { label: 'Infinitive', accepted: [verb.inf], display: verb.inf },
              { label: 'Past Simple', accepted: verb.past, display: verb.pastText },
              { label: 'Past Participle', accepted: verb.pp, display: verb.ppText }
            ]
          };
        }),
        restart: function () { window.scrollTo(0, 0); App.modes.translate.start(c); }
      });
    }
  };
})();
