/* ZYNX Automotive : the ZX-01 in 3D. No libraries, just WebGL2.
   Three scenes share one part:
     hero     opens mid-print; scrolling finishes the part
     process  drawing -> mesh -> printed -> vapour -> salt -> fitted, driven by scroll
     scale    1 part becomes 1000, driven by scroll
   Nothing moves by itself: every picture depends only on the scroll position.
   If WebGL2 is missing nothing here runs and the page keeps its plain layout
   with the SVG drawing. */
(function () {
  'use strict';
  var root = document.documentElement;
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* the stacked layout: same test as the last big @media block in style.css */
  var stacked = matchMedia('(max-width: 900px) and (orientation: portrait)');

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

  /* ---------- the part: a profile spun around its axis ----------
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
  /* the printer: a brass nozzle under a finned hot end, and a round bed */
  var nozzleProfile = [
    [[0, 0, 1], [0.03, 0, 1]], [[0.03, 0, 1], [0.11, 0.13, 1]], [[0.11, 0.13, 1], [0.15, 0.13, 1]], [[0.15, 0.13, 1], [0.15, 0.25, 1]],
    [[0.15, 0.25, 0.6], [0.06, 0.25, 0.6]], [[0.06, 0.25, 0.4], [0.06, 0.33, 0.4]]
  ], hotendProfile = [[[0.06, 0.33, 0.6], [0.21, 0.33, 0.6]], [[0.21, 0.33, 0.8], [0.21, 0.55, 0.8]], [[0.21, 0.55, 1], [0.07, 0.55, 0.6]]];
  for (var f = 0; f < 6; f++) {
    var y0 = 0.62 + f * 0.1;
    hotendProfile.push([[0.07, y0 - 0.07, 0.3], [0.07, y0, 0.3]], [[0.07, y0, 0.5], [0.2, y0, 0.7]], [[0.2, y0, 1], [0.2, y0 + 0.035, 1]], [[0.2, y0 + 0.035, 1], [0.07, y0 + 0.035, 0.4]]);
  }
  hotendProfile.push([[0.022, 1.15, 0.8], [0.022, 3.4, 0.8]]);
  /* the finishing vessel, the salt that fills it, and shells of vapour */
  var vesselProfile = [[[1.5, 0, 1], [1.5, 2.85, 1]]];
  var saltProfile = [[[0.001, 0.05, 1], [0.7, 0.03, 1], [1.2, -0.01, 1], [1.46, 0, 1]], [[1.46, 0, 1], [1.46, -3, 1]]];
  var mistProfile = [[[1.45, 0, 1], [1.45, 2.8, 1]], [[1.3, 0, 1], [1.3, 2.8, 1]], [[1.12, 0, 1], [1.12, 2.8, 1]]];
  var bedProfile = [[[0.01, -0.02, 1], [1.7, -0.02, 1]]];
  /* how far from the middle the wall is at height y, so the nozzle can follow it */
  var LAYER = 0.03, TOP = 2.4;
  function wallAt(y) {
    if (y < 0.2) return 0.68;
    var t = clamp((y - 0.2) / 2.2, 0, 1);
    return 0.48 + 0.56 * (1 - Math.sqrt(1 - t * t * t));
  }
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
  out vec3 vP, vN, vL; out vec4 vUv; out float vMain;
  void main(){
    vec4 w = uModel * vec4(aPos, 1.0);
    w.xyz += aInst.xyz;
    vP = w.xyz; vL = aPos; vUv = aUv; vMain = aInst.w;
    vN = mat3(uModel) * aNor;
    gl_Position = uCam * w;
    gl_Position.xy += uShift * gl_Position.w;
  }`;
  var FS = `#version 300 es
  precision highp float;
  in vec3 vP, vN, vL; in vec4 vUv; in float vMain; out vec4 o;
  uniform vec3 uEye; uniform float uMode, uCut, uDraw, uMesh, uStress, uAlpha, uLight, uFade, uSimple, uPlastic, uNozzle, uSmooth, uHeat;
  const vec3 WHITE=vec3(.933,.984,.973), AQUA=vec3(0.,1.,1.), MARINE=vec3(.498,1.,.831);   // the page's --text, --accent and --draw
  float hash(float x){ return fract(sin(x*127.1)*43758.5453); }
  float box(float a,float lo,float hi,float s){ return smoothstep(lo-s,lo+s,a)*(1.-smoothstep(hi-s,hi+s,a)); }
  /* the studio: a big softbox, a thin strip, an aqua floor glow, an aquamarine kick */
  vec3 studio(vec3 d){
    float az = atan(d.x, d.z) + uLight, el = d.y;
    az = mod(az + 3.14159, 6.28318) - 3.14159;
    vec3 c = mix(vec3(.012,.014,.013), vec3(.075,.08,.076), smoothstep(-.6,1.,el));
    c += WHITE * 2.3 * box(az,-1.5,-.72,.10) * box(el,-.35,.86,.12);
    c += WHITE * 1.5 * box(az,.86,1.02,.05) * box(el,-.6,.9,.1);
    c += WHITE * .75 * smoothstep(.72,.98,el);
    c += AQUA * 1.15 * box(az,1.5,2.5,.25) * box(el,-.8,.45,.25);
    c += MARINE * .5 * box(az,-2.7,-2.,.25) * box(el,-.7,.5,.25);
    c += AQUA * .2 * smoothstep(-.35,-.95,el);
    return c;
  }
  /* printed plastic: soft light, a satin sheen, and a ridge for every layer.
     To change the filament, change the two colours. */
  const vec3 FILAMENT=vec3(.150,.002,.013), FILAMENT2=vec3(.06,.066,.067);   // metallic burgundy, graphite
  const vec3 SHEEN=vec3(.66,.012,.052);                                       // the colour of the burgundy's metallic shine
  const float LAYER=.03;
  vec3 printed(vec3 N, vec3 V){
    float flat_ = smoothstep(.93,.99,abs(N.y));
    float row = mix(vL.y/LAYER, length(vL.xz)/.034, flat_);    // walls: layers. flat faces: rings of the nozzle path
    float fw = fwidth(row), sm = 1.-smoothstep(uSmooth-.35, uSmooth, vL.y);   // sm: how far the vapour has melted the layers
    float keep = (1.-smoothstep(.16,.5,fw))*(1.-sm);
    float ph = fract(row)*2.-1.;
    vec3 across = mix(vec3(0,1,0), normalize(vec3(vL.x,0,vL.z)+1e-5), flat_);
    vec3 n = normalize(N + across*sin(ph*3.14159)*.42*keep);
    float groove = mix(1., 1.-.42*smoothstep(.35,1.,abs(ph)), keep);
    float batch = 1.+(hash(floor(row))-.5)*.13*keep;           // no two layers are identical
    float seam = abs(fract(vUv.x-.12+.5)-.5)*6.28318*length(vL.xz);
    n = normalize(n + vec3(.0,.25,.0)*(1.-smoothstep(.0,.022,seam))*(hash(floor(row)+7.)-.5)*keep*(1.-flat_));
    float s=sin(uLight), c=cos(uLight);
    vec3 key=normalize(vec3(-.75*c-.55*s,.72,.55*c-.75*s)), rim=normalize(vec3(.95,.15,-.25)), kick=normalize(vec3(-.8,-.25,-.55));
    vec3 light = WHITE*1.3*pow(clamp(dot(n,key)*.7+.3,0.,1.),2.1)
               + WHITE*.5*pow(clamp(dot(n,rim)*.7+.3,0.,1.),2.6)
               + MARINE*.36*pow(clamp(dot(n,kick)*.7+.3,0.,1.),2.) + vec3(.035,.038,.036);
    vec3 col = mix(FILAMENT2, FILAMENT, vMain)*batch*light*groove;
    float fr = .045+.10*sm+.5*pow(1.-clamp(dot(n,V),0.,1.),5.);
    vec3 H1=normalize(key+V), H2=normalize(rim+V);
    col += WHITE*(pow(max(dot(n,H1),0.),mix(42.,150.,sm))*mix(.75,1.3,sm)*mix(1.,.6,vMain) + pow(max(dot(n,H2),0.),30.)*mix(.4,.12,vMain))*groove;
    vec3 up = normalize(cross(N, normalize(vec3(-vL.z,0,vL.x)+1e-5)));
    vec3 shine = (studio(reflect(-V,n)) + studio(reflect(-V,normalize(n+up*.13))) + studio(reflect(-V,normalize(n-up*.13))))/3.;
    vec3 cell = floor(vL*95.);                                 // metal flake: tiny mirrors, each tilted its own way
    float glint = pow(fract(sin(dot(cell,vec3(127.1,311.7,74.7)))*43758.5453),14.)*(1.-smoothstep(.5,1.4,length(fwidth(vL*95.))));
    shine = mix(shine, vec3(dot(shine,vec3(.34))), .8);         // white light only, or the red turns orange
    col += vMain*SHEEN*pow(shine,vec3(1.25))*(.80+2.2*glint)*groove;
    vec3 coat = studio(reflect(-V,n));
    coat = mix(coat, vec3(dot(coat,vec3(.34))), .85*vMain);
    col += coat*(fr+.03)*mix(1.,.55,vMain)*groove;
    return col;
  }
  float grid(float x){ float w = fwidth(x)*1.1; return 1.-smoothstep(0., w, abs(fract(x-.5)-.5)); }
  float hash3(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); }
  float noise(vec3 p){
    vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(mix(hash3(i),hash3(i+vec3(1,0,0)),f.x),mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x),mix(hash3(i+vec3(0,1,1)),hash3(i+vec3(1,1,1)),f.x),f.y),f.z);
  }
  void main(){
    if (uMode > 2.5) {                                  // VAPOUR (uCut = how high it has risen)
      vec3 q = vP*vec3(1.7,1.1,1.7) - vec3(0,uNozzle*3.,uNozzle);
      float d = noise(q)*.55 + noise(q*2.3+5.)*.3 + noise(q*4.9)*.15;
      float a = smoothstep(.38,.80,d) * (1.-smoothstep(uCut-.7,uCut,vL.y)) * smoothstep(0.,.25,vL.y);
      a *= pow(abs(dot(normalize(vN),normalize(uEye-vP))),1.5)*uAlpha;
      o = vec4(mix(vec3(.80,.88,.86),WHITE,.4)*a*.34, a*.34);
      return;
    }
    if (uMode > 1.5) {                                  // SALT
      if (vP.y < 0.) discard;
      vec3 q = vL*34.;
      float px = length(fwidth(q)), fine = 1.-smoothstep(.5,1.6,px);
      float g = mix(.5, hash3(floor(q))*.6+noise(q*.5)*.4, fine);
      vec3 b = normalize(vN); if (dot(b,uEye-vP) < 0.) b = -b;
      vec3 n = normalize(b + (vec3(noise(q),noise(q+9.),noise(q+21.))-.5)*1.1*fine + (vec3(noise(vL*5.),0.,noise(vL*5.+4.))-.5)*.35);
      float l = pow(clamp(dot(n,normalize(vec3(-.6,.75,.5)))*.6+.4,0.,1.),1.6);
      vec3 c = vec3(.76,.79,.78)*(.62+.5*g)*l + MARINE*.05*clamp(-n.x,0.,1.);
      c += WHITE*pow(hash3(floor(q)+3.),40.)*1.3*fine;  // the odd crystal catches the light
      float core = exp(-pow(vP.x/.85,2.))*exp(-pow((vP.y-1.2)/1.05,2.));
      c = mix(c, c*vec3(1.,.36,.12)+vec3(.62,.12,.01)*core, uHeat*(.25+.75*core));
      c = pow(c/(1.+c*.42), vec3(1./2.2));
      o = vec4(c,1.); return;
    }
    vec3 V = normalize(uEye - vP), N = normalize(vN);
    if (dot(N,V) < 0.) N = -N;
    float nv = clamp(dot(N,V),0.,1.);
    if (uMode < .5) {                                   // SOLID
      if (vL.y > uCut) discard;
      vec3 c = vec3(0);
      if (uPlastic > .5) c = printed(N, V)*vUv.w;
      else {
      float ring = vUv.y*150., fw = fwidth(ring);
      float cutmark = (hash(floor(ring))-.5) * (1.-smoothstep(.25,.9,fw)) * (1.-uSimple);
      vec3 around = normalize(cross(N, abs(N.y)>.99 ? vec3(1,0,0) : vec3(0,1,0)));
      vec3 along = cross(around, N);
      if (uSimple > .5) c = studio(reflect(-V, N));
      else {                                            // turned metal smears light across the tool marks
        for (int k=-3;k<=3;k++) c += studio(reflect(-V, normalize(N + along*(float(k)*.055 + cutmark*.07))));
        c /= 7.;
      }
      vec3 tint = mix(vec3(.55,.58,.58), vec3(.90,.95,.95), vMain);     // the hot end, and a plated steel nozzle
      c *= mix(tint, vec3(1), pow(1.-nv,5.)) * vUv.w;
      }
      if (uPlastic > .5 && vL.y < .21) {                               // four bolt holes in the flange
        float a = mod(vUv.x*4.,1.)-.5, r = length(vL.xz);
        float d = length(vec2(r-.715, a*1.5708*r));
        if (vL.y > .19 || vL.y < .01) {
          c *= smoothstep(.052,.058,d);
          c += WHITE*.45*(1.-smoothstep(.0,.008,abs(d-.064)))*(1.-uSimple);
        }
      }
      if (uPlastic > .5) {                              // the newest layer is still molten, hottest just behind the nozzle
        float behind = fract(uNozzle - vUv.x);
        c += vec3(1.,.17,.03) * exp(-(uCut - vL.y)*26.) * (.22 + 3.2*exp(-behind*7.));
      }
      c = c/(1.+c*.42);
      c = pow(c, vec3(1./2.2));
      float far = 1.-smoothstep(uFade*.5, uFade, length(uEye-vP));
      o = vec4(c*far, far);
      return;
    }
    // LINES (uMode 1)
    if (vL.y < uCut) discard;
    float edge = 1.-smoothstep(0., fwidth(vUv.z)*1.3, min(vUv.z,1.-vUv.z));
    float sil = 1.-smoothstep(0., 1.6, nv/max(fwidth(nv),1e-4));
    float mesh = max(grid(vUv.x*48.), grid(vUv.y*11.));
    float load = exp(-pow((vL.y-.3)/.42,2.)) + .55*exp(-pow((vL.y-2.36)/.16,2.));
    load *= .72+.28*cos(vUv.x*25.133);
    vec3 heat = mix(MARINE*.8, AQUA*1.3, clamp(load*1.25,0.,1.));   // where the load goes: aquamarine up to bright aqua
    vec3 c = WHITE * max(sil, edge*.75) * uDraw * .85;
    c += mix(MARINE*1.15, heat, uStress) * mesh * uMesh * .4;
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
    ['uCam', 'uModel', 'uShift', 'uEye', 'uMode', 'uCut', 'uDraw', 'uMesh', 'uStress', 'uAlpha', 'uLight', 'uFade', 'uSimple', 'uPlastic', 'uNozzle', 'uSmooth', 'uHeat']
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
      salt: function (mesh) {
        gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND);
        self.set({ uMode: 2 }); gl.bindVertexArray(mesh.vao); gl.drawElements(gl.TRIANGLES, mesh.n, gl.UNSIGNED_INT, 0);
      },
      mist: function (mesh) {
        gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        self.set({ uMode: 3 }); gl.bindVertexArray(mesh.vao); gl.drawElements(gl.TRIANGLES, mesh.n, gl.UNSIGNED_INT, 0);
        gl.depthMask(true);
      },
      lines: function (mesh) {
        gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
        self.set({ uMode: 1 }); gl.bindVertexArray(mesh.vao); gl.drawElements(gl.TRIANGLES, mesh.n, gl.UNSIGNED_INT, 0);
        gl.depthMask(true);
      }
    };
    self.set({ uCut: 9, uDraw: 1, uMesh: 0, uStress: 0, uAlpha: 1, uLight: 0, uFade: 1e4, uSimple: 0, uPlastic: 1, uNozzle: 0, uSmooth: -1, uHeat: 0, uShift: [0, 0] });
    gl.vertexAttrib4f(3, 0, 0, 0, 1);               // 1 = burgundy filament
    return self;
  }
  /* camera straight on, dist away, tilted down by pitch */
  function camera(s, fov, dist, pitch, look) {
    var view = mul(move(0, 0, -dist), mul(rotX(pitch), move(0, -look, 0)));
    s.set({ uCam: mul(lens(fov, s.w / s.h, 0.1, 400), view), uEye: [0, look + Math.sin(pitch) * dist, Math.cos(pitch) * dist] });
    return mul(lens(fov, s.w / s.h, 0.1, 400), view);
  }

  /* follow the scroll closely, and come to a full stop with it */
  function follow(now, to, dt) {
    if (still || Math.abs(to - now) < 0.002) return to;
    return now + (to - now) * (1 - Math.exp(-dt * 14));
  }
  /* true when this picture is already on the canvas */
  function same(s, v, extra) {
    var key = [v.toFixed(4), extra, s.canvas.clientWidth, s.canvas.clientHeight, window.devicePixelRatio].join();
    if (key === s.key) return true;
    s.key = key; return false;
  }
  /* check every frame, but only while the canvas is on screen */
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

  /* the nozzle, laying down the layer at height y; lift raises it out of the way */
  function printer(s) {
    var tip = s.load(spin(nozzleProfile, 48)), top = s.load(spin(hotendProfile, 48)), gl = s.gl;
    return function (model, y, angle, lift) {
      var q = angle * Math.PI * 2, w = wallAt(y);
      s.set({ uModel: mul(model, move(w * Math.cos(q), y + 0.01 + lift, w * Math.sin(q))), uCut: 99, uPlastic: 0 });
      s.metal(tip);
      gl.vertexAttrib4f(3, 0, 0, 0, 0); s.metal(top); gl.vertexAttrib4f(3, 0, 0, 0, 1);
      s.set({ uModel: model, uPlastic: 1 });
    };
  }
  var layers = function (y) { return Math.floor(y / LAYER) * LAYER; };

  /* ---------- 1. hero ---------- */
  function hero(s, run) {
    var p = -1, nozzle = printer(s), words = run.querySelector('.hero-text');
    play(s.canvas, function (t, dt) {
      var r = run.getBoundingClientRect(), room = r.height - s.canvas.clientHeight;
      var to = still ? 1 : clamp((s.canvas.getBoundingClientRect().top - r.top) / Math.max(1, room), 0, 1);
      p = p < 0 ? to : follow(p, to, dt);
      var narrow = stacked.matches, box = s.canvas.getBoundingClientRect(), w = words.getBoundingClientRect();
      var free = Math.round(w.top - box.top);       // stacked: the space above the words
      if (same(s, p, narrow ? free : Math.round(w.right))) return;
      s.begin();
      var size = narrow ? Math.min(free * 0.9, s.w * 1.12) : Math.min(s.h * 0.86, (s.w - w.left - words.offsetWidth * 0.86) * 1.12);
      var dist = 3.06 * s.h / (0.5107 * size);
      camera(s, 0.5, dist, 0, 0);
      var m = mul(rotZ(-0.42), mul(rotX(0.62), mul(rotY(0.5 + p * 1.1), move(0, -1.35, 0))));
      var done = clamp(0.42 + p / 0.75 * 0.58, 0, 1), high = layers(done * TOP), spot = (0.62 + p * 5) % 1;
      s.set({
        uModel: m, uShift: narrow ? [0.02, 1 - free / s.h] : [0.48, 0.02], uLight: p * 0.35,
        uCut: done < 1 ? high : 9, uNozzle: spot, uDraw: 0.7, uMesh: 0.6
      });
      s.metal(s.part);
      if (p < 1) {
        nozzle(m, high, spot, ease(0.75, 1, p) * 4.5);
        s.set({ uCut: done < 1 ? high : 9 });
        if (done < 1) s.lines(s.part);
      }
    });
  }

  /* ---------- 2. process ---------- */
  function process(s, section) {
    var body = s.load(spin(bodyProfile, 96)), bed = s.load(spin(bedProfile, 96)), nozzle = printer(s),
      vessel = s.load(spin(vesselProfile, 96)), salt = s.load(spin(saltProfile, 96)), mist = s.load(spin(mistProfile, 64)), steps = [].slice.call(section.querySelectorAll('.steps li'));
    var dims = section.querySelector('.dims'), u = -1, a, turn;
    var bell = dims.querySelector('.d-bell'), throat = dims.querySelector('.d-throat');
    function target() {                             // 0..5 : which step is level with the reading line
      var line = innerHeight * (stacked.matches ? 0.77 : 0.5), mids = steps.map(function (li) {
        var r = li.getBoundingClientRect(); return r.top + Math.min(r.height, innerHeight * 0.4) / 2;
      });
      if (line <= mids[0]) return 0;
      for (var i = 0; i < mids.length - 1; i++) if (line < mids[i + 1]) return i + (line - mids[i]) / (mids[i + 1] - mids[i]);
      return mids.length - 1;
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
      u = u < 0 ? to : follow(u, to, dt);            // u: 0 measure, 1 engineer, 2 print, 3 vapour, 4 salt, 5 fit
      a = u < 2 ? u : 2 + clamp((u - 4.5) / 0.5, 0, 1);
      steps.forEach(function (li, i) { li.classList.toggle('on', Math.round(to) === i); });
      if (same(s, u)) return;
      s.begin();
      var tilt = mix(0.0, 0.42, ease(0.15, 1, a)) - 0.12 * ease(2.2, 3, a);
      var fit = ease(2.15, 2.9, a), k = clamp((a - 1.12) / 0.83, 0, 1);
      var cut = k <= 0 ? -0.02 : k >= 1 ? 9 : layers(k * TOP), spot = (0.2 + k * 8) % 1;
      var room = ease(2.2, 2.6, u) * (1 - ease(4.4, 4.8, u));
      var dist = (mix(8.2, 11, fit) + room * 2) * Math.max(1, 0.92 * s.h / s.w);
      dist *= mix(Math.max(1, 0.72 * s.h / (s.h - 128)), 1, ease(0.15, 1, a));   // short screens: room for the measurements
      var cam = camera(s, 0.44, dist, tilt, mix(1.2, 0.5, fit));
      turn = 0.3 + u * 0.7;
      s.set({
        uShift: [0, 0], uLight: u * 0.12 - 0.3, uModel: rotY(turn), uCut: cut,
        uDraw: mix(1, 0.35, ease(0.3, 1, a)), uMesh: ease(0.3, 0.95, a), uStress: ease(0.55, 1, a), uAlpha: 1, uNozzle: spot,
        uSmooth: mix(-0.1, 2.9, ease(2.5, 3.05, u))
      });
      if (cut > 0) s.metal(s.part);
      var gone = ease(1.95, 2.35, u), here = ease(0.85, 1.12, a);
      if (here > 0 && gone < 1) {
        nozzle(rotY(turn), k >= 1 ? TOP : Math.max(0, cut), spot, (1 - here) * 4 + gone * 4);
        s.set({ uCut: -9, uDraw: 0.5, uMesh: 0.55, uStress: 0, uAlpha: here * (1 - gone) });
        s.lines(bed);
        s.set({ uCut: cut, uDraw: 0.35, uMesh: 1, uStress: 1, uAlpha: 1 });
      }
      if (cut < 2.5) s.lines(s.part);
      var full = ease(3.4, 3.92, u) * (1 - ease(4.12, 4.6, u)), fog = ease(2.4, 2.9, u) * (1 - ease(3.12, 3.5, u));
      if (full > 0) {                               // salt rises, buries the part, drains away
        s.set({ uModel: move(0, full * 2.62, 0), uHeat: ease(3.8, 4.05, u) * (1 - ease(4.15, 4.4, u)) });
        s.salt(salt);
      }
      if (fog > 0) {
        s.set({ uModel: rotY(u * 0.8), uCut: mix(0.2, 3.6, ease(2.4, 3, u)), uNozzle: u, uAlpha: fog });
        s.mist(mist);
      }
      if (room > 0) {
        s.set({ uModel: rotY(0), uCut: -9, uDraw: 0.6, uMesh: 0.16, uStress: 0, uAlpha: room });
        s.lines(vessel);
      }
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
    var gl = s.gl, spots = [], i, j, seen = -1, MAX = 1000, out = section.querySelector('.count'),
      words = section.querySelector('.wrap');
    for (i = -26; i <= 26; i++) for (j = 0; j < 46; j++) {
      var x = (i + (j % 2 ? 0.5 : 0)) * 2.9, z = -j * 2.5;
      spots.push([x, 0, z, 0, Math.hypot(x, z * 0.8)]);
    }
    spots.sort(function (a, b) { return a[4] - b[4]; });
    spots.length = MAX; spots[0][3] = 1;            // the first one is burgundy
    var data = new Float32Array(MAX * 4);
    spots.forEach(function (p, k) { data.set(p.slice(0, 4), k * 4); });
    function many(mesh) {
      gl.bindVertexArray(mesh.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(3, 1);
    }
    many(s.part);
    var p = -1;
    play(s.canvas, function (t, dt) {
      var r = section.getBoundingClientRect(), to = clamp(-r.top / Math.max(1, r.height - innerHeight) * 1.2, 0, 1);
      p = p < 0 ? to : follow(p, to, dt);
      var under = words.getBoundingClientRect().bottom - s.canvas.getBoundingClientRect().top;
      if (same(s, p, Math.round(under))) return;    // nothing moved: leave the last picture up
      var n = Math.max(1, Math.round(Math.pow(MAX, p)));
      if (n !== seen) { out.textContent = n; seen = n; }
      s.begin();
      var e = ease(0, 1, p);
      var tall = stacked.matches, dist = mix(11.5, 30, e) * Math.max(1, mix(0.9, 0.8, e) * Math.sqrt(s.h / s.w));
      var pitch = mix(0.3, tall ? 0.36 : 0.27, e), shift = mix(-0.46, tall ? -0.78 : -0.72, e);
      /* keep the parts between the words and the bottom of the screen: flatten the view until they
         fit, then slide it down. back = how far away the last row is */
      var back = Math.min(112, Math.sqrt(3.7 * (Math.pow(MAX, p) - 1)) / 0.8);
      var roof = 1 - 2 * (under + s.h * 0.025) / s.h, cam, high, low;
      var at = function (y, z) { return (cam[5] * y + cam[9] * z + cam[13]) / (cam[7] * y + cam[11] * z + cam[15]); };
      for (i = 0; i < 6; i++) {
        cam = camera(s, 0.6, dist, pitch, mix(1.2, 0, e));
        high = Math.max(at(2.4, 0), at(2.4, -back)); low = at(-0.1, 0.9);
        var over = (high - low) / (roof + 0.96);
        if (over <= 1) break;
        if (p > 0.3) pitch *= Math.max(0.6, 1 / over);
        dist *= 1 + (over - 1) * (p > 0.3 ? 0.35 : 1);
      }
      shift = Math.min(shift, roof - high);
      if (low + shift < -0.96) shift = Math.min(roof - high, -0.96 - low);
      s.set({ uModel: rotY(0.4), uShift: [0, shift], uFade: mix(60, 135, e) * Math.max(1, dist / 36), uSimple: n > 40 ? 1 : 0, uSmooth: 9, uLight: mix(-0.3, 0.35, p) });
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); s.set({ uMode: 0 });
      gl.bindVertexArray(s.part.vao);
      gl.drawElementsInstanced(gl.TRIANGLES, s.part.n, gl.UNSIGNED_INT, 0, n);
    });
  }

  /* ---------- go ---------- */
  try {
    var q = function (x) { return document.querySelector(x); };
    var A = Scene(q('.hero-canvas'), true); if (!A) return root.classList.remove('gl');
    var B = Scene(q('.process-canvas'), true), C = Scene(q('.scale-canvas'), false);
    if (!B || !C) return root.classList.remove('gl');
    root.classList.add('gl');                       // the 3D layout. The page's head has already asked for it, so nothing jumps
    hero(A, q('.hero-run')); process(B, q('.process')); scale(C, q('.scale'));
  } catch (err) { root.classList.remove('gl'); console.warn('3D off:', err); }
})();
