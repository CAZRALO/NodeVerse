import * as THREE from 'three';
import type { ThemeScheme } from '../../store/useSettingsStore';

const NOOP_RAYCAST = (): void => {};

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function createTextPillSprite(
  text: string,
  accentColor: string,
  options: {
    fontSize?: number;
    scaleFactor?: number;
    dimmed?: boolean;
    maxChars?: number;
    theme?: ThemeScheme;
    accentDot?: boolean;
    isRoot?: boolean;
  } = {},
): THREE.Sprite {
  const {
    fontSize = 22,
    scaleFactor = 0.14,
    dimmed = false,
    maxChars = 28,
    theme = 'dark',
    accentDot = true,
    isRoot = false,
  } = options;
  const label = text.length > maxChars ? `${text.slice(0, maxChars - 1)}…` : text;
  const dpr = 2;

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return new THREE.Sprite();
  }

  const fontWeight = isRoot ? '700' : '600';
  const font = `${fontWeight} ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.font = font;
  const textWidth = ctx.measureText(label).width;
  const dotSize = accentDot ? Math.round(fontSize * 0.42) : 0;
  const dotGap = accentDot ? 10 : 0;
  const padX = 18;
  const padY = 10;
  const width = Math.max(64, Math.ceil(textWidth + dotSize + dotGap + padX * 2));
  const height = Math.ceil(fontSize + padY * 2);

  canvas.width = width * dpr;
  canvas.height = height * dpr;
  ctx.scale(dpr, dpr);

  ctx.font = font;
  ctx.textBaseline = 'middle';

  const isDark = theme === 'dark';
  roundRect(ctx, 2, 2, width - 4, height - 4, 14);
  ctx.fillStyle = isDark
    ? dimmed
      ? 'rgba(15, 23, 42, 0.34)'
      : 'rgba(13, 18, 30, 0.92)'
    : dimmed
      ? 'rgba(255, 255, 255, 0.48)'
      : 'rgba(255, 255, 255, 0.96)';
  ctx.fill();

  ctx.lineWidth = isRoot && !dimmed ? 2.25 : 1.5;
  ctx.strokeStyle = dimmed
    ? isDark
      ? 'rgba(71, 85, 105, 0.28)'
      : 'rgba(148, 163, 184, 0.38)'
    : isDark
      ? accentColor
      : `${accentColor}cc`;
  ctx.stroke();

  if (accentDot) {
    ctx.beginPath();
    ctx.arc(padX + dotSize / 2, height / 2, dotSize / 2, 0, Math.PI * 2);
    ctx.fillStyle = dimmed
      ? isDark
        ? 'rgba(148, 163, 184, 0.45)'
        : 'rgba(100, 116, 139, 0.45)'
      : accentColor;
    ctx.fill();
    ctx.textAlign = 'left';
    ctx.fillStyle = isDark
      ? dimmed
        ? 'rgba(148, 163, 184, 0.48)'
        : '#F8FAFC'
      : dimmed
        ? 'rgba(100, 116, 139, 0.5)'
        : '#0F172A';
    ctx.fillText(label, padX + dotSize + dotGap, height / 2 + 0.5);
  } else {
    ctx.textAlign = 'center';
    ctx.fillStyle = isDark
      ? dimmed
        ? 'rgba(148, 163, 184, 0.48)'
        : '#F8FAFC'
      : dimmed
        ? 'rgba(100, 116, 139, 0.5)'
        : '#0F172A';
    ctx.fillText(label, width / 2, height / 2 + 0.5);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;

  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
  });

  const sprite = new THREE.Sprite(material);
  sprite.scale.set(width * scaleFactor, height * scaleFactor, 1);
  return sprite;
}

export function createNodeHalo(color: string, radius: number, opacity = 0.2): THREE.Mesh {
  const geometry = new THREE.SphereGeometry(radius, 14, 14);
  const material = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.raycast = NOOP_RAYCAST;
  return mesh;
}

export interface GlossyNodeOptions {
  color: string;
  radius: number;
  isRoot: boolean;
  isHub: boolean;
  isFocused: boolean;
  isSearchMatch: boolean;
  isDimmed: boolean;
  lowPowerGpu: boolean;
  theme: ThemeScheme;
}

export interface GlossyNodeHandle {
  group: THREE.Group;
  coreMesh: THREE.Mesh;
  coreMat: THREE.MeshPhongMaterial;
  rings: THREE.Mesh[];
  haloMesh: THREE.Mesh | null;
}

export function createGlossyNodeObject(options: GlossyNodeOptions): GlossyNodeHandle {
  const {
    color,
    radius,
    isRoot,
    isHub,
    isFocused,
    isSearchMatch,
    isDimmed,
    lowPowerGpu,
    theme,
  } = options;
  const group = new THREE.Group();
  const isDark = theme === 'dark';
  const segments = lowPowerGpu ? 10 : 18;

  const sphereGeo = new THREE.SphereGeometry(radius, segments, segments);
  const coreMat = new THREE.MeshPhongMaterial({
    color: isDimmed ? (isDark ? '#334155' : '#cbd5e1') : color,
    emissive: isDimmed ? '#000000' : color,
    emissiveIntensity: isFocused ? 0.42 : isRoot ? 0.28 : isDark ? 0.16 : 0.08,
    shininess: isDark ? 85 : 95,
    specular: isDark ? '#e2e8f0' : '#ffffff',
    transparent: true,
    opacity: isDimmed ? 0.32 : 0.96,
  });
  const coreMesh = new THREE.Mesh(sphereGeo, coreMat);
  group.add(coreMesh);

  const rings: THREE.Mesh[] = [];
  if (isRoot || isHub) {
    const ringGeo = new THREE.TorusGeometry(
      radius * 1.48,
      Math.max(0.32, radius * 0.065),
      8,
      lowPowerGpu ? 22 : 38,
    );
    const ringMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: isRoot ? 0.65 : 0.42,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.set(Math.PI / 3, Math.PI / 7, 0);
    ring.raycast = NOOP_RAYCAST;
    ring.visible = !isDimmed;
    group.add(ring);
    rings.push(ring);

    if (isRoot && !lowPowerGpu) {
      const outerGeo = new THREE.TorusGeometry(
        radius * 1.88,
        Math.max(0.24, radius * 0.04),
        6,
        42,
      );
      const outerMat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.26,
        depthWrite: false,
      });
      const outerRing = new THREE.Mesh(outerGeo, outerMat);
      outerRing.rotation.set(-Math.PI / 3.4, -Math.PI / 6, 0);
      outerRing.raycast = NOOP_RAYCAST;
      outerRing.visible = !isDimmed;
      group.add(outerRing);
      rings.push(outerRing);
    }
  }

  let haloMesh: THREE.Mesh | null = null;
  if (!lowPowerGpu) {
    haloMesh = createNodeHalo(
      color,
      radius * (isFocused ? 1.95 : 1.55),
      isFocused ? 0.24 : isDark ? 0.14 : 0.09,
    );
    haloMesh.visible = !isDimmed && (isFocused || isSearchMatch || isRoot);
    group.add(haloMesh);
  }

  return { group, coreMesh, coreMat, rings, haloMesh };
}

export function createAmbientStarfield(
  theme: ThemeScheme,
  lowPowerGpu: boolean,
): THREE.Points {
  const count = lowPowerGpu ? 140 : 420;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);

  const isDark = theme === 'dark';
  const palette = isDark
    ? [new THREE.Color('#38bdf8'), new THREE.Color('#818cf8'), new THREE.Color('#e2e8f0')]
    : [new THREE.Color('#818cf8'), new THREE.Color('#38bdf8'), new THREE.Color('#94a3b8')];

  for (let i = 0; i < count; i++) {
    const r = 240 + Math.random() * 520;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);

    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
    positions[i * 3 + 2] = r * Math.cos(phi);

    const c = palette[i % palette.length];
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const material = new THREE.PointsMaterial({
    size: lowPowerGpu ? 2.1 : isDark ? 1.7 : 1.3,
    vertexColors: true,
    transparent: true,
    opacity: isDark ? 0.45 : 0.16,
    depthWrite: false,
    sizeAttenuation: true,
  });

  const points = new THREE.Points(geometry, material);
  points.raycast = NOOP_RAYCAST;
  return points;
}

export function createGroupBubbleGroup(color: string, theme: ThemeScheme): THREE.Group {
  const group = new THREE.Group();
  const isDark = theme === 'dark';

  const sphereGeo = new THREE.SphereGeometry(1, 20, 16);
  const sphereMat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: isDark ? 0.08 : 0.095,
    depthWrite: false,
    side: THREE.FrontSide,
  });
  const bubble = new THREE.Mesh(sphereGeo, sphereMat);
  bubble.renderOrder = -1;
  bubble.raycast = NOOP_RAYCAST;
  group.add(bubble);

  const ringGeo = new THREE.TorusGeometry(1, 0.008, 6, 44);
  const ringMat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: isDark ? 0.28 : 0.46,
    depthWrite: false,
  });
  const equator = new THREE.Mesh(ringGeo, ringMat);
  equator.rotation.x = Math.PI / 2;
  equator.renderOrder = -1;
  equator.raycast = NOOP_RAYCAST;
  group.add(equator);

  return group;
}

export function disposeObjectTextures(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    const disposable = child as THREE.Mesh | THREE.Sprite | THREE.Points | THREE.Line;
    if ('geometry' in disposable && disposable.geometry) {
      disposable.geometry.dispose();
    }
    if ('material' in disposable && disposable.material) {
      const materials = Array.isArray(disposable.material)
        ? disposable.material
        : [disposable.material];
      for (const mat of materials) {
        if ('map' in mat && mat.map) {
          (mat.map as THREE.Texture).dispose();
        }
        mat.dispose();
      }
    }
  });
}
