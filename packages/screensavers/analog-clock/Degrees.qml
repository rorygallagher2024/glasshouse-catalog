import QtQuick 2.4

// The temperature, centered by its digits: the degree sign hangs outside them.
Item {
    id: degrees
    property var look: null
    property int size: 56
    Text {
        id: shown
        x: -Math.round(bare.width / 2); y: -Math.round(height / 2)
        font.family: degrees.look.face
        font.pixelSize: degrees.size
        color: degrees.look.ink
        text: degrees.look.degrees(degrees.look.temp)
    }
    Text { id: bare; visible: false; font: shown.font; text: shown.text.slice(0, -1) }
}
