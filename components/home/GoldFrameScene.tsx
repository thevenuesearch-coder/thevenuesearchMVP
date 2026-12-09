'use client';

import { Canvas, useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type { Group } from 'three';

/*
 * One slow, floating gold frame: two nested square rings and a thin arch
 * ring. Deliberately tiny (no models, no textures, three lights) so the
 * scene costs little GPU time. It only renders while on screen.
 */
function Frame({ reduced }: { reduced: boolean }) {
  const group = useRef<Group>(null);

  useFrame((state) => {
    if (!group.current || reduced) return;
    const t = state.clock.elapsedTime;
    group.current.rotation.y = Math.sin(t * 0.25) * 0.45;
    group.current.rotation.x = Math.sin(t * 0.18) * 0.12;
    group.current.position.y = Math.sin(t * 0.5) * 0.12;
  });

  const gold = { color: '#C6A66B', metalness: 0.9, roughness: 0.28 } as const;

  return (
    <group ref={group} rotation={[0.1, -0.35, 0]}>
      <mesh>
        <torusGeometry args={[1.5, 0.028, 16, 4]} />
        <meshStandardMaterial {...gold} />
      </mesh>
      <mesh rotation={[0, 0, Math.PI / 4]} position={[0, 0, -0.18]} scale={0.78}>
        <torusGeometry args={[1.5, 0.02, 16, 4]} />
        <meshStandardMaterial {...gold} />
      </mesh>
      <mesh position={[0, 0.15, 0.2]}>
        <torusGeometry args={[0.9, 0.016, 16, 64, Math.PI]} />
        <meshStandardMaterial {...gold} />
      </mesh>
    </group>
  );
}

export default function GoldFrameScene({
  active,
  reduced,
}: {
  active: boolean;
  reduced: boolean;
}) {
  return (
    <Canvas
      dpr={[1, 1.5]}
      frameloop={active && !reduced ? 'always' : 'demand'}
      camera={{ position: [0, 0, 5], fov: 38 }}
      gl={{ alpha: true, antialias: true, powerPreference: 'low-power' }}
    >
      <ambientLight intensity={0.7} />
      <directionalLight position={[3, 4, 5]} intensity={2.2} color="#fff3d6" />
      <pointLight position={[-4, -2, 3]} intensity={12} color="#20C4E8" />
      <Frame reduced={reduced} />
    </Canvas>
  );
}
