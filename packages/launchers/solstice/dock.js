/* Solstice. Only the strip at the foot of the screen has a drawing buffer.
 * One texture per visible card, shared by the stationary and moving states. */
function Dock(canvas, invalidate) {
  'use strict';
  var gl, ctx, transform, opacity, frame, cache = [], stamp = 0;
  var options = { alpha: true, antialias: false, depth: false, stencil: false };
  var surface = document.createElement('canvas');
  surface.width = surface.height = 256;
  var pen = surface.getContext('2d');

  function shader(type, source) {
    var s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  function setup() {
    gl = canvas.getContext('webgl', options) || canvas.getContext('experimental-webgl', options);
    if (!gl) { ctx = canvas.getContext('2d'); return; }
    var program = gl.createProgram();
    gl.attachShader(program, shader(gl.VERTEX_SHADER,
      'attribute vec2 p; uniform vec4 pose; varying vec2 uv;' +
      'void main(){uv=p*.5+.5; float w=1.+p.x*pose.w;' +
      'vec2 pos=pose.xy+pose.z*p/w; gl_Position=vec4(pos.x/960.-1.,1.-pos.y/160.,0.,1.);}'));
    gl.attachShader(program, shader(gl.FRAGMENT_SHADER,
      'precision mediump float; uniform sampler2D art; uniform float fade; varying vec2 uv;' +
      'void main(){gl_FragColor=texture2D(art,uv)*fade;}'));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    transform = gl.getUniformLocation(program, 'pose');
    opacity = gl.getUniformLocation(program, 'fade');
    var location = gl.getAttribLocation(program, 'p');
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,1,-1,-1,1,1,1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, 2, gl.FLOAT, false, 0, 0);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }
  function reset() {
    if (gl && !gl.isContextLost()) {
      for (var i = 0; i < cache.length; i++) gl.deleteTexture(cache[i].texture);
      if (frame) gl.deleteTexture(frame);
    }
    cache.length = 0;
    frame = null;
  }
  function start() {
    try { setup(); } catch (e) {
      // A driver can advertise WebGL and still refuse a shader.
      var next = canvas.cloneNode(false);
      canvas.parentNode.replaceChild(next, canvas);
      canvas = next;
      gl = null;
      ctx = canvas.getContext('2d');
    }
  }
  start();
  canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); reset(); });
  canvas.addEventListener('webglcontextrestored', function () { start(); invalidate(); });

  function upload(texture) {
    if (!gl) {
      if (!texture) texture = surface.cloneNode(false);
      texture.getContext('2d').clearRect(0, 0, 256, 256);
      texture.getContext('2d').drawImage(surface, 0, 0);
      return texture;
    }
    if (!texture) {
      texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    } else gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, surface);
    return texture;
  }
  function rounded(inset, radius) {
    var a = inset, b = 256 - a;
    pen.beginPath();
    pen.moveTo(a + radius, a);
    pen.arcTo(b, a, b, b, radius);
    pen.arcTo(b, b, a, b, radius);
    pen.arcTo(a, b, a, a, radius);
    pen.arcTo(a, a, b, a, radius);
    pen.closePath();
  }
  function halo() {
    pen.clearRect(0, 0, 256, 256);
    pen.save();
    rounded(14, 49);
    pen.strokeStyle = '#ffddbc';
    pen.lineWidth = 5;
    pen.shadowColor = '#ff9559';
    pen.shadowBlur = 13;
    pen.stroke();
    pen.restore();
    return upload(null);
  }
  function label(text, y, size, color) {
    pen.fillStyle = color;
    pen.font = size + 'px Outfit, sans-serif';
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.fillText(text, 128, y, 192);
  }
  function paint(item, image, texture) {
    pen.clearRect(0, 0, 256, 256);
    var g = pen.createLinearGradient(40, 16, 198, 246);
    g.addColorStop(0, 'rgba(77,85,116,.94)');
    g.addColorStop(.46, 'rgba(43,49,75,.94)');
    g.addColorStop(1, 'rgba(24,27,49,.96)');
    rounded(4, 45);
    pen.fillStyle = g;
    pen.fill();
    pen.lineWidth = 2;
    pen.strokeStyle = 'rgba(227,232,255,.26)';
    pen.stroke();
    if (image) {
      pen.save();
      rounded(37, 31);
      pen.clip();
      pen.drawImage(image, 37, 37, 182, 182);
      pen.restore();
    } else if (item.kind === 'input') {
      pen.strokeStyle = '#ffcfaf';
      pen.lineWidth = 7;
      pen.beginPath();
      pen.moveTo(69, 65); pen.lineTo(187, 65); pen.lineTo(187, 103);
      pen.lineTo(168, 124); pen.lineTo(88, 124); pen.lineTo(69, 103);
      pen.closePath(); pen.stroke();
      pen.fillStyle = '#ffcfaf'; pen.fillRect(91, 87, 74, 7);
      label(item.port ? 'HDMI ' + item.port : item.title.slice(0, 10), 175, 38, '#fffaf3');
    } else if (item.kind === 'channel' || item.kind === 'iptv') {
      label(item.number || 'TV', 102, 72, '#ffd3b2');
      label(item.title.slice(0, 11), 175, 32, 'white');
    } else if (item.kind === 'ha') {
      label(item.active ? '●' : '○', 88, 80, item.active ? '#ffc08e' : '#abb8d9');
      label(item.title.slice(0, 12), 153, 32, 'white');
      label(item.value.slice(0, 12), 196, 29, '#ffcfab');
    } else label(item.title.slice(0, 2).toUpperCase(), 128, 80, '#ffdec3');
    return upload(texture);
  }
  function loadIcon(entry, item) {
    var image = new Image();
    image.onload = function () {
      if (entry.item !== item || cache.indexOf(entry) < 0) return;
      entry.image = image;
      invalidate();
    };
    image.src = item.icon;
  }
  function art(item) {
    var i, entry, oldest = 0;
    for (i = 0; i < cache.length; i++) {
      entry = cache[i];
      if (entry.item === item) {
        entry.used = ++stamp;
        if (entry.image) {
          paint(item, entry.image, entry.texture);
          entry.image = null;
        }
        return entry.texture;
      }
      if (entry.used < cache[oldest].used) oldest = i;
    }
    // At most 6 MiB of card textures, even on a tuner with 1,000 channels.
    if (cache.length < 24) { entry = {}; cache.push(entry); }
    else entry = cache[oldest];
    entry.item = item;
    entry.used = ++stamp;
    entry.image = null;
    entry.texture = paint(item, null, entry.texture);
    if (item.icon) loadIcon(entry, item);
    return entry.texture;
  }
  function quad(texture, x, y, size, turn, alpha) {
    if (gl) {
      gl.uniform4f(transform, x, y, size, turn);
      gl.uniform1f(opacity, alpha);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    } else {
      ctx.globalAlpha = alpha;
      ctx.drawImage(texture, x - size, y - size, size * 2, size * 2);
    }
  }
  this.prepare = function (item) {
    if (!gl || !gl.isContextLost()) art(item);
  };
  this.draw = function (items, startIndex, focus, offset) {
    if (gl) {
      if (gl.isContextLost()) return;
      gl.clear(gl.COLOR_BUFFER_BIT);
    } else ctx.clearRect(0, 0, 1920, 320);
    if (!items.length) return;
    if (!frame) frame = halo();
    var first = Math.max(0, Math.floor(startIndex) - 1);
    var end = Math.min(items.length, first + 11);
    var center = 216 + (focus - startIndex) * 213;
    for (var i = first; i < end; i++) {
      var x = 216 + (i - startIndex) * 213;
      var distance = i - focus;
      var rise = Math.max(0, 1 - Math.abs(distance));
      var alpha = Math.min(1, (x + 56) / 242, (1976 - x) / 242);
      if (alpha <= 0) continue;
      quad(art(items[i]), x, 157 + offset - rise * 11, 91 + 12 * rise,
        Math.max(-.045, Math.min(.045, distance * .028)), alpha * (.9 + .1 * rise));
    }
    quad(frame, center, 146 + offset, 121, 0, 1);
  };
}
