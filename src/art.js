/* Mikan — smooth vector rig for an orange tabby.
 * Same 90x90 viewBox, same group ids and pivot points as the pixel rig, so
 * pet.js / behavior.js drive it unchanged. Shapes are cubic "squircles"
 * with a thin warm outline drawn behind the fill (paint-order: stroke).
 */
(function () {
  const PAL = {
    outline: '#A3511F',
    fur:     '#F7A84F',
    furDk:   '#E4862C',
    furLt:   '#FFC77E',
    stripe:  '#D9742A',
    cream:   '#FFF6EA',
    creamDk: '#EFD7BC',
    toe:     '#E9C3A0',
    nose:    '#F28D8D',
    earIn:   '#F9B6AB',
    white:   '#FFFFFF',
    blush:   '#F79A8C',
    pink:    '#F7A0B4',
    bark:    '#9C6B45',
    barkDk:  '#7B5133',
    leaf:    '#7FBD5C',
    leafDk:  '#5F9B43',
    leafLt:  '#A3D67F',
    paper:   '#FFFFFF',
    paperLn: '#DCE3EC',
    key:     '#3A3F4A',
    keyTop:  '#59606E',
    zzz:     '#8A9BB5',
  };

  // Eye colourways. "amber" is what real orange tabbies usually have.
  const EYES = {
    amber:  { iris: '#F5B942', irisDk: '#D28C1E', pupil: '#2B1B12' },
    copper: { iris: '#D98B45', irisDk: '#B06420', pupil: '#2B1B12' },
    bean:   { iris: '#2B1B12', irisDk: '#2B1B12', pupil: '#2B1B12' },
    green:  { iris: '#86C56B', irisDk: '#5E9E48', pupil: '#2B1B12' },
  };

  const params = new URLSearchParams(location.search);
  const EYE = EYES[params.get('eyes')] || EYES.amber;

  // ---------------------------------------------------------------- geometry

  const G = {
    cx: 45,
    ground: 79,
    bodyY: -17,
    headY: -44,
    pawX: 7.5,
    pawY: -2.5,
    haunchX: 13.5,
    haunchY: -7.5,
    tailX: 9,
    tailY: -9,
  };

  const BODY = { x: G.cx, y: G.ground + G.bodyY };     // (45, 62)
  const HEAD = { x: G.cx, y: G.ground + G.headY };     // (45, 35)
  const BASE_SCALE = 0.72;
  const HEAD_SCREEN = { x: G.cx, y: G.ground + (HEAD.y - G.ground) * BASE_SCALE };

  // ---------------------------------------------------------------- helpers

  const n = (v) => (Math.round(v * 100) / 100).toString();

  // Rounded blob from four cubic arcs. k = 0.552 is an ellipse; higher is
  // squarer. kb lets the bottom be flatter than the top (a sitting body).
  function squircle(cx, cy, rx, ry, k, kb) {
    if (kb === undefined) kb = k;
    const T = `${n(cx)} ${n(cy - ry)}`;
    const R = `${n(cx + rx)} ${n(cy)}`;
    const B = `${n(cx)} ${n(cy + ry)}`;
    const L = `${n(cx - rx)} ${n(cy)}`;
    return (
      `M${T} C${n(cx + rx * k)} ${n(cy - ry)} ${n(cx + rx)} ${n(cy - ry * k)} ${R} ` +
      `C${n(cx + rx)} ${n(cy + ry * kb)} ${n(cx + rx * kb)} ${n(cy + ry)} ${B} ` +
      `C${n(cx - rx * kb)} ${n(cy + ry)} ${n(cx - rx)} ${n(cy + ry * kb)} ${L} ` +
      `C${n(cx - rx)} ${n(cy - ry * k)} ${n(cx - rx * k)} ${n(cy - ry)} ${T}Z`
    );
  }

  const OUT = `stroke="${PAL.outline}" stroke-width="1.15" stroke-linejoin="round" paint-order="stroke"`;

  function path(d, fill, outlined, extra) {
    return `<path d="${d}" fill="${fill}" ${outlined ? OUT : ''} ${extra || ''}/>`;
  }

  function ellipse(cx, cy, rx, ry, fill, outlined, extra) {
    return `<ellipse cx="${n(cx)}" cy="${n(cy)}" rx="${n(rx)}" ry="${n(ry)}" fill="${fill}" ${outlined ? OUT : ''} ${extra || ''}/>`;
  }

  function stroke(d, color, w, extra) {
    return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra || ''}/>`;
  }

  // ---------------------------------------------------------------- pieces

  function buildBody(d) {
    let s = path(d, PAL.fur, true);
    s += `<g clip-path="url(#clip-body)">`;
    // soft form shading, lower right
    s += ellipse(BODY.x + 7, BODY.y + 6, 12, 13, PAL.furDk, false, 'opacity="0.35"');
    // chest / belly
    s += ellipse(BODY.x, BODY.y + 4.5, 9, 10.5, PAL.cream);
    // tabby chevrons on the flanks
    for (let i = 0; i < 3; i++) {
      const y = BODY.y - 8 + i * 6;
      s += stroke(`M${n(BODY.x - 16)} ${n(y)} L${n(BODY.x - 11)} ${n(y + 2.6)}`, PAL.stripe, 2.1);
      s += stroke(`M${n(BODY.x + 16)} ${n(y)} L${n(BODY.x + 11)} ${n(y + 2.6)}`, PAL.stripe, 2.1);
    }
    s += `</g>`;
    return s;
  }

  function buildHaunch(side) {
    const cx = BODY.x + side * G.haunchX;
    const cy = G.ground + G.haunchY;
    let s = ellipse(cx, cy, 7.2, 7.5, PAL.furDk, true);
    s += ellipse(cx - side * 0.5, cy + 1.2, 4.6, 4.8, PAL.fur);
    return s;
  }

  function buildPaw(side) {
    const cx = BODY.x + side * G.pawX;
    const cy = G.ground - 3.6;
    let s = ellipse(cx, cy, 4.8, 3.7, PAL.cream, true);
    // toe lines
    s += stroke(`M${n(cx - 1.4)} ${n(cy + 0.4)} L${n(cx - 1.4)} ${n(cy + 2.6)}`, PAL.toe, 0.8);
    s += stroke(`M${n(cx + 1.4)} ${n(cy + 0.4)} L${n(cx + 1.4)} ${n(cy + 2.6)}`, PAL.toe, 0.8);
    return s;
  }

  function earPath(side, inset) {
    const bx = HEAD.x + side * 9.5;
    const by = HEAD.y - 9;
    const half = 5.6 - inset * 2.1;
    const tipX = bx + side * 2.0;
    const tipY = by - 12.6 + inset * 4.2;
    const baseY = by + 2.5;
    const xA = bx - half;
    const xB = bx + half;
    const bow = 1.3;
    return (
      `M${n(xA)} ${n(baseY)} ` +
      `Q${n(xA + (tipX - xA) * 0.45 - bow)} ${n(baseY + (tipY - baseY) * 0.55)} ${n(tipX - 1.7)} ${n(tipY + 2.4)} ` +
      `Q${n(tipX)} ${n(tipY - 0.9)} ${n(tipX + 1.7)} ${n(tipY + 2.4)} ` +
      `Q${n(xB + (tipX - xB) * 0.45 + bow)} ${n(baseY + (tipY - baseY) * 0.55)} ${n(xB)} ${n(baseY)} Z`
    );
  }

  function buildEar(side) {
    let s = path(earPath(side, 0), PAL.fur, true);
    s += path(earPath(side, 1), PAL.earIn, false);
    return s;
  }

  function buildHead(d) {
    let s = path(d, PAL.fur, true);
    s += `<g clip-path="url(#clip-head)">`;
    // top-light
    s += ellipse(HEAD.x - 3, HEAD.y - 9, 9, 3.4, PAL.white, false, 'opacity="0.16"');
    // tabby "M"
    s += stroke(`M${n(HEAD.x - 5.2)} ${n(HEAD.y - 11.5)} L${n(HEAD.x - 4)} ${n(HEAD.y - 6.5)}`, PAL.stripe, 1.8);
    s += stroke(`M${n(HEAD.x)} ${n(HEAD.y - 12.3)} L${n(HEAD.x)} ${n(HEAD.y - 6.2)}`, PAL.stripe, 1.8);
    s += stroke(`M${n(HEAD.x + 5.2)} ${n(HEAD.y - 11.5)} L${n(HEAD.x + 4)} ${n(HEAD.y - 6.5)}`, PAL.stripe, 1.8);
    s += stroke(`M${n(HEAD.x - 10.5)} ${n(HEAD.y - 8.5)} L${n(HEAD.x - 8)} ${n(HEAD.y - 6.2)}`, PAL.stripe, 1.6);
    s += stroke(`M${n(HEAD.x + 10.5)} ${n(HEAD.y - 8.5)} L${n(HEAD.x + 8)} ${n(HEAD.y - 6.2)}`, PAL.stripe, 1.6);
    // cheek stripes
    s += stroke(`M${n(HEAD.x - 14)} ${n(HEAD.y + 1)} L${n(HEAD.x - 10.5)} ${n(HEAD.y + 2)}`, PAL.stripe, 1.6);
    s += stroke(`M${n(HEAD.x - 13.5)} ${n(HEAD.y + 4.2)} L${n(HEAD.x - 10.8)} ${n(HEAD.y + 4.6)}`, PAL.stripe, 1.4);
    s += stroke(`M${n(HEAD.x + 14)} ${n(HEAD.y + 1)} L${n(HEAD.x + 10.5)} ${n(HEAD.y + 2)}`, PAL.stripe, 1.6);
    s += stroke(`M${n(HEAD.x + 13.5)} ${n(HEAD.y + 4.2)} L${n(HEAD.x + 10.8)} ${n(HEAD.y + 4.6)}`, PAL.stripe, 1.4);
    // muzzle
    s += ellipse(HEAD.x, HEAD.y + 6.8, 7.6, 4.9, PAL.cream);
    s += `</g>`;
    // nose: small rounded wedge
    const nx = HEAD.x;
    const ny = HEAD.y + 4.6;
    s += path(`M${n(nx - 1.7)} ${n(ny - 0.7)} L${n(nx + 1.7)} ${n(ny - 0.7)} Q${n(nx)} ${n(ny + 2.2)} ${n(nx - 1.7)} ${n(ny - 0.7)} Z`, PAL.nose, false);
    // mouth: little "w"
    s += stroke(`M${n(nx)} ${n(ny + 1.3)} Q${n(nx - 1.3)} ${n(ny + 3.4)} ${n(nx - 2.9)} ${n(ny + 2.2)}`, PAL.outline, 0.75, 'opacity="0.7"');
    s += stroke(`M${n(nx)} ${n(ny + 1.3)} Q${n(nx + 1.3)} ${n(ny + 3.4)} ${n(nx + 2.9)} ${n(ny + 2.2)}`, PAL.outline, 0.75, 'opacity="0.7"');
    // whiskers
    for (let i = 0; i < 3; i++) {
      const y = HEAD.y + 4.5 + i * 2.1;
      const len = 6 - i * 0.8;
      const lift = (1 - i) * 0.9;
      s += stroke(`M${n(HEAD.x - 8.5)} ${n(y)} L${n(HEAD.x - 8.5 - len)} ${n(y - lift)}`, PAL.outline, 0.6, 'opacity="0.38"');
      s += stroke(`M${n(HEAD.x + 8.5)} ${n(y)} L${n(HEAD.x + 8.5 + len)} ${n(y - lift)}`, PAL.outline, 0.6, 'opacity="0.38"');
    }
    return s;
  }

  function buildFace() {
    let s = '';
    for (const side of [-1, 1]) {
      const id = side < 0 ? 'L' : 'R';
      const ex = HEAD.x + side * 6.2;
      const ey = HEAD.y;
      s += `<g id="eye${id}" class="eye">`;
      s += ellipse(ex, ey, 3.9, 4.6, EYE.irisDk);
      s += ellipse(ex, ey - 0.3, 3.2, 3.8, EYE.iris);
      s += `<g id="pupil${id}">`;
      s += ellipse(ex, ey + 0.3, 2.2, 3.2, EYE.pupil);
      s += `<circle cx="${n(ex - 1.3)}" cy="${n(ey - 1.6)}" r="1.1" fill="${PAL.white}"/>`;
      s += `<circle cx="${n(ex + 1.0)}" cy="${n(ey + 1.5)}" r="0.5" fill="${PAL.white}" opacity="0.8"/>`;
      s += `</g>`;
      s += `</g>`;
      // closed: a happy arc
      s += `<g id="eye${id}Shut" opacity="0">`;
      s += stroke(`M${n(ex - 3.6)} ${n(ey + 0.9)} Q${n(ex)} ${n(ey - 3.2)} ${n(ex + 3.6)} ${n(ey + 0.9)}`, EYE.pupil, 1.4);
      s += `</g>`;
      s += `<g id="blush${id}" opacity="0">`;
      s += ellipse(HEAD.x + side * 10, HEAD.y + 5.2, 2.9, 1.6, PAL.blush, false, 'opacity="0.85"');
      s += `</g>`;
    }
    return s;
  }

  const TAIL_SEGMENTS = 13;

  function buildTail() {
    let s = '';
    for (let i = 0; i < TAIL_SEGMENTS; i++) {
      const r = 3.3 - i * 0.07;
      const last = i === TAIL_SEGMENTS - 1;
      const core = last ? PAL.cream : i % 3 === 2 ? PAL.stripe : PAL.fur;
      s += `<g id="tailSeg${i}">`;
      s += `<circle r="${n(r + 0.6)}" fill="${PAL.outline}"/>`;
      s += `<circle r="${n(r)}" fill="${core}"/>`;
      s += `</g>`;
    }
    return s;
  }

  // ---------------------------------------------------------------- assemble

  function build(scene, defs) {
    const bodyD = squircle(BODY.x, BODY.y, 16.5, 15.5, 0.62, 0.9);
    const headD = squircle(HEAD.x, HEAD.y, 15, 13.5, 0.74, 0.82);

    defs.innerHTML =
      `<clipPath id="clip-body"><path d="${bodyD}"/></clipPath>` +
      `<clipPath id="clip-head"><path d="${headD}"/></clipPath>`;

    scene.innerHTML = `
      <g id="tailG">${buildTail()}</g>
      <g id="bodyW">
        <g id="haunchL">${buildHaunch(-1)}</g>
        <g id="haunchR">${buildHaunch(1)}</g>
        <g id="bodyG">${buildBody(bodyD)}</g>
        <g id="pawL">${buildPaw(-1)}</g>
        <g id="pawR">${buildPaw(1)}</g>
      </g>
      <g id="headW">
        <g id="earL">${buildEar(-1)}</g>
        <g id="earR">${buildEar(1)}</g>
        <g id="headG">${buildHead(headD)}</g>
        <g id="faceG">${buildFace()}</g>
      </g>
    `;
  }

  // Soft-shape primitives used by pet.js for the tree.
  function blob(cx, cy, rx, ry) {
    return { cx, cy, rx, ry };
  }
  function dilate(s, pad) {
    return { cx: s.cx, cy: s.cy, rx: s.rx + pad, ry: s.ry + pad };
  }
  function toSvg(s, fill, opacity) {
    return ellipse(s.cx, s.cy, s.rx, s.ry, fill, false, opacity === undefined ? '' : `opacity="${opacity}"`);
  }

  window.MikanArtSmooth = {
    PIXEL: false,
    PAL,
    EYE,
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
    squircle,
  };
})();
