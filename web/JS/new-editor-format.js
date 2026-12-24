/* هامشي — تنسيق النص: عريض، مائل، تحته خط، ومشطوب. */
(function () {
  'use strict';
  var paper = document.getElementById('paper');
  if (!paper) return;
  var CMDS = ['bold', 'italic', 'underline', 'strikeThrough'];

  function buttonsFor(cmd) {
    return [].slice.call(document.querySelectorAll('.tools [data-cmd="' + cmd + '"]'));
  }
  function caretInsidePaper() {
    var sel = window.getSelection();
    if (!sel || !sel.rangeCount) return false;
    var n = sel.anchorNode;
    if (n && n.nodeType === 3) n = n.parentNode;
    return !!(n && paper.contains(n));
  }
  function refresh() {
    var inside = caretInsidePaper();
    CMDS.forEach(function (cmd) {
      var on = false;
      if (inside) { try { on = document.queryCommandState(cmd); } catch (e) { on = false; } }
      buttonsFor(cmd).forEach(function (b) { b.classList.toggle('on', !!on); });
    });
  }
  document.addEventListener('selectionchange', refresh);
  paper.addEventListener('keyup', refresh);
  paper.addEventListener('mouseup', refresh);
  paper.addEventListener('focus', refresh);

  function shortcut(e) {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    var k = (e.key || '').toLowerCase();
    var cmd = null;
    if (k === 'b') cmd = 'bold';
    else if (k === 'i') cmd = 'italic';
    else if (k === 'u') cmd = 'underline';
    else if (e.shiftKey && (k === 'x' || k === 's')) cmd = 'strikeThrough';
    if (!cmd) return;
    e.preventDefault();
    try { document.execCommand(cmd, false, null); } catch (err) {}
    refresh();
    if (window.__edSave) window.__edSave();
  }
  paper.addEventListener('keydown', shortcut);
  document.addEventListener('keydown', function (e) {
    if (document.activeElement === paper) return;
    var t = e.target;
    if (t && t.isContentEditable) return;
    shortcut(e);
  });
  refresh();
})();
