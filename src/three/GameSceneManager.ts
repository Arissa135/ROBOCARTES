import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BeaconSpec,
  BoostPadSpec,
  CameraMode,
  CollectibleSpec,
  CollectibleType,
  GridPoint,
  HazardSpec,
  LiveTelemetry,
  ObstacleSpec,
  SpringPadSpec,
  Tier,
} from '../types/game';
import {
  createBarrierBlockModel,
  createBatteryPickupModel,
  createBeaconPadModel,
  createBoostPadModel,
  createCheckpointRingModel,
  createEnergyOrbModel,
  createFloatingLabelSprite,
  createGemShrineModel,
  createHazardMineModel,
  createHighLaserGateModel,
  createLowRoadblockModel,
  createMagnetPickupModel,
  createMegaCrystalModel,
  createRoboCartesModel,
  createRunnerArchModel,
  createRunnerTrackSegment,
  createSkyEnvironment,
  createSpringPadModel,
  createTallBlockModel,
  GemShrineHandle,
  RoboCartesHandle,
  updateFloatingLabelSprite,
} from './proceduralModels';
import { soundEngine } from '../audio/soundEngine';

export interface SceneCallbacks {
  onTelemetry?: (t: LiveTelemetry) => void;
  onCollectiblePicked?: (type: CollectibleType, points: number, remaining: number) => void;
  onHazardHit?: () => void;
  onGemReached?: () => void;
  onBeaconReached?: (beaconId: string) => void;
  onContextLost?: (lost: boolean) => void;
}

interface CollectibleInstance {
  mesh: THREE.Group;
  type: CollectibleType;
  aerial: boolean;
  x: number;
  y: number;
  collected: boolean;
}

interface BoostPadInstance {
  mesh: THREE.Group;
  x: number;
  y: number;
  cooldown: number;
}

interface SpringPadInstance {
  mesh: THREE.Group;
  x: number;
  y: number;
  cooldown: number;
}

interface BeaconInstance {
  id: string;
  x: number;
  y: number;
  visited: boolean;
  handles: {
    group: THREE.Group;
    pillar: THREE.Mesh;
    ring: THREE.Mesh;
    orb: THREE.Mesh;
  };
}

interface HazardInstance {
  mesh: THREE.Group;
  spec: HazardSpec;
  baseX: number;
  baseY: number;
  currX: number;
  currY: number;
}

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

interface FloatingPopup {
  sprite: THREE.Sprite;
  life: number;
  maxLife: number;
}

const _camGoal = new THREE.Vector3();
const _lookGoal = new THREE.Vector3();
const _moveVec = new THREE.Vector3();

const RUNNER_LANES = [-2.2, 0, 2.2] as const;
const RUNNER_SEGMENT_LEN = 16;
const RUNNER_MISSION_TARGET = 58;

type RunnerObstacleKind = 'low' | 'high' | 'tall';

interface RunnerObstacleInstance {
  mesh: THREE.Group;
  kind: RunnerObstacleKind;
  lane: -1 | 0 | 1;
  z: number;
  hit: boolean;
}

interface RunnerCollectibleInstance {
  mesh: THREE.Group;
  type: CollectibleType;
  lane: -1 | 0 | 1;
  x: number;
  y: number;
  z: number;
  aerial: boolean;
  collected: boolean;
}

interface RunnerPadInstance {
  mesh: THREE.Group;
  lane: -1 | 0 | 1;
  z: number;
  triggered: boolean;
}

export class GameSceneManager {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private isSoftwareGl: boolean;
  private maxAnisotropy = 1;

  private robot: RoboCartesHandle;
  private gemShrine: GemShrineHandle;
  private arenaGroup!: THREE.Group;
  private boardMesh: THREE.Mesh;
  private clouds: THREE.Group[] = [];

  // Subway Surfers 3D Runner world
  private runnerGroup = new THREE.Group();
  private runnerTrackSegments: THREE.Group[] = [];
  private runnerObstacles: RunnerObstacleInstance[] = [];
  private runnerCollectibles: RunnerCollectibleInstance[] = [];
  private runnerPads: RunnerPadInstance[] = [];
  private runnerArches: THREE.Group[] = [];
  private runnerMode = false;
  private runnerPaused = false;
  private activityPaused = false;
  private runnerQuestionOpen = false;
  private runnerLane: -1 | 0 | 1 = 0;
  private runnerZ = 0;
  private runnerTotalDist = 0;
  private runnerMissionDist = 0;
  private runnerMissionIdx = 0;
  private runnerNextSpawnZ = -18;
  private runnerArchSpawnedForMission = false;
  private runnerQuestionFiredForMission = false;
  private slideTimer = 0;
  private swipeConsumed = false;

  private pathLine: THREE.Line | null = null;
  private triangleLine: THREE.Line | null = null;
  private hoverTile: THREE.Mesh;
  private currentTile: THREE.Mesh;
  private moveMarker: THREE.Mesh;
  private robotCoordSprite: THREE.Sprite;
  private lastCoordLabel = '';
  private worldSprites: THREE.Sprite[] = [];
  private popups: FloatingPopup[] = [];

  private collectibles: CollectibleInstance[] = [];
  private boostPads: BoostPadInstance[] = [];
  private springPads: SpringPadInstance[] = [];
  private obstacles: { mesh: THREE.Group; x: number; y: number; tall: boolean }[] = [];
  private beacons: BeaconInstance[] = [];
  private hazards: HazardInstance[] = [];
  private particles: Particle[] = [];
  private particleGeo = new THREE.OctahedronGeometry(0.11, 0);

  private keysPressed = new Set<string>();
  private virtualInput = { x: 0, y: 0 };
  private clickMoveTarget: GridPoint | null = null;

  private pos = new THREE.Vector2(0, 0);
  private vel = new THREE.Vector2(0, 0);
  private posY = 0;
  private velY = 0;
  private isGrounded = true;
  private invulnTimer = 0;
  private turboTimer = 0;
  private magnetTimer = 0;
  private dashTimer = 0;
  private dashCooldown = 0;
  private squashScale = 1;
  private fireworkTimer = 0;

  private startA: GridPoint = { x: 0, y: 0 };
  private targetB: GridPoint = { x: 3, y: 4 };
  private playable = false;
  private hasGemTarget = true;
  private gemLocked = true;
  private nearGemTriggered = false;

  private cameraMode: CameraMode = 'follow';
  private presetView: 'lobby' | 'recap' | 'play' | 'victory' = 'lobby';
  private userOrbiting = false;

  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private pointerDownPos = { x: 0, y: 0 };

  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;
  private lastTelemetryKey = '';
  private callbacks: SceneCallbacks;

  constructor(container: HTMLElement, callbacks: SceneCallbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;

    this.isSoftwareGl = this.detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xdbeafe);
    this.scene.fog = new THREE.FogExp2(0xdbeafe, 0.015);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(
      46,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.1,
      140
    );
    this.camera.position.set(10, 11, 14);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.08;
    this.controls.minPolarAngle = 0.12;
    this.controls.minDistance = 6;
    this.controls.maxDistance = 32;
    this.controls.target.set(0, 0.5, 0);

    this.controls.addEventListener('start', () => {
      this.userOrbiting = true;
    });

    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0xfef3c7, 0.75);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.35);
    keyLight.position.set(12, 22, 14);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -12;
    keyLight.shadow.camera.right = 12;
    keyLight.shadow.camera.top = 12;
    keyLight.shadow.camera.bottom = -12;
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 48;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xbae6fd, 0.55);
    rimLight.position.set(-14, 10, -14);
    this.scene.add(rimLight);

    this.maxAnisotropy = this.renderer.capabilities.getMaxAnisotropy();
    const env = createSkyEnvironment(this.scene, this.maxAnisotropy);
    this.arenaGroup = env.arenaGroup;
    this.boardMesh = env.boardMesh;
    this.clouds = env.clouds;

    this.runnerGroup.visible = false;
    this.scene.add(this.runnerGroup);
    for (let i = 0; i < 6; i++) {
      const seg = createRunnerTrackSegment(RUNNER_SEGMENT_LEN, this.maxAnisotropy);
      seg.position.z = -i * RUNNER_SEGMENT_LEN;
      this.runnerGroup.add(seg);
      this.runnerTrackSegments.push(seg);
    }

    this.robot = createRoboCartesModel('gangsa');
    this.scene.add(this.robot.group);

    this.robotCoordSprite = createFloatingLabelSprite('(0, 0)', '#0f172a', '#34d399', '#6ee7b7', 1.35);
    this.robotCoordSprite.position.set(0, 2.35, 0);
    this.robotCoordSprite.visible = false;
    this.scene.add(this.robotCoordSprite);

    this.currentTile = new THREE.Mesh(
      new THREE.PlaneGeometry(0.94, 0.94),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
      })
    );
    this.currentTile.rotation.x = -Math.PI / 2;
    this.currentTile.position.y = 0.018;
    this.currentTile.visible = false;
    this.scene.add(this.currentTile);

    this.gemShrine = createGemShrineModel();
    this.gemShrine.group.position.set(3, 0, -4);
    this.scene.add(this.gemShrine.group);

    this.hoverTile = new THREE.Mesh(
      new THREE.RingGeometry(0.36, 0.46, 24),
      new THREE.MeshBasicMaterial({
        color: 0x0284c7,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.7,
      })
    );
    this.hoverTile.rotation.x = -Math.PI / 2;
    this.hoverTile.position.y = 0.03;
    this.hoverTile.visible = false;
    this.scene.add(this.hoverTile);

    this.moveMarker = new THREE.Mesh(
      new THREE.RingGeometry(0.25, 0.42, 24),
      new THREE.MeshBasicMaterial({
        color: 0x10b981,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
      })
    );
    this.moveMarker.rotation.x = -Math.PI / 2;
    this.moveMarker.position.y = 0.035;
    this.moveMarker.visible = false;
    this.scene.add(this.moveMarker);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.tick();
  }

  private detectSoftwareWebGL(): boolean {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('pointermove', this.handlePointerMove);
    dom.addEventListener('webglcontextlost', this.handleContextLost);
    dom.addEventListener('webglcontextrestored', this.handleContextRestored);
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.callbacks.onContextLost?.(true);
  };

  private handleContextRestored = (): void => {
    this.callbacks.onContextLost?.(false);
  };

  private handleResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth;
    const h = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    if (this.runnerMode && this.playable) {
      if (!e.repeat) {
        if (e.code === 'KeyA' || e.code === 'ArrowLeft') {
          e.preventDefault();
          this.moveLane(-1);
        } else if (e.code === 'KeyD' || e.code === 'ArrowRight') {
          e.preventDefault();
          this.moveLane(1);
        } else if (e.code === 'KeyW' || e.code === 'ArrowUp' || e.code === 'Space') {
          e.preventDefault();
          this.triggerJump();
        } else if (e.code === 'KeyS' || e.code === 'ArrowDown') {
          e.preventDefault();
          this.triggerSlide();
        } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
          e.preventDefault();
          this.triggerDash();
        }
      }
      return;
    }

    this.keysPressed.add(e.code);
    if (e.code === 'Space' && this.playable) {
      e.preventDefault();
      this.triggerJump();
    } else if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && this.playable) {
      e.preventDefault();
      this.triggerDash();
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keysPressed.delete(e.code);
  };

  private handlePointerDown = (e: PointerEvent): void => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
    this.swipeConsumed = false;
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (!this.playable || this.activityPaused) return;
    if (this.runnerMode) return;
    const dist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
    if (dist > 6) return;

    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObject(this.boardMesh);
    if (hits.length > 0) {
      const p = hits[0].point;
      const gx = THREE.MathUtils.clamp(Math.round(p.x), -8, 8);
      const gy = THREE.MathUtils.clamp(Math.round(-p.z), -8, 8);
      this.clickMoveTarget = { x: gx, y: gy };
      this.moveMarker.position.set(gx, 0.035, -gy);
      this.moveMarker.visible = true;
    }
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (this.runnerMode && this.playable) {
      this.hoverTile.visible = false;
      if (e.buttons === 1 && !this.swipeConsumed) {
        const dx = e.clientX - this.pointerDownPos.x;
        const dy = e.clientY - this.pointerDownPos.y;
        if (Math.hypot(dx, dy) > 26) {
          this.swipeConsumed = true;
          if (Math.abs(dx) > Math.abs(dy)) {
            this.moveLane(dx < 0 ? -1 : 1);
          } else if (dy < 0) {
            this.triggerJump();
          } else {
            this.triggerSlide();
          }
        }
      }
      return;
    }
    if (!this.playable || this.activityPaused) {
      this.hoverTile.visible = false;
      return;
    }
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObject(this.boardMesh);
    if (hits.length > 0) {
      const p = hits[0].point;
      const gx = THREE.MathUtils.clamp(Math.round(p.x), -8, 8);
      const gy = THREE.MathUtils.clamp(Math.round(-p.z), -8, 8);
      this.hoverTile.position.set(gx, 0.03, -gy);
      this.hoverTile.visible = true;
    } else {
      this.hoverTile.visible = false;
    }
  };

  public setTierAccent(tier: Tier): void {
    this.robot.setTierAccent(tier);
  }

  public setVirtualInput(x: number, y: number): void {
    this.virtualInput.x = x;
    this.virtualInput.y = y;
    if (x !== 0 || y !== 0) {
      this.clickMoveTarget = null;
      this.moveMarker.visible = false;
    }
  }

  public moveLane(dir: -1 | 1): void {
    if (!this.playable || !this.runnerMode || this.runnerPaused) return;
    const next = THREE.MathUtils.clamp(this.runnerLane + dir, -1, 1) as -1 | 0 | 1;
    if (next !== this.runnerLane) {
      this.runnerLane = next;
      soundEngine.playClick();
      this.emitTelemetry(true);
    }
  }

  public triggerSlide(): void {
    if (!this.playable || !this.runnerMode || this.runnerPaused) return;
    this.slideTimer = 0.85;
    if (!this.isGrounded && this.velY > -12) {
      this.velY = -14;
    }
    soundEngine.playClick();
    this.spawnParticles(this.pos.x, 0.2, this.runnerZ, 0x38bdf8, 8);
    this.emitTelemetry(true);
  }

  public triggerJump(): void {
    if (!this.playable || this.runnerPaused || this.activityPaused) return;
    if (this.runnerMode) {
      if (!this.isGrounded) return;
      this.slideTimer = 0;
      this.velY = 9.0;
      this.isGrounded = false;
      this.squashScale = 1.24;
      soundEngine.playJump();
      this.spawnParticles(this.pos.x, 0.25, this.runnerZ, 0x7dd3fc, 10);
      return;
    }
    if (!this.isGrounded) return;
    this.velY = 8.2;
    this.isGrounded = false;
    this.squashScale = 1.22;
    soundEngine.playJump();
    this.spawnParticles(this.pos.x, 0.2, -this.pos.y, 0x7dd3fc, 10);
  }

  public triggerDash(): void {
    if (!this.playable || this.dashCooldown > 0 || this.runnerPaused || this.activityPaused) return;
    this.dashTimer = 0.55;
    this.dashCooldown = 2.0;
    soundEngine.playBoost();
    const zCoord = this.runnerMode ? this.runnerZ : -this.pos.y;
    this.spawnParticles(this.pos.x, 0.45, zCoord, 0x38bdf8, 12);
    this.spawnPopup('PECUT ⚡', this.pos.x, 1.85, zCoord, '#0284c7', '#bae6fd');
    this.emitTelemetry(true);
  }

  public startRunnerMode(missionIdx: number, resetTrack = true): void {
    this.runnerMode = true;
    this.runnerPaused = resetTrack;
    this.activityPaused = false;
    this.runnerQuestionOpen = false;
    this.runnerMissionIdx = missionIdx;
    this.runnerMissionDist = 0;
    this.runnerArchSpawnedForMission = false;
    this.runnerQuestionFiredForMission = false;
    this.slideTimer = 0;
    this.presetView = 'play';
    this.playable = true;
    this.hasGemTarget = false;
    this.userOrbiting = false;
    this.controls.enabled = false;
    this.camera.fov = 50;
    this.camera.updateProjectionMatrix();

    this.arenaGroup.visible = false;
    this.runnerGroup.visible = true;
    this.gemShrine.group.visible = false;
    this.hoverTile.visible = false;
    this.moveMarker.visible = false;
    this.currentTile.visible = false;
    this.robot.compassGroup.visible = false;
    this.robotCoordSprite.visible = true;
    this.clearLevelProps();
    this.clearGuideLines();

    if (resetTrack) {
      this.clearRunnerEntities();
      this.runnerLane = 0;
      this.runnerZ = 0;
      this.runnerTotalDist = 0;
      this.runnerNextSpawnZ = -18;
      this.pos.set(0, 0);
      this.vel.set(0, 0);
      this.posY = 0;
      this.velY = 0;
      this.isGrounded = true;
      this.invulnTimer = 0;
      this.turboTimer = 0;
      this.magnetTimer = 0;
      this.dashTimer = 0;
      this.dashCooldown = 0;

      for (let i = 0; i < this.runnerTrackSegments.length; i++) {
        this.runnerTrackSegments[i].position.z = -i * RUNNER_SEGMENT_LEN;
      }
      this.robot.group.position.set(0, 0, 0);
      this.robot.group.rotation.set(0, Math.PI, 0);
      this.robot.bodyTiltGroup.rotation.set(0, 0, 0);
      this.robotCoordSprite.position.set(0, 2.05, 0);
      if (this.cameraMode === 'topdown') {
        this.camera.position.set(0, 14.5, 8.5);
        this.controls.target.set(0, 0.4, -4.5);
      } else {
        this.camera.position.set(0, 4.35, 8.6);
        this.controls.target.set(0, 1.05, -6.5);
      }
      this.camera.lookAt(this.controls.target);
    }

    this.emitTelemetry(true);
  }

  public setRunnerQuestionActive(active: boolean): void {
    this.runnerQuestionOpen = active;
    if (active) {
      // Clear immediate lethal hazards ahead so reading & answering while running feels fair
      for (const ob of this.runnerObstacles) {
        if (ob.z < this.runnerZ && ob.z > this.runnerZ - 26) {
          ob.hit = true;
          ob.mesh.visible = false;
        }
      }
    }
  }

  public triggerRunnerQuestionNow(): void {
    if (!this.runnerMode || this.runnerQuestionOpen) return;
    this.runnerQuestionFiredForMission = true;
    this.runnerMissionDist = RUNNER_MISSION_TARGET;
    this.setRunnerQuestionActive(true);
    soundEngine.playShieldUnlock();
    this.callbacks.onGemReached?.();
    this.emitTelemetry(true);
  }

  public completeRunnerQuestionSuccess(nextMissionIdx: number): void {
    this.runnerQuestionOpen = false;
    this.runnerPaused = false;
    this.runnerMissionIdx = nextMissionIdx;
    this.runnerMissionDist = 0;
    this.runnerArchSpawnedForMission = false;
    this.runnerQuestionFiredForMission = false;
    this.turboTimer = Math.max(this.turboTimer, 2.2);
    this.invulnTimer = Math.max(this.invulnTimer, 2.5);
    this.spawnParticles(this.pos.x, 1.1, this.runnerZ - 1.5, 0xf472b6, 20);
    this.spawnParticles(this.pos.x, 1.1, this.runnerZ - 1.5, 0xfde047, 16);
    this.spawnPopup('SAMBUNG LARI! 💎', this.pos.x, 2.3, this.runnerZ - 1.2, '#065f46', '#34d399');
    this.emitTelemetry(true);
  }

  public handleRunnerQuestionWrong(): void {
    this.spawnParticles(this.pos.x, 0.8, this.runnerZ, 0xf43f5e, 12);
    this.spawnPopup('CUBA LAGI!', this.pos.x, 2.1, this.runnerZ, '#881337', '#fb7185');
  }

  public setRunnerPaused(paused: boolean): void {
    this.runnerPaused = paused;
  }

  public setActivityPaused(paused: boolean): void {
    this.activityPaused = paused;
    if (paused) {
      this.keysPressed.clear();
      this.vel.set(0, 0);
      this.clickMoveTarget = null;
      this.moveMarker.visible = false;
    }
  }

  public setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
    this.userOrbiting = false;
  }

  public setPresetMode(preset: 'lobby' | 'recap' | 'play' | 'victory'): void {
    this.presetView = preset;
    this.playable = preset === 'play';
    this.userOrbiting = false;
    if (preset !== 'play') {
      this.runnerMode = false;
      this.runnerPaused = false;
      this.activityPaused = false;
      this.runnerQuestionOpen = false;
      this.controls.enabled = true;
      this.arenaGroup.visible = true;
      this.runnerGroup.visible = false;
      this.clearRunnerEntities();
      this.camera.fov = 46;
      this.camera.updateProjectionMatrix();
      this.clickMoveTarget = null;
      this.moveMarker.visible = false;
      this.hoverTile.visible = false;
      this.currentTile.visible = false;
      this.robotCoordSprite.visible = false;
      this.robot.compassGroup.visible = false;
      this.robot.bodyTiltGroup.rotation.set(0, 0, 0);
      this.robot.group.rotation.set(0, 0, 0);
      this.clearLevelProps();
    }
  }

  public showDemoCoordinates(a: GridPoint, b: GridPoint, showTriangle: boolean): void {
    this.runnerMode = false;
    this.activityPaused = false;
    this.controls.enabled = true;
    this.arenaGroup.visible = true;
    this.runnerGroup.visible = false;
    this.clearRunnerEntities();
    this.camera.fov = 46;
    this.camera.updateProjectionMatrix();
    this.playable = false;
    this.hasGemTarget = true;
    this.startA = { ...a };
    this.targetB = { ...b };
    this.pos.set(a.x, a.y);
    this.vel.set(0, 0);
    this.posY = 0;
    this.robot.group.position.set(a.x, 0, -a.y);
    this.robot.group.lookAt(b.x, 0, -b.y);
    this.robot.compassGroup.visible = false;
    this.gemShrine.group.visible = true;
    this.gemShrine.group.position.set(b.x, 0, -b.y);
    this.gemShrine.shieldDome.visible = false;
    this.clearWorldSprites();
    this.addWorldSprite(`A(${a.x}, ${a.y})`, a.x, 2.25, -a.y, '#0f172a', '#38bdf8', '#ffffff');
    this.addWorldSprite(`B(${b.x}, ${b.y})`, b.x, 2.25, -b.y, '#831843', '#f472b6', '#ffffff');
    this.rebuildGuideLines(a, b, showTriangle);
  }

  public loadActivityBeacons(
    start: GridPoint,
    beacons: BeaconSpec[],
    collectibles: CollectibleSpec[],
    demoPair?: { a: GridPoint; b: GridPoint; showTriangle: boolean }
  ): void {
    this.runnerMode = false;
    this.controls.enabled = true;
    this.arenaGroup.visible = true;
    this.runnerGroup.visible = false;
    this.clearRunnerEntities();
    this.camera.fov = 46;
    this.camera.updateProjectionMatrix();
    this.presetView = 'play';
    this.playable = true;
    this.hasGemTarget = false;
    this.gemShrine.group.visible = false;
    this.robot.compassGroup.visible = true;
    this.currentTile.visible = true;
    this.robotCoordSprite.visible = true;
    this.userOrbiting = false;
    this.clickMoveTarget = null;
    this.moveMarker.visible = false;
    this.turboTimer = 0;
    this.magnetTimer = 0;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.invulnTimer = 0;

    this.pos.set(start.x, start.y);
    this.vel.set(0, 0);
    this.posY = 0;
    this.velY = 0;
    this.isGrounded = true;
    this.robot.group.position.set(start.x, 0, -start.y);

    this.clearLevelProps();

    beacons.forEach((b) => {
      const handles = createBeaconPadModel();
      handles.group.position.set(b.x, 0, -b.y);
      this.scene.add(handles.group);
      this.beacons.push({
        id: b.id,
        x: b.x,
        y: b.y,
        visited: false,
        handles,
      });
      this.addWorldSprite(b.label, b.x, 2.25, -b.y, '#78350f', '#fbbf24', '#ffffff');
    });

    this.spawnCollectibles(collectibles);

    if (demoPair) {
      this.rebuildGuideLines(demoPair.a, demoPair.b, demoPair.showTriangle);
    } else {
      this.clearGuideLines();
    }

    this.emitTelemetry(true);
  }

  public markBeaconCompleted(beaconId: string): void {
    const b = this.beacons.find((item) => item.id === beaconId);
    if (!b || b.visited) return;
    b.visited = true;
    (b.handles.pillar.material as THREE.MeshStandardMaterial).color.setHex(0x10b981);
    (b.handles.pillar.material as THREE.MeshStandardMaterial).emissive.setHex(0x059669);
    (b.handles.orb.material as THREE.MeshStandardMaterial).color.setHex(0x34d399);
    (b.handles.orb.material as THREE.MeshStandardMaterial).emissive.setHex(0x10b981);
    (b.handles.ring.material as THREE.MeshBasicMaterial).color.setHex(0x10b981);
    soundEngine.playBeacon();
    this.spawnParticles(b.x, 0.8, -b.y, 0x10b981, 18);
    this.spawnPopup('+30 POS SELESAI!', b.x, 2.1, -b.y, '#065f46', '#34d399');
  }

  public highlightActivityPair(a: GridPoint, b: GridPoint, showTriangle: boolean): void {
    this.rebuildGuideLines(a, b, showTriangle);
  }

  public loadMission(
    a: GridPoint,
    b: GridPoint,
    collectibles: CollectibleSpec[],
    boostPads: BoostPadSpec[],
    hazards: HazardSpec[],
    springPads: SpringPadSpec[] = [],
    obstacles: ObstacleSpec[] = []
  ): void {
    this.presetView = 'play';
    this.playable = true;
    this.hasGemTarget = true;
    this.startA = { ...a };
    this.targetB = { ...b };
    this.pos.set(a.x, a.y);
    this.vel.set(0, 0);
    this.posY = 0;
    this.velY = 0;
    this.isGrounded = true;
    this.invulnTimer = 0;
    this.turboTimer = 0;
    this.magnetTimer = 0;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.clickMoveTarget = null;
    this.moveMarker.visible = false;
    this.gemLocked = true;
    this.nearGemTriggered = false;

    this.robot.group.position.set(a.x, 0, -a.y);
    this.robot.group.lookAt(b.x, 0, -b.y);
    this.robot.magnetAura.visible = false;
    this.robot.compassGroup.visible = true;
    this.currentTile.visible = true;
    this.robotCoordSprite.visible = true;
    this.gemShrine.group.position.set(b.x, 0, -b.y);
    this.gemShrine.group.visible = true;
    this.gemShrine.shieldDome.visible = true;
    this.gemShrine.crystal.visible = true;

    this.clearLevelProps();
    this.addWorldSprite(`Mula A(${a.x}, ${a.y})`, a.x, 2.25, -a.y, '#0f172a', '#38bdf8', '#ffffff');
    this.addWorldSprite(`Permata B(${b.x}, ${b.y})`, b.x, 2.35, -b.y, '#831843', '#f472b6', '#ffffff');

    this.spawnCollectibles(collectibles);

    boostPads.forEach((bp) => {
      const mesh = createBoostPadModel();
      mesh.position.set(bp.x, 0, -bp.y);
      this.scene.add(mesh);
      this.boostPads.push({ mesh, x: bp.x, y: bp.y, cooldown: 0 });
    });

    springPads.forEach((sp) => {
      const mesh = createSpringPadModel();
      mesh.position.set(sp.x, 0, -sp.y);
      this.scene.add(mesh);
      this.springPads.push({ mesh, x: sp.x, y: sp.y, cooldown: 0 });
    });

    obstacles.forEach((ob) => {
      const tall = Boolean(ob.tall);
      const mesh = createBarrierBlockModel(tall);
      mesh.position.set(ob.x, 0, -ob.y);
      this.scene.add(mesh);
      this.obstacles.push({ mesh, x: ob.x, y: ob.y, tall });
    });

    hazards.forEach((h) => {
      const mesh = createHazardMineModel();
      mesh.position.set(h.x, 0, -h.y);
      this.scene.add(mesh);
      this.hazards.push({
        mesh,
        spec: h,
        baseX: h.x,
        baseY: h.y,
        currX: h.x,
        currY: h.y,
      });
    });

    this.rebuildGuideLines(a, b, a.x !== b.x && a.y !== b.y);
    this.userOrbiting = false;
    this.emitTelemetry(true);
  }

  private addWorldSprite(
    text: string,
    x: number,
    y: number,
    z: number,
    bg: string,
    border: string,
    color: string
  ): void {
    const sprite = createFloatingLabelSprite(text, bg, border, color, 1.9);
    sprite.position.set(x, y, z);
    this.scene.add(sprite);
    this.worldSprites.push(sprite);
  }

  private clearWorldSprites(): void {
    this.worldSprites.forEach((s) => {
      this.scene.remove(s);
      s.material.map?.dispose();
      s.material.dispose();
    });
    this.worldSprites = [];
  }

  private spawnPopup(
    text: string,
    x: number,
    y: number,
    z: number,
    bg = '#0f172a',
    border = '#facc15'
  ): void {
    const sprite = createFloatingLabelSprite(text, bg, border, '#ffffff', 1.65);
    sprite.position.set(x, y, z);
    this.scene.add(sprite);
    this.popups.push({ sprite, life: 0, maxLife: 0.95 });
  }

  private spawnCollectibles(items: CollectibleSpec[]): void {
    items.forEach((c) => {
      const aerial = Boolean(c.aerial);
      let mesh: THREE.Group;
      if (c.type === 'crystal') mesh = createMegaCrystalModel(aerial);
      else if (c.type === 'battery') mesh = createBatteryPickupModel();
      else if (c.type === 'magnet') mesh = createMagnetPickupModel();
      else if (c.type === 'ring') mesh = createCheckpointRingModel();
      else mesh = createEnergyOrbModel(aerial);

      mesh.position.set(c.x, 0, -c.y);
      this.scene.add(mesh);
      this.collectibles.push({
        mesh,
        type: c.type,
        aerial,
        x: c.x,
        y: c.y,
        collected: false,
      });
    });
  }

  public shatterGemShield(): void {
    this.gemLocked = false;
    this.gemShrine.shieldDome.visible = false;
    this.pos.set(this.targetB.x, this.targetB.y);
    this.robot.group.position.set(this.targetB.x, 0, -this.targetB.y);
    this.spawnParticles(this.targetB.x, 0.9, -this.targetB.y, 0xf472b6, 18);
    this.spawnParticles(this.targetB.x, 0.9, -this.targetB.y, 0xfde047, 14);
  }

  public nudgeBackFromGem(): void {
    const dx = this.pos.x - this.targetB.x;
    const dy = this.pos.y - this.targetB.y;
    const len = Math.hypot(dx, dy) || 1;
    this.vel.set((dx / len) * 4.5, (dy / len) * 4.5);
    this.velY = 3.2;
    this.isGrounded = false;
    this.spawnParticles(this.pos.x, 0.6, -this.pos.y, 0xf43f5e, 12);
  }

  public autoPilotToGem(): void {
    this.clickMoveTarget = { x: this.targetB.x, y: this.targetB.y };
    this.moveMarker.position.set(this.targetB.x, 0.035, -this.targetB.y);
    this.moveMarker.visible = true;
  }

  public autoPilotToPoint(pt: GridPoint): void {
    this.clickMoveTarget = { x: pt.x, y: pt.y };
    this.moveMarker.position.set(pt.x, 0.035, -pt.y);
    this.moveMarker.visible = true;
  }

  private clearRunnerEntities(): void {
    this.runnerObstacles.forEach((ob) => this.runnerGroup.remove(ob.mesh));
    this.runnerObstacles = [];
    this.runnerCollectibles.forEach((c) => this.runnerGroup.remove(c.mesh));
    this.runnerCollectibles = [];
    this.runnerPads.forEach((p) => this.runnerGroup.remove(p.mesh));
    this.runnerPads = [];
    this.runnerArches.forEach((a) => this.runnerGroup.remove(a));
    this.runnerArches = [];
  }

  private clearLevelProps(): void {
    this.clearWorldSprites();
    this.collectibles.forEach((o) => this.scene.remove(o.mesh));
    this.collectibles = [];
    this.boostPads.forEach((bp) => this.scene.remove(bp.mesh));
    this.boostPads = [];
    this.springPads.forEach((sp) => this.scene.remove(sp.mesh));
    this.springPads = [];
    this.obstacles.forEach((ob) => this.scene.remove(ob.mesh));
    this.obstacles = [];
    this.beacons.forEach((b) => this.scene.remove(b.handles.group));
    this.beacons = [];
    this.hazards.forEach((h) => this.scene.remove(h.mesh));
    this.hazards = [];
  }

  private clearGuideLines(): void {
    if (this.pathLine) {
      this.scene.remove(this.pathLine);
      this.pathLine.geometry.dispose();
      this.pathLine = null;
    }
    if (this.triangleLine) {
      this.scene.remove(this.triangleLine);
      this.triangleLine.geometry.dispose();
      this.triangleLine = null;
    }
  }

  private rebuildGuideLines(a: GridPoint, b: GridPoint, showTriangle: boolean): void {
    this.clearGuideLines();

    const pA = new THREE.Vector3(a.x, 0.08, -a.y);
    const pB = new THREE.Vector3(b.x, 0.08, -b.y);
    this.pathLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([pA, pB]),
      new THREE.LineBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.85 })
    );
    this.scene.add(this.pathLine);

    if (showTriangle) {
      const pCorner = new THREE.Vector3(b.x, 0.06, -a.y);
      this.triangleLine = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([pA, pCorner, pB]),
        new THREE.LineDashedMaterial({
          color: 0x7c3aed,
          dashSize: 0.35,
          gapSize: 0.2,
        })
      );
      this.triangleLine.computeLineDistances();
      this.scene.add(this.triangleLine);
    }
  }

  private spawnParticles(x: number, y: number, z: number, colorHex: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: colorHex });
      const mesh = new THREE.Mesh(this.particleGeo, mat);
      mesh.position.set(x, y, z);
      this.scene.add(mesh);
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.5 + Math.random() * 3.5;
      this.particles.push({
        mesh,
        vel: new THREE.Vector3(
          Math.cos(angle) * speed,
          2.2 + Math.random() * 3.8,
          Math.sin(angle) * speed
        ),
        life: 0,
        maxLife: 0.45 + Math.random() * 0.35,
      });
    }
  }

  private tick = (): void => {
    if (this.disposed) return;

    const dt = Math.min(this.clock.getDelta(), 0.06);
    const elapsed = this.clock.getElapsedTime();

    this.clouds.forEach((c, idx) => {
      c.position.x += Math.sin(elapsed * 0.15 + idx) * dt * 0.35;
      c.position.y += Math.cos(elapsed * 0.4 + idx) * dt * 0.12;
    });

    if (this.gemShrine.group.visible) {
      this.gemShrine.crystal.rotation.y = elapsed * 1.9;
      this.gemShrine.crystal.position.y = 0.95 + Math.sin(elapsed * 2.8) * 0.12;
      this.gemShrine.outerRing.rotation.z = elapsed * 1.2;
      this.gemShrine.outerRing.rotation.x = Math.sin(elapsed * 0.8) * 0.5;
      this.gemShrine.innerRing.rotation.y = -elapsed * 1.7;
    }

    if (this.playable) {
      if (this.runnerMode) {
        this.updateRunnerWorld(dt, elapsed);
      } else if (!this.activityPaused) {
        this.updatePlayerMovement(dt, elapsed);
        this.updateWorldInteractables(dt, elapsed);
      } else {
        this.robot.coreMesh.rotation.y = elapsed * 2.2;
      }
    } else {
      this.robot.group.position.y = Math.abs(Math.sin(elapsed * 2.2)) * 0.06;
      this.robot.antennaOrb.scale.setScalar(1 + Math.sin(elapsed * 4) * 0.1);
      if (this.presetView === 'lobby') {
        this.robot.group.rotation.y = Math.sin(elapsed * 0.7) * 0.45;
      } else if (this.presetView === 'victory') {
        this.robot.group.position.y = Math.abs(Math.sin(elapsed * 5.2)) * 0.65;
        this.robot.group.rotation.y = elapsed * 2.4;
        this.fireworkTimer -= dt;
        if (this.fireworkTimer <= 0) {
          this.fireworkTimer = 0.55;
          const colors = [0xf472b6, 0xfacc15, 0x38bdf8, 0x34d399];
          const col = colors[Math.floor(Math.random() * colors.length)];
          this.spawnParticles(
            this.pos.x + (Math.random() - 0.5) * 4,
            2.6 + Math.random() * 1.2,
            -this.pos.y + (Math.random() - 0.5) * 4,
            col,
            16
          );
        }
      }
    }

    this.updateParticles(dt);
    this.updatePopups(dt);
    this.updateCamera(dt, elapsed);
    if (!(this.runnerMode && this.playable)) {
      this.controls.update();
    }
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private updatePlayerMovement(dt: number, elapsed: number): void {
    let ix = this.virtualInput.x;
    let iy = this.virtualInput.y;

    if (this.keysPressed.has('KeyA') || this.keysPressed.has('ArrowLeft')) ix -= 1;
    if (this.keysPressed.has('KeyD') || this.keysPressed.has('ArrowRight')) ix += 1;
    if (this.keysPressed.has('KeyW') || this.keysPressed.has('ArrowUp')) iy += 1;
    if (this.keysPressed.has('KeyS') || this.keysPressed.has('ArrowDown')) iy -= 1;

    if (ix !== 0 || iy !== 0) {
      this.clickMoveTarget = null;
      this.moveMarker.visible = false;
    } else if (this.clickMoveTarget) {
      const dx = this.clickMoveTarget.x - this.pos.x;
      const dy = this.clickMoveTarget.y - this.pos.y;
      const d = Math.hypot(dx, dy);
      if (d < 0.22) {
        this.clickMoveTarget = null;
        this.moveMarker.visible = false;
      } else {
        ix = dx / d;
        iy = dy / d;
      }
    }

    _moveVec.set(ix, 0, iy);
    if (_moveVec.lengthSq() > 1) _moveVec.normalize();

    if (this.turboTimer > 0) this.turboTimer = Math.max(0, this.turboTimer - dt);
    if (this.dashTimer > 0) this.dashTimer = Math.max(0, this.dashTimer - dt);
    if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt);

    if (this.magnetTimer > 0) {
      this.magnetTimer = Math.max(0, this.magnetTimer - dt);
      this.robot.magnetAura.visible = true;
      this.robot.magnetAura.rotation.z = elapsed * 3;
    } else {
      this.robot.magnetAura.visible = false;
    }

    let maxSpeed = 6.6;
    if (this.turboTimer > 0) maxSpeed = 10.2;
    if (this.dashTimer > 0) maxSpeed = 12.8;

    let targetVx = _moveVec.x * maxSpeed;
    let targetVy = _moveVec.z * maxSpeed;

    // If player triggers Dash while stationary, boost toward facing direction
    if (this.dashTimer > 0 && _moveVec.lengthSq() < 0.01) {
      const yaw = this.robot.group.rotation.y;
      targetVx = Math.sin(yaw) * maxSpeed;
      targetVy = -Math.cos(yaw) * maxSpeed;
    }

    this.vel.x = THREE.MathUtils.damp(this.vel.x, targetVx, 12, dt);
    this.vel.y = THREE.MathUtils.damp(this.vel.y, targetVy, 12, dt);

    this.pos.x = THREE.MathUtils.clamp(this.pos.x + this.vel.x * dt, -8.8, 8.8);
    this.pos.y = THREE.MathUtils.clamp(this.pos.y + this.vel.y * dt, -8.8, 8.8);

    // Solid obstacle push-out (jump over low obstacles if posY >= 0.72)
    for (const ob of this.obstacles) {
      if (!ob.tall && this.posY >= 0.72) continue;
      const dx = this.pos.x - ob.x;
      const dy = this.pos.y - ob.y;
      const minGap = 0.85;
      if (Math.abs(dx) < minGap && Math.abs(dy) < minGap) {
        const pushX = minGap - Math.abs(dx);
        const pushY = minGap - Math.abs(dy);
        if (pushX < pushY) {
          this.pos.x += dx >= 0 ? pushX : -pushX;
          this.vel.x = 0;
        } else {
          this.pos.y += dy >= 0 ? pushY : -pushY;
          this.vel.y = 0;
        }
      }
    }

    if (!this.isGrounded) {
      this.velY -= 20.5 * dt;
      this.posY += this.velY * dt;
      if (this.posY <= 0) {
        this.posY = 0;
        this.velY = 0;
        this.isGrounded = true;
        this.squashScale = 0.8;
      }
    }

    this.squashScale = THREE.MathUtils.damp(this.squashScale, 1, 14, dt);
    this.robot.group.scale.set(
      1 / Math.sqrt(this.squashScale),
      this.squashScale,
      1 / Math.sqrt(this.squashScale)
    );

    const speed = Math.hypot(this.vel.x, this.vel.y);
    this.robot.group.position.set(this.pos.x, this.posY, -this.pos.y);

    // Live ground tile highlight + live (x, y) badge floating above RoboCartes
    const rx = Math.round(this.pos.x);
    const ry = Math.round(this.pos.y);
    this.currentTile.position.set(rx, 0.018, -ry);
    this.robotCoordSprite.position.set(this.pos.x, this.posY + 2.25, -this.pos.y);
    const coordStr = `(${rx}, ${ry})`;
    if (coordStr !== this.lastCoordLabel) {
      this.lastCoordLabel = coordStr;
      updateFloatingLabelSprite(this.robotCoordSprite, coordStr, '#0f172a', '#34d399', '#6ee7b7');
    }

    // Keep contact shadow anchored on floor and scaled by jump height
    this.robot.shadowPlane.position.y = 0.02 - this.posY;
    const shadowScale = Math.max(0.45, 1 - this.posY * 0.18);
    this.robot.shadowPlane.scale.setScalar(shadowScale);
    (this.robot.shadowPlane.material as THREE.MeshBasicMaterial).opacity = Math.max(
      0.18,
      0.62 - this.posY * 0.14
    );

    // Compass points toward Permata B or next unvisited beacon
    let compassGoal: GridPoint | null = this.hasGemTarget ? this.targetB : null;
    if (!compassGoal) {
      const nextBeacon = this.beacons.find((b) => !b.visited);
      if (nextBeacon) compassGoal = { x: nextBeacon.x, y: nextBeacon.y };
    }
    if (compassGoal) {
      this.robot.compassGroup.visible = true;
      this.robot.compassGroup.position.y = 0.045 - this.posY;
      const angleToGoal = Math.atan2(compassGoal.x - this.pos.x, -(compassGoal.y - this.pos.y));
      this.robot.compassGroup.rotation.y = angleToGoal - this.robot.group.rotation.y;
    } else {
      this.robot.compassGroup.visible = false;
    }

    if (speed > 0.25) {
      const targetAngle = Math.atan2(this.vel.x, -this.vel.y);
      const currentAngle = this.robot.group.rotation.y;
      let diff = targetAngle - currentAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.robot.group.rotation.y += diff * Math.min(1, dt * 13);

      this.robot.leftWheel.rotation.x += speed * dt * 2.5;
      this.robot.rightWheel.rotation.x += speed * dt * 2.5;
      this.robot.bodyTiltGroup.rotation.x = THREE.MathUtils.damp(
        this.robot.bodyTiltGroup.rotation.x,
        this.turboTimer > 0 || this.dashTimer > 0 ? 0.3 : 0.16,
        10,
        dt
      );
      const boostScale = this.turboTimer > 0 || this.dashTimer > 0 ? 1.75 : 1;
      this.robot.thrusterLeft.scale.setScalar(boostScale + Math.sin(elapsed * 30) * 0.25);
      this.robot.thrusterRight.scale.setScalar(boostScale + Math.cos(elapsed * 30) * 0.25);
    } else {
      this.robot.bodyTiltGroup.rotation.x = THREE.MathUtils.damp(
        this.robot.bodyTiltGroup.rotation.x,
        0,
        10,
        dt
      );
      this.robot.thrusterLeft.scale.setScalar(0.55);
      this.robot.thrusterRight.scale.setScalar(0.55);
    }

    if (this.invulnTimer > 0) {
      this.invulnTimer -= dt;
      this.robot.bodyTiltGroup.visible = Math.floor(elapsed * 18) % 2 === 0;
    } else {
      this.robot.bodyTiltGroup.visible = true;
    }

    this.robot.coreMesh.rotation.y = elapsed * 2.5;
    this.emitTelemetry(false);
  }

  private updateWorldInteractables(dt: number, elapsed: number): void {
    // 1. Collectibles (Star +25, Crystal +75, Ring +40, Battery, Magnet)
    for (const item of this.collectibles) {
      if (item.collected) continue;
      item.mesh.children[0].rotation.y = elapsed * 2.8;
      item.mesh.children[0].position.y = Math.sin(elapsed * 3.6 + item.x) * 0.1;

      if (
        this.magnetTimer > 0 &&
        (item.type === 'star' || item.type === 'crystal')
      ) {
        const dx = this.pos.x - item.x;
        const dy = this.pos.y - item.y;
        const d = Math.hypot(dx, dy);
        if (d < 4.8 && d > 0.1) {
          item.x += (dx / d) * dt * 6.8;
          item.y += (dy / d) * dt * 6.8;
          item.mesh.position.set(item.x, 0, -item.y);
        }
      }

      const d = Math.hypot(this.pos.x - item.x, this.pos.y - item.y);
      const heightOk = !item.aerial || this.posY >= 0.45 || this.magnetTimer > 0;
      if (d < 0.88 && heightOk) {
        item.collected = true;
        item.mesh.visible = false;

        let pts = 25;
        let particleCol = 0xfacc15;
        let popupLabel = '+25 ⭐';
        let popupBg = '#713f12';
        let popupBorder = '#facc15';

        if (item.type === 'crystal') {
          pts = 75;
          particleCol = 0xa855f7;
          popupLabel = '+75 💎';
          popupBg = '#4c1d95';
          popupBorder = '#c084fc';
          soundEngine.playPowerup();
        } else if (item.type === 'ring') {
          pts = 40;
          particleCol = 0xf59e0b;
          popupLabel = '+40 ⭕';
          popupBg = '#78350f';
          popupBorder = '#fbbf24';
          soundEngine.playBeacon();
        } else if (item.type === 'battery') {
          pts = 40;
          particleCol = 0x10b981;
          popupLabel = '+1 🔋';
          popupBg = '#064e3b';
          popupBorder = '#34d399';
          soundEngine.playPowerup();
        } else if (item.type === 'magnet') {
          pts = 30;
          particleCol = 0x22d3ee;
          popupLabel = 'MAGNET 🧲';
          popupBg = '#164e63';
          popupBorder = '#22d3ee';
          this.magnetTimer = 6.0;
          soundEngine.playPowerup();
        } else {
          soundEngine.playOrbCollect();
        }

        this.spawnParticles(item.x, item.aerial ? 1.6 : 0.65, -item.y, particleCol, 14);
        this.spawnPopup(
          popupLabel,
          item.x,
          item.aerial ? 2.2 : 1.5,
          -item.y,
          popupBg,
          popupBorder
        );
        const remaining = this.collectibles.filter((o) => !o.collected).length;
        this.callbacks.onCollectiblePicked?.(item.type, pts, remaining);
        this.emitTelemetry(true);
      }
    }

    // 2. Boost Pads
    for (const bp of this.boostPads) {
      if (bp.cooldown > 0) bp.cooldown -= dt;
      const d = Math.hypot(this.pos.x - bp.x, this.pos.y - bp.y);
      if (d < 0.72 && bp.cooldown <= 0) {
        bp.cooldown = 1.8;
        this.turboTimer = 2.8;
        soundEngine.playBoost();
        this.spawnParticles(bp.x, 0.3, -bp.y, 0x38bdf8, 12);
        this.spawnPopup('TURBO ⚡', bp.x, 1.5, -bp.y, '#075985', '#38bdf8');
      }
    }

    // 3. Spring Jump Pads
    for (const sp of this.springPads) {
      if (sp.cooldown > 0) sp.cooldown -= dt;
      const d = Math.hypot(this.pos.x - sp.x, this.pos.y - sp.y);
      if (d < 0.72 && sp.cooldown <= 0) {
        sp.cooldown = 0.8;
        this.velY = 11.4;
        this.isGrounded = false;
        this.squashScale = 1.3;
        soundEngine.playJump();
        this.spawnParticles(sp.x, 0.4, -sp.y, 0x34d399, 14);
        this.spawnPopup('LOMPATAN TINGGI!', sp.x, 1.6, -sp.y, '#065f46', '#34d399');
      }
    }

    // 4. Aktiviti 1 Checkpoints (trigger question on touch; markBeaconCompleted locks emerald)
    for (const b of this.beacons) {
      b.handles.orb.rotation.y = elapsed * 2.5;
      b.handles.orb.position.y = 1.5 + Math.sin(elapsed * 3.5 + b.x) * 0.1;
      if (!b.visited) {
        const d = Math.hypot(this.pos.x - b.x, this.pos.y - b.y);
        if (d < 0.95) {
          this.clickMoveTarget = null;
          this.moveMarker.visible = false;
          this.callbacks.onBeaconReached?.(b.id);
        }
      }
    }

    // 5. Hazards
    for (const h of this.hazards) {
      const spd = h.spec.speed ?? 1.5;
      const range = h.spec.patrolRange ?? 0;
      if (h.spec.patrolAxis === 'x' && range > 0) {
        h.currX = h.baseX + Math.sin(elapsed * spd) * range;
      } else if (h.spec.patrolAxis === 'y' && range > 0) {
        h.currY = h.baseY + Math.sin(elapsed * spd) * range;
      }
      h.mesh.position.set(h.currX, Math.sin(elapsed * 4) * 0.05, -h.currY);
      h.mesh.rotation.y = elapsed * 2.2;

      const d = Math.hypot(this.pos.x - h.currX, this.pos.y - h.currY);
      if (d < 0.72 && this.posY < 0.58 && this.invulnTimer <= 0) {
        this.invulnTimer = 1.4;
        const kx = this.pos.x - h.currX;
        const ky = this.pos.y - h.currY;
        const kl = Math.hypot(kx, ky) || 1;
        this.vel.set((kx / kl) * 7, (ky / kl) * 7);
        this.velY = 4.2;
        this.isGrounded = false;
        this.clickMoveTarget = null;
        this.moveMarker.visible = false;
        soundEngine.playWrong();
        this.spawnParticles(this.pos.x, 0.5, -this.pos.y, 0xf43f5e, 14);
        this.spawnPopup('-1 TENAGA!', this.pos.x, 1.6, -this.pos.y, '#881337', '#fb7185');
        this.callbacks.onHazardHit?.();
      }
    }

    // 6. Gem Shrine proximity
    if (this.hasGemTarget) {
      const distToGem = Math.hypot(this.pos.x - this.targetB.x, this.pos.y - this.targetB.y);
      if (this.gemLocked && distToGem < 1.35 && !this.nearGemTriggered) {
        this.nearGemTriggered = true;
        soundEngine.playShieldUnlock();
        this.callbacks.onGemReached?.();
      } else if (distToGem >= 1.8) {
        this.nearGemTriggered = false;
      }
    }
  }

  private updateRunnerWorld(dt: number, elapsed: number): void {
    if (this.runnerPaused) {
      this.robot.coreMesh.rotation.y = elapsed * 2.2;
      for (const arch of this.runnerArches) {
        const crest = arch.children[arch.children.length - 1];
        if (crest) crest.rotation.y = elapsed * 2.5;
      }
      this.emitTelemetry(false);
      return;
    }

    if (this.turboTimer > 0) this.turboTimer = Math.max(0, this.turboTimer - dt);
    if (this.dashTimer > 0) this.dashTimer = Math.max(0, this.dashTimer - dt);
    if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    if (this.slideTimer > 0) this.slideTimer = Math.max(0, this.slideTimer - dt);

    if (this.magnetTimer > 0) {
      this.magnetTimer = Math.max(0, this.magnetTimer - dt);
      this.robot.magnetAura.visible = true;
      this.robot.magnetAura.rotation.z = elapsed * 3.5;
    } else {
      this.robot.magnetAura.visible = false;
    }

    // Relaxed, student-friendly Subway Surfers pace
    const baseSpeed = 6.2 + Math.min(2.3, this.runnerMissionIdx * 0.23);
    let forwardSpeed = baseSpeed;
    if (this.runnerQuestionOpen) forwardSpeed = baseSpeed * 0.52;
    else if (this.turboTimer > 0 || this.dashTimer > 0) forwardSpeed = baseSpeed * 1.32;

    const stepZ = forwardSpeed * dt;
    this.runnerZ -= stepZ;
    this.runnerTotalDist += stepZ;
    this.runnerMissionDist = Math.min(RUNNER_MISSION_TARGET, this.runnerMissionDist + stepZ);

    // Smooth lane switching with crisp roll tilt
    const targetX = RUNNER_LANES[this.runnerLane + 1];
    const prevX = this.pos.x;
    this.pos.x = THREE.MathUtils.damp(this.pos.x, targetX, 15, dt);
    const lateralVel = (this.pos.x - prevX) / Math.max(dt, 0.001);

    // Jump & gravity (relaxed float time)
    if (!this.isGrounded) {
      this.velY -= 20.5 * dt;
      this.posY += this.velY * dt;
      if (this.posY <= 0) {
        this.posY = 0;
        this.velY = 0;
        this.isGrounded = true;
        this.squashScale = 0.82;
      }
    }

    const runBounce =
      this.isGrounded && this.slideTimer <= 0 ? Math.abs(Math.sin(elapsed * 11)) * 0.11 : 0;
    const targetSquash = this.slideTimer > 0 ? 0.52 : 1;
    this.squashScale = THREE.MathUtils.damp(this.squashScale, targetSquash, 16, dt);
    this.robot.group.scale.set(
      this.slideTimer > 0 ? 1.15 : 1 / Math.sqrt(this.squashScale),
      this.squashScale,
      this.slideTimer > 0 ? 1.15 : 1 / Math.sqrt(this.squashScale)
    );
    this.robot.group.position.set(this.pos.x, this.posY + runBounce, this.runnerZ);
    this.robot.group.rotation.y = Math.PI;
    this.robot.bodyTiltGroup.rotation.x = THREE.MathUtils.damp(
      this.robot.bodyTiltGroup.rotation.x,
      this.slideTimer > 0 ? -0.45 : this.turboTimer > 0 || this.dashTimer > 0 ? 0.34 : 0.22,
      12,
      dt
    );
    this.robot.bodyTiltGroup.rotation.y =
      this.isGrounded && this.slideTimer <= 0 ? Math.sin(elapsed * 11) * 0.06 : 0;
    this.robot.bodyTiltGroup.rotation.z = THREE.MathUtils.damp(
      this.robot.bodyTiltGroup.rotation.z,
      THREE.MathUtils.clamp(lateralVel * 0.035, -0.32, 0.32),
      14,
      dt
    );

    this.robot.leftWheel.rotation.x += forwardSpeed * dt * 2.4;
    this.robot.rightWheel.rotation.x += forwardSpeed * dt * 2.4;
    this.robot.coreMesh.rotation.y = elapsed * 2.8;
    const boostScale = this.turboTimer > 0 || this.dashTimer > 0 ? 1.95 : 1.25;
    this.robot.thrusterLeft.scale.setScalar(boostScale + Math.sin(elapsed * 32) * 0.25);
    this.robot.thrusterRight.scale.setScalar(boostScale + Math.cos(elapsed * 32) * 0.25);

    if (this.invulnTimer > 0) {
      this.invulnTimer -= dt;
      this.robot.bodyTiltGroup.visible = Math.floor(elapsed * 18) % 2 === 0;
    } else {
      this.robot.bodyTiltGroup.visible = true;
    }

    // Contact shadow anchored to floor
    this.robot.shadowPlane.position.y = 0.02 - (this.posY + runBounce);
    const shadowScale = Math.max(0.45, 1 - (this.posY + runBounce) * 0.16);
    this.robot.shadowPlane.scale.setScalar(shadowScale);

    // Live (x, y) Cartesian coordinate label floating above RoboCartes
    const cartX = this.runnerLane * 2;
    const cartY = Math.floor(this.runnerTotalDist);
    this.robotCoordSprite.position.set(this.pos.x, this.posY + runBounce + 2.05, this.runnerZ);
    const coordStr = `(${cartX}, ${cartY})`;
    if (coordStr !== this.lastCoordLabel) {
      this.lastCoordLabel = coordStr;
      updateFloatingLabelSprite(this.robotCoordSprite, coordStr, '#0f172a', '#34d399', '#6ee7b7');
    }

    // Recycle endless 3D track segments
    for (const seg of this.runnerTrackSegments) {
      if (seg.position.z > this.runnerZ + RUNNER_SEGMENT_LEN) {
        seg.position.z -= this.runnerTrackSegments.length * RUNNER_SEGMENT_LEN;
      }
    }

    // Spawn Gerbang Permata arch right before question trigger
    if (
      !this.runnerArchSpawnedForMission &&
      this.runnerMissionDist >= RUNNER_MISSION_TARGET - 16
    ) {
      this.runnerArchSpawnedForMission = true;
      const arch = createRunnerArchModel();
      arch.position.set(0, 0, this.runnerZ - 16);
      this.runnerGroup.add(arch);
      this.runnerArches.push(arch);
    }

    // Pause game cleanly at Checkpoint Arch and open centered Question Modal
    if (
      !this.runnerQuestionFiredForMission &&
      this.runnerMissionDist >= RUNNER_MISSION_TARGET
    ) {
      this.runnerQuestionFiredForMission = true;
      this.runnerQuestionOpen = true;
      this.runnerPaused = true;
      this.setRunnerQuestionActive(true);
      soundEngine.playShieldUnlock();
      this.callbacks.onGemReached?.();
      this.emitTelemetry(true);
    }

    // Procedural chunk spawner ahead of the runner (relaxed spacing)
    while (this.runnerNextSpawnZ > this.runnerZ - 64) {
      this.spawnRunnerChunk(this.runnerNextSpawnZ);
      this.runnerNextSpawnZ -= 15.0;
    }

    // Update & check collisions with runner collectibles
    for (let i = this.runnerCollectibles.length - 1; i >= 0; i--) {
      const c = this.runnerCollectibles[i];
      if (c.z > this.runnerZ + 12) {
        this.runnerGroup.remove(c.mesh);
        this.runnerCollectibles.splice(i, 1);
        continue;
      }
      if (c.collected) continue;

      c.mesh.children[0].rotation.y = elapsed * 3.0;
      c.mesh.children[0].position.y = Math.sin(elapsed * 4 + c.z) * 0.08;

      if (this.magnetTimer > 0 && (c.type === 'star' || c.type === 'crystal')) {
        const dz = this.runnerZ - c.z;
        const dx = this.pos.x - c.x;
        const d = Math.hypot(dx, dz);
        if (d < 8.5 && d > 0.1) {
          c.x += (dx / d) * dt * 15;
          c.z += (dz / d) * dt * 15;
          c.mesh.position.set(c.x, 0, c.z);
        }
      }

      const d = Math.hypot(this.pos.x - c.x, this.runnerZ - c.z);
      const heightOk = !c.aerial || this.posY >= 0.45 || this.magnetTimer > 0;
      if (d < 1.1 && heightOk) {
        c.collected = true;
        c.mesh.visible = false;

        let pts = 25;
        let particleCol = 0xfacc15;
        let popupLabel = '+25 ⭐';
        let popupBg = '#713f12';
        let popupBorder = '#facc15';

        if (c.type === 'crystal') {
          pts = 75;
          particleCol = 0xa855f7;
          popupLabel = '+75 💎';
          popupBg = '#4c1d95';
          popupBorder = '#c084fc';
          soundEngine.playPowerup();
        } else if (c.type === 'battery') {
          pts = 40;
          particleCol = 0x10b981;
          popupLabel = '+1 🔋';
          popupBg = '#064e3b';
          popupBorder = '#34d399';
          soundEngine.playPowerup();
        } else if (c.type === 'magnet') {
          pts = 30;
          particleCol = 0x22d3ee;
          popupLabel = 'MAGNET 🧲';
          popupBg = '#164e63';
          popupBorder = '#22d3ee';
          this.magnetTimer = 7.0;
          soundEngine.playPowerup();
        } else {
          soundEngine.playOrbCollect();
        }

        this.spawnParticles(c.x, c.aerial ? 1.6 : 0.7, c.z, particleCol, 10);
        this.spawnPopup(
          popupLabel,
          c.x,
          c.aerial ? 2.2 : 1.5,
          c.z,
          popupBg,
          popupBorder
        );
        this.callbacks.onCollectiblePicked?.(c.type, pts, 1);
      }
    }

    // Update & check boost pads
    for (let i = this.runnerPads.length - 1; i >= 0; i--) {
      const p = this.runnerPads[i];
      if (p.z > this.runnerZ + 12) {
        this.runnerGroup.remove(p.mesh);
        this.runnerPads.splice(i, 1);
        continue;
      }
      if (!p.triggered && p.lane === this.runnerLane && Math.abs(this.runnerZ - p.z) < 1.0 && this.posY < 0.5) {
        p.triggered = true;
        this.turboTimer = 2.6;
        soundEngine.playBoost();
        this.spawnParticles(this.pos.x, 0.35, this.runnerZ, 0x38bdf8, 12);
        this.spawnPopup('TURBO ⚡', this.pos.x, 1.8, this.runnerZ, '#075985', '#38bdf8');
      }
    }

    // Update & check obstacle collisions
    for (let i = this.runnerObstacles.length - 1; i >= 0; i--) {
      const ob = this.runnerObstacles[i];
      if (ob.z > this.runnerZ + 12) {
        this.runnerGroup.remove(ob.mesh);
        this.runnerObstacles.splice(i, 1);
        continue;
      }
      if (ob.hit) continue;

      const laneX = RUNNER_LANES[ob.lane + 1];
      if (Math.abs(this.pos.x - laneX) < 0.95 && Math.abs(this.runnerZ - ob.z) < 0.75) {
        let dodged = false;
        if (ob.kind === 'low' && this.posY >= 0.62) dodged = true;
        else if (ob.kind === 'high' && this.slideTimer > 0 && this.posY < 0.35) dodged = true;

        if (!dodged && this.invulnTimer <= 0 && !this.runnerQuestionOpen) {
          ob.hit = true;
          this.invulnTimer = 1.4;
          this.velY = 4.6;
          this.isGrounded = false;
          soundEngine.playWrong();
          this.spawnParticles(this.pos.x, 0.7, this.runnerZ, 0xf43f5e, 14);
          this.spawnPopup('LANGGAR! -1 🔋', this.pos.x, 1.9, this.runnerZ, '#881337', '#fb7185');
          this.callbacks.onHazardHit?.();
        }
      }
    }

    // Clean passed arches
    for (let i = this.runnerArches.length - 1; i >= 0; i--) {
      const arch = this.runnerArches[i];
      const crest = arch.children[arch.children.length - 1];
      if (crest) crest.rotation.y = elapsed * 2.5;
      if (arch.position.z > this.runnerZ + 16) {
        this.runnerGroup.remove(arch);
        this.runnerArches.splice(i, 1);
      }
    }

    // Dynamic speed FOV widening
    const targetFov = this.turboTimer > 0 || this.dashTimer > 0 ? 57 : 50;
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
      this.camera.updateProjectionMatrix();
    }

    this.emitTelemetry(false);
  }

  private spawnRunnerChunk(zPos: number): void {
    const lanes: (-1 | 0 | 1)[] = [-1, 0, 1];
    const safeLane = lanes[Math.floor(Math.random() * 3)];

    // During question pop-up or near question arch, spawn only stars/powerups for smooth cruise
    const safeCruise =
      this.runnerQuestionOpen || this.runnerMissionDist >= RUNNER_MISSION_TARGET - 20;

    // 1. Spawn a star or aerial crystal trail in the safe lane
    const coinCount = 3;
    const isAerialArc = !safeCruise && Math.random() < 0.28;
    for (let k = 0; k < coinCount; k++) {
      const cz = zPos - k * 2.2;
      const laneX = RUNNER_LANES[safeLane + 1];
      const type: CollectibleType =
        isAerialArc && k === 1
          ? 'crystal'
          : k === 2 && Math.random() < 0.12
          ? 'magnet'
          : k === 2 && Math.random() < 0.09
          ? 'battery'
          : 'star';
      const aerial = isAerialArc && k === 1;
      const mesh =
        type === 'crystal'
          ? createMegaCrystalModel(aerial)
          : type === 'magnet'
          ? createMagnetPickupModel()
          : type === 'battery'
          ? createBatteryPickupModel()
          : createEnergyOrbModel(aerial);
      mesh.position.set(laneX, 0, cz);
      this.runnerGroup.add(mesh);
      this.runnerCollectibles.push({
        mesh,
        type,
        lane: safeLane,
        x: laneX,
        y: 0,
        z: cz,
        aerial,
        collected: false,
      });
    }

    if (safeCruise) return;

    // Occasional boost pad in safe lane
    if (Math.random() < 0.2) {
      const bp = createBoostPadModel();
      bp.position.set(RUNNER_LANES[safeLane + 1], 0.02, zPos + 2.2);
      this.runnerGroup.add(bp);
      this.runnerPads.push({ mesh: bp, lane: safeLane, z: zPos + 2.2, triggered: false });
    }

    // 2. Spawn 1 or 2 obstacles on the non-safe lanes (always leaving >= 1 clear lane or jump/slide path)
    const otherLanes = lanes.filter((l) => l !== safeLane);
    const obstacleCount = Math.random() < 0.55 ? 2 : 1;
    for (let i = 0; i < obstacleCount; i++) {
      const ol = otherLanes[i];
      const roll = Math.random();
      const kind: RunnerObstacleKind =
        roll < 0.36 ? 'low' : roll < 0.68 ? 'high' : 'tall';
      const mesh =
        kind === 'low'
          ? createLowRoadblockModel()
          : kind === 'high'
          ? createHighLaserGateModel()
          : createTallBlockModel();
      mesh.position.set(RUNNER_LANES[ol + 1], 0, zPos - 2.2);
      this.runnerGroup.add(mesh);
      this.runnerObstacles.push({
        mesh,
        kind,
        lane: ol,
        z: zPos - 2.2,
        hit: false,
      });
    }
  }

  private emitTelemetry(force: boolean): void {
    const rx = this.runnerMode ? this.runnerLane * 2 : Math.round(this.pos.x);
    const ry = this.runnerMode ? Math.floor(this.runnerTotalDist) : Math.round(this.pos.y);
    const dist = this.runnerMode
      ? Math.max(0, Math.round(RUNNER_MISSION_TARGET - this.runnerMissionDist))
      : this.hasGemTarget
      ? Math.hypot(this.pos.x - this.targetB.x, this.pos.y - this.targetB.y)
      : 0;
    const nearGem = this.runnerMode
      ? this.runnerQuestionOpen
      : this.hasGemTarget && dist < 1.35;
    const remaining = this.collectibles.filter((o) => !o.collected).length;
    const turboSec = Math.ceil(this.turboTimer);
    const magSec = Math.ceil(this.magnetTimer);
    const dashCd = Number(this.dashCooldown.toFixed(1));
    const missionProg = this.runnerMode
      ? Math.min(100, Math.round((this.runnerMissionDist / RUNNER_MISSION_TARGET) * 100))
      : 0;
    const sliding = this.slideTimer > 0;

    const key = `${this.runnerMode},${this.runnerLane},${rx},${ry},${nearGem},${remaining},${dist.toFixed(
      1
    )},${turboSec},${magSec},${dashCd},${missionProg},${sliding}`;
    if (!force && key === this.lastTelemetryKey) return;
    this.lastTelemetryKey = key;

    this.callbacks.onTelemetry?.({
      robotX: rx,
      robotY: ry,
      distanceToGem: Number(dist.toFixed(1)),
      nearGem,
      collectiblesRemaining: remaining,
      totalCollectibles: this.collectibles.length,
      turboSeconds: turboSec,
      magnetSeconds: magSec,
      dashCooldown: dashCd,
      runnerMode: this.runnerMode,
      runnerLane: this.runnerLane,
      runnerDistance: Math.floor(this.runnerTotalDist),
      missionProgress: missionProg,
      isSliding: sliding,
    });
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.scene.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
        continue;
      }
      p.vel.y -= 9.8 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      const s = 1 - p.life / p.maxLife;
      p.mesh.scale.setScalar(s);
    }
  }

  private updatePopups(dt: number): void {
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.life += dt;
      if (pop.life >= pop.maxLife) {
        this.scene.remove(pop.sprite);
        pop.sprite.material.map?.dispose();
        pop.sprite.material.dispose();
        this.popups.splice(i, 1);
        continue;
      }
      pop.sprite.position.y += dt * 1.35;
      pop.sprite.material.opacity = 1 - Math.pow(pop.life / pop.maxLife, 1.8);
    }
  }

  private updateCamera(dt: number, elapsed: number): void {
    if (this.runnerMode && this.playable) {
      if (this.cameraMode === 'topdown') {
        _camGoal.set(0, 14.5, this.runnerZ + 8.5);
        _lookGoal.set(0, 0.4, this.runnerZ - 4.5);
      } else {
        _camGoal.set(this.pos.x * 0.45, 4.35 + this.posY * 0.35, this.runnerZ + 8.6);
        _lookGoal.set(this.pos.x * 0.35, 1.05 + this.posY * 0.25, this.runnerZ - 6.5);
      }
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camGoal.x, 9, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camGoal.y, 9, dt);
      this.camera.position.z = _camGoal.z;

      this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, _lookGoal.x, 10, dt);
      this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, _lookGoal.y, 10, dt);
      this.controls.target.z = _lookGoal.z;
      this.camera.lookAt(this.controls.target);
      return;
    }

    if (this.userOrbiting && this.cameraMode === 'orbit') return;

    if (this.presetView === 'lobby') {
      _camGoal.set(Math.sin(elapsed * 0.2) * 8 + 4, 8.5, Math.cos(elapsed * 0.2) * 8 + 6);
      _lookGoal.set(0, 0.2, 1.5);
    } else if (this.presetView === 'recap') {
      const midX = (this.startA.x + this.targetB.x) * 0.5;
      const midZ = -(this.startA.y + this.targetB.y) * 0.5;
      _camGoal.set(midX + 3.5, 11.2, midZ + 12.2);
      _lookGoal.set(midX, 0.2, midZ + 1.4);
    } else if (this.presetView === 'victory') {
      _camGoal.set(
        this.pos.x + Math.sin(elapsed * 0.7) * 7,
        6.5,
        -this.pos.y + Math.cos(elapsed * 0.7) * 7
      );
      _lookGoal.set(this.pos.x, 0.9, -this.pos.y);
    } else {
      if (this.cameraMode === 'topdown') {
        _camGoal.set(0, 23, 3.8);
        _lookGoal.set(0, 0, 0.6);
      } else if (this.cameraMode === 'follow' && !this.userOrbiting) {
        _camGoal.set(this.pos.x * 0.65 + 2.2, 11.4, -this.pos.y * 0.65 + 12.6);
        _lookGoal.set(this.pos.x * 0.7, 0.2, -this.pos.y * 0.7 + 0.8);
      } else {
        return;
      }
    }

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camGoal.x, 4.5, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camGoal.y, 4.5, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camGoal.z, 4.5, dt);

    this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, _lookGoal.x, 5.5, dt);
    this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, _lookGoal.y, 5.5, dt);
    this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, _lookGoal.z, 5.5, dt);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('pointerup', this.handlePointerUp);
    dom.removeEventListener('pointermove', this.handlePointerMove);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);
    dom.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.clearWorldSprites();
    this.controls.dispose();
    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
