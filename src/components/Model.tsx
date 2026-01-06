import React from 'react';
import { useGLTF } from '@react-three/drei';
import type { Group } from 'three';

export type ModelProps = {
  path: string;
  position?: [number, number, number];
  scale?: number | [number, number, number];
};

export function Model({ path, position = [0, 0, 0], scale = 1 }: ModelProps) {
  const gltf = useGLTF(path, false, false, (loader) => {
    (loader as any).register?.(() => ({ name: 'KHR_materials_pbrSpecularGlossiness' }));
  }) as unknown as { scene: Group };
  return <primitive object={gltf.scene} position={position} scale={scale} />;
}

export function preloadModel(path: string) {
  useGLTF.preload(path, false, false, (loader) => {
    (loader as any).register?.(() => ({ name: 'KHR_materials_pbrSpecularGlossiness' }));
  });
}
