import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';

// The pass halves its input again for the bright target. Only the bloom
// pyramid uses quarter resolution. The scene, output and FXAA stay full size.
class RaceBloom extends UnrealBloomPass {
  setSize(width, height) {
    super.setSize(Math.max(64, Math.round(width / 2)), Math.max(64, Math.round(height / 2)));
  }
}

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
  const bloom = new RaceBloom(new THREE.Vector2(64, 64), 0.22, 0.24, 1.1);
  for (const target of [bloom.renderTargetBright, ...bloom.renderTargetsHorizontal, ...bloom.renderTargetsVertical]) {
    target.depthBuffer = false;
  }
  composer.addPass(bloom);
  const output = new OutputPass();
  // Lift the toe of Neutral's response with a cool tint before the sRGB
  // conversion. The HUD and the brightest parts of the paint stay untouched.
  output.material.fragmentShader = output.material.fragmentShader.replace(
    '#ifdef SRGB_TRANSFER', /* glsl */`
      float shadow = 1.0 - smoothstep(.015, .52, dot(gl_FragColor.rgb, vec3(.25,.60,.15)));
      gl_FragColor.rgb += shadow * (vec3(.007,.0035,.014) + .065 * gl_FragColor.rgb);
      #ifdef SRGB_TRANSFER`
  );
  composer.addPass(output);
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
