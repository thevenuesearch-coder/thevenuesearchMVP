'use client';

import { useEffect, useRef } from 'react';

/*
 * Home hero depth field.
 *
 * A field of soft evening lights (warm champagne and cool cyan) drifting
 * upward in real 3D depth behind the venue photographs. Near lights are
 * large and out of focus, far lights are small; the whole field shifts
 * with the cursor so the hero reads as a space, not a flat backdrop.
 *
 * Written against raw WebGL on purpose: the scene is a single draw call
 * of point sprites, so it needs no 3D library. That keeps this chunk at
 * a few kilobytes instead of the 150 KB+ a general-purpose engine costs.
 *
 * Cost controls:
 *   - loaded lazily and only on wide, mouse-driven screens (see
 *     HeroSceneLoader), never on phones or with reduced motion
 *   - pixel ratio capped at 1.5
 *   - rendering stops when the hero is off screen or the tab is hidden
 *   - everything is torn down on unmount
 */

const COUNT = 110;

const VERT = `
attribute vec3 aPos;
attribute vec3 aSeed;
uniform float uTime;
uniform vec2 uPointer;
uniform float uScale;
varying float vTint;
varying float vAlpha;
varying float vSoft;
void main() {
  float z = aPos.z;
  float speed = 0.010 + aSeed.y * 0.016;
  float y = fract(aPos.y + uTime * speed) * 2.6 - 1.3;
  float x = aPos.x + sin(uTime * 0.11 + aSeed.x * 6.2831) * 0.045;
  float spread = mix(1.28, 0.82, z);
  vec2 par = uPointer * mix(0.075, 0.012, z);
  gl_Position = vec4(x * spread + par.x, y * spread + par.y, 0.0, 1.0);

  /* Focus plane sits at z = 0.5; lights away from it grow and soften. */
  float blur = abs(z - 0.5) * 2.0;
  float size = mix(10.0, 64.0, (1.0 - z) * (1.0 - z)) * (0.55 + aSeed.y * 0.9);
  gl_PointSize = size * uScale;

  float edge = smoothstep(1.3, 0.75, abs(y));
  float twinkle = 0.78 + 0.22 * sin(uTime * (0.5 + aSeed.x) + aSeed.z * 40.0);
  vAlpha = edge * twinkle * mix(0.34, 0.11, blur);
  vSoft = blur;
  vTint = aSeed.z;
}
`;

const FRAG = `
precision mediump float;
varying float vTint;
varying float vAlpha;
varying float vSoft;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float disc = 1.0 - smoothstep(mix(0.25, 0.86, vSoft), 1.0, d);
  /* Out-of-focus lights get the brighter rim of a real lens bokeh. */
  float rim = mix(1.0, 0.72 + 0.4 * smoothstep(0.55, 0.95, d), vSoft);
  vec3 warm = vec3(1.0, 0.80, 0.52);
  vec3 cool = vec3(0.30, 0.78, 1.0);
  vec3 col = mix(warm, cool, step(0.42, vTint));
  float a = disc * rim * vAlpha;
  gl_FragColor = vec4(col * a, a);
}
`;

function compile(gl: WebGLRenderingContext, type: number, src: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, src);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

export default function HeroScene() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const host = canvas?.closest<HTMLElement>('.heroV2');
    if (!canvas || !host) return;

    const gl = canvas.getContext('webgl', {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: true,
      powerPreference: 'low-power',
    });
    if (!gl || gl.isContextLost()) return;

    const vs = compile(gl, gl.VERTEX_SHADER, VERT);
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
    const program = gl.createProgram();
    if (!vs || !fs || !program) return;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);

    /* Deterministic layout (no Math.random): the field looks the same on
       every visit, and is weighted toward the right, behind the photos. */
    const data = new Float32Array(COUNT * 6);
    let s = 7;
    const rnd = () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
    for (let i = 0; i < COUNT; i++) {
      const bias = rnd();
      data[i * 6] = (bias * bias * 0.2 + rnd() * 0.8) * 2.4 - 1.0; /* x */
      data[i * 6 + 1] = rnd(); /* y phase */
      data[i * 6 + 2] = rnd(); /* depth */
      data[i * 6 + 3] = rnd();
      data[i * 6 + 4] = rnd();
      data[i * 6 + 5] = rnd();
    }
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(program, 'aPos');
    const aSeed = gl.getAttribLocation(program, 'aSeed');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(aSeed);
    gl.vertexAttribPointer(aSeed, 3, gl.FLOAT, false, 24, 12);

    const uTime = gl.getUniformLocation(program, 'uTime');
    const uPointer = gl.getUniformLocation(program, 'uPointer');
    const uScale = gl.getUniformLocation(program, 'uScale');

    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE); /* additive: lights add up, never muddy */
    gl.clearColor(0, 0, 0, 0);

    let dpr = 1;
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = Math.max(1, Math.round(host.clientWidth * dpr));
      const h = Math.max(1, Math.round(host.clientHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
      }
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(host);

    let tx = 0;
    let ty = 0;
    let px = 0;
    let py = 0;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const r = host.getBoundingClientRect();
      tx = ((e.clientX - r.left) / r.width) * 2 - 1;
      ty = -(((e.clientY - r.top) / r.height) * 2 - 1);
    };
    const onLeave = () => {
      tx = 0;
      ty = 0;
    };
    host.addEventListener('pointermove', onMove, { passive: true });
    host.addEventListener('pointerleave', onLeave);

    let raf = 0;
    let visible = true;
    let lost = false;
    const start = performance.now();

    const frame = (now: number) => {
      raf = 0;
      if (!visible || lost || document.hidden) return;
      px += (tx - px) * 0.045;
      py += (ty - py) * 0.045;
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(uTime, (now - start) / 1000);
      gl.uniform2f(uPointer, -px, -py);
      gl.uniform1f(uScale, dpr * Math.max(0.75, canvas.height / dpr / 820));
      gl.drawArrays(gl.POINTS, 0, COUNT);
      raf = requestAnimationFrame(frame);
    };
    const play = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) play();
    });
    io.observe(host);
    const onVisibility = () => {
      if (!document.hidden) play();
    };
    document.addEventListener('visibilitychange', onVisibility);

    /* If the GPU drops the context, fade the canvas out: the hero keeps
       its static lighting and nothing stale is left on screen. */
    const onLost = (e: Event) => {
      e.preventDefault();
      lost = true;
      delete canvas.dataset.ready;
    };
    canvas.addEventListener('webglcontextlost', onLost);

    play();
    if (!gl.isContextLost()) canvas.dataset.ready = 'true';

    return () => {
      if (raf) cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      host.removeEventListener('pointermove', onMove);
      host.removeEventListener('pointerleave', onLeave);
      canvas.removeEventListener('webglcontextlost', onLost);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      delete canvas.dataset.ready;
      /* The context itself is left alive: React re-runs effects on the
         same canvas in development, and a canvas cannot get a second
         context once its first one is destroyed. It is freed with the
         canvas element. */
    };
  }, []);

  return <canvas ref={ref} className="heroScene" aria-hidden="true" />;
}
