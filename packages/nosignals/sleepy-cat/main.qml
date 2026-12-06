import QtQuick 2.4

/*
 * Sleepy cat: a cat curled up asleep while the input has no signal. It
 * breathes, flicks an ear now and then, and z's drift up from it. Every few
 * minutes it fades away and settles somewhere else, sometimes facing the
 * other way, and its fur turns slowly between ginger and grey.
 */
Item {
    id: root
    property string headingText: "No Signal"
    property bool hidesLg: true

    property real u: height / 1080
    property real t: Math.random() * 1000

    // Breathing, about one breath every four seconds.
    property real breath: 1 + 0.035 * (0.5 + 0.5 * Math.sin(t * 2 * Math.PI / 4.2))
    // An ear flick: 0 at rest, up to 1 for a moment.
    property real twitchAt: -100
    property real twitch: {
        var e = t - twitchAt;
        return e > 0 && e < 0.7 ? Math.abs(Math.sin(e * Math.PI * 3)) * (1 - e / 0.7) : 0;
    }
    property real nextTwitch: t + 4 + Math.random() * 10
    property real tailT: t * 0.5

    // Fur colour, from ginger to a grey tabby and back over a few minutes.
    property real mix: 0.5 + 0.5 * Math.sin(t * 0.0045)
    property color fur: Qt.hsla(0.075, 0.45 * mix + 0.06 * (1 - mix), 0.27, 1)
    property color stripe: Qt.hsla(0.07, 0.4 * mix + 0.05 * (1 - mix), 0.2, 1)
    property color inner: Qt.hsla(0.02, 0.25, 0.24, 1)

    // Where the cat is, and which way it faces.
    property real catW: 470 * u
    property real catH: 300 * u
    property real spotX: (width - catW) * (0.2 + 0.6 * Math.random())
    property real spotY: 260 * u + (height - catH - 420 * u) * Math.random()
    property bool mirrored: Math.random() < 0.5
    property real nextMove: t + 140 + Math.random() * 60

    Rectangle { anchors.fill: parent; color: "black" }

    Item {
        id: cat
        width: root.catW
        height: root.catH
        // A slight drift on top of the spot it settled in.
        x: root.spotX + 18 * root.u * Math.sin(root.t * 0.05)
        y: root.spotY + 10 * root.u * Math.sin(root.t * 0.037)
        opacity: 1
        Behavior on opacity { NumberAnimation { duration: 2000 } }
        transform: Scale { origin.x: cat.width / 2; xScale: root.mirrored ? -1 : 1 }

        // Drawn at 1080p sizes and scaled to the screen.
        Item {
            width: 470; height: 300
            scale: root.u
            transformOrigin: Item.TopLeft

            // Shadow.
            Rectangle {
                x: 30; y: 262; width: 410; height: 30; radius: 15
                color: "#0b0b0b"
            }

            // Body, breathing from the ground up: a rounded haunch at the
            // back, the middle, and the shoulder by the head, overlapping so
            // the back curves down towards the head.
            Item {
                width: 470; height: 300
                transform: Scale { origin.y: 262; yScale: root.breath }

                Rectangle { x: 250; y: 70; width: 190; height: 190; radius: 95; color: root.fur; antialiasing: true }
                Rectangle { x: 150; y: 85; width: 220; height: 170; radius: 85; color: root.fur; antialiasing: true }
                Rectangle { x: 105; y: 120; width: 150; height: 140; radius: 70; color: root.fur; antialiasing: true }

                // Tabby stripes across the back, each kept inside the outline.
                Repeater {
                    model: [
                        { x: 205, y: 112, r: -24, h: 36 },
                        { x: 242, y: 103, r: -12, h: 42 },
                        { x: 281, y: 100, r: -2, h: 46 },
                        { x: 320, y: 92, r: 8, h: 46 },
                        { x: 360, y: 90, r: 20, h: 44 },
                        { x: 398, y: 108, r: 36, h: 38 }
                    ]
                    Rectangle {
                        x: modelData.x - width / 2; y: modelData.y
                        width: 11; height: modelData.h; radius: 5.5
                        transformOrigin: Item.Top
                        rotation: modelData.r
                        color: root.stripe
                        antialiasing: true
                    }
                }
                // A lighter flank where the body turns towards the floor.
                Rectangle {
                    x: 220; y: 190; width: 150; height: 52; radius: 26
                    color: Qt.lighter(root.fur, 1.12)
                    opacity: 0.5
                    antialiasing: true
                }
            }

            // Tail, wrapped round the front, its tip moving a little.
            Repeater {
                id: tail
                model: 14
                Rectangle {
                    function bx(s) { var r = 1 - s; return r * r * 405 + 2 * r * s * 300 + s * s * (165 + 14 * Math.sin(root.tailT)); }
                    function by(s) { var r = 1 - s; return r * r * 228 + 2 * r * s * 305 + s * s * (262 - 6 * Math.sin(root.tailT * 1.3)); }
                    property real s0: index / 14
                    property real s1: (index + 1) / 14
                    property real x0: bx(s0)
                    property real y0: by(s0)
                    property real x1: bx(s1)
                    property real y1: by(s1)
                    width: Math.sqrt((x1 - x0) * (x1 - x0) + (y1 - y0) * (y1 - y0)) + 14
                    height: 30 - index * 0.8
                    radius: height / 2
                    x: (x0 + x1) / 2 - width / 2
                    y: (y0 + y1) / 2 - height / 2
                    rotation: Math.atan2(y1 - y0, x1 - x0) * 180 / Math.PI
                    color: index > 10 ? root.stripe : root.fur
                    antialiasing: true
                }
            }

            // Front paws, under the chin.
            Rectangle { x: 52; y: 236; width: 62; height: 30; radius: 15; color: root.fur; antialiasing: true }
            Rectangle { x: 104; y: 241; width: 58; height: 27; radius: 13; color: root.fur; antialiasing: true }

            // Head, resting on the paws and rising a little with each breath.
            Item {
                id: head
                x: 40; width: 150; height: 128
                y: 118 - (root.breath - 1) * 70

                // Ears behind the head: squares turned on their corner.
                Rectangle {
                    x: 14; y: 4; width: 50; height: 50
                    rotation: 45 - 8; color: root.fur; antialiasing: true
                    Rectangle { x: 12; y: 12; width: 26; height: 26; color: root.inner; antialiasing: true }
                }
                Rectangle {
                    x: 84; y: 0; width: 50; height: 50
                    transformOrigin: Item.Bottom
                    rotation: 45 + 6 + 22 * root.twitch
                    color: root.fur; antialiasing: true
                    Rectangle { x: 12; y: 12; width: 26; height: 26; color: root.inner; antialiasing: true }
                }

                Rectangle {
                    y: 22; width: 150; height: 106; radius: 53
                    color: root.fur
                    antialiasing: true
                    clip: true
                    // Forehead stripes.
                    Rectangle { x: 62; y: -6; width: 7; height: 30; radius: 3; color: root.stripe }
                    Rectangle { x: 50; y: -4; width: 6; height: 24; radius: 3; rotation: -12; color: root.stripe }
                    Rectangle { x: 82; y: -4; width: 6; height: 24; radius: 3; rotation: 12; color: root.stripe }

                    // Closed eyes: the lower half of a thin ring.
                    Item {
                        x: 30; y: 50; width: 30; height: 12; clip: true
                        Rectangle { y: -18; width: 30; height: 30; radius: 15; color: "transparent"; border.width: 3; border.color: "#1c140e" }
                    }
                    Item {
                        x: 90; y: 50; width: 30; height: 12; clip: true
                        Rectangle { y: -18; width: 30; height: 30; radius: 15; color: "transparent"; border.width: 3; border.color: "#1c140e" }
                    }
                    // Nose.
                    Rectangle {
                        x: 69; y: 68; width: 12; height: 12; rotation: 45
                        color: "#6e4545"; antialiasing: true
                    }
                }

                // Whiskers.
                Repeater {
                    model: 4
                    Rectangle {
                        x: index < 2 ? -18 : 128
                        y: 92 + (index % 2) * 10
                        width: 40; height: 2
                        rotation: (index < 2 ? 1 : -1) * (index % 2 ? -6 : 6)
                        color: "#3a3a3a"
                        antialiasing: true
                    }
                }
            }
        }
    }

    // z's rising from the cat's head, one after another.
    Repeater {
        model: 3
        Text {
            property real phase: (root.t / 6 + index / 3) % 1
            property real headX: cat.x + (root.mirrored ? cat.width - 115 * root.u : 115 * root.u)
            text: "z"
            font.bold: true
            font.pixelSize: Math.round((22 + 30 * phase) * root.u)
            color: "#6a6a6a"
            opacity: cat.opacity * (phase < 0.2 ? phase / 0.2 : (1 - phase) / 0.8)
            x: headX + (root.mirrored ? -1 : 1) * (40 + 130 * phase + 12 * Math.sin(phase * 7)) * root.u - width / 2
            y: cat.y + (120 - 230 * phase) * root.u
        }
    }

    // LG's own "No Signal" words, quietly under the cat.
    Text {
        text: root.headingText
        color: "#555555"
        opacity: cat.opacity
        font.pixelSize: Math.round(32 * root.u)
        x: cat.x + (cat.width - width) / 2
        y: cat.y + cat.height + 24 * root.u
    }

    // Settling somewhere else: faded out, moved while unseen, faded in.
    Timer {
        id: resettle
        interval: 2300
        onTriggered: {
            root.spotX = (root.width - root.catW) * (0.08 + 0.84 * Math.random());
            root.spotY = 260 * root.u + Math.max(0, root.height - root.catH - 420 * root.u) * Math.random();
            root.mirrored = Math.random() < 0.5;
            cat.opacity = 1;
        }
    }

    Timer {
        interval: 33; running: true; repeat: true
        onTriggered: {
            root.t += 0.033;
            if (root.t >= root.nextTwitch) {
                root.twitchAt = root.t;
                root.nextTwitch = root.t + 8 + Math.random() * 22;
            }
            if (root.t >= root.nextMove) {
                root.nextMove = root.t + 140 + Math.random() * 60;
                cat.opacity = 0;
                resettle.start();
            }
        }
    }
}
