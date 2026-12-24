/* هامشي — وقت الكتابة الحقيقي.
   المحرر بيبعت نبضة كل نص دقيقة وهو مفتوح والتركيز عليه، والسيرفر بيجمعها
   في صف لكل يوم. لو مفيش لمس أو كتابة لدقيقة ونص، مفيش نبضة: الرقم يبقى
   وقت كتابة فعلي مش وقت التاب مفتوح. */
(function () {
  'use strict';
  var IDLE_MS = 90000;
  var TICK_MS = 30000;
  var last = Date.now();
  var active = Date.now();

  function csrf() {
    var m = document.cookie.match(/(?:^|;\s*)csrftoken=([^;]+)/);
    return m ? decodeURIComponent(m[1]) : '';
  }

  ['keydown', 'input', 'mousedown', 'touchstart', 'wheel', 'scroll'].forEach(function (ev) {
    document.addEventListener(ev, function () { active = Date.now(); }, { passive: true });
  });

  document.addEventListener('visibilitychange', function () { last = Date.now(); });

  function tick() {
    var now = Date.now();
    var away = document.visibilityState !== 'visible' || !document.hasFocus();
    if (away || now - active > IDLE_MS) { last = now; return; }
    var secs = Math.round((now - last) / 1000);
    last = now;
    if (secs < 5) return;
    fetch('/new/api/heartbeat/', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', 'X-CSRFToken': csrf() },
      body: JSON.stringify({ seconds: Math.min(secs, 60) }),
      keepalive: true
    }).catch(function () {});
  }

  setInterval(tick, TICK_MS);
})();
