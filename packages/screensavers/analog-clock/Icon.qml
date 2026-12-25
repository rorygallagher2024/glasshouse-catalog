import QtQuick 2.4

// A weather icon centered on a point, in the dial's ink.
Item {
    id: icon
    property var look: null
    property string name: look.condition
    property real size: 72
    MetalPart {
        from: icon.look.iconOf(icon.name)
        x: -width / 2; y: -height / 2
        scale: icon.size / 72
        dark: icon.look.ink; mid: icon.look.ink; shine: icon.look.ink
    }
}
