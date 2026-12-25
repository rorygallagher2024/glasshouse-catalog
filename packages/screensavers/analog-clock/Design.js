// What the clock can be made of, and the sums behind it. Plain ES5.
//
// A design is a list like "g=sunray&t=midnight&d=90": the parts by their letter
// in KEYS, or by its whole name for a setting changed after it ("&metal=gold").
// The last one counts. What it leaves out is as in DEFAULTS, what is not known
// is passed over and numbers are kept within LIMITS, so no design can hold the clock still.

var KEYS = { ground: "g", tint: "t", metal: "m", marks: "k", track: "r", hands: "h", second: "s", accent: "a", bezel: "b", layout: "l", slot1: "x", slot2: "y", slot3: "z", size: "d", speed: "v", beat: "q" };
var DEFAULTS = { ground: "sunray", tint: "silver", metal: "steel", marks: "slim", track: "ticks", hands: "lume", second: "needle", accent: "metal", bezel: "polished", layout: "classic", slot1: "date", slot2: "weather", slot3: "none", size: 60, speed: 6, beat: "sweep" };

// Where the sun is reckoned from, as [latitude, longitude]; without a place
// the moon is shown instead.
var PLACE = null;

var INFO = ["none", "date", "weather", "moon", "sun", "seconds"];
var LISTS = {
    ground: ["plain", "rose", "wave", "pyramid", "sunray", "aurora", "night", "meteorite", "squares", "stripes", "carbon", "snail", "sector", "linen", "gears"],
    tint: ["champagne", "silver", "midnight", "emerald", "burgundy", "copper", "violet", "northern"],
    metal: ["gold", "rosegold", "steel", "whitegold", "gunmetal", "bronze"],
    marks: ["none", "baton", "slim", "wedge", "pearl", "roman", "arabic", "lume", "pilot", "field", "line", "block", "italic"],
    track: ["none", "pearls", "rail", "ticks", "numbers"],
    hands: ["dauphine", "leaf", "sword", "open", "apple", "lume", "stick", "block", "pilot"],
    second: ["none", "needle", "ring", "paddle", "dot"],
    accent: ["metal", "white", "copper", "mint", "ice", "red", "orange", "violet"],
    bezel: ["none", "thin", "coin", "polished", "diver", "tachy", "day"],
    layout: ["classic", "twin", "trio", "horizon", "window"],
    slot1: INFO, slot2: INFO, slot3: INFO,
    beat: ["sweep", "tick"]
};

// From the top of a hand's picture to where it turns: hour, minute.
var PIVOTS = { apple: [228, 376], block: [244, 382], dauphine: [236, 374], leaf: [226, 374], lume: [222, 370], open: [222, 370], pilot: [240, 380], stick: [236, 380], sword: [234, 376] };

// Size in percent of the largest, speed in pixels a second. The slowest still
// moves, and the largest still leaves the clock room to.
var LIMITS = { size: [40, 100], speed: [1, 15] };

// Largest and smallest things a setting may do, whatever a code says.
var FULL = 860, SCREEN_W = 1920, SCREEN_H = 1080, DRIFT_DOWN = 0.345;

function encode(d) {
    var out = [];
    for (var part in KEYS) if (d[part] !== undefined && d[part] !== DEFAULTS[part]) out.push(KEYS[part] + "=" + d[part]);
    return out.join("&");
}

function decode(design) {
    var d = {}, byKey = {}, list = String(design || "").split("&"), part;
    for (part in KEYS) { d[part] = DEFAULTS[part]; byKey[KEYS[part]] = byKey[part] = part; }
    for (var i = 0; i < list.length; i++) {
        var at = list[i].indexOf("="), value = list[i].slice(at + 1), n = parseFloat(value), limit;
        part = byKey[list[i].slice(0, at)];
        if (at < 1 || typeof part !== "string") continue;
        limit = LIMITS[part];
        if (limit) { if (isFinite(n)) d[part] = Math.max(limit[0], Math.min(limit[1], n)); }
        else if (LISTS[part].indexOf(value) >= 0) d[part] = value;
    }
    if (PLACE) { d.lat = PLACE[0]; d.lon = PLACE[1]; }
    return d;
}

// ---- colors ---------------------------------------------------------------

// A metal from its shade through its body to its shine.
var METALS = {
    gold:      ["#4a3015", "#b98a4c", "#ffe9bd"],
    rosegold:  ["#4a2418", "#bd7d62", "#ffdccb"],
    steel:     ["#2f343b", "#98a1ab", "#f7f9fb"],
    whitegold: ["#2d3330", "#a9b2ab", "#f6f7ee"],
    gunmetal:  ["#0e0f11", "#4b5057", "#b9c0c8"],
    bronze:    ["#33200f", "#8f6a42", "#e9c79a"]
};
// The two colors of a ground: its own, and the one it turns to.
var TINTS = {
    champagne: ["#ffc685", "#a8713a"],
    silver:    ["#c9d6e6", "#7f8da0"],
    midnight:  ["#4a78e0", "#7a4fc8"],
    emerald:   ["#2fbf86", "#1f7fa0"],
    burgundy:  ["#e04a58", "#8a3a90"],
    copper:    ["#f08a55", "#a83f3a"],
    violet:    ["#9a68e8", "#3f78d8"],
    northern:  ["#29f280", "#6f48b8"]
};
var LUME = "#e6eedd";   // what fills luminous marks, hands and the date window
var ACCENTS = { white: "#f2f4f6", copper: "#e0956f", mint: "#7fe0b4", ice: "#9fd2ff", red: "#e8574f", orange: "#ffa14a", violet: "#b79aff" };

function rgb(h) { return [parseInt(h.substr(1, 2), 16), parseInt(h.substr(3, 2), 16), parseInt(h.substr(5, 2), 16)]; }
function hex(c) {
    var s = "#";
    for (var i = 0; i < 3; i++) { var v = Math.max(0, Math.min(255, Math.round(c[i]))).toString(16); s += v.length < 2 ? "0" + v : v; }
    return s;
}
function mix(a, b, t) { var x = rgb(a), y = rgb(b); return hex([x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t]); }
function ink(d) { return mix(METALS[d.metal][2], "#ffffff", 0.15); }
function inkSoft(d) { return mix(METALS[d.metal][1], METALS[d.metal][2], d.metal === "gunmetal" ? 0.75 : 0.38); }
function accent(d) { return ACCENTS[d.accent] || METALS[d.metal][2]; }
function serif(d) { return d.marks === "roman" || d.marks === "italic" || d.track === "numbers"; }

// ---- layout ---------------------------------------------------------------

// Pictures fill the dial; engraved grounds end where the hour marks begin.
function picture(d) { return d.ground === "aurora" || d.ground === "night"; }
var FIELD = { none: 388, baton: 322, slim: 312, wedge: 302, pearl: 318, roman: 308, arabic: 306, lume: 400, pilot: 400, field: 400, line: 400, block: 400, italic: 304 };
var INNER = { pilot: 288, field: 278, line: 296, block: 298, lume: 326 };   // where these marks begin
function field(d) { return FIELD[d.marks]; }
// How much of the ground shows under the hour marks.
function rim(d) { return picture(d) ? (d.marks === "roman" || d.marks === "arabic" ? 0.45 : 0.85) : d.marks === "none" ? 0.4 : FIELD[d.marks] === 400 ? 1 : 0.2; }

// A bezel with a scale on it takes room from the dial inside it.
function inner(d) { return d.bezel === "diver" || d.bezel === "tachy" || d.bezel === "day" ? 0.872 : 1; }

// Where each piece of information goes, from the center: in a counter, as text
// above the center, or as a line below it.
function places(d) {
    // Marks that reach far in leave less height under the center.
    var k = Math.min(1, ((INNER[d.marks] || 330) - 14) / 300);
    if (d.layout === "twin") return [{ how: "counter", x: -104, y: 100, r: 90 }, { how: "counter", x: 104, y: 100, r: 90 }];
    if (d.layout === "trio") return [{ how: "counter", x: -168, y: -6, r: 84 }, { how: "counter", x: 168, y: -6, r: 84 }, { how: "counter", x: 0, y: 174, r: 84 }];
    if (d.layout === "horizon") return [{ how: "line", x: 0, y: Math.round(178 * k), big: true }, { how: "line", x: 0, y: Math.round(240 * k), big: false }];
    if (d.layout === "window") return [{ how: "window", x: 344, y: 0 }, { how: "counter", x: 0, y: 184, r: 88 }, { how: "text", x: 0, y: -168 }];
    return [{ how: "text", x: 0, y: -168 }, { how: "counter", x: 0, y: Math.round(188 * k), r: Math.round(98 * k) }];
}
// Without a place there is no sunrise to tell: the moon takes its counter, or
// whatever the dial does not show yet.
function slots(d) {
    var s = [d.slot1, d.slot2, d.slot3].slice(0, places(d).length);
    if (d.lat === undefined) for (var i = 0; i < s.length; i++) {
        if (s[i] === "sun") s[i] = s.indexOf("moon") < 0 ? "moon" : s.indexOf("weather") < 0 ? "weather" : s.indexOf("date") < 0 ? "date" : "none";
    }
    return s;
}
// The width a line has between the hour marks at that height.
function room(d, y) { var r = Math.min(field(d), INNER[d.marks] || 330) - 14, h = Math.abs(y) + 16; return Math.round(2 * Math.sqrt(Math.max(3600, r * r - h * h))); }

// ---- movement -------------------------------------------------------------

function diameter(d) { return Math.round(FULL * d.size / 100 / 2) * 2; }
function fold(v) { v = v % 2; return v < 1 ? v : 2 - v; }
// Back and forth at a steady speed, so every place gets the same time. It never
// stands still: the slowest is still a pixel a second. at holds how far along
// it is each way, 0 to 2, and the size it had: a new speed carries on from where
// the clock is, and a new size grows or shrinks around its center.
function move(d, at, seconds) {
    var size = diameter(d), w = SCREEN_W - size, h = SCREEN_H - size;
    if (at.size && at.size !== size) {
        at.x = resized(at.x, SCREEN_W, at.size, size);
        at.y = resized(at.y, SCREEN_H, at.size, size);
    }
    at.size = size;
    at.x = (at.x + seconds * d.speed / w) % 2;
    at.y = (at.y + seconds * d.speed * DRIFT_DOWN / h) % 2;
    return { x: w * fold(at.x), y: h * fold(at.y) };
}
function resized(v, screen, before, after) {
    var part = Math.max(0, Math.min(1, ((screen - before) * fold(v) + (before - after) / 2) / (screen - after)));
    return v % 2 < 1 ? part : 2 - part;
}
// The light on a hand's flanks at an angle: from the upper left.
function light(angle) { return Math.sin((angle + 38) * Math.PI / 180); }

// ---- sun and moon ---------------------------------------------------------

// 0 new, 0.25 first quarter, 0.5 full: the mean moon, right to about half a day.
function moonPhase(ms) { var p = ((ms / 86400000 - 10962.7597) / 29.530588853) % 1; return p < 0 ? p + 1 : p; }

// Sunrise and sunset for the day at a place, by NOAA's formulas: { rise, set }
// in ms, or { up: true } or { up: false } on a day without either.
function sun(y, m, day, lat, lon) {
    var R = Math.PI / 180, noon = Date.UTC(y, m, day, 12) - lon * 240000;
    function at(ms) {
        var T = (ms / 86400000 + 2440587.5 - 2451545) / 36525;
        var L = (280.46646 + T * (36000.76983 + T * 0.0003032)) % 360, M = 357.52911 + T * (35999.05029 - 0.0001537 * T), e = 0.016708634 - T * 0.000042037;
        var C = Math.sin(M * R) * (1.914602 - T * 0.004817) + Math.sin(2 * M * R) * 0.019993 + Math.sin(3 * M * R) * 0.000289;
        var o = 125.04 - 1934.136 * T, lam = L + C - 0.00569 - 0.00478 * Math.sin(o * R), ob = 23.4393 - 0.0130042 * T + 0.00256 * Math.cos(o * R);
        var t = Math.pow(Math.tan(ob / 2 * R), 2);
        var eq = 4 / R * (t * Math.sin(2 * L * R) - 2 * e * Math.sin(M * R) + 4 * e * t * Math.sin(M * R) * Math.cos(2 * L * R) - 0.5 * t * t * Math.sin(4 * L * R) - 1.25 * e * e * Math.sin(2 * M * R));
        return { dec: Math.asin(Math.sin(ob * R) * Math.sin(lam * R)), eq: eq };
    }
    function event(side) {
        var ms = noon;
        for (var i = 0; i < 4; i++) {
            var s = at(ms), c = (Math.cos(90.833 * R) - Math.sin(lat * R) * Math.sin(s.dec)) / (Math.cos(lat * R) * Math.cos(s.dec));
            if (c > 1 || c < -1) return c > 1 ? "down" : "up";
            ms = noon - s.eq * 60000 + side * Math.acos(c) / R * 240000;
        }
        return ms;
    }
    var rise = event(-1), set = event(1);
    if (typeof rise === "string" || typeof set === "string") return { up: rise === "up" || set === "up" };
    return { rise: rise, set: set };
}
