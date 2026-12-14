import {
  Color,
  DirectionalLight,
  HemisphereLight,
  IcosahedronGeometry,
  InstancedMesh,
  MeshLambertMaterial,
  Object3D,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
} from "three";

const SPHERE_COUNT = 140;
const FORM_SECONDS = 2.4;
const STAGGER_SECONDS = 0.6;
// --cat-1 (mel), --cat-21 (pêssego), --cat-13 (menta) and --brand in styles/presets/soldi.css.
const TONES = ["#ae8e44", "#cc7b86", "#26a198"].map((hex) => new Color(hex));
const BRAND = new Color("#357a6d");
const CAMERA_DISTANCE = 10;
const FIELD_OF_VIEW = 35;

interface Sphere {
  from: { x: number; y: number; z: number };
  to: { x: number; y: number; z: number };
  size: number;
  phase: number;
  tone: Color;
  green: number;
}

const random = (min: number, max: number) => min + Math.random() * (max - min);
const clamp01 = (value: number) => Math.min(Math.max(value, 0), 1);
const easeOutCubic = (value: number) => 1 - (1 - value) ** 3;
const smoothstep = (edge0: number, edge1: number, value: number) => {
  const step = clamp01((value - edge0) / (edge1 - edge0));
  return step * step * (3 - 2 * step);
};

// Positions are in viewport units (-1..1 on both axes) and scaled to world units each frame, so a resize needs no rebuild.
const createSpheres = (): Sphere[] =>
  Array.from({ length: SPHERE_COUNT }, (_, index) => {
    const along = (index + Math.random()) / SPHERE_COUNT;
    return {
      from: { x: random(-0.3, 1.2), y: random(-1.3, 1.3), z: random(-5, 2) },
      to: {
        x: 0.08 + along * 0.84 + random(-0.04, 0.04),
        y: -0.72 + 1.42 * along ** 1.7 + random(-0.06, 0.06),
        z: random(-0.8, 0.8),
      },
      size: random(0.07, 0.15) * (1 + along * 0.6),
      phase: Math.random() * Math.PI * 2,
      tone: TONES[index % TONES.length] ?? BRAND,
      green: smoothstep(0.62, 0.9, along),
    };
  });

export const mountHeroScene = (container: HTMLElement) => {
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
  } catch {
    return undefined;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.domElement.style.cssText = "width:100%;height:100%;opacity:0;transition:opacity 1.2s ease";
  container.appendChild(renderer.domElement);

  const scene = new Scene();
  const camera = new PerspectiveCamera(FIELD_OF_VIEW, 1, 0.1, 50);
  camera.position.z = CAMERA_DISTANCE;
  const halfHeight = CAMERA_DISTANCE * Math.tan(((FIELD_OF_VIEW / 2) * Math.PI) / 180);
  let halfWidth = halfHeight;

  const geometry = new IcosahedronGeometry(1, 2);
  const material = new MeshLambertMaterial();
  const field = new InstancedMesh(geometry, material, SPHERE_COUNT);
  const directional = new DirectionalLight(0xffffff, 1.1);
  directional.position.set(3, 5, 6);
  scene.add(field, new HemisphereLight(0xffffff, 0xe6f1ee, 2.2), directional);

  const spheres = createSpheres();
  const placement = new Object3D();
  const tint = new Color();
  const pointer = { x: 0, y: 0 };
  const target = { x: 0, y: 0 };
  const start = performance.now();
  let frame = 0;
  let visible = true;

  const layout = () => {
    const { clientWidth: width, clientHeight: height } = container;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    halfWidth = halfHeight * camera.aspect;
  };

  const render = () => {
    const time = (performance.now() - start) / 1000;
    const tinting = time < FORM_SECONDS + 0.2;
    pointer.x += (target.x - pointer.x) * 0.04;
    pointer.y += (target.y - pointer.y) * 0.04;
    const scroll = Math.min(window.scrollY / window.innerHeight, 1.5);

    spheres.forEach((sphere, index) => {
      const delay = ((sphere.to.x + 0.3) / 1.3) * STAGGER_SECONDS;
      const progress = easeOutCubic(clamp01((time - delay) / (FORM_SECONDS - STAGGER_SECONDS)));
      const float = Math.sin(time * 0.8 + sphere.phase) * 0.012;
      const x = sphere.from.x + (sphere.to.x - sphere.from.x) * progress + Math.cos(time * 0.6 + sphere.phase) * 0.006;
      const y = sphere.from.y + (sphere.to.y - sphere.from.y) * progress + float;
      placement.position.set(x * halfWidth, y * halfHeight, sphere.from.z + (sphere.to.z - sphere.from.z) * progress);
      placement.scale.setScalar(sphere.size * halfHeight * (0.6 + 0.4 * progress));
      placement.updateMatrix();
      field.setMatrixAt(index, placement.matrix);
      if (tinting) field.setColorAt(index, tint.copy(sphere.tone).lerp(BRAND, sphere.green * progress));
    });
    field.instanceMatrix.needsUpdate = true;
    if (field.instanceColor) field.instanceColor.needsUpdate = true;

    field.position.set(pointer.x * 0.25, scroll * 0.9, 0);
    field.rotation.set(pointer.y * 0.06, pointer.x * 0.1, 0);
    renderer.render(scene, camera);
  };

  const loop = () => {
    render();
    if (visible && !document.hidden) frame = requestAnimationFrame(loop);
  };
  const resume = () => {
    cancelAnimationFrame(frame);
    if (visible && !document.hidden) frame = requestAnimationFrame(loop);
  };
  const onPointerMove = (event: PointerEvent) => {
    target.x = (event.clientX / window.innerWidth) * 2 - 1;
    target.y = (event.clientY / window.innerHeight) * 2 - 1;
  };

  const visibility = new IntersectionObserver(([entry]) => {
    visible = Boolean(entry?.isIntersecting);
    resume();
  });
  visibility.observe(container);
  const resize = new ResizeObserver(layout);
  resize.observe(container);
  layout();
  render();
  requestAnimationFrame(() => {
    renderer.domElement.style.opacity = "1";
  });
  resume();
  window.addEventListener("pointermove", onPointerMove, { passive: true });
  document.addEventListener("visibilitychange", resume);

  return () => {
    cancelAnimationFrame(frame);
    visibility.disconnect();
    resize.disconnect();
    window.removeEventListener("pointermove", onPointerMove);
    document.removeEventListener("visibilitychange", resume);
    geometry.dispose();
    material.dispose();
    field.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  };
};
