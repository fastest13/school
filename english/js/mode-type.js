// Режим «Впиши формы».
(function () {
  'use strict';

  App.modes.type = {
    title: 'Впиши формы',
    start: function (c) {
      var verbs = App.pickVerbs(window.VERBS.filter(function (verb) { return !verb.pastOnly; }), 15);
      App.runTyping({
        container: c,
        title: App.modes.type.title,
        questions: verbs.map(function (verb) {
          return {
            prompt: verb.inf + ' — ' + verb.ru,
            fields: [
              { label: 'Past Simple', accepted: verb.past, display: verb.pastText },
              { label: 'Past Participle', accepted: verb.pp, display: verb.ppText }
            ]
          };
        }),
        restart: function () { window.scrollTo(0, 0); App.modes.type.start(c); }
      });
    }
  };
})();
