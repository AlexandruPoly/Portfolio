import { Vector3 } from 'three';
import type { PerspectiveCamera } from 'three';

export type CameraControllerOptions = {
  // Mouse sensitivity (radians per pixel)
  rotateSpeed?: number;
  minPitch?: number;
  maxPitch?: number;
  // First-person camera eye height above the given position
  eyeOffset?: Vector3;
  // Third-person follow distance and vertical offset
  followDistance?: number;
  followHeight?: number;
};

// FPS camera rig:
// - Click the canvas to pointer-lock
// - Mouse moves yaw/pitch (look)
// - Camera is placed at an eye position, and looks forward
export class CameraController {
  private readonly eyeOffset = new Vector3(0, 0.9, 0);
  private readonly tmpPos = new Vector3();
  private readonly tmpLook = new Vector3();
  private readonly tmpForward = new Vector3();
  private readonly tmpOffset = new Vector3();

  private yaw = 0;
  private pitch = 0;
  private isLocked = false;
  private lastX = 0;
  private lastY = 0;
  private dragging = false;

  private detachFns: Array<() => void> = [];

  constructor(private readonly opts: CameraControllerOptions) {
    if (opts.eyeOffset) this.eyeOffset.copy(opts.eyeOffset);
  }

  attach(element: HTMLElement) {
    // Prevent duplicate listeners if attach is called twice.
    this.detach();

    const doc = element.ownerDocument || document;

    const isLockedToElement = () => (doc.pointerLockElement as any) === element;

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      (element as any).focus?.();
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      element.requestPointerLock?.();
      // Also start a drag fallback so rotation still works if pointer lock is denied or yields zero deltas.
      this.dragging = true;
      e.preventDefault();
    };

    const onPointerLockChange = () => {
      this.isLocked = isLockedToElement();
      this.lastX = 0;
      this.lastY = 0;
      if (import.meta.env.DEV) {
        // eslint-disable-next-line no-console
        console.debug('[CameraController] pointerlock', this.isLocked);
      }
    };

    const onPointerLockError = () => {
      this.isLocked = false;
      if (import.meta.env.DEV) {
        // eslint-disable-next-line no-console
        console.debug('[CameraController] pointerlockerror');
      }
    };

    const applyDelta = (dx: number, dy: number) => {
      const rotateSpeed = this.opts.rotateSpeed ?? 0.0025;
      this.yaw -= dx * rotateSpeed;
      this.pitch -= dy * rotateSpeed;

      const minPitch = this.opts.minPitch ?? (-Math.PI / 2 + 0.05);
      const maxPitch = this.opts.maxPitch ?? (Math.PI / 2 - 0.05);
      this.pitch = Math.max(minPitch, Math.min(maxPitch, this.pitch));
    };

    const onMouseMove = (e: MouseEvent) => {
      if (!this.isLocked && !this.dragging) return;
      let dx =
        (e as any).movementX ?? (e as any).mozMovementX ?? (e as any).webkitMovementX;
      let dy =
        (e as any).movementY ?? (e as any).mozMovementY ?? (e as any).webkitMovementY;
      if (dx === undefined || dy === undefined) {
        dx = e.clientX - this.lastX;
        dy = e.clientY - this.lastY;
      }
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      if (import.meta.env.DEV && (dx !== 0 || dy !== 0)) {
        // eslint-disable-next-line no-console
        console.debug('[CameraController] delta', dx, dy);
      }
      applyDelta(dx || 0, dy || 0);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!this.dragging || this.isLocked) return;
      const dx = e.clientX - this.lastX;
      const dy = e.clientY - this.lastY;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      applyDelta(dx, dy);
      e.preventDefault();
    };

    const onPointerRawUpdate = (e: any) => {
      // Chrome: higher-frequency deltas in pointer lock.
      if (!this.isLocked) return;
      applyDelta(e.movementX ?? 0, e.movementY ?? 0);
    };

    const onPointerUp = (e: PointerEvent) => {
      if (e.button !== 0) return;
      this.dragging = false;
    };

    element.addEventListener('pointerdown', onPointerDown);
    element.addEventListener('pointermove', onPointerMove, { passive: false });
    element.addEventListener('pointerup', onPointerUp);
    doc.addEventListener('pointerlockchange', onPointerLockChange);
    doc.addEventListener('pointerlockerror', onPointerLockError);
    // In pointer-lock mode, mousemove events are dispatched on the document.
    doc.addEventListener('mousemove', onMouseMove);
    // Some environments dispatch on window instead; listen there too.
    window.addEventListener('mousemove', onMouseMove);
    // And some dispatch on the element itself.
    element.addEventListener('mousemove', onMouseMove);
    (doc as any).addEventListener?.('pointerrawupdate', onPointerRawUpdate);

    // Initialize lock state in case we're already locked.
    onPointerLockChange();

    this.detachFns = [
      () => element.removeEventListener('pointerdown', onPointerDown as any),
      () => element.removeEventListener('pointermove', onPointerMove as any),
      () => element.removeEventListener('pointerup', onPointerUp as any),
      () => doc.removeEventListener('pointerlockchange', onPointerLockChange as any),
      () => doc.removeEventListener('pointerlockerror', onPointerLockError as any),
      () => doc.removeEventListener('mousemove', onMouseMove as any),
      () => window.removeEventListener('mousemove', onMouseMove as any),
      () => element.removeEventListener('mousemove', onMouseMove as any),
      () => (doc as any).removeEventListener?.('pointerrawupdate', onPointerRawUpdate as any),
    ];
  }

  detach() {
    for (const fn of this.detachFns) fn();
    this.detachFns = [];
  }

  applyFirstPerson(camera: PerspectiveCamera, position: Vector3) {
    // Place camera at eye.
    this.tmpPos.copy(position).add(this.eyeOffset);
    camera.position.copy(this.tmpPos);

    // Compute forward from yaw/pitch.
    const cosPitch = Math.cos(this.pitch);
    this.tmpForward.set(
      Math.sin(this.yaw) * cosPitch,
      Math.sin(this.pitch),
      Math.cos(this.yaw) * cosPitch
    );

    this.tmpLook.copy(this.tmpPos).add(this.tmpForward);
    camera.lookAt(this.tmpLook);
    camera.updateMatrixWorld();
  }

  applyThirdPerson(camera: PerspectiveCamera, position: Vector3) {
    const followDistance = this.opts.followDistance ?? 3;
    const followHeight = this.opts.followHeight ?? 1.5;

    // Target is the character head/eye position.
    const target = this.tmpLook.copy(position).add(this.eyeOffset);

    // Forward from yaw/pitch.
    const cosPitch = Math.cos(this.pitch);
    this.tmpForward.set(
      Math.sin(this.yaw) * cosPitch,
      Math.sin(this.pitch),
      Math.cos(this.yaw) * cosPitch
    );

    // Place camera behind and slightly above the target.
    this.tmpOffset.copy(this.tmpForward).multiplyScalar(-followDistance);
    this.tmpOffset.y += followHeight;
    this.tmpPos.copy(target).add(this.tmpOffset);

    camera.position.copy(this.tmpPos);
    camera.lookAt(target);
    camera.updateMatrixWorld();
  }
}
