import QtQuick 2.4

// A picture that carries light (r), shadow (g = 0) and glow (b), drawn in a metal.
ShaderEffect {
    id: part
    property string from: ""
    property color dark: "black"
    property color mid: "gray"
    property color shine: "white"
    property color lume: "white"
    property variant source: picture

    visible: from !== ""
    width: picture.implicitWidth
    height: picture.implicitHeight
    Image { id: picture; visible: false; mipmap: true; source: part.from }

    fragmentShader: "
        varying highp vec2 qt_TexCoord0;
        uniform sampler2D source;
        uniform lowp float qt_Opacity;
        uniform lowp vec4 dark;
        uniform lowp vec4 mid;
        uniform lowp vec4 shine;
        uniform lowp vec4 lume;
        void main() {
            mediump vec4 t = texture2D(source, qt_TexCoord0);
            mediump vec3 c = t.a > 0.0 ? t.rgb / t.a : vec3(0.0);
            mediump vec3 metal = c.r < 0.55 ? mix(dark.rgb, mid.rgb, c.r / 0.55) : mix(mid.rgb, shine.rgb, (c.r - 0.55) / 0.45);
            gl_FragColor = vec4((metal * min(c.g, 1.0) + lume.rgb * c.b) * t.a, t.a) * qt_Opacity;
        }"
}
