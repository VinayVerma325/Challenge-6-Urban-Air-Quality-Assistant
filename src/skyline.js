/**
 * Draw three layers of skyline into `container`. Seeded, so the city is identical on every load.
 * The far layer has no windows; the mid and near layers get lit windows (shown at night).
 * @param {Element} container
 */
export function buildSkyline(container) {
  const NS = 'http://www.w3.org/2000/svg';
  const make = (seed) => {
    let s = seed;
    return () => (s = (s * 48271) % 2147483647) / 2147483647;
  };
  const rand = make(20261128);
  const windowRand = make(7771);
  const n = (value) => value.toFixed(1);
  [
    ['far', 46, 118, 34, 72, 0.1],
    ['mid', 34, 96, 28, 60, 0.13],
    ['near', 18, 66, 24, 52, 0.16]
  ].forEach(([name, minH, maxH, minW, maxW, domeChance]) => {
    let x = -30;
    let d = 'M-30 200';
    const buildings = [];
    while (x < 1630) {
      const width = minW + rand() * (maxW - minW);
      const y = 200 - (minH + rand() * (maxH - minH));
      d += ` L${n(x)} ${n(y)}`;
      const dome = rand() < domeChance;
      if (dome) {
        d += ` Q${n(x + width / 2)} ${n(y - width * 0.95)} ${n(x + width)} ${n(y)}`;
      } else {
        if (rand() < 0.28) {
          const mid = x + width / 2;
          d += ` L${n(mid - 2)} ${n(y)} L${n(mid - 2)} ${n(y - 16)} L${n(mid + 2)} ${n(y - 16)} L${n(mid + 2)} ${n(y)}`;
        }
        d += ` L${n(x + width)} ${n(y)}`;
      }
      buildings.push({ x, y, width });
      x += width;
    }
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 1600 200');
    svg.setAttribute('preserveAspectRatio', 'xMidYMax slice');
    svg.setAttribute('class', `sl ${name}`);
    const path = document.createElementNS(NS, 'path');
    path.setAttribute('d', `${d} L1630 200 Z`);
    svg.append(path);
    if (name !== 'far') {
      const lights = document.createElementNS(NS, 'g');
      lights.setAttribute('class', 'lights');
      let lit = '';
      buildings.forEach((building) => {
        const columns = Math.floor((building.width - 8) / 9);
        const rows = Math.min(5, Math.floor((200 - building.y - 14) / 10));
        for (let row = 0; row < rows; row += 1) {
          for (let column = 0; column < columns; column += 1) {
            if (windowRand() > 0.34) continue;
            const wx = building.x + 5 + column * 9;
            const wy = building.y + 8 + row * 10;
            if (windowRand() < 0.07) {
              const rect = document.createElementNS(NS, 'rect');
              rect.setAttribute('class', 'tw');
              rect.setAttribute('x', n(wx));
              rect.setAttribute('y', n(wy));
              rect.setAttribute('width', '3.2');
              rect.setAttribute('height', '4.4');
              lights.append(rect);
            } else {
              lit += `M${n(wx)} ${n(wy)}h3.2v4.4h-3.2z`;
            }
          }
        }
      });
      const litPath = document.createElementNS(NS, 'path');
      litPath.setAttribute('d', lit);
      lights.append(litPath);
      svg.append(lights);
    }
    container.append(svg);
  });
}
