/* هامشي — سلوك صفحة الدخول والتسجيل: مقياس البوستر على اللابتوب، وزرار إظهار كلمة السر. */
(function () {
  var page = document.querySelector('.page');
  function fit() {
    if (window.innerWidth <= 860) { page.style.removeProperty('--k'); return; }
    var k = Math.min(window.innerWidth / 612, window.innerHeight / page.offsetHeight);
    page.style.setProperty('--k', k);
  }
  fit();
  window.addEventListener('resize', fit);
  window.addEventListener('orientationchange', fit);
})();
document.querySelectorAll('.eye').forEach(function (b) {
  b.addEventListener('click', function () {
    var input = document.getElementById(b.dataset.eye);
    if (!input) return;
    input.type = input.type === 'password' ? 'text' : 'password';
    b.style.color = input.type === 'text' ? '#ef8317' : '';
  });
});
