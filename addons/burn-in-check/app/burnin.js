/*
 * Burn-in check: fills the screen with one colour or grey at a time.
 * Plain ES5, as webOS 4's browser needs.
 *
 * Nothing stays on the plain colour: the name fades after a few seconds, as a
 * label left up would hide part of the screen.
 *
 * It is an overlay window, as newer webOS opens LG's Home when a full-screen
 * app closes, whatever was behind it. The TV's screen saver may not come on
 * over a playing picture, so it closes itself when no button is pressed.
 */
(function () {
  var BASE = 'http://localhost:8080';
  var TAG_MS = 3000;
  var IDLE_MS = 10 * 60 * 1000;
  var COLOURS = [
    ['Red', '#ff0000'], ['Green', '#00ff00'], ['Blue', '#0000ff'],
    ['Yellow', '#ffff00'], ['Magenta', '#ff00ff'], ['Cyan', '#00ffff']
  ];
  // Percentages of full white as a signal level. Black is last, for a pixel
  // that never goes out.
  var GREYS = [100, 75, 50, 30, 20, 10, 5, 0].map(function (p) {
    var v = Math.round(p * 2.55), h = (v < 16 ? '0' : '') + v.toString(16);
    return [p === 100 ? 'White' : p === 0 ? 'Black' : 'Grey ' + p + '%', '#' + h + h + h];
  });
  var MODES = [
    { id: 'colours', name: 'Colours', sub: 'Red, green, blue and their mixes', list: COLOURS, chips: COLOURS },
    { id: 'greys', name: 'Greys', sub: 'From white down to black', list: GREYS, chips: GREYS },
    { id: 'auto', name: 'Play all', sub: '', list: COLOURS.concat(GREYS), chips: [] }
  ];
  var focus = 0, mode = null, at = 0, playing = false, seconds = 5, playTimer = null, tagTimer = null, idleTimer = null;
  var start = document.getElementById('start'), field = document.getElementById('field'), tag = document.getElementById('tag');

  function drawStart() {
    MODES[2].sub = 'Every colour and grey, ' + seconds + ' seconds each';
    document.getElementById('rows').innerHTML = MODES.map(function (m, i) {
      return '<div class="row' + (i === focus ? ' on' : '') + '" data-i="' + i + '"><div class="nm">' + m.name + '</div><div class="sub">' + m.sub + '</div><div class="chips">' +
        m.chips.map(function (c) { return '<i style="background:' + c[1] + '"></i>'; }).join('') + '</div></div>';
    }).join('');
  }

  function showStart() {
    clearTimeout(playTimer); clearTimeout(tagTimer);
    mode = null; playing = false;
    field.style.display = tag.style.display = 'none';
    start.style.display = 'block';
    drawStart();
  }

  function showTag() {
    clearTimeout(tagTimer);
    tag.firstChild.textContent = mode.list[at][0] + '  ·  ' + (at + 1) + ' of ' + mode.list.length;
    tag.lastChild.textContent = 'Left and Right change it  ·  ' + (playing ? 'OK pauses' : 'OK plays') + '  ·  Back returns';
    tag.style.display = 'block';
    tagTimer = setTimeout(function () { tag.style.display = 'none'; }, TAG_MS);
  }

  // Playing by itself, the name shows only once at the start, so that each
  // colour is seen whole.
  function show(i, quiet) {
    at = (i + mode.list.length) % mode.list.length;
    field.style.backgroundColor = mode.list[at][1];
    if (quiet) tag.style.display = 'none'; else showTag();
    clearTimeout(playTimer);
    if (playing) playTimer = setTimeout(function () { show(at + 1, true); }, seconds * 1000);
  }

  function open(i, play) {
    focus = i; mode = MODES[i]; playing = play;
    start.style.display = 'none';
    field.style.display = 'block';
    show(0);
  }

  function awake() {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(function () { window.close(); }, IDLE_MS);
  }

  function choose() { open(focus, MODES[focus].id === 'auto'); }

  function readSettings(then) {
    var x = new XMLHttpRequest();
    x.open('GET', BASE + '/api/addons/settings?id=burn-in-check', true);
    x.timeout = 3000;
    x.onload = function () {
      try {
        var n = Number(JSON.parse(x.responseText).values.seconds);
        if (n >= 2 && n <= 30) seconds = n;
      } catch (e) {}
      then();
    };
    x.onerror = x.ontimeout = then;
    x.send();
  }

  // Opened from one of the dashboard's buttons or a remote button, it goes
  // straight to those colours.
  function launched() {
    awake();
    var p = {};
    try { p = JSON.parse((window.PalmSystem && window.PalmSystem.launchParams) || '{}') || {}; } catch (e) {}
    showStart();
    for (var i = 0; i < MODES.length; i++) if (MODES[i].id === p.action) { focus = i; choose(); }
    readSettings(function () { if (!mode) drawStart(); });
  }

  document.addEventListener('keydown', function (e) {
    var k = e.keyCode;
    awake();
    if (k === 461 || k === 27) {
      if (mode) showStart(); else window.close();
    } else if (!mode) {
      if (k === 38 || k === 40) { focus = Math.max(0, Math.min(MODES.length - 1, focus + (k === 40 ? 1 : -1))); drawStart(); }
      else if (k === 13 || k === 39) choose();
    } else if (k === 37 || k === 39) {
      show(at + (k === 39 ? 1 : -1));
    } else if (k === 13) {
      playing = !playing;
      show(at);
    } else if (k === 38 || k === 40) {
      showTag();
    } else {
      return;
    }
    e.preventDefault();
  });

  // The Magic Remote's pointer: a row opens, and a click on a colour goes on.
  document.addEventListener('click', function (e) {
    awake();
    if (mode) { show(at + 1); return; }
    var n = e.target;
    while (n && n !== document && !(n.getAttribute && n.getAttribute('data-i'))) n = n.parentNode;
    if (n && n !== document) { focus = Number(n.getAttribute('data-i')); choose(); }
  });

  document.addEventListener('webOSRelaunch', launched);
  launched();
})();
