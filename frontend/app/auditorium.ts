import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { Hall, Seat } from "./model";

// One scene per open viewer. Redraw only on interaction, resize or texture load.
export function mount(
  canvas: HTMLCanvasElement,
  hall: Hall,
  seat: Seat | undefined,
  image: string,
) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new T.Scene();
  scene.background = new T.Color(0x0b0b10);
  const camera = new T.PerspectiveCamera(65, 1, 0.025, 60);
  const { widthM: w, heightM: h, centerYM: cy } = hall.screen;
  const rows = [...new Map(hall.seats.map((s) => [s.rowNumber, s])).values()];
  const last = rows.at(-1)!;
  const side = w / 2 + 0.75,
    depth = last.zM + 2.6,
    top = cy + h / 2 + 1.4;
  const eye = seat
    ? new T.Vector3(seat.xM, seat.yM + seat.eyeHeightM, seat.zM)
    : new T.Vector3(0, last.yM + 2.65, depth - 0.35);
  camera.position.copy(eye);
  camera.lookAt(0, seat ? cy : cy - 0.8, 0);
  camera.rotation.reorder("YXZ");
  const start = camera.rotation.clone();
  const paint = (color: number) =>
    new T.MeshStandardMaterial({ color, roughness: 0.88 });
  const glow = (color: number) => new T.MeshBasicMaterial({ color });
  const velvet = paint(0x91132d),
    trim = paint(0x311624),
    dark = paint(0x11101a),
    wall = paint(0x251f2e),
    gold = glow(0xffc389);
  const floor = paint(0x191721);
  const lightCanvas = document.createElement("canvas");
  lightCanvas.width = lightCanvas.height = 128;
  const ctx = lightCanvas.getContext("2d")!;
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, "rgba(255,255,255,1)");
  gradient.addColorStop(0.35, "rgba(255,255,255,.4)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  const falloff = new T.CanvasTexture(lightCanvas);
  const plane = new T.PlaneGeometry();
  function pool(
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    angle: number,
    color: number,
    opacity: number,
  ) {
    const m = new T.Mesh(
      plane,
      new T.MeshBasicMaterial({
        map: falloff,
        transparent: true,
        depthWrite: false,
        opacity,
        color,
        blending: T.AdditiveBlending,
      }),
    );
    m.rotation.y = angle;
    m.scale.set(width, height, 1);
    m.position.set(x, y, z);
    scene.add(m);
  }
  pool(0, cy, -0.1, w * 1.65, h * 2.2, 0, 0xff925c, 0.45);
  const box = new T.BoxGeometry();
  function block(
    material: T.Material,
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    length: number,
  ) {
    const m = new T.Mesh(box, material);
    m.scale.set(width, height, length);
    m.position.set(x, y, z);
    scene.add(m);
  }
  block(dark, 0, top, depth / 2, side * 2, 0.1, depth);
  block(dark, 0, -0.1, depth / 2, side * 2, 0.18, depth);
  block(wall, 0, top / 2, depth, side * 2, top, 0.1);
  block(dark, 0, top / 2, -0.21, side * 2, top, 0.3);
  block(trim, 0, cy, -0.04, w + 0.23, h + 0.23, 0.07);
  const screen = glow(0xffffff);
  block(screen, 0, cy, 0, w, h, 0.02);
  let live = true;
  const draw = () => {
    if (live) renderer.render(scene, camera);
  };
  const texture = new T.TextureLoader().load(image, draw);
  texture.colorSpace = T.SRGBColorSpace;
  screen.map = texture;
  for (const sign of [-1, 1]) {
    block(dark, side * sign, top / 2, depth / 2, 0.2, top, depth);
    for (let z = 1; z < depth; z += 2) {
      block(wall, (side - 0.12) * sign, top / 2, z, 0.15, top - 0.5, 1.85);
      block(dark, (side - 0.2) * sign, 4.2, z, 0.1, 1.32, 0.13);
      block(gold, (side - 0.26) * sign, 4.2, z, 0.03, 1.2, 0.05);
      pool(
        (side - 0.29) * sign,
        4.2,
        z,
        1.8,
        4,
        (-sign * Math.PI) / 2,
        0xff8534,
        0.38,
      );
      pool(
        (side - 0.3) * sign,
        4.2,
        z,
        0.5,
        2.6,
        (-sign * Math.PI) / 2,
        0xff9d56,
        0.55,
      );
      block(dark, (side - 0.24) * sign, 5.7, z + 0.68, 0.28, 0.65, 0.42);
    }
    for (const x of [2.6, 5.8])
      block(gold, x * sign, top - 0.07, depth / 2, 0.038, 0.03, depth);
  }
  rows.forEach((s, i) => {
    const step = rows[i + 1] ? rows[i + 1].zM - s.zM : 1.05;
    block(floor, 0, (s.yM - 0.15) / 2, s.zM, side * 2, s.yM + 0.15, step);
    for (const sign of [-1, 1]) {
      block(
        gold,
        0.43 * sign,
        s.yM + 0.011,
        s.zM - step / 2,
        0.17,
        0.022,
        0.04,
      );
      block(
        gold,
        (side - 1) * sign,
        s.yM + 0.011,
        s.zM - step / 2,
        0.25,
        0.022,
        0.04,
      );
    }
  });
  // Shared mesh per upholstered part, independent of the seat count.
  function part(
    material: T.Material,
    size: number[],
    offset: number[],
    angle = 0,
  ) {
    const geometry = new RoundedBoxGeometry(
      size[0],
      size[1],
      size[2],
      3,
      0.055,
    );
    // Velvet darkens near the seams and along the lower backrest.
    const positions = geometry.getAttribute("position");
    const shades = [];
    for (let i = 0; i < positions.count; i++) {
      const vertical = positions.getY(i) / size[1] + 0.5;
      const edge = 2 * Math.abs(positions.getX(i) / size[0]);
      const shade = 0.33 + 0.67 * vertical - 0.2 * edge ** 3;
      shades.push(shade, shade, shade);
    }
    geometry.setAttribute("color", new T.Float32BufferAttribute(shades, 3));
    material.vertexColors = true;
    const mesh = new T.InstancedMesh(geometry, material, hall.seats.length);
    const obj = new T.Object3D();
    hall.seats.forEach((s, i) => {
      obj.position.set(s.xM + offset[0], s.yM + offset[1], s.zM + offset[2]);
      obj.rotation.x = angle;
      obj.updateMatrix();
      mesh.setMatrixAt(i, obj.matrix);
    });
    scene.add(mesh);
  }
  part(trim, [0.46, 0.37, 0.45], [0, 0.185, 0.03]);
  part(velvet, [0.54, 0.14, 0.54], [0, 0.42, -0.03]);
  part(velvet, [0.57, 0.78, 0.15], [0, 0.74, 0.253], 0.145);
  part(velvet, [0.51, 0.29, 0.15], [0, 0.987, 0.215], 0.145);
  for (const x of [-0.301, 0.301]) {
    part(trim, [0.085, 0.22, 0.54], [x, 0.54, 0]);
    part(dark, [0.086, 0.07, 0.56], [x, 0.67, 0]);
  }
  scene.add(new T.HemisphereLight(0xd6deff, 0x623451, 0.85));
  const reflected = new T.PointLight(0xffc59d, 58, 16);
  reflected.position.set(0, cy, 0.35);
  scene.add(reflected);
  const front = new T.DirectionalLight(0xffebd6, 1.75);
  front.position.set(0, 4, -6);
  scene.add(front);
  const rim = new T.DirectionalLight(0xffbac7, 0.78);
  rim.position.set(-3, 6, 3);
  scene.add(rim);
  const resize = new ResizeObserver(() => {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.fov = Math.min(92, Math.max(60, 90 / camera.aspect));
    camera.updateProjectionMatrix();
    draw();
  });
  resize.observe(canvas);
  function turn(x: number, y: number) {
    camera.rotation.y += x;
    camera.rotation.x = T.MathUtils.clamp(camera.rotation.x + y, -1.42, 1.42);
    draw();
  }
  let prev = [0, 0];
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    prev = [e.clientX, e.clientY];
  };
  canvas.onpointermove = (e) => {
    if (!canvas.hasPointerCapture(e.pointerId)) return;
    turn((e.clientX - prev[0]) * 0.005, (e.clientY - prev[1]) * 0.005);
    prev = [e.clientX, e.clientY];
  };
  canvas.onkeydown = (e) => {
    const move: Record<string, number[]> = {
      ArrowUp: [0, 0.075],
      ArrowDown: [0, -0.075],
      ArrowLeft: [0.075, 0],
      ArrowRight: [-0.075, 0],
    };
    if (move[e.key]) {
      e.preventDefault();
      turn(move[e.key][0], move[e.key][1]);
    }
  };
  return {
    reset: () => {
      camera.rotation.copy(start);
      draw();
    },
    dispose: () => {
      live = false;
      resize.disconnect();
      canvas.onpointerdown = canvas.onpointermove = canvas.onkeydown = null;
      texture.dispose();
      falloff.dispose();
      scene.traverse((obj) => {
        if (obj instanceof T.Mesh) {
          obj.geometry.dispose();
          obj.material.dispose();
          if (obj instanceof T.InstancedMesh) obj.dispose();
        }
      });
      renderer.dispose();
    },
  };
}
