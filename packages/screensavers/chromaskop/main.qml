/*
 * Chromaskop screen saver: a colour hour clock, as a Glasshouse screen
 * saver. 12 colour sectors, a black disc with a slice cut out as the hour
 * hand, a gold bezel and arc lettering, drifting smoothly across the
 * screen.
 *
 * Three stacked canvases, all drawn in the original SVG design units
 * (centre 500,500; bezel radius 548) and scaled to a 380x380 item:
 *   dial  - bezel, dial and colour sectors (drawn once)
 *   hand  - the hour hand and centre disc (redrawn every 2 s)
 *   top   - the colour ring and arc lettering (drawn once)
 */
import QtQuick 2.4
import Eos.Window 0.1

WebOSWindow {
    id: win

    width: 1920
    height: 1080
    windowType: "_WEBOS_WINDOW_TYPE_SCREENSAVER"
    appId: "com.webos.app.screensaver"
    title: "Screen Saver"
    visible: true
    color: "black"

    // Dim or bright, written in when the screen saver is staged.
    property int level: __TVWEB_LEVEL__

    // Design units: centre (500, 500), bezel r=548.
    property real clockSize: 380
    property real scaleK: clockSize / 1116.0

    property var colors: [
        "#CCD65A", "#F5821F", "#E9DFE6", "#A61E4E", "#BE36AE", "#9018D8",
        "#0840E8", "#0E8A72", "#10B2D6", "#7D4A55", "#CBD9E3", "#D2B48C"
    ]

    // Continuous drift: a Lissajous path, never a jump. Different periods
    // and phases for x and y, so the clock wanders smoothly for hours.
    property real driftT: 0
    property real phaseX: Math.random() * Math.PI * 2
    property real phaseY: Math.random() * Math.PI * 2
    property real periodX: 180 + Math.random() * 60   // seconds
    property real periodY: 240 + Math.random() * 60   // seconds

    Component.onCompleted: {
        updateDrift();
        dialCanvas.requestPaint();
        topCanvas.requestPaint();
        handCanvas.requestPaint();
    }

    function updateDrift() {
        var ampX = (1920 - clockSize - 40) / 2;
        var ampY = (1080 - clockSize - 40) / 2;
        clockRoot.x = 20 + ampX + ampX * Math.sin(2 * Math.PI * driftT / periodX + phaseX);
        clockRoot.y = 20 + ampY + ampY * Math.cos(2 * Math.PI * driftT / periodY + phaseY);
    }

    // Design angle: 0 = up (12 o'clock), clockwise positive -> canvas angle.
    function rad(deg) { return (deg - 90) * Math.PI / 180.0; }

    function gradStops(ctx, stops, create) {
        var g = create;
        for (var i = 0; i < stops.length; i++)
            g.addColorStop(stops[i][0], stops[i][1]);
        return g;
    }

    function drawDial(ctx) {
        ctx.save();
        ctx.translate(clockSize / 2, clockSize / 2);
        ctx.scale(scaleK, scaleK);

        // Gold bezel: vertical gradient, light from above.
        var bezel = ctx.createLinearGradient(0, -548, 0, 548);
        gradStops(ctx, [[0, "#E9CF82"], [0.16, "#F6E29C"], [0.42, "#C99F4E"],
                        [0.68, "#94702F"], [0.87, "#6F5120"], [1, "#57400F"]], bezel);
        ctx.beginPath(); ctx.arc(0, 0, 548, 0, Math.PI * 2); ctx.fillStyle = bezel; ctx.fill();

        // Shine, top left.
        var shine = ctx.createRadialGradient(-90, -320, 0, -90, -320, 430);
        gradStops(ctx, [[0, "rgba(255,246,216,0.55)"], [0.35, "rgba(255,239,192,0.15)"],
                        [0.75, "rgba(255,239,192,0)"]], shine);
        ctx.beginPath(); ctx.arc(0, 0, 548, 0, Math.PI * 2); ctx.fillStyle = shine; ctx.fill();

        // Darker rounded outer edge.
        var edge = ctx.createRadialGradient(0, 0, 0, 0, 0, 548);
        gradStops(ctx, [[0.90, "rgba(0,0,0,0)"],
                        [0.965, "rgba(30,18,0,0.38)"], [1, "rgba(13,7,0,0.62)"]], edge);
        ctx.beginPath(); ctx.arc(0, 0, 548, 0, Math.PI * 2); ctx.fillStyle = edge; ctx.fill();

        // Contact shadow where bezel meets dial.
        var inner = ctx.createRadialGradient(0, 0, 0, 0, 0, 506);
        gradStops(ctx, [[0.955, "rgba(0,0,0,0.55)"], [1, "rgba(0,0,0,0)"]], inner);
        ctx.beginPath(); ctx.arc(0, 0, 506, 0, Math.PI * 2); ctx.fillStyle = inner; ctx.fill();

        // Dial.
        ctx.beginPath(); ctx.arc(0, 0, 490, 0, Math.PI * 2);
        ctx.fillStyle = "#060608"; ctx.fill();

        // Colour sectors to the centre, one per hour.
        for (var k = 0; k < 12; k++) {
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.arc(0, 0, 389, rad(k * 30 - 15), rad(k * 30 + 15));
            ctx.closePath();
            ctx.fillStyle = colors[k];
            ctx.fill();
        }
        ctx.restore();
    }

    function drawTop(ctx) {
        ctx.save();
        ctx.translate(clockSize / 2, clockSize / 2);
        ctx.scale(scaleK, scaleK);

        // Outer colour ring, always fully visible.
        for (var k = 0; k < 12; k++) {
            var a0 = rad(k * 30 - 15), a1 = rad(k * 30 + 15);
            ctx.beginPath();
            ctx.arc(0, 0, 420, a0, a1);
            ctx.lineTo(386 * Math.cos(a1), 386 * Math.sin(a1));
            ctx.arc(0, 0, 386, a1, a0, true);
            ctx.closePath();
            ctx.fillStyle = colors[k];
            ctx.fill();
        }

        drawArcText(ctx, "CHROMA▲SKOP", 448, 33, "#4F83AB", 0.12, false);
        drawArcText(ctx, "HOUR ONLY", 450, 20, "#45708E", 0.32, true);
        ctx.restore();
    }

    // Letters along an arc centred on the top, or on the bottom with
    // fromBottom, where they run the other way and are turned to stand
    // upright. phi is measured from the top, clockwise.
    function drawArcText(ctx, text, radius, fontSize, color, spacingEm, fromBottom) {
        ctx.font = "bold " + fontSize + "px sans-serif";
        ctx.fillStyle = color;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        var chars = text.split("");
        var advances = [];
        var total = 0;
        for (var i = 0; i < chars.length; i++) {
            var w = 0;
            try { w = ctx.measureText(chars[i]).width; } catch (e) { w = 0; }
            if (!(w > 0)) w = fontSize * 0.6;
            advances.push(w + spacingEm * fontSize);
            total += advances[i];
        }
        var acc = -total / 2;
        for (var j = 0; j < chars.length; j++) {
            var mid = acc + advances[j] / 2;
            acc += advances[j];
            var phi = fromBottom ? Math.PI - mid / radius : mid / radius;
            var x = radius * Math.sin(phi);
            var y = -radius * Math.cos(phi);
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(fromBottom ? phi + Math.PI : phi);
            if (chars[j] === "▲") {
                // Triangle, tip pointing outward.
                var s = fontSize * 0.75;
                ctx.beginPath();
                ctx.moveTo(0, -s * 0.55);
                ctx.lineTo(-s * 0.45, s * 0.40);
                ctx.lineTo(s * 0.45, s * 0.40);
                ctx.closePath();
                ctx.fill();
            } else {
                ctx.fillText(chars[j], 0, 0);
            }
            ctx.restore();
        }
    }

    function hourAngle() {
        var now = new Date();
        return ((now.getHours() % 12) + now.getMinutes() / 60
                + now.getSeconds() / 3600) * 30;
    }

    function drawHand(ctx) {
        var angle = hourAngle();
        ctx.save();
        ctx.translate(clockSize / 2, clockSize / 2);
        ctx.scale(scaleK, scaleK);
        // Full black disc.
        ctx.beginPath();
        ctx.arc(0, 0, 386, 0, Math.PI * 2);
        ctx.fillStyle = "#060608";
        ctx.fill();
        // Punch the 30-degree mouth, centred on the hour direction.
        ctx.globalCompositeOperation = "destination-out";
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, 386, rad(angle - 15), rad(angle + 15));
        ctx.closePath();
        ctx.fill();
        // Punch the centre hole.
        ctx.beginPath();
        ctx.arc(0, 0, 56, 0, Math.PI * 2);
        ctx.fill();
        // Small centre disc.
        ctx.globalCompositeOperation = "source-over";
        ctx.beginPath();
        ctx.arc(0, 0, 44, 0, Math.PI * 2);
        ctx.fillStyle = "#060608";
        ctx.fill();
        ctx.restore();
    }

    Item {
        id: clockRoot
        width: win.clockSize
        height: win.clockSize

        Canvas {
            id: dialCanvas
            anchors.fill: parent
            onPaint: win.drawDial(getContext("2d"))
        }
        Canvas {
            id: handCanvas
            anchors.fill: parent
            onPaint: win.drawHand(getContext("2d"))
        }
        Canvas {
            id: topCanvas
            anchors.fill: parent
            onPaint: win.drawTop(getContext("2d"))
        }

        // Dim as a veil over everything, so the hand stays opaque
        // against the sectors behind it.
        Rectangle {
            anchors.fill: parent
            color: "black"
            opacity: win.level > 0 ? 0 : 0.55
        }
    }

    // Hand: redrawn every 2 s — it moves only half a degree a minute.
    Timer {
        interval: 2000
        running: true
        repeat: true
        onTriggered: handCanvas.requestPaint()
    }

    // Drift: advance the Lissajous path, smoothly and continuously.
    Timer {
        interval: 50
        running: true
        repeat: true
        onTriggered: {
            win.driftT += 0.05;
            win.updateDrift();
        }
    }
}
