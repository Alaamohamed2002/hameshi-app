/* =========================================================
   هامشي — background depth layer (three.js)
   One slow light form. No silhouette, no edges, no noise.
   ========================================================= */
(function () {
  const canvas = document.getElementById('gl');
  if (!canvas || !window.THREE) return;

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: 'low-power' });
  } catch (e) { return; }

  // the form is a soft gradient: render it small and let CSS scale it up
  const SCALE = 0.42;
  renderer.setPixelRatio(1);
  renderer.setClearColor(0x000000, 0);
  renderer.setSize(window.innerWidth * SCALE, window.innerHeight * SCALE, false);

  const PALETTE = {
    dark:  { warm: [1.00, 0.42, 0.17], cool: [1.00, 0.80, 0.58], alpha: 0.30 },
    light: { warm: [0.96, 0.62, 0.34], cool: [1.00, 0.88, 0.70], alpha: 0.24 }
  };

  const state = {
    t: reduce ? 30 : 0,
    frozen: reduce,
    visible: true,
    theme: document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark'
  };

  const uniforms = {
    uTime: { value: 0 },
    uRes: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
    uWarm: { value: new THREE.Color().fromArray(PALETTE[state.theme].warm) },
    uCool: { value: new THREE.Color().fromArray(PALETTE[state.theme].cool) },
    uAlpha: { value: PALETTE[state.theme].alpha },
    uMouse: { value: new THREE.Vector2(0, 0) }
  };

  const cur = {
    warm: new THREE.Color().fromArray(PALETTE[state.theme].warm),
    cool: new THREE.Color().fromArray(PALETTE[state.theme].cool),
    alpha: PALETTE[state.theme].alpha
  };

  const vert = `
    varying vec2 vUv;
    void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
  `;

  const frag = `
    precision highp float;
    varying vec2 vUv;
    uniform float uTime;
    uniform vec2  uRes;
    uniform vec3  uWarm;
    uniform vec3  uCool;
    uniform float uAlpha;
    uniform vec2  uMouse;

    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
    float noise(vec2 p){
      vec2 i = floor(p), f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float a = hash(i), b = hash(i + vec2(1.0, 0.0));
      float c = hash(i + vec2(0.0, 1.0)), d = hash(i + vec2(1.0, 1.0));
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }
    float fbm(vec2 p){
      float v = 0.0, a = 0.5;
      for (int i = 0; i < 2; i++){ v += a * noise(p); p *= 2.07; a *= 0.5; }
      return v;
    }

    void main(){
      float ar = uRes.x / max(uRes.y, 1.0);
      vec2 q = (vUv - 0.5) * vec2(ar, 1.0);
      float t = uTime;

      // one slow form, drifting on a very long path
      vec2 c = vec2(-0.36 * ar, 0.15)
             + vec2(sin(t * 0.035) * 0.10, cos(t * 0.028) * 0.07)
             + uMouse * 0.06;

      // a clean radial falloff, clouded by slow noise in the alpha only
      float r = length(q - c);
      float radius = 0.42 + sin(t * 0.06) * 0.022;

      float core = 1.0 - smoothstep(0.0, radius, r);
      float halo = 1.0 - smoothstep(0.0, radius * 1.9, r);

      float cloud = fbm(q * 1.15 + vec2(t * 0.020, -t * 0.014));
      float glow = (pow(core, 2.1) * 0.95 + pow(halo, 2.6) * 0.35) * (0.72 + 0.56 * cloud);
      float breathe = 0.86 + 0.14 * sin(t * 0.09);

      vec3 col = mix(uWarm, uCool, pow(core, 2.6) * 0.55);
      float a = glow * uAlpha * breathe;
      // fine dither keeps the gradient clean without a grain layer
      a *= 0.985 + 0.03 * hash(gl_FragCoord.xy);

      gl_FragColor = vec4(col, clamp(a, 0.0, 1.0));
    }
  `;

  const scene = new THREE.Scene();
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms, vertexShader: vert, fragmentShader: frag,
      transparent: true, depthTest: false, depthWrite: false
    })
  );
  quad.position.z = -0.5;   // keep the quad off the ortho near plane (z=0) or it clips along the triangle seam
  scene.add(quad);

  window.HameshiScene = {
    setTheme(name) {
      if (!PALETTE[name]) return;
      state.theme = name;
      cur.warm.setRGB.apply(cur.warm, PALETTE[name].warm);
      cur.cool.setRGB.apply(cur.cool, PALETTE[name].cool);
      cur.alpha = PALETTE[name].alpha;
    },
    setFrozen(v) { state.frozen = !!v; },
    pointer() {}
  };

  let tx = 0, ty = 0, cx = 0, cy = 0;
  window.addEventListener('pointermove', (e) => {
    tx = (e.clientX / window.innerWidth - 0.5) * 2;
    ty = (e.clientY / window.innerHeight - 0.5) * 2;
  }, { passive: true });

  window.addEventListener('resize', () => {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w * SCALE, h * SCALE, false);
    uniforms.uRes.value.set(w, h);
  });

  document.addEventListener('visibilitychange', () => { state.visible = !document.hidden; });

  const clock = new THREE.Clock();

  function frame() {
    requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05);
    if (!state.visible) return;

    if (!state.frozen) state.t += dt;

    const k = Math.min(1, dt * 2.6);
    uniforms.uWarm.value.lerp(cur.warm, k);
    uniforms.uCool.value.lerp(cur.cool, k);
    uniforms.uAlpha.value += (cur.alpha - uniforms.uAlpha.value) * k;
    uniforms.uTime.value = state.t;

    cx += (tx - cx) * Math.min(1, dt * 1.4);
    cy += (ty - cy) * Math.min(1, dt * 1.4);
    uniforms.uMouse.value.set(cx, -cy);

    renderer.render(scene, cam);
  }

  frame();
})();
