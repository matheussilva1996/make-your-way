import * as THREE from 'three';

const VERTEX = 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const FRAGMENT = `
varying vec3 p;
float hash(vec2 v){ return fract(sin(dot(v, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 v){ vec2 i = floor(v), f = fract(v); f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 v){ float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a*noise(v); v *= 2.1; a *= 0.5; } return s; }
void main(){
  vec3 d = normalize(p);
  float h = d.y;
  vec3 sky = mix(vec3(0.62, 0.84, 0.95), vec3(0.09, 0.36, 0.78), pow(max(h, 0.0), 0.55));
  float n = fbm(d.xz / (max(h, 0.0) + 0.22) * 1.6);
  sky = mix(sky, vec3(1.0), smoothstep(0.52, 0.78, n) * smoothstep(0.03, 0.25, h) * 0.85);
  float s = max(dot(d, normalize(vec3(0.45, 0.8, 0.3))), 0.0);
  sky += vec3(1.0, 0.9, 0.7) * (pow(s, 600.0) * 2.0 + pow(s, 12.0) * 0.12);
  vec3 sea = mix(vec3(0.62, 0.84, 0.95), vec3(0.03, 0.33, 0.52), smoothstep(0.0, 0.35, -h));
  sea += 0.05 * smoothstep(0.6, 0.9, noise(d.xz / min(h, -0.01) * 9.0)) * smoothstep(0.05, 0.4, -h);
  gl_FragColor = vec4(h > 0.0 ? sky : sea, 1.0);
  #include <colorspace_fragment>
}`;

// Céu com nuvens em cima e mar embaixo, numa esfera que acompanha a câmera.
export function createSky() {
  const material = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, vertexShader: VERTEX, fragmentShader: FRAGMENT });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1200, 32, 24), material);
  sky.renderOrder = -1;
  sky.frustumCulled = false;
  return sky;
}
