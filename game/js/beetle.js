// The beetle: faces the ball, pushes with its front legs and walks on the other four.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/addons/loaders/GLTFLoader.js';
import { fetchModel } from './items.js';
import { clamp, damp, smooth, turnTo } from './util.js';

const HANDS = { z: 0.011, y: 0.0115 }; // where the hands are in the model, in metres: see push() in tools/sculpt/beetle.py

export default class Beetle {
  static async load() {
    const gltf = await new GLTFLoader().parseAsync(await fetchModel('data/beetle.glb.txt', 1.4e6, () => {}), '');
    return new Beetle(gltf);
  }

  constructor({ scene, animations }) {
    this.model = scene;
    this.model.traverse((mesh) => {
      const o = mesh;
      if (!o.isMesh) return;
      o.castShadow = true;
      o.receiveShadow = true;
      o.frustumCulled = false;
      // a shell like lacquer that changes colour with the angle
      const shell = new THREE.MeshPhysicalMaterial();
      THREE.MeshStandardMaterial.prototype.copy.call(shell, o.material);
      Object.assign(shell, { defines: { STANDARD: '', PHYSICAL: '' }, clearcoat: 0.85, clearcoatRoughness: 0.16, iridescence: 0.75, iridescenceIOR: 1.7, iridescenceThicknessMinimum: 180, iridescenceThicknessMaximum: 420 });
      o.material = shell;
    });
    const box = new THREE.Box3().setFromObject(scene);
    this.length = box.max.z - box.min.z;
    this.holder = new THREE.Group();
    this.holder.add(scene);
    this.mixer = new THREE.AnimationMixer(scene);
    this.acts = Object.fromEntries(animations.map((c) => [c.name, this.mixer.clipAction(c)]));
    this.acts.idle.play();
    this.acts.push.play();
    this.acts.push.setEffectiveWeight(0);
    this.acts.cheer.setEffectiveWeight(0);
    this.walk = 0;
    this.heading = 0;
    this.y = null;
    this.happy = 0;
    this.bow = 0;
  }

  cheer(seconds) {
    this.happy = seconds;
    this.acts.cheer.reset().play();
  }

  /** face: the way the camera looks. done: the round is over, so it turns to the player. */
  update(dt, ball, field, face, done) {
    const speed = Math.hypot(ball.vx, ball.vz);
    const pace = clamp(speed / ball.topSpeed, 0, 1.8);
    this.walk = damp(this.walk, pace > 0.06 ? 1 : 0, 8, dt);
    this.happy = Math.max(0, this.happy - dt);
    const glad = damp(this.glad ?? 0, this.happy > 0 ? 1 : 0, 9, dt);
    this.glad = glad;
    this.acts.push.setEffectiveWeight(this.walk * (1 - glad));
    this.acts.idle.setEffectiveWeight((1 - this.walk) * (1 - glad));
    this.acts.cheer.setEffectiveWeight(glad);
    this.acts.push.timeScale = 0.5 + pace * 1.5;
    this.mixer.update(dt);

    // it stays behind the ball, also when the ball rolls back at it from a slope
    const { x: px, z: pz } = ball.wish ?? { x: 0, z: 0 };
    const pushing = Math.hypot(px, pz) > 0.1;
    const back = pushing ? px * ball.vx + pz * ball.vz < 0 : Math.sin(this.heading) * ball.vx + Math.cos(this.heading) * ball.vz < 0;
    if (pace > 0.08 && !back) this.heading = turnTo(this.heading, Math.atan2(ball.vx, ball.vz), 1 - Math.exp(-9 * dt));
    else if (pushing) this.heading = turnTo(this.heading, Math.atan2(px, pz), 1 - Math.exp(-9 * dt));
    else if (back) this.heading = turnTo(this.heading, face, 1 - Math.exp(-0.5 * dt));
    else this.heading = turnTo(this.heading, face, 1 - Math.exp(-2 * dt));
    // a big ball leaves the beetle small beside it, but never lost
    const share = 0.86 - 0.44 * smooth(-1.4, 1, Math.log10(ball.size));
    const size = ball.size * share;
    const R = ball.size / 2;
    const scale = size / this.length;
    const up = Math.min(R, HANDS.y * scale);
    const out = Math.sqrt(R * R - (R - up) ** 2) + HANDS.z * scale; // the hands on the ball
    const [x, z] = [ball.x - Math.sin(this.heading) * out, ball.z - Math.cos(this.heading) * out];
    const foot = ball.y - R;
    const y = clamp(field.floor(x, z), foot - R * 0.7, foot + R * 0.7);
    this.y = this.y === null ? y : damp(this.y, y, 16, dt);
    if (Math.abs(this.y - y) > R * 3) this.y = y;
    this.holder.position.set(x, this.y, z);
    this.bow = damp(this.bow, done ? Math.PI : 0, 7, dt);
    this.holder.rotation.set(0, this.heading + this.bow, 0);
    this.holder.scale.setScalar(scale);
  }
}
