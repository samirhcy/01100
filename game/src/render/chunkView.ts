import * as THREE from "three";
import { Chunk, tileIndex } from "../sim/generate";
import { CHUNK, District, DISTRICTS, Item, Solid } from "../sim/tiles";
import type { World } from "../sim/world";
import { toSceneY, Z } from "./coords";

const palette = (pick: (d: (typeof DISTRICTS)[District]) => number) =>
  Object.values(DISTRICTS).map((d) => new THREE.Color(pick(d)));

/** Shared by every chunk's floor: district palette + the time uniform. */
export const floorUniforms = {
  uFloor: { value: palette((d) => d.floor) },
  uGrid: { value: palette((d) => d.grid) },
};

export const sharedUniforms = {
  uTime: { value: 0 },
};

const floorMaterialBase = new THREE.ShaderMaterial({
  uniforms: { ...floorUniforms, uDistricts: { value: null as THREE.DataTexture | null } },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D uDistricts;
    uniform vec3 uFloor[8];
    uniform vec3 uGrid[8];
    varying vec2 vUv;
    void main() {
      // uv.y = 1 is the chunk's top row (smallest tile y).
      vec2 t = vec2(vUv.x, 1.0 - vUv.y) * ${CHUNK}.0;
      int d = int(texture2D(uDistricts, (floor(t) + 0.5) / ${CHUNK}.0).r * 255.0 + 0.5);
      vec2 f = fract(t);
      float line = step(f.x, 0.035) + step(f.y, 0.035);
      vec3 c = mix(uFloor[d], uGrid[d], clamp(line, 0.0, 1.0));
      gl_FragColor = vec4(c, 1.0);
    }`,
});

const wallMaterial = new THREE.ShaderMaterial({
  uniforms: sharedUniforms,
  vertexShader: /* glsl */ `
    attribute vec2 aOffset;
    attribute vec3 aColor;
    attribute float aEdges;
    attribute float aFire;
    varying vec2 vUv;
    varying vec3 vColor;
    varying float vEdges;
    varying float vFire;
    void main() {
      vUv = uv; vColor = aColor; vEdges = aEdges; vFire = aFire;
      vec3 p = position + vec3(aOffset, 0.0);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    varying vec2 vUv;
    varying vec3 vColor;
    varying float vEdges;
    varying float vFire;
    void main() {
      int e = int(vEdges + 0.5);
      float w = 0.09;
      float edge = 0.0;
      if ((e & 1) != 0 && vUv.y > 1.0 - w) edge = 1.0; // north
      if ((e & 2) != 0 && vUv.x > 1.0 - w) edge = 1.0; // east
      if ((e & 4) != 0 && vUv.y < w) edge = 1.0;       // south
      if ((e & 8) != 0 && vUv.x < w) edge = 1.0;       // west
      float pulse = vFire > 0.5 ? 0.75 + 0.25 * sin(uTime * 3.0) : 1.0;
      vec3 fill = vColor * 0.13;
      gl_FragColor = vec4(mix(fill, vColor * pulse, edge), 1.0);
    }`,
});

const itemMaterial = new THREE.ShaderMaterial({
  uniforms: sharedUniforms,
  transparent: true,
  depthWrite: false,
  vertexShader: /* glsl */ `
    attribute vec2 aOffset;
    attribute float aKind;
    varying vec2 vUv;
    varying float vKind;
    varying float vPhase;
    void main() {
      vUv = uv; vKind = aKind; vPhase = aOffset.x * 0.7 + aOffset.y * 1.3;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position + vec3(aOffset, 0.0), 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    varying vec2 vUv;
    varying float vKind;
    varying float vPhase;
    void main() {
      vec2 p = vUv - 0.5;
      if (vKind < 1.5) {
        // Data fragment: small glowing square that breathes.
        float s = 0.13 + 0.03 * sin(uTime * 3.0 + vPhase);
        float core = step(max(abs(p.x), abs(p.y)), s);
        float glow = smoothstep(0.5, 0.0, length(p)) * 0.5;
        gl_FragColor = vec4(vec3(0.0, 0.95, 1.0), max(core, glow * 0.6));
      } else {
        // Dormant node: a slow grey diamond ring, waiting to be rebooted.
        float d = abs(p.x) + abs(p.y);
        float ring = smoothstep(0.05, 0.0, abs(d - 0.32));
        float dot = smoothstep(0.1, 0.05, d);
        float a = max(ring, dot) * (0.55 + 0.45 * sin(uTime * 1.5 + vPhase));
        gl_FragColor = vec4(vec3(0.75), a);
      }
    }`,
});

const unitQuad = new THREE.PlaneGeometry(1, 1);

function instancedQuads(count: number, attrs: Record<string, { size: number; data: Float32Array }>) {
  const g = new THREE.InstancedBufferGeometry();
  // Own copies (4 vertices) so disposing this geometry never frees a shared buffer.
  g.index = unitQuad.index!.clone();
  g.setAttribute("position", unitQuad.getAttribute("position").clone());
  g.setAttribute("uv", unitQuad.getAttribute("uv").clone());
  for (const [name, a] of Object.entries(attrs)) g.setAttribute(name, new THREE.InstancedBufferAttribute(a.data, a.size));
  g.instanceCount = count;
  return g;
}

const isWallish = (s: Solid) => s === Solid.Wall || s === Solid.Firewall;

/** All meshes for one chunk. Rebuilt when the chunk's version changes. */
export class ChunkView {
  readonly group = new THREE.Group();
  version = -1;
  private districtTex?: THREE.DataTexture;

  constructor(readonly chunk: Chunk) {}

  rebuild(world: World) {
    this.dispose();
    const c = this.chunk;
    const ox = c.cx * CHUNK;
    const oy = c.cy * CHUNK;

    // Floor: one quad, districts in a tiny texture.
    const tex = new Uint8Array(CHUNK * CHUNK * 4);
    for (let i = 0; i < CHUNK * CHUNK; i++) tex[i * 4] = c.ground[i];
    this.districtTex = new THREE.DataTexture(tex, CHUNK, CHUNK, THREE.RGBAFormat);
    this.districtTex.flipY = false;
    this.districtTex.needsUpdate = true;
    const floorMat = floorMaterialBase.clone();
    floorMat.uniforms.uDistricts.value = this.districtTex;
    floorMat.uniforms.uFloor = floorUniforms.uFloor;
    floorMat.uniforms.uGrid = floorUniforms.uGrid;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(CHUNK, CHUNK), floorMat);
    floor.position.set(ox + CHUNK / 2, toSceneY(oy + CHUNK / 2), Z.floor);
    this.group.add(floor);

    // Walls: one quad per wall tile, glowing only on exposed edges.
    const offs: number[] = [];
    const cols: number[] = [];
    const edges: number[] = [];
    const fire: number[] = [];
    const items: number[] = [];
    const kinds: number[] = [];
    const color = new THREE.Color();
    for (let ly = 0; ly < CHUNK; ly++) {
      for (let lx = 0; lx < CHUNK; lx++) {
        const i = tileIndex(lx, ly);
        const x = ox + lx;
        const y = oy + ly;
        const s = c.solid[i] as Solid;
        if (isWallish(s)) {
          let e = 0;
          if (!isWallish(world.solid(x, y - 1))) e |= 1;
          if (!isWallish(world.solid(x + 1, y))) e |= 2;
          if (!isWallish(world.solid(x, y + 1))) e |= 4;
          if (!isWallish(world.solid(x - 1, y))) e |= 8;
          offs.push(x + 0.5, toSceneY(y + 0.5));
          color.setHex(s === Solid.Firewall ? 0xff2244 : DISTRICTS[c.ground[i] as District].wall);
          cols.push(color.r, color.g, color.b);
          edges.push(e);
          fire.push(s === Solid.Firewall ? 1 : 0);
        }
        const it = c.item[i] as Item;
        if (it !== Item.None) {
          items.push(x + 0.5, toSceneY(y + 0.5));
          kinds.push(it);
        }
      }
    }
    if (offs.length) {
      const g = instancedQuads(edges.length, {
        aOffset: { size: 2, data: new Float32Array(offs) },
        aColor: { size: 3, data: new Float32Array(cols) },
        aEdges: { size: 1, data: new Float32Array(edges) },
        aFire: { size: 1, data: new Float32Array(fire) },
      });
      const m = new THREE.Mesh(g, wallMaterial);
      m.position.z = Z.walls;
      m.frustumCulled = false;
      this.group.add(m);
    }
    if (items.length) {
      const g = instancedQuads(kinds.length, {
        aOffset: { size: 2, data: new Float32Array(items) },
        aKind: { size: 1, data: new Float32Array(kinds) },
      });
      const m = new THREE.Mesh(g, itemMaterial);
      m.position.z = Z.items;
      m.frustumCulled = false;
      this.group.add(m);
    }
    this.version = c.version;
  }

  dispose() {
    for (const child of this.group.children) {
      const mesh = child as THREE.Mesh;
      mesh.geometry.dispose();
      const mat = mesh.material as THREE.Material;
      if (mat !== wallMaterial && mat !== itemMaterial) mat.dispose();
    }
    this.group.clear();
    this.districtTex?.dispose();
  }
}
