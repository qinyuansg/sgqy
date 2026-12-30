'use strict';
/** Even steps between pictures: pace.js. */
var Pace = require('../../minigame/js/pace');

module.exports = function (T) {
  T.test('a wobbling clock gives even steps on every screen, and no time is lost over a minute', function () {
    [60, 90, 120].forEach(function (hz) {
      var p = new Pace(), t = 0, sum = 0, last = 0, i, now, d, worst = 0, r = 7;
      function wobble() { r = (r * 16807) % 2147483647; return (r / 2147483647 - 0.5) * 0.0032; }
      for (i = 1; i < hz * 60; i++) { now = i / hz + wobble(); d = p.step(now - last); sum += d; if (i > hz * 3) worst = Math.max(worst, Math.abs(d - 1 / hz)); last = now; t = now; }
      T.ok(worst < 0.0009, hz + ' Hz: a step is up to ' + (worst * 1000).toFixed(2) + ' ms off'); T.ok(Math.abs(sum - t) < 0.03, hz + ' Hz: ' + (sum - t).toFixed(3) + ' s lost');
    });
  });
  T.test('late pictures, pauses and empty ones are counted as they were', function () {
    var p = new Pace(), i, sum = 0, real = 0, d;
    for (i = 0; i < 200; i++) p.step(1 / 60);
    [0.0334, 0.05, 0.1, 0.021, 0.0001, 0.001, 0.016, 0.0667].forEach(function (x) { d = p.step(x); T.ok(d > 0 && Math.abs(d - x) < 0.0052, x + ' became ' + d); sum += d; real += x; });
    T.ok(Math.abs(sum - real) < 0.012, 'together ' + (sum - real));
    // a phone that saves power falls from 120 to 40 in a second
    p = new Pace(); for (i = 0; i < 400; i++) p.step(1 / 120); sum = 0; for (i = 0; i < 400; i++) sum += p.step(1 / 40); T.ok(Math.abs(sum - 10) < 0.03, 'power saving: ' + sum);
  });
};
