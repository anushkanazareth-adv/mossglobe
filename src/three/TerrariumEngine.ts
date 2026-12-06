import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  AtmosphereSettings,
  CameraPreset,
  ItemCategory,
  TerrariumItemData,
  ToolMode,
  VesselStyle,
} from '../types/terrarium';
import { buildTerrariumAsset, BuiltAsset } from './assets';
import { AtmosphereSystem, createAtmosphereSystem } from './atmosphere';
import { createMaterialLibrary, TerrariumMaterialLibrary } from './materials';
import { SOIL_PLAYABLE_RADIUS, surfaceHeightAt } from './mathNoise';
import { createProceduralTextures, ProceduralTextureSet } from './textures';
import { createTerrariumVessel, TerrariumVesselResult } from './vessel';
import { createWildlifeSystem, WildlifeSystem } from './wildlife';

export interface EngineCallbacks {
  onSelectItem: (id: string | null) => void;
  onPlaceAt: (x: number, z: number) => void;
  onMoveItem: (id: string, x: number, z: number) => void;
  onContextLost: (lost: boolean) => void;
}

interface PlacedRecord {
  data: TerrariumItemData;
  asset: BuiltAsset;
}

const CAMERA_PRESETS: Record<CameraPreset, { pos: THREE.Vector3; target: THREE.Vector3 }> = {
  hero: {
    pos: new THREE.Vector3(6.65, 3.85, 7.85),
    target: new THREE.Vector3(0, 1.65, 0),
  },
  macro: {
    pos: new THREE.Vector3(2.45, 2.55, 2.65),
    target: new THREE.Vector3(0.05, 1.75, -0.02),
  },
  canopy: {
    pos: new THREE.Vector3(0.55, 8.6, 4.5),
    target: new THREE.Vector3(0, 1.35, 0),
  },
};

const _pointer = new THREE.Vector2();
const _targetPos = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class TerrariumEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private textures: ProceduralTextureSet;
  private materials: TerrariumMaterialLibrary;
  private vessel: TerrariumVesselResult;
  private atmosphere: AtmosphereSystem;
  private wildlife: WildlifeSystem;
  private envRenderTarget: THREE.WebGLRenderTarget;

  private itemsGroup = new THREE.Group();
  private placedMap = new Map<string, PlacedRecord>();
  private proxyToId = new Map<THREE.Object3D, string>();

  private selectionRing: THREE.Mesh;
  private placementRing: THREE.Mesh;

  private raycaster = new THREE.Raycaster();
  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;

  private atmosphereSettings: AtmosphereSettings = { timeOfDay: 11.2, mist: 0.55, rain: 0.62 };
  private selectedId: string | null = null;
  private toolMode: ToolMode = 'select';
  private activeCategory: ItemCategory = 'fern';

  private transitioningCam = false;
  private desiredCamPos = new THREE.Vector3().copy(CAMERA_PRESETS.hero.pos);
  private desiredCamTarget = new THREE.Vector3().copy(CAMERA_PRESETS.hero.target);

  private pointerDownPos = { x: 0, y: 0 };
  private isDraggingItem = false;
  private draggingItemId: string | null = null;
  private lastHoverRaycast = 0;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.touchAction = 'none';
    container.appendChild(canvas);

    this.scene = new THREE.Scene();

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envRenderTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    pmremGenerator.dispose();

    this.camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    this.camera.position.copy(CAMERA_PRESETS.hero.pos);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.target.copy(CAMERA_PRESETS.hero.target);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.065;
    this.controls.rotateSpeed = 0.78;
    this.controls.zoomSpeed = 0.85;
    this.controls.panSpeed = 0.65;
    this.controls.minDistance = 2.4;
    this.controls.maxDistance = 16.5;
    this.controls.minPolarAngle = 0.18;
    this.controls.maxPolarAngle = Math.PI * 0.49;
    this.controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };
    this.controls.addEventListener('start', () => {
      this.transitioningCam = false;
    });
    this.controls.update();

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);
    this.materials = createMaterialLibrary(this.textures, this.isSoftwareGl);
    this.vessel = createTerrariumVessel(this.materials);
    this.scene.add(this.vessel.root);

    this.scene.add(this.itemsGroup);
    this.atmosphere = createAtmosphereSystem(
      this.scene,
      this.textures,
      this.materials,
      this.isSoftwareGl
    );
    this.wildlife = createWildlifeSystem(this.scene, this.materials);

    const ringGeo = new THREE.RingGeometry(0.44, 0.51, 40);
    ringGeo.rotateX(-Math.PI / 2);
    const selMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#a4e07c'),
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.selectionRing = new THREE.Mesh(ringGeo, selMat);
    this.selectionRing.visible = false;
    this.selectionRing.renderOrder = 6;
    this.scene.add(this.selectionRing);

    const placeGeo = new THREE.RingGeometry(0.34, 0.41, 36);
    placeGeo.rotateX(-Math.PI / 2);
    const placeMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#e6f5d5'),
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.placementRing = new THREE.Mesh(placeGeo, placeMat);
    this.placementRing.visible = false;
    this.placementRing.renderOrder = 6;
    this.scene.add(this.placementRing);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.startLoop();
  }

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    const canvas = this.renderer.domElement;
    canvas.addEventListener('pointerdown', this.handlePointerDown);
    canvas.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    canvas.addEventListener('webglcontextlost', this.handleContextLost);
    canvas.addEventListener('webglcontextrestored', this.handleContextRestored);
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onContextLost(true);
  };

  private handleContextRestored = () => {
    this.callbacks.onContextLost(false);
  };

  private handleResize = () => {
    if (this.disposed) return;
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
  };

  private updatePointerNDC(clientX: number, clientY: number) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  }

  private raycastSoil(clientX: number, clientY: number): THREE.Vector3 | null {
    this.updatePointerNDC(clientX, clientY);
    this.raycaster.layers.set(0);
    this.raycaster.setFromCamera(_pointer, this.camera);
    const hits = this.raycaster.intersectObject(this.vessel.soilMesh, false);
    if (hits.length === 0) return null;
    const pt = hits[0].point;
    const r = Math.hypot(pt.x, pt.z);
    if (r > SOIL_PLAYABLE_RADIUS) {
      const k = SOIL_PLAYABLE_RADIUS / r;
      pt.x *= k;
      pt.z *= k;
    }
    pt.y = surfaceHeightAt(pt.x, pt.z);
    return pt;
  }

  private raycastItems(clientX: number, clientY: number): string | null {
    this.updatePointerNDC(clientX, clientY);
    this.raycaster.layers.set(1);
    this.raycaster.setFromCamera(_pointer, this.camera);
    const proxies = Array.from(this.proxyToId.keys());
    if (proxies.length === 0) return null;
    const hits = this.raycaster.intersectObjects(proxies, false);
    if (hits.length === 0) return null;
    return this.proxyToId.get(hits[0].object) ?? null;
  }

  private handlePointerDown = (e: PointerEvent) => {
    if (!e.isPrimary) {
      this.isDraggingItem = false;
      this.draggingItemId = null;
      this.controls.enabled = true;
      return;
    }

    this.pointerDownPos = { x: e.clientX, y: e.clientY };

    if (this.toolMode === 'select') {
      const hitId = this.raycastItems(e.clientX, e.clientY);
      if (hitId && hitId === this.selectedId) {
        this.isDraggingItem = true;
        this.draggingItemId = hitId;
        this.controls.enabled = false;
      }
    }
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (!e.isPrimary) return;

    if (this.isDraggingItem && this.draggingItemId) {
      const soilPt = this.raycastSoil(e.clientX, e.clientY);
      if (soilPt) {
        const rec = this.placedMap.get(this.draggingItemId);
        if (rec) {
          rec.data.x = soilPt.x;
          rec.data.z = soilPt.z;
          rec.asset.group.position.set(soilPt.x, surfaceHeightAt(soilPt.x, soilPt.z), soilPt.z);
          this.updateSelectionRing();
          this.callbacks.onMoveItem(this.draggingItemId, soilPt.x, soilPt.z);
        }
      }
      return;
    }

    const now = performance.now();
    if (now - this.lastHoverRaycast < 50) return;
    this.lastHoverRaycast = now;

    if (this.toolMode === 'place') {
      const soilPt = this.raycastSoil(e.clientX, e.clientY);
      if (soilPt) {
        this.placementRing.visible = true;
        this.placementRing.position.set(soilPt.x, soilPt.y + 0.025, soilPt.z);
        const s =
          this.activeCategory === 'driftwood'
            ? 1.35
            : this.activeCategory === 'stone'
            ? 1.15
            : 0.95;
        this.placementRing.scale.setScalar(s);
        this.renderer.domElement.style.cursor = 'crosshair';
      } else {
        this.placementRing.visible = false;
        this.renderer.domElement.style.cursor = 'grab';
      }
    } else {
      this.placementRing.visible = false;
      const hitId = this.raycastItems(e.clientX, e.clientY);
      this.renderer.domElement.style.cursor = hitId ? 'pointer' : 'grab';
    }
  };

  private handlePointerUp = (e: PointerEvent) => {
    if (!e.isPrimary) return;

    if (this.isDraggingItem) {
      this.isDraggingItem = false;
      this.draggingItemId = null;
      this.controls.enabled = true;
      return;
    }

    const dist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
    if (dist > 7) return;
    if (e.target !== this.renderer.domElement) return;

    if (this.toolMode === 'place') {
      const soilPt = this.raycastSoil(e.clientX, e.clientY);
      if (soilPt) {
        this.callbacks.onPlaceAt(soilPt.x, soilPt.z);
      }
    } else {
      const hitId = this.raycastItems(e.clientX, e.clientY);
      this.callbacks.onSelectItem(hitId);
    }
  };

  private updateSelectionRing() {
    if (!this.selectedId) {
      this.selectionRing.visible = false;
      return;
    }
    const rec = this.placedMap.get(this.selectedId);
    if (!rec) {
      this.selectionRing.visible = false;
      return;
    }
    const y = surfaceHeightAt(rec.data.x, rec.data.z) + 0.028;
    this.selectionRing.position.set(rec.data.x, y, rec.data.z);
    this.selectionRing.scale.setScalar(rec.data.scale * 1.15);
    this.selectionRing.visible = true;
  }

  public syncItems(items: TerrariumItemData[]) {
    const incomingIds = new Set(items.map((i) => i.id));

    for (const [id, rec] of this.placedMap.entries()) {
      if (!incomingIds.has(id)) {
        this.itemsGroup.remove(rec.asset.group);
        this.proxyToId.delete(rec.asset.proxyMesh);
        rec.asset.dispose();
        this.placedMap.delete(id);
      }
    }

    for (const item of items) {
      const existing = this.placedMap.get(item.id);
      const needsRebuild =
        !existing ||
        existing.data.category !== item.category ||
        existing.data.variant !== item.variant ||
        existing.data.seed !== item.seed;

      if (needsRebuild) {
        if (existing) {
          this.itemsGroup.remove(existing.asset.group);
          this.proxyToId.delete(existing.asset.proxyMesh);
          existing.asset.dispose();
        }
        const asset = buildTerrariumAsset(item.category, item.variant, item.seed, this.materials);
        asset.group.position.set(item.x, surfaceHeightAt(item.x, item.z), item.z);
        asset.group.rotation.y = item.rotation;
        asset.group.scale.setScalar(item.scale);
        this.itemsGroup.add(asset.group);
        this.proxyToId.set(asset.proxyMesh, item.id);
        this.placedMap.set(item.id, { data: { ...item }, asset });
      } else if (existing) {
        existing.data = { ...item };
        existing.asset.group.position.set(item.x, surfaceHeightAt(item.x, item.z), item.z);
        existing.asset.group.rotation.y = item.rotation;
        existing.asset.group.scale.setScalar(item.scale);
      }
    }

    this.updateSelectionRing();
  }

  public setSelectedId(id: string | null) {
    this.selectedId = id;
    this.updateSelectionRing();
  }

  public setToolMode(mode: ToolMode, category: ItemCategory) {
    this.toolMode = mode;
    this.activeCategory = category;
    if (mode === 'select') {
      this.placementRing.visible = false;
    }
  }

  public setVesselStyle(style: VesselStyle) {
    this.vessel.setVesselStyle(style);
  }

  public setAtmosphere(settings: AtmosphereSettings) {
    this.atmosphereSettings = { ...settings };
  }

  public setCameraPreset(preset: CameraPreset) {
    const p = CAMERA_PRESETS[preset];
    this.desiredCamPos.copy(p.pos);
    this.desiredCamTarget.copy(p.target);
    this.transitioningCam = true;
  }

  public zoomBy(factor: number) {
    this.transitioningCam = false;
    _targetPos.copy(this.camera.position).sub(this.controls.target);
    const len = _targetPos.length();
    const nextLen = THREE.MathUtils.clamp(
      len * factor,
      this.controls.minDistance,
      this.controls.maxDistance
    );
    _targetPos.normalize().multiplyScalar(nextLen).add(this.controls.target);
    this.camera.position.copy(_targetPos);
    this.controls.update();
  }

  public captureScreenshot(): string {
    const prevSel = this.selectionRing.visible;
    const prevPlace = this.placementRing.visible;
    this.selectionRing.visible = false;
    this.placementRing.visible = false;

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    const dataUrl = this.renderer.domElement.toDataURL('image/png');

    this.selectionRing.visible = prevSel;
    this.placementRing.visible = prevPlace;
    return dataUrl;
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startLoop() {
    const tick = () => {
      if (this.disposed) return;

      const dt = Math.min(this.clock.getDelta(), 0.05);
      const elapsed = this.clock.elapsedTime;

      if (this.transitioningCam) {
        if (this.isSoftwareGl) {
          this.camera.position.copy(this.desiredCamPos);
          this.controls.target.copy(this.desiredCamTarget);
          this.transitioningCam = false;
        } else {
          const lambda = 6.5;
          this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.desiredCamPos.x, lambda, dt);
          this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, this.desiredCamPos.y, lambda, dt);
          this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this.desiredCamPos.z, lambda, dt);
          this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, this.desiredCamTarget.x, lambda, dt);
          this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, this.desiredCamTarget.y, lambda, dt);
          this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, this.desiredCamTarget.z, lambda, dt);

          if (
            this.camera.position.distanceTo(this.desiredCamPos) < 0.015 &&
            this.controls.target.distanceTo(this.desiredCamTarget) < 0.015
          ) {
            this.transitioningCam = false;
          }
        }
      }

      if (this.selectionRing.visible) {
        this.selectionRing.rotation.y = elapsed * 0.6;
      }

      this.controls.update();
      this.materials.updateTimeAndWetness(
        elapsed,
        this.atmosphereSettings.rain,
        this.atmosphereSettings.mist
      );
      this.atmosphere.update(elapsed, dt, this.atmosphereSettings);
      this.wildlife.update(elapsed, dt);

      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('pointerup', this.handlePointerUp);
    const canvas = this.renderer.domElement;
    canvas.removeEventListener('pointerdown', this.handlePointerDown);
    canvas.removeEventListener('pointermove', this.handlePointerMove);
    canvas.removeEventListener('webglcontextlost', this.handleContextLost);
    canvas.removeEventListener('webglcontextrestored', this.handleContextRestored);

    for (const rec of this.placedMap.values()) {
      rec.asset.dispose();
    }
    this.placedMap.clear();
    this.proxyToId.clear();

    this.selectionRing.geometry.dispose();
    (this.selectionRing.material as THREE.Material).dispose();
    this.placementRing.geometry.dispose();
    (this.placementRing.material as THREE.Material).dispose();

    this.wildlife.dispose();
    this.atmosphere.dispose();
    this.vessel.dispose();
    this.materials.dispose();
    this.textures.dispose();
    this.envRenderTarget.dispose();
    this.controls.dispose();
    this.renderer.dispose();

    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
  }
}
