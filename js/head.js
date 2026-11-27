/*
  head.js — 3D-голова на WebGL без библиотек.
  Качается влево-вправо (±55°), затылок не показывает. Можно потянуть мышью или пальцем.
  Модель: assets/head/head.json + две текстуры.
  Использование: Head.mount(document.querySelector('.head-stage'))
*/
(function () {
  'use strict';
  var BASE = 'assets/head/';
  var YAW = 55;

  var VS = 'attribute vec3 aP; attribute vec3 aN; attribute vec2 aU; uniform mat4 uM; uniform mat4 uP; varying vec3 vN; varying vec2 vU;' +
    'void main(){ vN=(uM*vec4(aN,0.0)).xyz; vU=aU; gl_Position=uP*(uM*vec4(aP,1.0)); }';
  var FS = 'precision mediump float; varying vec3 vN; varying vec2 vU; uniform sampler2D uT; uniform float uUseTex; uniform vec3 uCol; uniform float uMono;' +
    'void main(){ vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N; vec3 L=normalize(vec3(-0.45,0.55,0.9)); float d=max(dot(N,L),0.0); vec3 c;' +
    ' if(uUseTex>0.5){ vec3 b=texture2D(uT,vU).rgb; c=b*(0.5+0.6*d); }' +
    ' else { c=uCol+vec3(0.05)*d+vec3(0.35)*pow(max(dot(reflect(-L,N),vec3(0.0,0.0,1.0)),0.0),20.0); }' +
    ' if(uMono>0.5){ float g=dot(c,vec3(0.299,0.587,0.114)); c=vec3(g); }' +
    ' gl_FragColor=vec4(c,1.0); }';

  function loadImg(src) {
    return new Promise(function (res, rej) { var im = new Image(); im.onload = function () { res(im); }; im.onerror = rej; im.src = src; });
  }

  function mount(stage) {
    if (!stage) return;
    var canvas = stage.querySelector('canvas');
    var st = { rx: -10, ry: 20, drag: false, last: null };
    var phase = Math.asin(st.ry / YAW);
    var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

    // покачивание
    setInterval(function () {
      if (st.drag || still || document.hidden) return;
      phase += 0.012;
      st.ry = YAW * Math.sin(phase);
      st.rx *= 0.97;
    }, 30);

    // мышь / палец
    stage.addEventListener('pointerdown', function (e) {
      st.drag = true; st.last = { x: e.clientX, y: e.clientY };
      stage.setPointerCapture && stage.setPointerCapture(e.pointerId);
      stage.classList.add('dragging');
    });
    stage.addEventListener('pointermove', function (e) {
      if (!st.drag || !st.last) return;
      var dx = e.clientX - st.last.x, dy = e.clientY - st.last.y;
      st.last = { x: e.clientX, y: e.clientY };
      st.rx = Math.max(-45, Math.min(45, st.rx - dy * 0.4));
      st.ry = Math.max(-YAW, Math.min(YAW, st.ry + dx * 0.5));
    });
    function up() {
      if (st.drag) {
        var s = Math.max(-1, Math.min(1, st.ry / YAW));
        phase = Math.cos(phase) < 0 ? Math.PI - Math.asin(s) : Math.asin(s);
      }
      st.drag = false; st.last = null;
      stage.classList.remove('dragging');
    }
    stage.addEventListener('pointerup', up);
    stage.addEventListener('pointercancel', up);
    stage.addEventListener('pointerleave', up);

    Promise.all([
      fetch(BASE + 'head.json').then(function (r) { return r.json(); }),
      loadImg(BASE + 'tex_face.png'),
      loadImg(BASE + 'tex_side.png')
    ]).then(function (res) {
      var model = res[0];
      var gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true });
      if (!gl) return;
      function sh(type, src) {
        var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        return s;
      }
      var prog = gl.createProgram();
      gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS));
      gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
      gl.linkProgram(prog);
      gl.useProgram(prog);
      var aP = gl.getAttribLocation(prog, 'aP'), aN = gl.getAttribLocation(prog, 'aN'), aU = gl.getAttribLocation(prog, 'aU');
      var uM = gl.getUniformLocation(prog, 'uM'), uP = gl.getUniformLocation(prog, 'uP'), uT = gl.getUniformLocation(prog, 'uT');
      var uUseTex = gl.getUniformLocation(prog, 'uUseTex'), uCol = gl.getUniformLocation(prog, 'uCol'), uMono = gl.getUniformLocation(prog, 'uMono');
      function mkTex(img) {
        var t = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        return t;
      }
      var texs = { face: mkTex(res[1]), side: mkTex(res[2]) };
      function buf(data, target) { var b = gl.createBuffer(); gl.bindBuffer(target, b); gl.bufferData(target, data, gl.STATIC_DRAW); return b; }
      var prims = model.prims.map(function (p) {
        return {
          pos: buf(new Float32Array(p.pos), gl.ARRAY_BUFFER), nrm: buf(new Float32Array(p.nrm), gl.ARRAY_BUFFER),
          uv: buf(new Float32Array(p.uv), gl.ARRAY_BUFFER), idx: buf(new Uint16Array(p.idx), gl.ELEMENT_ARRAY_BUFFER),
          count: p.idx.length, tex: p.tex ? texs[p.tex] : null, col: p.color
        };
      });
      var mn = model.bounds[0], mx = model.bounds[1];
      var cx = (mn[0] + mx[0]) / 2, cy = (mn[1] + mx[1]) / 2, cz = (mn[2] + mx[2]) / 2;
      var S = 2 / Math.max(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]);
      var D = 4.4, F = 1 / Math.tan((30 * Math.PI / 180) / 2), near = 0.1, far = 20;
      var mono = window.SITE && SITE.headMono ? 1 : 0;
      gl.enable(gl.DEPTH_TEST);
      stage.classList.add('ready');

      function draw() {
        requestAnimationFrame(draw);
        if (document.hidden) return;
        var dpr = Math.min(window.devicePixelRatio || 1, 2);
        var W = Math.round(canvas.clientWidth * dpr), H = Math.round(canvas.clientHeight * dpr);
        if (!W || !H) return;
        if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
        gl.viewport(0, 0, W, H);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        var rx = Math.max(-25, Math.min(25, st.rx)) * Math.PI / 180, ry = st.ry * Math.PI / 180;
        var ca = Math.cos(rx), sa = Math.sin(rx), cb = Math.cos(ry), sb = Math.sin(ry);
        var R = [[cb, 0, sb], [sa * sb, ca, -sa * cb], [-ca * sb, sa, ca * cb]];
        var t = [0, 1, 2].map(function (i) { return -S * (R[i][0] * cx + R[i][1] * cy + R[i][2] * cz) + (i === 2 ? -D : 0); });
        var M = new Float32Array([
          R[0][0] * S, R[1][0] * S, R[2][0] * S, 0,
          R[0][1] * S, R[1][1] * S, R[2][1] * S, 0,
          R[0][2] * S, R[1][2] * S, R[2][2] * S, 0,
          t[0], t[1], t[2], 1
        ]);
        var a = W / H;
        var Pm = new Float32Array([F / a, 0, 0, 0, 0, F, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0]);
        gl.uniformMatrix4fv(uM, false, M);
        gl.uniformMatrix4fv(uP, false, Pm);
        gl.uniform1f(uMono, mono);
        gl.uniform1i(uT, 0);
        prims.forEach(function (p) {
          gl.bindBuffer(gl.ARRAY_BUFFER, p.pos); gl.enableVertexAttribArray(aP); gl.vertexAttribPointer(aP, 3, gl.FLOAT, false, 0, 0);
          gl.bindBuffer(gl.ARRAY_BUFFER, p.nrm); gl.enableVertexAttribArray(aN); gl.vertexAttribPointer(aN, 3, gl.FLOAT, false, 0, 0);
          gl.bindBuffer(gl.ARRAY_BUFFER, p.uv); gl.enableVertexAttribArray(aU); gl.vertexAttribPointer(aU, 2, gl.FLOAT, false, 0, 0);
          gl.uniform1f(uUseTex, p.tex ? 1 : 0);
          gl.uniform3f(uCol, p.col[0], p.col[1], p.col[2]);
          if (p.tex) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, p.tex); }
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, p.idx);
          gl.drawElements(gl.TRIANGLES, p.count, gl.UNSIGNED_SHORT, 0);
        });
      }
      draw();
    }).catch(function (e) { console.warn('[head] модель не загрузилась (откройте сайт через сервер, не двойным кликом):', e); });
  }

  window.Head = { mount: mount };
})();
