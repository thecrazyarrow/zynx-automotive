/* ZYNX Automotive : the ZX-01 in 3D. No libraries, just WebGL2.
   Three scenes share one part:
     hero     the finished part in metal, leaning towards the pointer
     process  drawing -> mesh -> metal -> fitted, driven by scroll
     scale    1 part becomes 1000, driven by scroll
   If WebGL2 is missing nothing here runs and the page keeps its plain layout
   with the SVG drawing. */
(function () {
  'use strict';
  var root = document.documentElement;
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- small maths ---------- */
  var clamp = function (x, a, b) { return Math.min(b, Math.max(a, x)); };
  var mix = function (a, b, t) { return a + (b - a) * t; };
  var ease = function (a, b, x) { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  function mul(a, b) {
    var o = new Float32Array(16);
    for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++)
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
  }
  function move(x, y, z) { return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]); }
  function rotX(a) { var c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); }
  function rotY(a) { var c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); }
  function rotZ(a) { var c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); }
  function lens(fov, aspect, n, f) {
    var k = 1 / Math.tan(fov / 2);
    return new Float32Array([k / aspect, 0, 0, 0, 0, k, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]);
  }

  /* ---------- the part: a profile spun around its axis, like on a lathe ----------
     Each section is a list of [radius, height, shade]. Sections meet at hard edges. */
  function stackProfile(fine) {
    var n = fine ? 44 : 9, m = fine ? 18 : 4, i, t, mid = [];
    for (i = 0; i <= n; i++) {                      // the bell
      t = Math.sin(i / n * Math.PI / 2);
      mid.push([0.48 + 0.56 * (1 - Math.sqrt(Math.max(0, 1 - Math.pow(t, 3)))), 0.2 + 2.2 * t]);
    }
    for (i = 1; i <= m; i++) {                      // the rolled lip
      t = Math.PI / 2 - i / m * Math.PI * 1.15;
      mid.push([1.04 + 0.1 * Math.cos(t), 2.3 + 0.1 * Math.sin(t)]);
    }
    var wall = 0.028, inner = [], outer = [];
    mid.forEach(function (p, i) {
      var a = mid[Math.max(0, i - 1)], b = mid[Math.min(mid.length - 1, i + 1)];
      var x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1;
      if (i === 0) { x = 0; y = l = 1; }
      var deep = 0.12 + 0.88 * Math.pow(clamp((p[1] - 0.2) / 2.2, 0, 1), 1.6);
      inner.push([p[0] - y / l * wall, p[1] + x / l * wall, deep]);
      outer.push([p[0] + y / l * wall, p[1] - x / l * wall, 1]);
    });
    inner.unshift([inner[0][0], 0, 0.08]);
    var foot = [];
    for (i = 0; i <= 6; i++) {                      // fillet where bell meets flange
      t = i / 6 * Math.PI / 2;
      foot.push([0.508 + 0.09 * (1 - Math.sin(t)), 0.2 + 0.09 * (1 - Math.cos(t)), 0.75]);
    }
    outer = foot.concat(outer.filter(function (p) { return p[1] > 0.31 || p[0] > 0.7; }));
    var e = outer.length - 1, k = inner.length - 1;
    return [
      inner.slice().reverse(),
      [[inner[0][0], 0, 0.4], [0.83, 0, 0.4]],
      [[0.83, 0, 1], [0.86, 0.03, 1]],
      [[0.86, 0.03, 1], [0.86, 0.17, 1]],
      [[0.86, 0.17, 1], [0.83, 0.2, 1]],
      [[0.83, 0.2, 1], [0.598, 0.2, 0.8]],
      outer,
      [outer[e], inner[k]]
    ];
  }
  /* the throttle body it bolts on to */
  var bodyProfile = [
    [[0.45, -1.5, 1], [0.45, 0, 1]], [[0.45, 0, 1], [0.86, 0, 1]], [[0.86, 0, 1], [0.86, -0.16, 1]],
    [[0.86, -0.16, 1], [0.62, -0.16, 1]], [[0.62, -0.16, 1], [0.62, -1.3, 1]],
    [[0.62, -1.3, 1], [0.74, -1.3, 1]], [[0.74, -1.3, 1], [0.74, -1.5, 1]], [[0.74, -1.5, 1], [0.45, -1.5, 1]]
  ];
  function spin(sections, seg) {
    var v = [], idx = [], base = 0, run = 0;
    sections.forEach(function (s) {
      var len = 0, at = [0], i, j;
      for (i = 1; i < s.length; i++) at.push(len += Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]));
      for (i = 0; i < s.length; i++) {
        var a = s[Math.max(0, i - 1)], b = s[Math.min(s.length - 1, i + 1)];
        var x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1;
        for (j = 0; j <= seg; j++) {
          var q = j / seg * Math.PI * 2, c = Math.cos(q), d = Math.sin(q);
          // position, normal, (angle, distance along profile, 0..1 within section, shade)
          v.push(s[i][0] * c, s[i][1], s[i][0] * d, y / l * c, -x / l, y / l * d, j / seg, run + at[i], at[i] / len, s[i][2]);
        }
      }
      for (i = 0; i < s.length - 1; i++) for (j = 0; j < seg; j++) {
        var p = base + i * (seg + 1) + j;
        idx.push(p, p + 1, p + seg + 1, p + 1, p + seg + 2, p + seg + 1);
      }
      base += s.length * (seg + 1); run += len;
    });
    return { v: new Float32Array(v), i: new Uint32Array(idx) };
  }

  /* ---------- shaders ---------- */
  var VS = `#version 300 es
  layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aUv; layout(location=3) in vec4 aInst;
  uniform mat4 uCam, uModel; uniform vec2 uShift;
  out vec3 vP, vN, vL; out vec4 vUv; out float vGold;
  void main(){
    vec4 w = uModel * vec4(aPos, 1.0);
    w.xyz += aInst.xyz;
    vP = w.xyz; vL = aPos; vUv = aUv; vGold = aInst.w;
    vN = mat3(uModel) * aNor;
    gl_Position = uCam * w;
    gl_Position.xy += uShift * gl_Position.w;
  }`;
  var FS = `#version 300 es
  precision highp float;
  in vec3 vP, vN, vL; in vec4 vUv; in float vGold; out vec4 o;
  uniform vec3 uEye; uniform float uMode, uCut, uDraw, uMesh, uStress, uAlpha, uLight, uFade, uSimple, uBurn;
  const vec3 CREAM=vec3(.95,.918,.863), GOLD=vec3(.79,.588,.18), GREEN=vec3(.185,.48,.27);
  float hash(float x){ return fract(sin(x*127.1)*43758.5453); }
  float box(float a,float lo,float hi,float s){ return smoothstep(lo-s,lo+s,a)*(1.-smoothstep(hi-s,hi+s,a)); }
  /* the studio: a big softbox, a thin strip, a warm floor glow, a green kick */
  vec3 studio(vec3 d){
    float az = atan(d.x, d.z) + uLight, el = d.y;
    az = mod(az + 3.14159, 6.28318) - 3.14159;
    vec3 c = mix(vec3(.012,.014,.013), vec3(.075,.08,.076), smoothstep(-.6,1.,el));
    c += CREAM * 2.3 * box(az,-1.5,-.72,.10) * box(el,-.35,.86,.12);
    c += CREAM * 1.5 * box(az,.86,1.02,.05) * box(el,-.6,.9,.1);
    c += CREAM * .75 * smoothstep(.72,.98,el);
    c += GOLD * 1.5 * box(az,1.5,2.5,.25) * box(el,-.8,.45,.25);
    c += GREEN * 1.1 * box(az,-2.7,-2.,.25) * box(el,-.7,.5,.25);
    c += GOLD * .28 * smoothstep(-.35,-.95,el);
    return c;
  }
  /* burnt titanium: the colour the metal turns as it gets hotter (0 = bare, 1 = hottest).
     To change the finish, change these six colours. */
  vec3 titanium(float h){
    vec3 c = vec3(.66,.63,.60);                         // bare
    c = mix(c, vec3(.88,.60,.22), smoothstep(.06,.28,h));  // straw
    c = mix(c, vec3(.66,.22,.20), smoothstep(.28,.44,h));  // bronze
    c = mix(c, vec3(.36,.13,.56), smoothstep(.42,.57,h));  // purple
    c = mix(c, vec3(.07,.20,.82), smoothstep(.56,.74,h));  // blue
    c = mix(c, vec3(.22,.58,.88), smoothstep(.80,1.,h));   // pale blue
    return c;
  }
  float grid(float x){ float w = fwidth(x)*1.1; return 1.-smoothstep(0., w, abs(fract(x-.5)-.5)); }
  void main(){
    vec3 V = normalize(uEye - vP), N = normalize(vN);
    if (dot(N,V) < 0.) N = -N;
    float nv = clamp(dot(N,V),0.,1.);
    if (uMode < .5) {                                   // METAL
      if (vL.y > uCut) discard;
      float ring = vUv.y*150., fw = fwidth(ring);
      float cutmark = (hash(floor(ring))-.5) * (1.-smoothstep(.25,.9,fw)) * (1.-uSimple);
      vec3 around = normalize(cross(N, abs(N.y)>.99 ? vec3(1,0,0) : vec3(0,1,0)));
      vec3 along = cross(around, N);
      vec3 c = vec3(0);
      if (uSimple > .5) c = studio(reflect(-V, N));
      else {                                            // turned metal smears light across the tool marks
        for (int k=-3;k<=3;k++) c += studio(reflect(-V, normalize(N + along*(float(k)*.055 + cutmark*.07))));
        c /= 7.;
      }
      float a0 = vUv.x*6.28318;                         // a torch never heats perfectly evenly
      float heat0 = smoothstep(.35,2.42,vL.y) + .035*sin(a0*2.+vL.y*3.) + .02*sin(a0*5.-vL.y*7.);
      heat0 = clamp(heat0 - (1.-uBurn)*1.1 - (1.-nv)*.10, 0., 1.);  // colours shift with the viewing angle
      vec3 tint = mix(titanium(heat0)*1.12, vec3(1.,.70,.24), vGold);
      c *= mix(tint, vec3(1), pow(1.-nv,5.)) * vUv.w;
      if (vL.y < .21) {                                 // four bolt holes in the flange
        float a = mod(vUv.x*4.,1.)-.5, r = length(vL.xz);
        float d = length(vec2(r-.715, a*1.5708*r));
        if (vL.y > .19 || vL.y < .01) {
          c *= smoothstep(.052,.058,d);
          c += CREAM*.45*(1.-smoothstep(.0,.008,abs(d-.064)))*(1.-uSimple);
        }
      }
      float hot = exp(-(uCut - vL.y)*16.);              // glow where the cutter is
      c += GOLD * hot * 2.4;
      c = c/(1.+c*.42);
      c = pow(c, vec3(1./2.2));
      float far = 1.-smoothstep(uFade*.5, uFade, length(uEye-vP));
      o = vec4(c*far, far);
      return;
    }
    // LINES
    if (vL.y < uCut) discard;
    float edge = 1.-smoothstep(0., fwidth(vUv.z)*1.3, min(vUv.z,1.-vUv.z));
    float sil = 1.-smoothstep(0., 1.6, nv/max(fwidth(nv),1e-4));
    float mesh = max(grid(vUv.x*48.), grid(vUv.y*11.));
    float load = exp(-pow((vL.y-.3)/.42,2.)) + .55*exp(-pow((vL.y-2.36)/.16,2.));
    load *= .72+.28*cos(vUv.x*25.133);
    vec3 heat = mix(GREEN*1.25, GOLD*1.25, clamp(load*1.25,0.,1.));
    vec3 c = CREAM * max(sil, edge*.75) * uDraw * .85;
    c += mix(GREEN, heat, uStress) * mesh * uMesh * .4;
    c += heat * uStress * uMesh * load * .13;
    c *= uAlpha;
    o = vec4(c, max(max(c.r,c.g),c.b)*.6);
  }`;

  /* ---------- one canvas = one scene ---------- */
  function Scene(canvas, fine) {
    var gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true });
    if (!gl) return null;
    function sh(type, src) {
      var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    }
    var pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    gl.useProgram(pr);
    var loc = {};
    ['uCam', 'uModel', 'uShift', 'uEye', 'uMode', 'uCut', 'uDraw', 'uMesh', 'uStress', 'uAlpha', 'uLight', 'uFade', 'uSimple', 'uBurn']
      .forEach(function (n) { loc[n] = gl.getUniformLocation(pr, n); });
    function load(geo) {
      var vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, geo.v, gl.STATIC_DRAW);
      [[0, 3, 0], [1, 3, 12], [2, 4, 24]].forEach(function (a) {
        gl.enableVertexAttribArray(a[0]); gl.vertexAttribPointer(a[0], a[1], gl.FLOAT, false, 40, a[2]);
      });
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geo.i, gl.STATIC_DRAW);
      return { vao: vao, n: geo.i.length };
    }
    var self = {
      gl: gl, canvas: canvas, w: 1, h: 1, load: load,
      part: load(spin(stackProfile(fine), fine ? 160 : 24)),
      set: function (u) {
        for (var k in u) {
          var x = u[k];
          if (typeof x === 'number') gl.uniform1f(loc[k], x);
          else if (x.length === 16) gl.uniformMatrix4fv(loc[k], false, x);
          else if (x.length === 3) gl.uniform3fv(loc[k], x);
          else gl.uniform2fv(loc[k], x);
        }
      },
      begin: function () {
        var d = Math.min(window.devicePixelRatio || 1, 2);
        self.w = canvas.clientWidth; self.h = canvas.clientHeight;
        var W = Math.max(1, Math.round(self.w * d)), H = Math.max(1, Math.round(self.h * d));
        if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
        gl.viewport(0, 0, W, H);
        gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      },
      metal: function (mesh) {
        gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND);
        self.set({ uMode: 0 }); gl.bindVertexArray(mesh.vao); gl.drawElements(gl.TRIANGLES, mesh.n, gl.UNSIGNED_INT, 0);
      },
      lines: function (mesh) {
        gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
        self.set({ uMode: 1 }); gl.bindVertexArray(mesh.vao); gl.drawElements(gl.TRIANGLES, mesh.n, gl.UNSIGNED_INT, 0);
        gl.depthMask(true);
      }
    };
    self.set({ uCut: 9, uDraw: 1, uMesh: 0, uStress: 0, uAlpha: 1, uLight: 0, uFade: 1e4, uSimple: 0, uBurn: 1, uShift: [0, 0] });
    gl.vertexAttrib4f(3, 0, 0, 0, 0);
    return self;
  }
  /* camera straight on, dist away, tilted down by pitch */
  function camera(s, fov, dist, pitch, look) {
    var view = mul(move(0, 0, -dist), mul(rotX(pitch), move(0, -look, 0)));
    s.set({ uCam: mul(lens(fov, s.w / s.h, 0.1, 400), view), uEye: [0, look + Math.sin(pitch) * dist, Math.cos(pitch) * dist] });
    return mul(lens(fov, s.w / s.h, 0.1, 400), view);
  }

  /* run draw() every frame, but only while the canvas is on screen */
  function play(canvas, draw) {
    var on = false, last = 0;
    function frame(t) {
      if (!on) return;
      draw(t / 1000, Math.min(0.05, (t - last) / 1000)); last = t;
      requestAnimationFrame(frame);
    }
    new IntersectionObserver(function (e) {
      var now = e[e.length - 1].isIntersecting;
      if (now && !on) { on = true; requestAnimationFrame(frame); } else on = now;
    }, { rootMargin: '10%' }).observe(canvas);
    canvas.addEventListener('webglcontextlost', function () { on = false; root.classList.remove('gl'); });
  }

  /* ---------- 1. hero ---------- */
  function hero(s) {
    var px = 0, py = 0, x = 0, y = 0, start = null;
    addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      px = e.clientX / innerWidth * 2 - 1; py = e.clientY / innerHeight * 2 - 1;
    }, { passive: true });
    play(s.canvas, function (t, dt) {
      if (start === null) start = t;
      var k = 1 - Math.exp(-dt * 4), T = still ? 20 : t - start;
      if (!still) { x += (px - x) * k; y += (py - y) * k; }
      s.begin();
      var narrow = s.w < 900;
      camera(s, 0.5, narrow ? Math.max(13.5, 6.9 * s.h / s.w) : 7.3, 0, 0);
      var turn = still ? 0.5 : T * 0.22;
      var m = mul(rotZ(-0.42 - x * 0.07), mul(rotX(0.62 + y * 0.09 + Math.sin(T * 0.5) * 0.02), mul(rotY(turn), move(0, -1.35, 0))));
      s.set({
        uModel: m, uShift: narrow ? [0.02, 0.51] : [0.48, 0.02],
        uLight: x * 0.5 + Math.sin(T * 0.3) * 0.22,
        uCut: still ? 9 : mix(-0.05, 3, ease(0.2, 2.4, T)), uDraw: 1, uMesh: 0.7,
        uBurn: still ? 1 : ease(1.9, 4.6, T)
      });
      s.metal(s.part);
      if (T < 2.6) s.lines(s.part);
    });
  }

  /* ---------- 2. process ---------- */
  function process(s, section) {
    var body = s.load(spin(bodyProfile, 96)), steps = [].slice.call(section.querySelectorAll('.steps li'));
    var dims = section.querySelector('.dims'), a = 0, turn = 0.3;
    var bell = dims.querySelector('.d-bell'), throat = dims.querySelector('.d-throat');
    function target() {                             // 0..3 : which step is level with the reading line
      var line = innerHeight * (innerWidth < 900 ? 0.77 : 0.5), mids = steps.map(function (li) {
        var r = li.getBoundingClientRect(); return r.top + Math.min(r.height, innerHeight * 0.4) / 2;
      });
      if (line <= mids[0]) return 0;
      for (var i = 0; i < 3; i++) if (line < mids[i + 1]) return i + (line - mids[i]) / (mids[i + 1] - mids[i]);
      return 3;
    }
    function put(g, p, q, gap) {                    // one dimension line between two screen points
      var k = Math.sign(gap) * 8, y = p[1];
      g.firstElementChild.setAttribute('d', 'M' + p[0] + ' ' + (y + gap) + 'H' + q[0] +
        'M' + p[0] + ' ' + (y + k) + 'V' + (y + gap + k) + 'M' + q[0] + ' ' + (y + k) + 'V' + (y + gap + k));
      g.lastElementChild.setAttribute('x', (p[0] + q[0]) / 2);
      g.lastElementChild.setAttribute('y', y + gap + (gap < 0 ? -12 : 24));
    }
    play(s.canvas, function (t, dt) {
      var to = target();
      a = still ? to : a + (to - a) * (1 - Math.exp(-dt * 7));
      steps.forEach(function (li, i) { li.classList.toggle('on', Math.round(to) === i); });
      s.begin();
      var tilt = mix(0.0, 0.42, ease(0.15, 1, a)) - 0.12 * ease(2.2, 3, a);
      var fit = ease(2.15, 2.9, a), cut = mix(-0.02, 3, ease(1.25, 2.05, a));
      var dist = mix(8.2, 11, fit) * Math.max(1, 0.92 * s.h / s.w);
      var cam = camera(s, 0.44, dist, tilt, mix(1.2, 0.5, fit));
      if (!still) turn += dt * (0.18 + 5 * ease(1.2, 1.5, a) * (1 - ease(1.9, 2.2, a)));
      s.set({
        uShift: [0, 0], uLight: Math.sin(t * 0.3) * (still ? 0 : 0.25), uModel: rotY(turn), uCut: cut,
        uDraw: mix(1, 0.35, ease(0.3, 1, a)), uMesh: ease(0.3, 0.95, a), uStress: ease(0.55, 1, a), uAlpha: 1,
        uBurn: ease(1.85, 2.5, a)
      });
      if (cut > 0) s.metal(s.part);
      if (cut < 2.5) s.lines(s.part);
      if (fit > 0.01) {
        s.set({ uModel: move(0, -(1 - fit) * 1.1, 0), uCut: -9, uDraw: 0.55, uMesh: 0.6, uStress: 0, uAlpha: fit });
        s.lines(body);
      }
      var show = 1 - ease(0.12, 0.42, a);
      dims.style.opacity = show;
      if (show > 0) {
        dims.setAttribute('viewBox', '0 0 ' + s.w + ' ' + s.h);
        var at = function (x, y) {
          var w = cam[7] * y + cam[15];
          return [Math.round((cam[0] * x / w * 0.5 + 0.5) * s.w), Math.round((0.5 - (cam[5] * y + cam[13]) / w * 0.5) * s.h)];
        };
        put(bell, at(-1.168, 2.4), at(1.168, 2.4), -34);
        put(throat, at(-0.48, 0), at(0.48, 0), 30);
      }
    });
  }

  /* ---------- 3. scale ---------- */
  function scale(s, section) {
    var gl = s.gl, spots = [], i, j, seen = -1, MAX = 1000, out = section.querySelector('.count');
    for (i = -26; i <= 26; i++) for (j = 0; j < 46; j++) {
      var x = (i + (j % 2 ? 0.5 : 0)) * 2.9, z = -j * 2.5;
      spots.push([x, 0, z, 0, Math.hypot(x, z * 0.8)]);
    }
    spots.sort(function (a, b) { return a[4] - b[4]; });
    spots.length = MAX; spots[0][3] = 1;            // the first one is gold
    var data = new Float32Array(MAX * 4);
    spots.forEach(function (p, k) { data.set(p.slice(0, 4), k * 4); });
    function many(mesh) {
      gl.bindVertexArray(mesh.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(3, 1);
    }
    many(s.part);
    var p = 0, key = '';
    play(s.canvas, function (t, dt) {
      var r = section.getBoundingClientRect(), to = clamp(-r.top / Math.max(1, r.height - innerHeight) * 1.2, 0, 1);
      p = still ? to : p + (to - p) * (1 - Math.exp(-dt * 6));
      if (Math.abs(to - p) < 0.0005) p = to;
      var now = [p.toFixed(4), s.canvas.clientWidth, s.canvas.clientHeight].join();
      if (now === key) return;                      // nothing moved: leave the last picture up
      key = now;
      var n = Math.max(1, Math.round(Math.pow(MAX, p)));
      if (n !== seen) { out.textContent = n; seen = n; }
      s.begin();
      var e = ease(0, 1, p);
      camera(s, 0.6, mix(11.5, 30, e) * Math.max(1, mix(0.9, 0.8, e) * Math.sqrt(s.h / s.w)), mix(0.3, s.w < 900 ? 0.36 : 0.27, e), mix(1.2, 0, e));
      s.set({ uModel: rotY(0.4), uShift: [0, mix(-0.46, s.w < 900 ? -0.78 : -0.72, e)], uFade: mix(60, 135, e), uSimple: n > 40 ? 1 : 0, uLight: mix(-0.3, 0.35, p) });
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); s.set({ uMode: 0 });
      gl.bindVertexArray(s.part.vao);
      gl.drawElementsInstanced(gl.TRIANGLES, s.part.n, gl.UNSIGNED_INT, 0, n);
    });
  }

  /* ---------- go ---------- */
  try {
    var q = function (x) { return document.querySelector(x); };
    var A = Scene(q('.hero-canvas'), true); if (!A) return;
    var B = Scene(q('.process-canvas'), true), C = Scene(q('.scale-canvas'), false);
    if (!B || !C) return;
    root.classList.add('gl');                       // switches the page to the 3D layout
    hero(A); process(B, q('.process')); scale(C, q('.scale'));
  } catch (err) { root.classList.remove('gl'); console.warn('3D off:', err); }
})();
