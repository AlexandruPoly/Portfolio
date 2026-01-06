import React, { useEffect, useMemo, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import DefaultScene from './views/DefaultScene';
import WorldScene from './Scene';
import ModelViewer from './views/ModelViewer';
import { UIPanel, SceneKey } from './components/UIPanel';

// @ts-expect-error virtual module provided by Vite plugin
import availableModels from 'virtual:models';

export default function App() {
  const [paused, setPaused] = useState(false);
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [quality, setQuality] = useState<'low' | 'high'>('high');
  const [scene, setScene] = useState<SceneKey>('default');
  const [modelPath, setModelPath] = useState<string>(
    Array.isArray(availableModels) && availableModels[0] ? availableModels[0] : ''
  );
  const [isDragging, setIsDragging] = useState(false);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [brightness, setBrightness] = useState<number>(1.2);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 768px)');
    const handler = (e: MediaQueryListEvent | MediaQueryList) => {
      setIsMobile('matches' in e ? e.matches : (e as MediaQueryList).matches);
    };
    handler(mq);
    mq.addEventListener('change', handler as (e: MediaQueryListEvent) => void);
    return () => mq.removeEventListener('change', handler as (e: MediaQueryListEvent) => void);
  }, []);

  const dpr = useMemo<number | [number, number]>(() => (quality === 'high' ? [1, 2] as [number, number] : 1), [quality]);

  useEffect(() => {
    return () => {
      if (blobUrl) URL.revokeObjectURL(blobUrl);
    };
  }, [blobUrl]);

  // Prevent movement/rotation keys from being eaten by the UI or browser shortcuts when we're not typing.
  useEffect(() => {
    const blocked = new Set(['w', 'a', 's', 'd', ' ', 'q', 'e']);
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (!blocked.has(k)) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName ?? '';
      const isFormField = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable;
      if (isFormField) return;
      e.preventDefault();
    };
    document.addEventListener('keydown', onKey, { capture: true });
    return () => document.removeEventListener('keydown', onKey, { capture: true } as any);
  }, []);

  const onDragOver: React.DragEventHandler<HTMLDivElement> = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const onDragLeave: React.DragEventHandler<HTMLDivElement> = () => {
    setIsDragging(false);
  };

  const onDrop: React.DragEventHandler<HTMLDivElement> = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    const name = file.name.toLowerCase();
    if (!name.endsWith('.glb') && !name.endsWith('.gltf')) return;
    const url = URL.createObjectURL(file);
    if (blobUrl) URL.revokeObjectURL(blobUrl);
    setBlobUrl(url);
    setModelPath(url);
    setScene('viewer');
  };

  useEffect(() => {
    if (!blobUrl && Array.isArray(availableModels) && availableModels.length) {
      if (!modelPath) setModelPath(availableModels[0]);
    }
  }, [blobUrl, modelPath]);

  const resolvedModelPath = useMemo(() => {
    const base = import.meta.env.BASE_URL || '/';
    if (!modelPath) return '';
    if (/^(https?:|blob:|data:)/.test(modelPath)) return modelPath;
    if (modelPath.startsWith(base)) return modelPath;
    const normalized = modelPath.replace(/^\/+/, '');
    return `${base}${normalized}`;
  }, [modelPath]);

  return (
    <div
      className={`app theme-${theme}`}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      <UIPanel
        paused={paused}
        setPaused={setPaused}
        quality={quality}
        setQuality={setQuality}
        theme={theme}
        setTheme={setTheme}
        scene={scene}
        setScene={setScene}
        modelPath={modelPath}
        setModelPath={setModelPath}
        brightness={brightness}
        setBrightness={setBrightness}
        availableModels={availableModels as string[]}
      />

      <Canvas
        dpr={dpr}
        camera={{ position: [3, 3, 3], fov: isMobile ? 75 : 60 }}
        shadows
        tabIndex={0}
        onPointerDown={(e) => {
          (e.target as HTMLElement | null)?.focus?.();
        }}
      >
        <ambientLight intensity={0.6 * brightness} />
        <hemisphereLight args={[0xffffff, 0x444444, 0.4 * brightness]} />
        <directionalLight position={[5, 5, 5]} intensity={1.3 * brightness} castShadow />
        {scene === 'default' ? (
          <DefaultScene paused={paused} />
        ) : scene === 'world' ? (
          <WorldScene paused={paused} />
        ) : (
          <ModelViewer path={resolvedModelPath} />
        )}
        {scene !== 'world' && <OrbitControls makeDefault />}
      </Canvas>

      {isDragging && (
        <div className="drop-hint">Drop a .glb or .gltf here</div>
      )}
    </div>
  );
}
