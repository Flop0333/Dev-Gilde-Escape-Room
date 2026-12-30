import * as THREE from "three";

const RUIS = `float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*n(p);p=p*2.03+vec2(7.1,3.7);a*=.5;}return s;}`;
// Vlak dat om de verticale as naar de kijker draait.
const VERT = `varying vec2 v; uniform vec2 maat; void main(){ v = uv; vec3 c = (modelMatrix * vec4(0.,0.,0.,1.)).xyz; vec3 d = cameraPosition - c; vec2 r = normalize(vec2(d.z, -d.x)); vec3 p = c + vec3(r.x, 0., r.y) * position.x * maat.x + vec3(0., (position.y + .5) * maat.y, 0.); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`;

export function vlak(frag: string, maat: [number, number], blending: THREE.Blending) {
  const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: `varying vec2 v; uniform float t, k, z; uniform vec3 kl; ${RUIS} ${frag}`, uniforms: { t: { value: 0 }, k: { value: 1 }, z: { value: 0 }, kl: { value: new THREE.Color(0, 0, 0) }, maat: { value: new THREE.Vector2(...maat) } }, transparent: true, depthWrite: false, blending, side: THREE.DoubleSide });
  const o = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m); o.frustumCulled = false; return o;
}
const VLAM = `void main(){ vec2 q = vec2((v.x-.5)*2.4, v.y*1.9-.12);
  float w = fbm(vec2(q.x*2.6+z, q.y*2.-t*1.25)); float x = q.x+(w-.47)*.85*clamp(q.y,0.,1.);
  float b = .5*pow(max(0.,1.-q.y/1.35),.75)*smoothstep(-.12,.12,q.y)+.01;
  float f = smoothstep(b,b*.15,abs(x))*smoothstep(1.3,.1,q.y+(w-.4)*1.5)*smoothstep(-.06,.06,q.y); f = clamp(f*(.55+.9*w),0.,1.)*k;
  vec3 c = vec3(1.25*f,.95*f*f,.55*f*f*f*f) + vec3(.16,.05,.01)*k*exp(-3.5*dot(q-vec2(0.,.35),q-vec2(0.,.35)))*smoothstep(1.2,.6,abs(q.x));
  vec2 g = vec2(q.x*7.+sin(q.y*4.+z)*.6,q.y*5.-t*2.2+z), e = floor(g), o = fract(g)-.5;
  c += vec3(1.,.45,.1)*k*step(.93,h(e))*smoothstep(.10,0.,length(o))*smoothstep(1.6,.5,q.y)*smoothstep(.7,.2,abs(q.x));
  gl_FragColor = vec4(c, 1.); }`;
export const WALM = `void main(){ vec2 q = vec2((v.x-.5)*2., v.y); float d = fbm(vec2(q.x*1.5+z, q.y*2.2-t*.32)); float b = .28+q.y*.75;
  float a = smoothstep(b,0.,abs(q.x+(d-.5)*.9))*smoothstep(0.,.18,q.y)*smoothstep(1.,.72,q.y)*smoothstep(.25,.7,d+.1)*k*.62;
  gl_FragColor = vec4(mix(vec3(.035,.03,.027),vec3(.22,.10,.05),smoothstep(.5,0.,q.y)*.6) + kl, a); }`;
const NEVEL = `void main(){ vec2 q = v-.5; float d = fbm(v*2.2+vec2(z-t*.03,z*1.7)); gl_FragColor = vec4(kl, smoothstep(.5,.1,length(q))*smoothstep(.3,.75,d)*k*.42); }`;

export function maakVuur(plek: THREE.Vector3, i: number, groot = 1) {
  const s = [.78, .92, .76, .88, .8, .9][i % 6] * groot, g = new THREE.Group(); g.position.copy(plek);
  const walm = vlak(WALM, [1.1, 3.65 - plek.y], THREE.NormalBlending), vlam = vlak(VLAM, [1.5 * s, 1.35 * s], THREE.AdditiveBlending);
  vlam.position.y = -.1; walm.renderOrder = 1; vlam.renderOrder = 2; vlam.material.uniforms.z.value = walm.material.uniforms.z.value = i * 13.7; g.add(walm, vlam);
  return { g, zet(t: number, k: number) { g.visible = k > .01; for (const m of [vlam, walm]) { m.material.uniforms.t.value = t; m.material.uniforms.k.value = k; } } };
}
export function maakNevel() {
  const g = new THREE.Group(), l = Array.from({ length: 7 }, (_, i) => { const m = vlak(NEVEL, [2.6, 1.3], THREE.NormalBlending); m.position.set(Math.sin(i * .9) * 3.3, 2.5, Math.cos(i * .9) * 3.3); m.material.uniforms.z.value = i * 5.3; m.renderOrder = 3; g.add(m); return m; });
  return { g, zet(t: number, k: number, kl: [number, number, number]) { g.visible = k > .01; for (const m of l) { (m.material.uniforms.kl.value as THREE.Color).setRGB(...kl); m.material.uniforms.t.value = t; m.material.uniforms.k.value = k; } } };
}
