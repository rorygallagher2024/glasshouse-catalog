(function (kit) {
  'use strict';
  function el(selector) { return document.querySelector(selector); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  var groups = [
    { kind: 'app' },
    { kind: 'input' },
    { kind: 'channel' },
    { kind: 'ha' }
  ];
  var current = null, hidden = kit.isCovered(), pending = 0, last = 0;
  var focus = 0, start = 0, lift = 0, velocity = 0, speed = 0;
  var clockTimer, refreshTimer, messageTimer, generation = 0, dirty = true;
  var wheelFocus = false, mouseX, mouseY, opening = false;
  var warmFrame = 0, nextCard = 0;
  var dock = new Dock(el('#dock'), requestDraw);

  function paused() { return hidden || document.hidden; }
  function requestDraw() {
    if (!pending && !paused()) pending = requestAnimationFrame(draw);
  }
  function settle() {
    focus = current ? current.index : 0;
    start = current ? current.start : 0;
    lift = velocity = speed = last = 0;
  }
  // Exact critically damped spring. Retarget without losing velocity.
  function draw(now) {
    pending = 0;
    if (paused() || !current) return;
    var dt = last ? Math.min(.064, (now - last) / 1000) : 1 / 60;
    var w = 31, decay = Math.exp(-w * dt);
    var dx = focus - current.index, sx = start - current.start;
    var v = velocity + w * dx, s = speed + w * sx;
    focus = current.index + (dx + v * dt) * decay;
    start = current.start + (sx + s * dt) * decay;
    velocity = (velocity - v * w * dt) * decay;
    speed = (speed - s * w * dt) * decay;
    lift *= Math.exp(-20 * dt);
    if (Math.abs(focus - current.index) + Math.abs(start - current.start) < .001 && Math.abs(lift) < .2) settle();
    else { last = now; requestDraw(); }
    dock.draw(current.items, start, focus, lift);
  }
  // Rasterise the first inputs and channel numbers one card at a time.
  // Doing a whole row on the first wheel event stalls older TVs.
  function warm() {
    warmFrame = 0;
    if (paused() || !current || current !== groups[0]) return;
    if (!pending) {
      while (nextCard < 12) {
        var i = nextCard++;
        var row = i < 6 ? groups[1] : groups[2];
        if (row.items[i % 6]) {
          dock.prepare(row.items[i % 6]);
          break;
        }
      }
    }
    if (nextCard < 12) warmFrame = requestAnimationFrame(warm);
  }
  function message(text) {
    clearTimeout(messageTimer);
    el('#status').textContent = text;
    if (text) messageTimer = setTimeout(function () { message(''); }, 3600);
  }
  function title() {
    var item = current.items[current.index];
    el('h1').textContent = item.title;
    el('#position span').textContent = pad(current.index + 1);
    el('#position b').textContent = pad(current.items.length);
    el('#position').style.display = '';
    requestDraw();
  }
  function select(row, direction) {
    if (!row.items.length) return;
    if (current) current.button.className = '';
    current = row;
    row.button.className = 'active';
    settle();
    lift = direction * 52;
    title();
  }
  function choose(index, pointer) {
    if (!current || index < 0 || index >= current.items.length) return;
    current.index = index;
    if (!pointer) {
      // Keep a runway ahead of the highlight in either direction.
      current.start = Math.max(0, Math.min(current.items.length - 8,
        Math.max(index - 5, Math.min(index - 2, current.start))));
    }
    title();
  }
  function step(delta, direction) {
    if (paused() || !current) return;
    wheelFocus = true;
    if (direction !== 'vertical') return choose(current.index + delta, false);
    for (var i = groups.indexOf(current) + delta; groups[i]; i += delta) {
      if (groups[i].items.length) return select(groups[i], delta);
    }
  }
  function home() {
    for (var i = 0; i < groups.length; i++) {
      if (groups[i].items.length) {
        groups[i].index = groups[i].start = 0;
        return select(groups[i], 0);
      }
    }
  }
  function open() {
    if (!current || paused() || opening) return;
    var item = current.items[current.index];
    function finish(error) {
      opening = false;
      if (error) message(error.message || 'Could not open ' + item.title);
    }
    opening = true;
    if (item.kind === 'ha') {
      if (item.readOnly || item.adjustable) return kit.ha.openBar(finish);
      return kit.ha.act(item.id, function (error) { finish(error); refreshHome(generation); });
    }
    kit.open(item.kind, item.id, finish);
  }

  function makeGroup(row, index) {
    row.items = [];
    row.index = row.start = 0;
    var button = row.button = el('nav').children[index];
    button.style.display = 'none';
    button.onclick = function () {
      if (row !== current) select(row, groups.indexOf(row) > groups.indexOf(current) ? 1 : -1);
    };
  }
  groups.forEach(makeGroup);
  function replace(row, list) {
    var previous = row.items[row.index], items = [], index = 0;
    for (var i = 0; i < list.length; i++) {
      var item = list[i];
      if (item.hidden) continue;
      if (previous && previous.id === item.id) index = items.length;
      item.kind = row.kind;
      item.title = item.title || item.name || item.id;
      item.value = item.valueText || item.state || '';
      var old = row.items[items.length];
      // Reuse loaded icons across catalogue updates and app returns.
      items.push(old && old.id === item.id && old.title === item.title &&
        old.icon === item.icon && old.port === item.port && old.number === item.number &&
        row.kind !== 'ha' ? old : item);
    }
    if (items.length && items.length === row.items.length &&
        items.every(function (entry, i) { return entry === row.items[i]; })) return;
    row.items = items;
    row.index = index;
    row.start = Math.max(0, Math.min(index - 3, items.length - 8));
    row.button.style.display = items.length ? '' : 'none';
    if (current === row && !items.length) {
      row.button.className = '';
      current = null;
    }
    if (!current) {
      home();
      if (!current) {
        dock.draw([], 0, 0, 0);
        el('#position').style.display = 'none';
        el('h1').textContent = 'No items available';
      }
    } else if (row === current) select(row, 0);
  }
  function refreshHome(token) {
    if (!kit.ha || paused()) return;
    kit.ha.entities(function (err, entities) {
      if (token === generation && !err && !paused()) replace(groups[3], entities || []);
    });
  }
  function load() {
    if (paused()) { dirty = true; return; }
    dirty = false;
    var token = ++generation;
    kit.catalogue(function (err, data) {
      if (token !== generation || paused()) return;
      if (err || !data) {
        message('Waiting for Glasshouse');
        dirty = true;
        return;
      }
      var apps = data.apps || [];
      replace(groups[0], apps.filter(function (a) { return !a.folder; })
        .concat(apps.filter(function (a) { return a.folder; })));
      replace(groups[1], data.inputs || []);
      kit.channels(function (error, list) {
        if (token !== generation || paused()) return;
        if (!error) replace(groups[2], list || []);
        nextCard = 0;
        if (!warmFrame) warmFrame = requestAnimationFrame(warm);
      });
      refreshHome(token);
    });
  }
  function clock() {
    var now = new Date();
    el('#time').textContent = pad(now.getHours()) + ':' + pad(now.getMinutes());
    el('#date').textContent = now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
    clockTimer = setTimeout(clock, 60000 - now.getTime() % 60000);
  }
  function refresh() {
    if (dirty) load();
    else if (current === groups[3]) refreshHome(generation);
    if (kit.weather) kit.weather(function (err, weather) {
      if (!err && !paused()) el('#weather').textContent = weather && weather.temp != null ?
        Math.round(weather.temp) + '°' : '';
    });
    refreshTimer = setTimeout(refresh, 60000);
  }
  function visibility() {
    clearTimeout(clockTimer);
    clearTimeout(refreshTimer);
    if (warmFrame) cancelAnimationFrame(warmFrame);
    warmFrame = 0;
    if (pending) cancelAnimationFrame(pending);
    pending = 0;
    settle();
    if (paused()) {
      dirty = true;
      opening = false;
      message('');
    } else {
      clock();
      refresh();
      requestDraw();
    }
  }

  document.addEventListener('keydown', function (e) {
    var k = e.keyCode;
    if (k === 13) open();
    else if (k === 461 || k === 27 || k === 8) home();
    else if (k >= 37 && k <= 40) step(k < 39 ? -1 : 1, k % 2 ? 'horizontal' : 'vertical');
    else return;
    e.preventDefault();
  });
  if (kit.onWheel) kit.onWheel(step);
  else document.addEventListener('onwheel' in document ? 'wheel' : 'mousewheel', function (e) {
    e.preventDefault();
    var d = e.deltaY || -e.wheelDelta;
    if (d) step(d > 0 ? 1 : -1, 'horizontal');
  });
  function hit(e) {
    var x = e.clientX * 1920 / window.innerWidth;
    var y = e.clientY * 1080 / window.innerHeight;
    var index = Math.round((x - 216) / 213 + start);
    if (!current || index < 0 || index >= current.items.length || Math.abs(y - 917 - lift) > 107 ||
        Math.abs(x - 216 - (index - start) * 213) > 105) return -1;
    return index;
  }
  document.addEventListener('mousemove', function (e) {
    if (mouseX === e.clientX && mouseY === e.clientY) return;
    mouseX = e.clientX;
    mouseY = e.clientY;
    wheelFocus = false;
    var i = hit(e);
    if (i >= 0 && i !== current.index) choose(i, true);
  });
  el('#dock').onclick = function (e) {
    if (!wheelFocus) {
      var i = hit(e);
      if (i < 0) return;
      choose(i, true);
    }
    open();
  };
  kit.onChanged(load);
  kit.onHome(home);
  kit.onCovered(function (covered) { hidden = covered; visibility(); });
  document.addEventListener('visibilitychange', visibility);
  visibility();
})(window.Glasshouse);
