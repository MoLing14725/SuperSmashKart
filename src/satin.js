import * as THREE from 'three';

// Rounded, glossy paint for the batched scenery. Keep the Lambert shadow
// and fog chunks and reuse the sun direction and view vector they compute.
export function satin(options, sheen = 1) {
  const material = new THREE.MeshLambertMaterial(options);
  material.onBeforeCompile = shader => {
    shader.uniforms.sheenAmount = { value: sheen };
    shader.fragmentShader = 'uniform float sheenAmount;\n' + shader.fragmentShader.replace(
      '#include <opaque_fragment>', /* glsl */`
      #if NUM_DIR_LIGHTS > 0
        vec3 key = directionalLights[0].direction;
        vec3 ray = reflect(-geometryViewDir, normal);
        float facing = saturate(dot(normal, geometryViewDir));
        float rim = 1.0 - facing;
        float sky = smoothstep(-.26, .62, ray.y);
        float spot = dot(ray, key);
        // A broad peach highlight, a small white core and a cool sky edge.
        float lobe = .16 * smoothstep(.72,.995,spot) + .73 * smoothstep(.974,.999,spot);
        float visibility = smoothstep(.0,.11, dot(reflectedLight.directDiffuse, vec3(.34)));
        float base = saturate(.39 - .55 * dot(normal, key));
        outgoingLight += base * (.13 * diffuseColor.rgb + vec3(.019,.011,.036));
        outgoingLight += sheenAmount * (
            vec3(1.0,.89,.83) * lobe * visibility
          + vec3(.72,.85,1.) * (.029 * sky + .24 * rim * rim * (.38 + .62 * sky))
        );
      #endif
      #include <opaque_fragment>`
    );
  };
  return material;
}
