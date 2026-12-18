import * as T from 'three';

// An illustrative route, independent of geographic tracking and dispatch state.
export function mountRoute(canvas: HTMLCanvasElement, paused: () => boolean) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.8));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-8, 8, 4, -4, 0.1, 100);
  camera.position.set(3, 10, 17);
  camera.lookAt(0, 0.65, 0);
  const sun = new T.DirectionalLight(0xfff4dc, 2.2);
  sun.position.set(-6, 12, 7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, {
    left: -10,
    right: 10,
    top: 8,
    bottom: -8,
  });
  sun.shadow.bias = -0.0005;
  scene.add(sun, new T.HemisphereLight(0xffffff, 0xc4e1ed, 1.85));
  const navy = 0x063e33,
    teal = 0x007c58,
    white = 0xfff9ea,
    glass = 0x476e82,
    orange = 0xffbd29;
  function mesh(
    parent: T.Object3D,
    geo: T.BufferGeometry,
    color: number,
    x: number,
    y: number,
    z: number,
  ) {
    const m = new T.Mesh(
      geo,
      new T.MeshStandardMaterial({ color, roughness: 0.82 }),
    );
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  function box(
    p: T.Object3D,
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    return mesh(p, new T.BoxGeometry(w, h, d), c, x, y, z);
  }
  box(scene, 0x8eaaa2, 0, -0.33, 0, 14, 0.48, 5.6);
  box(scene, 0xd3e6ad, 0, -0.06, 0, 14, 0.12, 5.6);
  box(scene, 0x354f46, 0, 0.025, 1.5, 14, 0.05, 1.45);
  for (let i = -6; i <= 6; i++)
    box(scene, white, i, 0.055, 1.5, 0.46, 0.012, 0.045);
  for (const side of [-1, 1]) {
    const x = side * 4.8,
      h = side < 0 ? 1.55 : 2.32;
    box(scene, 0xe2e3d5, x, 0.08, -0.9, 3.95, 0.16, 3.1);
    box(scene, white, x, h / 2 + 0.16, -1, 3.35, h, 2.22);
    box(scene, side < 0 ? navy : teal, x, h + 0.2, -1, 3.6, 0.18, 2.45);
    box(scene, white, x, h + 0.32, -1, 3.26, 0.06, 2.14);
    for (const dx of [-1.12, 1.12]) {
      box(scene, glass, x + dx, 0.88, 0.13, 0.77, 0.82, 0.07);
      box(scene, white, x + dx, 0.88, 0.18, 0.045, 0.82, 0.025);
      if (side > 0) box(scene, glass, x + dx, 1.89, 0.13, 0.77, 0.52, 0.07);
    }
    box(scene, navy, x, 0.76, 0.14, 1, 1.22, 0.1);
    box(scene, teal, x, 1.42, 0.32, 1.4, 0.1, 0.65);
    if (side > 0) {
      box(scene, teal, x, 1.98, 0.14, 0.65, 0.2, 0.08);
      box(scene, teal, x, 1.98, 0.14, 0.2, 0.65, 0.08);
    } else
      for (let i = 0; i < 3; i++) {
        const cx = x + 1.35 - (i % 2) * 0.48,
          cy = 0.4 + Math.floor(i / 2) * 0.48;
        box(scene, orange, cx, cy, 0.44, 0.46, 0.47, 0.43);
        box(scene, white, cx, cy, 0.44, 0.075, 0.48, 0.445);
      }
  }
  for (const [x, z, k] of [
    [-2.45, -1, 1.2],
    [-1.6, -1.7, 0.85],
    [2.2, -1.55, 1.4],
    [1.45, -0.65, 0.72],
    [-0.6, -2, 0.9],
  ]) {
    box(scene, 0x876449, x, 0.45 * k, z, 0.13, k, 0.13);
    mesh(
      scene,
      new T.DodecahedronGeometry(0.57 * k, 1),
      k > 1 ? 0x348070 : 0x77a64b,
      x,
      1.22 * k,
      z,
    ).scale.y = 1.35;
  }
  const van = new T.Group();
  scene.add(van);
  box(van, white, -0.25, 0.66, 0, 1.38, 0.94, 0.84);
  box(van, teal, 0.78, 0.53, 0, 0.7, 0.7, 0.82);
  box(van, glass, 0.81, 0.74, 0, 0.66, 0.31, 0.84);
  box(van, teal, 0.77, 0.93, 0, 0.73, 0.07, 0.85);
  box(van, navy, 0.1, 0.26, 0, 2.14, 0.13, 0.84);
  box(van, teal, -0.26, 0.74, 0.428, 0.42, 0.12, 0.03);
  box(van, teal, -0.26, 0.74, 0.428, 0.12, 0.42, 0.03);
  box(van, teal, -0.26, 0.74, -0.428, 0.12, 0.42, 0.03);
  box(van, teal, -0.26, 0.74, -0.428, 0.42, 0.12, 0.03);
  box(van,0xffc928,0.26,1.18,0,.15,.1,.55);
  for(const side of [-1,1]){
    box(van,0xffca35,-.25,.41,.426*side,1.36,.09,.015);
    box(van,0xfff3b1,1.14,.41,.26*side,.04,.13,.19);
    box(van,0xea5539,-.95,.43,.29*side,.04,.2,.1);
  }
  const wheels: T.Mesh[] = [];
  for (const x of [-0.58, 0.78])
    for (const z of [-0.42, 0.42]) {
      const wheel = mesh(
        van,
        new T.CylinderGeometry(0.206, 0.206, 0.13, 20),
        0x162331,
        x,
        0.21,
        z,
      );
      wheel.rotation.x = Math.PI / 2;
      wheels.push(wheel);
      box(wheel, 0xbacbd1, 0, z > 0 ? 0.073 : -0.073, 0, 0.19, 0.03, 0.055);
    }
  let elapsed = 0,
    last = 0,
    frame = 0,
    visible = true,
    dirty = true;
  const resize = new ResizeObserver(() => {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    const half = Math.max(7.95, (3.5 * w) / h);
    camera.left = -half;
    camera.right = half;
    camera.top = (half * h) / w;
    camera.bottom = -camera.top;
    camera.updateProjectionMatrix();
    dirty = true;
  });
  resize.observe(canvas);
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
  });
  observer.observe(canvas);
  function draw(time: number) {
    frame = requestAnimationFrame(draw);
    if (!visible || time - last < 32) return;
    const dt = Math.min(65, time - last);
    last = time;
    if (!dirty && paused()) return;
    dirty = false;
    if (!paused()) elapsed += dt;
    const t = (elapsed % 10000) / 10000;
    van.position.set(
      -4.9 * Math.cos(2 * Math.PI * t),
      0.06,
      1.52 + 0.33 * Math.sin(2 * Math.PI * t),
    );
    van.rotation.y = Math.atan2(
      -0.33 * Math.cos(t * 2 * Math.PI),
      4.9 * Math.sin(t * 2 * Math.PI),
    );
    for (const wheel of wheels) wheel.rotation.y -= dt * 0.009;
    renderer.render(scene, camera);
  }
  draw(100);
  return () => {
    cancelAnimationFrame(frame);
    resize.disconnect();
    observer.disconnect();
    scene.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.geometry.dispose();
        o.material.dispose();
      }
    });
    sun.shadow.dispose();
    renderer.dispose();
  };
}
