import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';

export function createRaceRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 3000);
  camera.position.set(0, 30, 60);
  const fallbackScene = new THREE.Scene();
  fallbackScene.background = new THREE.Color(0x2a6fdb);

  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(fallbackScene, camera);
  composer.addPass(renderPass);
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.24, 0.36, 1.1));
  composer.addPass(new OutputPass());
  // FXAA samples the display-space image, after tone mapping and the sRGB transfer.
  const antialias = new ShaderPass(FXAAShader);
  antialias.setSize = (width, height) => {
    antialias.uniforms.resolution.value.set(1 / Math.max(1, width), 1 / Math.max(1, height));
  };
  composer.addPass(antialias);

  function resize(width, height, pixelRatio) {
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    if (renderer.getPixelRatio() !== pixelRatio) {
      renderer.setPixelRatio(pixelRatio);
      composer.setPixelRatio(pixelRatio);
    }
    renderer.setSize(width, height, false);
    composer.setSize(width, height);
  }

  return { renderer, camera, fallbackScene, composer, renderPass, resize };
}
