import QtQuick 2.4
import "Design.js" as Design

// One piece of information on the dial: the date, the weather, the moon or the
// sun, in a counter, as text over the center, as a line or in a window.
Item {
    id: info
    property var look: null
    property var place: ({ how: "text", x: 0, y: 0 })
    property string what: "none"
    readonly property bool counter: place.how === "counter"
    readonly property bool inWindow: place.how === "window"
    readonly property real k: counter ? place.r / 90 : 1
    readonly property bool shown: what === "date" || what === "moon" || (what === "weather" && look.hasWeather) || (what === "sun" && look.hasSun) || (what === "seconds" && counter)

    x: 430 + place.x
    y: 430 + place.y
    visible: what !== "none" && (shown || counter)

    MetalPart {
        visible: info.counter
        from: info.counter ? "subdial.png" : ""
        scale: info.k
        x: -width / 2; y: -height / 2
        dark: info.look.metal[0]; mid: info.look.metal[1]; shine: info.look.metal[2]
    }
    MetalPart {
        visible: info.inWindow
        from: info.inWindow ? "window.png" : ""
        x: -width / 2; y: -height / 2
        dark: info.look.metal[0]; mid: info.look.metal[1]; shine: info.look.metal[2]; lume: Design.LUME
    }

    // ---- date ----
    Item {
        visible: info.what === "date"
        Item {
            visible: info.counter
            scale: info.k
            Line { look: info.look; y: -56; size: 25; room: 128; color: info.look.inkSoft; text: info.look.monthFirst ? info.look.month : info.look.weekday }
            Line { look: info.look; y: 1; size: 72; room: 130; text: info.look.dayNumber }
            Line { look: info.look; y: 51; size: 25; room: 128; color: info.look.inkSoft; text: info.look.monthFirst ? info.look.weekday : info.look.month }
        }
        Item {
            visible: info.place.how === "text"
            Line { look: info.look; y: -18; size: 35; room: Design.room(info.look.style, info.place.y - 18); spacing: info.look.joined ? 0 : 7; text: info.look.upper(info.look.weekday) }
            Line { look: info.look; y: 26; size: 29; room: 380; spacing: info.look.joined ? 0 : 2; color: info.look.inkSoft; text: info.look.dayAndMonth }
        }
        Line {
            visible: info.place.how === "line"
            look: info.look; size: info.place.big ? 38 : 32; room: Design.room(info.look.style, info.place.y)
            spacing: info.look.joined ? 0 : 1; color: info.place.big ? info.look.ink : info.look.inkSoft; text: info.look.capital(info.look.wholeDate)
        }
        Line { visible: info.inWindow; look: info.look; size: 54; room: 82; color: "#14161a"; text: info.look.dayNumber }
    }

    // ---- weather ----
    Item {
        visible: info.what === "weather" && info.look.hasWeather
        Item {
            visible: info.counter
            scale: info.k
            Icon { look: info.look; y: -44; size: 68 }
            Degrees { look: info.look; y: 12; size: 56 }
            Repeater {
                model: info.look.hasRange ? 21 : 0
                Item {
                    rotation: 230 - index * 5
                    Rectangle {
                        x: -0.8; y: -78; width: 1.6; height: index % 10 === 0 ? 9 : 5; antialiasing: true
                        color: index / 20 <= info.look.warmth ? info.look.accent : info.look.inkSoft
                        opacity: index / 20 <= info.look.warmth ? 1 : 0.55
                    }
                }
            }
            Item {
                visible: info.look.hasRange
                rotation: 230 - info.look.warmth * 100
                Rectangle { x: -4; y: -71; width: 8; height: 8; rotation: 45; antialiasing: true; color: info.look.accent }
            }
        }
        Row {
            visible: !info.counter && !info.inWindow
            spacing: 14
            x: -width / 2; y: -height / 2
            height: 72
            Item { width: 72; height: 72; Icon { look: info.look; x: 36; y: 36; size: info.place.big || info.place.how === "text" ? 74 : 54 } }
            Text { height: 72; verticalAlignment: Text.AlignVCenter; font.family: info.look.face; font.pixelSize: info.place.big || info.place.how === "text" ? 58 : 40; color: info.look.ink; text: info.look.degrees(info.look.temp) }
        }
        Line { visible: info.inWindow; look: info.look; size: 46; room: 82; color: "#14161a"; text: info.look.degrees(info.look.temp) }
    }

    // ---- small seconds: the scale; their hand turns with the others ----
    Repeater {
        model: info.what === "seconds" && info.counter ? 60 : 0
        Item {
            scale: info.k
            rotation: index * 6
            Rectangle { x: -width / 2; y: -80; width: index % 5 ? 1 : 2.2; height: index % 15 ? (index % 5 ? 5 : 8) : 13; antialiasing: true; color: index % 5 ? info.look.inkSoft : info.look.ink }
        }
    }

    // ---- moon ----
    ShaderEffect {
        visible: info.what === "moon"
        property variant source: moonPicture
        property real edge: Math.cos(2 * Math.PI * info.look.moon)
        property real side: (info.look.moon < 0.5) === (info.look.style.lat === undefined || info.look.style.lat >= 0) ? 1 : -1
        width: moonPicture.implicitWidth; height: moonPicture.implicitHeight
        x: -width / 2; y: -height / 2
        scale: info.counter ? info.k * 0.98 : info.inWindow ? 0.38 : info.place.how === "text" ? 0.7 : 0.5
        Image { id: moonPicture; visible: false; mipmap: true; source: info.what === "moon" ? "moon.png" : "" }
        fragmentShader: "
            varying highp vec2 qt_TexCoord0;
            uniform sampler2D source;
            uniform lowp float qt_Opacity;
            uniform mediump float edge;
            uniform mediump float side;
            void main() {
                mediump vec4 t = texture2D(source, qt_TexCoord0);
                mediump vec2 p = (qt_TexCoord0 - 0.5) * 2.0 / 0.957;
                mediump float w = sqrt(max(0.0, 1.0 - p.y * p.y));
                mediump float lit = smoothstep(-0.05, 0.13, p.x * side - edge * w);
                gl_FragColor = vec4(t.rgb * vec3(0.93, 0.90, 0.83) * (0.045 + 0.88 * lit), t.a) * qt_Opacity;
            }"
    }

    // ---- sun ----
    Item {
        visible: info.what === "sun" && info.look.hasSun
        Item {
            visible: info.counter
            scale: info.k
            // The day's arc over the horizon, and the sun where it is on it.
            Repeater {
                model: 25
                Item {
                    y: 0
                    rotation: -90 + index * 7.5
                    Rectangle {
                        property bool past: index / 24 <= info.look.dayPart
                        x: -1.2; y: -58; width: 2.4; height: 2.4; radius: 1.2
                        color: past ? info.look.accent : info.look.inkSoft; opacity: past ? 1 : 0.6
                    }
                }
            }
            Rectangle { x: -72; y: 5; width: 144; height: 1.4; color: info.look.inkSoft; opacity: 0.7; antialiasing: true }
            Item {
                visible: info.look.dayPart > 0 && info.look.dayPart < 1
                rotation: -90 + info.look.dayPart * 180
                Rectangle { x: -7; y: -64; width: 14; height: 14; radius: 7; color: info.look.accent }
            }
            Line { look: info.look; y: 27; size: 27; room: 128; text: info.look.sunRise }
            Line { look: info.look; y: 55; size: 27; room: 96; color: info.look.inkSoft; text: info.look.sunSet }
            Icon { look: info.look; y: -20; size: 40; name: info.look.dayPart > 0 && info.look.dayPart < 1 ? "sunny" : "clear-night" }
        }
        Row {
            visible: !info.counter && !info.inWindow
            spacing: 12
            x: -width / 2; y: -24
            Item { width: 48; height: 48; Icon { look: info.look; x: 24; y: 24; size: 50; name: "sunny" } }
            Text { height: 48; verticalAlignment: Text.AlignVCenter; font.family: info.look.face; font.pixelSize: info.place.big || info.place.how === "text" ? 38 : 32; color: info.look.ink; text: info.look.sunRise + " \u2013 " + info.look.sunSet }
        }
        Line { visible: info.inWindow; look: info.look; size: 32; room: 82; color: "#14161a"; text: info.look.dayPart < 0 || info.look.dayPart > 1 ? info.look.sunRise : info.look.sunSet }
    }
}
