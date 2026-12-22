// Formas de papel dibujadas en SVG para las animaciones de borrar.
//
// Son SVG y no imágenes para que tomen el color de cada nota. Se crean con
// document.createElementNS porque SVG vive en su propio "espacio de nombres":
// document.createElement("polygon") crearía un elemento HTML que no se pinta.

const SVG_NS = "http://www.w3.org/2000/svg";

// Números "aleatorios" repetibles: con la misma semilla salen los mismos, así
// la bola tiene siempre la misma forma y los tests son estables.
const seededRandom = (seed) => {
  let x = seed;
  return () => (x = (x * 9301 + 49297) % 233280) / 233280;
};

// Bola de papel arrugado: triángulos del color de la nota repartidos en
// anillos con el borde irregular. Cada cara tiene su luz según hacia dónde
// mira (luz arriba a la izquierda) y encima van unas líneas de pliegue.
export function paperBall(color, size = 74, seed = 11) {
  const rnd = seededRandom(seed);
  const paper = `color-mix(in srgb, ${color} 80%, #fff)`;
  const R = size / 2;
  const cx = R;
  const cy = R;
  const rings = [0, 0.38, 0.72, 1];
  const counts = [1, 5, 8, 12];
  const pts = rings.map((r, k) =>
    Array.from({ length: counts[k] }, (_, i) => {
      const a = (i / counts[k]) * Math.PI * 2 + (rnd() - 0.5) * 0.9;
      const rr = r * R * (k === 3 ? 0.76 + rnd() * 0.24 : 0.6 + rnd() * 0.7);
      return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr];
    })
  );
  // Une cada anillo con el de dentro en triángulos.
  const tris = [];
  const nearest = (inner, p) =>
    inner.reduce((b, q) => (Math.hypot(q[0] - p[0], q[1] - p[1]) < Math.hypot(b[0] - p[0], b[1] - p[1]) ? q : b));
  for (let k = 1; k < rings.length; k++) {
    const inner = pts[k - 1];
    const outer = pts[k];
    for (let i = 0; i < outer.length; i++) {
      const o1 = outer[i];
      const o2 = outer[(i + 1) % outer.length];
      const i1 = nearest(inner, o1);
      const i2 = nearest(inner, o2);
      tris.push([o1, o2, i1]);
      if (i1 !== i2) tris.push([o2, i2, i1]);
    }
  }

  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", `0 0 ${size} ${size}`);
  svg.setAttribute("width", size);
  svg.setAttribute("height", size);
  svg.setAttribute("aria-hidden", "true");
  svg.style.overflow = "visible";
  svg.style.filter = "drop-shadow(0 6px 6px rgba(0,0,0,.45))";
  for (const t of tris) {
    const mx = (t[0][0] + t[1][0] + t[2][0]) / 3 - cx;
    const my = (t[0][1] + t[1][1] + t[2][1]) / 3 - cy;
    const light = -(mx + my) / (R * 1.3) + (rnd() - 0.5) * 0.9;
    const fill =
      light >= 0
        ? `color-mix(in srgb, ${paper} ${Math.round(100 - Math.min(light, 1) * 65)}%, #fff)`
        : `color-mix(in srgb, ${paper} ${Math.round(100 + Math.max(light, -1) * 55)}%, #000)`;
    const poly = document.createElementNS(SVG_NS, "polygon");
    poly.setAttribute("points", t.map((p) => p.join(",")).join(" "));
    poly.setAttribute("fill", fill);
    // Borde del mismo color: tapa las rayitas que quedan entre caras.
    poly.setAttribute("stroke", fill);
    poly.setAttribute("stroke-width", "0.4");
    poly.setAttribute("stroke-linejoin", "round");
    svg.appendChild(poly);
  }
  // Pliegues: líneas quebradas claras con su sombra al lado.
  for (let j = 0; j < 4; j++) {
    const a0 = rnd() * Math.PI * 2;
    const line = [0, 1, 2, 3].map((q) => {
      const rr = R * (0.15 + q * 0.22);
      const a = a0 + (rnd() - 0.5) * 1.2;
      return `${cx + Math.cos(a) * rr},${cy + Math.sin(a) * rr}`;
    });
    for (const [stroke, offset] of [["rgba(0,0,0,.35)", 0.8], ["rgba(255,255,255,.55)", 0]]) {
      const pl = document.createElementNS(SVG_NS, "polyline");
      pl.setAttribute("points", line.join(" "));
      pl.setAttribute("fill", "none");
      pl.setAttribute("stroke", stroke);
      pl.setAttribute("stroke-width", "0.9");
      pl.setAttribute("transform", `translate(${offset},${offset})`);
      svg.appendChild(pl);
    }
  }
  return svg;
}

// Avión de papel visto desde arriba, apuntando a la derecha: un ala clara,
// otra en sombra y el pliegue central más oscuro.
export function paperPlane(color, size = 96) {
  const paper = `color-mix(in srgb, ${color} 80%, #fff)`;
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 100 100");
  svg.setAttribute("width", size);
  svg.setAttribute("height", size);
  svg.setAttribute("aria-hidden", "true");
  svg.style.overflow = "visible";
  svg.style.filter = "drop-shadow(0 10px 8px rgba(0,0,0,.45))";
  const parts = [
    ["95,50 5,15 40,50", `color-mix(in srgb, ${paper} 70%, #fff)`],
    ["95,50 40,50 5,85", `color-mix(in srgb, ${paper} 80%, #000)`],
    ["95,50 40,50 30,58", `color-mix(in srgb, ${paper} 60%, #000)`],
  ];
  for (const [points, fill] of parts) {
    const p = document.createElementNS(SVG_NS, "polygon");
    p.setAttribute("points", points);
    p.setAttribute("fill", fill);
    p.setAttribute("stroke-linejoin", "round");
    svg.appendChild(p);
  }
  return svg;
}
