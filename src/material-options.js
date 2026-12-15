import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

const STORAGE_KEY = 'tkr-material-options-v1';
const ASSET_DIR = new URL('../assets/material-lab/', import.meta.url);
export const MATERIAL_KEYS = ['asphalt', 'water', 'ground', 'paint', 'sunset', 'boost'];
const normalize = (value) => Object.fromEntries(MATERIAL_KEYS.map((key) => [key, value?.[key] === true]));
export const DEFAULT_MATERIAL_OPTIONS = Object.freeze(normalize({ asphalt: true, ground: true, paint: true }));

export function readMaterialOptions() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === null ? null : normalize(JSON.parse(saved));
  } catch {
    return null;
  }
}

export function saveMaterialOptions(options) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(normalize(options)));
}

async function loadTiledTextures(renderer, filenames, { repeat = [1, 1], color = false } = {}) {
  const loader = new THREE.TextureLoader();
  const maps = await Promise.allSettled(filenames.map(async (filename) => {
    const texture = await loader.loadAsync(new URL(filename, ASSET_DIR).href);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(...repeat);
    if (color) texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return texture;
  }));
  if (maps.some((map) => map.status === 'rejected')) {
    for (const map of maps) if (map.status === 'fulfilled') map.value.dispose();
    throw maps.find((map) => map.status === 'rejected').reason;
  }
  return maps.map((map) => map.value);
}

export const MATERIAL_ASSET_KEYS = ['asphalt', 'ground', 'paint'];

export async function loadMaterialAssets(renderer, chosen, onLoad) {
  const loaders = {
    async asphalt() {
      // The existing UV spans 24 m across the road and 22 m along it.
      const [normalMap, roughnessMap] = await loadTiledTextures(renderer,
        ['asphalt_track_nor_gl_1k.jpg', 'asphalt_track_rough_1k.jpg'], { repeat: [9, 8.25] });
      return { normalMap, roughnessMap };
    },
    async ground() {
      const [grass, sand] = await loadTiledTextures(renderer,
        ['handpainted-grass.png', 'handpainted-sand.png'], { color: true });
      // Grade the source artwork once so the verge keeps the same material and texture lookup.
      const source = grass.image;
      const graded = document.createElement('canvas');
      graded.width = source.width;
      graded.height = source.height;
      const ctx = graded.getContext('2d');
      ctx.filter = 'saturate(0.52) brightness(1.02) hue-rotate(15deg)';
      ctx.drawImage(source, 0, 0);
      grass.image = graded;
      grass.needsUpdate = true;
      return { grass, sand };
    },
    async paint() {
      const texture = await new RGBELoader().loadAsync(new URL('kloofendal-puresky-1k.hdr', ASSET_DIR).href);
      texture.mapping = THREE.EquirectangularReflectionMapping;
      return texture;
    },
  };
  const selected = MATERIAL_ASSET_KEYS.filter((key) => !chosen || chosen[key]);
  const entries = await Promise.all(selected.map(async (key) => {
    let asset;
    try {
      asset = await loaders[key]();
    } catch (error) {
      console.warn(`Could not load the ${key} material.`, error);
      return [key, null];
    }
    onLoad?.(key, asset);
    return [key, asset];
  }));
  return Object.fromEntries(entries);
}
