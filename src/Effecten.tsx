import { useEffect, useRef } from "react";

const VERT = "attribute vec2 a;varying vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0.,1.);}";
const FRAG = `precision highp float;varying vec2 v;uniform float t,ratio,rook;uniform vec3 b[6];uniform float k[6];
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*n(p);p=p*2.03+vec2(7.1,3.7);a*=.5;}return s;}
void main(){
  vec2 p=vec2(v.x*ratio,v.y);vec3 vuur=vec3(0.);float walm=0.;
  for(int i=0;i<6;i++){
    float K=k[i];if(K<.01)continue;
    float s=.17*b[i].z*(.35+.65*K);vec2 q=(p-vec2(b[i].x*ratio,1.-b[i].y))/s;float z=float(i)*13.7;
    if(abs(q.x)<1.3&&q.y>-.2&&q.y<1.7){
      float w=fbm(vec2(q.x*2.6+z,q.y*2.-t*1.25));
      float x=q.x+(w-.47)*.85*clamp(q.y,0.,1.);
      float breed=.46*pow(max(0.,1.-q.y/1.35),.75)*smoothstep(-.12,.12,q.y)+.01;
      float f=smoothstep(breed,breed*.15,abs(x))*smoothstep(1.3,.1,q.y+(w-.4)*1.5)*smoothstep(-.06,.06,q.y);
      f*=.55+.9*w;f=clamp(f,0.,1.)*K;
      vuur+=vec3(1.25*f,.95*f*f,.55*f*f*f*f);
      vuur+=vec3(.20,.06,.01)*K*exp(-3.*dot(q-vec2(0.,.3),q-vec2(0.,.3)));
      vec2 g=vec2(q.x*7.+sin(q.y*4.+z)*.6,q.y*5.-t*2.2+z);vec2 c=floor(g);vec2 o=fract(g)-.5;
      vuur+=vec3(1.,.45,.1)*K*step(.94,h(c))*smoothstep(.10,.0,length(o))*smoothstep(1.6,.5,q.y)*smoothstep(.7,.2,abs(q.x));
    }
    float y=(q.y-.25)/3.4;
    if(y>0.&&y<1.5){float d=fbm(vec2(q.x*1.1+z,q.y*.9-t*.42));float w2=.35+y*1.5;walm+=K*smoothstep(w2,0.,abs(q.x+(d-.5)*1.6))*smoothstep(.0,.25,y)*smoothstep(.28,.75,d+.12);}
  }
  float nevel=fbm(vec2(p.x*1.6-t*.035,p.y*2.6-t*.05))*smoothstep(.34,1.,v.y)*rook;
  float a=clamp(walm*.55+nevel*.62,0.,.72);
  vec3 kleur=mix(vec3(.05,.045,.04),vec3(.20,.12,.08),fbm(p*3.-t*.08));
  gl_FragColor=vec4(kleur*a+vuur,a);
}`;

interface Bron { x: number; y: number; kracht: number }

/** Vuur en rook als WebGL-laag. Klikt nergens op mee en staat stil bij verminderde beweging. */
export function Effecten({ opgelost, bronnen }: { opgelost: number; bronnen: Bron[] }) {
  const ref = useRef<HTMLCanvasElement>(null), doel = useRef(opgelost); doel.current = opgelost;
  const teken = useRef<() => void>(() => {});
  useEffect(() => {
    const c = ref.current!, gl = c.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: false });
    if (!gl) return;
    const pr = gl.createProgram()!;
    for (const [soort, bron] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) { const s = gl.createShader(soort)!; gl.shaderSource(s, bron); gl.compileShader(s); gl.attachShader(pr, s); }
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(pr, "a"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    const u = (n: string) => gl.getUniformLocation(pr, n);
    const ut = u("t"), ur = u("ratio"), urook = u("rook"), uk = u("k");
    gl.uniform3fv(u("b"), bronnen.flatMap((b) => [b.x, b.y, b.kracht]));
    const k: number[] = bronnen.map((_, i) => (i < doel.current ? 0 : 1)); let rook = 1 - doel.current / 6;
    const rust = matchMedia("(prefers-reduced-motion: reduce)");
    const schilder = (t: number) => {
      const b = Math.min(960, Math.round(c.clientWidth * .6)) || 1, h = Math.round(b * .4764) || 1;
      if (c.width !== b) { c.width = b; c.height = h; gl.viewport(0, 0, b, h); }
      gl.uniform1f(ut, t); gl.uniform1f(ur, b / h); gl.uniform1f(urook, rook); gl.uniform1fv(uk, k); gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const stap = (f: number) => { k.forEach((v, i) => (k[i] = v + ((i < doel.current ? 0 : 1) - v) * f)); rook += (1 - doel.current / 6 - rook) * f; };
    let id = 0, vorige = 0;
    const lus = (ms: number) => {
      id = requestAnimationFrame(lus);
      if (rust.matches || ms - vorige < 32) return;   // hoogstens ongeveer 30 beelden per seconde
      vorige = ms; stap(.025); schilder(ms / 1000);
    };
    teken.current = () => { if (rust.matches) { stap(1); schilder(4.2); } };
    teken.current(); id = requestAnimationFrame(lus);
    const ro = new ResizeObserver(() => teken.current()); ro.observe(c);
    rust.addEventListener("change", teken.current);
    return () => { cancelAnimationFrame(id); ro.disconnect(); rust.removeEventListener("change", teken.current); };
  }, [bronnen]);
  useEffect(() => teken.current(), [opgelost]);
  return <canvas ref={ref} className="effecten" aria-hidden="true" />;
}
