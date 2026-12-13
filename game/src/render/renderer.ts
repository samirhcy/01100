import * as THREE from "three";
import { Balance } from "../config/balance";
import { lightSources } from "../sim/step";
import { CHUNK } from "../sim/tiles";
import { World } from "../sim/world";
import { ChunkView, sharedUniforms } from "./chunkView";
import { toSceneY, Z } from "./coords";
import { LightOverlay } from "./lightOverlay";
import { MalwareView } from "./malwareView";
import { NetworkView } from "./networkView";

export interface RenderUiState {
  selected?: number;
  hover?: { x: number; y: number };
  ghost?: { ok: boolean };
  /** Preview line from the selected node to the cursor. */
  linkPreview?: { fromX: number; fromY: number; ok: boolean };
}

/**
 * Top-down orthographic view (decision 005). Reads the world; never changes it.
 * One tile = one scene unit.
 */
export class Renderer {
  readonly gl: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  private chunks = new Map<string, ChunkView>();
  private network = new NetworkView();
  private malware = new MalwareView();
  private overlay = new LightOverlay();
  private player: THREE.Group;
  private ghost: THREE.Mesh;
  private preview: THREE.Mesh;
  private zoom = 1;

  constructor(canvas: HTMLCanvasElement) {
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.gl.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.gl.setClearColor(0x000000);
    this.camera.position.z = 50;
    this.scene.add(this.network.group, this.malware.group);
    this.camera.add(this.overlay.mesh, this.overlay.tint);
    this.scene.add(this.camera);

    // Player: white core with a soft glow.
    this.player = new THREE.Group();
    const glow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.4, 2.4),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
        fragmentShader: `varying vec2 vUv; void main(){ float d=length(vUv-0.5); gl_FragColor=vec4(0.75,1.0,1.0, smoothstep(0.5,0.0,d)*0.45);} `,
      }),
    );
    const body = new THREE.Mesh(new THREE.CircleGeometry(Balance.player.radius, 32), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    body.position.z = 0.01;
    this.player.add(glow, body);
    this.player.position.z = Z.player;
    this.scene.add(this.player);

    this.ghost = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ color: 0x00ffaa, transparent: true, opacity: 0.35, depthWrite: false }),
    );
    this.ghost.position.z = Z.ghost;
    this.scene.add(this.ghost);

    this.preview = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 0.06),
      new THREE.MeshBasicMaterial({ color: 0x00f3ff, transparent: true, opacity: 0.6, depthWrite: false }),
    );
    this.preview.position.z = Z.ghost;
    this.scene.add(this.preview);
    this.resize();
  }

  resize() {
    this.gl.setSize(window.innerWidth, window.innerHeight, false);
  }

  setZoom(z: number) {
    this.zoom = Math.min(2.2, Math.max(0.45, z));
  }
  getZoom() {
    return this.zoom;
  }

  /** Visible area in tiles. */
  view(px: number, py: number) {
    const ppt = Balance.render.pixelsPerTile * this.zoom;
    const w = window.innerWidth / ppt;
    const h = window.innerHeight / ppt;
    return { minX: px - w / 2, minY: py - h / 2, w, h };
  }

  /** Screen pixel → world tile coordinates (fractional). */
  screenToWorld(sx: number, sy: number, px: number, py: number) {
    const v = this.view(px, py);
    return { x: v.minX + (sx / window.innerWidth) * v.w, y: v.minY + (sy / window.innerHeight) * v.h };
  }

  render(world: World, ui: RenderUiState, timeSec: number, camX: number, camY: number) {
    sharedUniforms.uTime.value = timeSec;
    const v = this.view(camX, camY);
    this.camera.left = -v.w / 2;
    this.camera.right = v.w / 2;
    this.camera.top = v.h / 2;
    this.camera.bottom = -v.h / 2;
    this.camera.position.set(camX, toSceneY(camY), 50);
    this.camera.updateProjectionMatrix();

    this.syncChunks(world, v);
    this.network.update(world, ui.selected);
    this.malware.update(world);

    this.player.position.set(camX, toSceneY(camY), Z.player);

    this.ghost.visible = !!ui.hover && !!ui.ghost;
    if (ui.hover && ui.ghost) {
      this.ghost.position.set(ui.hover.x + 0.5, toSceneY(ui.hover.y + 0.5), Z.ghost);
      (this.ghost.material as THREE.MeshBasicMaterial).color.setHex(ui.ghost.ok ? 0x00ffaa : 0xff3344);
    }

    this.preview.visible = !!ui.hover && !!ui.linkPreview;
    if (ui.hover && ui.linkPreview) {
      const ax = ui.linkPreview.fromX + 0.5, ay = toSceneY(ui.linkPreview.fromY + 0.5);
      const bx = ui.hover.x + 0.5, by = toSceneY(ui.hover.y + 0.5);
      const len = Math.hypot(bx - ax, by - ay);
      this.preview.scale.set(Math.max(len, 0.001), 1, 1);
      this.preview.position.set((ax + bx) / 2, (ay + by) / 2, Z.ghost);
      this.preview.rotation.z = Math.atan2(by - ay, bx - ax);
      (this.preview.material as THREE.MeshBasicMaterial).color.setHex(ui.linkPreview.ok ? 0x00f3ff : 0xff3344);
    }

    this.overlay.update(v, lightSources(world, Balance.render.maxLights));
    this.gl.render(this.scene, this.camera);
  }

  private syncChunks(world: World, v: { minX: number; minY: number; w: number; h: number }) {
    const m = Balance.render.viewMarginChunks;
    const cx0 = Math.floor(v.minX / CHUNK) - m;
    const cy0 = Math.floor(v.minY / CHUNK) - m;
    const cx1 = Math.floor((v.minX + v.w) / CHUNK) + m;
    const cy1 = Math.floor((v.minY + v.h) / CHUNK) + m;
    const keep = new Set<string>();
    for (let cy = cy0; cy <= cy1; cy++) {
      for (let cx = cx0; cx <= cx1; cx++) {
        const chunk = world.chunk(cx, cy);
        if (!chunk) continue;
        const k = World.key(cx, cy);
        keep.add(k);
        let view = this.chunks.get(k);
        if (!view || view.chunk !== chunk) {
          view?.dispose();
          if (view) this.scene.remove(view.group);
          view = new ChunkView(chunk);
          this.chunks.set(k, view);
          this.scene.add(view.group);
        }
        if (view.version !== chunk.version) view.rebuild(world);
      }
    }
    for (const [k, view] of this.chunks) {
      if (keep.has(k)) continue;
      view.dispose();
      this.scene.remove(view.group);
      this.chunks.delete(k);
    }
  }
}
