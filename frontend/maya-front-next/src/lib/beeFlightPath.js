// Lisse une liste de points {x,y} en une courbe continue (spline
// Catmull-Rom convertie en Béziers cubiques) : passe par chaque point sans
// jamais former d'angle vif. Utilisé pour faire voler l'abeille via
// `offset-path` à vitesse constante, sans à-coup dans les virages.
export function catmullRomToBezierPath(points) {
  if (points.length < 2) return "";
  const d = [`M ${points[0].x.toFixed(1)},${points[0].y.toFixed(1)}`];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] || points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] || p2;
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d.push(
      `C ${cp1x.toFixed(1)},${cp1y.toFixed(1)} ${cp2x.toFixed(1)},${cp2y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`
    );
  }
  return d.join(" ");
}

// Distances cumulées le long de la polyligne reliant les points (approxime
// la longueur d'arc de la courbe lissée) — sert à répartir des durées
// proportionnellement à la distance réelle parcourue.
export function cumulativeDistances(points) {
  const cumulative = [0];
  for (let i = 1; i < points.length; i++) {
    cumulative.push(
      cumulative[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y)
    );
  }
  return cumulative;
}

// Construit le trajet complet (points en pixels, tracé SVG lissé, distances
// cumulées) à partir d'une liste de stations en fractions du panneau
// (0/1 = bord gauche/droit ou haut/bas du panneau ; valeurs hors [0,1] =
// volontairement en dehors du panneau, ex. -0.08 ou 1.04) et du rectangle
// réel du panneau (getBoundingClientRect) — recalculé à chaque déclenchement
// pour rester responsive (mobile/desktop) sans logique séparée.
export function buildBeePath(panelRect, stationsFrac) {
  const points = stationsFrac.map(({ x, y }) => ({
    x: panelRect.left + panelRect.width * x,
    y: panelRect.top + panelRect.height * y,
  }));
  return {
    points,
    pathD: catmullRomToBezierPath(points),
    cumulative: cumulativeDistances(points),
  };
}
