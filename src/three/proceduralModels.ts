import * as THREE from 'three';
import { Tier } from '../types/game';

export const TIER_COLORS: Record<Tier, number> = {
  gangsa: 0xd97706,
  perak: 0x94a3b8,
  emas: 0xfacc15,
};

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.52)');
  grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.22)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createFloatingLabelSprite(
  text: string,
  bgColor = '#0f172a',
  borderColor = '#38bdf8',
  textColor = '#ffffff',
  scaleWidth = 2.0
): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const r = 24;
  const pad = 8;
  const w = canvas.width - pad * 2;
  const h = canvas.height - pad * 2;
  ctx.beginPath();
  ctx.moveTo(pad + r, pad);
  ctx.lineTo(pad + w - r, pad);
  ctx.quadraticCurveTo(pad + w, pad, pad + w, pad + r);
  ctx.lineTo(pad + w, pad + h - r);
  ctx.quadraticCurveTo(pad + w, pad + h, pad + w - r, pad + h);
  ctx.lineTo(pad + r, pad + h);
  ctx.quadraticCurveTo(pad, pad + h, pad, pad + h - r);
  ctx.lineTo(pad, pad + r);
  ctx.quadraticCurveTo(pad, pad, pad + r, pad);
  ctx.closePath();

  ctx.fillStyle = bgColor;
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = borderColor;
  ctx.stroke();

  ctx.font = '700 34px Fredoka, Plus Jakarta Sans, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = textColor;
  ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(scaleWidth, scaleWidth * 0.25, 1);
  sprite.renderOrder = 20;
  return sprite;
}

export function updateFloatingLabelSprite(
  sprite: THREE.Sprite,
  text: string,
  bgColor = '#0f172a',
  borderColor = '#38bdf8',
  textColor = '#ffffff'
): void {
  const oldMap = sprite.material.map;
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;

  const r = 24;
  const pad = 8;
  const w = canvas.width - pad * 2;
  const h = canvas.height - pad * 2;
  ctx.beginPath();
  ctx.moveTo(pad + r, pad);
  ctx.lineTo(pad + w - r, pad);
  ctx.quadraticCurveTo(pad + w, pad, pad + w, pad + r);
  ctx.lineTo(pad + w, pad + h - r);
  ctx.quadraticCurveTo(pad + w, pad + h, pad + w - r, pad + h);
  ctx.lineTo(pad + r, pad + h);
  ctx.quadraticCurveTo(pad, pad + h, pad, pad + h - r);
  ctx.lineTo(pad, pad + r);
  ctx.quadraticCurveTo(pad, pad, pad + r, pad);
  ctx.closePath();

  ctx.fillStyle = bgColor;
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = borderColor;
  ctx.stroke();

  ctx.font = '700 34px Fredoka, Plus Jakarta Sans, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = textColor;
  ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  sprite.material.map = tex;
  sprite.material.needsUpdate = true;
  oldMap?.dispose();
}

export function createCartesianBoardTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const units = 19;
  const pxPerUnit = size / units;
  const center = size / 2;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, size, size);

  for (let gx = -9; gx < 9; gx++) {
    for (let gy = -9; gy < 9; gy++) {
      const px = center + gx * pxPerUnit;
      const py = center - (gy + 1) * pxPerUnit;
      const isEven = (gx + gy) % 2 === 0;
      if (gx >= 0 && gy >= 0) {
        ctx.fillStyle = isEven ? '#f0f9ff' : '#e0f2fe';
      } else if (gx < 0 && gy >= 0) {
        ctx.fillStyle = isEven ? '#fdf4ff' : '#fae8ff';
      } else if (gx < 0 && gy < 0) {
        ctx.fillStyle = isEven ? '#fff1f2' : '#ffe4e6';
      } else {
        ctx.fillStyle = isEven ? '#f0fdf4' : '#dcfce7';
      }
      ctx.fillRect(px, py, pxPerUnit, pxPerUnit);
    }
  }

  ctx.strokeStyle = 'rgba(100, 116, 139, 0.3)';
  ctx.lineWidth = 2;
  for (let i = -9; i <= 9; i++) {
    const pos = center + i * pxPerUnit;
    ctx.beginPath();
    ctx.moveTo(pos, 0);
    ctx.lineTo(pos, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, pos);
    ctx.lineTo(size, pos);
    ctx.stroke();
  }

  ctx.font = '700 38px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(2, 132, 199, 0.16)';
  ctx.fillText('KUADRAN I (+, +)', center + 4.5 * pxPerUnit, center - 4.5 * pxPerUnit);
  ctx.fillStyle = 'rgba(147, 51, 234, 0.16)';
  ctx.fillText('KUADRAN II (−, +)', center - 4.5 * pxPerUnit, center - 4.5 * pxPerUnit);
  ctx.fillStyle = 'rgba(225, 29, 72, 0.16)';
  ctx.fillText('KUADRAN III (−, −)', center - 4.5 * pxPerUnit, center + 4.5 * pxPerUnit);
  ctx.fillStyle = 'rgba(5, 150, 105, 0.16)';
  ctx.fillText('KUADRAN IV (+, −)', center + 4.5 * pxPerUnit, center + 4.5 * pxPerUnit);

  ctx.fillStyle = '#f43f5e';
  ctx.fillRect(0, center - 5, size, 10);
  ctx.fillStyle = '#0284c7';
  ctx.fillRect(center - 5, 0, 10, size);

  ctx.font = '700 32px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let i = -8; i <= 8; i++) {
    if (i === 0) continue;

    const xPx = center + i * pxPerUnit;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.beginPath();
    ctx.arc(xPx, center + 38, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#be123c';
    ctx.fillText(String(i), xPx, center + 39);

    const yPx = center - i * pxPerUnit;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.beginPath();
    ctx.arc(center - 40, yPx, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0369a1';
    ctx.fillText(String(i), center - 40, yPx + 1);
  }

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(center - 30, center + 32, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#334155';
  ctx.fillText('0', center - 30, center + 33);

  ctx.font = '700 36px Fredoka, sans-serif';
  ctx.fillStyle = '#be123c';
  ctx.fillText('Paksi-x', size - 110, center - 36);
  ctx.fillStyle = '#0369a1';
  ctx.fillText('Paksi-y', center + 96, 56);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export interface RoboCartesHandle {
  group: THREE.Group;
  bodyTiltGroup: THREE.Group;
  shadowPlane: THREE.Mesh;
  compassGroup: THREE.Group;
  leftWheel: THREE.Mesh;
  rightWheel: THREE.Mesh;
  antennaOrb: THREE.Mesh;
  coreMesh: THREE.Mesh;
  thrusterLeft: THREE.Mesh;
  thrusterRight: THREE.Mesh;
  magnetAura: THREE.Mesh;
  setTierAccent: (tier: Tier) => void;
}

export function createRoboCartesModel(initialTier: Tier = 'gangsa'): RoboCartesHandle {
  const group = new THREE.Group();
  const bodyTiltGroup = new THREE.Group();
  group.add(bodyTiltGroup);

  const shadowMat = new THREE.MeshBasicMaterial({
    map: createContactShadowTexture(),
    transparent: true,
    depthWrite: false,
    opacity: 0.62,
  });
  const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.02;
  group.add(shadowPlane);

  const compassGroup = new THREE.Group();
  compassGroup.position.y = 0.045;
  const compassPointer = new THREE.Mesh(
    new THREE.ConeGeometry(0.14, 0.28, 3),
    new THREE.MeshBasicMaterial({
      color: 0xf472b6,
      transparent: true,
      opacity: 0.9,
    })
  );
  compassPointer.rotation.x = Math.PI / 2;
  compassPointer.position.z = 0.85;
  compassGroup.add(compassPointer);
  group.add(compassGroup);

  const magnetAura = new THREE.Mesh(
    new THREE.RingGeometry(0.7, 0.92, 28),
    new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
    })
  );
  magnetAura.rotation.x = -Math.PI / 2;
  magnetAura.position.y = 0.04;
  magnetAura.visible = false;
  group.add(magnetAura);

  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.45,
    metalness: 0.65,
  });
  const hullCeramic = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.25,
    metalness: 0.12,
  });
  const skyShell = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.3,
    metalness: 0.25,
  });
  const tierMat = new THREE.MeshStandardMaterial({
    color: TIER_COLORS[initialTier],
    roughness: 0.22,
    metalness: 0.8,
  });
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0x34d399,
    emissive: 0x10b981,
    emissiveIntensity: 0.85,
    roughness: 0.2,
  });

  const chassis = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.22, 20), darkMetal);
  chassis.position.y = 0.26;
  chassis.castShadow = true;
  bodyTiltGroup.add(chassis);

  const wheelGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.14, 18);
  wheelGeo.rotateZ(Math.PI / 2);
  const leftWheel = new THREE.Mesh(wheelGeo, darkMetal);
  leftWheel.position.set(-0.46, 0.24, 0);
  leftWheel.castShadow = true;
  bodyTiltGroup.add(leftWheel);

  const rightWheel = new THREE.Mesh(wheelGeo, darkMetal);
  rightWheel.position.set(0.46, 0.24, 0);
  rightWheel.castShadow = true;
  bodyTiltGroup.add(rightWheel);

  const hubGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.16, 14);
  hubGeo.rotateZ(Math.PI / 2);
  const leftHub = new THREE.Mesh(hubGeo, tierMat);
  leftHub.position.copy(leftWheel.position);
  bodyTiltGroup.add(leftHub);
  const rightHub = new THREE.Mesh(hubGeo, tierMat);
  rightHub.position.copy(rightWheel.position);
  bodyTiltGroup.add(rightHub);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 0.56, 20), skyShell);
  torso.position.y = 0.65;
  torso.castShadow = true;
  bodyTiltGroup.add(torso);

  const coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 1), coreMat);
  coreMesh.position.set(0, 0.68, 0.36);
  bodyTiltGroup.add(coreMesh);

  const pauldronGeo = new THREE.BoxGeometry(0.2, 0.26, 0.36);
  const leftPauldron = new THREE.Mesh(pauldronGeo, tierMat);
  leftPauldron.position.set(-0.44, 0.8, 0);
  leftPauldron.rotation.z = 0.18;
  leftPauldron.castShadow = true;
  bodyTiltGroup.add(leftPauldron);

  const rightPauldron = new THREE.Mesh(pauldronGeo, tierMat);
  rightPauldron.position.set(0.44, 0.8, 0);
  rightPauldron.rotation.z = -0.18;
  rightPauldron.castShadow = true;
  bodyTiltGroup.add(rightPauldron);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.14, 14), darkMetal);
  neck.position.y = 0.98;
  bodyTiltGroup.add(neck);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.48, 0.54), hullCeramic);
  head.position.y = 1.24;
  head.castShadow = true;
  bodyTiltGroup.add(head);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.22, 0.08), darkMetal);
  visor.position.set(0, 1.25, 0.25);
  bodyTiltGroup.add(visor);

  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0x6ee7b7,
    emissive: 0x34d399,
    emissiveIntensity: 1.2,
  });
  const eyeGeo = new THREE.SphereGeometry(0.055, 10, 10);
  const eyeLeft = new THREE.Mesh(eyeGeo, eyeMat);
  eyeLeft.position.set(-0.14, 1.25, 0.29);
  bodyTiltGroup.add(eyeLeft);
  const eyeRight = new THREE.Mesh(eyeGeo, eyeMat);
  eyeRight.position.set(0.14, 1.25, 0.29);
  bodyTiltGroup.add(eyeRight);

  const crest = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.42), tierMat);
  crest.position.set(0, 1.5, 0);
  bodyTiltGroup.add(crest);

  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.25, 8), darkMetal);
  mast.position.set(0, 1.62, -0.05);
  bodyTiltGroup.add(mast);

  const antennaOrb = new THREE.Mesh(
    new THREE.SphereGeometry(0.095, 12, 12),
    new THREE.MeshStandardMaterial({
      color: 0xf472b6,
      emissive: 0xec4899,
      emissiveIntensity: 0.9,
    })
  );
  antennaOrb.position.set(0, 1.78, -0.05);
  bodyTiltGroup.add(antennaOrb);

  const thrusterGeo = new THREE.ConeGeometry(0.11, 0.24, 12);
  thrusterGeo.rotateX(-Math.PI / 2);
  const thrusterMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.7,
    transparent: true,
    opacity: 0.85,
  });
  const thrusterLeft = new THREE.Mesh(thrusterGeo, thrusterMat);
  thrusterLeft.position.set(-0.16, 0.56, -0.45);
  bodyTiltGroup.add(thrusterLeft);

  const thrusterRight = new THREE.Mesh(thrusterGeo, thrusterMat);
  thrusterRight.position.set(0.16, 0.56, -0.45);
  bodyTiltGroup.add(thrusterRight);

  return {
    group,
    bodyTiltGroup,
    shadowPlane,
    compassGroup,
    leftWheel,
    rightWheel,
    antennaOrb,
    coreMesh,
    thrusterLeft,
    thrusterRight,
    magnetAura,
    setTierAccent(tier: Tier) {
      tierMat.color.setHex(TIER_COLORS[tier]);
    },
  };
}

export interface GemShrineHandle {
  group: THREE.Group;
  crystal: THREE.Mesh;
  outerRing: THREE.Mesh;
  innerRing: THREE.Mesh;
  shieldDome: THREE.Mesh;
}

export function createGemShrineModel(): GemShrineHandle {
  const group = new THREE.Group();

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.68, 0.18, 24),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.35, metalness: 0.3 })
  );
  base.position.y = 0.09;
  base.receiveShadow = true;
  group.add(base);

  const glowPad = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.42, 0.04, 24),
    new THREE.MeshStandardMaterial({
      color: 0xf472b6,
      emissive: 0xdb2777,
      emissiveIntensity: 0.75,
    })
  );
  glowPad.position.y = 0.19;
  group.add(glowPad);

  const crystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.46, 0),
    new THREE.MeshPhysicalMaterial({
      color: 0xf472b6,
      emissive: 0xdb2777,
      emissiveIntensity: 0.45,
      roughness: 0.1,
      metalness: 0.15,
      clearcoat: 1.0,
    })
  );
  crystal.position.y = 0.95;
  crystal.castShadow = true;
  group.add(crystal);

  const ringMat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.35,
    roughness: 0.2,
    metalness: 0.85,
  });
  const outerRing = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.035, 10, 32), ringMat);
  outerRing.position.y = 0.95;
  group.add(outerRing);

  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.025, 10, 28), ringMat);
  innerRing.position.y = 0.95;
  innerRing.rotation.x = Math.PI / 3;
  group.add(innerRing);

  const shieldDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.88, 24, 18),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.3,
      transparent: true,
      opacity: 0.28,
      roughness: 0.1,
      depthWrite: false,
    })
  );
  shieldDome.position.y = 0.82;
  group.add(shieldDome);

  return { group, crystal, outerRing, innerRing, shieldDome };
}

export function createEnergyOrbModel(aerial = false): THREE.Group {
  const group = new THREE.Group();

  const spinner = new THREE.Group();
  const baseY = aerial ? 1.55 : 0.55;
  const coin = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.28, 0),
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xeab308,
      emissiveIntensity: 0.6,
      roughness: 0.18,
      metalness: 0.85,
    })
  );
  coin.position.y = baseY;
  coin.castShadow = true;
  spinner.add(coin);

  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.32, 0.025, 8, 20),
    new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.25, metalness: 0.6 })
  );
  collar.rotation.x = Math.PI / 2;
  collar.position.y = baseY;
  spinner.add(collar);
  group.add(spinner);

  if (aerial) {
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.18, 1.35, 12),
      new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
      })
    );
    beam.position.y = 0.72;
    group.add(beam);
  }

  const floorRing = new THREE.Mesh(
    new THREE.RingGeometry(0.22, 0.34, 20),
    new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.65,
    })
  );
  floorRing.rotation.x = -Math.PI / 2;
  floorRing.position.y = 0.03;
  group.add(floorRing);

  return group;
}

export function createMegaCrystalModel(aerial = false): THREE.Group {
  const group = new THREE.Group();
  const spinner = new THREE.Group();
  const baseY = aerial ? 1.65 : 0.72;

  const spire = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.34, 0),
    new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      emissive: 0x7c3aed,
      emissiveIntensity: 0.55,
      roughness: 0.1,
      metalness: 0.2,
      clearcoat: 1.0,
    })
  );
  spire.scale.set(0.85, 1.45, 0.85);
  spire.position.y = baseY;
  spire.castShadow = true;
  spinner.add(spire);

  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(0.42, 0.03, 8, 24),
    new THREE.MeshStandardMaterial({
      color: 0xc084fc,
      emissive: 0xa855f7,
      emissiveIntensity: 0.6,
    })
  );
  halo.rotation.x = Math.PI / 2;
  halo.position.y = baseY;
  spinner.add(halo);
  group.add(spinner);

  if (aerial) {
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.24, 1.45, 12),
      new THREE.MeshBasicMaterial({
        color: 0xc084fc,
        transparent: true,
        opacity: 0.26,
        depthWrite: false,
      })
    );
    beam.position.y = 0.75;
    group.add(beam);
  }

  const baseRing = new THREE.Mesh(
    new THREE.RingGeometry(0.28, 0.44, 24),
    new THREE.MeshBasicMaterial({
      color: 0xa855f7,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.75,
    })
  );
  baseRing.rotation.x = -Math.PI / 2;
  baseRing.position.y = 0.03;
  group.add(baseRing);

  return group;
}

export function createCheckpointRingModel(): THREE.Group {
  const group = new THREE.Group();
  const spinner = new THREE.Group();

  const torus = new THREE.Mesh(
    new THREE.TorusGeometry(0.55, 0.075, 12, 28),
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.7,
      roughness: 0.2,
      metalness: 0.85,
    })
  );
  torus.position.y = 0.85;
  spinner.add(torus);

  const innerGem = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.18, 0),
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfacc15,
      emissiveIntensity: 0.9,
    })
  );
  innerGem.position.y = 0.85;
  spinner.add(innerGem);
  group.add(spinner);

  const floorRing = new THREE.Mesh(
    new THREE.RingGeometry(0.32, 0.48, 24),
    new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.65,
    })
  );
  floorRing.rotation.x = -Math.PI / 2;
  floorRing.position.y = 0.03;
  group.add(floorRing);

  return group;
}

export function createBatteryPickupModel(): THREE.Group {
  const group = new THREE.Group();
  const spinner = new THREE.Group();

  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.2, 0.44, 16),
    new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x059669,
      emissiveIntensity: 0.65,
      roughness: 0.25,
    })
  );
  body.position.y = 0.55;
  body.castShadow = true;
  spinner.add(body);

  const capMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.25,
    metalness: 0.85,
  });
  const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.08, 12), capMat);
  topCap.position.y = 0.81;
  spinner.add(topCap);

  const botCap = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.08, 16), capMat);
  botCap.position.y = 0.34;
  spinner.add(botCap);
  group.add(spinner);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.24, 0.36, 20),
    new THREE.MeshBasicMaterial({
      color: 0x34d399,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.7,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.03;
  group.add(ring);

  return group;
}

export function createMagnetPickupModel(): THREE.Group {
  const group = new THREE.Group();
  const spinner = new THREE.Group();

  const arc = new THREE.Mesh(
    new THREE.TorusGeometry(0.24, 0.08, 10, 20, Math.PI),
    new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      emissive: 0x0891b2,
      emissiveIntensity: 0.55,
      roughness: 0.25,
      metalness: 0.6,
    })
  );
  arc.position.y = 0.55;
  spinner.add(arc);

  const tipMat = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    emissive: 0xe11d48,
    emissiveIntensity: 0.5,
  });
  const tipL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.14), tipMat);
  tipL.position.set(-0.24, 0.48, 0);
  spinner.add(tipL);
  const tipR = tipL.clone();
  tipR.position.set(0.24, 0.48, 0);
  spinner.add(tipR);
  group.add(spinner);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.24, 0.36, 20),
    new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.7,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.03;
  group.add(ring);

  return group;
}

export function createBoostPadModel(): THREE.Group {
  const group = new THREE.Group();

  const pad = new THREE.Mesh(
    new THREE.BoxGeometry(0.86, 0.04, 0.86),
    new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: 0x0284c7,
      emissiveIntensity: 0.75,
      roughness: 0.25,
    })
  );
  pad.position.y = 0.025;
  group.add(pad);

  const chevron = new THREE.Mesh(
    new THREE.ConeGeometry(0.24, 0.36, 3),
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfacc15,
      emissiveIntensity: 0.8,
    })
  );
  chevron.rotation.x = -Math.PI / 2;
  chevron.position.y = 0.06;
  group.add(chevron);

  return group;
}

export function createSpringPadModel(): THREE.Group {
  const group = new THREE.Group();

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.48, 0.07, 18),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.7 })
  );
  base.position.y = 0.035;
  group.add(base);

  const coil = new THREE.Mesh(
    new THREE.TorusGeometry(0.26, 0.045, 8, 18),
    new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x059669,
      emissiveIntensity: 0.65,
      metalness: 0.6,
    })
  );
  coil.rotation.x = Math.PI / 2;
  coil.position.y = 0.14;
  group.add(coil);

  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36, 0.36, 0.07, 18),
    new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 0.55,
      roughness: 0.25,
    })
  );
  cap.position.y = 0.22;
  group.add(cap);

  return group;
}

export function createBeaconPadModel(): {
  group: THREE.Group;
  pillar: THREE.Mesh;
  ring: THREE.Mesh;
  orb: THREE.Mesh;
} {
  const group = new THREE.Group();

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 0.52, 0.1, 20),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.35 })
  );
  base.position.y = 0.05;
  group.add(base);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.48, 0.65, 24),
    new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.03;
  group.add(ring);

  const pillar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.12, 1.35, 14),
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.5,
    })
  );
  pillar.position.y = 0.72;
  group.add(pillar);

  const orb = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.26, 0),
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.8,
    })
  );
  orb.position.y = 1.5;
  group.add(orb);

  return { group, pillar, ring, orb };
}

export function createHazardMineModel(): THREE.Group {
  const group = new THREE.Group();

  const body = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 16, 16),
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.35,
      metalness: 0.75,
    })
  );
  body.position.y = 0.45;
  body.castShadow = true;
  group.add(body);

  const coreBand = new THREE.Mesh(
    new THREE.TorusGeometry(0.33, 0.045, 8, 20),
    new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xe11d48,
      emissiveIntensity: 1.0,
    })
  );
  coreBand.rotation.x = Math.PI / 2;
  coreBand.position.y = 0.45;
  group.add(coreBand);

  const spikeGeo = new THREE.ConeGeometry(0.08, 0.22, 8);
  const spikeMat = new THREE.MeshStandardMaterial({
    color: 0xfb7185,
    roughness: 0.3,
    metalness: 0.5,
  });
  const dirs: [number, number, number, number, number][] = [
    [0.36, 0.45, 0, 0, -Math.PI / 2],
    [-0.36, 0.45, 0, 0, Math.PI / 2],
    [0, 0.45, 0.36, Math.PI / 2, 0],
    [0, 0.45, -0.36, -Math.PI / 2, 0],
    [0, 0.8, 0, 0, 0],
  ];
  dirs.forEach(([x, y, z, rx, rz]) => {
    const spike = new THREE.Mesh(spikeGeo, spikeMat);
    spike.position.set(x, y, z);
    spike.rotation.set(rx, 0, rz);
    group.add(spike);
  });

  const warningRing = new THREE.Mesh(
    new THREE.RingGeometry(0.45, 0.62, 24),
    new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.75,
    })
  );
  warningRing.rotation.x = -Math.PI / 2;
  warningRing.position.y = 0.03;
  group.add(warningRing);

  return group;
}

export function createBarrierBlockModel(tall = false): THREE.Group {
  const group = new THREE.Group();
  const h = tall ? 1.55 : 0.72;

  const base = new THREE.Mesh(
    new THREE.BoxGeometry(0.92, 0.14, 0.92),
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.4,
      metalness: 0.7,
    })
  );
  base.position.y = 0.07;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  const core = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, h, 0.76),
    new THREE.MeshStandardMaterial({
      color: tall ? 0x475569 : 0x0284c7,
      roughness: 0.3,
      metalness: 0.45,
    })
  );
  core.position.y = 0.14 + h / 2;
  core.castShadow = true;
  core.receiveShadow = true;
  group.add(core);

  const cap = new THREE.Mesh(
    new THREE.BoxGeometry(0.84, 0.12, 0.84),
    new THREE.MeshStandardMaterial({
      color: tall ? 0xf59e0b : 0x38bdf8,
      emissive: tall ? 0xb45309 : 0x0369a1,
      emissiveIntensity: 0.45,
      roughness: 0.25,
    })
  );
  cap.position.y = 0.14 + h + 0.06;
  group.add(cap);

  return group;
}

function createFloatingIsland(radius: number, treeColor: number): THREE.Group {
  const island = new THREE.Group();

  const top = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius * 0.92, 0.45, 12),
    new THREE.MeshStandardMaterial({ color: 0x86efac, roughness: 0.8 })
  );
  top.position.y = 0;
  island.add(top);

  const rock = new THREE.Mesh(
    new THREE.ConeGeometry(radius * 0.9, radius * 1.4, 10),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.9 })
  );
  rock.rotation.x = Math.PI;
  rock.position.y = -radius * 0.7 - 0.2;
  island.add(rock);

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.18, 0.85, 8),
    new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.9 })
  );
  trunk.position.set(-radius * 0.25, 0.6, 0);
  island.add(trunk);

  const canopy = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.55, 0),
    new THREE.MeshStandardMaterial({ color: treeColor, roughness: 0.7 })
  );
  canopy.position.set(-radius * 0.25, 1.25, 0);
  island.add(canopy);

  const spire = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.32, 0),
    new THREE.MeshStandardMaterial({
      color: 0xa78bfa,
      emissive: 0x7c3aed,
      emissiveIntensity: 0.35,
      roughness: 0.2,
    })
  );
  spire.scale.set(0.8, 1.8, 0.8);
  spire.position.set(radius * 0.35, 0.6, 0.2);
  island.add(spire);

  return island;
}

export function createSkyEnvironment(
  scene: THREE.Scene,
  maxAnisotropy: number
): { arenaGroup: THREE.Group; boardMesh: THREE.Mesh; clouds: THREE.Group[] } {
  const arenaGroup = new THREE.Group();
  scene.add(arenaGroup);

  const boardTex = createCartesianBoardTexture(maxAnisotropy);
  const boardTopMat = new THREE.MeshStandardMaterial({
    map: boardTex,
    roughness: 0.38,
    metalness: 0.05,
  });
  const boardSideMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.5,
    metalness: 0.1,
  });

  const boardMesh = new THREE.Mesh(new THREE.PlaneGeometry(19, 19), boardTopMat);
  boardMesh.rotation.x = -Math.PI / 2;
  boardMesh.position.y = 0;
  boardMesh.receiveShadow = true;
  arenaGroup.add(boardMesh);

  const slab = new THREE.Mesh(new THREE.BoxGeometry(19.3, 1.1, 19.3), boardSideMat);
  slab.position.y = -0.57;
  slab.receiveShadow = true;
  arenaGroup.add(slab);

  const rim = new THREE.Mesh(
    new THREE.BoxGeometry(20.1, 0.65, 20.1),
    new THREE.MeshStandardMaterial({ color: 0xfbcfe8, roughness: 0.45, metalness: 0.1 })
  );
  rim.position.y = -0.78;
  arenaGroup.add(rim);

  const underCone = new THREE.Mesh(
    new THREE.ConeGeometry(11.5, 6.5, 8),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.85, flatShading: true })
  );
  underCone.rotation.x = Math.PI;
  underCone.rotation.y = Math.PI / 8;
  underCone.position.y = -4.3;
  arenaGroup.add(underCone);

  const islandConfigs: [number, number, number, number, number][] = [
    [-16, -1.5, -13, 2.3, 0x34d399],
    [16, -0.8, -14, 2.5, 0x4ade80],
    [-17, -2.2, 11, 2.1, 0x2dd4bf],
    [17, -1.2, 13, 2.4, 0x34d399],
    [0, -2.5, -18, 2.0, 0x6ee7b7],
    [0, -2.0, 18, 2.2, 0x4ade80],
  ];
  islandConfigs.forEach(([x, y, z, r, col]) => {
    const isl = createFloatingIsland(r, col);
    isl.position.set(x, y, z);
    isl.rotation.y = x * 0.4;
    arenaGroup.add(isl);
  });

  const clouds: THREE.Group[] = [];
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.9,
    metalness: 0,
  });
  for (let i = 0; i < 8; i++) {
    const cloud = new THREE.Group();
    const p1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.4, 1), cloudMat);
    const p2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.0, 1), cloudMat);
    p2.position.set(1.1, -0.2, 0.2);
    const p3 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.9, 1), cloudMat);
    p3.position.set(-1.1, -0.25, -0.1);
    cloud.add(p1, p2, p3);
    const angle = (i / 8) * Math.PI * 2;
    const dist = 20 + (i % 3) * 4;
    cloud.position.set(Math.cos(angle) * dist, 3.5 + (i % 3) * 1.8, Math.sin(angle) * dist);
    scene.add(cloud);
    clouds.push(cloud);
  }

  return { arenaGroup, boardMesh, clouds };
}

function createRunnerTrackTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Clean dark-slate Cartesian highway surface with 3 distinct lanes
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, w, h);

  // Subtle lane bands: Left (-2), Center (0), Right (+2)
  ctx.fillStyle = '#162238';
  ctx.fillRect(28, 0, 144, h);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(184, 0, 144, h);
  ctx.fillStyle = '#162238';
  ctx.fillRect(340, 0, 144, h);

  // Horizontal Cartesian grid ticks
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
  ctx.lineWidth = 2;
  const rows = 14;
  for (let i = 0; i < rows; i++) {
    const py = (i / rows) * h;
    ctx.beginPath();
    ctx.moveTo(24, py);
    ctx.lineTo(w - 24, py);
    ctx.stroke();
  }

  // Dashed cyan lane dividers
  ctx.fillStyle = '#38bdf8';
  for (let y = 16; y < h; y += 64) {
    ctx.fillRect(174, y, 6, 34);
    ctx.fillRect(332, y, 6, 34);
  }

  // Side coordinate curb stripes
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(8, 0, 12, h);
  ctx.fillRect(w - 20, 0, 12, h);

  // Center y-axis faint line
  ctx.fillStyle = 'rgba(52, 211, 153, 0.35)';
  ctx.fillRect(w / 2 - 2, 0, 4, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createRunnerTrackSegment(
  length: number,
  maxAnisotropy: number
): THREE.Group {
  const seg = new THREE.Group();
  const trackTex = createRunnerTrackTexture(maxAnisotropy);

  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(7.6, 0.4, length),
    new THREE.MeshStandardMaterial({
      map: trackTex,
      roughness: 0.45,
      metalness: 0.15,
    })
  );
  deck.position.y = -0.2;
  deck.receiveShadow = true;
  seg.add(deck);

  const railMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    emissive: 0x0369a1,
    emissiveIntensity: 0.35,
    roughness: 0.3,
    metalness: 0.7,
  });
  const leftRail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.32, length), railMat);
  leftRail.position.set(-3.88, 0.14, 0);
  seg.add(leftRail);

  const rightRail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.32, length), railMat);
  rightRail.position.set(3.88, 0.14, 0);
  seg.add(rightRail);

  // Roadside coordinate posts & stylized trees
  const postMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.4, metalness: 0.7 });
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    emissive: 0xfacc15,
    emissiveIntensity: 0.7,
    roughness: 0.2,
  });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.85 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.65, flatShading: true });

  [-length * 0.25, length * 0.25].forEach((zOff, idx) => {
    ([-1, 1] as const).forEach((side) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 2.2, 8), postMat);
      post.position.set(side * 4.35, 1.1, zOff);
      seg.add(post);

      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), lampMat);
      lamp.position.set(side * 4.35, 2.25, zOff);
      seg.add(lamp);

      if ((idx + (side > 0 ? 1 : 0)) % 2 === 0) {
        const tree = new THREE.Group();
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 1.1, 7), trunkMat);
        trunk.position.y = 0.55;
        const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(0.85, 0), leafMat);
        crown.position.y = 1.55;
        tree.add(trunk, crown);
        tree.position.set(side * 6.4, -0.3, zOff);
        seg.add(tree);
      }
    });
  });

  return seg;
}

// Low Roadblock -> Jump over (height ~0.78)
export function createLowRoadblockModel(): THREE.Group {
  const g = new THREE.Group();

  const baseMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.65 });
  const beamMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xea580c,
    emissiveIntensity: 0.35,
    roughness: 0.3,
  });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.35 });

  const leftFoot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.72, 0.36), baseMat);
  leftFoot.position.set(-0.72, 0.36, 0);
  leftFoot.castShadow = true;
  const rightFoot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.72, 0.36), baseMat);
  rightFoot.position.set(0.72, 0.36, 0);
  rightFoot.castShadow = true;
  g.add(leftFoot, rightFoot);

  const bar = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.36, 0.28), beamMat);
  bar.position.y = 0.56;
  bar.castShadow = true;
  g.add(bar);

  [-0.5, 0, 0.5].forEach((sx) => {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.38, 0.3), stripeMat);
    stripe.position.set(sx, 0.56, 0);
    g.add(stripe);
  });

  return g;
}

// High Overhead Laser Gate -> Slide under (clearance underneath y < 0.85)
export function createHighLaserGateModel(): THREE.Group {
  const g = new THREE.Group();

  const pillarMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.75 });
  const laserMat = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    emissive: 0xe11d48,
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });
  const signMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xeab308,
    emissiveIntensity: 0.4,
    roughness: 0.3,
  });

  const leftPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 2.35, 10), pillarMat);
  leftPillar.position.set(-0.88, 1.175, 0);
  leftPillar.castShadow = true;
  const rightPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 2.35, 10), pillarMat);
  rightPillar.position.set(0.88, 1.175, 0);
  rightPillar.castShadow = true;
  g.add(leftPillar, rightPillar);

  const topHeader = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.46, 0.34), signMat);
  topHeader.position.set(0, 2.1, 0);
  topHeader.castShadow = true;
  g.add(topHeader);

  const laser1 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.72, 10), laserMat);
  laser1.rotation.z = Math.PI / 2;
  laser1.position.set(0, 1.58, 0);
  const laser2 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.72, 10), laserMat);
  laser2.rotation.z = Math.PI / 2;
  laser2.position.set(0, 1.24, 0);
  g.add(laser1, laser2);

  return g;
}

// Tall Monolith Barrier -> Must switch lane left/right
export function createTallBlockModel(): THREE.Group {
  const g = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.7 });
  const panelMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 0.45,
    roughness: 0.25,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.3, metalness: 0.5 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.3, 1.15), trimMat);
  base.position.y = 0.15;
  base.castShadow = true;
  g.add(base);

  const core = new THREE.Mesh(new THREE.BoxGeometry(1.42, 2.15, 0.96), bodyMat);
  core.position.y = 1.22;
  core.castShadow = true;
  g.add(core);

  const frontFace = new THREE.Mesh(new THREE.BoxGeometry(1.16, 1.65, 1.02), panelMat);
  frontFace.position.y = 1.25;
  g.add(frontFace);

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.72, 0.35, 6), trimMat);
  cap.position.y = 2.45;
  g.add(cap);

  return g;
}

// Full 3-lane Gerbang Permata (checkpoint arch before / on question pop-up)
export function createRunnerArchModel(): THREE.Group {
  const g = new THREE.Group();

  const pillarMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    roughness: 0.25,
    metalness: 0.65,
  });
  const beamMat = new THREE.MeshStandardMaterial({
    color: 0xec4899,
    emissive: 0xdb2777,
    emissiveIntensity: 0.6,
    roughness: 0.2,
  });
  const gemMat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.7,
    roughness: 0.15,
    metalness: 0.5,
  });

  const leftCol = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 3.8, 12), pillarMat);
  leftCol.position.set(-3.75, 1.9, 0);
  const rightCol = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 3.8, 12), pillarMat);
  rightCol.position.set(3.75, 1.9, 0);
  g.add(leftCol, rightCol);

  const topBeam = new THREE.Mesh(new THREE.BoxGeometry(7.9, 0.52, 0.55), beamMat);
  topBeam.position.set(0, 3.7, 0);
  g.add(topBeam);

  const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.58, 0), gemMat);
  crest.position.set(0, 4.35, 0);
  g.add(crest);

  return g;
}

