import * as THREE from "three";
import { Balance } from "../config/balance";
import { CENTER, RING } from "../sim/districts";
import type { LightSource } from "../sim/step";

const MAX = Balance.render.maxLights;

/**
 * Darkness: a full-screen pass that darkens everything outside light sources.
 * Districts carry ambient light (the world "generates its own light");
 * the Null has none, so your own light is all you get there.
 */
export class LightOverlay {
  readonly mesh: THREE.Mesh;
  /** Additive colored glow from your powered network: "the area lights up in your color". */
  readonly tint: THREE.Mesh;
  private material: THREE.ShaderMaterial;

  constructor() {
    this.material = new THREE.ShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uView: { value: new THREE.Vector4() }, // minX, minY, width, height (tiles)
        uLights: { value: Array.from({ length: MAX }, () => new THREE.Vector4()) },
        uCount: { value: 0 },
        uCenter: { value: new THREE.Vector2(CENTER, CENTER) },
        uDistrictEdge: { value: RING.districts },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform vec4 uView;
        uniform vec4 uLights[${MAX}];
        uniform int uCount;
        uniform vec2 uCenter;
        uniform float uDistrictEdge;
        varying vec2 vUv;
        void main() {
          vec2 w = vec2(uView.x + vUv.x * uView.z, uView.y + (1.0 - vUv.y) * uView.w);
          float r = distance(w, uCenter);
          float ambient = smoothstep(uDistrictEdge + 60.0, uDistrictEdge - 40.0, r) * 0.72;
          float light = ambient;
          for (int i = 0; i < ${MAX}; i++) {
            if (i >= uCount) break;
            vec4 L = uLights[i];
            float d = distance(w, L.xy);
            light += smoothstep(L.z, L.z * 0.2, d) * L.w;
          }
          // Screen-edge vignette: the surveillance frame (TDD UI 5.2).
          vec2 e = vUv - 0.5;
          float vignette = smoothstep(0.45, 0.8, length(e)) * 0.35;
          float dark = clamp(1.0 - light, 0.0, 0.96);
          gl_FragColor = vec4(0.0, 0.0, 0.0, clamp(dark + vignette, 0.0, 0.98));
        }`,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1000;

    const tintMat = new THREE.ShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: this.material.uniforms, // same lights, same view
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform vec4 uView;
        uniform vec4 uLights[${MAX}];
        uniform int uCount;
        varying vec2 vUv;
        void main() {
          vec2 w = vec2(uView.x + vUv.x * uView.z, uView.y + (1.0 - vUv.y) * uView.w);
          float glow = 0.0;
          for (int i = 1; i < ${MAX}; i++) { // skip 0: the player's own white light
            if (i >= uCount) break;
            vec4 L = uLights[i];
            float d = distance(w, L.xy);
            glow += smoothstep(L.z, 0.0, d) * smoothstep(L.z, 0.0, d);
          }
          gl_FragColor = vec4(vec3(0.0, 0.55, 0.62) * min(glow, 1.2) * 0.22, 1.0);
        }`,
    });
    this.tint = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), tintMat);
    this.tint.frustumCulled = false;
    this.tint.renderOrder = 1001;
  }

  update(view: { minX: number; minY: number; w: number; h: number }, lights: LightSource[]) {
    const u = this.material.uniforms;
    (u.uView.value as THREE.Vector4).set(view.minX, view.minY, view.w, view.h);
    const arr = u.uLights.value as THREE.Vector4[];
    const n = Math.min(lights.length, MAX);
    for (let i = 0; i < n; i++) arr[i].set(lights[i].x, lights[i].y, lights[i].radius, i === 0 ? 1.0 : 0.85);
    u.uCount.value = n;
  }
}
