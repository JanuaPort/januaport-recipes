// WebGL2-Zeichner ohne Bibliothek: Knoten als Punkte mit im Shader schattierter Form, Kanten als dünne Flächen.
const FORM = { kugel: 0, quadrat: 1, raute: 2, dreieck: 3 };

const NEBEL = `
vec3 nebel(vec3 farbe, float tiefe) {
  return mix(farbe, uGrund, clamp((tiefe / uAbstand - 0.75) * 0.55, 0.0, 0.7));
}`;

const KNOTEN_V = `#version 300 es
layout(location=0) in vec3 ort;
layout(location=1) in vec4 farbe;
layout(location=2) in vec3 art;
uniform mat4 uM; uniform float uPixel; uniform float uDichte;
out vec4 vFarbe; flat out float vForm; flat out float vRand; out float vTiefe; flat out float vGroesse;
void main() {
  gl_Position = uM * vec4(ort, 1.0);
  vGroesse = clamp(2.4 * art.x * uPixel / gl_Position.w, 5.0 * uDichte, 220.0 * uDichte);
  gl_PointSize = vGroesse;
  vFarbe = farbe; vForm = art.y; vRand = art.z; vTiefe = gl_Position.w;
}`;

const KNOTEN_F = `#version 300 es
precision highp float;
in vec4 vFarbe; flat in float vForm; flat in float vRand; in float vTiefe; flat in float vGroesse;
uniform vec3 uGrund; uniform float uAbstand;
out vec4 aus;
${NEBEL}
void main() {
  vec2 p = (gl_PointCoord * 2.0 - 1.0) * 1.2;
  float d;
  if (vForm < 0.5) d = length(p) - 1.0;
  else if (vForm < 1.5) d = max(abs(p.x), abs(p.y)) - 0.86;
  else if (vForm < 2.5) d = (abs(p.x) + abs(p.y) - 1.12) * 0.72;
  else d = max(p.y - 0.72, abs(p.x) * 0.87 - (p.y + 1.05) * 0.5);
  float weich = 2.4 / vGroesse;
  float deckung = clamp(0.5 - d / weich, 0.0, 1.0);
  if (deckung < 0.02) discard;
  float licht = 0.92 + 0.16 * dot(p, vec2(-0.5, -0.7));
  if (vForm < 0.5) {
    vec3 n = vec3(p.x, -p.y, sqrt(max(0.0, 1.0 - dot(p, p))));
    licht = 0.5 + 0.6 * max(0.0, dot(n, normalize(vec3(-0.45, 0.65, 0.75))));
  }
  vec3 f = vFarbe.rgb * licht;
  if (vRand > 0.5 && d > -max(0.16, 5.0 / vGroesse)) f = vec3(1.0);
  aus = vec4(mix(uGrund, nebel(f, vTiefe), vFarbe.a), deckung);
}`;

const KANTEN_V = `#version 300 es
layout(location=0) in vec3 von;
layout(location=1) in vec3 nach;
layout(location=2) in vec4 farbe;
uniform mat4 uM; uniform vec2 uFlaeche; uniform float uDichte;
out vec4 vFarbe; out float vTiefe;
void main() {
  vec4 a = uM * vec4(von, 1.0), b = uM * vec4(nach, 1.0);
  // Ende hinter der Kamera an die nahe Ebene holen, sonst klappt die Linie um.
  if (a.w < 1.0) a = mix(b, a, (b.w - 1.0) / (b.w - a.w));
  if (b.w < 1.0) b = mix(a, b, (a.w - 1.0) / (a.w - b.w));
  vec4 p = gl_VertexID < 2 ? a : b;
  vec2 weg = (b.xy / b.w - a.xy / a.w) * uFlaeche;
  vec2 quer = length(weg) < 1e-4 ? vec2(0.0) : normalize(vec2(-weg.y, weg.x));
  float seite = (gl_VertexID & 1) == 0 ? -1.0 : 1.0;
  float breite = (farbe.a > 0.9 ? 2.2 : 1.3) * uDichte;
  p.xy += quer * seite * breite / uFlaeche * p.w;
  gl_Position = p; vFarbe = farbe; vTiefe = p.w;
}`;

const KANTEN_F = `#version 300 es
precision highp float;
in vec4 vFarbe; in float vTiefe;
uniform vec3 uGrund; uniform float uAbstand;
out vec4 aus;
${NEBEL}
void main() { aus = vec4(mix(uGrund, nebel(vFarbe.rgb, vTiefe), vFarbe.a), 1.0); }`;

function programm(gl, v, f) {
  const p = gl.createProgram();
  for (const [art, quelle] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
    const s = gl.createShader(art);
    gl.shaderSource(s, quelle);
    gl.compileShader(s);
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
  return p;
}

const farbteile = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);

// Liefert null, wenn der Browser kein WebGL2 kann; die App zeigt dann die Liste.
export function neuerZeichner(canvas, grund) {
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: false });
  if (!gl) return null;
  const pk = programm(gl, KNOTEN_V, KNOTEN_F), pe = programm(gl, KANTEN_V, KANTEN_F);
  if (!pk || !pe) return null;
  const grundfarbe = farbteile(grund);
  const feld = (groessen, jeInstanz) => {
    const vao = gl.createVertexArray(), puffer = gl.createBuffer(), schritt = groessen.reduce((a, b) => a + b) * 4;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, puffer);
    let ab = 0;
    groessen.forEach((n, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, schritt, ab);
      if (jeInstanz) gl.vertexAttribDivisor(i, 1);
      ab += n * 4;
    });
    return { vao, puffer };
  };
  const fk = feld([3, 4, 3], false), fe = feld([3, 3, 4], true);
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);

  function setze(p, werte) {
    gl.useProgram(p);
    const ort = name => gl.getUniformLocation(p, name);
    gl.uniformMatrix4fv(ort("uM"), false, werte.kamera.m);
    gl.uniform1f(ort("uPixel"), werte.kamera.pixel * werte.dichte);
    gl.uniform1f(ort("uDichte"), werte.dichte);
    gl.uniform2f(ort("uFlaeche"), canvas.width, canvas.height);
    gl.uniform3fv(ort("uGrund"), grundfarbe);
    gl.uniform1f(ort("uAbstand"), werte.kamera.abstand);
  }

  // knoten: {ort, farbe, form, radius, staerke, rand}, kanten: {von, nach, farbe, staerke}; Orte als Dreierlisten.
  return function zeichne({ knoten, kanten, kamera, dichte }) {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(...grundfarbe, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const dk = new Float32Array(knoten.length * 10);
    knoten.forEach((k, i) => dk.set([...k.ort, ...farbteile(k.farbe), k.staerke, k.radius, FORM[k.form], k.rand ? 1 : 0], i * 10));
    gl.bindBuffer(gl.ARRAY_BUFFER, fk.puffer);
    gl.bufferData(gl.ARRAY_BUFFER, dk, gl.DYNAMIC_DRAW);
    setze(pk, { kamera, dichte });
    gl.bindVertexArray(fk.vao);
    gl.drawArrays(gl.POINTS, 0, knoten.length);
    const de = new Float32Array(kanten.length * 10);
    kanten.forEach((e, i) => de.set([...e.von, ...e.nach, ...farbteile(e.farbe), e.staerke], i * 10));
    gl.bindBuffer(gl.ARRAY_BUFFER, fe.puffer);
    gl.bufferData(gl.ARRAY_BUFFER, de, gl.DYNAMIC_DRAW);
    setze(pe, { kamera, dichte });
    gl.bindVertexArray(fe.vao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, kanten.length);
  };
}
