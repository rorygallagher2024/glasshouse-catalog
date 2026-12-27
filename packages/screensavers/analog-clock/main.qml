/*
 * Analogue clock screen saver: a watch dial made to a design, with the date,
 * the weather, the moon and the sun on it.
 *
 * The design is a list of parts, read by Design.js, which also holds the colors,
 * and the layout; the ready-made ones are in saver.json. The parts are pictures that carry light
 * and no color; shaders color them. All of the dial but its hands is drawn once
 * and kept as one picture, so the TV only turns the hands.
 *
 * For OLED: black ground, no part brighter than it needs to be, and the whole
 * clock always drifting. No design can stop it, or be so
 * large that it has nowhere to go.
 */
import QtQuick 2.4
import Eos.Window 0.1
import "Design.js" as Design

WebOSWindow {
    id: win

    width: 1920
    height: 1080
    windowType: "_WEBOS_WINDOW_TYPE_SCREENSAVER"
    appId: "com.webos.app.screensaver"
    title: "Screen Saver"
    visible: true
    color: "black"

    property int level: __TVWEB_LEVEL__
    property bool hour12: __TVWEB_CLOCK12__
    property string tvLocale: "__TVWEB_LOCALE__"
    property string design: "__TVWEB_CHOICE__"
    property string weatherUrl: "__TVWEB_HOME_WEATHER__"
    // Where the design can be asked for again, in a Glasshouse that has it.
    property string choiceUrl: "__TVWEB_CHOICE_URL__"

    // ---- the look, read by every part -------------------------------------

    readonly property var style: Design.decode(design)
    readonly property var metal: Design.METALS[style.metal]
    readonly property color ink: Design.ink(style)
    readonly property color inkSoft: Design.inkSoft(style)
    readonly property color accent: Design.accent(style)
    readonly property string face: Design.serif(style) ? serif.name : sans.name
    FontLoader { id: sans; source: "dial-sans.ttf" }
    FontLoader { id: serif; source: "dial-serif.ttf" }

    // ---- time -------------------------------------------------------------

    property real hourAngle: 0
    property real dayAngle: 0
    property real minuteAngle: 0
    property int zone: 0            // minutes from here to UTC
    property real minuteLight: 0    // the minute hand's angle for the light on it
    property real secondAngle: 0
    property int shownDay: -1
    property int shownMinute: -1
    property string weekday: ""
    property string dayNumber: ""
    property string month: ""
    property string dayAndMonth: ""
    property string wholeDate: ""
    property real moon: 0

    /*
     * The date as the TV's language and region write it: Qt's long date for
     * that locale without the year, so the order, the separators and any words
     * between are its own. 25. joulukuuta, December 25, 25 de diciembre.
     */
    property var region: Qt.locale(win.tvLocale || "en_US")
    property string dayMonthFormat: "d MMMM"
    property bool monthFirst: false      // December 25
    property bool weekdayLast: false     // december 25., péntek
    property string weekdayGap: " "      // between the weekday and the rest

    function readDateFormat() {
        var f = win.region.dateFormat(Locale.LongFormat);
        // Words in quotes, runs of a letter, and what is between them.
        var parts = f.match(/'[^']*'|d+|M+|y+|[^'dMy]+/g) || [];
        var first = -1, last = -1, week = -1, i;
        for (i = 0; i < parts.length; i++) {
            if (/^d{3,4}$/.test(parts[i])) week = i;
            else if (/^(d{1,2}|M+)$/.test(parts[i])) { if (first < 0) first = i; last = i; }
        }
        if (first < 0 || first === last) return;
        var out = [];
        for (i = first; i <= last; i++) if (!/^(y+|d{3,4})$/.test(parts[i])) out.push(parts[i] === "dd" ? "d" : parts[i]);
        // What belongs to the last of them: the period of "25.", or a word such as the 日 of 25日.
        var tail = parts[last + 1] || "";
        if (/^\s*$/.test(tail) && /^'d'$/.test(parts[last + 2] || "")) out.push(" 'd'.");
        else if (/^[.\u65e5\uc77c]/.test(tail)) out.push(tail.charAt(0));
        win.dayMonthFormat = out.join("");
        win.monthFirst = parts[first].charAt(0) === "M";
        win.weekdayLast = week > last;
        // The mark after the weekday, where the locale writes one: Friday, December 25.
        var beside = win.weekdayLast ? parts[week - 1] : parts[week + 1];
        var mark = /[,\u060c]/.exec(beside || "");
        win.weekdayGap = (mark ? mark[0] : "") + " ";
    }

    // The weekday by itself, which some languages write differently in a date.
    function dayName(d) { return win.region.standaloneDayName(d.getDay(), Locale.LongFormat); }
    function capital(s) { return win.upper(s.charAt(0)) + s.slice(1); }
    // Turkish has two letters i.
    function upper(s) { return (/^(tr|az)/.test(win.tvLocale) ? s.replace(/i/g, "\u0130") : s).toUpperCase(); }
    // Letters that join up, as in Arabic, must not be spaced apart.
    property bool joined: /^(ar|fa|ur|he|hi|th)/.test(win.tvLocale)

    /*
     * The hands and the drift, thirty times a second and always from the time
     * itself, so a late frame is not seen as a slower hand. An animation would
     * have the TV draw the whole picture sixty times.
     */
    function glide() {
        var ms = new Date().getTime();
        var s = ms / 1000 % 60;
        win.secondAngle = (win.style.beat === "tick" ? Math.floor(s) : s) * 6;
        win.minuteAngle = (ms / 60000 - win.zone) % 60 * 6;
        // A clock that is set right must not throw it across the screen.
        var passed = Math.max(0, Math.min(1, (ms - win.movedAt) / 1000));
        win.movedAt = ms;
        var at = Design.move(win.style, win.along, passed);
        clock.x = at.x;
        clock.y = at.y;
    }
    Timer { interval: 33; running: true; repeat: true; onTriggered: win.glide() }

    // The rest, once a second.
    function tick() {
        var now = new Date();
        var m = now.getMinutes() + now.getSeconds() / 60;
        win.zone = now.getTimezoneOffset();
        win.minuteLight = m * 6;
        win.dayAngle = (now.getHours() + m / 60) * 15;
        win.hourAngle = (now.getHours() % 12 + m / 60) * 30;
        var day = now.getFullYear() * 400 + now.getMonth() * 32 + now.getDate();
        if (day !== win.shownDay) {
            win.shownDay = day;
            win.weekday = win.dayName(now);
            win.dayNumber = now.toLocaleDateString(win.region, "d");
            win.month = now.toLocaleDateString(win.region, "MMMM");
            win.dayAndMonth = now.toLocaleDateString(win.region, win.dayMonthFormat);
            win.wholeDate = win.weekdayLast ? win.dayAndMonth + win.weekdayGap + win.weekday : win.weekday + win.weekdayGap + win.dayAndMonth;
            win.moon = Design.moonPhase(now.getTime());
            win.readSun(now);
        }
        if (now.getMinutes() !== win.shownMinute) {
            win.shownMinute = now.getMinutes();
            win.moveSun(now.getTime());
        }
        win.glide();
    }
    Timer { interval: 1000; running: true; repeat: true; onTriggered: win.tick() }

    // A random start, so no two runs light the same pixels in the same order.
    property var along: ({ x: Math.random() * 2, y: Math.random() * 2, size: 0 })
    property real movedAt: new Date().getTime()

    // ---- sun --------------------------------------------------------------

    property bool hasSun: false
    property var sunTimes: null
    property string sunRise: ""
    property string sunSet: ""
    property real dayPart: 0    // 0 at sunrise, 1 at sunset, outside them at night

    function timeText(ms) {
        var d = new Date(ms);
        if (win.hour12) return (d.getHours() % 12 || 12) + ":" + (d.getMinutes() < 10 ? "0" : "") + d.getMinutes() + (d.getHours() < 12 ? " AM" : " PM");
        var t = d.toLocaleTimeString(win.region, Locale.ShortFormat);
        return /[AP]M|[ap]m/.test(t) ? (d.getHours() + ":" + (d.getMinutes() < 10 ? "0" : "") + d.getMinutes()) : t;
    }
    function readSun(now) {
        win.hasSun = win.style.lat !== undefined;
        if (!win.hasSun) return;
        win.sunTimes = Design.sun(now.getFullYear(), now.getMonth(), now.getDate(), win.style.lat, win.style.lon);
        // In the far north and south the sun can stay up, or down, all day.
        var none = win.sunTimes.rise === undefined;
        win.sunRise = none ? "\u2013" : win.timeText(win.sunTimes.rise);
        win.sunSet = none ? "\u2013" : win.timeText(win.sunTimes.set);
        win.moveSun(now.getTime());
    }
    function moveSun(ms) {
        if (!win.sunTimes) return;
        // Every five minutes is as fine as the arc shows.
        ms = Math.floor(ms / 300000) * 300000;
        win.dayPart = win.sunTimes.rise === undefined ? (win.sunTimes.up ? 0.5 : -1) : (ms - win.sunTimes.rise) / (win.sunTimes.set - win.sunTimes.rise);
    }

    // ---- weather ----------------------------------------------------------

    property bool hasWeather: false
    property string condition: ""
    property int temp: 0
    property bool hasRange: false
    property real warmth: 0.5   // where the temperature is between today's low and high

    property var icons: ({ "sunny": 1, "clear-night": 1, "partlycloudy": 1, "cloudy": 1, "fog": 1, "rainy": 1,
                           "pouring": 1, "snowy": 1, "snowy-rainy": 1, "hail": 1, "lightning": 1,
                           "lightning-rainy": 1, "windy": 1, "windy-variant": "windy" })
    function iconOf(name) {
        var i = win.icons[name];
        return !i ? "" : "wx-" + (i === 1 ? name : i) + ".png";
    }
    function degrees(n) { return (n < 0 ? "\u2212" + (-n) : "" + n) + "\u00b0"; }

    function takeWeather(d) {
        if (!d || !d.ok || typeof d.temp !== "number") { win.hasWeather = false; return; }
        win.condition = d.condition || "";
        win.temp = Math.round(d.temp);
        win.hasRange = typeof d.low === "number" && typeof d.high === "number" && d.high > d.low;
        if (win.hasRange) win.warmth = Math.max(0, Math.min(1, (d.temp - d.low) / (d.high - d.low)));
        win.hasWeather = true;
    }
    function readWeather() {
        var xhr = new XMLHttpRequest();
        xhr.onreadystatechange = function () {
            if (xhr.readyState !== 4) return;
            var d = null;
            try { d = JSON.parse(xhr.responseText); } catch (e) {}
            // A read that failed keeps what is shown; the server drops old weather itself.
            if (d) win.takeWeather(d);
        };
        xhr.open("GET", win.weatherUrl, true);
        xhr.send();
    }
    Timer { interval: 300000; running: true; repeat: true; onTriggered: win.readWeather() }

    // ---- changes made while it runs ---------------------------------------

    property var asking: null
    property int waited: 0

    // Once a second, one at a time; every ten seconds while there is no answer.
    function askChoice() {
        if (win.asking) {
            if (++win.waited < 10) return;
            var old = win.asking;
            win.asking = null;
            old.abort();
        }
        var xhr = new XMLHttpRequest();
        win.asking = xhr;
        win.waited = 0;
        xhr.onreadystatechange = function () {
            if (xhr.readyState !== 4 || win.asking !== xhr) return;
            win.asking = null;
            var d = null;
            try { d = JSON.parse(xhr.responseText); } catch (e) {}
            var good = !!d && d.ok === true && typeof d.choice === "string" && d.choice !== "";
            choiceTimer.interval = good ? 1000 : 10000;
            if (good && d.choice !== win.design) { win.design = d.choice; win.tick(); }
        };
        xhr.open("GET", win.choiceUrl, true);
        xhr.send();
    }
    Timer { id: choiceTimer; interval: 1000; running: /^http/.test(win.choiceUrl); repeat: true; onTriggered: win.askChoice() }

    // ---- the clock --------------------------------------------------------

    Item {
        id: clock
        width: Design.diameter(win.style)
        height: width

        // Everything but the hands, drawn once and kept.
        Item {
            id: dial
            width: 860; height: 860
            scale: clock.width / 860
            transformOrigin: Item.TopLeft
            layer.enabled: true
            // It is mostly between two pixels. At half as large again its fine
            // lines stay as sharp there as on a whole one.
            layer.smooth: true
            layer.textureSize: Qt.size(clock.width * 1.5, clock.height * 1.5)

            MetalPart { id: bezel; z: 2; from: win.style.bezel === "none" ? "" : "bezel-" + win.style.bezel + ".png"; dark: win.metal[0]; mid: win.metal[1]; shine: win.metal[2]; lume: Design.LUME }
            Item {
                id: face
                width: 860; height: 860
                scale: Design.inner(win.style)
                ShaderEffect {
                    id: ground
                    visible: win.style.ground !== "plain"
                    anchors.fill: parent
                    property variant source: groundPicture
                    property color first: Design.TINTS[win.style.tint][0]
                    property color second: Design.TINTS[win.style.tint][1]
                    property real edge: Design.field(win.style) / 430
                    property real rim: Design.rim(win.style)
                    property real below: win.style.layout === "horizon" && !Design.picture(win.style) ? 0.62 : 0
                    Image { id: groundPicture; visible: false; mipmap: true; source: win.style.ground !== "plain" ? "ground-" + win.style.ground + ".jpg" : "" }
                    fragmentShader: "
                        varying highp vec2 qt_TexCoord0;
                        uniform sampler2D source;
                        uniform lowp float qt_Opacity;
                        uniform lowp vec4 first;
                        uniform lowp vec4 second;
                        uniform mediump float edge;
                        uniform mediump float rim;
                        uniform mediump float below;
                        void main() {
                            mediump vec3 c = texture2D(source, qt_TexCoord0).rgb;
                            // The dim parts are lifted most: a TV turned down shows them as black.
                            c *= 1.15 * pow(max(max(c.r, c.g), max(c.b, 0.004)), -0.2);
                            highp vec2 p = (qt_TexCoord0 - 0.5) * 2.0;
                            highp float r = length(p);
                            mediump float k = mix(1.0, rim, smoothstep(edge - 0.002, edge + 0.002, r)) * (1.0 - below * smoothstep(0.22, 0.42, p.y));
                            gl_FragColor = vec4((c.r * first.rgb + c.g * second.rgb + c.b) * k, 1.0) * step(r, 1.0) * qt_Opacity;
                        }"
                }
                Rectangle {
                    visible: !Design.picture(win.style) && win.style.marks !== "none" && Design.field(win.style) < 400
                    width: 2 * Design.field(win.style); height: width; radius: width / 2
                    anchors.centerIn: parent
                    color: "transparent"; antialiasing: true
                    border.width: 1.5; border.color: Qt.darker(win.metal[1], 1.25)
                }
                MetalPart { from: win.style.track === "none" ? "" : "track-" + win.style.track + ".png"; dark: win.metal[0]; mid: win.metal[1]; shine: win.metal[2] }
                MetalPart { from: win.style.marks === "none" ? "" : "marks-" + win.style.marks + ".png"; dark: win.metal[0]; mid: win.metal[1]; shine: win.metal[2]; lume: Design.LUME }
                Repeater {
                    model: Design.slots(win.style)
                    Info { look: win; what: modelData; place: Design.places(win.style)[index] }
                }
        }
        }

        Item {
            x: clock.width / 2; y: x
            scale: clock.width / 860 * Design.inner(win.style)
            transformOrigin: Item.TopLeft
            // The hour of the day on the bezel's twenty-four.
            MetalPart {
                from: win.style.bezel === "day" ? "hand-day.png" : ""
                x: -20; y: -340
                dark: win.accent; mid: win.accent; shine: win.accent
                transform: Rotation { origin.x: 20; origin.y: 340; angle: win.dayAngle }
            }
            Repeater {
                model: Design.slots(win.style)
                Rectangle {
                    property var place: Design.places(win.style)[index]
                    visible: modelData === "seconds" && place.how === "counter"
                    width: 2.6; height: place.r * 0.92; radius: 1.3; antialiasing: true
                    x: place.x - width / 2; y: place.y - place.r * 0.72
                    color: win.accent
                    transform: Rotation { origin.x: 1.3; origin.y: place.r * 0.72; angle: win.secondAngle }
                }
            }
            Hand { look: win; part: "hour"; angle: win.hourAngle; pivot: Design.PIVOTS[win.style.hands][0]; depth: 4 }
            Hand { look: win; part: "minute"; angle: win.minuteAngle; lit: win.minuteLight; pivot: Design.PIVOTS[win.style.hands][1]; depth: 6.5 }
            MetalPart {
                from: win.style.second === "none" ? "" : "second-" + win.style.second + ".png"
                x: -14; y: -396
                dark: win.accent; mid: win.accent; shine: win.accent
                transform: Rotation { origin.x: 14; origin.y: 396; angle: win.secondAngle }
            }
            MetalPart { from: "cap.png"; x: -12; y: -12; dark: win.metal[0]; mid: win.metal[1]; shine: win.metal[2] }
        }

        // Dim is about two thirds of bright. Over the clock only: the rest is black.
        Rectangle {
            visible: win.level === 0
            anchors.fill: parent
            color: "black"
            opacity: 0.35
        }
    }

    Component.onCompleted: { readDateFormat(); tick(); readWeather(); }
}
