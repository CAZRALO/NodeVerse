import * as THREE from 'three';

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
  options: { fontSize?: number; scaleFactor?: number; dimmed?: boolean; maxChars?: number } = {},
): THREE.Sprite {
  const { fontSize = 26, scaleFactor = 0.14, dimmed = false, maxChars = 28 } = options;
  const label = text.length > maxChars ? `${text.slice(0, maxChars - 1)}…` : text;

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return new THREE.Sprite();
  }

  const font = `600 ${fontSize}px "IBM Plex Sans", system-ui, sans-serif`;
  ctx.font = font;
  const textWidth = ctx.measureText(label).width;
  const padX = 22;
  const padY = 12;
  const width = Math.max(64, Math.ceil(textWidth + padX * 2));
  const height = Math.ceil(fontSize + padY * 2);

  canvas.width = width;
  canvas.height = height;

  ctx.font = font;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';

  roundRect(ctx, 2, 2, width - 4, height - 4, 14);
  ctx.fillStyle = dimmed ? 'rgba(15, 23, 42, 0.35)' : 'rgba(15, 23, 42, 0.88)';
  ctx.fill();

  ctx.lineWidth = 2;
  ctx.strokeStyle = dimmed ? 'rgba(71, 85, 105, 0.3)' : accentColor;
  ctx.stroke();

  ctx.fillStyle = dimmed ? 'rgba(148, 163, 184, 0.45)' : '#F8FAFC';
  ctx.fillText(label, width / 2, height / 2 + 1);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  texture.minFilter = THREE.LinearFilter;

  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
  });

  const sprite = new THREE.Sprite(material);
  sprite.scale.set(width * scaleFactor, height * scaleFactor, 1);
  return sprite;
}

export function disposeObjectTextures(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    const meshOrSprite = child as THREE.Mesh | THREE.Sprite;
    if ('geometry' in meshOrSprite && meshOrSprite.geometry) {
      meshOrSprite.geometry.dispose();
    }
    if ('material' in meshOrSprite && meshOrSprite.material) {
      const materials = Array.isArray(meshOrSprite.material)
        ? meshOrSprite.material
        : [meshOrSprite.material];
      for (const mat of materials) {
        if ('map' in mat && mat.map) {
          (mat.map as THREE.Texture).dispose();
        }
        mat.dispose();
      }
    }
  });
}
