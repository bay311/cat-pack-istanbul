import * as THREE from 'three';

let cachedGradientMap: THREE.DataTexture | null = null;

/**
 * 4-band sunlit Studio Ghibli toon ramp: warm creamy highlights and soft pastel shadows.
 */
export function getGhibliToonGradient(): THREE.DataTexture {
  if (cachedGradientMap) return cachedGradientMap;
  const data = new Uint8Array([
    142, 132, 136, 255, // warm painterly shadow
    182, 174, 170, 255, // mid-shadow
    224, 218, 206, 255, // warm midtone
    255, 250, 240, 255, // sunlit cream highlight
  ]);
  const tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  cachedGradientMap = tex;
  return tex;
}

export function convertToGhibliToon(
  root: THREE.Object3D,
  brightnessBoost = 1.12,
  pastelTint?: number
) {
  const grad = getGhibliToonGradient();
  const tintColor = pastelTint !== undefined ? new THREE.Color(pastelTint) : null;
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const convertMat = (m: THREE.Material): THREE.Material => {
        if (m instanceof THREE.MeshStandardMaterial) {
          const baseCol = m.color ? m.color.clone() : new THREE.Color(0xffffff);
          baseCol.multiplyScalar(brightnessBoost);
          if (tintColor) {
            baseCol.lerp(tintColor, 0.28);
          }
          return new THREE.MeshToonMaterial({
            color: baseCol,
            map: m.map,
            gradientMap: grad,
            transparent: m.transparent,
            opacity: m.opacity,
            side: m.side,
          });
        }
        return m;
      };
      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map(convertMat);
      } else if (mesh.material) {
        mesh.material = convertMat(mesh.material);
      }
    }
  });
}

export function createGhibliSkyDome(): { mesh: THREE.Mesh; updateColors: (top: THREE.Color, mid: THREE.Color, horizon: THREE.Color) => void } {
  const top = new THREE.Color(0x4ea5e6);
  const mid = new THREE.Color(0x9bd7f5);
  const horizon = new THREE.Color(0xfce7c4);

  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: top },
      uMid: { value: mid },
      uHorizon: { value: horizon },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      varying vec3 vWorldPos;
      void main() {
        float h = clamp(normalize(vWorldPos).y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.28, h));
        col = mix(col, uTop, smoothstep(0.28, 0.85, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(140, 24, 16), mat);
  return {
    mesh,
    updateColors: (t: THREE.Color, m: THREE.Color, hz: THREE.Color) => {
      mat.uniforms.uTop.value.copy(t);
      mat.uniforms.uMid.value.copy(m);
      mat.uniforms.uHorizon.value.copy(hz);
    },
  };
}
