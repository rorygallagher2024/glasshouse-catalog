import QtQuick 2.4
import "Design.js" as Design

// A hand with two polished flanks, each as bright as the light from the upper
// left makes it at this angle, and its shadow on the dial.
Item {
    id: hand
    property var look: null
    property string part: ""
    property real angle: 0
    property real lit: angle // the angle its light is worked out for
    property int pivot: 0    // from the picture's top to the center of the dial
    property real depth: 4   // how far its shadow falls
    readonly property string name: "hand-" + look.style.hands + "-" + part

    Image {
        x: -width / 2 + hand.depth * 0.7
        y: -hand.pivot + hand.depth
        source: hand.name + "-shadow.png"
        smooth: true
        transform: Rotation { origin.x: shape.width / 2; origin.y: hand.pivot; angle: hand.angle }
    }
    ShaderEffect {
        id: shape
        property variant source: picture
        property color dark: hand.look.metal[0]
        property color mid: hand.look.metal[1]
        property color shine: hand.look.metal[2]
        property color lume: Design.LUME
        property real leftLight: 0.6 + 0.4 * Design.light(hand.lit)
        property real rightLight: 0.6 - 0.4 * Design.light(hand.lit)
        x: -width / 2
        y: -hand.pivot
        width: picture.implicitWidth
        height: picture.implicitHeight
        transform: Rotation { origin.x: shape.width / 2; origin.y: hand.pivot; angle: hand.angle }
        Image { id: picture; visible: false; mipmap: true; source: hand.name + ".png" }
        fragmentShader: "
            varying highp vec2 qt_TexCoord0;
            uniform sampler2D source;
            uniform lowp float qt_Opacity;
            uniform lowp vec4 dark;
            uniform lowp vec4 mid;
            uniform lowp vec4 shine;
            uniform lowp vec4 lume;
            uniform mediump float leftLight;
            uniform mediump float rightLight;
            void main() {
                mediump vec4 t = texture2D(source, qt_TexCoord0);
                mediump vec3 c = t.a > 0.0 ? t.rgb / t.a : vec3(0.0);
                mediump float l = min(c.r * leftLight + c.g * rightLight, 1.0);
                mediump vec3 metal = l < 0.55 ? mix(dark.rgb, mid.rgb, l / 0.55) : mix(mid.rgb, shine.rgb, (l - 0.55) / 0.45);
                gl_FragColor = vec4((metal * min(c.r + c.g, 1.0) + lume.rgb * c.b) * t.a, t.a) * qt_Opacity;
            }"
    }
}
