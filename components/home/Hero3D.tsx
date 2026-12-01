'use client';

import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';

/*
 * Atmosphere layer behind the homepage hero: a slow field of lantern-light
 * particles and a few thin halo rings, with a gentle camera parallax that
 * follows the cursor. It carries no information and sits behind the venue
 * photographs, so if it never loads the hero is simply the CSS gradient.
 *
 * Cost controls: ~600 additive points and 4 line-thin tori (one draw call
 * each), no lights, no post-processing, pixel ratio capped at 1.5, and the
 * render loop stops whenever the hero is scrolled out of view.
 */

const PARTICLES = 600;

/* Deterministic PRNG so the field is identical on every mount. */
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeSprite() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  if (g) {
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.35, 'rgba(255,255,255,0.35)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const PALETTE = [
  new THREE.Color('#20C4E8'),
  new THREE.Color('#287DEB'),
  new THREE.Color('#9CC8FF'),
  new THREE.Color('#C6A66B'),
];

function Particles() {
  const ref = useRef<THREE.Points>(null);

  const { geometry, sprite } = useMemo(() => {
    const rand = mulberry32(20261201);
    const pos = new Float32Array(PARTICLES * 3);
    const col = new Float32Array(PARTICLES * 3);

    for (let i = 0; i < PARTICLES; i++) {
      pos[i * 3] = (rand() - 0.5) * 18;
      pos[i * 3 + 1] = (rand() - 0.5) * 9;
      pos[i * 3 + 2] = (rand() - 0.5) * 8 - 1;

      /* Mostly cool blues, the occasional warm gold spark. */
      const pick = rand();
      const c = PALETTE[pick > 0.94 ? 3 : pick > 0.6 ? 1 : pick > 0.3 ? 2 : 0];
      const dim = 0.45 + rand() * 0.55;
      col[i * 3] = c.r * dim;
      col[i * 3 + 1] = c.g * dim;
      col[i * 3 + 2] = c.b * dim;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return { geometry: geo, sprite: makeSprite() };
  }, []);

  useEffect(
    () => () => {
      geometry.dispose();
      sprite.dispose();
    },
    [geometry, sprite]
  );

  useFrame((_, delta) => {
    if (!ref.current) return;
    ref.current.rotation.y += delta * 0.012;
    ref.current.position.y = Math.sin(performance.now() / 6000) * 0.12;
  });

  return (
    <points ref={ref} geometry={geometry}>
      <pointsMaterial
        map={sprite}
        size={0.16}
        sizeAttenuation
        vertexColors
        transparent
        opacity={0.85}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}

type RingSpec = {
  radius: number;
  tube: number;
  color: string;
  opacity: number;
  speed: number;
  tilt: [number, number];
};

const RINGS: RingSpec[] = [
  { radius: 1.45, tube: 0.006, color: '#C6A66B', opacity: 0.55, speed: 0.1, tilt: [1.1, 0.3] },
  { radius: 1.95, tube: 0.005, color: '#20C4E8', opacity: 0.42, speed: -0.07, tilt: [1.25, -0.2] },
  { radius: 2.5, tube: 0.005, color: '#287DEB', opacity: 0.34, speed: 0.05, tilt: [0.95, 0.5] },
  { radius: 3.1, tube: 0.004, color: '#9CC8FF', opacity: 0.2, speed: -0.035, tilt: [1.35, 0.1] },
];

function Halo() {
  const group = useRef<THREE.Group>(null);
  const refs = useRef<(THREE.Mesh | null)[]>([]);

  useFrame((_, delta) => {
    refs.current.forEach((mesh, i) => {
      if (mesh) mesh.rotation.z += delta * RINGS[i].speed;
    });
    if (group.current) {
      group.current.rotation.y = Math.sin(performance.now() / 9000) * 0.18;
    }
  });

  return (
    <group ref={group} position={[2.7, 0.1, -1.5]}>
      {RINGS.map((r, i) => (
        <mesh
          key={r.radius}
          ref={(el) => {
            refs.current[i] = el;
          }}
          rotation={[r.tilt[0], r.tilt[1], 0]}
        >
          <torusGeometry args={[r.radius, r.tube, 6, 180]} />
          <meshBasicMaterial
            color={r.color}
            transparent
            opacity={r.opacity}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      ))}
    </group>
  );
}

/* Cursor parallax on the camera. Listens on window because the canvas
   itself is pointer-events:none (it must never block the search box). */
function Rig() {
  const { camera } = useThree();
  const target = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      target.current.x = (e.clientX / window.innerWidth - 0.5) * 2;
      target.current.y = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, []);

  useFrame((_, delta) => {
    const k = 1 - Math.exp(-delta * 2.5);
    camera.position.x += (target.current.x * 0.7 - camera.position.x) * k;
    camera.position.y += (-target.current.y * 0.45 - camera.position.y) * k;
    camera.lookAt(0, 0, 0);
  });

  return null;
}

export default function Hero3D({ onReady }: { onReady: () => void }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);

  /* Stop rendering entirely while the hero is off-screen. */
  useEffect(() => {
    const el = wrap.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      ([entry]) => setVisible(entry.isIntersecting),
      { threshold: 0 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={wrap} className="heroV3dCanvas">
      <Canvas
        dpr={[1, 1.5]}
        frameloop={visible ? 'always' : 'never'}
        camera={{ position: [0, 0, 7], fov: 45, near: 0.1, far: 40 }}
        gl={{ antialias: false, alpha: true, powerPreference: 'low-power' }}
        onCreated={() => onReady()}
      >
        <Rig />
        <Particles />
        <Halo />
      </Canvas>
    </div>
  );
}
