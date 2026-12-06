import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type {
  AvatarEmoteAction,
  AvatarMood,
  BodyJointPose,
} from '../types';

export interface CharacterConfig {
  id: 'player1' | 'player2';
  primaryColor: number;
  accentColor: number;
  skinColor: number;
  ringColor?: number | null;
}

interface ArticulatedRig {
  root: THREE.Group;
  pelvis: THREE.Group;
  torso: THREE.Group;
  neck: THREE.Group;
  head: THREE.Group;
  leftEye: THREE.Mesh;
  rightEye: THREE.Mesh;
  leftBrow: THREE.Mesh;
  rightBrow: THREE.Mesh;
  mouth: THREE.Mesh;
  leftUpperArm: THREE.Group;
  leftForearm: THREE.Group;
  rightUpperArm: THREE.Group;
  rightForearm: THREE.Group;
  leftThigh: THREE.Group;
  leftCalf: THREE.Group;
  rightThigh: THREE.Group;
  rightCalf: THREE.Group;
  ringMesh: THREE.Mesh;
  auraRing: THREE.Mesh;
  baseX: number;
  facingSign: number; // +1 faces right (+X), -1 faces left (-X)
}

interface BurstParticle {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  life: number;
  maxLife: number;
}

export class ThreeEmotionalInteractionEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private envRT: THREE.WebGLRenderTarget | null = null;
  private pmrem: THREE.PMREMGenerator;

  private player1: ArticulatedRig;
  private player2: ArticulatedRig;
  private stageDisc: THREE.Mesh;
  private particles: BurstParticle[] = [];
  private sharedParticleGeo = new THREE.OctahedronGeometry(0.052, 0);
  private sharedAmbientGeo = new THREE.SphereGeometry(0.036, 10, 10);
  private ambientSpawnAcc = 0;

  private activeAction: AvatarEmoteAction = 'idle';
  private actionTimer = 0;
  private actionDuration = 2.6;
  private p1Mood: AvatarMood = 'happy';
  private p2Mood: AvatarMood = 'happy';
  private isSoftwareGl = false;
  private ultraHdEnabled = true;
  private manualOverrideEnabled = false;
  private manualTarget: 'p1' | 'p2' | 'both' = 'p1';
  private p1ManualPose: BodyJointPose = {
    headYaw: 0,
    headPitch: 0,
    leftArmRaise: 0.15,
    rightArmRaise: 0.15,
    leftElbowBend: 0.25,
    rightElbowBend: 0.25,
    torsoLean: 0,
    legStance: 0.08,
  };
  private p2ManualPose: BodyJointPose = {
    headYaw: 0,
    headPitch: 0,
    leftArmRaise: 0.15,
    rightArmRaise: 0.15,
    leftElbowBend: 0.25,
    rightElbowBend: 0.25,
    torsoLean: 0,
    legStance: 0.08,
  };
  private isMusicDancing = false;
  private musicBpm = 115;

  private clock = new THREE.Clock();
  private rafId: number | null = null;
  private resizeObserver: ResizeObserver;
  private disposed = false;

  private static readonly MOOD_FX: Record<
    AvatarMood,
    { color: number; browTilt: number; mouthScaleY: number; mouthFlip: number }
  > = {
    happy: { color: 0x10b981, browTilt: 0.08, mouthScaleY: 1.05, mouthFlip: Math.PI },
    love: { color: 0xf43f5e, browTilt: 0.2, mouthScaleY: 1.3, mouthFlip: Math.PI },
    excited: { color: 0xfbbf24, browTilt: 0.28, mouthScaleY: 1.55, mouthFlip: Math.PI },
    cool: { color: 0x38bdf8, browTilt: 0.03, mouthScaleY: 0.65, mouthFlip: Math.PI },
    fiery: { color: 0xf97316, browTilt: -0.38, mouthScaleY: 0.95, mouthFlip: 0 },
  };

  constructor(
    container: HTMLElement,
    p1Config: CharacterConfig,
    p2Config: CharacterConfig
  ) {
    this.container = container;
    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);

    // Detect software GL cleanly via renderer context string
    const probeCanvas = document.createElement('canvas');
    const probeGl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    let isSoftwareGl = false;
    if (probeGl) {
      const dbg = probeGl.getExtension('WEBGL_debug_renderer_info');
      const rendererStr = dbg
        ? String(probeGl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '')
        : String(probeGl.getParameter(probeGl.RENDERER) || '');
      isSoftwareGl = /SwiftShader|llvmpipe|Software|Mesa/i.test(rendererStr);
    }

    this.isSoftwareGl = isSoftwareGl;
    this.renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1 : 2.5)
    );
    this.renderer.setSize(width, height);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.14;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0f172a);
    this.scene.fog = new THREE.Fog(0x0f172a, 11, 24);

    // Environment reflection map for metallic rings & satin avatar finish
    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRT = this.pmrem.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envRT.texture;
    roomEnv.dispose();

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 60);
    this.camera.position.set(0, 2.35, 6.2);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.target.set(0, 1.32, 0);
    this.controls.minDistance = 3.2;
    this.controls.maxDistance = 10.5;
    this.controls.maxPolarAngle = Math.PI * 0.49;

    // 3-point warm key + cool skylight lighting
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x0f172a, 0.9);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1e0, 2.2);
    keyLight.position.set(4.5, 7.2, 4.8);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 20;
    keyLight.shadow.camera.left = -4.5;
    keyLight.shadow.camera.right = 4.5;
    keyLight.shadow.camera.top = 4.5;
    keyLight.shadow.camera.bottom = -4.5;
    keyLight.shadow.bias = -0.0005;
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x34d399, 1.15);
    rimLight.position.set(-4.5, 4.0, -3.5);
    this.scene.add(rimLight);

    // Ground stage platform (radial grid + glowing bevel ring)
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.78,
      metalness: 0.15,
    });
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 9, 0.2, 48), floorMat);
    floor.position.y = -0.1;
    floor.receiveShadow = true;
    this.scene.add(floor);

    this.stageDisc = new THREE.Mesh(
      new THREE.TorusGeometry(2.65, 0.04, 16, 72),
      new THREE.MeshStandardMaterial({
        color: 0x10b981,
        emissive: 0x059669,
        emissiveIntensity: 0.65,
        roughness: 0.25,
        metalness: 0.7,
      })
    );
    this.stageDisc.rotation.x = Math.PI / 2;
    this.stageDisc.position.y = 0.02;
    this.scene.add(this.stageDisc);

    // Subtle polar grid on stage
    const polarGrid = new THREE.PolarGridHelper(2.6, 8, 4, 48, 0x334155, 0x1e293b);
    polarGrid.position.y = 0.01;
    this.scene.add(polarGrid);

    this.player1 = this.buildArticulatedAvatar(p1Config, -1.05, 1);
    this.player2 = this.buildArticulatedAvatar(p2Config, 1.05, -1);
    this.scene.add(this.player1.root);
    this.scene.add(this.player2.root);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    this.animate();
  }

  private buildArticulatedAvatar(
    config: CharacterConfig,
    baseX: number,
    facingSign: number
  ): ArticulatedRig {
    const root = new THREE.Group();
    root.position.set(baseX, 0, 0);
    root.rotation.y = facingSign > 0 ? Math.PI * 0.42 : -Math.PI * 0.42;

    const suitMat = new THREE.MeshStandardMaterial({
      color: config.primaryColor,
      roughness: 0.42,
      metalness: 0.18,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: config.accentColor,
      roughness: 0.35,
      metalness: 0.35,
    });
    const skinMat = new THREE.MeshStandardMaterial({
      color: config.skinColor,
      roughness: 0.55,
      metalness: 0.04,
    });
    const darkMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.4,
      metalness: 0.2,
    });

    const pelvis = new THREE.Group();
    pelvis.position.set(0, 0.92, 0);
    root.add(pelvis);

    const pelvisMesh = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.18, 0.12, 8, 16),
      darkMat
    );
    pelvisMesh.rotation.z = Math.PI / 2;
    pelvisMesh.castShadow = true;
    pelvis.add(pelvisMesh);

    const torso = new THREE.Group();
    torso.position.set(0, 0.08, 0);
    pelvis.add(torso);

    const chestMesh = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.23, 0.34, 10, 18),
      suitMat
    );
    chestMesh.position.y = 0.28;
    chestMesh.castShadow = true;
    torso.add(chestMesh);

    const badgeMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.075, 0.04, 16),
      accentMat
    );
    badgeMesh.rotation.x = Math.PI / 2;
    badgeMesh.position.set(0, 0.34, 0.22);
    torso.add(badgeMesh);

    // Neck + Head + Expressive Face
    const neck = new THREE.Group();
    neck.position.set(0, 0.58, 0);
    torso.add(neck);

    const neckMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.085, 0.12, 12),
      skinMat
    );
    neckMesh.position.y = 0.04;
    neck.add(neckMesh);

    const head = new THREE.Group();
    head.position.set(0, 0.12, 0);
    neck.add(head);

    const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.24, 24, 24), skinMat);
    headMesh.position.y = 0.21;
    headMesh.castShadow = true;
    head.add(headMesh);

    // Styled hair crown
    const hairMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.252, 22, 18, 0, Math.PI * 2, 0, Math.PI * 0.54),
      darkMat
    );
    hairMesh.position.y = 0.23;
    hairMesh.rotation.x = -0.18;
    hairMesh.castShadow = true;
    head.add(hairMesh);

    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15 });
    const leftEye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 12), eyeMat);
    leftEye.position.set(-0.085, 0.22, 0.215);
    const rightEye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 12), eyeMat);
    rightEye.position.set(0.085, 0.22, 0.215);
    head.add(leftEye, rightEye);

    const browMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 });
    const leftBrow = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.018, 0.02), browMat);
    leftBrow.position.set(-0.085, 0.275, 0.215);
    const rightBrow = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.018, 0.02), browMat);
    rightBrow.position.set(0.085, 0.275, 0.215);
    head.add(leftBrow, rightBrow);

    const mouth = new THREE.Mesh(
      new THREE.TorusGeometry(0.042, 0.011, 8, 16, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.35 })
    );
    mouth.position.set(0, 0.135, 0.22);
    mouth.rotation.z = Math.PI;
    head.add(mouth);

    // Arms (Upper + Forearm + Hand)
    const buildArm = (side: -1 | 1) => {
      const upper = new THREE.Group();
      upper.position.set(side * 0.29, 0.48, 0);
      torso.add(upper);

      const shoulderBall = new THREE.Mesh(new THREE.SphereGeometry(0.08, 14, 14), accentMat);
      upper.add(shoulderBall);

      const upperMesh = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.062, 0.24, 8, 12),
        suitMat
      );
      upperMesh.position.y = -0.17;
      upperMesh.castShadow = true;
      upper.add(upperMesh);

      const forearm = new THREE.Group();
      forearm.position.set(0, -0.34, 0);
      upper.add(forearm);

      const forearmMesh = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.052, 0.22, 8, 12),
        skinMat
      );
      forearmMesh.position.y = -0.15;
      forearmMesh.castShadow = true;
      forearm.add(forearmMesh);

      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.064, 12, 12), skinMat);
      hand.position.y = -0.3;
      forearm.add(hand);

      return { upper, forearm };
    };

    const leftArm = buildArm(-1);
    const rightArm = buildArm(1);

    // Equipped luxury ring on right hand
    const ringMesh = new THREE.Mesh(
      new THREE.TorusGeometry(0.055, 0.015, 10, 20),
      new THREE.MeshStandardMaterial({
        color: config.ringColor || 0xfbbf24,
        emissive: config.ringColor || 0xd97706,
        emissiveIntensity: config.ringColor ? 0.7 : 0.0,
        metalness: 0.9,
        roughness: 0.15,
      })
    );
    ringMesh.rotation.x = Math.PI / 2;
    ringMesh.position.y = -0.26;
    ringMesh.visible = Boolean(config.ringColor);
    rightArm.forearm.add(ringMesh);

    // Legs (Thigh + Calf + Boot)
    const buildLeg = (side: -1 | 1) => {
      const thigh = new THREE.Group();
      thigh.position.set(side * 0.125, -0.04, 0);
      pelvis.add(thigh);

      const thighMesh = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.075, 0.3, 8, 12),
        darkMat
      );
      thighMesh.position.y = -0.21;
      thighMesh.castShadow = true;
      thigh.add(thighMesh);

      const calf = new THREE.Group();
      calf.position.set(0, -0.43, 0);
      thigh.add(calf);

      const calfMesh = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.062, 0.28, 8, 12),
        darkMat
      );
      calfMesh.position.y = -0.2;
      calfMesh.castShadow = true;
      calf.add(calfMesh);

      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.24), accentMat);
      boot.position.set(0, -0.4, 0.045);
      boot.castShadow = true;
      calf.add(boot);

      return { thigh, calf };
    };

    const leftLeg = buildLeg(-1);
    const rightLeg = buildLeg(1);

    // Floor aura ring under each avatar (reacts dynamically to AvatarMood)
    const auraRing = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.54, 32),
      new THREE.MeshBasicMaterial({
        color: config.accentColor,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.65,
      })
    );
    auraRing.rotation.x = -Math.PI / 2;
    auraRing.position.y = 0.015;
    root.add(auraRing);

    return {
      root,
      pelvis,
      torso,
      neck,
      head,
      leftEye,
      rightEye,
      leftBrow,
      rightBrow,
      mouth,
      leftUpperArm: leftArm.upper,
      leftForearm: leftArm.forearm,
      rightUpperArm: rightArm.upper,
      rightForearm: rightArm.forearm,
      leftThigh: leftLeg.thigh,
      leftCalf: leftLeg.calf,
      rightThigh: rightLeg.thigh,
      rightCalf: rightLeg.calf,
      ringMesh,
      auraRing,
      baseX,
      facingSign,
    };
  }

  public triggerInteraction(action: AvatarEmoteAction) {
    this.activeAction = action;
    this.actionTimer = 0;
    this.manualOverrideEnabled = false;
    this.actionDuration = action === 'dance' ? 6.0 : 2.8;

    if (action === 'kiss' || action === 'hug') {
      this.spawnBurst(0xf43f5e, 18, new THREE.Vector3(0, 1.55, 0.15));
    } else if (action === 'high_five' || action === 'wave') {
      this.spawnBurst(0xfbbf24, 14, new THREE.Vector3(0, 1.65, 0.1));
    } else if (action === 'spar') {
      this.spawnBurst(0x38bdf8, 20, new THREE.Vector3(0, 1.35, 0));
    } else if (action === 'dance') {
      this.spawnBurst(0x34d399, 16, new THREE.Vector3(0, 1.8, 0));
    }
  }

  public setMoods(p1Mood: AvatarMood, p2Mood: AvatarMood) {
    this.p1Mood = p1Mood;
    this.p2Mood = p2Mood;
    this.spawnMoodAmbientParticle(this.player1, p1Mood, true);
    this.spawnMoodAmbientParticle(this.player2, p2Mood, true);
  }

  public setManualPose(
    enabled: boolean,
    p1Pose: BodyJointPose,
    p2Pose?: BodyJointPose,
    target: 'p1' | 'p2' | 'both' = 'p1'
  ) {
    this.manualOverrideEnabled = enabled;
    this.manualTarget = target;
    this.p1ManualPose = p1Pose;
    if (p2Pose) {
      this.p2ManualPose = p2Pose;
    } else if (target === 'both') {
      this.p2ManualPose = p1Pose;
    }
  }

  public setUltraHdMode(enabled: boolean) {
    this.ultraHdEnabled = enabled;
    const maxDpr = this.isSoftwareGl ? 1 : enabled ? 2.5 : 1.25;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    this.renderer.toneMappingExposure = enabled ? 1.18 : 1.04;
    this.handleResize();
  }

  public triggerGiftBurst(colorHex = 0xfbbf24) {
    this.spawnBurst(colorHex, 24, new THREE.Vector3(0, 1.85, 0.2));
    this.spawnBurst(0xf43f5e, 16, new THREE.Vector3(-0.45, 1.5, 0));
    this.spawnBurst(0x38bdf8, 16, new THREE.Vector3(0.45, 1.5, 0));
  }

  public setMusicSync(isPlaying: boolean, bpm: number) {
    this.isMusicDancing = isPlaying;
    this.musicBpm = Math.max(60, Math.min(180, bpm));
  }

  public updatePlayerRingColor(playerId: 'player1' | 'player2', hexColor: number | null) {
    const rig = playerId === 'player1' ? this.player1 : this.player2;
    rig.ringMesh.visible = Boolean(hexColor);
    if (hexColor && rig.ringMesh.material instanceof THREE.MeshStandardMaterial) {
      rig.ringMesh.material.color.setHex(hexColor);
      rig.ringMesh.material.emissive.setHex(hexColor);
      rig.ringMesh.material.emissiveIntensity = 0.75;
    }
  }

  private spawnBurst(colorHex: number, count: number, origin: THREE.Vector3) {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: colorHex,
        emissive: colorHex,
        emissiveIntensity: 0.75,
        roughness: 0.25,
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(this.sharedParticleGeo, mat);
      mesh.position.copy(origin);
      this.scene.add(mesh);
      const angle = (i / count) * Math.PI * 2;
      const speed = 0.8 + Math.random() * 1.4;
      this.particles.push({
        mesh,
        velocity: new THREE.Vector3(
          Math.cos(angle) * speed,
          1.1 + Math.random() * 1.6,
          Math.sin(angle) * speed
        ),
        life: 0,
        maxLife: 1.1 + Math.random() * 0.6,
      });
    }
  }

  private spawnMoodAmbientParticle(rig: ArticulatedRig, mood: AvatarMood, burst = false) {
    if (this.particles.length > 60) return;
    const fx = ThreeEmotionalInteractionEngine.MOOD_FX[mood];
    const count = burst ? 6 : 1;
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: fx.color,
        emissive: fx.color,
        emissiveIntensity: 0.85,
        roughness: 0.2,
        transparent: true,
        opacity: 0.9,
      });
      const mesh = new THREE.Mesh(this.sharedAmbientGeo, mat);
      const angle = Math.random() * Math.PI * 2;
      const radius = 0.25 + Math.random() * 0.3;
      mesh.position.set(
        rig.root.position.x + Math.cos(angle) * radius,
        burst ? 1.05 + Math.random() * 0.4 : 0.35 + Math.random() * 0.8,
        rig.root.position.z + Math.sin(angle) * radius
      );
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        velocity: new THREE.Vector3(
          (Math.random() - 0.5) * (burst ? 0.9 : 0.25),
          mood === 'fiery' || mood === 'excited' ? 1.55 : 0.95,
          (Math.random() - 0.5) * (burst ? 0.9 : 0.25)
        ),
        life: 0,
        maxLife: burst ? 1.0 : 1.35,
      });
    }
  }

  private applyMoodExpression(rig: ArticulatedRig, mood: AvatarMood, t: number, dt: number) {
    const fx = ThreeEmotionalInteractionEngine.MOOD_FX[mood];
    const blink = Math.sin(t * 2.1) > 0.985 ? 0.15 : 1.0;

    rig.leftEye.scale.y = THREE.MathUtils.damp(rig.leftEye.scale.y, blink, 14, dt);
    rig.rightEye.scale.y = THREE.MathUtils.damp(rig.rightEye.scale.y, blink, 14, dt);
    rig.leftBrow.rotation.z = THREE.MathUtils.damp(rig.leftBrow.rotation.z, fx.browTilt, 10, dt);
    rig.rightBrow.rotation.z = THREE.MathUtils.damp(rig.rightBrow.rotation.z, -fx.browTilt, 10, dt);
    rig.mouth.rotation.z = THREE.MathUtils.damp(rig.mouth.rotation.z, fx.mouthFlip, 10, dt);
    rig.mouth.scale.y = THREE.MathUtils.damp(rig.mouth.scale.y, fx.mouthScaleY, 10, dt);

    const auraMat = rig.auraRing.material;
    if (auraMat instanceof THREE.MeshBasicMaterial) {
      auraMat.color.setHex(fx.color);
      auraMat.opacity = 0.45 + 0.28 * (0.5 + 0.5 * Math.sin(t * 3.4));
    }
    const pulseScale =
      mood === 'excited' || mood === 'fiery'
        ? 1.05 + Math.sin(t * 4.5) * 0.08
        : 1.0 + Math.sin(t * 2.2) * 0.04;
    rig.auraRing.scale.set(pulseScale, pulseScale, 1);
  }

  private updateRigKinematics(
    rig: ArticulatedRig,
    isP1: boolean,
    t: number,
    dt: number
  ) {
    const k = 10;
    const effectiveAction: AvatarEmoteAction =
      this.activeAction === 'idle' && this.isMusicDancing ? 'dance' : this.activeAction;

    // Target joint values
    let rootX = rig.baseX;
    let rootZ = 0;
    let rootRotY = rig.facingSign > 0 ? Math.PI * 0.42 : -Math.PI * 0.42;
    let pelvisY = 0.92 + Math.sin(t * 2.2) * 0.018;
    let torsoX = 0;
    let torsoZ = 0;
    let headY = 0;
    let headX = 0;
    let lArmX = 0.08;
    let lArmZ = -0.14;
    let lElbowX = -0.22;
    let rArmX = 0.08;
    let rArmZ = 0.14;
    let rElbowX = -0.22;
    let lThighX = 0;
    let rThighX = 0;
    let lCalfX = 0;
    let rCalfX = 0;

    if (effectiveAction === 'wave') {
      rootRotY = 0;
      if (isP1) {
        rArmX = -2.45;
        rArmZ = 0.5 + Math.sin(t * 9) * 0.35;
        rElbowX = -0.65;
        headY = 0.15;
      } else {
        lArmX = -2.35;
        lArmZ = -0.5 - Math.sin(t * 9) * 0.35;
        lElbowX = -0.65;
        headY = -0.15;
      }
    } else if (effectiveAction === 'hug') {
      rootX = isP1 ? -0.25 : 0.25;
      rootRotY = isP1 ? Math.PI * 0.5 : -Math.PI * 0.5;
      torsoX = 0.24;
      lArmX = -1.32;
      rArmX = -1.32;
      lArmZ = 0.48;
      rArmZ = -0.48;
      lElbowX = -1.0;
      rElbowX = -1.0;
      headX = isP1 ? -0.1 : 0.1;
      headY = isP1 ? 0.28 : -0.28;
    } else if (effectiveAction === 'kiss') {
      rootX = isP1 ? -0.21 : 0.21;
      rootRotY = isP1 ? Math.PI * 0.5 : -Math.PI * 0.5;
      torsoX = 0.3;
      torsoZ = isP1 ? 0.06 : -0.06;
      headX = -0.14;
      headY = isP1 ? 0.16 : -0.16;
      lArmX = -1.05;
      rArmX = -1.05;
      lArmZ = 0.42;
      rArmZ = -0.42;
      lElbowX = -0.88;
      rElbowX = -0.88;
    } else if (effectiveAction === 'high_five') {
      rootX = isP1 ? -0.46 : 0.46;
      rootRotY = isP1 ? Math.PI * 0.5 : -Math.PI * 0.5;
      const slap = Math.sin(this.actionTimer * 6) > 0.2 ? -2.25 : -1.5;
      if (isP1) {
        rArmX = slap;
        rArmZ = 0.22;
        rElbowX = -0.35;
      } else {
        lArmX = slap;
        lArmZ = -0.22;
        lElbowX = -0.35;
      }
      pelvisY = 0.94 + Math.max(0, Math.sin(this.actionTimer * 6)) * 0.14;
    } else if (effectiveAction === 'spar') {
      rootX = isP1 ? -0.58 + Math.sin(t * 7) * 0.12 : 0.58 - Math.sin(t * 7) * 0.12;
      rootRotY = isP1 ? Math.PI * 0.48 : -Math.PI * 0.48;
      const jab = Math.sin(t * 11 + (isP1 ? 0 : Math.PI));
      torsoX = 0.22;
      lArmX = -1.25 - Math.max(0, jab) * 0.65;
      rArmX = -1.25 - Math.max(0, -jab) * 0.65;
      lElbowX = -1.2 + Math.max(0, jab) * 0.85;
      rElbowX = -1.2 + Math.max(0, -jab) * 0.85;
      lThighX = -0.35;
      rThighX = 0.32;
      lCalfX = 0.45;
      rCalfX = 0.35;
    } else if (effectiveAction === 'dance') {
      const beat = (this.musicBpm / 60) * Math.PI * 2;
      rootRotY = Math.sin(t * beat * 0.25) * 0.35;
      pelvisY = 0.9 + Math.abs(Math.sin(t * beat)) * 0.09;
      torsoZ = Math.sin(t * beat * 0.5) * 0.14;
      lArmX = -1.2 + Math.sin(t * beat) * 0.6;
      rArmX = -1.2 - Math.sin(t * beat) * 0.6;
      lArmZ = -0.35 - Math.cos(t * beat * 0.5) * 0.25;
      rArmZ = 0.35 + Math.cos(t * beat * 0.5) * 0.25;
      lElbowX = -0.75;
      rElbowX = -0.75;
      lThighX = Math.sin(t * beat * 0.5) * 0.28;
      rThighX = -Math.sin(t * beat * 0.5) * 0.28;
      lCalfX = Math.max(0, Math.sin(t * beat)) * 0.35;
      rCalfX = Math.max(0, -Math.sin(t * beat)) * 0.35;
    }

    // Apply dual-player manual body-part control sliders when enabled
    if (this.manualOverrideEnabled && this.activeAction === 'idle') {
      const applyToThisRig =
        this.manualTarget === 'both' ||
        (isP1 && this.manualTarget === 'p1') ||
        (!isP1 && this.manualTarget === 'p2');
      if (applyToThisRig) {
        const activeManual = isP1 ? this.p1ManualPose : this.p2ManualPose;
        rootRotY = isP1 ? Math.PI * 0.36 : -Math.PI * 0.36;
        headY = activeManual.headYaw;
        headX = activeManual.headPitch;
        lArmX = -activeManual.leftArmRaise;
        rArmX = -activeManual.rightArmRaise;
        lElbowX = -activeManual.leftElbowBend;
        rElbowX = -activeManual.rightElbowBend;
        torsoX = activeManual.torsoLean;
        lThighX = -activeManual.legStance;
        rThighX = activeManual.legStance;
      }
    }

    rig.root.position.x = THREE.MathUtils.damp(rig.root.position.x, rootX, k, dt);
    rig.root.position.z = THREE.MathUtils.damp(rig.root.position.z, rootZ, k, dt);
    rig.root.rotation.y = THREE.MathUtils.damp(rig.root.rotation.y, rootRotY, k, dt);

    rig.pelvis.position.y = THREE.MathUtils.damp(rig.pelvis.position.y, pelvisY, k, dt);
    rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, torsoX, k, dt);
    rig.torso.rotation.z = THREE.MathUtils.damp(rig.torso.rotation.z, torsoZ, k, dt);
    rig.head.rotation.y = THREE.MathUtils.damp(rig.head.rotation.y, headY, k, dt);
    rig.head.rotation.x = THREE.MathUtils.damp(rig.head.rotation.x, headX, k, dt);

    rig.leftUpperArm.rotation.x = THREE.MathUtils.damp(rig.leftUpperArm.rotation.x, lArmX, k, dt);
    rig.leftUpperArm.rotation.z = THREE.MathUtils.damp(rig.leftUpperArm.rotation.z, lArmZ, k, dt);
    rig.leftForearm.rotation.x = THREE.MathUtils.damp(rig.leftForearm.rotation.x, lElbowX, k, dt);

    rig.rightUpperArm.rotation.x = THREE.MathUtils.damp(rig.rightUpperArm.rotation.x, rArmX, k, dt);
    rig.rightUpperArm.rotation.z = THREE.MathUtils.damp(rig.rightUpperArm.rotation.z, rArmZ, k, dt);
    rig.rightForearm.rotation.x = THREE.MathUtils.damp(rig.rightForearm.rotation.x, rElbowX, k, dt);

    rig.leftThigh.rotation.x = THREE.MathUtils.damp(rig.leftThigh.rotation.x, lThighX, k, dt);
    rig.rightThigh.rotation.x = THREE.MathUtils.damp(rig.rightThigh.rotation.x, rThighX, k, dt);
    rig.leftCalf.rotation.x = THREE.MathUtils.damp(rig.leftCalf.rotation.x, lCalfX, k, dt);
    rig.rightCalf.rotation.x = THREE.MathUtils.damp(rig.rightCalf.rotation.x, rCalfX, k, dt);

    rig.auraRing.rotation.z += dt * 0.6;
  }

  private animate = () => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.animate);

    const dt = Math.min(this.clock.getDelta(), 0.05);
    const t = this.clock.elapsedTime;

    if (this.activeAction !== 'idle') {
      this.actionTimer += dt;
      if (this.activeAction !== 'dance' && this.actionTimer >= this.actionDuration) {
        this.activeAction = 'idle';
        this.actionTimer = 0;
      }
    }

    this.updateRigKinematics(this.player1, true, t, dt);
    this.updateRigKinematics(this.player2, false, t, dt);
    this.applyMoodExpression(this.player1, this.p1Mood, t, dt);
    this.applyMoodExpression(this.player2, this.p2Mood, t + 0.7, dt);

    // Periodic ambient rising mood orbs
    this.ambientSpawnAcc += dt;
    if (this.ambientSpawnAcc >= 0.36) {
      this.ambientSpawnAcc = 0;
      this.spawnMoodAmbientParticle(this.player1, this.p1Mood, false);
      this.spawnMoodAmbientParticle(this.player2, this.p2Mood, false);
    }

    // Update burst & mood particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.scene.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
        continue;
      }
      if (p.mesh.geometry === this.sharedParticleGeo) {
        p.velocity.y -= 2.4 * dt;
      }
      p.mesh.position.addScaledVector(p.velocity, dt);
      p.mesh.rotation.x += dt * 4;
      p.mesh.rotation.y += dt * 3;
      const mat = p.mesh.material as THREE.MeshStandardMaterial;
      mat.opacity = Math.max(0, 1 - p.life / p.maxLife);
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  };

  private handleResize() {
    if (this.disposed) return;
    const width = Math.max(this.container.clientWidth, 320);
    const height = Math.max(this.container.clientHeight, 320);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  public dispose() {
    this.disposed = true;
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.resizeObserver.disconnect();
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
    this.envRT?.dispose();
    this.pmrem.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
