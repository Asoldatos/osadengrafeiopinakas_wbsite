/* =====================================================================================
   «Υγρό ολόγραμμα»: η υπογραφή του Wrapped. Θόρυβος με domain warping σε WebGL, χρωματισμένος σαν
   θερμικός χάρτης (μαύρο → λαδί → κοραλί → πράσινο → μπλε → λιλά → ανοιχτό γαλάζιο), με κόκκο.
   Πάλλεται με τη μουσική (energy) και «ρέει» γύρω από το δάχτυλο.
   ===================================================================================== */
const VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const FS = `precision highp float;
uniform vec2 res;uniform float t,en,touch,streak,bias,swirl,clk,seed;uniform vec2 ptr,vel,cpt;uniform vec3 C0,C1,C2,C3,C4,C5,C6;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;mat2 m=mat2(1.6,1.2,-1.2,1.6);for(int i=0;i<3;i++){v+=a*n(p);p=m*p;a*=.45;}return v;}
float S(float k){return smoothstep(.12,.88,k);}
vec3 ramp(float x){x=clamp(x,0.,1.)*6.;
 if(x<1.)return mix(C0,C1,S(x));if(x<2.)return mix(C1,C2,S(x-1.));if(x<3.)return mix(C2,C3,S(x-2.));
 if(x<4.)return mix(C3,C4,S(x-3.));if(x<5.)return mix(C4,C5,S(x-4.));return mix(C5,C6,S(x-5.));}
void main(){
 vec2 uv=gl_FragCoord.xy/res;vec2 p=(gl_FragCoord.xy-.5*res)/min(res.x,res.y);
 vec2 asp=vec2(res.x/min(res.x,res.y),res.y/min(res.x,res.y));
 vec2 P=(ptr-.5)*asp,d=p-P;float dd=dot(d,d);
 // ΑΝΑΤΑΡΑΞΗ από το ποντίκι/δάχτυλο: δίνη + «σπρώξιμο» προς την κατεύθυνση της κίνησης
 float ang=swirl*exp(-dd*3.5);p=P+mat2(cos(ang),-sin(ang),sin(ang),cos(ang))*d;
 p-=vel*exp(-dd*5.)*.9;
 p+=d*touch*.3*exp(-dd*3.);
 // κυματάκι από κλικ/πάτημα
 vec2 C=(cpt-.5)*asp,dc=p-C;float dl=length(dc),rr=clk*.85;
 p+=dc/(dl+1e-4)*sin((dl-rr)*26.)*.05*exp(-abs(dl-rr)*7.)*exp(-clk*1.4)*step(0.,clk);
 p+=seed;
 if(streak>.5){float a=.55;p=mat2(cos(a),-sin(a),sin(a),cos(a))*p;p*=vec2(.45,1.9);}  // λωρίδες (Wrapped Party)
 float T=t*(.06+en*.05);
 p*=.62;
 vec2 q=vec2(fbm(p+vec2(0.,T)),fbm(p+vec2(5.2,1.3)-T));
 vec2 r=vec2(fbm(p+2.2*q+vec2(1.7,9.2)+.8*T),fbm(p+2.2*q+vec2(8.3,2.8)-.6*T));
 float f=fbm(p+2.4*r);
 float x=f*1.5+.25*length(q)-.22+en*.1;
 x=.52+bias*(bias<0.?2.4:1.)+(x-.5)*(3.1+en*.8);                                // περισσότερη αντίθεση στο «χτύπημα»
 vec3 col=ramp(x);
 col+=(h(gl_FragCoord.xy+fract(t*7.)*100.)-.5)*.13;       // κόκκος
 col*=.92+.08*smoothstep(1.2,.2,length(uv-.5));
 gl_FragColor=vec4(col,1.);}`;

const hex3 = (h) => { const n = parseInt(h.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };

/** Δημιουργεί τον «υγρό» καμβά. null αν δεν υπάρχει WebGL (τότε χρησιμοποιείται το 2D εφέ). */
export function createLiquid(canvas) {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  let prog;
  try { prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null; } catch { return null; }
  gl.useProgram(prog);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = {}; for (const k of ['res', 't', 'en', 'touch', 'streak', 'bias', 'swirl', 'clk', 'seed', 'vel', 'cpt', 'ptr', 'C0', 'C1', 'C2', 'C3', 'C4', 'C5', 'C6']) U[k] = gl.getUniformLocation(prog, k);
  let rampKey = '';
  return {
    /** o = { t, energy, touch, px, py, vx, vy, swirl, clk (δευτ. από κλικ, -1 = κανένα), cx, cy, seed, ramp:[7 χρώματα], streak, bias } */
    draw(o) {
      const W = canvas.width, H = canvas.height; gl.viewport(0, 0, W, H);
      const key = o.ramp.join(); if (key !== rampKey) { rampKey = key; o.ramp.forEach((c, i) => gl.uniform3fv(U[`C${i}`], hex3(c))); }
      gl.uniform2f(U.res, W, H); gl.uniform1f(U.t, o.t); gl.uniform1f(U.en, o.energy); gl.uniform1f(U.touch, o.touch);
      gl.uniform1f(U.streak, o.streak ? 1 : 0); gl.uniform1f(U.bias, o.bias || 0);
      gl.uniform1f(U.swirl, o.swirl || 0); gl.uniform2f(U.vel, o.vx || 0, -(o.vy || 0)); gl.uniform1f(U.seed, o.seed || 0);
      gl.uniform1f(U.clk, o.clk ?? -1); gl.uniform2f(U.cpt, o.cx ?? 0.5, 1 - (o.cy ?? 0.5)); gl.uniform2f(U.ptr, o.px ?? 0.5, 1 - (o.py ?? 0.5));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    dispose() { try { gl.getExtension('WEBGL_lose_context')?.loseContext(); } catch {} },
  };
}
