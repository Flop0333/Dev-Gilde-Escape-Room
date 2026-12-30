import * as THREE from "three";
import { KAMER } from "./laad";

const [X0, X1] = KAMER.raam, CX = -(X0 + X1) / 2, WAND = Math.hypot(KAMER.panelen[1].x, KAMER.panelen[1].y) + .14, KZ = WAND + 7.4;
const V = "varying vec3 p; varying vec3 n; varying vec2 v; void main(){ v = uv; vec4 q = vec4(position, 1.);\n#ifdef USE_INSTANCING\n q = instanceMatrix * q;\n#endif\n q = modelMatrix * q; p = q.xyz; n = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * q; }";

/** De reactorhal achter het venster, het kernoverzicht erboven en de bundels van de zwaailichten. De gloed gaat van rood naar blauw naarmate er meer is hersteld. */
export function maakReactor(s: THREE.Scene) {
  const kern = { value: new THREE.Color() }, tijd = { value: 0 }, onrust = { value: 1 };
  const verf = (kl: number) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { kern, a: { value: new THREE.Color(kl) } }, vertexShader: V, fragmentShader: `varying vec3 p; varying vec3 n; uniform vec3 kern, a; void main(){ vec3 d = vec3(${CX.toFixed(2)}, clamp(p.y, .2, 2.6), ${KZ.toFixed(2)}) - p; float l = dot(d, d); vec3 N = normalize(n); if (dot(N, cameraPosition - p) < 0.) N = -N; float k = max(dot(N, normalize(d)), 0.) * 9. / (l + 1.6) + .035; gl_FragColor = vec4(a * (kern * k * 1.6 + .012), 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` });
  const gloei = (f: string, extra = {}) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { kern, tijd, onrust, ...extra }, vertexShader: V, fragmentShader: `varying vec3 p; varying vec3 n; varying vec2 v; uniform vec3 kern; uniform float tijd, onrust; ${f}` });
  const g = new THREE.Group(); s.add(g); const zet = (o: THREE.Object3D, x: number, y: number, z: number) => { o.position.set(x, y, z); g.add(o); return o; };
  const grijs = verf(0x9aa7ab), donker = verf(0x3b454a), geel = verf(0xc9a03a);
  // hal
  const hal = new THREE.Mesh(new THREE.BoxGeometry(12, 8, 13), verf(0x9aa7ab)); hal.material.side = THREE.BackSide; zet(hal, CX, 1.6, WAND + 6.55);
  for (let i = -3; i <= 3; i++) { zet(new THREE.Mesh(new THREE.BoxGeometry(.3, 8, .4), donker), CX + i * 1.7, 1.6, WAND + 12.8); }
  for (const y of [-.6, 2.9, 4.4]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(.16, .16, 12, 14), y > 4 ? geel : donker); b.rotation.z = Math.PI / 2; zet(b, CX, y, WAND + 12.2); }
  // kernvat met staven
  zet(new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.5, .9, 40), donker), CX, -.55, KZ); zet(new THREE.Mesh(new THREE.TorusGeometry(1.75, .12, 12, 48), geel), CX, -.08, KZ).rotation.x = Math.PI / 2;
  zet(new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.5, .45, 40), donker), CX, 2.95, KZ); zet(new THREE.Mesh(new THREE.CylinderGeometry(.9, 1.3, .7, 24), grijs), CX, 3.5, KZ);
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + .2; zet(new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, 3, 10), grijs), CX + Math.sin(a) * 1.62, 1.4, KZ + Math.cos(a) * 1.62); }
  const plek: [number, number][] = []; for (let x = -5; x <= 5; x++) for (let y = -5; y <= 5; y++) if (x * x + y * y < 27 && (x + y) % 2 === 0) plek.push([x * .25, y * .25]);
  const staven = new THREE.InstancedMesh(new THREE.CylinderGeometry(.062, .062, 2.5, 8), new THREE.ShaderMaterial({ uniforms: { kern }, vertexShader: V, fragmentShader: "varying vec3 p; uniform vec3 kern; void main(){ float b = .55 + .45 * step(.5, fract(p.y * 3.)); gl_FragColor = vec4(kern * 1.25 * b, 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}" }), plek.length); staven.frustumCulled = false; g.add(staven);
  zet(new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 2.8, 48, 1, true), gloei("void main(){ float f = 1. - abs(dot(normalize(n), normalize(cameraPosition - p))); float r = smoothstep(.0, .08, fract(p.y * .55 - tijd * .35)) * smoothstep(.22, .1, fract(p.y * .55 - tijd * .35)); gl_FragColor = vec4(kern * (.10 + f * f * .9 + r * .45), 1.); }")), CX, 1.35, KZ);
  const halo = zet(new THREE.Mesh(new THREE.PlaneGeometry(9, 8), gloei("void main(){ vec2 q = (v - .5) * vec2(2., 2.); float d = length(q * vec2(1.25, 1.)); gl_FragColor = vec4(kern * (pow(max(0., 1. - d), 2.2) * .5), 1.); }")), CX, 1.4, KZ - 1.7); halo.renderOrder = 4;
  // bordes en leuning op de voorgrond
  zet(new THREE.Mesh(new THREE.BoxGeometry(9, .08, .7), donker), CX, .35, WAND + 1.7); for (const y of [.75, 1.12]) zet(new THREE.Mesh(new THREE.BoxGeometry(9, .035, .035), geel), CX, y, WAND + 2.02); for (let i = -4; i <= 4; i++) zet(new THREE.Mesh(new THREE.BoxGeometry(.04, .8, .04), geel), CX + i * .95, .75, WAND + 2.02);
  // glas: zachte streep weerschijn
  const [, , Z0, Z1] = KAMER.raam; zet(new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, Z1 - Z0), gloei("void main(){ float a = v.x * 1.6 + v.y; float b = smoothstep(.62, .66, a) * smoothstep(.9, .86, a) + .6 * smoothstep(1.0, 1.02, a) * smoothstep(1.1, 1.08, a); gl_FragColor = vec4(vec3(.05, .055, .05) * b + kern * .02, 1.); }")), CX, (Z0 + Z1) / 2, WAND + .02);

  // kernoverzicht: ronde kaart met cellen, zoals in oude controlekamers
  const c = document.createElement("canvas"); c.width = c.height = 512; const k = c.getContext("2d")!, t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const kaart = new THREE.Mesh(new THREE.CircleGeometry(.56, 48), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); kaart.rotation.y = Math.PI; zet(kaart, CX, 3.2, WAND - .055);
  let zaad = 5; const w = () => (zaad = (zaad * 16807) % 2147483647) / 2147483647, cellen: { x: number; y: number; q: number; f: number }[] = []; for (let x = 0; x < 21; x++) for (let y = 0; y < 21; y++) if (Math.hypot(x - 10, y - 10) < 10) cellen.push({ x, y, q: w(), f: w() });
  let laatst = ""; const tekenKaart = (alg: number, tik: number) => { const sleutel = `${alg.toFixed(2)}${tik}`; if (sleutel === laatst) return; laatst = sleutel; k.fillStyle = "#0c1210"; k.fillRect(0, 0, 512, 512); for (const e of cellen) { const ziek = e.q > alg, aan = (Math.sin(tik * (1 + e.f * 2) + e.f * 40) + 1) / 2; k.fillStyle = ziek ? (e.f > .55 ? `rgb(255,${60 + aan * 60},30)` : `rgb(255,${150 + aan * 50},40)`) : e.f > .8 ? "#e8f6ff" : `rgb(40,${150 + e.f * 60},${190 + aan * 40})`; k.globalAlpha = ziek ? .35 + .65 * aan : .9; k.fillRect(24 + e.x * 22.3, 24 + e.y * 22.3, 18, 18); } k.globalAlpha = 1; t.needsUpdate = true; };

  // draaiende bundels van de zwaailichten
  const bundels = KAMER.zwaai.map(([x, y], i) => { const d = new THREE.Group(); d.position.set(x * .93, 2.62, -y * .93); for (const q of [0, 1]) { const b = new THREE.Mesh(new THREE.ConeGeometry(.62, 3.2, 28, 1, true), gloei("uniform float kracht; void main(){ float f = abs(dot(normalize(n), normalize(cameraPosition - p))); gl_FragColor = vec4(vec3(1., .16, .05) * kracht * pow(v.y, 1.8) * f * .34, 1.); }", { kracht: { value: 1 } })); b.geometry.translate(0, -1.6, 0); b.rotation.z = Math.PI / 2 * (q ? 1 : -1) + (q ? .16 : -.16); d.add(b); } d.rotation.y = i * 1.3; s.add(d); return d; });

  const heet = new THREE.Color(.95, .13, .02), koel = new THREE.Color(.05, .42, 1.1), m4 = new THREE.Matrix4();
  return { zet(sec: number, alg: number, stil: boolean) {
    tijd.value = stil ? 1 : sec; onrust.value = 1 - alg; const fl = stil ? 1 : 1 + (1 - alg) * (.16 * Math.sin(sec * 7.3) + .12 * Math.sin(sec * 12.7 + 1)) + .06 * Math.sin(sec * 1.1);
    kern.value.copy(heet).lerp(koel, Math.min(1, alg * 1.15)).multiplyScalar(fl);
    plek.forEach(([x, z], i) => { const y = (stil ? 0 : Math.sin(sec * (.5 + (1 - alg) * 1.6) + i * 1.7)) * (.05 + (1 - alg) * .16); staven.setMatrixAt(i, m4.makeTranslation(CX + x, 1.35 + y, KZ + z)); }); staven.instanceMatrix.needsUpdate = true;
    tekenKaart(alg, stil ? 0 : Math.floor(sec * 3)); for (const d of bundels) { d.visible = alg < .99; if (!stil) d.rotation.y = sec * 2.1 + d.id; d.traverse((o) => { if (o instanceof THREE.Mesh) (o.material as THREE.ShaderMaterial).uniforms.kracht.value = 1 - alg; }); }
  } };
}
