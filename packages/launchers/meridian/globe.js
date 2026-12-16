// An orthographic globe. The mesh carries the light calculation so the
// fragment shader has one texture lookup and no trigonometry.
function Globe(canvas, invalidate) {
  'use strict';
  var gl, rotation, count, ready = false, map = new Image();
  var globe, mesh, plane, rectangle, fade, quad, ring, cache = [];
  var surface = document.createElement('canvas'), pen = surface.getContext('2d');
  surface.width = 736;
  surface.height = 112;
  function upload(image, texture) {
    var value = texture || gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, value);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
    return value;
  }
  function outline() {
    pen.beginPath();
    pen.moveTo(62,20);
    pen.arcTo(118,20,118,92,16);
    pen.arcTo(118,92,46,92,16);
    pen.arcTo(46,92,46,20,16);
    pen.arcTo(46,20,118,20,16);
    pen.closePath();
  }
  function paint(entry, image) {
    pen.clearRect(0,0,736,112);
    pen.save();
    outline();
    pen.clip();
    pen.fillStyle = '#25415d';
    pen.fillRect(46,20,72,72);
    var item = entry.item;
    if (image) pen.drawImage(image,46,20,72,72);
    else {
      pen.font = '29px Outfit, sans-serif';
      pen.textAlign = 'center';
      pen.fillStyle = '#ffda9f';
      pen.fillText(item.number || item.port || item.title.slice(0,2).toUpperCase(),82,66,66);
    }
    pen.restore();
    pen.fillStyle = '#fffaf3';
    pen.font = '44px Outfit, sans-serif';
    var name = item.title;
    if (pen.measureText(name).width > 630) {
      name = name.slice(0,40);
      while (pen.measureText(name + '…').width > 610) name = name.slice(0,-1);
      name += '…';
    }
    pen.fillText(name,146,71,580);
    entry.texture = upload(surface, entry.texture);
  }
  function artwork(item) {
    for (var i=0; i<cache.length; i++) if (cache[i].item === item) return cache[i].texture;
    var entry = {item:item};
    if (cache.length === 16) entry.texture = cache.shift().texture;
    cache.push(entry);
    paint(entry);
    if (item.icon) {
      var image = new Image();
      image.onload = function () {
        if (!ready || cache.indexOf(entry) === -1) return;
        try { paint(entry,image); }
        catch (err) {
          // A cross-origin icon can taint a canvas. Keep its initials and
          // reset the surface before the next row is painted.
          surface.width = 736;
          return;
        }
        invalidate();
      };
      image.src = item.icon;
    }
    return entry.texture;
  }
  function sprites() {
    quad = gl.createProgram();
    gl.attachShader(quad,shader(gl.VERTEX_SHADER,
      'attribute vec2 p; uniform vec4 rect; varying vec2 uv;void main(){uv=p;' +
      'gl_Position=vec4((rect.xy+p*rect.zw)/vec2(960.,-540.)+vec2(-1.,1.),0.,1.);}'));
    gl.attachShader(quad,shader(gl.FRAGMENT_SHADER,
      'precision mediump float; uniform sampler2D image; uniform float fade; varying vec2 uv;' +
      'void main(){gl_FragColor=texture2D(image,uv)*fade;}'));
    gl.bindAttribLocation(quad,0,'p');
    gl.linkProgram(quad);
    if (!gl.getProgramParameter(quad,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(quad));
    rectangle = gl.getUniformLocation(quad,'rect');
    fade = gl.getUniformLocation(quad,'fade');
    plane = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,plane);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
    gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    pen.clearRect(0,0,736,112);
    outline();
    pen.lineWidth = 3;
    pen.strokeStyle = '#ffcb82';
    pen.stroke();
    pen.fillStyle = '#ffcb82';
    pen.font = '52px Outfit, sans-serif';
    pen.fillText('›',2,71);
    ring = upload(surface);
  }
  function flat() {
    gl.useProgram(quad);
    gl.bindBuffer(gl.ARRAY_BUFFER,plane);
    gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  }
  function sprite(texture,x,y,w,h,opacity) {
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.uniform4f(rectangle,x,y,w,h);
    gl.uniform1f(fade,opacity);
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  }
  function shader(type, source) {
    var s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  function init() {
    gl = canvas.getContext('webgl', {alpha:true, depth:false, antialias:false, stencil:false});
    if (!gl) return;
    globe = gl.createProgram();
    gl.attachShader(globe, shader(gl.VERTEX_SHADER, [
      'attribute vec3 p; attribute vec2 tex; uniform vec4 rot;',
      'varying vec2 uv; varying vec3 haze; varying float light;',
      'void main(){',
      'vec3 n=vec3(dot(p.xz,rot.xy), p.y, dot(p.xz,vec2(-rot.y,rot.x)));',
      'n.yz=vec2(dot(n.yz,rot.zw),dot(n.yz,vec2(-rot.w,rot.z)));',
      'gl_Position=vec4((vec2(1550.,-730.)+624.*n.xy)/vec2(960.,540.)+vec2(-1.,1.),0.,1.);',
      'float rim=pow(max(0.,1.-n.z),4.);',
      'float sun=max(0.,dot(n,vec3(-.654,.757,0.)));',
      'haze=vec3(.08,.48,.96)*rim*(.48+sun)+vec3(1.,.79,.52)*pow(sun,42.)*rim;',
      'light=.74+.43*sun; uv=tex;}'
    ].join('\n')));
    gl.attachShader(globe, shader(gl.FRAGMENT_SHADER,
      'precision mediump float; uniform sampler2D earth; varying vec2 uv; varying vec3 haze; varying float light;' +
      'void main(){gl_FragColor=vec4(texture2D(earth,uv).rgb*light+haze,1.);}'));
    gl.bindAttribLocation(globe,0,'p');
    gl.bindAttribLocation(globe,1,'tex');
    gl.linkProgram(globe);
    if (!gl.getProgramParameter(globe, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(globe));
    gl.useProgram(globe);
    rotation = gl.getUniformLocation(globe,'rot');
    var vertices = [], triangles = [], cols = 96, rows = 48;
    for (var j = 0; j <= rows; j++) {
      var lat = Math.PI * (.5 - j / rows);
      for (var i = 0; i <= cols; i++) {
        var lon = Math.PI * (2 * i / cols - 1);
        vertices.push(Math.cos(lat)*Math.sin(lon), Math.sin(lat), Math.cos(lat)*Math.cos(lon), i/cols, j/rows);
        if (i && j) {
          var k = vertices.length / 5 - 1;
          triangles.push(k-cols-2,k-1,k,k,k-cols-1,k-cols-2);
        }
      }
    }
    mesh = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,mesh);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);
    ['p','tex'].forEach(function (name, index) {
      var loc = gl.getAttribLocation(globe,name);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, index ? 2 : 3, gl.FLOAT, false, 20, index * 12);
    });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(triangles), gl.STATIC_DRAW);
    count = triangles.length;
    sprites();
    earth = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,earth);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,map);
    ready = gl.getError() === gl.NO_ERROR;
    invalidate();
  }
  function start() {
    try { init(); } catch (error) { ready = false; }
  }
  canvas.addEventListener('webglcontextlost', function (event) {
    event.preventDefault();
    cache.length = 0;
    ready = false;
    canvas.style.opacity = '0';
    invalidate();
  });
  canvas.addEventListener('webglcontextrestored', start);
  var earth;
  map.onload = start;
  map.src = 'earth.jpg';
  this.draw = function (lon, lat, items, scroll, focus) {
    if (!ready) return false;
    var a = -lon * Math.PI / 180, b = -lat * Math.PI / 180;
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(globe);
    gl.enable(gl.CULL_FACE);
    gl.bindBuffer(gl.ARRAY_BUFFER,mesh);
    gl.vertexAttribPointer(0,3,gl.FLOAT,false,20,0);
    gl.bindTexture(gl.TEXTURE_2D,earth);
    gl.uniform4f(rotation, Math.cos(a),Math.sin(a),Math.cos(b),Math.sin(b));
    gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
    gl.disable(gl.CULL_FACE);
    flat();
    gl.enable(gl.BLEND);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0,Math.round(canvas.height*.17),canvas.width,Math.round(canvas.height*.56));
    var first = Math.floor(scroll);
    for (var i=first; i<first+6 && i<items.length; i++) {
      var weight = Math.max(0,1-Math.abs(i-focus)), size = 1+.2*weight;
      var y = 352 + (i-scroll)*121 - 56*size;
      sprite(artwork(items[i]),70,y,736*size,112*size,.79+.21*weight);
      if (weight) sprite(ring,70,y,736*size,112*size,weight);
    }
    gl.disable(gl.BLEND);
    gl.disable(gl.SCISSOR_TEST);
    canvas.style.opacity = '1';
    return true;
  };
}
