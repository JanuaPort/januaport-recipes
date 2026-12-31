// Kräfte-Anordnung im Raum: Alle Knoten stoßen sich ab, Verbindungen ziehen. Ohne Zufall, damit
// dieselben Daten dasselbe Bild geben. Ein Aufruf von anordnen ist ein Schritt.
const LAENGE = 26;
const ABSTOSSUNG = 900;
const ZUR_MITTE = 0.012;
const ENDE = 0.012;

function richtung(i, n) {
  const y = 1 - (2 * i + 1) / n;
  const r = Math.sqrt(1 - y * y);
  const w = i * Math.PI * (3 - Math.sqrt(5));
  return [Math.cos(w) * r, y, Math.sin(w) * r];
}

function baue(ids, kanten, waerme) {
  const platz = new Map(ids.map((id, i) => [id, i]));
  const paare = kanten.filter(e => platz.has(e.von) && platz.has(e.nach) && e.von !== e.nach).map(e => [platz.get(e.von), platz.get(e.nach)]);
  const grad = new Uint32Array(ids.length);
  for (const [a, b] of paare) { grad[a]++; grad[b]++; }
  return { ids, platz, paare, grad, waerme, ort: new Float32Array(ids.length * 3), tempo: new Float32Array(ids.length * 3) };
}

export function neueAnordnung(ids, kanten) {
  return ergaenze(baue([], [], 0), ids, kanten, 1);
}

// Bekannte Knoten behalten ihren Ort. Neue starten neben einem verbundenen Knoten, sonst auf einer Schale.
export function ergaenze(alt, ids, kanten, waerme = 0.5) {
  const a = baue([...ids], kanten, waerme);
  const steht = a.ids.map(id => alt.platz.has(id));
  const verbunden = a.ids.map(() => []);
  for (const [p, q] of a.paare) { verbunden[p].push(q); verbunden[q].push(p); }
  a.ids.forEach((id, i) => { if (steht[i]) a.ort.set(alt.ort.subarray(alt.platz.get(id) * 3, alt.platz.get(id) * 3 + 3), i * 3); });
  const neu = [...a.ids.keys()].filter(i => !steht[i]);
  const schale = LAENGE * Math.cbrt(a.ids.length);
  neu.forEach((i, nr) => {
    const bei = verbunden[i].find(j => steht[j]);
    a.ort.set(richtung(nr, neu.length).map((v, k) => bei === undefined ? v * schale : a.ort[bei * 3 + k] + v * LAENGE * 0.7), i * 3);
    steht[i] = true;
  });
  return a;
}

// Liefert true, solange sich noch etwas bewegt.
export function anordnen(a) {
  const n = a.ids.length;
  if (n === 0 || a.waerme < ENDE) return false;
  const { ort, tempo, waerme } = a;
  for (let i = 0; i < n; i++) {
    const x = ort[i * 3], y = ort[i * 3 + 1], z = ort[i * 3 + 2];
    let fx = -x * ZUR_MITTE, fy = -y * ZUR_MITTE, fz = -z * ZUR_MITTE;
    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      const dx = x - ort[j * 3], dy = y - ort[j * 3 + 1], dz = z - ort[j * 3 + 2];
      const d2 = dx * dx + dy * dy + dz * dz + 1;
      const kraft = ABSTOSSUNG / (d2 * Math.sqrt(d2));
      fx += dx * kraft; fy += dy * kraft; fz += dz * kraft;
    }
    tempo[i * 3] += fx * waerme; tempo[i * 3 + 1] += fy * waerme; tempo[i * 3 + 2] += fz * waerme;
  }
  for (const [p, q] of a.paare) {
    const dx = ort[q * 3] - ort[p * 3], dy = ort[q * 3 + 1] - ort[p * 3 + 1], dz = ort[q * 3 + 2] - ort[p * 3 + 2];
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
    // Knoten mit vielen Verbindungen sind träge, sonst schaukeln sie sich auf.
    const zug = (d - LAENGE) / d * waerme / Math.min(a.grad[p], a.grad[q]);
    const anteil = a.grad[p] / (a.grad[p] + a.grad[q]);
    [dx, dy, dz].forEach((v, k) => { tempo[q * 3 + k] -= v * zug * anteil; tempo[p * 3 + k] += v * zug * (1 - anteil); });
  }
  for (let k = 0; k < n * 3; k++) {
    tempo[k] = Math.max(-LAENGE, Math.min(LAENGE, tempo[k] * 0.6));
    ort[k] += tempo[k];
  }
  // Große Anlagen kühlen schneller ab, damit das Bild in Sekunden steht.
  a.waerme *= n > 600 ? 0.95 : 0.975;
  return true;
}
