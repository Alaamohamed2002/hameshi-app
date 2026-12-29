/* هامشي — بلوك الكود: إدراج، تلوين، أرقام أسطر، اسم اللغة من الكود نفسه، ونسخ.
   نفس فكرة النسخة القديمة: كشف لغة بقواعد بسيطة وتلوين محلي بدون أي مكتبة خارجية. */
(function () {
  'use strict';
  var paper = document.getElementById('paper');
  if (!paper) return;

  /* ---------------- كشف اللغة من الكود ---------------- */
  var LANG_RULES = [
    ['JSON', [/^\s*[\[{][\s\S]*[\]}]\s*$/, /"\s*:\s*("|\d|true|false|null|\[|\{)/]],
    ['C++', [/^\s*#include\s*[<"]/m, /\busing\s+namespace\s+\w+\s*;/, /\bstd::/, /\b(cout|cin|cerr|endl)\b/, /\btemplate\s*</, /\b(vector|string|map|set|pair)\s*</, /\bclass\s+\w+\s*(:|\{)/, /\b(public|private|protected)\s*:/]],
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
  var JSX_RULES = [/<\/[A-Za-z][\w.:-]*\s*>/, /<[A-Za-z][\w.:-]*\s+[\w-]+\s*=/, /\breturn\s*\(?\s*</, /\bclassName\s*=/, /\buse(State|Effect|Ref|Memo|Context)\s*\(/, /<[A-Z][\w]*\s*\/?>/];
  function jsxScore(t) {
    var n = 0;
    JSX_RULES.forEach(function (re) { if (re.test(t)) n++; });
    return n;
  }
  /* طبقة قاطعة: علامة واحدة واضحة في الكود بتكفي لتحديد اللغة.
     القواعد اللي تحت (اللي بتعدّ علامات) بتفضل للكود اللي مالوش علامة واحدة مميزة. */
  var STRONG_LANG = [
    ['JSON', [/^\s*[\[{][\s\S]*[\]}]\s*$/, /"\s*:\s*/]],
    ['HTML', [/<!DOCTYPE|<html[\s>]|<\/(div|span|p|body|head|ul|li|table|section|h[1-6]|a|button|form)>|<div\s+[^>]*class=/i]],
    ['CSS', [/(^|\n)\s*[.#][\w-]+[^{}\n]*\{[^}]*:[^}]*\}|@media[^{]*\{|@keyframes\s|(^|\n)\s*(?:[.#][\w-]+|[a-z][a-z0-9]*)\s*\{[^}\n]*:/]],
    ['Python', [/(^|\n)\s*(def|class)\s+\w+[^\n]*:\s*($|\n)|(^|\n)\s*(import|from)\s+[A-Za-z_][\w.]*(\s+import\s|$)|(^|\n)\s*print\(|__init__\s*\(|\bself\.\w+|(^|\n)\s*(if|elif|for|while|try|except|with)\b[^\n]*:\s*($|\n)|(^|\n)\s*(def|class)\s+[A-Za-z_]\w*/]],
    ['Ruby', [/(^|\n)\s*def\s+\w+[\s\S]*?(^|\n)\s*end\b|\bputs\s+['"]|\brequire\s+['"][\w\/]+['"]/]],
    ['TypeScript', [/\b(interface|type)\s+\w+\s*[={<]|:\s*(string|number|boolean|any|void)\b|\breadonly\s+\w+|\benum\s+\w+/]],
    ['JavaScript', [/\b(const|let|var)\s+\w+\s*=|=>|console\.(log|error|warn)\(|\bfunction\b\s*\w*\s*\(|\bdocument\.|\bwindow\.|\brequire\(|\bmodule\.exports|\bexport\s+(default|const|function)/]],
    ['C#', [/\busing\s+System\b|\bConsole\.(Write|WriteLine)\b|\bnamespace\s+\w+\s*\{|\bpublic\s+(class|void|static)\b/]],
    ['C++', [/#include\s*<[\w.\/]+>/, /\bstd::|\busing\s+namespace\b|\b(cout|cin)\s*<</]],
    ['C', [/\bprintf\s*\(|\bint\s+main\s*\(|#include\s*<[\w.]+\.h>/]],
    ['Java', [/\bpublic\s+static\s+void\s+main\b|\bSystem\.out\.print|\bpublic\s+(class|interface)\s+\w+|\bimport\s+java\./]],
    ['Go', [/(^|\n)\s*package\s+\w+/, /\bfunc\s+\w+\s*\([^)]*\)\s*\w*\s*\{|\bfmt\.(Print|Printf|Println)|:=/]],
    ['Rust', [/\bfn\s+\w+\s*\(|\blet\s+mut\s+\w+|\bprintln!\s*\(|\buse\s+std::|\bimpl\s+\w+/]],
    ['PHP', [/<\?php|\$\w+\s*->|\bfunction\s+\w+\s*\(\s*\$/]],
    ['Kotlin', [/\bfun\s+\w+\s*\(|\bval\s+\w+\s*[:=]|\bimport\s+kotlin/]],
    ['Swift', [/\bfunc\s+\w+\s*\(|\bimport\s+(UIKit|SwiftUI|Foundation)\b|\bguard\s+let\b/]],
    ['Dart', [/\bvoid\s+main\s*\(\s*\)|\b(StatelessWidget|StatefulWidget|setState)\b/]],
    ['Lua', [/\blocal\s+\w+\s*=|\bfunction\s+\w*\s*\([^)]*\)[\s\S]*?\bend\b/]],
    ['SQL', [/\b(SELECT\s+[\s\S]*?\bFROM|INSERT\s+INTO|CREATE\s+TABLE|ALTER\s+TABLE|UPDATE\s+\w+\s+SET|DELETE\s+FROM)\b/i]],
    ['Bash', [/(^|\n)\s*#!\/(usr\/bin\/env\s+)?(ba|z|da)?sh|(^|\n)\s*(sudo|apt-get|apt|pip3?|npm|yarn|git|chmod|mkdir|curl|docker|brew)\s+[\w.\/-]+/]]
  ];
  function strongLang(t) {
    for (var i = 0; i < STRONG_LANG.length; i++) {
      var ok = true;
      STRONG_LANG[i][1].forEach(function (re) { if (!re.test(t)) ok = false; });
      if (ok) return STRONG_LANG[i][0];
    }
    return '';
  }
  function detectLang(src) {
    var t = String(src || '').replace(/\u200b/g, '').trim();
    if (!t) return '';
    /* JSX/TSX الأول: لو فيه تاجات ومكوّنات يبقى رياكت مش جافاسكريبت عادي */
    if (jsxScore(t) >= 2) {
      if (/\b(interface|type)\s+\w+|:\s*(string|number|boolean|any)\b/.test(t)) return 'TSX';
      return 'React (JSX)';
    }
    var strong = strongLang(t);
    if (strong) return strong;
    var best = '', bestScore = 0, second = 0;
    LANG_RULES.forEach(function (pair) {
      var score = 0;
      pair[1].forEach(function (re) { if (re.test(t)) score++; });
      if (score > bestScore) { second = bestScore; bestScore = score; best = pair[0]; }
      else if (score > second) second = score;
    });
    /* مش بنخمّن: لازم دليل كفاية وأفضل من التاني بوضوح، وإلا نرجع Plain text */
    if (!best) return '';
    if (bestScore < 2) return '';
    if (bestScore === second && bestScore < 4) return '';
    return best;
  }
  /* الاسم اللي بيتكتب في هيدر البلوك */
  function langLabel(lang, text) {
    var t = String(text || '');
    if (!lang) return 'Plain text';
    if (lang === 'JavaScript' && /<[A-Za-z][\w.:-]*(\s|\/?>)/.test(t)) return 'JavaScript · JSX';
    if (lang === 'TypeScript' && /<[A-Za-z][\w.:-]*(\s|\/?>)/.test(t)) return 'TypeScript · TSX';
    return lang;
  }

  /* لصق كود واضح في النوتة: يبقى بلوك كود بلغته بدل سطور عادية.
     الشرط متحفظ عن قصد: عربي، أو كلام عادي، أو سطر واحد بسيط ميبقاش كود. */
  function looksLikeCode(text) {
    var t = String(text || '');
    if (t.length > 6000) return '';
    if (/[\u0600-\u06FF]/.test(t)) return '';
    var lines = t.replace(/\n+$/, '').split('\n');
    if (lines.length < 3) return '';
    var marks = 0;
    if (/[;{}]/.test(t)) marks++;
    if (/=>|\bfunction\b|\bdef\b|\bclass\b|\breturn\b/.test(t)) marks++;
    if (/\w\s*=\s*[^=\n]/.test(t)) marks++;
    if (/\n {2,}\S/.test(t)) marks++;
    if (/\/\/|#|\/\*/.test(t)) marks++;
    if (/\([^)\n]*\)/.test(t)) marks++;
    if (marks < 2) return '';
    return detectLang(t) || '';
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
    'C++':      { com:HL_C, kw:'include|using|namespace|std|cout|cin|cerr|endl|int|char|float|double|void|long|short|unsigned|signed|bool|string|vector|map|set|pair|struct|class|public|private|protected|const|static|inline|virtual|template|typename|auto|new|delete|nullptr|true|false|return', ctl:'if|else|for|while|switch|case|default|break|continue|return|do|try|catch|throw|using' },
    'React (JSX)': { com:HL_C, kw:'const|let|var|function|class|new|this|true|false|null|undefined|import|export|default|from|return|props|state', ctl:'if|else|for|while|switch|case|break|continue|try|catch|finally|throw|async|await' },
    'TSX':      { com:HL_C, kw:'const|let|var|function|class|interface|type|enum|new|this|import|export|default|from|return|props|string|number|boolean|any|void', ctl:'if|else|for|while|switch|case|break|continue|try|catch|finally|throw|async|await' },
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
    else if (lang === 'React (JSX)' || lang === 'TSX') {
      var KJ = HL_KW[lang];
      rules = [['c',KJ.com],['s',HL_STR],
               ['k','<\\/?[A-Za-z][\\w.:-]*'],
               ['f','\\b[A-Za-z_$][\\w$]*(?=\\s*=)'],
               ['num',HL_NUM],['k',KJ.ctl],['k',KJ.kw],['f',HL_FN],['p',HL_BR]];
    }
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
  /* التلوين من highlight.js محمّل مع الموقع نفسه، مش من CDN */
  var HLJS_LANG = { 'HTML': 'xml', 'CSS': 'css', 'JavaScript': 'javascript', 'Python': 'python', 'JSON': 'json',
    'C++': 'cpp', 'C': 'c', 'Java': 'java', 'TypeScript': 'typescript', 'SQL': 'sql', 'Bash': 'bash',
    'C#': 'csharp', 'Go': 'go', 'Rust': 'rust', 'PHP': 'php', 'Ruby': 'ruby', 'Lua': 'lua',
    'Kotlin': 'kotlin', 'Swift': 'swift', 'Dart': 'dart', 'React (JSX)': 'javascript', 'TSX': 'typescript',
    'Plain text': '' };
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
    'C++':      { com:HL_C, kw:'include|using|namespace|std|cout|cin|cerr|endl|int|char|float|double|void|long|short|unsigned|signed|bool|string|vector|map|set|pair|struct|class|public|private|protected|const|static|inline|virtual|template|typename|auto|new|delete|nullptr|true|false|return', ctl:'if|else|for|while|switch|case|default|break|continue|return|do|try|catch|throw|using' },
    'React (JSX)': { com:HL_C, kw:'const|let|var|function|class|new|this|true|false|null|undefined|import|export|default|from|return|props|state', ctl:'if|else|for|while|switch|case|break|continue|try|catch|finally|throw|async|await' },
    'TSX':      { com:HL_C, kw:'const|let|var|function|class|interface|type|enum|new|this|import|export|default|from|return|props|string|number|boolean|any|void', ctl:'if|else|for|while|switch|case|break|continue|try|catch|finally|throw|async|await' },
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
    else if (lang === 'React (JSX)' || lang === 'TSX') {
      var KJ = HL_KW[lang];
      rules = [['c',KJ.com],['s',HL_STR],
               ['k','<\\/?[A-Za-z][\\w.:-]*'],
               ['f','\\b[A-Za-z_$][\\w$]*(?=\\s*=)'],
               ['num',HL_NUM],['k',KJ.ctl],['k',KJ.kw],['f',HL_FN],['p',HL_BR]];
    }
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
  /* التلوين من highlight.js محمّل مع الموقع نفسه، مش من CDN */
  var HLJS_LANG = { 'HTML': 'xml', 'CSS': 'css', 'JavaScript': 'javascript', 'Python': 'python', 'JSON': 'json',
    'C++': 'cpp', 'C': 'c', 'Java': 'java', 'TypeScript': 'typescript', 'SQL': 'sql', 'Bash': 'bash',
    'C#': 'csharp', 'Go': 'go', 'Rust': 'rust', 'PHP': 'php', 'Ruby': 'ruby', 'Lua': 'lua',
    'Kotlin': 'kotlin', 'Swift': 'swift', 'Dart': 'dart', 'React (JSX)': 'javascript', 'TSX': 'typescript',
    'Plain text': '' };
  /* الاتجاه العكسي: highlight.js بيرجّع اسم لغته، وإحنا عايزين الاسم اللي بيكتب في الهيدر */
  var AUTO_MAP = { xml: 'HTML', css: 'CSS', javascript: 'JavaScript', typescript: 'TypeScript',
    python: 'Python', json: 'JSON', cpp: 'C++', c: 'C', java: 'Java', sql: 'SQL', bash: 'Bash', shell: 'Bash',
    csharp: 'C#', go: 'Go', rust: 'Rust', php: 'PHP', ruby: 'Ruby', lua: 'Lua', kotlin: 'Kotlin',
    swift: 'Swift', dart: 'Dart' };
  var AUTO_CANDIDATES = ['xml', 'css', 'javascript', 'typescript', 'python', 'json', 'cpp', 'c', 'java',
    'sql', 'bash', 'csharp', 'go', 'rust', 'php', 'ruby', 'lua', 'kotlin', 'swift', 'dart'];
  function hl(text, lang) {
    var key = HLJS_LANG[lang];
    if (key && window.hljs && window.hljs.getLanguage && window.hljs.getLanguage(key)) {
      try { return window.hljs.highlight(String(text), { language: key, ignoreIllegals: true }).value; } catch (e) {}
    }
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
  function langFor(host, text) {
    var ex = (host && host.dataset.lang) ? host.dataset.lang : '';
    return ex || detectLang(text);
  }
  function render(area) {
    var text = area.textContent.replace(/\u200b/g, '');
    var host = area.closest ? area.closest('.code') : null;
    var lang = langFor(host, text);
    var off = caretOffset(area);
    area.innerHTML = hl(text, lang) + (/\n$/.test(text) ? '\u200b' : '');
    if (off !== null) setCaretOffset(area, off);
    var block = area.closest ? area.closest('.code') : null;
    if (block) {
      var lab = block.querySelector('.lang');
      if (lab) lab.textContent = T(langLabel(lang, text));
      paintGutter(block, text);
    }
  }
  /* بلوكات الكود القديمة (pre.code + .code__bar) بنحوّلها للشكل الجديد عشان تتلوّن وتتكشف لغتها.
     من غير كده أي نوتة قديمة فيها كود بتفضل نص أبيض ومفيش لغة. */
  function migrateBlock(block) {
    if (!block || !block.parentNode) return null;
    if (block.dataset && block.dataset.migrated) return block;
    var hasNew = !!block.querySelector('.codearea');
    if (hasNew) return block;
    var oldCode = block.querySelector('code');
    var isOld = (block.tagName === 'PRE') || !!block.querySelector('.code__bar') || !!oldCode;
    if (!isOld) return block;
    var text = ((oldCode || block).textContent || '').replace(/\u200b/g, '');
    var nameEl = block.querySelector('.code__name');
    var nameTxt = nameEl ? nameEl.textContent.replace(/\s+/g, ' ').trim() : '';
    var fresh = makeCodeBlock();
    var picked = '';
    if (nameTxt && nameTxt !== 'code' && nameTxt !== 'plain text') {
      for (var i = 0; i < LANGS.length; i++) {
        if (String(LANGS[i]).toLowerCase() === nameTxt.toLowerCase()) { picked = LANGS[i]; break; }
      }
      if (picked === T('Auto detect')) picked = '';
    }
    fresh.dataset.lang = picked || '';
    fresh.dataset.migrated = '1';
    var ar = fresh.querySelector('.codearea');
    ar.textContent = text;
    block.parentNode.replaceChild(fresh, block);
    return fresh;
  }
  function ensureHeader(block) {
    var head = block.querySelector('.codeh');
    if (!head) return;
    if (!head.querySelector('.cdot')) {
      var d = document.createElement('button');
      d.type = 'button'; d.className = 'cdot'; d.tabIndex = -1;
      d.setAttribute('aria-label', 'Code options'); d.title = 'Code options';
      d.innerHTML = '<i></i><i></i><i></i>';
      head.insertBefore(d, head.firstChild);
    }
    if (!head.querySelector('.lang')) {
      var l = document.createElement('span'); l.className = 'lang'; l.textContent = 'Plain text';
      head.appendChild(l);
    }
    if (!head.querySelector('.copy')) {
      var c = document.createElement('button');
      c.type = 'button'; c.className = 'copy'; c.tabIndex = -1; c.textContent = T('Copy');
      head.appendChild(c);
    }
    if (!head.querySelector('.cmore')) {
      var m = document.createElement('button');
      m.type = 'button'; m.className = 'cmore'; m.tabIndex = -1;
      m.setAttribute('aria-label', 'Code options'); m.title = 'Code options'; m.textContent = '···';
      head.appendChild(m);
    }
  }
  function renderAll() {
    [].forEach.call(paper.querySelectorAll('.code'), function (block) {
      var b = migrateBlock(block) || block;
      ensureHeader(b);
      var area = b.querySelector('.codearea');
      if (!area) return;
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
      e.stopPropagation();
      var txt = plainText(e.clipboardData || window.clipboardData);
      if (!txt) return;
      typeInto(area, txt);
    });
  }
  function plainText(dt) {
    if (!dt) return '';
    var t = '';
    try { t = dt.getData('text/plain') || ''; } catch (e) { t = ''; }
    if (!t) { try { t = dt.getData('text') || ''; } catch (e2) {} }
    return String(t).replace(/\r\n?/g, '\n');
  }
  /* لصق الكود في النوتة نفسها: كل سطر في سطر، والمسافات زي ما هي */
  document.addEventListener('paste', function (e) {
    var tgt = e.target;
    if (!tgt || tgt.nodeType !== 1 || !paper.contains(tgt)) return;
    if (tgt.closest && tgt.closest('.codearea')) return;      /* بلوك الكود له هاندلر لوحده */
    var txt = plainText(e.clipboardData || window.clipboardData);
    if (!txt || txt.indexOf('\n') < 0) return;               /* سطر واحد: اللصق العادي */
    e.preventDefault();
    e.stopPropagation();
    var code = tgt.closest ? tgt.closest('.code') : null;
    if (code) {
      var ar = code.querySelector('.codearea');
      if (ar) { placeAtEnd(ar); typeInto(ar, txt); return; }
    }
    /* كود واضح اتلزق في النوتة: يبقى بلوك كود بلغته بدل سطور عادية */
    var guess = looksLikeCode(txt);
    if (guess) { insertCodeBlock(txt.replace(/\n+$/, ''), guess); return; }
    var lines = txt.replace(/\n+$/, '').split('\n');
    var html = lines.map(function (l) {
      return '<div><span style="white-space:pre-wrap">' + esc(l) + '</span></div>';
    }).join('') + '<div><br></div>';
    /* لو فيه كلام قبل مكان اللصق في نفس السطر، الكود يبدأ من سطر جديد */
    try {
      var sl = window.getSelection();
      if (sl && sl.rangeCount) {
        var rr = sl.getRangeAt(0);
        var hostEl = rr.startContainer.nodeType === 1 ? rr.startContainer : rr.startContainer.parentElement;
        var blkEl = hostEl && hostEl.closest ? hostEl.closest('p,div,h1,h2,h3,li,blockquote') : null;
        if (blkEl && blkEl !== paper) {
          var before = document.createRange();
          before.selectNodeContents(blkEl);
          before.setEnd(rr.startContainer, rr.startOffset);
          if (before.toString().trim()) html = '<div><br></div>' + html;
        }
      }
    } catch (e3) {}
    try { document.execCommand('insertHTML', false, html); } catch (err) {}
    if (window.__edSave) window.__edSave();
  }, true);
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
    block.dataset.lang = '';
    block.contentEditable = 'false';
    block.innerHTML =
      '<div class="codeh">' +
      '<button class="cdot" type="button" tabindex="-1" aria-label="Code options" title="Code options">' +
      '<i></i><i></i><i></i></button>' +
      '<span class="lang">code</span>' +
      '<button class="copy" type="button" tabindex="-1">' +
      '<svg viewBox="0 0 24 24" fill="none"><rect x="8.4" y="8.4" width="11.2" height="11.2" rx="2" stroke="currentColor" stroke-width="1.7"/>' +
      '<path d="M15.6 8.4V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7.6a2 2 0 0 0 2 2h2.4" stroke="currentColor" stroke-width="1.7"/></svg>' +
      T('Copy') + '</button>' +
      '<button class="cmore" type="button" tabindex="-1" aria-label="Code options" title="Code options">···</button></div>' +
      '<div class="codebody"><pre class="codegutter" aria-hidden="true"></pre>' +
      '<code class="codearea" contenteditable="true" spellcheck="false" dir="ltr" data-ph="// write code here"></code></div>';
    return block;
  }
  /* ---------- قائمة «···» جوه البلوك: اللغة والحذف ---------- */
  var LANGS = [T('Auto detect'), 'HTML', 'CSS', 'JavaScript', 'TypeScript', 'React (JSX)', 'TSX', 'Python', 'C++', 'C', 'Java', 'JSON', 'SQL', 'Bash', 'Plain text'];
  var menu = document.createElement('div');
  menu.className = 'cmenu';
  menu.hidden = true;
  document.body.appendChild(menu);
  function openMenu(btn, block){
    menu.innerHTML = LANGS.map(function (l) {
      return '<button type="button" data-l="' + l + '"' + (block.dataset.lang === l ? ' class="on"' : '') + '>' + T(l) + '</button>';
    }).join('') + '<button type="button" data-del="1" class="cdel">' + T('Delete block') + '</button>';
    menu.hidden = false;
    menu._block = block;
    menu.style.maxHeight = '';
    menu.style.overflowY = '';
    var r = btn.getBoundingClientRect();
    var w = menu.offsetWidth;
    var vh = window.innerHeight || 800;
    var h = menu.offsetHeight;
    if (h > vh - 24) { menu.style.maxHeight = (vh - 24) + 'px'; menu.style.overflowY = 'auto'; h = vh - 24; }
    var top = r.bottom + 6;
    if (top + h > vh - 8) top = Math.max(8, vh - h - 8);
    if (top < 8) top = 8;
    menu.style.left = Math.round(Math.max(8, Math.min(window.innerWidth - w - 8, r.right - w))) + 'px';
    menu.style.top = Math.round(top) + 'px';
  }
  /* زرار «···» والنقط التلاتة التانيين بيفتحوا نفس القايمة.
     بنمسك pointerdown (بيشتغل باللمس وبالماوس) قبل أي هاندلر تاني، عشان المحرر ما يبلعش الضغطة. */
  var lastOpen = 0;
  function openFrom(target) {
    var btn = target && target.closest ? target.closest('.cmore, .cdot') : null;
    if (!btn) return false;
    var block = btn.closest('.code');
    if (!block) return false;
    lastOpen = Date.now();
    openMenu(btn, block);
    return true;
  }
  document.addEventListener('pointerdown', function (e) {
    if (openFrom(e.target)) { e.preventDefault(); e.stopPropagation(); }
  }, true);
  document.addEventListener('touchstart', function (e) {
    if (openFrom(e.target)) { e.preventDefault(); e.stopPropagation(); }
  }, { capture: true, passive: false });
  document.addEventListener('click', function (e) {
    if (Date.now() - lastOpen < 600) {
      /* الضغطة اللي فتحت القايمة ما تقفلهاش */
      if (e.target.closest && (e.target.closest('.cmore') || e.target.closest('.cdot'))) { e.preventDefault(); e.stopPropagation(); return; }
    }
    if (openFrom(e.target)) { e.preventDefault(); e.stopPropagation(); return; }
    if (!menu.hidden && !(e.target.closest && e.target.closest('.cmenu'))) menu.hidden = true;
  });
  function menuPick(e) {
    var b = e.target.closest ? e.target.closest('button') : null;
    if (!b) return;
    var block = menu._block;
    if (!block) { menu.hidden = true; return; }
    if (b.dataset.del){ block.remove(); menu.hidden = true; if (window.__edSave) window.__edSave(); return; }
    if (b.dataset.l){
      block.dataset.lang = (b.dataset.l === T('Auto detect')) ? '' : b.dataset.l;
      var area = block.querySelector('.codearea');
      if (area) render(area);
      menu.hidden = true;
      if (window.__edSave) window.__edSave();
    }
  }
  menu.addEventListener('pointerdown', function (e) {
    if (e.target.closest && e.target.closest('button')) { e.preventDefault(); e.stopPropagation(); menuPick(e); }
  }, true);
  menu.addEventListener('click', function (e) {
    e.stopPropagation();
    menuPick(e);
  });

  function insertCodeBlock(text, lang) {
    var block = makeCodeBlock();
    if (lang) block.dataset.lang = lang;
    var area = block.querySelector('.codearea');
    if (text) area.textContent = text;
    insertTop(block);
    wire(area);
    render(area);
    if (window.__edSave) window.__edSave();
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
  var lastCopy = 0;
  function doCopy(cp) {
    lastCopy = Date.now();
    var block = cp.closest('.code');
    var area = block && block.querySelector('.codearea');
    var txt = area ? area.textContent : '';
    function ok() { cp.classList.add('done'); setTimeout(function () { cp.classList.remove('done'); }, 1400); }
    try { navigator.clipboard.writeText(txt).then(ok, ok); } catch (err) { ok(); }
  }
  document.addEventListener('pointerdown', function (e) {
    var cp = e.target.closest ? e.target.closest('.code .copy') : null;
    if (!cp) return;
    e.preventDefault(); e.stopPropagation();
    doCopy(cp);
  }, true);
  paper.addEventListener('click', function (e) {
    var cp = e.target.closest && e.target.closest('.code .copy');
    if (!cp) return;
    e.preventDefault();
    if (Date.now() - lastCopy < 600) return;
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
  /* زرار الكود في الشريط نفسه (مش مستخبي في ···) — على الموبايل الشريط بيتسحب،
     فالزرار ده أول حاجة تشوفها الإيد. */
  var btnTop = document.getElementById('tbCodeTop');
  if (btnTop) btnTop.addEventListener('mousedown', function (e) {
    e.preventDefault();
    insertCode();
  });

  renderAll();
  /* النوتة بتتحمّل بعدين؟ نعيد التلوين لو الورقة اتغيّرت من برّه */
  window.__edRenderCode = renderAll;
  /* أول ما الصفحة تفتح: نلوّن كل بلوكات الكود المحفوظة */
  renderAll();
  window.addEventListener('load', function () { renderAll(); });
  setTimeout(renderAll, 400);
})();
