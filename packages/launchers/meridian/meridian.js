(function (kit) {
  'use strict';
  function el(selector) { return document.querySelector(selector); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  var groups = [
    { kind: 'app' },
    { kind: 'input' },
    { kind: 'channel' },
    { kind: 'iptv' },
    { kind: 'ha' }
  ];
  var current = null, hidden = kit.isCovered(), pending = 0, last = 0;
  var focus = 0;
  var clockTimer, refreshTimer, messageTimer, generation = 0, dirty = true;
  var wheelFocus = false, mouseX, mouseY, opening = false;
  var cities = [
    ['Paris',48.86,2.35],['Rome',41.9,12.5],['Istanbul',41.01,28.98],['Cairo',30.04,31.24],
    ['Dubai',25.2,55.27],['Mumbai',19.08,72.88],['Delhi',28.61,77.21],['Bangkok',13.76,100.5],
    ['Hong Kong',22.32,114.17],['Seoul',37.57,126.98],['Tokyo',35.68,139.69],['Sydney',-33.87,151.21],
    ['Auckland',-36.85,174.76],['Honolulu',21.31,-157.86],['Los Angeles',34.05,-118.24],
    ['Mexico City',19.43,-99.13],['Chicago',41.88,-87.63],['New York',40.71,-74.01],
    ['Boston',42.36,-71.06],['Reykjavík',64.15,-21.94],['Dublin',53.35,-6.26],['London',51.51,-.13]
  ];
  var setting = el('meta[name="glasshouse-accent"]');
  var accent = setting && /^#[0-9a-f]{6}$/i.test(setting.content) ? setting.content : '#ffffff';
  // Keep text readable even when the owner picks a very dark accent.
  var rgb = accent.slice(1).match(/../g).map(function (pair) { return parseInt(pair,16); });
  var linear = rgb.map(function (value) {
    var c = value / 255;
    return c <= .04045 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4);
  });
  var luminance = linear[0]*.2126 + linear[1]*.7152 + linear[2]*.0722;
  var ink = luminance >= .45 ? accent : 'rgb(' + rgb.map(function (c) {
    return Math.round(184 + c * 71 / 255);
  }).join(',') + ')';
  // webOS 4 predates CSS custom properties.
  el('#accent').textContent =
    'button.active,.entry span,.entry i,#position span,#status,#pin,#longitude,#reading{color:' + ink + '}' +
    'button.active{box-shadow:0 .28vh ' + ink + '}' +
    '#needle{background:' + ink + '}#panel #confirm{background:' + accent + ';color:' + (luminance > .18 ? '#000' : '#fff') + '}' +
    '.entry.active span{box-shadow:0 0 0 .16vw ' + ink + ',0 0 1.4vw rgba(' + rgb.join(',') + ',.27)}';
  var globe = new Globe(el('#earth'), requestDraw, ink);
  var lon = -22, lat = 34, city = cities[0], destination = city[2], scroll = 0;
  var listDirty = true, lastDegree, lastCity;
  var entries = [], list = el('#list'), needle = el('#needle'), pin = el('#pin'), scale = el('#scale');
  function paused() { return hidden || document.hidden; }
  function requestDraw() {
    if (!pending && !paused()) pending = requestAnimationFrame(draw);
  }
  function transform(node, value) {
    node.style.webkitTransform = node.style.transform = value;
  }
  function degrees(value, axis) {
    return Math.abs(value).toFixed(2) + '° ' + axis.charAt(value < 0 ? 0 : 1);
  }
  function locate(place) {
    city = place;
    destination = lon + ((city[2] - lon) % 360 + 540) % 360 - 180;
  }
  function caption(place) {
    el('#city').textContent = place[0];
    el('#coords').textContent = degrees(place[1], 'SN') + '   ' + degrees(place[2], 'WE');
  }
  function bind(node, item) {
    node.item = item;
    node.lastChild.textContent = item.title;
    var icon = node.children[1];
    icon.textContent = item.number || (item.kind === 'input' ? item.port : '') || item.title.slice(0,2).toUpperCase();
    if (item.icon) {
      var img = new Image();
      img.onload = function () {
        if (node.item !== item) return;
        icon.textContent = '';
        icon.appendChild(img);
      };
      img.src = item.icon;
    }
  }
  // On TVs without WebGL, seven reusable rows keep a channel list of any length out of the DOM.
  function drawList() {
    var first = Math.floor(scroll) - 1;
    for (var i = first; i < first + 7; i++) {
      var node = entries[(i + 7) % 7], item = current.items[i];
      node.style.display = item ? '' : 'none';
      if (!item) continue;
      if (node.item !== item) bind(node, item);
      node.className = i === current.index ? 'entry active' : 'entry';
      var size = 1 + .24 * Math.max(0, 1 - Math.abs(i - focus));
      transform(node, 'translate3d(0,' + ((i-scroll)*100) + '%,0) scale(' + size + ')');
    }
  }
  function draw(now) {
    pending = 0;
    if (paused() || !current) return;
    var dt = last ? Math.min(.064, (now - last) / 1000) : 1/60;
    var move = 1 - Math.exp(-26*dt), turn = 1 - Math.exp(-12*dt);
    scroll += (current.start - scroll) * move;
    focus += (current.index - focus) * move;
    lon += (destination - lon) * turn;
    lat += (city[1] - lat) * turn;
    var moving = Math.abs(lon-destination) + Math.abs(lat-city[1]) > .04;
    var sliding = Math.abs(scroll-current.start) + Math.abs(focus-current.index) > .002;
    if (!sliding) { scroll = current.start; focus = current.index; }
    if (!moving) { lon = destination; lat = city[1]; }
    var live = globe.draw(lon,lat,current.items,scroll,focus);
    if (!live && listDirty) drawList();
    list.style.opacity = live ? '0' : '1';
    listDirty = live || sliding;
    el('#still').style.display = live ? 'none' : '';
    // The still picture never turns, so it names no place.
    pin.style.opacity = live && !moving ? '1' : '0';
    scale.style.opacity = live ? '1' : '0';
    var position = ((lon % 360 + 540) % 360) - 180;
    if (live) transform(needle, 'translate3d(' + position/10 + 'vw,0,0)');
    if (live && !moving && city !== lastCity) {
      caption(city);
      lastCity = city;
    }
    if (live && !moving && lastDegree !== Math.round(position)) {
      lastDegree = Math.round(position);
      el('#longitude').textContent = Math.abs(lastDegree) + '° ' + (lastDegree < 0 ? 'W' : 'E');
    }
    var number = pad(current.index + 1);
    if (el('#position span').textContent !== number) el('#position span').textContent = number;
    if (sliding || (live && moving)) { last = now; requestDraw(); }
    else last = 0;
  }
  for (var n = 0; n < 7; n++) {
    var rowNode = document.createElement('div');
    rowNode.className = 'entry';
    rowNode.style.display = 'none';
    rowNode.appendChild(document.createElement('i')).textContent = '›';
    rowNode.appendChild(document.createElement('span'));
    rowNode.appendChild(document.createElement('strong')).dir = 'auto';
    list.appendChild(rowNode);
    entries.push(rowNode);
  }
  function message(text) {
    clearTimeout(messageTimer);
    el('#status').textContent = text;
    if (text) messageTimer = setTimeout(function () { message(''); }, 3600);
  }
  function title() {
    var item = current.items[current.index];
    el('#empty').textContent = '';
    el('#hint').textContent = (item.value || '') + (dimmer(item) ? '   Hold OK to adjust' : '');
    el('#position b').textContent = pad(current.items.length);
    el('#position').style.display = '';
    listDirty = true;
    locate(cities[(current.index + groups.indexOf(current)*5) % cities.length]);
    requestDraw();
  }
  function select(row) {
    if (!row.items.length) return;
    if (current) current.button.className = '';
    current = row;
    row.button.className = 'active';
    scroll = row.start;
    focus = row.index;
    title();
  }
  function choose(index, pointer) {
    if (!current || index < 0 || index >= current.items.length) return;
    current.index = index;
    if (!pointer) current.start = Math.max(0, Math.min(index - 2, current.items.length - 5));
    title();
  }
  function step(delta, direction) {
    if (paused() || !current) return;
    cancelHold();
    if (card) return adjust(delta);
    wheelFocus = true;
    if (direction === 'vertical') return choose(current.index + delta, false);
    for (var i = groups.indexOf(current) + delta; groups[i]; i += delta) {
      if (groups[i].items.length) return select(groups[i]);
    }
  }
  function home() {
    closeCard();
    for (var i = 0; i < groups.length; i++) {
      if (groups[i].items.length) {
        groups[i].index = groups[i].start = 0;
        return select(groups[i]);
      }
    }
  }
  var panel = el('#panel'), card = null, holdTimer = 0, keyHeld = false, suppressClick = false;
  function selected() { return current && current.items[current.index]; }
  function dimmer(item) {
    return item && !item.error && item.domain === 'light' && !item.readOnly && (item.adjustable || item.hasTemp || item.hasColor);
  }
  function cancelHold() {
    clearTimeout(holdTimer);
    holdTimer = 0;
  }
  function startHold(item) {
    cancelHold();
    if (!dimmer(item) || opening) return;
    holdTimer = setTimeout(function () {
      holdTimer = 0;
      if (!paused() && selected() && selected().id === item.id) {
        suppressClick = true;
        showCard(selected());
      }
    }, 450);
  }
  function closeCard() {
    cancelHold();
    card = null;
    panel.style.display = 'none';
  }
  // The ten colour presets on Glasshouse Home's light card.
  var colours = [
    ['Red', [255,59,48]], ['Orange', [255,138,0]], ['Amber', [255,200,36]],
    ['Yellow', [255,240,80]], ['Green', [48,209,88]], ['Teal', [32,201,176]],
    ['Cyan', [50,210,255]], ['Blue', [45,125,255]], ['Violet', [160,80,255]], ['Pink', [255,64,155]]
  ];
  // The RGB values tint the swatches. The light receives the Kelvin value.
  var whites = [
    ['Candlelight', [255,150,55], 2200], ['Warm white', [255,184,107], 2700],
    ['Soft white', [255,207,151], 3000], ['Neutral white', [255,233,207], 4000],
    ['Daylight', [255,252,245], 5000], ['Cool white', [205,230,255], 6500]
  ];
  function initialColour(item) {
    if (item.colorMode === 'color_temp' || item.colorMode === 'white' ||
        (item.hs && !item.hs[1]) || (item.rgb && item.rgb[0] === item.rgb[1] && item.rgb[1] === item.rgb[2])) return -1;
    var best = -1, distance = Infinity;
    for (var i = 0; i < colours.length; i++) {
      var rgb = colours[i][1], d = 0;
      if (item.rgb) {
        for (var j = 0; j < 3; j++) d += Math.pow(rgb[j] - item.rgb[j], 2);
      } else if (item.hs && item.hs[1] > 0) {
        d = Math.abs(item.hs[0] - [3, 32, 45, 56, 135, 171, 193, 217, 267, 331][i]);
        d = Math.min(d, 360 - d);
      } else return -1;
      if (d < distance) { distance = d; best = i; }
    }
    return best;
  }
  function pickColour(index) {
    if (!card || opening) return;
    var f = card.fields[card.index];
    if (!f || f.action !== 'color') return;
    f.value = index;
    f.usePreset = f.approximate;
    if (card.temperature) {
      card.temperature.value = f.presets[index][2] || card.temperature.original;
      card.temperature.usePreset = !!f.presets[index][2] && card.fromColour;
    }
    paintCard();
  }
  function changed(f) {
    // White presets edit the fine adjustment directly, so send the temperature once.
    if (f.action === 'color' && (f.value < 0 || f.presets[f.value][2])) return false;
    return f.original !== f.value || f.usePreset;
  }
  function paintColours(field) {
    var palette = el('#palette'), active = field.action === 'color';
    palette.style.display = active ? '' : 'none';
    el('#setting').className = active ? 'colour' : '';
    if (!active) return;
    if (!palette.children.length) field.presets.forEach(function (entry, index) {
      if (entry[2] && index === colours.length) palette.appendChild(document.createElement('br'));
      var button = document.createElement('button');
      button.setAttribute('aria-label', entry[0]);
      button.style.background = 'rgb(' + entry[1].join(',') + ')';
      button.onclick = function () { pickColour(index); };
      palette.appendChild(button);
    });
    var buttons = palette.getElementsByTagName('button');
    for (var i = 0; i < buttons.length; i++) buttons[i].className = i === field.value ? 'chosen' : '';
    var selected = field.presets[field.value];
    el('#setting').textContent = selected ? selected[0] : 'Choose';
    if (selected && selected[2]) el('#field').textContent = 'White · ' + selected[2] + ' K';
  }
  function showCard(item) {
    var fields = [];
    function field(label, action, value, min, max, step, unit) {
      fields.push({ label: label, action: action, value: value, original: value, min: min, max: max, step: step, unit: unit });
    }
    if (dimmer(item)) {
      if (item.adjustable) field('Brightness', 'brightness', item.pct || 0, 0, 100, 5, '%');
      var presets = item.hasColor ? colours.slice() : [];
      var fromColour = item.colorMode && item.colorMode !== 'color_temp' && item.colorMode !== 'white';
      var index = item.hasColor ? initialColour(item) : -1;
      if (item.hasTemp) {
        field('Colour temperature', 'color_temp', item.kelvin || null,
          item.minKelvin || 2000, item.maxKelvin || 6500, 100, ' K');
        var temperature = fields[fields.length - 1];
        if (!fromColour && item.kelvin) index = -1;
        whites.forEach(function (white) {
          if (white[2] < temperature.min || white[2] > temperature.max) return;
          if (!fromColour && item.kelvin === white[2]) index = presets.length;
          presets.push(white);
        });
      }
      if (presets.length) {
        field(item.hasColor ? 'Colour' : 'White', 'color', index, 0, presets.length - 1, 1, '');
        var colour = fields[fields.length - 1];
        colour.presets = presets;
        colour.approximate = index >= 0 && !presets[index][2] &&
          (!item.rgb || item.rgb.join(',') !== presets[index][1].join(','));
        el('#palette').textContent = '';
      }
    } else if (!item.readOnly && item.domain === 'climate' && typeof item.targetTemp === 'number') {
      field('Target temperature', 'temperature', item.targetTemp, item.minTemp, item.maxTemp,
        item.step > 0 ? item.step : 0.5, item.tempUnit || '°');
    }
    card = { id: item.id, fields: fields, index: 0, temperature: temperature, colour: colour, fromColour: fromColour };
    el('#device').textContent = item.title;
    el('#reading').textContent = item.error || item.value || item.state;
    el('#detail').textContent = item.subText || '';
    panel.style.display = 'block';
    paintCard();
  }
  function paintCard() {
    var field = card.fields[card.index];
    el('#adjust').style.display = field ? '' : 'none';
    el('#alternate').style.display = card.fields.length > 1 ? '' : 'none';
    var edited = card.fields.some(changed);
    el('#confirm').textContent = edited ? 'OK   Apply' : 'OK   Close';
    if (!field) return;
    el('#field').textContent = field.label;
    paintColours(field);
    if (field.action !== 'color') el('#setting').textContent = field.value === null ? 'Auto' : field.value + field.unit;
    if (card.fields.length > 1) el('#alternate').textContent = '↕   ' + card.fields[(card.index + 1) % card.fields.length].label;
  }
  function adjust(delta, vertical) {
    if (!card || !card.fields.length || opening) return;
    if (vertical && card.fields.length > 1) {
      card.index = (card.index + delta + card.fields.length) % card.fields.length;
    } else {
      var f = card.fields[card.index];
      if (f.action === 'color') {
        var from = f.value < 0 && delta < 0 ? 0 : f.value;
        return pickColour((from + delta + f.presets.length) % f.presets.length);
      }
      var base = f.value === null ? (f.min + f.max) / 2 : f.value;
      f.value = Math.max(f.min, Math.min(f.max, Math.round((base + f.step * delta) * 100) / 100));
      if (f === card.temperature && card.colour) {
        card.colour.value = -1;
        card.colour.presets.forEach(function (entry, i) {
          if (entry[2] === f.value) card.colour.value = i;
        });
        f.usePreset = card.fromColour;
      }
    }
    paintCard();
  }
  function confirm() {
    if (!card || opening) return;
    var changes = card.fields.filter(changed);
    var id = card.id;
    closeCard();
    // Changing the colour turns the bulb on. A final brightness of zero wins.
    if (changes.length && changes[0].action === 'brightness' && changes[0].value === 0) changes.length = 1;
    if (changes.length) act(id, changes);
  }
  function act(id, changes) {
    opening = true;
    function next(error) {
      if (!error && changes.length) {
        var change = changes.pop();
        if (change.action === 'color') change.value = change.presets[change.value][1];
        return kit.ha.act(id, change.action, change.value, next);
      }
      opening = false;
      if (error && !paused()) message(error.message || 'Home Assistant did not respond');
      // Home Assistant may still return the old state as the service completes.
      setTimeout(function () { if (!paused()) refreshHome(generation); }, 350);
    }
    next();
  }
  el('#less').onclick = function () { adjust(-1); };
  el('#more').onclick = function () { adjust(1); };
  el('#alternate').onclick = function () { adjust(1, true); };
  el('#confirm').onclick = confirm;
  el('#dismiss').onclick = closeCard;
  panel.onclick = function (e) { if (e.target === panel) closeCard(); };
  function open() {
    if (!current || paused() || opening) return;
    var item = current.items[current.index];
    if (item.kind === 'ha') {
      if (item.domain !== 'camera' && (item.error || item.readOnly || item.domain === 'climate')) return showCard(item);
      return act(item.id, [{ action: 'toggle' }]);
    }
    opening = true;
    function opened(error) {
      opening = false;
      if (error) message(error.message || 'Could not open ' + item.title);
    }
    if (item.guide) kit.iptv.guide(opened);
    else kit.open(item.kind, item.id, opened);
  }

  function makeGroup(row, index) {
    row.items = [];
    row.index = row.start = 0;
    var button = row.button = el('nav').children[index];
    button.style.display = 'none';
    button.onclick = function () {
      if (row !== current) select(row);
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
    if (row === groups[4] && (!items[index] || !previous || previous.id !== items[index].id ||
        previous.readOnly !== items[index].readOnly)) closeCard();
    row.items = items;
    row.index = index;
    row.start = Math.max(0, Math.min(index - 2, items.length - 5));
    row.button.style.display = items.length ? '' : 'none';
    if (current === row && !items.length) {
      row.button.className = '';
      current = null;
    }
    if (!current) {
      home();
      if (!current) {
        el('#earth').style.opacity = '0';
        el('#still').style.display = '';
        pin.style.opacity = scale.style.opacity = '0';
        entries.forEach(function (node) { node.style.display = 'none'; });
        el('#hint').textContent = '';
        el('#position').style.display = 'none';
        el('#empty').textContent = 'No items available';
      }
    } else if (row === current) select(row);
  }
  function refreshHome(token) {
    if (!kit.ha || paused()) return;
    kit.ha.entities(function (err, entities) {
      if (token === generation && !err && !paused()) replace(groups[4], entities || []);
    });
  }
  var channelRequest = 0;
  // A late reply must not restore a hidden row or cancel the other row's refresh.
  function loadChannels(settingsOnly) {
    var request = ++channelRequest;
    function apply(err, settings) {
      if (request !== channelRequest || paused()) return;
      if (err || !settings) settings = {};
      el('#mark').style.display = settings.showLogo === false ? 'none' : '';
      var tv = groups[2], iptv = groups[3];
      if (settings.showLiveTv === false) {
        tv.request = request;
        replace(tv, []);
      } else if (!settingsOnly || !tv.items.length) {
        tv.request = request;
        kit.channels(function (error, list) {
          if (request !== tv.request || paused()) return;
          if (!error) replace(tv, list || []);
        });
      }
      if (settings.showIptv === false) {
        iptv.request = request;
        replace(iptv, []);
      } else if ((!settingsOnly || !iptv.items.length) && kit.iptv && kit.iptv.channels) {
        iptv.request = request;
        kit.iptv.channels(function (error, channels) {
          if (request !== iptv.request || paused() || error || !channels) return;
          var items = [];
          if (channels.length && kit.iptv.guide) {
            items.push({ id: null, guide: true, title: 'IPTV Guide', number: 'EPG' });
          }
          for (var i = 0; i < channels.length; i++) {
            var ch = channels[i];
            if (ch.playable !== false) items.push({ id: ch.id, title: ch.title, number: ch.number });
          }
          replace(iptv, items);
        });
      }
    }
    if (kit.storage && kit.storage.onChange && kit.storage.all) kit.storage.all(apply);
    else apply(null, {});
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
      message('');
      var apps = data.apps || [];
      replace(groups[0], apps.filter(function (a) { return !a.folder; })
        .concat(apps.filter(function (a) { return a.folder; })));
      replace(groups[1], data.inputs || []);
      loadChannels(false);
      refreshHome(token);
    });
  }
  function clock() {
    var now = new Date();
    el('#time').textContent = pad(now.getHours()) + ':' + pad(now.getMinutes());
    el('#date').textContent = now.toLocaleDateString(navigator.language || undefined, { weekday: 'long', day: 'numeric', month: 'long' });
    clockTimer = setTimeout(clock, 60000 - now.getTime() % 60000);
  }
  function refresh() {
    if (dirty) load();
    else if (current === groups[4]) refreshHome(generation);
    if (kit.weather) kit.weather(function (err, weather) {
      if (!err && !paused()) el('#weather').textContent = weather && weather.temp != null ?
        Math.round(weather.temp) + '°' : '';
    });
    refreshTimer = setTimeout(refresh, 60000);
  }
  function visibility() {
    clearTimeout(clockTimer);
    clearTimeout(refreshTimer);
    if (pending) cancelAnimationFrame(pending);
    pending = 0;
    last = 0;
    if (paused()) {
      dirty = true;
      opening = keyHeld = false;
      closeCard();
      message('');
    } else {
      clock();
      refresh();
      requestDraw();
    }
  }

  document.addEventListener('keydown', function (e) {
    var k = e.keyCode;
    if (k === 13) {
      e.preventDefault();
      if (keyHeld || e.repeat || paused()) return;
      keyHeld = true;
      if (card) confirm();
      else if (dimmer(selected())) startHold(selected());
      else open();
      return;
    }
    if (k === 461 || k === 27 || k === 8) {
      if (card) closeCard();
      else home();
    } else if (card && (k === 38 || k === 40)) adjust(k === 38 ? -1 : 1, true);
    else if (k >= 37 && k <= 40) step(k < 39 ? -1 : 1, k % 2 ? 'horizontal' : 'vertical');
    else return;
    e.preventDefault();
  });
  document.addEventListener('keyup', function (e) {
    if (e.keyCode !== 13) return;
    keyHeld = false;
    if (holdTimer) { cancelHold(); open(); }
  });
  window.addEventListener('blur', function () { cancelHold(); keyHeld = false; });
  if (kit.onWheel) kit.onWheel(step);
  else document.addEventListener('onwheel' in document ? 'wheel' : 'mousewheel', function (e) {
    e.preventDefault();
    var d = e.deltaY || -e.wheelDelta;
    if (d) step(d > 0 ? 1 : -1, 'vertical');
  });
  function hit(e) {
    if (!current) return -1;
    var bounds = list.getBoundingClientRect();
    if (e.clientX < bounds.left || e.clientX >= bounds.right || e.clientY < bounds.top || e.clientY >= bounds.bottom) return -1;
    var index = Math.floor(scroll + (e.clientY - bounds.top) * 5 / bounds.height);
    return current.items[index] ? index : -1;
  }
  document.addEventListener('mousemove', function (e) {
    if (card || holdTimer) return;
    if (mouseX === e.clientX && mouseY === e.clientY) return;
    mouseX = e.clientX;
    mouseY = e.clientY;
    wheelFocus = false;
    var i = hit(e);
    if (i >= 0 && i !== current.index) choose(i, true);
  });
  list.onmousedown = function (e) {
    if (e.button !== 0 || keyHeld || paused()) return;
    suppressClick = false;
    if (!wheelFocus) {
      var i = hit(e);
      if (i < 0) return;
      choose(i, true);
    }
    startHold(selected());
  };
  window.addEventListener('mouseup', function () { if (!keyHeld) cancelHold(); });
  list.onclick = function (e) {
    if (card || suppressClick || keyHeld) return;
    if (!wheelFocus) {
      var i = hit(e);
      if (i < 0) return;
      choose(i, true);
    }
    open();
  };
  if (kit.storage && kit.storage.onChange) {
    kit.storage.onChange(function () { loadChannels(true); });
  }
  kit.onChanged(load);
  kit.onHome(home);
  kit.onCovered(function (covered) { hidden = covered; visibility(); });
  document.addEventListener('visibilitychange', visibility);
  visibility();
})(window.Glasshouse);
