import * as THREE from 'three';

const VERTEX = 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const FRAGMENT = `
uniform vec3 top, horizon, low, cloud, sun;
uniform float clouds, stars, gloom;
uniform vec3 sunAt;
varying vec3 p;
float hash(vec2 v){ return fract(sin(dot(v, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 v){ vec2 i = floor(v), f = fract(v); f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 v){ float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a*noise(v); v *= 2.1; a *= 0.5; } return s; }
void main(){
  vec3 d = normalize(p);
  float h = d.y;
  vec3 color;
  if (h > 0.0) {
    color = mix(horizon, top, pow(h, 0.55));
    #ifdef CLOUDS
      float n = fbm(d.xz / (h + 0.22) * 1.6);
      color = mix(color, cloud, smoothstep(0.52 - gloom * 0.3, 0.78, n) * smoothstep(0.03, 0.25, h) * 0.85 * clouds);
    #endif
    if (stars > 0.0) {
      vec2 grid = d.xz / (h + 0.35) * 70.0;
      vec2 cell = floor(grid);
      float lit = step(0.985, hash(cell)) * smoothstep(0.35, 0.0, length(fract(grid) - 0.5));
      color += lit * stars * (1.0 - gloom) * smoothstep(0.05, 0.3, h);
    }
    float s = max(dot(d, sunAt), 0.0);
    color += sun * (smoothstep(0.9985, 0.9992, s) * 1.6 + pow(s, 14.0) * 0.12) * (1.0 - gloom);
  } else {
    color = mix(horizon, low, smoothstep(0.0, 0.35, -h));
    #ifdef CLOUDS
      color += 0.05 * smoothstep(0.6, 0.9, noise(d.xz / min(h, -0.01) * 9.0)) * smoothstep(0.05, 0.4, -h);
    #endif
  }
  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// Céu em cima e mar (ou névoa) embaixo, numa esfera que acompanha a câmera.
export function createSky(sunAt) {
  const color = () => ({ value: new THREE.Color() });
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, vertexShader: VERTEX, fragmentShader: FRAGMENT, defines: { CLOUDS: 1 },
    uniforms: {
      top: color(), horizon: color(), low: color(), cloud: color(), sun: color(),
      clouds: { value: 1 }, stars: { value: 0 }, gloom: { value: 0 }, sunAt: { value: sunAt.clone().normalize() },
    },
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1200, 32, 24), material);
  sky.renderOrder = -1;
  sky.frustumCulled = false;
  return sky;
}
