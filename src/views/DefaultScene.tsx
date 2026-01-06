import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Mesh } from 'three';

type Props = { paused?: boolean };

export default function DefaultScene({ paused = false }: Props) {
  const cubeRef = useRef<Mesh>(null);

  useFrame((_, delta) => {
    if (cubeRef.current && !paused) {
      cubeRef.current.rotation.y += delta * 0.5;
      cubeRef.current.rotation.x += delta * 0.25;
    }
  });

  return (
    <>
      <mesh ref={cubeRef} position={[-1.5, 0.75, 0]} castShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#4f46e5" />
      </mesh>

      <mesh position={[0, 0.5, 0]} castShadow>
        <sphereGeometry args={[0.5, 32, 32]} />
        <meshStandardMaterial color="#22c55e" />
      </mesh>

      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[10, 10]} />
        <meshStandardMaterial color="#111827" />
      </mesh>
    </>
  );
}
