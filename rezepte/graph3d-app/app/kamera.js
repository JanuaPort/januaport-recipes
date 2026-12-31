// Kamera auf einer Kugel um den Blickpunkt, Projektion und Treffersuche. Matrizen spaltenweise wie in WebGL.
const SICHT = Math.PI / 4;
const NAH = 1;
const FERN = 20000;

export function neueKamera() {
  return { ziel: [0, 0, 0], drehung: 0, neigung: 0.35, abstand: 300 };
}

export function dreheKamera(k, dx, dy) {
  k.drehung = (k.drehung + dx) % (2 * Math.PI);
  k.neigung = Math.max(-1.5, Math.min(1.5, k.neigung + dy));
}

export function zoomKamera(k, faktor) {
  k.abstand = Math.max(12, Math.min(8000, k.abstand * faktor));
}

export function kameraMatrix(k, breite, hoehe) {
  const cd = Math.cos(k.drehung), sd = Math.sin(k.drehung), cn = Math.cos(k.neigung), sn = Math.sin(k.neigung);
  const rechts = [cd, 0, -sd];
  const oben = [-sd * sn, cn, -cd * sn];
  const zurueck = [sd * cn, sn, cd * cn];
  const auge = k.ziel.map((v, i) => v + zurueck[i] * k.abstand);
  const f = 1 / Math.tan(SICHT / 2), s = f * hoehe / breite;
  const a = (FERN + NAH) / (NAH - FERN), b = 2 * FERN * NAH / (NAH - FERN);
  const punkt = v => -(v[0] * auge[0] + v[1] * auge[1] + v[2] * auge[2]);
  const m = new Float32Array(16);
  for (let i = 0; i < 3; i++) {
    m[i * 4] = s * rechts[i];
    m[i * 4 + 1] = f * oben[i];
    m[i * 4 + 2] = a * zurueck[i];
    m[i * 4 + 3] = -zurueck[i];
  }
  m[12] = s * punkt(rechts);
  m[13] = f * punkt(oben);
  m[14] = a * punkt(zurueck) + b;
  m[15] = -punkt(zurueck);
  return { m, pixel: f * hoehe / 2, abstand: k.abstand };
}

// tiefe ist der Abstand zur Kameraebene, masstab die Pixel je Längeneinheit an dieser Stelle.
export function projiziere({ m, pixel }, p, breite, hoehe) {
  const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
  const x = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12];
  const y = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13];
  return { x: (x / w + 1) * breite / 2, y: (1 - y / w) * hoehe / 2, tiefe: w, masstab: pixel / w, vorn: w > NAH };
}

export function umfasse(k, ort, plaetze, breite, hoehe) {
  if (plaetze.length === 0) return;
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const i of plaetze) for (let j = 0; j < 3; j++) {
    min[j] = Math.min(min[j], ort[i * 3 + j]);
    max[j] = Math.max(max[j], ort[i * 3 + j]);
  }
  k.ziel = min.map((v, j) => (v + max[j]) / 2);
  let r = 0;
  for (const i of plaetze) r = Math.max(r, Math.hypot(...k.ziel.map((v, j) => ort[i * 3 + j] - v)));
  const halb = Math.min(SICHT / 2, Math.atan(Math.tan(SICHT / 2) * breite / hoehe));
  k.abstand = Math.max(60, (r + 6) / Math.sin(halb));
}

// Kleine Knoten bekommen eine größere Trefferfläche. Der vordere gewinnt.
export function trefferAn(punkte, x, y) {
  let bester = null;
  for (const p of punkte) {
    if (p.vorn && Math.hypot(p.x - x, p.y - y) <= Math.max(p.r, 8) && (!bester || p.tiefe < bester.tiefe)) bester = p;
  }
  return bester?.id ?? null;
}
