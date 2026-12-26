/* هامشي — سلوك صفحة الدخول والتسجيل: مقياس البوستر على اللابتوب، وزرار إظهار كلمة السر. */
(function () {
  var page = document.querySelector('.page');
  if (!page) return;
  var BASE = page.classList.contains('tall') ? 630 : 528;

  /* البوستر مقاسه ثابت والكارت جوّاه بيطول مع الخطوط واللغات.
     بنقيس الكارت الحقيقي، وبنطوّل البوستر لو الكارت خرج منه،
     وبعدين بنحسب المقياس اللي يخلي الطول كله داخل الشاشة. */
  function fit() {
    if (window.innerWidth <= 860) {
      page.style.removeProperty('--k');
      page.style.removeProperty('--h');
      return;
    }
    page.style.setProperty('--h', BASE + 'px');
    var card = page.querySelector('.card');
    if (card) {
      var need = card.offsetTop + card.offsetHeight + 16;
      if (need > page.offsetHeight) {
        page.style.setProperty('--h', Math.ceil(need) + 'px');
      }
    }
    var k = Math.min(window.innerWidth / 612, window.innerHeight / page.offsetHeight);
    if (!(k > 0)) k = 1;
    page.style.setProperty('--k', k);
  }

  fit();
  window.addEventListener('resize', fit);
  window.addEventListener('orientationchange', fit);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit).catch(function(){});
  setTimeout(fit, 120);
  setTimeout(fit, 600);
})();
document.querySelectorAll('.eye').forEach(function (b) {
  b.addEventListener('click', function () {
    var input = document.getElementById(b.dataset.eye);
    if (!input) return;
    input.type = input.type === 'password' ? 'text' : 'password';
    b.style.color = input.type === 'text' ? '#ef8317' : '';
  });
});
