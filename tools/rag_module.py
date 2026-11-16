"""Generate src/art-ragdoll.js from the traced data.

Shape comes from the trace (silhouette, tan mask, ear bands, ear pink); only the rig
frame, eyes, mouth and whiskers are parametric.
"""
import io
import json

flat = io.open('shots/rag-body-flat.txt', encoding='utf-8').read().strip()
body_nums = [v.strip() for v in flat.split(',')]
marks = json.load(open('shots/rag-marks.json'))


def polys_js(name, polys):
    out = ['  const %s = [' % name]
    for poly in polys:
        vals = []
        for x, y in poly:
            vals += ['%.2f' % x, '%.2f' % y]
        out.append('    [')
        for i in range(0, len(vals), 12):
            out.append('      ' + ', '.join(vals[i:i + 12]) + ',')
        out.append('    ],')
    out.append('  ];')
    return '\n'.join(out)


def centroid(poly):
    xs = [p[0] for p in poly]
    ys = [p[1] for p in poly]
    return sum(xs) / len(xs), sum(ys) / len(ys)


# split the dark (ear band) and pink polygons by side; anything low and central is
# the nose, which belongs to the face rather than an ear
dark_ear_L, dark_ear_R, nose_polys = [], [], []
for poly in marks['dark']:
    cx, cy = centroid(poly)
    if cy > 30 and abs(cx - 45) < 6:
        nose_polys.append(poly)
    elif cx < 45:
        dark_ear_L.append(poly)
    else:
        dark_ear_R.append(poly)
pink_L = [p for p in marks['pink'] if centroid(p)[0] < 45]
pink_R = [p for p in marks['pink'] if centroid(p)[0] >= 45]

body_rows = []
for i in range(0, len(body_nums), 14):
    body_rows.append('    ' + ', '.join(body_nums[i:i + 14]) + ',')

print('tan %d, dark ear L %d R %d, nose %d, pink L %d R %d'
      % (len(marks['tan']), len(dark_ear_L), len(dark_ear_R), len(nose_polys),
         len(pink_L), len(pink_R)))

TEMPLATE = r'''/* Shiratama 白玉 - the ragdoll.

A separate art module from Mikan's, on purpose. Mikan is built from parameters;
Shiratama is TRACED off the two reference images in shots1/ (tools/rag_*.py), so the
two cats have nothing in common internally. Keeping them in one file meant every
ragdoll edit risked moving a Mikan pixel; here a ragdoll change cannot touch Mikan.

The traced silhouette is the single source of truth for the shape: it is filled, used
as the clip for every interior detail, and stroked on top. The fur notches, the ears
and the paws therefore always match the reference, and the interior can animate
inside it without ever pushing the outline around.

Select it with  ?style=ragdoll  (or ?breed=ragdoll).
*/
(function () {
  /* ---- silhouette, traced from the line art (tools/rag_final.py) -------------
   * 196 points in art coordinates: cat height 70 units, top at y = 9.07, the body
   * axis at x = 45. The two front-paw caps are cut out so they can lift. */
  const BODY_PTS = [
%BODY%
  ];

  /* ---- markings, traced off the colour reference (tools/rag_marks.py) -------
   * The tan points are a butterfly across the forehead and around both eyes, not a
   * band: sampling showed the forehead is cream at y 22 but tan at y 20. Ellipses
   * could not reproduce that, so these are the traced polygons. */
%TAN%
%EARDL%
%EARDR%
%PINKL%
%PINKR%
%NOSE%

  let BODY_D = null;
  function bodyPath() {
    if (BODY_D) return BODY_D;
    const n = (v) => (Math.round(v * 100) / 100).toString();
    let d = 'M' + n(BODY_PTS[0]) + ' ' + n(BODY_PTS[1]);
    for (let i = 2; i < BODY_PTS.length; i += 2) d += ' L' + n(BODY_PTS[i]) + ' ' + n(BODY_PTS[i + 1]);
    BODY_D = d + ' Z';
    return BODY_D;
  }

  /* ---- palette, sampled off the colour reference ---- */
  const PAL = {
    outline:   '#8B664B',
    outlineDk: '#6D4A33',
    cream:     '#FBF1E4',
    shade:     '#F1E2D2',
    mask:      '#D5B8A3',
    maskDk:    '#C9A488',
    tail:      '#DBB790',
    tailDk:    '#C09978',
    earIn:     '#F0B3A9',
    eyeRing:   '#D19853',
    eyeDark:   '#422C1F',
    pupil:     '#2A1A12',
    nose:      '#E8A0A0',
    mouth:     '#5A2E22',
    blush:     '#F4A9A0',
    white:     '#FFFFFF',
    // props shared with pet.js (tree, paper, keyboard, zzz)
    pink:      '#F7A0B4',
    bark:      '#A87850',
    barkDk:    '#86593A',
    leaf:      '#7FBD5C',
    leafDk:    '#5F9B43',
    leafLt:    '#A3D67F',
    paper:     '#FFFFFF',
    paperLn:   '#DCE3EC',
    key:       '#3A3F4A',
    keyTop:    '#59606E',
    zzz:       '#9AA9C0',
  };

  /* ---- rig frame: ground 79 and height 70 match Mikan's, so both cats read the
   * same size on screen ---- */
  const G = {
    cx: 45,
    ground: 79,
    bodyY: -11,
    headY: -43,          // head centre (45, 36)
    pawX: 7.85,
    pawY: -1.9,          // front paws at (45 +- 7.85, 77.1)
    tailX: 26.5,         // tail root inside the body at (71.5, 66)
    tailY: -13,
  };

  const BODY = { x: G.cx, y: G.ground + G.bodyY };
  const HEAD = { x: G.cx, y: G.ground + G.headY };
  const EYE_POS = { dx: 8.18, y: 33.95, gaze: 0.85 };
  const BASE_SCALE = 0.72;
  const HEAD_SCREEN = { x: G.cx, y: G.ground + (HEAD.y - G.ground) * BASE_SCALE };
  const TAIL_SEGMENTS = 18;

  const n = (v) => (Math.round(v * 100) / 100).toString();

  function path(d, fill, outlined, extra) {
    return '<path d="' + d + '" fill="' + fill + '"' + (outlined ? outAttr() : '') +
      ' ' + (extra || '') + '/>';
  }

  function ellipse(cx, cy, rx, ry, fill, outlined, extra) {
    return '<ellipse cx="' + n(cx) + '" cy="' + n(cy) + '" rx="' + n(rx) + '" ry="' + n(ry) +
      '" fill="' + fill + '"' + (outlined ? outAttr() : '') + ' ' + (extra || '') + '/>';
  }

  function stroke(d, colour, w, extra) {
    return '<path d="' + d + '" fill="none" stroke="' + colour + '" stroke-width="' + w +
      '" stroke-linecap="round" stroke-linejoin="round" ' + (extra || '') + '/>';
  }

  /* Contour weight: the reference's line is 4.5 px on an 807 px tall cat, i.e. 0.39
   * art units visible. paint-order keeps the fill over the stroke, so 0.8 shows 0.4. */
  function outAttr() {
    return 'stroke="' + PAL.outline + '" stroke-width="0.8" stroke-linejoin="round" ' +
      'paint-order="stroke"';
  }

  function polyPath(polys) {
    let d = '';
    for (const flat of polys) {
      d += 'M' + n(flat[0]) + ' ' + n(flat[1]);
      for (let i = 2; i < flat.length; i += 2) d += ' L' + n(flat[i]) + ' ' + n(flat[i + 1]);
      d += ' Z ';
    }
    return d;
  }

  /* helpers pet.js uses for the tree effect */
  function blob(x, y, w, h, r) {
    const pts = [];
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      pts.push([x + Math.sign(ca) * Math.pow(Math.abs(ca), 2 / r) * w,
                y + Math.sign(sa) * Math.pow(Math.abs(sa), 2 / r) * h]);
    }
    return pts;
  }

  function toSvg(pts, fill) {
    if (!pts || !pts.length) return '';
    let d = 'M' + n(pts[0][0]) + ' ' + n(pts[0][1]);
    for (let i = 1; i < pts.length; i++) d += ' L' + n(pts[i][0]) + ' ' + n(pts[i][1]);
    return '<path d="' + d + ' Z" fill="' + fill + '"/>';
  }

  const dilate = (pts, k) => pts.map((p) => [p[0] * k, p[1] * k]);

  /* ======================= pieces ======================= */

  /* The tan points, straight from the traced polygons, plus the traced nose. */
  function buildMask() {
    let s = path(polyPath(TAN_POLY), PAL.mask, false);
    if (NOSE_POLY.length) s += path(polyPath(NOSE_POLY), PAL.nose, false);
    return s;
  }

  /* The ear's own decoration: the thick dark band along its outer edge and the pink
   * inside. Both are traced, so the ear looks right; the ear's outer boundary is part
   * of the static silhouette, so these ride #earL / #earR and just flick. */
  function buildEarDeco(side) {
    const dark = side < 0 ? EAR_DARK_L : EAR_DARK_R;
    const pink = side < 0 ? EAR_PINK_L : EAR_PINK_R;
    let s = '';
    if (pink.length) s += path(polyPath(pink), PAL.earIn, false);
    if (dark.length) s += path(polyPath(dark), PAL.outlineDk, false);
    return s;
  }

  /* Eyes: the reference's are big dark discs with a thin warm ring and two
   * highlights. Iris measured 10.5 x 8.9 art units. */
  function buildFace() {
    let s = '';
    for (const side of [-1, 1]) {
      const id = side < 0 ? 'L' : 'R';
      const ex = HEAD.x + side * EYE_POS.dx;
      const ey = EYE_POS.y;
      s += '<g id="eye' + id + '" class="eye">';
      s += ellipse(ex, ey, 6.25, 5.45, PAL.outlineDk, false, 'opacity="0.85"');
      s += ellipse(ex, ey, 5.95, 5.15, PAL.eyeRing);
      s += ellipse(ex, ey - 0.1, 5.45, 4.65, PAL.eyeDark);
      s += '<g id="pupil' + id + '">';
      s += ellipse(ex, ey + 0.1, 3.30, 2.75, PAL.pupil);
      s += ellipse(ex - 1.70, ey - 1.55, 1.80, 1.60, PAL.white);
      s += ellipse(ex + side * 1.50, ey + 1.55, 0.82, 0.72, PAL.white, false, 'opacity="0.95"');
      s += '</g>';
      s += '</g>';
      s += '<g id="eye' + id + 'Shut" opacity="0">';
      s += stroke('M' + n(ex - 3.4) + ' ' + n(ey + 0.4) + ' Q' + n(ex) + ' ' + n(ey + 3.0) + ' ' +
        n(ex + 3.4) + ' ' + n(ey + 0.4), PAL.outlineDk, 1.15);
      s += '</g>';
      s += '<g id="blush' + id + '" opacity="0">';
      s += ellipse(ex + side * 2.6, ey + 5.4, 3.2, 1.8, PAL.blush, false, 'opacity="0.5"');
      s += '</g>';
    }
    // mouth: the reference's small pair of arcs below the nose
    const nx = HEAD.x;
    const ny = HEAD.y + 2.6;
    s += '<g id="mouthShut">';
    s += stroke('M' + n(nx) + ' ' + n(ny) + ' Q' + n(nx - 1.5) + ' ' + n(ny + 2.0) + ' ' +
      n(nx - 3.0) + ' ' + n(ny + 0.5), PAL.mouth, 0.6, 'opacity="0.85"');
    s += stroke('M' + n(nx) + ' ' + n(ny) + ' Q' + n(nx + 1.5) + ' ' + n(ny + 2.0) + ' ' +
      n(nx + 3.0) + ' ' + n(ny + 0.5), PAL.mouth, 0.6, 'opacity="0.85"');
    s += '</g>';
    s += '<g id="mouthOpenG" opacity="0">';
    s += path('M' + n(nx - 2.8) + ' ' + n(ny - 0.4) + ' Q' + n(nx) + ' ' + n(ny - 1.0) + ' ' +
      n(nx + 2.8) + ' ' + n(ny - 0.4) + ' C' + n(nx + 2.4) + ' ' + n(ny + 2.8) + ' ' +
      n(nx + 1.0) + ' ' + n(ny + 3.8) + ' ' + n(nx) + ' ' + n(ny + 3.8) + ' C' +
      n(nx - 1.0) + ' ' + n(ny + 3.8) + ' ' + n(nx - 2.4) + ' ' + n(ny + 2.8) + ' ' +
      n(nx - 2.8) + ' ' + n(ny - 0.4) + ' Z', PAL.mouth, false);
    s += ellipse(nx, ny + 2.6, 1.6, 1.0, PAL.pink, false);
    s += '</g>';
    // whiskers
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const wy = HEAD.y + 5.4 + i * 2.0;
        const wl = 7.6 - i * 0.9;
        s += stroke('M' + n(HEAD.x + side * 9.2) + ' ' + n(wy) +
          ' Q' + n(HEAD.x + side * (9.2 + wl * 0.5)) + ' ' + n(wy - 0.7 + i * 0.5) + ' ' +
          n(HEAD.x + side * (9.2 + wl)) + ' ' + n(wy - 1.8 + i * 0.9),
          PAL.outline, 0.4, 'opacity="0.38"');
      }
    }
    return s;
  }

  /* Front paw: the cap cut out of the silhouette, drawn on top so it lifts with the
   * arm (same idea as Mikan's separate paws). */
  function buildPaw(side) {
    const cx = G.cx + side * G.pawX;
    const cy = G.ground + G.pawY;
    const rx = 4.5;
    const ry = 2.75;
    let s = ellipse(cx, cy, rx, ry, PAL.cream, true);
    for (const k of [-0.4, 0.4]) {
      s += stroke('M' + n(cx + k * rx) + ' ' + n(cy - ry * 0.05) + ' L' + n(cx + k * rx) + ' ' +
        n(cy + ry * 0.6), PAL.shade, 0.7, 'opacity="0.9"');
    }
    return s;
  }

  /* Raised leg for grooming. The inner path must NOT be called armL/armR: those are
   * the wrapper groups, and a duplicate id makes pet.js drive the wrong element. */
  function buildArm(side) {
    const id = side < 0 ? 'L' : 'R';
    return '<path id="arm' + id + 'Out" fill="none" stroke="' + PAL.outline +
      '" stroke-width="4.6" stroke-linecap="round" opacity="0"/>' +
      '<path id="arm' + id + 'In" fill="none" stroke="' + PAL.cream +
      '" stroke-width="3.3" stroke-linecap="round" opacity="0"/>';
  }

  /* Tail: a solid tan plume, darker where the body hides it. Same segment chain as
   * Mikan's so pet.js can wag it. */
  function tailRadiusAt(i, t) {
    const mid = Math.sin(Math.PI * Math.min(1, Math.max(0, t * 1.12)));
    return 3.55 + mid * 1.75 - t * 0.55;
  }

  function mix(a, b, k) {
    const pa = parseInt(a.slice(1), 16);
    const pb = parseInt(b.slice(1), 16);
    const out = [];
    for (let sh = 16; sh >= 0; sh -= 8) {
      const ca = (pa >> sh) & 255;
      const cb = (pb >> sh) & 255;
      out.push(Math.round(ca + (cb - ca) * k));
    }
    return '#' + out.map((v) => (v < 16 ? '0' : '') + v.toString(16)).join('');
  }

  function buildTail() {
    const rim = 0.8;
    let s = '<g id="tailUnderG">';
    for (let i = 0; i < TAIL_SEGMENTS; i++) {
      const t = i / (TAIL_SEGMENTS - 1);
      s += '<circle id="tailUnder' + i + '" r="' + n(tailRadiusAt(i, t) + rim) +
        '" fill="' + PAL.outline + '"/>';
    }
    s += '</g>';
    for (let i = 0; i < TAIL_SEGMENTS; i++) {
      const t = i / (TAIL_SEGMENTS - 1);
      const dark = 1 - Math.min(1, t / 0.5);
      s += '<g id="tailSeg' + i + '"><circle r="' + n(tailRadiusAt(i, t)) + '" fill="' +
        mix(PAL.tail, PAL.tailDk, dark * 0.85) + '"/></g>';
    }
    return s;
  }

  /* ======================= assemble ======================= */

  function build(scene, defs) {
    const d = bodyPath();
    defs.innerHTML =
      '<clipPath id="clip-body"><path d="' + d + '"/></clipPath>' +
      '<clipPath id="clip-head"><path d="' + d + '"/></clipPath>';

    scene.innerHTML =
      '<g id="tailG">' + buildTail() + '</g>' +
      '<g id="bodyW">' +
        '<g clip-path="url(#clip-body)">' +
          path(d, PAL.cream, false) +
          ellipse(G.cx, 78, 26, 9, PAL.shade, false, 'opacity="0.5"') +
          '<g id="earL">' + buildEarDeco(-1) + '</g>' +
          '<g id="earR">' + buildEarDeco(1) + '</g>' +
          '<g id="headW">' + buildMask() + buildFace() + '</g>' +
        '</g>' +
        // the outline, drawn last and never animated: this IS the traced shape
        '<path d="' + d + '" fill="none" stroke="' + PAL.outline +
          '" stroke-width="1.15" stroke-linejoin="round"/>' +
        '<g id="haunchL"></g><g id="haunchR"></g>' +
        '<g id="pawL">' + buildPaw(-1) + '</g>' +
        '<g id="pawR">' + buildPaw(1) + '</g>' +
      '</g>' +
      '<g id="limbs">' +
        '<g id="armL">' + buildArm(-1) + '</g>' +
        '<g id="armR">' + buildArm(1) + '</g>' +
      '</g>';
  }

  window.MikanArtRagdoll = {
    PIXEL: false,
    configure: () => {},
    breeds: () => ['ragdoll'],
    PAL,
    EYE: { iris: PAL.eyeRing, irisShade: PAL.eyeRing, pupil: PAL.pupil },
    EYE_POS,
    EAR_PIVOT: { dx: 10.2, y: 21 },
    MOUTH: { x: HEAD.x, y: HEAD.y + 4.5 },
    SHOULDER: { L: { x: 37, y: 60 }, R: { x: 53, y: 60 } },
    TAIL_LEN: 10.1,
    TAIL_CURVE: [0.05, 0.05],
    TAIL_ANGLE_OFFSET: -12,
    TAIL_Y_OFF: 0,
    G,
    BODY,
    HEAD,
    BASE_SCALE,
    HEAD_SCREEN,
    TAIL_SEGMENTS,
    build,
    blob,
    dilate,
    toSvg,
  };
})();
'''

out = (TEMPLATE
       .replace('%BODY%', '\n'.join(body_rows))
       .replace('%TAN%', polys_js('TAN_POLY', marks['tan']))
       .replace('%EARDL%', polys_js('EAR_DARK_L', dark_ear_L))
       .replace('%EARDR%', polys_js('EAR_DARK_R', dark_ear_R))
       .replace('%PINKL%', polys_js('EAR_PINK_L', pink_L))
       .replace('%PINKR%', polys_js('EAR_PINK_R', pink_R))
       .replace('%NOSE%', polys_js('NOSE_POLY', nose_polys)))
io.open('src/art-ragdoll.js', 'w', encoding='utf-8', newline='\n').write(out)
print('wrote src/art-ragdoll.js (%d lines)' % len(out.splitlines()))
