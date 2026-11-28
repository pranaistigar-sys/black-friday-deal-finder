/* DealHound — rendering, search, filters, sort and the deal detail view.
   Data lives in deals.js as window.DEALS. No network: everything is local. */
(function () {
  'use strict';

  var DEALS = window.DEALS || [];
  var VERDICT_LABEL = {
    'true-low': 'True low',
    'strong': 'Strong price',
    'routine': 'Routine sale',
    'watch': 'Check first'
  };
  var VERDICT_RANK = { 'true-low': 0, 'strong': 1, 'watch': 2, 'routine': 3 };

  var grid = document.getElementById('grid');
  var empty = document.getElementById('empty');
  var count = document.getElementById('count');
  var listView = document.getElementById('list-view');
  var detailView = document.getElementById('detail-view');
  var qInput = document.getElementById('q');
  var storeSel = document.getElementById('store');
  var minOffSel = document.getElementById('minoff');
  var sortSel = document.getElementById('sort');
  var catsBox = document.getElementById('cats');

  var state = { q: '', cat: 'All', store: '', minOff: 0, sort: 'verdict' };

  function money(n) {
    return '$' + n.toLocaleString('en-US', { minimumFractionDigits: (n % 1 === 0 ? 0 : 2), maximumFractionDigits: 2 });
  }
  function pctOff(d) { return Math.round((1 - d.sale / d.usual) * 100); }
  function saved(d) { return d.usual - d.sale; }
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function stats() {
    var stores = {};
    var cats = {};
    var best = 0;
    var lows = 0;
    DEALS.forEach(function (d) {
      stores[d.store] = 1;
      cats[d.category] = 1;
      if (pctOff(d) > best) best = pctOff(d);
      if (d.verdict === 'true-low') lows++;
    });
    document.getElementById('stat-deals').textContent = DEALS.length;
    document.getElementById('stat-stores').textContent = Object.keys(stores).length;
    document.getElementById('stat-cats').textContent = Object.keys(cats).length;
    document.getElementById('stat-best').textContent = best + '%';
    document.getElementById('stat-lows').textContent = lows;
  }

  function buildControls() {
    var stores = [];
    DEALS.forEach(function (d) { if (stores.indexOf(d.store) < 0) stores.push(d.store); });
    stores.sort().forEach(function (s) {
      var o = document.createElement('option');
      o.value = s; o.textContent = s;
      storeSel.appendChild(o);
    });
    var cats = ['All'];
    DEALS.forEach(function (d) { if (cats.indexOf(d.category) < 0) cats.push(d.category); });
    cats.forEach(function (c) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip';
      b.textContent = c;
      b.setAttribute('aria-pressed', c === state.cat ? 'true' : 'false');
      b.addEventListener('click', function () {
        state.cat = c;
        Array.prototype.forEach.call(catsBox.children, function (el) {
          el.setAttribute('aria-pressed', el.textContent === c ? 'true' : 'false');
        });
        render();
      });
      catsBox.appendChild(b);
    });
  }

  function filtered() {
    var q = state.q.trim().toLowerCase();
    var list = DEALS.filter(function (d) {
      if (state.cat !== 'All' && d.category !== state.cat) return false;
      if (state.store && d.store !== state.store) return false;
      if (pctOff(d) < state.minOff) return false;
      if (q) {
        var hay = (d.product + ' ' + d.store + ' ' + d.category + ' ' + (d.note || '')).toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });
    var s = state.sort;
    list.sort(function (a, b) {
      if (s === 'pct') return pctOff(b) - pctOff(a);
      if (s === 'saved') return saved(b) - saved(a);
      if (s === 'price-asc') return a.sale - b.sale;
      if (s === 'price-desc') return b.sale - a.sale;
      var r = VERDICT_RANK[a.verdict] - VERDICT_RANK[b.verdict];
      return r !== 0 ? r : pctOff(b) - pctOff(a);
    });
    return list;
  }

  function cardHTML(d) {
    var p = pctOff(d);
    var note = d.note ? '<p class="note">' + esc(d.note) + '</p>' : '';
    return '<article class="card">' +
      '<div class="topline"><span class="cat">' + esc(d.category) + '</span><span class="store">' + esc(d.store) + '</span></div>' +
      '<h2><a href="#/deal/' + d.id + '">' + esc(d.product) + '</a></h2>' +
      '<div class="verdict-row"><span class="v ' + d.verdict + '">' + VERDICT_LABEL[d.verdict] + '</span></div>' +
      '<div class="prices"><span class="sale">' + money(d.sale) + '</span>' +
      '<span class="was">' + money(d.usual) + '</span>' +
      '<span class="off">' + p + '% off</span></div>' +
      '<p class="saved">You save ' + money(saved(d)) + '</p>' +
      note +
      '<p class="checked">Checked ' + esc(d.checked) + ' &middot; Source: ' + esc(d.source) + '</p>' +
      '<div class="go"><a href="' + esc(d.link) + '" target="_blank" rel="noopener">View at ' + esc(d.store) + ' &rarr;</a></div>' +
      '</article>';
  }

  function render() {
    var list = filtered();
    grid.innerHTML = list.map(cardHTML).join('');
    empty.hidden = list.length > 0;
    var bits = [list.length + ' of ' + DEALS.length + ' deals'];
    if (state.cat !== 'All') bits.push('in ' + state.cat);
    if (state.store) bits.push('at ' + state.store);
    if (state.minOff > 0) bits.push(state.minOff + '% off or more');
    if (state.q.trim()) bits.push('matching \u201c' + state.q.trim() + '\u201d');
    count.textContent = bits.join(' \u00b7 ') + '. Sorted by ' + sortSel.options[sortSel.selectedIndex].text.toLowerCase() + '.';
  }

  function findDeal(id) {
    for (var i = 0; i < DEALS.length; i++) if (DEALS[i].id === id) return DEALS[i];
    return null;
  }

  function detailHTML(d) {
    var p = pctOff(d);
    var note = d.note ? '<p class="note">' + esc(d.note) + '</p>' : '';
    var also = '';
    if (d.alsoAt && d.alsoAt.length) {
      var items = d.alsoAt.map(function (a) {
        return '<li><a href="' + esc(a.link) + '" target="_blank" rel="noopener">' + esc(a.store) + '</a> &mdash; ' + money(a.sale) + ' (checked ' + esc(a.checked) + ')</li>';
      }).join('');
      also = '<div class="also"><h3>Same product at other stores</h3><ul>' + items + '</ul></div>';
    }
    return '<a class="back" href="#/">&larr; All deals</a>' +
      '<article class="detail">' +
      '<div class="topline"><span class="cat">' + esc(d.category) + '</span><span class="store">' + esc(d.store) + '</span></div>' +
      '<h2>' + esc(d.product) + '</h2>' +
      '<div class="verdict-row"><span class="v ' + d.verdict + '">' + VERDICT_LABEL[d.verdict] + '</span></div>' +
      '<div class="prices"><span class="sale">' + money(d.sale) + '</span>' +
      '<span class="was">' + money(d.usual) + '</span>' +
      '<span class="off">' + p + '% off</span></div>' +
      '<p class="saved">You save ' + money(saved(d)) + ' off the usual price of ' + money(d.usual) + '.</p>' +
      note +
      '<dl class="facts">' +
      '<div><dt>Store</dt><dd>' + esc(d.store) + '</dd></div>' +
      '<div><dt>Sale price</dt><dd>' + money(d.sale) + '</dd></div>' +
      '<div><dt>Usual price</dt><dd>' + money(d.usual) + '</dd></div>' +
      '<div><dt>Discount</dt><dd>' + p + '% off &middot; save ' + money(saved(d)) + '</dd></div>' +
      '<div><dt>Price checked</dt><dd>' + esc(d.checked) + '</dd></div>' +
      '<div><dt>Source</dt><dd>' + esc(d.source) + '</dd></div>' +
      '<div><dt>Store link</dt><dd><a href="' + esc(d.link) + '" target="_blank" rel="noopener">Open at ' + esc(d.store) + ' &rarr;</a></dd></div>' +
      '<div><dt>Verdict</dt><dd>' + VERDICT_LABEL[d.verdict] + '</dd></div>' +
      '</dl>' +
      also +
      '<div class="go"><a href="' + esc(d.link) + '" target="_blank" rel="noopener">View at ' + esc(d.store) + ' &rarr;</a></div>' +
      '</article>';
  }

  function route() {
    var hash = location.hash || '#/';
    var m = hash.match(/^#\/deal\/([a-z0-9-]+)/);
    if (m) {
      var d = findDeal(m[1]);
      if (d) {
        listView.hidden = true;
        detailView.hidden = false;
        detailView.innerHTML = detailHTML(d);
        document.querySelector('.controls').style.display = 'none';
        window.scrollTo(0, 0);
        return;
      }
    }
    detailView.hidden = true;
    listView.hidden = false;
    document.querySelector('.controls').style.display = '';
    render();
  }

  function readQuery() {
    var params = new URLSearchParams(location.search);
    var cat = params.get('cat');
    var min = parseInt(params.get('min') || '0', 10);
    var store = params.get('store');
    if (cat) state.cat = cat;
    if (!isNaN(min) && min > 0) state.minOff = min;
    if (store) state.store = store;
  }

  qInput.addEventListener('input', function () { state.q = qInput.value; render(); });
  storeSel.addEventListener('change', function () { state.store = storeSel.value; render(); });
  minOffSel.addEventListener('change', function () { state.minOff = parseInt(minOffSel.value, 10); render(); });
  sortSel.addEventListener('change', function () { state.sort = sortSel.value; render(); });
  window.addEventListener('hashchange', route);

  readQuery();
  if (state.minOff) minOffSel.value = String(state.minOff);
  if (state.store) storeSel.value = state.store;
  stats();
  buildControls();
  if (state.cat !== 'All') {
    Array.prototype.forEach.call(catsBox.children, function (el) {
      el.setAttribute('aria-pressed', el.textContent === state.cat ? 'true' : 'false');
    });
  }
  route();
})();
