// Режим 2: выбери форму глагола.
(function () {
  'use strict';

  App.modes.form = {
    title: 'Выбери форму',
    start: function (c) {
      var questions = App.sample(window.VERBS, 15).map(function (verb) {
        var askPast = verb.pastOnly || Math.random() < 0.5;
        var correct = askPast ? verb.pastText : verb.ppText;
        var other = askPast ? verb.ppText : verb.pastText;
        var choices = [correct];
        if (!verb.pastOnly && other !== correct && (askPast || !verb.ppAltOk)) {
          choices.push(other);
        }
        choices = choices.concat(App.sample(verb.wrong, 5 - choices.length));

        return {
          prompt: verb.inf + ' — ' + verb.ru,
          detail: askPast ? 'Past Simple?' : 'Past Participle?',
          promptClass: 'prompt-title',
          options: App.shuffle(choices).map(function (text) {
            return { text: text, correct: text === correct };
          })
        };
      });

      App.runQuiz({
        container: c,
        title: App.modes.form.title,
        questions: questions,
        restart: function () { App.modes.form.start(c); window.scrollTo(0, 0); }
      });
    }
  };
})();
