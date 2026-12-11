import * as THREE from 'three';
import { CHARACTERS } from './config.js';
import { createKartModel } from './models.js';
import { createTrack } from './track.js';
import { createRaceRenderer } from './rendering.js';
import { DEFAULT_MATERIAL_OPTIONS, loadMaterialAssets, MATERIAL_ASSET_KEYS, MATERIAL_KEYS, readMaterialOptions, saveMaterialOptions } from './material-options.js';

const MATERIAL_VIEWS = {
  asphalt: 'road', water: 'lagoon', ground: 'lagoon', paint: 'kart', sunset: 'lagoon', boost: 'boost',
};

export async function start() {
  const stage = document.getElementById('stage');
  const baseline = document.getElementById('baseline');
  const candidate = document.getElementById('candidate');
  const split = document.getElementById('split');
  const controls = Object.fromEntries(MATERIAL_KEYS.map((key) => [key, document.getElementById(key)]));
  const status = document.getElementById('save-status');
  const apply = document.getElementById('apply');
  const reset = document.getElementById('reset');
  const views = [...document.querySelectorAll('[data-view]')];
  const initialOptions = readMaterialOptions() ?? DEFAULT_MATERIAL_OPTIONS;

  const source = document.createElement('canvas');
  const { renderer, camera, composer, renderPass, resize } = createRaceRenderer(source);
  const assetLoad = loadMaterialAssets(renderer);

  const scene = new THREE.Scene();
  const track = createTrack(scene, renderer);
  const karts = track.startPositions.map((startPosition, i) => {
    const model = createKartModel(CHARACTERS[i]);
    const { root } = model;
    root.position.copy(startPosition.position);
    root.rotation.y = startPosition.heading;
    scene.add(root);
    return model;
  });
  renderPass.scene = scene;
  track.update(0, 6);
  const assets = await assetLoad;
  const unavailable = MATERIAL_ASSET_KEYS.filter((key) => !assets[key]);
  for (const key of MATERIAL_KEYS) {
    const input = controls[key];
    input.disabled = unavailable.includes(key);
    input.checked = !input.disabled && initialOptions[key];
    if (input.disabled) input.closest('label').querySelector('small').textContent = '素材加载失败';
  }
  split.disabled = apply.disabled = reset.disabled = false;

  let view = 'road';
  function positionCamera() {
    camera.fov = view === 'kart' ? 43 : 62;
    camera.updateProjectionMatrix();
    if (view === 'lagoon') {
      const center = new THREE.Vector3(405, 6, -205);
      camera.position.set(505, 44, -52);
      camera.lookAt(center);
      track.setShadowFocus(center);
    } else if (view === 'kart') {
      const { position, heading } = track.startPositions[2];
      const forward = new THREE.Vector3(Math.sin(heading), 0, Math.cos(heading));
      const side = new THREE.Vector3(forward.z, 0, -forward.x);
      camera.position.copy(position).addScaledVector(forward, 2.25).addScaledVector(side, -3.2);
      camera.position.y += 1.68;
      camera.lookAt(position.x, position.y + 0.63, position.z);
      track.setShadowFocus(position);
    } else if (view === 'boost') {
      const pad = track.boostPads[6];
      const midpoint = pad.t + pad.length / (2 * track.length);
      const forward = track.getTangentAt(midpoint);
      const side = new THREE.Vector3(-forward.z, 0, forward.x).normalize();
      const center = track.getPointAt(midpoint).addScaledVector(side, pad.lateral);
      camera.position.copy(center).addScaledVector(forward, -12).addScaledVector(side, 2.6);
      camera.position.y += 5.2;
      camera.lookAt(center);
      track.setShadowFocus(center);
    } else {
      const { position, heading } = track.startPositions[5];
      const forward = new THREE.Vector3(Math.sin(heading), 0, Math.cos(heading));
      const right = new THREE.Vector3(forward.z, 0, -forward.x);
      camera.position.copy(position).addScaledVector(forward, -5.4).addScaledVector(right, -2.8);
      camera.position.y += 2.45;
      camera.lookAt(position.clone().addScaledVector(forward, 7).addScaledVector(right, -2.5));
      track.setShadowFocus(position);
    }
  }

  function capture(canvas) {
    composer.render(0);
    if (canvas.width !== source.width || canvas.height !== source.height) {
      canvas.width = source.width;
      canvas.height = source.height;
    }
    // Copy before the WebGL drawing buffer is cleared. The two frames use the same scene and time.
    canvas.getContext('2d').drawImage(source, 0, 0);
  }

  function selectedOptions() {
    return Object.fromEntries(MATERIAL_KEYS.map((key) => [key, controls[key].checked]));
  }

  function applyOptions(options = {}) {
    track.setMaterials(options, assets);
    for (const kart of karts) kart.setPaintReflection(options.paint ? assets.paint : null);
    track.update(0, 6);
  }

  function captureCandidate() {
    applyOptions(selectedOptions());
    capture(candidate);
  }

  function captureComparison() {
    positionCamera();
    applyOptions();
    capture(baseline);
    captureCandidate();
  }

  function setView(nextView) {
    if (view === nextView) return false;
    view = nextView;
    for (const button of views) button.setAttribute('aria-pressed', button.dataset.view === view);
    captureComparison();
    return true;
  }

  function updateStatus() {
    const current = readMaterialOptions();
    const selected = selectedOptions();
    if (current && MATERIAL_KEYS.every((key) => current[key] === selected[key])) {
      status.textContent = '已保存到当前浏览器。重新打开游戏后生效。';
    } else {
      status.textContent = '试用选项应用后才会保存。';
    }
  }

  for (const button of views) {
    button.disabled = false;
    button.addEventListener('click', () => setView(button.dataset.view));
  }
  for (const [key, input] of Object.entries(controls)) {
    input.addEventListener('change', () => {
      if (!setView(MATERIAL_VIEWS[key])) captureCandidate();
      updateStatus();
    });
  }
  split.addEventListener('input', () => stage.style.setProperty('--split', `${split.value}%`));
  reset.addEventListener('click', () => {
    for (const input of Object.values(controls)) input.checked = false;
    captureCandidate();
    updateStatus();
  });
  apply.addEventListener('click', () => {
    try {
      saveMaterialOptions(selectedOptions());
      status.textContent = '已保存到当前浏览器。重新打开游戏后生效。';
    } catch {
      status.textContent = '浏览器未允许保存。请检查站点存储设置后重试。';
    }
  });

  function fitStage() {
    const { width, height } = stage.getBoundingClientRect();
    resize(Math.max(1, Math.round(width)), Math.max(1, Math.round(height)), Math.min(window.devicePixelRatio || 1, 1.5));
    captureComparison();
  }
  fitStage();
  new ResizeObserver(fitStage).observe(stage);
  updateStatus();
  stage.setAttribute('aria-busy', 'false');
  document.getElementById('stage-status').hidden = true;
}
