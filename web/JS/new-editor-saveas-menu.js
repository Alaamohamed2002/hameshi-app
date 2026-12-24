/* هامشي — «حفظ باسم» من قايمة «···».
   المحرك بتاع التصدير كله في web/JS/new-editor-export.js (زرار ⬇ في الهيدر + شيت PDF/PNG/نص).
   هنا بنضيف مدخل تاني في القايمة بينده نفس الشيت، عشان يبقى فيه نسخة واحدة بس من الكود. */
(function () {
  'use strict';
  var item = document.getElementById('tbSaveAs');
  if (!item) return;

  function openIt() {
    var btn = document.getElementById('btnAs');
    if (btn) { btn.click(); return true; }
    var toast = document.getElementById('toast');
    if (toast) {
      toast.textContent = '«حفظ باسم» لسه بيتحمّل، جرّبي تاني.';
      toast.classList.add('on');
      setTimeout(function () { toast.classList.remove('on'); }, 2400);
    }
    return false;
  }

  item.addEventListener('mousedown', function (e) {
    e.preventDefault();
    /* نقفل القايمة بعد ما الضغطة تخلص، ونفتح الشيت في نفس اللحظة */
    var pop = document.getElementById('popMore');
    if (pop) pop.hidden = true;
    setTimeout(openIt, 30);
  });
})();
