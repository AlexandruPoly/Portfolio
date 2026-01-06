import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { CuboidCollider, MeshCollider, Physics, RigidBody, type RapierRigidBody } from '@react-three/rapier';
import { useGLTF } from '@react-three/drei';
import { Box3, type Group, type Object3D, Vector3 } from 'three';
import { CameraController } from './game/CameraController';
import { PlayerController } from './game/PlayerController';

type Props = { paused?: boolean };

const canardPath = `${import.meta.env.BASE_URL}models/yellow_rubber_duck.glb`;

function isDirectUrl(path: string) {
  return /^(https?:|blob:|data:)/.test(path);
}

function DuckPlayerRigidBody({
  bodyRef,
  path,
  position,
  groundedCountRef,
}: {
  bodyRef: React.RefObject<RapierRigidBody>;
  path: string;
  position: [number, number, number];
  groundedCountRef: React.MutableRefObject<number>;
}) {
  const gltf = useGLTF(path) as unknown as { scene: Group };

  useEffect(() => {
    gltf.scene.traverse((obj: Object3D) => {
      const mesh = obj as any;
      if (mesh && mesh.isMesh) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
    });
  }, [gltf.scene]);

  const { scale, offset, colliderHalfExtents } = useMemo(() => {
    // Fit model to player collider height (1.0), center it on XZ, and sit it on the collider bottom.
    gltf.scene.updateWorldMatrix(true, true);
    const box = new Box3().setFromObject(gltf.scene);
    const sizeWorld = new Vector3();
    const centerWorld = new Vector3();
    const minWorld = new Vector3();
    box.getSize(sizeWorld);
    box.getCenter(centerWorld);
    minWorld.copy(box.min);

    // Convert world-space bounds into the model's local space so we can apply a correct local offset.
    const centerLocal = gltf.scene.worldToLocal(centerWorld.clone());
    const minLocal = gltf.scene.worldToLocal(minWorld.clone());

    const targetHeight = 1.0;
    const modelHeightWorld = sizeWorld.y || 1;
    const s = targetHeight / modelHeightWorld;

    // Offset in the model's local space (applied under the scaling group)
    const off: [number, number, number] = [-centerLocal.x, -minLocal.y, -centerLocal.z];

    // Keep a half-height reference so we can place the visual and foot sensor.
    // (Actual collision shape will come from a convex-hull mesh collider.)
    // Add a small margin to avoid tiny visual intersections.
    const margin = 0.03;
    const halfX = (sizeWorld.x * s) / 2 + margin;
    const halfY = targetHeight / 2 + margin;
    const halfZ = (sizeWorld.z * s) / 2 + margin;

    return {
      scale: s,
      offset: off,
      colliderHalfExtents: [halfX, halfY, halfZ] as const,
    };
  }, [gltf.scene]);

  const [halfX, halfY, halfZ] = colliderHalfExtents;
  const footSensorHalfY = 0.03;
  const footSensorY = -(halfY + footSensorHalfY + 0.01);

  return (
    <RigidBody
      ref={bodyRef}
      colliders={false}
      enabledRotations={[false, true, false]}
      linearDamping={0}
      ccd
      position={position}
    >
      {/* Trimesh collider (supported by current @react-three/rapier version) */}
      <MeshCollider type="trimesh" friction={0}>
        {/* Place the duck so its base sits at the collider bottom */}
        <group position={[0, -halfY, 0]}>
          <group scale={scale}>
            <group position={offset}>
              <primitive object={gltf.scene} />
            </group>
          </group>
        </group>
      </MeshCollider>

      <CuboidCollider
        args={[Math.min(halfX, 0.2), footSensorHalfY, Math.min(halfZ, 0.2)]}
        position={[0, footSensorY, 0]}
        sensor
        onIntersectionEnter={() => {
          groundedCountRef.current += 1;
        }}
        onIntersectionExit={() => {
          groundedCountRef.current = Math.max(0, groundedCountRef.current - 1);
        }}
      />
    </RigidBody>
  );
}

function CubePlayerRigidBody({
  bodyRef,
  position,
  groundedCountRef,
}: {
  bodyRef: React.RefObject<RapierRigidBody>;
  position: [number, number, number];
  groundedCountRef: React.MutableRefObject<number>;
}) {
  return (
    <RigidBody
      ref={bodyRef}
      colliders={false}
      enabledRotations={[false, true, false]}
      linearDamping={0}
      ccd
      position={position}
    >
      <mesh castShadow>
        <boxGeometry args={[0.6, 1.0, 0.6]} />
        <meshStandardMaterial color="#e5e7eb" />
      </mesh>

      <CuboidCollider args={[0.3, 0.5, 0.3]} friction={0} />

      <CuboidCollider
        args={[0.2, 0.03, 0.2]}
        position={[0, -0.54, 0]}
        sensor
        onIntersectionEnter={() => {
          groundedCountRef.current += 1;
        }}
        onIntersectionExit={() => {
          groundedCountRef.current = Math.max(0, groundedCountRef.current - 1);
        }}
      />
    </RigidBody>
  );
}

export default function Scene({ paused = false }: Props) {
  // Player (controllable)
  const playerBodyRef = useRef<RapierRigidBody>(null);
  const groundedCountRef = useRef(0);
  const jumpLatchRef = useRef(false);
  const keysRef = useRef<Set<string>>(new Set());

  const { camera, gl } = useThree();

  useEffect(() => {
    if (!import.meta.env.DEV) return undefined;
    (window as any).__r3fCamera = camera;
    // Expose debug state for automated tests.
    (window as any).__r3fDebug = (window as any).__r3fDebug || {};
    return () => {
      if ((window as any).__r3fCamera === camera) {
        (window as any).__r3fCamera = undefined;
      }
      if ((window as any).__r3fDebug) {
        (window as any).__r3fDebug.camera = undefined;
        (window as any).__r3fDebug.player = undefined;
      }
    };
  }, [camera]);


  // Optional model availability (avoid loader crash if 404 returns HTML)
  const [showCanard, setShowCanard] = useState(false);

  const obstacles = useMemo(
    () => [
      { pos: [-3, 0.5, -2] as [number, number, number], color: '#ef4444', size: [1, 1, 1] as const },
      { pos: [-2, 0.25, 2] as [number, number, number], color: '#f59e0b', size: [1.5, 0.5, 1.5] as const },
      { pos: [2, 0.5, -1.5] as [number, number, number], color: '#06b6d4', size: [1, 1, 2] as const },
      // Step next to the purple pillar (easy jump target)
      { pos: [4.0, 0.5, 2.5] as [number, number, number], color: '#a855f7', size: [1, 1, 1] as const },
      { pos: [3, 1.0, 2.5] as [number, number, number], color: '#a855f7', size: [0.75, 2, 0.75] as const },
    ],
    []
  );

  useEffect(() => {
    const el = gl.domElement as any;
    // Make canvas focusable so pointer-lock + mouse events behave consistently.
    if (typeof el.tabIndex !== 'number') el.tabIndex = 0;

    const blurUI = () => {
      const active = document.activeElement as HTMLElement | null;
      if (active && typeof active.blur === 'function' && active !== el) {
        active.blur();
      }
      el.focus?.();
    };
    el.addEventListener('pointerdown', blurUI);

    const down = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      // Ignore typing in form fields.
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName ?? '';
      const isFormField = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable;
      const isMoveKey = k === 'w' || k === 'a' || k === 's' || k === 'd';
      if (isMoveKey || k === ' ') {
        if (!isFormField) e.preventDefault();
      }
      if (isFormField) return;

      keysRef.current.add(k);

      // If the user starts moving with WASD, also lock the pointer so mouse-look works.
      if (isMoveKey) {
        el.focus?.();
        if (document.pointerLockElement !== el) {
          try {
            el.requestPointerLock?.();
          } catch {
            // ignore
          }
        }
      }
    };

    const up = (e: KeyboardEvent) => keysRef.current.delete(e.key.toLowerCase());
    const capture = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName ?? '';
      const isFormField = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable;
      if (!isFormField && (k === 'w' || k === 'a' || k === 's' || k === 'd' || k === ' ')) {
        e.preventDefault();
      }
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('keydown', capture, { capture: true });
    return () => {
      el.removeEventListener('pointerdown', blurUI);
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('keydown', capture, { capture: true } as any);
    };
  }, [gl]);

  useEffect(() => {
    let canceled = false;

    if (isDirectUrl(canardPath)) {
      setShowCanard(true);
      return;
    }

    (async () => {
      try {
        let res = await fetch(canardPath, { method: 'HEAD' });
        if (!res.ok || res.status === 405) {
          res = await fetch(canardPath, { method: 'GET', headers: { Range: 'bytes=0-0' } });
        }
        const ct = (res.headers.get('content-type') || '').toLowerCase();
        const ok = res.ok && !ct.includes('text/html');
        if (!canceled) setShowCanard(ok);
      } catch {
        if (!canceled) setShowCanard(false);
      }
    })();

    return () => {
      canceled = true;
    };
  }, []);

  const playerControllerRef = useRef(
    new PlayerController({
      speed: 2.5,
      accel: 14,
      jumpVelocity: 6.8,
    })
  );

  const cameraControllerRef = useRef(
    new CameraController({
      rotateSpeed: 0.0025,
      eyeOffset: new Vector3(0, 0.9, 0),
    })
  );
  const playerPosRef = useRef(new Vector3());
  const camForwardRef = useRef(new Vector3());
  const camRightRef = useRef(new Vector3());
  const upRef = useRef(new Vector3(0, 1, 0));
  const camPosSmoothRef = useRef(new Vector3());

  useEffect(() => {
    const controller = cameraControllerRef.current;
    controller.attach(gl.domElement);
    return () => controller.detach();
  }, [gl]);

  useFrame((_, delta) => {
    const body = playerBodyRef.current;
    if (!body || paused) return;

    const keys = keysRef.current;

    const camController = cameraControllerRef.current;

    // 1) Player movement (WASD, camera-relative)
    // Use the camera's actual direction to avoid any yaw sign convention mismatch.
    const camForward = camForwardRef.current;
    (camera as any).getWorldDirection(camForward);
    camForward.y = 0;
    camForward.normalize();
    const camRight = camRightRef.current;
    camRight.crossVectors(camForward, upRef.current).normalize();

    playerControllerRef.current.update({
      body,
      keys,
      grounded: groundedCountRef.current > 0,
      jumpLatchRef,
      dt: delta,
      moveForward: camForward,
      moveRight: camRight,
    });

    // Soft bounds
    const boundsX = 10;
    const boundsZ = 10;
    const t = body.translation();
    const clampedX = Math.max(-boundsX, Math.min(boundsX, t.x));
    const clampedZ = Math.max(-boundsZ, Math.min(boundsZ, t.z));
    if (clampedX !== t.x || clampedZ !== t.z) {
      body.setTranslation({ x: clampedX, y: t.y, z: clampedZ }, true);
    }

    // 2) Camera (first-person)
    const playerPos = playerPosRef.current;
    playerPos.set(t.x, t.y, t.z);
    // Smooth camera target to reduce visual jitter between body and camera.
    camPosSmoothRef.current.lerp(playerPos, Math.min(1, delta * 10));
    camController.applyThirdPerson(camera as any, camPosSmoothRef.current);

    if (import.meta.env.DEV) {
      const dbg: any = (window as any).__r3fDebug;
      if (dbg) {
        dbg.player = { x: playerPos.x, y: playerPos.y, z: playerPos.z };
        dbg.camera = { x: (camera as any).position.x, y: (camera as any).position.y, z: (camera as any).position.z };
      }
    }
  });

  return (
    <>
      <Physics paused={paused}>
        {/* Player */}
        {showCanard ? (
          <DuckPlayerRigidBody
            bodyRef={playerBodyRef}
            path={canardPath}
            position={[1.5, 2, 1.5]}
            groundedCountRef={groundedCountRef}
          />
        ) : (
          <CubePlayerRigidBody
            bodyRef={playerBodyRef}
            position={[1.5, 2, 1.5]}
            groundedCountRef={groundedCountRef}
          />
        )}

        {/* Static obstacles */}
        {obstacles.map((o, i) => (
          <RigidBody key={i} type="fixed" colliders={false} position={o.pos}>
            <mesh castShadow>
              <boxGeometry args={o.size as any} />
              <meshStandardMaterial color={o.color} />
            </mesh>
            <CuboidCollider args={[o.size[0] / 2, o.size[1] / 2, o.size[2] / 2]} friction={0} />
          </RigidBody>
        ))}

        {/* Ground */}
        <RigidBody type="fixed" colliders={false} position={[0, -0.05, 0]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[20, 20]} />
            <meshStandardMaterial color="#111827" />
          </mesh>
          <CuboidCollider args={[10, 0.05, 10]} friction={1.2} />
        </RigidBody>
      </Physics>

    </>
  );
}
