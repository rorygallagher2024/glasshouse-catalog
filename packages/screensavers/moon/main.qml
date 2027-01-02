import QtQuick 2.4
import Eos.Window 0.1

/*
 * Tonight's moon, in its real phase, drifting over a few faint stars.
 *
 * The phase comes from the TV's clock. The surface is a picture drawn for this,
 * from the places and sizes of the moon's seas and its brightest craters. The
 * sun is put on it every ten minutes; between those, only the finished moon moves.
 */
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
    property string choice: "__TVWEB_CHOICE__"

    readonly property int size: 660
    property real elongation: 180
    property real t: Math.random() * 10000

    // How far the moon is ahead of the sun along the sky, in degrees: 0 new, 90 first quarter, 180 full.
    // The larger terms of Meeus, Astronomical Algorithms, chapter 47: within about half a degree.
    function moonAhead(ms) {
        var T = (ms / 86400000 + 2440587.5 - 2451545) / 36525, r = Math.PI / 180;
        var D = 297.8501921 + 445267.1114034 * T, M = (357.5291092 + 35999.0502909 * T) * r;
        var A = (134.9633964 + 477198.8675055 * T) * r, F = (93.272095 + 483202.0175233 * T) * r, d = D * r;
        var e = D + 6.289 * Math.sin(A) + 1.274 * Math.sin(2 * d - A) + 0.658 * Math.sin(2 * d) + 0.214 * Math.sin(2 * A)
            - 0.185 * Math.sin(M) - 0.114 * Math.sin(2 * F) + 0.059 * Math.sin(2 * d - 2 * A)
            + 0.057 * Math.sin(2 * d - M - A) + 0.053 * Math.sin(2 * d + A) + 0.046 * Math.sin(2 * d - M)
            - 0.041 * Math.sin(M - A) - 0.035 * Math.sin(d) - 0.030 * Math.sin(M + A)
            - 1.915 * Math.sin(M) - 0.020 * Math.sin(2 * M);
        return ((e % 360) + 360) % 360;
    }

    Item {
        id: stars
        width: win.width + 400
        height: win.height
        x: -200 + 190 * Math.sin(win.t * 0.0021)
        Repeater {
            model: 90
            Rectangle {
                property real glow: Math.random()
                x: Math.random() * stars.width
                y: Math.random() * stars.height
                width: glow > 0.85 ? 3 : 2
                height: width
                radius: width / 2
                color: index % 5 === 0 ? "#ffe9d0" : "#dfe8ff"
                opacity: (0.12 + 0.45 * glow * glow) * (win.level ? 1 : 0.65)
            }
        }
    }

    // The ground, drawn once for all TVs as it takes a B8 over ten seconds. Red is how light it is, green its height.
    Image {
        id: ground
        source: "ground.png"
        visible: false
        onStatusChanged: if (status === Image.Ready) win.light()
    }

    // The ground with the sun on it, where the sun is now.
    ShaderEffect {
        id: lit
        width: win.size
        height: win.size
        visible: false
        property variant map: ground
        property real ahead: win.elongation * Math.PI / 180
        property real bright: win.level ? 0.92 : 0.60
        property real south: win.choice === "south" ? -1.0 : 1.0
        property real px: 2.02 / win.size
        fragmentShader: "
            precision highp float;
            varying vec2 qt_TexCoord0;
            uniform float qt_Opacity;
            uniform sampler2D map;
            uniform float ahead;
            uniform float bright;
            uniform float south;
            uniform float px;

            float high(vec2 p) { return texture2D(map, vec2(p.x, -p.y) / 2.02 + 0.5).g; }

            void main() {
                vec2 p = (qt_TexCoord0 * 2.0 - 1.0) * vec2(1.0, -1.0) * 1.01 * south;
                float r = length(p);
                float edge = 1.0 - smoothstep(1.0 - px * 1.2, 1.0, r);
                if (edge <= 0.0) { gl_FragColor = vec4(0.0); return; }
                vec3 n = vec3(p, sqrt(max(1.0 - r * r, 0.0004)));
                vec3 sun = vec3(sin(ahead), 0.026, -cos(ahead));
                float e = 0.0030;
                float dx = high(p + vec2(e, 0.0)) - high(p - vec2(e, 0.0));
                float dy = high(p + vec2(0.0, e)) - high(p - vec2(0.0, e));
                // A high sun flattens the ground, as it does on the real one.
                float relief = mix(3.6, 0.42, smoothstep(0.05, 0.75, dot(n, sun))) * smoothstep(1.0, 0.86, r);
                vec3 b = normalize(n - vec3(dx, dy, 0.0) * relief);
                float flat0 = dot(n, sun);
                float mu0 = max(dot(b, sun), 0.0) * smoothstep(-0.05, 0.04, flat0);
                float mu = max(n.z, 0.05);
                float light = 1.9 * mu0 / (mu0 + mu + 0.05) * (0.72 + 0.28 * smoothstep(0.0, 0.5, mu0));
                float c = texture2D(map, vec2(p.x, -p.y) / 2.02 + 0.5).r;
                // The earth's light on the dark side, strongest at new moon.
                float shine = 0.075 * pow(0.5 + 0.5 * cos(ahead), 1.5);
                vec3 col = vec3(1.0, 0.965, 0.905) * pow(c, 1.25) * min(light, 1.25) + vec3(0.55, 0.72, 1.0) * c * shine;
                col = col / (1.0 + 0.10 * col) * bright;
                gl_FragColor = vec4(min(col, 1.0) * edge, edge) * qt_Opacity;
            }"
    }
    ShaderEffectSource {
        id: moon
        sourceItem: lit
        textureSize: Qt.size(win.size, win.size)
        live: false
        smooth: true
        width: win.size
        height: win.size
        opacity: 0
        x: (win.width - width) * (0.5 + 0.5 * Math.sin(win.t * 0.0047))
        y: (win.height - height) * (0.5 + 0.5 * Math.sin(win.t * 0.0073 + 1.0))
    }

    function light() {
        win.elongation = win.moonAhead(Date.now());
        moon.scheduleUpdate();
    }

    Timer {
        interval: 50
        repeat: true
        running: ground.status === Image.Ready && moon.opacity < 1
        onTriggered: moon.opacity = Math.min(1, moon.opacity + 0.03)
    }
    Timer { interval: 600000; repeat: true; running: true; onTriggered: win.light() }
    Timer { interval: 50; repeat: true; running: true; onTriggered: win.t += 0.05 }
}
