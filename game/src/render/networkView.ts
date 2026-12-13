import * as THREE from "three";
import { LINK_MAX_HP, NodeKind } from "../sim/network";
import type { World } from "../sim/world";
import { toSceneY, Z } from "./coords";
import { sharedUniforms } from "./chunkView";

const KIND_ID: Record<NodeKind, number> = { core: 0, generator: 1, relay: 2, lamp: 3 };

const nodeMaterial = new THREE.ShaderMaterial({
  uniforms: sharedUniforms,
  transparent: true,
  depthWrite: false,
  vertexShader: /* glsl */ `
    attribute vec2 aOffset;
    attribute float aKind;
    attribute float aPowered;
    attribute float aSelected;
    varying vec2 vUv; varying float vKind; varying float vPowered; varying float vSelected;
    void main() {
      vUv = uv; vKind = aKind; vPowered = aPowered; vSelected = aSelected;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position * 1.6 + vec3(aOffset, 0.0), 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    varying vec2 vUv; varying float vKind; varying float vPowered; varying float vSelected;
    void main() {
      vec2 p = (vUv - 0.5) * 1.6; // quad is 1.6 tiles; p in tile units
      vec3 on = vec3(0.0, 0.95, 1.0);
      vec3 off = vec3(0.35);
      vec3 col = mix(off, on, vPowered);
      float a = 0.0;
      int k = int(vKind + 0.5);
      if (k == 0) {        // rebooted core node: double ring
        float r = length(p);
        a = smoothstep(0.06, 0.0, abs(r - 0.42)) + smoothstep(0.05, 0.0, abs(r - 0.22));
      } else if (k == 1) { // generator: solid square with a hollow center
        float m = max(abs(p.x), abs(p.y));
        a = step(m, 0.42) - step(m, 0.2) + step(m, 0.08);
      } else if (k == 2) { // relay: diamond
        float d = abs(p.x) + abs(p.y);
        a = smoothstep(0.06, 0.0, abs(d - 0.32)) + step(d, 0.1);
      } else {             // lamp: filled circle
        a = step(length(p), 0.3);
      }
      float glow = vPowered * smoothstep(0.8, 0.0, length(p)) * (0.3 + 0.1 * sin(uTime * 2.0));
      float sel = vSelected * smoothstep(0.05, 0.0, abs(max(abs(p.x), abs(p.y)) - 0.72));
      gl_FragColor = vec4(mix(col, vec3(1.0), sel), clamp(a + glow + sel, 0.0, 1.0));
    }`,
});

const linkMaterial = new THREE.MeshBasicMaterial({
  vertexColors: true,
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide, // quads are built without caring about winding
});

/** Draws nodes and links. Rebuilds only when the network or selection changes. */
export class NetworkView {
  readonly group = new THREE.Group();
  private version = -1;
  private selected: number | undefined;

  update(world: World, selected: number | undefined) {
    const net = world.network;
    if (net.version === this.version && selected === this.selected) return;
    this.version = net.version;
    this.selected = selected;
    for (const c of this.group.children) (c as THREE.Mesh).geometry.dispose();
    this.group.clear();

    // Links: thin quads with a color per end (powered = cyan, unpowered = grey).
    const pos: number[] = [];
    const col: number[] = [];
    const w = 0.07;
    for (const l of net.links) {
      const a = net.nodes.get(l.a)!;
      const b = net.nodes.get(l.b)!;
      const ax = a.x + 0.5, ay = toSceneY(a.y + 0.5);
      const bx = b.x + 0.5, by = toSceneY(b.y + 0.5);
      const len = Math.hypot(bx - ax, by - ay) || 1;
      const nx = (-(by - ay) / len) * w;
      const ny = ((bx - ax) / len) * w;
      // Powered links are cyan, shading to red as malware chews their health down.
      const h = l.hp / LINK_MAX_HP;
      const c = net.isPowered(a.id) ? [1 - h, 0.85 * h + 0.1 * (1 - h), h * 1 + 0.25 * (1 - h)] : [0.3 + 0.5 * (1 - h), 0.3, 0.3];
      const quad = [
        [ax + nx, ay + ny], [bx + nx, by + ny], [bx - nx, by - ny],
        [ax + nx, ay + ny], [bx - nx, by - ny], [ax - nx, ay - ny],
      ];
      for (const [x, y] of quad) {
        pos.push(x, y, 0);
        col.push(c[0], c[1], c[2], 0.9);
      }
    }
    if (pos.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute("color", new THREE.Float32BufferAttribute(col, 4));
      const m = new THREE.Mesh(g, linkMaterial);
      m.position.z = Z.links;
      m.frustumCulled = false;
      this.group.add(m);
    }

    // Nodes.
    const nodes = [...net.nodes.values()];
    if (nodes.length) {
      const quad = new THREE.PlaneGeometry(1, 1);
      const g = new THREE.InstancedBufferGeometry();
      g.index = quad.index;
      g.setAttribute("position", quad.getAttribute("position"));
      g.setAttribute("uv", quad.getAttribute("uv"));
      g.setAttribute("aOffset", new THREE.InstancedBufferAttribute(new Float32Array(nodes.flatMap((n) => [n.x + 0.5, toSceneY(n.y + 0.5)])), 2));
      g.setAttribute("aKind", new THREE.InstancedBufferAttribute(new Float32Array(nodes.map((n) => KIND_ID[n.kind])), 1));
      g.setAttribute("aPowered", new THREE.InstancedBufferAttribute(new Float32Array(nodes.map((n) => (net.isPowered(n.id) ? 1 : 0))), 1));
      g.setAttribute("aSelected", new THREE.InstancedBufferAttribute(new Float32Array(nodes.map((n) => (n.id === selected ? 1 : 0))), 1));
      g.instanceCount = nodes.length;
      const m = new THREE.Mesh(g, nodeMaterial);
      m.position.z = Z.nodes;
      m.frustumCulled = false;
      this.group.add(m);
    }
  }
}
