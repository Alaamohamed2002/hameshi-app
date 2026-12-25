/* هامشي — اللغة: نصوص الجافاسكريبت بتقرا نفس اختيار اللغة اللي في الصفحة.
   القالب بيحط القاموس في <script id="hameshi-strings">، وT() بترجّع العربي لو موجود. */
(function () {
  'use strict';
  var AR = {};
  var box = document.getElementById('hameshi-strings');
  if (box) {
    try { AR = JSON.parse(box.textContent || '{}') || {}; } catch (e) { AR = {}; }
  }
  window.HT = AR;
  window.T = function (en) {
    if (!en) return en;
    var v = AR[en];
    return (typeof v === 'string' && v) ? v : en;
  };
  window.HAMESHI_LANG = (document.documentElement.getAttribute('lang') === 'ar') ? 'ar' : 'en';
})();
