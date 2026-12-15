import { BRAZIL_COLUMNS, BRAZIL_POINTS, BRAZIL_ROWS } from "./brazil-points";

const TONED_SHARE = 0.22;
const PARALLAX_PX = 10;
const MAX_PIXEL_RATIO = 1.5;
const FRAME_MS = 32;
const ASPECT = (BRAZIL_COLUMNS - 1) / (BRAZIL_ROWS - 1);

const VERTEX_SHADER = `
attribute vec2 aPosition;
attribute float aSeed;
attribute float aTone;
uniform vec2 uResolution;
uniform vec4 uFrame;
uniform vec2 uPointer;
uniform float uDot;
uniform float uScroll;
uniform float uTime;
uniform vec3 uTones[3];
varying vec3 vColor;
varying float vAlpha;

void main() {
  float scale = 1.0 + uScroll * 0.08;
  vec2 center = uFrame.xy + uFrame.zw * 0.5;
  vec2 position = center + (aPosition - 0.5) * uFrame.zw * scale + uPointer * (0.4 + aSeed);
  vec2 clip = position / uResolution * 2.0 - 1.0;
  gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);

  float glow = pow(0.5 + 0.5 * sin(uTime * (0.3 + aSeed * 0.35) + aSeed * 40.0), 6.0);
  vec3 neutral = vec3(0.72, 0.70, 0.66);
  vec3 tone = aTone < 1.5 ? uTones[0] : aTone < 2.5 ? uTones[1] : uTones[2];
  float toned = step(0.5, aTone);
  vColor = mix(neutral, tone, toned);
  vAlpha = mix(0.32 + 0.1 * glow, 0.22 + 0.68 * glow, toned);
  gl_PointSize = uDot * (1.0 + 0.4 * glow * toned);
}
`;

const FRAGMENT_SHADER = `
precision mediump float;
varying vec3 vColor;
varying float vAlpha;

void main() {
  float alpha = vAlpha * (1.0 - smoothstep(0.28, 0.5, length(gl_PointCoord - 0.5)));
  gl_FragColor = vec4(vColor * alpha, alpha);
}
`;

/** The logo's honey, peach and mint, so the map follows the palette in use. */
const TONE_PROPERTIES = ["--logo-1", "--logo-2", "--logo-4"];
const FALLBACK_TONE = [0.21, 0.48, 0.43];

export const readTone = (style: CSSStyleDeclaration, property: string) => {
  const hex = style
    .getPropertyValue(property)
    .trim()
    .match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if (!hex) return FALLBACK_TONE;
  return hex.slice(1).map((channel) => Number.parseInt(channel, 16) / 255);
};

const seededRandom = (seed: number) => {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
};

const compile = (gl: WebGLRenderingContext, type: number, source: string) => {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
};

const createProgram = (gl: WebGLRenderingContext) => {
  const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
  const program = gl.createProgram();
  if (!vertex || !fragment || !program) return null;
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
};

const buildAttributes = (count: number) => {
  const random = seededRandom(249);
  const positions = Float32Array.from(BRAZIL_POINTS, (value, index) =>
    index % 2 === 0 ? value / (BRAZIL_COLUMNS - 1) : value / (BRAZIL_ROWS - 1),
  );
  const seeds = Float32Array.from({ length: count }, () => random());
  const tones = Float32Array.from({ length: count }, () => (random() < TONED_SHARE ? 1 + Math.floor(random() * 3) : 0));
  return { positions, seeds, tones };
};

/** Mounts the dot map into `container`; returns its dispose, or undefined when WebGL is unavailable. */
export const mountDotMap = (container: HTMLElement) => {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl", { alpha: true, antialias: false, premultipliedAlpha: true });
  if (!gl) return undefined;
  const program = createProgram(gl);
  if (!program) return undefined;

  const count = BRAZIL_POINTS.length / 2;
  const attributes = buildAttributes(count);
  const buffers: WebGLBuffer[] = [];
  const bind = (name: string, data: Float32Array, size: number) => {
    const buffer = gl.createBuffer();
    const location = gl.getAttribLocation(program, name);
    if (!buffer || location < 0) return;
    buffers.push(buffer);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, 0, 0);
  };
  // biome-ignore lint/correctness/useHookAtTopLevel: WebGL's useProgram, not a React hook.
  gl.useProgram(program);
  bind("aPosition", attributes.positions, 2);
  bind("aSeed", attributes.seeds, 1);
  bind("aTone", attributes.tones, 1);
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const uniforms = {
    resolution: uniform("uResolution"),
    frame: uniform("uFrame"),
    pointer: uniform("uPointer"),
    dot: uniform("uDot"),
    scroll: uniform("uScroll"),
    time: uniform("uTime"),
  };
  const rootStyle = getComputedStyle(document.documentElement);
  gl.uniform3fv(
    uniform("uTones"),
    TONE_PROPERTIES.flatMap((property) => readTone(rootStyle, property)),
  );
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);

  const pixelRatio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
  canvas.style.cssText = "width:100%;height:100%;opacity:0;transition:opacity 1.2s ease";
  container.appendChild(canvas);

  const layout = () => {
    canvas.width = Math.max(1, Math.round(container.clientWidth * pixelRatio));
    canvas.height = Math.max(1, Math.round(container.clientHeight * pixelRatio));
    gl.viewport(0, 0, canvas.width, canvas.height);
    const frameHeight = Math.min(canvas.height * 0.97, (canvas.width * 0.81) / ASPECT);
    const frameWidth = frameHeight * ASPECT;
    gl.uniform2f(uniforms.resolution, canvas.width, canvas.height);
    gl.uniform4f(
      uniforms.frame,
      canvas.width * 0.985 - frameWidth,
      canvas.height * 0.985 - frameHeight,
      frameWidth,
      frameHeight,
    );
    gl.uniform1f(uniforms.dot, (frameWidth / (BRAZIL_COLUMNS - 1)) * 0.62);
  };

  const pointer = { x: 0, y: 0 };
  const target = { x: 0, y: 0 };
  const onPointerMove = (event: PointerEvent) => {
    target.x = ((event.clientX / window.innerWidth) * 2 - 1) * PARALLAX_PX * pixelRatio;
    target.y = ((event.clientY / window.innerHeight) * 2 - 1) * PARALLAX_PX * pixelRatio;
  };

  const start = performance.now();
  const render = () => {
    pointer.x += (target.x - pointer.x) * 0.04;
    pointer.y += (target.y - pointer.y) * 0.04;
    gl.uniform2f(uniforms.pointer, pointer.x, pointer.y);
    gl.uniform1f(uniforms.scroll, Math.min(window.scrollY / window.innerHeight, 1));
    gl.uniform1f(uniforms.time, (performance.now() - start) / 1000);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.POINTS, 0, count);
  };

  let frame = 0;
  let lastFrame = 0;
  let visible = true;
  const loop = (now: number) => {
    if (now - lastFrame >= FRAME_MS) {
      lastFrame = now;
      render();
    }
    frame = requestAnimationFrame(loop);
  };
  const resume = () => {
    cancelAnimationFrame(frame);
    if (canvas.isConnected && visible && !document.hidden) frame = requestAnimationFrame(loop);
  };
  const onContextLost = () => {
    cancelAnimationFrame(frame);
    canvas.remove();
  };

  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry?.isIntersecting ?? false;
    resume();
  });
  visibility.observe(container);
  const resize = new ResizeObserver(layout);
  resize.observe(container);

  layout();
  render();
  requestAnimationFrame(() => {
    canvas.style.opacity = "1";
  });
  resume();
  window.addEventListener("pointermove", onPointerMove, { passive: true });
  document.addEventListener("visibilitychange", resume);
  canvas.addEventListener("webglcontextlost", onContextLost);

  return () => {
    cancelAnimationFrame(frame);
    visibility.disconnect();
    resize.disconnect();
    window.removeEventListener("pointermove", onPointerMove);
    document.removeEventListener("visibilitychange", resume);
    canvas.removeEventListener("webglcontextlost", onContextLost);
    for (const buffer of buffers) gl.deleteBuffer(buffer);
    gl.deleteProgram(program);
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    canvas.remove();
  };
};
