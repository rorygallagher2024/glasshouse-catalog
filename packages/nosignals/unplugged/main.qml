import QtQuick 2.4

/*
 * Unplugged: an HDMI cable hangs from the top of the screen and sways, its
 * plug sparking now and then. The cable's top drifts across the whole width
 * and its length changes over minutes, so nothing stays in one place.
 */
Item {
    id: root
    property string headingText: "No Signal"
    property bool hidesLg: true

    property real u: height / 1080
    property real t: Math.random() * 1000
    property int segments: 26

    // The cable: its top (a), a lagging middle (c) and the plug (p), as a
    // quadratic curve.
    property real swing: 0.22 * Math.sin(t * 0.85) + 0.05 * Math.sin(t * 0.31)
    property real lag: 0.22 * Math.sin(t * 0.85 - 0.7) * 0.55
    property real len: height * (0.5 + 0.08 * Math.sin(t * 0.017))
    property real ax: width * (0.5 + 0.36 * Math.sin(t * 0.011) + 0.06 * Math.sin(t * 0.029))
    property real ay: -30 * u
    property real cx: ax + 0.55 * len * Math.sin(lag)
    property real cy: ay + 0.55 * len * Math.cos(lag) + 40 * u
    property real px: ax + len * Math.sin(swing)
    property real py: ay + len * Math.cos(swing)
    property real plugAngle: Math.atan2(py - cy, px - cx)

    // A slow colour for the plug's light, so it turns over time.
    property real hue: (t * 0.004) % 1

    function bx(s) { var r = 1 - s; return r * r * ax + 2 * r * s * cx + s * s * px; }
    function by(s) { var r = 1 - s; return r * r * ay + 2 * r * s * cy + s * s * py; }

    Rectangle { anchors.fill: parent; color: "black" }

    // The cable, drawn as short rounded pieces along the curve.
    Repeater {
        model: root.segments
        Rectangle {
            property real s0: index / root.segments
            property real s1: (index + 1) / root.segments
            property real x0: root.bx(s0)
            property real y0: root.by(s0)
            property real x1: root.bx(s1)
            property real y1: root.by(s1)
            property real seg: Math.sqrt((x1 - x0) * (x1 - x0) + (y1 - y0) * (y1 - y0))
            width: seg + 10 * root.u
            height: 14 * root.u
            radius: height / 2
            color: "#2e2e2e"
            antialiasing: true
            x: (x0 + x1) / 2 - width / 2
            y: (y0 + y1) / 2 - height / 2
            rotation: Math.atan2(y1 - y0, x1 - x0) * 180 / Math.PI
        }
    }

    // The plug, turned to follow the end of the cable.
    Item {
        id: plug
        width: 58 * root.u
        height: 118 * root.u
        x: root.px - width / 2
        y: root.py
        transformOrigin: Item.Top
        rotation: root.plugAngle * 180 / Math.PI - 90

        // Strain relief where the cable meets the housing.
        Rectangle {
            width: 22 * root.u; height: 20 * root.u; radius: 6 * root.u
            x: (parent.width - width) / 2; y: -6 * root.u
            color: "#2a2a2a"; antialiasing: true
        }
        // Housing.
        Rectangle {
            id: housing
            width: parent.width; height: 70 * root.u; radius: 12 * root.u
            y: 10 * root.u
            color: "#333333"; antialiasing: true
            Rectangle {
                width: parent.width * 0.6; height: 3 * root.u; radius: height / 2
                x: (parent.width - width) / 2; y: parent.height * 0.32
                color: "#3d3d3d"
            }
            Rectangle {
                width: parent.width * 0.6; height: 3 * root.u; radius: height / 2
                x: (parent.width - width) / 2; y: parent.height * 0.5
                color: "#3d3d3d"
            }
            // Its light, slowly changing colour.
            Rectangle {
                width: 7 * root.u; height: width; radius: width / 2
                x: (parent.width - width) / 2; y: parent.height * 0.72
                color: Qt.hsla(root.hue, 0.6, 0.35, 1)
                opacity: 0.5 + 0.3 * Math.sin(root.t * 2.1)
            }
        }
        // The metal connector: wider at the top, as an HDMI plug is.
        Rectangle {
            id: shell
            width: 44 * root.u; height: 30 * root.u; radius: 3 * root.u
            x: (parent.width - width) / 2; y: housing.y + housing.height - 2 * root.u
            color: "#5a5a5a"; antialiasing: true
            Rectangle {
                width: parent.width * 0.74; height: 7 * root.u; radius: 2 * root.u
                x: (parent.width - width) / 2; y: parent.height * 0.42
                color: "#1e1e1e"
            }
        }
        // The narrower lower corners of the connector.
        Rectangle {
            width: 8 * root.u; height: 8 * root.u
            x: shell.x - 3 * root.u; y: shell.y + shell.height - 5 * root.u
            rotation: 45; color: "black"; antialiasing: true
        }
        Rectangle {
            width: 8 * root.u; height: 8 * root.u
            x: shell.x + shell.width - 5 * root.u; y: shell.y + shell.height - 5 * root.u
            rotation: 45; color: "black"; antialiasing: true
        }
    }

    // Sparks from the connector's tip, a few at a time.
    property real tipX: root.px - Math.sin(plug.rotation * Math.PI / 180) * 112 * root.u
    property real tipY: root.py + Math.cos(plug.rotation * Math.PI / 180) * 112 * root.u
    property real nextBurst: t + 3 + Math.random() * 5

    Repeater {
        id: sparks
        model: 10
        Rectangle {
            property real vx: 0
            property real vy: 0
            property real life: 0
            width: 5 * root.u; height: width; radius: width / 2
            color: Qt.hsla(0.11 + 0.04 * Math.random(), 0.9, 0.6, 1)
            opacity: life * 0.8
            visible: life > 0
        }
    }

    function burst() {
        for (var i = 0; i < sparks.count; i++) {
            var sp = sparks.itemAt(i);
            var a = Math.random() * Math.PI * 2;
            var v = (2 + Math.random() * 5) * u;
            sp.x = tipX; sp.y = tipY;
            sp.vx = Math.cos(a) * v;
            sp.vy = Math.sin(a) * v - 2 * u;
            sp.life = 0.6 + Math.random() * 0.4;
        }
    }

    function stepSparks() {
        for (var i = 0; i < sparks.count; i++) {
            var sp = sparks.itemAt(i);
            if (sp.life <= 0) continue;
            sp.x += sp.vx; sp.y += sp.vy;
            sp.vy += 0.35 * u;
            sp.life -= 0.045;
        }
    }

    // LG's own "No Signal" words, low and quiet, drifting slowly.
    Text {
        text: root.headingText
        color: "#5a5a5a"
        font.pixelSize: Math.round(34 * root.u)
        x: (root.width - width) * (0.5 + 0.4 * Math.sin(root.t * 0.023 + 1.7))
        y: root.height * (0.86 + 0.05 * Math.sin(root.t * 0.019))
    }

    Timer {
        interval: 33; running: true; repeat: true
        onTriggered: {
            root.t += 0.033;
            if (root.t >= root.nextBurst) {
                root.burst();
                // Sometimes a second crackle just after the first.
                root.nextBurst = root.t + (Math.random() < 0.3 ? 0.4 : 6 + Math.random() * 8);
            }
            root.stepSparks();
        }
    }
}
