import QtQuick 2.4

// A line of text centered on a point, made smaller where it would not fit.
Item {
    id: line
    property var look: null
    property alias text: words.text
    property alias color: words.color
    property alias spacing: words.font.letterSpacing
    property int size: 30
    property int room: 300

    Text {
        id: words
        x: -Math.round(width / 2); y: -Math.round(height / 2)
        width: line.room; height: Math.round(line.size * 1.5)
        horizontalAlignment: Text.AlignHCenter
        verticalAlignment: Text.AlignVCenter
        font.family: line.look.face
        font.pixelSize: line.size
        color: line.look.ink
        fontSizeMode: Text.HorizontalFit
        minimumPixelSize: 14
    }
}
