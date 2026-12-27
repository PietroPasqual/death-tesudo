// Aplica o tema salvo antes do CSS (RNF-03). Espelho gravado por features/theming/apply.ts.
(function () {
  try {
    var t = JSON.parse(localStorage.getItem('hub-boot') || 'null');
    if (!t) return;
    var el = document.documentElement;
    for (var k in t.data) el.dataset[k] = t.data[k];
    for (var v in t.vars) el.style.setProperty(v, t.vars[v]);
  } catch (e) {}
})();
