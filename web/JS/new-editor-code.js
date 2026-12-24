/* هامشي — بلوك الكود: إدراج، تلوين، أرقام أسطر، اسم اللغة من الكود نفسه، ونسخ.
   نفس فكرة النسخة القديمة: كشف لغة بقواعد بسيطة وتلوين محلي بدون أي مكتبة خارجية. */
(function () {
  'use strict';
  var paper = document.getElementById('paper');
  if (!paper) return;

  /* ---------------- كشف اللغة من الكود ---------------- */
  var LANG_RULES = [
    ['JSON', [/^\s*[\[{][\s\S]*[\]}]\s*$/, /"\s*:\s*("|\d|true|false|null|\[|\{)/]],
    ['JavaScript', [/\b(const|let|var)\s+\w+\s*=/, /=>|function\s*\w*\s*\(|console\.log|document\.|window\.|require\(|module\.exports|export\s+(default|const|function)/]],
    ['TypeScript', [/\b(interface|type)\s+\w+\s*[={]/, /:\s*(string|number|boolean|any|void)\b/, /\b(public|private|readonly)\s+\w+/]],
    ['Python', [/(^|\n)\s*(def|class|import|from|elif|except|finally|with|async\s+def)\s/, /(^|\n)\s*(if|for|while|try)\b[^\n]*:\s*($|\n)/, /print\(|self\.|__init__|f"|f'|range\(|len\(/]],
    ['HTML', [/<!DOCTYPE|<html[\s>]/i, /<\/(div|span|p|body|head|ul|li|table|section|h[1-6]|a|button|form)>/i, /<\w+[^>]*\s(class|id|href|src|type)=/i]],
    ['CSS', [/(^|\n)\s*[.#][\w-]+[^{}\n]*\{[^}]*\}/, /\b(color|margin|padding|display|font-size|background|border-radius|flex|grid-template)\s*:\s*[^;{}\n]+;/, /@media[^{]*\{|@import\s+url|--[\w-]+\s*:/]],
    ['SQL', [/\b(SELECT|INSERT\s+INTO|UPDATE\s+\w+\s+SET|DELETE\s+FROM|CREATE\s+TABLE|ALTER\s+TABLE|DROP\s+TABLE)\b/i, /\b(FROM|WHERE|JOIN|GROUP\s+BY|ORDER\s+BY|VALUES|LIMIT)\b/i]],
    ['PHP', [/<\?php/, /\$\w+\s*=|->\w+\(/]],
    ['Bash', [/(^|\n)\s*#!\/(usr\/bin\/env\s+)?(ba)?sh/, /(^|\n)\s*(sudo|apt-get|npm|pip|yarn|git|chmod|export|source|mkdir)\s/, /\$\{?\w+\}?/]],
    ['Java', [/\b(public|private)\s+(static\s+)?(void|class|int|String|boolean)\b/, /System\.out\.println|public\s+static\s+void\s+main/]],
    ['Kotlin', [/\bfun\s+\w+\s*\(/, /\bval\s+\w+\s*[:=]/, /\bimport\s+kotlin/]],
    ['Swift', [/\bfunc\s+\w+\s*\(/, /\bimport\s+(UIKit|SwiftUI|Foundation)\b/, /\b(let|var)\s+\w+\s*:\s*[A-Z]\w+/]],
    ['Dart', [/\bvoid\s+main\s*\(\s*\)/, /\b(Widget|StatelessWidget|StatefulWidget)\b/, /setState\s*\(/]],
    ['Go', [/\bpackage\s+main\b/, /\bfunc\s+\w+\s*\([^)]*\)\s*\w*\s*\{/, /fmt\.(Print|Printf|Println)/]],
    ['C', [/#include\s*<[\w.]+>/, /\bprintf\s*\(|\bint\s+main\s*\(/]],
    ['C#', [/\busing\s+System\b/, /\bConsole\.(Write|WriteLine)\b/, /\bnamespace\s+\w+/]],
    ['Rust', [/\bfn\s+\w+\s*\(/, /\blet\s+mut\s+\w+/, /println!\s*\(|use\s+std::/]],
    ['Ruby', [/(^|\n)\s*def\s+\w+[\s\S]*?(^|\n)\s*end\b/, /\bputs\s|require\s+['"]/]],
    ['Lua', [/\blocal\s+\w+\s*=/, /\bfunction\s+\w+\s*\([^)]*\)[\s\S]*?\bend\b/]]
  ];
  function detectLang(src) {
    var t = String(src || '').replace(/\u200b/g, '').trim();
    if (!t) return '';
    var best = '', bestScore = 0;
    LANG_RULES.forEach(function (pair) {
      var score = 0;
      pair[1].forEach(function (re) { if (re.test(t)) score++; });
      if (score > bestScore) { bestScore = score; best = pair[0]; }
    });
    return bestScore >= 1 ? best : '';
  }
  /* الاسم اللي بيتكتب في هيدر البلوك */
  function langLabel(lang, text) {
    var t = String(text || '');
    if (!lang) return t.trim() ? 'code' : 'code';
    if (lang === 'JavaScript' && /<[A-Za-z][\w.:-]*(\s|\/?>)/.test(t)) return 'JavaScript · JSX';
    if (lang === 'TypeScript' && /<[A-Za-z][\w.:-]*(\s|\/?>)/.test(t)) return 'TypeScript · TSX';
    return lang;
  }

  /* ---------------- التلوين ---------------- */
  var HL_STR = '"(?:\\\\.|[^"\\\\\\n])*"|\'(?:\\\\.|[^\'\\\\\\n])*\'|`(?:\\\\.|[^`\\\\])*`';
  var HL_NUM = '\\b\\d+(?:\\.\\d+)?\\b';
  var HL_FN  = '\\b[A-Za-z_$][\\w$]*(?=\\()';
  var HL_BR  = '[()\\[\\]{}]';
  var HL_C   = '\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/';
  var HL_KW = {
    Python:     { com:'#[^\\n]*', kw:'def|class|lambda|None|True|False|self|print|len|range|int|str|float|list|dict|set|tuple|import|from|as|global|nonlocal|open', ctl:'if|elif|else|for|while|try|except|finally|with|return|break|continue|pass|raise|yield|assert|async|await|and|or|not|is|in' },
    JavaScript: { com:HL_C, kw:'const|let|var|function|class|new|this|typeof|instanceof|true|false|null|undefined|super|extends|delete|void|of', ctl:'if|else|for|while|do|switch|case|default|break|continue|return|try|catch|finally|throw|import|export|from|async|await|yield' },
    TypeScript: { com:HL_C, kw:'const|let|var|function|class|interface|type|enum|new|this|typeof|as|public|private|protected|readonly|implements|extends|true|false|null|undefined|number|string|boolean|any|void', ctl:'if|else|for|while|switch|case|default|break|continue|return|try|catch|finally|throw|import|export|from|async|await' },
    Java:       { com:HL_C, kw:'public|private|protected|static|final|class|interface|extends|implements|new|this|void|int|String|boolean|double|float|long|char|null|true|false|package|throws', ctl:'if|else|for|while|switch|case|default|break|continue|return|try|catch|finally|throw|import|synchronized|instanceof' },
    C:          { com:HL_C, kw:'int|char|float|double|void|long|short|unsigned|signed|struct|union|enum|const|static|extern|sizeof|NULL|typedef', ctl:'if|else|for|while|switch|case|default|break|continue|return|goto|do' },
    'C#':       { com:HL_C, kw:'public|private|protected|internal|static|readonly|class|interface|struct|new|this|void|int|string|bool|double|var|null|true|false|namespace|using|override|async|await|get|set', ctl:'if|else|for|foreach|while|switch|case|default|break|continue|return|try|catch|finally|throw' },
    Go:         { com:HL_C, kw:'package|func|var|const|type|struct|interface|map|chan|go|defer|nil|true|false|int|string|bool|float64|byte|error|range', ctl:'if|else|for|switch|case|default|break|continue|return|select|fallthrough' },
    Rust:       { com:HL_C, kw:'fn|let|mut|struct|enum|impl|trait|pub|use|mod|match|const|static|Self|self|None|Some|Ok|Err|true|false|i32|u32|f64|String|Vec', ctl:'if|else|for|while|loop|return|break|continue|in|where|async|await|move' },
    PHP:        { com:'\\/\\/[^\\n]*|#[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/', kw:'function|class|new|public|private|protected|static|echo|print|true|false|null|array|int|string|bool|namespace|use|extends|implements', ctl:'if|else|elseif|for|foreach|while|switch|case|break|continue|return|try|catch|finally|throw|require|include' },
    Ruby:       { com:'#[^\\n]*', kw:'def|class|module|new|self|nil|true|false|puts|require|attr_accessor|do', ctl:'if|elsif|else|unless|while|until|for|case|when|break|next|return|begin|rescue|ensure|end' },
    Swift:      { com:HL_C, kw:'func|let|var|class|struct|enum|protocol|extension|import|guard|self|nil|true|false|Int|String|Bool|Double|Array|Optional', ctl:'if|else|for|while|switch|case|default|break|continue|return|do|try|catch|throw|in|where' },
    Kotlin:     { com:HL_C, kw:'fun|val|var|class|object|interface|data|sealed|import|package|this|super|null|true|false|Int|String|Boolean|Double|List|Map', ctl:'if|else|when|for|while|do|break|continue|return|try|catch|finally|throw|in|is|as|object' },
    Dart:       { com:HL_C, kw:'void|var|final|const|class|extends|implements|new|this|null|true|false|int|double|String|bool|List|Map|Widget|State|Future|async|await', ctl:'if|else|for|while|do|switch|case|default|break|continue|return|try|catch|finally|throw|in' },
    Bash:       { com:'#[^\\n]*', kw:'sudo|cd|echo|export|source|apt-get|npm|pip|pip3|git|chmod|mkdir|rm|cp|mv|cat|grep|curl|python|python3|node|npm|ls|set', ctl:'if|then|else|elif|fi|for|in|do|done|while|until|case|esac|function|return|exit' },
    SQL:        { com:'--[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/', kw:'SELECT|FROM|WHERE|JOIN|LEFT|RIGHT|INNER|OUTER|FULL|ON|GROUP\\s+BY|ORDER\\s+BY|HAVING|LIMIT|OFFSET|INSERT\\s+INTO|VALUES|UPDATE|SET|DELETE\\s+FROM|CREATE\\s+TABLE|ALTER\\s+TABLE|DROP\\s+TABLE|INDEX|AS|AND|OR|NOT|NULL|IS|IN|LIKE|BETWEEN|DISTINCT|COUNT|SUM|AVG|MIN|MAX|ASC|DESC|PRIMARY\\s+KEY|FOREIGN\\s+KEY', ctl:'UNION|ALL|EXISTS|CASE|WHEN|THEN|ELSE|END|BEGIN|COMMIT|ROLLBACK' },
    Lua:        { com:'--[^\\n]*', kw:'local|function|end|nil|true|false|then|do|require|print|table|string', ctl:'if|else|elseif|for|while|repeat|until|return|break' },
    _default:   { com:'\\/\\/[^\\n]*|#[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/', kw:'const|let|var|function|class|new|def|in|of|async|None|True|False|true|false|null|undefined|self|print|lambda|int|str', ctl:'if|else|elif|for|while|return|import|from|export|await|try|catch|except|with|as|break|continue' }
  };
  var HL_CACHE = {};
  function hlRules(lang) {
    if (HL_CACHE[lang]) return HL_CACHE[lang];
    var rules, flags = 'g';
    if (lang === 'HTML') rules = [['c','<!--[\\s\\S]*?-->'],['k','<\\/?[A-Za-z][\\w:-]*'],['a','\\b[A-Za-z_:][\\w:.-]*(?=\\s*=)'],['s',HL_STR],['p','[<>]']];
    else if (lang === 'CSS') rules = [['c','\\/\\*[\\s\\S]*?\\*\\/'],['s',HL_STR],['num','\\b\\d+(?:\\.\\d+)?(?:px|rem|em|%|vh|vw|s|ms|fr)?\\b'],['a','[.#][\\w-]+'],['f','\\b[a-z-]+(?=\\s*:)'],['k','@media|@import|@keyframes|@font-face|!important'],['p','[{}()]']];
    else if (lang === 'JSON') rules = [['a','"[^"\\n]*"(?=\\s*:)'],['s','"[^"\\n]*"'],['num','\\b-?\\d+(?:\\.\\d+)?\\b'],['k','\\btrue\\b|\\bfalse\\b|\\bnull\\b'],['p','[\\[\\]{}]']];
    else {
      var K = HL_KW[lang] || HL_KW._default;
      rules = [['c',K.com],['s',HL_STR],['num',HL_NUM],['k',K.ctl],['k',K.kw],['f',HL_FN],['p',HL_BR]];
      if (lang === 'SQL') flags = 'gi';
    }
    var re = new RegExp(rules.map(function (r) { return '(' + r[1] + ')'; }).join('|'), flags);
    return (HL_CACHE[lang] = { re: re, rules: rules });
  }
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  function hl(text, lang) {
    var R = hlRules(lang || '');
    var out = '', last = 0, m;
    R.re.lastIndex = 0;
    while ((m = R.re.exec(text))) {
      if (!m[0]) { R.re.lastIndex++; continue; }
      out += esc(text.slice(last, m.index));
      var cls = 'plain';
      for (var i = 0; i < R.rules.length; i++) { if (m[i + 1] !== undefined) { cls = R.rules[i][0]; break; } }
      out += '<span class="' + cls + '">' + esc(m[0]) + '</span>';
      last = m.index + m[0].length;
    }
    return out + esc(text.slice(last));
  }

  /* ---------------- المؤشر ---------------- */
  function caretOffset(el) {
    var sel = window.getSelection();
    if (!sel || !sel.rangeCount) return null;
    var r = sel.getRangeAt(0);
    if (!el.contains(r.startContainer)) return null;
    var pre = document.createRange();
    pre.selectNodeContents(el); pre.setEnd(r.startContainer, r.startOffset);
    return pre.toString().length;
  }
  function setCaretOffset(el, off) {
    var w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    var n, pos = 0;
    while ((n = w.nextNode())) {
      if (off <= pos + n.nodeValue.length) {
        var r = document.createRange();
        r.setStart(n, off - pos); r.collapse(true);
        var s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
        return;
      }
      pos += n.nodeValue.length;
    }
  }
  function placeAtEnd(el) {
    var r = document.createRange();
    r.selectNodeContents(el); r.collapse(false);
    var s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
  }

  /* ---------------- رسم البلوك ---------------- */
  function paintGutter(block, text) {
    var g = block.querySelector('.codegutter');
    if (!g) return;
    var n = Math.max(1, text.split('\n').length);
    if (g.dataset.n === String(n)) return;
    g.dataset.n = String(n);
    var lines = [];
    for (var i = 1; i <= n; i++) lines.push(i);
    g.textContent = lines.join('\n');
  }
  function render(area) {
    var text = area.textContent.replace(/\u200b/g, '');
    var lang = detectLang(text);
    var off = caretOffset(area);
    area.innerHTML = hl(text, lang) + (/\n$/.test(text) ? '\u200b' : '');
    if (off !== null) setCaretOffset(area, off);
    var block = area.closest ? area.closest('.code') : null;
    if (block) {
      var lab = block.querySelector('.lang');
      if (lab) lab.textContent = langLabel(lang, text);
      paintGutter(block, text);
    }
  }
  function renderAll() {
    [].forEach.call(paper.querySelectorAll('.code .codearea'), function (area) {
      if (!area.dataset.wired) wire(area);
      render(area);
    });
  }

  function wire(area) {
    area.dataset.wired = '1';
    area.addEventListener('input', function (e) {
      if (e.isComposing) return;
      render(area);
      if (window.__edSave) window.__edSave();
    });
    area.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); typeInto(area, '\n'); }
      else if (e.key === 'Tab') { e.preventDefault(); typeInto(area, '  '); }
    });
    area.addEventListener('paste', function (e) {
      e.preventDefault();
      var dt = e.clipboardData || window.clipboardData;
      typeInto(area, dt ? dt.getData('text/plain') : '');
    });
  }
  function typeInto(area, text) {
    var sel = window.getSelection();
    if (!sel || !sel.rangeCount) return;
    var r = sel.getRangeAt(0);
    if (!area.contains(r.startContainer)) return;
    r.deleteContents();
    var node = document.createTextNode(text);
    r.insertNode(node);
    r.setStartAfter(node); r.collapse(true);
    sel.removeAllRanges(); sel.addRange(r);
    render(area);
    if (window.__edSave) window.__edSave();
  }

  /* ---------------- الإدراج ---------------- */
  function topBlockOf(node) {
    var n = node;
    while (n && n.parentNode !== paper) n = n.parentNode;
    return n;
  }
  function insertTop(el) {
    var sel = window.getSelection();
    var ref = null;
    if (sel && sel.rangeCount) {
      var r = sel.getRangeAt(0);
      if (paper.contains(r.startContainer)) {
        var node = r.startContainer;
        if (node === paper) node = paper.childNodes[Math.min(r.startOffset, paper.childNodes.length - 1)] || null;
        ref = node ? topBlockOf(node) : null;
      }
    }
    if (ref && ref.parentNode === paper) {
      if (/^(P|DIV)$/.test(ref.tagName) && !ref.textContent.trim() && !ref.querySelector('img,table,.code')) {
        ref.parentNode.replaceChild(el, ref);
      } else {
        ref.parentNode.insertBefore(el, ref.nextSibling);
      }
    } else {
      paper.appendChild(el);
    }
    var nx = el.nextElementSibling;
    if (!nx || !/^(P|DIV)$/.test(nx.tagName)) {
      var p = document.createElement('p');
      p.innerHTML = '<br>';
      el.parentNode.insertBefore(p, el.nextSibling);
      nx = p;
    }
    return nx;
  }
  function makeCodeBlock() {
    var block = document.createElement('div');
    block.className = 'code';
    block.contentEditable = 'false';
    block.innerHTML =
      '<div class="codeh"><span class="lang">code</span>' +
      '<button class="copy" type="button" tabindex="-1">' +
      '<svg viewBox="0 0 24 24" fill="none"><rect x="8.4" y="8.4" width="11.2" height="11.2" rx="2" stroke="currentColor" stroke-width="1.7"/>' +
      '<path d="M15.6 8.4V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7.6a2 2 0 0 0 2 2h2.4" stroke="currentColor" stroke-width="1.7"/></svg>' +
      'Copy</button></div>' +
      '<div class="codebody"><pre class="codegutter" aria-hidden="true"></pre>' +
      '<code class="codearea" contenteditable="true" spellcheck="false" dir="ltr" data-ph="// write code here"></code></div>';
    return block;
  }
  function insertCode() {
    var block = makeCodeBlock();
    var area = block.querySelector('.codearea');
    insertTop(block);
    wire(area);
    render(area);
    /* التركيز بعد ما يخلص التركيز اللي بيتعاد للورقة من زرار التولبار */
    setTimeout(function () {
      area.focus({ preventScroll: true });
      placeAtEnd(area);
    }, 40);
    if (window.__edSave) window.__edSave();
  }

  /* ---------------- النسخ ---------------- */
  paper.addEventListener('click', function (e) {
    var cp = e.target.closest && e.target.closest('.code .copy');
    if (!cp) return;
    e.preventDefault();
    var block = cp.closest('.code');
    var area = block && block.querySelector('.codearea');
    var txt = area ? area.textContent : '';
    function ok() {
      cp.classList.add('done');
      var old = cp.lastChild;
      setTimeout(function () { cp.classList.remove('done'); }, 1400);
    }
    try {
      navigator.clipboard.writeText(txt).then(ok, ok);
    } catch (err) { ok(); }
  });

  /* ---------------- مسح بلوك الكود ----------------
     مفيش زرار شيل في التصميم، فالمخرج الطبيعي: Backspace في أول السطر اللي بعده،
     أو Delete في آخر السطر اللي قبله. */
  function caretEdge(edge) {
    var sel = window.getSelection();
    if (!sel || !sel.rangeCount) return null;
    var r = sel.getRangeAt(0);
    if (!r.collapsed) return null;
    var node = r.startContainer;
    if (!paper.contains(node)) return null;
    var top = topBlockOf(node);
    if (!top || (top.classList && top.classList.contains('code'))) return null;
    var pre = document.createRange();
    pre.selectNodeContents(top); pre.setEnd(node, r.startOffset);
    var post = document.createRange();
    post.selectNodeContents(top); post.setStart(node, r.startOffset);
    var before = pre.toString().replace(/\u200b/g, '');
    var after = post.toString().replace(/\u200b/g, '');
    if (edge === 'start' && !before.length) return top;
    if (edge === 'end' && !after.length) return top;
    return null;
  }
  paper.addEventListener('keydown', function (e) {
    if (e.key !== 'Backspace' && e.key !== 'Delete') return;
    if (e.key === 'Backspace') {
      var top = caretEdge('start');
      if (!top) return;
      var prev = top.previousElementSibling;
      if (prev && prev.classList && prev.classList.contains('code')) {
        e.preventDefault(); prev.remove();
        if (window.__edSave) window.__edSave();
      }
    } else {
      var top2 = caretEdge('end');
      if (!top2) return;
      var next = top2.nextElementSibling;
      if (next && next.classList && next.classList.contains('code')) {
        e.preventDefault(); next.remove();
        if (window.__edSave) window.__edSave();
      }
    }
  });

  var btn = document.getElementById('tbCode');
  if (btn) btn.addEventListener('mousedown', function (e) {
    e.preventDefault();
    insertCode();
    var pop = document.getElementById('popMore');
    if (pop) pop.hidden = true;
  });

  renderAll();
  /* النوتة بتتحمّل بعدين؟ نعيد التلوين لو الورقة اتغيّرت من برّه */
  window.__edRenderCode = renderAll;
})();
