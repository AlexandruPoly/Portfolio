import React from 'react';
import { useGLTF } from '@react-three/drei';

export type ModelViewerProps = {
  path: string;
};

function LoadedModel({ path }: { path: string }) {
  const gltf = useGLTF(path);
  return <primitive object={(gltf as any).scene} position={[0, 0, 0]} />;
}

function isDirectUrl(path: string) {
  return /^(https?:|blob:|data:)/.test(path);
}

export default function ModelViewer({ path }: ModelViewerProps) {
  const [ok, setOk] = React.useState<boolean>(false);

  React.useEffect(() => {
    let canceled = false;

    if (!path) {
      setOk(false);
      return;
    }

    if (isDirectUrl(path)) {
      setOk(true);
      return;
    }

    (async () => {
      try {
        // HEAD can be blocked; fallback to a tiny GET
        let res = await fetch(path, { method: 'HEAD' });
        if (!res.ok || res.status === 405) {
          res = await fetch(path, { method: 'GET', headers: { Range: 'bytes=0-0' } });
        }

        const ct = (res.headers.get('content-type') || '').toLowerCase();
        const isHtml = ct.includes('text/html');

        if (!canceled) {
          const nextOk = res.ok && !isHtml;
          setOk(nextOk);
          if (!nextOk) {
            console.warn(`ModelViewer: invalid model URL (got HTML or not found): ${path}`);
          }
        }
      } catch (e) {
        if (!canceled) {
          setOk(false);
          console.warn(`ModelViewer: failed to fetch model: ${path}`, e);
        }
      }
    })();

    return () => {
      canceled = true;
    };
  }, [path]);

  if (!ok) return null;

  return (
    <>
      <LoadedModel path={path} />
      {/* Optional separate controls here if needed */}
      {/* <OrbitControls makeDefault /> */}
    </>
  );
}
