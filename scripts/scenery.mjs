// Generate two matching original panoramas. This script only runs when rebuilding the SVG assets.
import { writeFileSync } from "node:fs";
for (const night of [false, true]) {
  let state = 552;
  function rand() {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  }
  const n = (v) => Math.round(v * 10) / 10;
  const c = (a, b) => (night ? b : a);
  const edge = c("#e6f4ef", "#162e31");
  let art = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 150">
<defs>
<linearGradient id="sky" x2="0" y2="1"><stop stop-color="${c("#b3ded9", "#102738")}"/><stop offset=".68" stop-color="${c("#fff3d7", "#466980")}"/></linearGradient>
<linearGradient id="edge"><stop stop-color="${edge}"/><stop offset=".24" stop-color="${edge}"/><stop offset=".46" stop-color="${edge}" stop-opacity=".55"/><stop offset=".61" stop-color="${edge}" stop-opacity="0"/></linearGradient>
<linearGradient id="lake" x2="0" y2="1"><stop stop-color="${c("#f5ebca", "#6a91a0")}"/><stop offset="1" stop-color="${c("#78c0b8", "#195667")}"/></linearGradient>
<filter id="noise"><feTurbulence type="fractalNoise" baseFrequency=".74" numOctaves="3" stitchTiles="stitch"/></filter>
<clipPath id="left"><path d="M0 0H410V114L286 123L0 130Z"/></clipPath>
<clipPath id="right"><path d="M410 0H600V144L433 119L410 119Z"/></clipPath>
<g id="pine"><path d="M0 0L-3 17L-1 16L-6 35L-2 32L-9 51L-5 49L-13 69L-8 66L-17 89L-2 84L-2 100H2L2 84L15 89L9 73L13 75L6 55L10 56L4 39L7 41L2 21L4 23Z"/>
${Array.from({ length: 25 }, (_, i) => {
  const y = 12 + i * 3;
  return (
    '<path d="M0 ' +
    (y - 9) +
    " l" +
    (i % 2 ? 1 : -1) * n(y * (0.12 + rand() * 0.11)) +
    " " +
    n(6 + rand() * 10) +
    "L0 " +
    (y - 1) +
    'Z"/>'
  );
}).join("")}</g>
</defs>
<rect width="600" height="150" fill="url(#sky)"/>`;
  for (let i = 0; i < 78; i++) {
    const x = n(150 + rand() * 450),
      y = n(2 + rand() * 65),
      a = rand();
    if (night)
      art += `<circle cx="${x}" cy="${y}" r="${n(0.25 + a * 0.65)}" fill="#fff" opacity="${n(a)}"/>`;
    else if (i < 20)
      art += `<ellipse cx="${x}" cy="${y}" rx="${n(6 + a * 36)}" ry="${n(0.25 + a * 1.3)}" opacity=".32" fill="#fffef2"/>`;
  }
  art += night
    ? '<path fill="#fff8df" d="M406 14a20 20 0 1 0 23 29a20 20 0 0 1-23-29"/>'
    : '<circle cx="400" cy="56" r="31" fill="#ffaf65"/><circle cx="400" cy="56" r="35" fill="none" stroke="#ffcb85" opacity=".65"/>';
  if (!night)
    art +=
      '<path d="M291 38q6 0 9 5q3-6 10-7M317 26q5 0 7 4q3-5 8-6M333 47q4 0 6 3q2-4 6-5" stroke="#386762" stroke-width="1.6" fill="none" stroke-linecap="round"/>';
  function ridge(points, fill, trees = 0, rough = 1) {
    const coords = [];
    function line(x, y, a, b) {
      if (a - x <= 3) {
        coords.push([x, n(y)]);
        return;
      }
      const m = (x + a) / 2,
        h = (y + b) / 2 + (rand() - 0.5) * Math.pow(a - x, 0.66) * rough;
      line(x, y, m, h);
      line(m, h, a, b);
    }
    points.slice(1).forEach(([x, y], i) => line(...points[i], x, y));
    coords.push(points.at(-1));
    art +=
      '<g fill="' +
      fill +
      '"><path d="M' +
      coords.map((p) => p.join(" ")).join("L") +
      "V152H" +
      points[0][0] +
      'Z"/>';
    if (trees)
      for (const [x, y] of coords) {
        const h =
          trees *
          (0.2 + rand() * 0.85) *
          (x > 435 ? (x - 400) / 195 : Math.max(0.18, (410 - x) / 165));
        if (y > 151 || x < 100 || h < 1) continue;
        art +=
          '<use href="#pine" transform="translate(' +
          n(x) +
          " " +
          n(y - h * 0.88) +
          ") scale(" +
          n(h * 0.72) / 100 +
          " " +
          n(h) / 100 +
          ')"/>';
      }
    art += "</g>";
  }
  ridge(
    [
      [0, 45],
      [133, 39],
      [260, 58],
      [305, 48],
      [386, 81],
      [455, 59],
      [482, 65],
      [552, 23],
      [610, 50],
    ],
    c("#9ecec3", "#41657a"),
  );
  ridge(
    [
      [0, 53],
      [185, 59],
      [231, 44],
      [304, 68],
      [408, 98],
      [505, 58],
      [563, 53],
      [611, 33],
    ],
    c("#71b3aa", "#315568"),
  );
  ridge(
    [
      [0, 49],
      [199, 61],
      [268, 66],
      [365, 95],
      [430, 102],
      [532, 77],
      [619, 34],
    ],
    c("#48968c", "#244755"),
    5,
  );
  art += '<path fill="url(#lake)" d="M0 102H600V150H0Z"/>';
  for (let i = 0; i < 100; i++) {
    let y = n(103 + rand() * 47),
      x = n(i < 33 ? 395 + (rand() - 0.5) * (y - 93) : 280 + rand() * 250);
    art +=
      '<path stroke="' +
      (i < 33 ? c("#fff8d0", "#e6ffff") : "#fff") +
      '" opacity="' +
      (i < 33 ? ".8" : ".31") +
      '" d="M' +
      x +
      " " +
      y +
      "h" +
      n(2 + rand() * 23) +
      '"/>';
  }
  art += '<g clip-path="url(#left)">';
  ridge(
    [
      [0, 86],
      [192, 70],
      [265, 89],
      [330, 107],
      [385, 111],
      [386, 115],
      [387, 153],
    ],
    c("#2b796f", "#193e49"),
    15,
    0.36,
  );
  art += '</g><g clip-path="url(#right)">';
  ridge(
    [
      [416, 119],
      [431, 117],
      [469, 107],
      [537, 74],
      [611, 64],
    ],
    c("#216258", "#14363f"),
    23,
    0.42,
  );
  art += "</g>";
  ridge(
    [
      [75, 85],
      [177, 98],
      [229, 106],
      [314, 135],
      [385, 146],
      [407, 151],
    ],
    c("#14594f", "#102f35"),
    25,
    0.5,
  );
  ridge(
    [
      [445, 149],
      [486, 137],
      [510, 123],
      [572, 108],
      [610, 87],
    ],
    c("#103e39", "#0a212a"),
    51,
    0.36,
  );
  art +=
    '<rect width="600" height="150" filter="url(#noise)" opacity=".1"/><rect width="600" height="150" fill="url(#edge)"/></svg>';
  writeFileSync("public/" + c("day", "night") + ".svg", art);
}
