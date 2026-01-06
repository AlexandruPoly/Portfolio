import { MathUtils, Quaternion, Vector3 } from 'three';
import type { RapierRigidBody } from '@react-three/rapier';

export type PlayerControllerOptions = {
  speed: number;
  accel: number;
  jumpVelocity: number;
};

export class PlayerController {
  private readonly tmpMove = new Vector3();
  private readonly tmpQuat = new Quaternion();

  constructor(private readonly opts: PlayerControllerOptions) {}

  update(params: {
    body: RapierRigidBody;
    keys: ReadonlySet<string>;
    grounded: boolean;
    jumpLatchRef: { current: boolean };
    dt: number;
    moveForward?: Vector3;
    moveRight?: Vector3;
  }) {
    const { body, keys, grounded, jumpLatchRef, dt, moveForward, moveRight } = params;

    const forward = keys.has('w');
    const back = keys.has('s');
    const left = keys.has('a');
    const right = keys.has('d');

    const z = (forward ? 1 : 0) + (back ? -1 : 0);
    const x = (right ? 1 : 0) + (left ? -1 : 0);

    const v = body.linvel();

    let desiredX = 0;
    let desiredZ = 0;

    const move = this.tmpMove;

    if (moveForward && moveRight) {
      // FPS-style: movement is relative to the camera basis (most reliable).
      move.set(0, 0, 0)
        .addScaledVector(moveForward, z)
        .addScaledVector(moveRight, x);

      // Face camera forward on the plane.
      const lookYaw = Math.atan2(moveForward.x, moveForward.z);
      this.tmpQuat.setFromAxisAngle(new Vector3(0, 1, 0), lookYaw);
      body.setRotation(
        { x: this.tmpQuat.x, y: this.tmpQuat.y, z: this.tmpQuat.z, w: this.tmpQuat.w },
        true
      );
      body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    } else {
      // World-axes movement.
      move.set(x, 0, z);
    }
    if (move.lengthSq() > 1e-6) {
      move.normalize();
      desiredX = move.x * this.opts.speed;
      desiredZ = move.z * this.opts.speed;
      if (!moveForward) {
        // Face movement direction only in non-FPS mode.
        const moveYaw = Math.atan2(move.x, move.z);
        this.tmpQuat.setFromAxisAngle(new Vector3(0, 1, 0), moveYaw);
        body.setRotation(
          { x: this.tmpQuat.x, y: this.tmpQuat.y, z: this.tmpQuat.z, w: this.tmpQuat.w },
          true
        );
        body.setAngvel({ x: 0, y: 0, z: 0 }, true);
      }
    }

    const nextX = MathUtils.damp(v.x, desiredX, this.opts.accel, dt);
    const nextZ = MathUtils.damp(v.z, desiredZ, this.opts.accel, dt);
    let nextY = v.y;

    const jumpPressed = keys.has(' ');
    if (!jumpPressed) jumpLatchRef.current = false;
    if (jumpPressed && grounded && !jumpLatchRef.current) {
      jumpLatchRef.current = true;
      nextY = this.opts.jumpVelocity;
    }

    body.setLinvel({ x: nextX, y: nextY, z: nextZ }, true);
  }
}
