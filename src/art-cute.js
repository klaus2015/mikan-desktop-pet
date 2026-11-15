/* Mikan 闂?reference-matched chibi rig.
 *
 * Proportions are taken from measurements of shots/image_*.png, normalized by
 * the cat's total height H (ear tip to ground):
 *
 *   head width   0.64 H        head height  0.42 H
 *   eye centres  0.76 down the head           eye separation 0.21 H
 *   eye (iris)   0.12 H tall                  muzzle top flush with eye bottom
 *   body width   0.63 H at the hips
 *
 * So: a big striped dome of a head with a small face low on it, a pear body,
 * and a thick banded tail with a cream tip.
 */
(function () {
  const BASE_PAL = {
    // Sampled from the reference painting (tools/pal_extract.py): its contour is a
    // near-black brown, luminance 35, against stripes at 128. Ours used to be
    // #D9803A (luminance 142) - only 5.6 away from the stripes - so nothing was
    // actually outlined and shapes merged into each other.
    outline: '#BA6523',
    outlineDk: '#9A4E16',
    fur:     '#F5A34C',
    furDk:   '#E8913C',
    furLt:   '#FBC079',
    stripe:  '#D07C2E',
    stripeDk:'#C4702C',
    cream:   '#FDF4E8',
    creamDk: '#EFDCC6',
    tan:     '#F0D6BC',
    nose:    '#F08C8C',
    mouth:   '#5A2E22',
    tongue:  '#EF7E7E',
    earIn:   '#F7B3B3',
    white:   '#FFFFFF',
    blush:   '#F9A08E',
    pink:    '#F7A0B4',
    bark:    '#A87850',
    barkDk:  '#86593A',
    leaf:    '#7FBD5C',
    leafDk:  '#5F9B43',
    leafLt:  '#A3D67F',
    paper:   '#FFFFFF',
    paperLn: '#DCE3EC',
    key:     '#3A3F4A',
    keyTop:  '#59606E',
    zzz:     '#9AA9C0',
    // accent = the "point" colour on colour-pointed breeds (mask, ears, tail)
    accent:  '#D07C2E',
    accentDk:'#C4702C',
  };

  /* Coat definitions. */
  const BREEDS = {
    tabby: {
      pattern: 'stripes',
      eye: 'amber',
      geo: 'smooth',
    },
  };

  const EYES = {
    amber:  { iris: '#F3B540', irisShade: '#DA8D2A', pupil: '#241812' },
    copper: { iris: '#D98B45', irisShade: '#B06420', pupil: '#241812' },
    green:  { iris: '#9BC46B', irisShade: '#6E9E48', pupil: '#241812' },
    gold:   { iris: '#E0A850', irisShade: '#BE8636', pupil: '#2A1A12' },
    bean:   { iris: '#241812', irisShade: '#241812', pupil: '#241812' },
  };

  const params = new URLSearchParams(location.search);
  let BREED, PAL, EYE, BEAN, GEO_CUR;

  /** Re-resolve every breed-dependent constant. Safe to call at runtime: the
   *  next build() call repaints with the new coat. */
  function configure(breedName) {
    BREED = BREEDS[breedName] || BREEDS.tabby;
    PAL = Object.assign({}, BASE_PAL, BREED.pal || {});
    EYE = EYES[params.get('eyes')] || EYES[BREED.eye] || EYES.amber;
    BEAN = EYE === EYES.bean;
    GEO_CUR = GEO[BREED.geo || 'smooth'] || GEO.smooth;
    HEAD_RX = GEO_CUR.headRX;
    HEAD_RY = GEO_CUR.headRY;
    HEAD_K = GEO_CUR.headK;
    HEAD_KB = GEO_CUR.headKB;
    TAIL_OFFSET = 30 + (GEO_CUR.tailAngleOff || 0);
    TAIL_CURVE_CUR = GEO_CUR.tailCurve || [-0.28, -0.34];
    TAIL_LEN_CUR = GEO_CUR.tailLen || 10.5;
    TAIL_Y_OFF = GEO_CUR.tailYOff || 0;
    checkFrozenGEO();
  }

  /* Mikan's geometry is the approved design and is not supposed to change.
   * Twice now a sweep aimed at an alternate silhouette used a regex with no anchor and
   * rewrote the smooth line too 闂?the second time it moved Mikan's eyes 35px up
   * onto the forehead stripes and nobody noticed for five rounds. This complains
   * loudly if anything drifts, so a bad bulk edit is caught the moment the art
   * is built rather than in a screenshot a week later.
   *
   * If a change to Mikan is genuinely intended, edit APPROVED_MIKAN and the
   * blocking comment above GEO together. */
  const APPROVED_MIKAN = {
    headRX: 21.0, eyeDX: 6.8, eyeDY: -1.0, headRY: 17.5, headK: 0.60, headKB: 0.66,
    sh: 9.4, hip: 15.4, top: 52.5, haunch: 13.0, haunchR: 6.6,
    haunchShadeX: 4.6, haunchShadeY: 4.3,
    tailLen: 11.45, tailAngleOff: 5.22, tailRimFrom: 0, tailPlainFrom: 0,
    tailShadeFrom: 0.52, tailShade: 0.5, outlineW: 0.8,
  };

  function checkFrozenGEO() {
    const drift = [];
    for (const k in APPROVED_MIKAN) {
      const want = APPROVED_MIKAN[k];
      const got = GEO.smooth[k];
      if (got === undefined ? want !== undefined : Math.abs(got - want) > 1e-9) {
        drift.push(`${k}: ${got} (approved ${want})`);
      }
    }
    for (const k in GEO.smooth) {
      if (!(k in APPROVED_MIKAN)) drift.push(`${k}: ${GEO.smooth[k]} (new key)`);
    }
    if (!drift.length) return;
    const msg = `[art] MIKAN GEOMETRY DRIFTED - ${drift.join(', ')}`;
    if (typeof console !== 'undefined' && console.error) console.error(msg);
    const api = typeof window !== 'undefined' && window.mikanAPI;
    if (api && api.reportArt) api.reportArt(msg);
    // Visible in the window too, so a screenshot carries the evidence.
    if (typeof document !== 'undefined' && document.body) {
      document.body.dataset.geoDrift = '1';
    }
    if (typeof console !== 'undefined' && console.error) console.error(msg);
    // Show it in the window too, so a screenshot carries the evidence.
    if (typeof document !== 'undefined' && document.body) {
      document.body.dataset.geoDrift = '1';
    }
  }

  /* Traced from the reference by tools/trace_body.py. Radius in art
   * units per 2 degrees about the body centre, 0 deg = +x, clockwise in
   * screen space (y is down). A hand-painted fur edge cannot be
   * reproduced by parameterised tufts, so where this is trustworthy the
   * body follows it verbatim. Regenerate rather than hand-edit. */
  /* Traced from the reference by tools/trace_head.py - crown and ear
   * region, radius in art units per 2 degrees about the head centre.
   * Regenerate rather than hand-edit. */


  // ---------------------------------------------------------------- geometry

  const G = {
    cx: 45,
    ground: 79,
    bodyY: -11,
    headY: -40.5,      // head centre (45, 38.5)
    pawX: 5.8,
    pawY: -2.4,
    tailX: 6.0,
    tailY: -11.0,
  };

  /* The silhouette geometry. Anything that derives from the head curve (ear
   * anchors, cheek fringe) follows automatically, but the hand-placed
   * stripes/muzzle are authored against HEAD_RX/HEAD_RY and were retuned along
   * with it.
   *
   * ---- MIKAN IS FROZEN ----------------------------------------------------
   * These numbers are the approved design. Do NOT retune them. The eye pair has
   * already been dragged from eyeDY -1.0 to -6.8 twice by regex sweeps that
   * matched the whole GEO table instead of a single anchored field, which pushed
   * Mikan's eyes up onto the forehead stripes.
   *
   * APPROVED VALUES (asserted at startup, see checkFrozenGEO below):
   *   headRX 21.0   headRY 17.5   headK 0.60   headKB 0.66   eyeDX 6.8
   *   eyeDY -1.0    sh 9.4        hip 15.4     top 52.5      haunch 13.0
   *   haunchR 6.6   haunchShadeX 4.6           haunchShadeY 4.3
   *   tailLen 11.45 tailAngleOff 5.22         tailRimFrom 0     tailPlainFrom 0
   *
   * Always anchor a replacement to the exact field, e.g.
   *   -replace 'eyeDY: -1\.0,', 'eyeDY: -1.0,'
   * never a bare 'eyeDY: -?[0-9.]+'.
   * -----------------------------------------------------------------------*/
  const GEO = {
    smooth: { headRX: 21.0, eyeDX: 6.8, eyeDY: -1.0, headRY: 17.5, headK: 0.60, headKB: 0.66,
              sh: 9.4, hip: 15.4, top: 52.5, haunch: 13.0, haunchR: 6.6,
              haunchShadeX: 4.6, haunchShadeY: 4.3,
              /* The tail. tailX (in G below) buries the root inside the body;
               * tailLen and tailAngleOff are solved by tools/tail_solve.py so the
               * tip stays at the same point while more of the base hides behind
               * the hip. tailRimFrom / tailPlainFrom keep the rim and the stripe
               * bands out of the buried stretch: they used to land exactly on the
               * junction and read as the tail lying on top of the body. */
              tailLen: 11.45, tailAngleOff: 5.22, tailRimFrom: 0, tailPlainFrom: 0,
              // the tail is in the body's shade over this stretch (0..1 of its length)
              tailShadeFrom: 0.52, tailShade: 0.5,
              // 0.8 matches the reference: its contour is 4.5 px on an 807 px cat
              // (0.39 art units), and paint-order="stroke" shows only the outer
              // half of the stroke, so 0.8 gives a 0.40 unit visible line.
              outlineW: 0.8 },

  };

  const BODY = { x: G.cx, y: G.ground + G.bodyY };
  const HEAD = { x: G.cx, y: G.ground + G.headY };
  let HEAD_RX = 21.0;
  let HEAD_RY = 17.5;
  let HEAD_K = 0.60;
  let HEAD_KB = 0.66;
  const EYE_POS = { dx: 6.8, y: HEAD.y - 1.0, gaze: 0.8 };
  let TAIL_OFFSET = 30;
  let TAIL_CURVE_CUR = [-0.28, -0.34];
  let TAIL_LEN_CUR = 10.5;
  let TAIL_Y_OFF = 0;
  const BASE_SCALE = 0.72;
  const HEAD_SCREEN = { x: G.cx, y: G.ground + (HEAD.y - G.ground) * BASE_SCALE };

  // resolve the breed now that GEO and the mutable head dimensions exist
  configure(params.get('breed') || 'tabby');

  // ---------------------------------------------------------------- helpers

  const n = (v) => (Math.round(v * 100) / 100).toString();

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


  // Computed on demand: OUT cannot be a module-level const because configure()
  // runs before this point in the file, and reading it then throws (TDZ).
  function outAttr() {
    const w = GEO_CUR && GEO_CUR.outlineW !== undefined ? GEO_CUR.outlineW : 0.8;
    return `stroke="${PAL.outline}" stroke-width="${w}" stroke-linejoin="round" paint-order="stroke"`;
  }

  function path(d, fill, outlined, extra) {
    return `<path d="${d}" fill="${fill}" ${outlined ? outAttr() : ''} ${extra || ''}/>`;
  }

  function ellipse(cx, cy, rx, ry, fill, outlined, extra) {
    return `<ellipse cx="${n(cx)}" cy="${n(cy)}" rx="${n(rx)}" ry="${n(ry)}" fill="${fill}" ${outlined ? outAttr() : ''} ${extra || ''}/>`;
  }

  function stroke(d, color, w, extra) {
    return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra || ''}/>`;
  }

  // ---------------------------------------------------------------- pieces

  // Torso: a narrow pear. The width at the bottom comes from the two haunch
  // lobes, NOT from the torso itself (that is what the reference does).
  function bodyPath() {
    const bx = G.cx;
    const sh = GEO_CUR.sh;
    const hip = GEO_CUR.hip;
    const top = GEO_CUR.top;
    const ground = 79;
    const bIn = GEO_CUR.bottomInset === undefined ? 7.2 : GEO_CUR.bottomInset;
    return (
      `M${n(bx - sh)} ${n(top + 6)} ` +
      `C${n(bx - sh)} ${n(top + 1)} ${n(bx - sh + 3)} ${n(top)} ${n(bx)} ${n(top)} ` +
      `C${n(bx + sh - 3)} ${n(top)} ${n(bx + sh)} ${n(top + 1)} ${n(bx + sh)} ${n(top + 6)} ` +
      `C${n(bx + sh + 4)} ${n(top + 14)} ${n(bx + hip + 2)} ${n(top + 20)} ${n(bx + hip)} ${n(ground - 8)} ` +
      `C${n(bx + hip)} ${n(ground - 2)} ${n(bx + hip - 5)} ${n(ground)} ${n(bx + hip - bIn)} ${n(ground)} ` +
      // curved underside: the fur drapes between the paws instead of ending on
      // a flat ruler-straight line
      `Q${n(bx)} ${n(ground - (GEO_CUR.bellyLift === undefined ? 0 : GEO_CUR.bellyLift))} ${n(bx - hip + bIn)} ${n(ground)} ` +
      `C${n(bx - hip + 5)} ${n(ground)} ${n(bx - hip)} ${n(ground - 2)} ${n(bx - hip)} ${n(ground - 8)} ` +
      `C${n(bx - hip - 2)} ${n(top + 20)} ${n(bx - sh - 4)} ${n(top + 14)} ${n(bx - sh)} ${n(top + 6)} Z`
    );
  }

  function buildBody(d) {
    let s = path(d, PAL.fur, true);
    s += `<g clip-path="url(#clip-body)">`;
    s += ellipse(BODY.x + 8, BODY.y + 1, 8, 12, PAL.furDk, false, 'opacity="0.16"');
    s += ellipse(BODY.x, BODY.y + 3.0, 7.0, 9.6, PAL.cream);
    // flank stripes
    for (let i = 0; i < 3; i++) {
      const y = 55 + i * 5.2;
      const x0 = BODY.x - 13.2 + i * 0.5;
      s += stroke(`M${n(x0)} ${n(y)} Q${n(x0 + 2.4)} ${n(y + 1.3)} ${n(x0 + 3.9)} ${n(y + 3.2)}`, PAL.stripe, 1.5);
      s += stroke(`M${n(2 * BODY.x - x0)} ${n(y)} Q${n(2 * BODY.x - x0 - 2.4)} ${n(y + 1.3)} ${n(2 * BODY.x - x0 - 3.9)} ${n(y + 3.2)}`, PAL.stripe, 1.5);
    }
    // soft shadow where each haunch tucks under the torso (no hard line)
    s += ellipse(BODY.x - 11.6, 70.4, 5.0, 6.2, PAL.furDk, false, 'opacity="0.22"');
    s += ellipse(BODY.x + 11.6, 70.4, 5.0, 6.2, PAL.furDk, false, 'opacity="0.22"');
    s += `</g>`;
    return s;
  }

  /* Long-haired chest: a scalloped ruff hanging under the chin. It lives in
   * the head layer so it overlaps the chest instead of being clipped away by
   * the torso outline; scallops are what read as fur at this size. */
  // The haunches sit BEHIND the torso: they only bulge out at the bottom
  // corners, and a fold line on the torso reads as where they tuck under.
  function buildHaunch(side) {
    const cx = BODY.x + side * GEO_CUR.haunch;
    const cy = 71.6;
    const hr = GEO_CUR.haunchR;
    let s = ellipse(cx, cy, hr, hr * 0.955, PAL.fur, true);
    s += ellipse(cx - side * 0.6, cy + 0.9, GEO_CUR.haunchShadeX, GEO_CUR.haunchShadeY, PAL.furDk, false, 'opacity="0.28"');
    return s;
  }

  // A raised front leg: the rig redraws this path from the shoulder to the
  // paw each frame, so the paw never floats on its own during grooming.
  function buildArm(side) {
    const id = side < 0 ? 'L' : 'R';
    return `<path id="arm${id}Out" fill="none" stroke="${PAL.outline}" stroke-width="4.3" stroke-linecap="round" opacity="0"/>` +
      // id must not clash with the <g id="armL/armR"> wrapper: the rig looks the
      // inner stroke up by id, and a duplicate made it find the wrapper instead
      `<path id="arm${id}In" fill="none" stroke="${PAL.fur}" stroke-width="3.1" stroke-linecap="round" opacity="0"/>`;
  }

  function buildPaw(side) {
    // the reference's front paws are big rounded pads, not small white eggs
    const pdx = GEO_CUR.pawX === undefined ? G.pawX : GEO_CUR.pawX;
    const prx = GEO_CUR.pawRX || 4.3;
    const pry = GEO_CUR.pawRY || 2.9;
    const cx = BODY.x + side * pdx;
    const cy = G.ground - pry * 0.62;
    let s = ellipse(cx, cy, prx, pry, PAL.cream, true);
    {
      const toe = prx * 0.26;
      s += stroke(`M${n(cx - toe)} ${n(cy + 0.1)} L${n(cx - toe)} ${n(cy + pry * 0.5)}`, PAL.creamDk, 0.65);
      s += stroke(`M${n(cx + toe)} ${n(cy + 0.1)} L${n(cx + toe)} ${n(cy + pry * 0.5)}`, PAL.creamDk, 0.65);
    }
    return s;
  }

  // --- head surface sampling -------------------------------------------------
  // The head's top corners are a cubic; solve it for the point at a given y so
  // the ear anchors land exactly on the silhouette (that is what removes the
  // seam 闂?the ear's stroke starts on the outline, not inside the fur).
  function headCornerPoint(side, t) {
    const k = 0.60;
    const P0 = { x: HEAD.x, y: HEAD.y - HEAD_RY };
    const P1 = { x: HEAD.x + side * HEAD_RX * k, y: HEAD.y - HEAD_RY };
    const P2 = { x: HEAD.x + side * HEAD_RX, y: HEAD.y - HEAD_RY * k };
    const P3 = { x: HEAD.x + side * HEAD_RX, y: HEAD.y };
    const u = 1 - t;
    return {
      x: u * u * u * P0.x + 3 * u * u * t * P1.x + 3 * u * t * t * P2.x + t * t * t * P3.x,
      y: u * u * u * P0.y + 3 * u * u * t * P1.y + 3 * u * t * t * P2.y + t * t * t * P3.y,
    };
  }

  function headSurfaceAt(side, yTarget) {
    let best = null;
    let bd = 1e9;
    for (let i = 0; i <= 80; i++) {
      const p = headCornerPoint(side, i / 80);
      const d = Math.abs(p.y - yTarget);
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }

  // Ear: two arcs meeting at a sharp apex. Both anchors sit on the head's
  // surface so the outline reads as continuous.
  function earGeom(side) {
    // the long-haired breed has noticeably bigger, wider-set ears
    const es = GEO_CUR.earScale || 1;
    const ew = GEO_CUR.earWide || 0;
    const outer = headSurfaceAt(side, HEAD.y - (GEO_CUR.earOuter === undefined ? 10.9 : GEO_CUR.earOuter) * es);
    const inner = headSurfaceAt(side, HEAD.y - 16.1 * es);
    const tip = {
      x: HEAD.x + side * (12.6 * es + ew),
      y: HEAD.y - 21.8 * es,
    };
    return { outer, inner, tip };
  }

  // Both edges are arcs (quadratics) and the apex is rounded off with a short
  // fillet 闂?the reference's ears are soft-tipped, not spikes.
  function earEdges(side, shrink) {
    const g = earGeom(side);
    const s = shrink || 1;
    const c = HEAD;                        // shrink toward the crown anchor
    const px = (p) => ({ x: c.x + (p.x - c.x) * s, y: c.y + (p.y - c.y) * s });
    const o = px(g.outer);
    const i = px(g.inner);
    const t = px(g.tip);
    const mid = { x: (o.x + t.x) / 2, y: (o.y + t.y) / 2 };
    const mid2 = { x: (i.x + t.x) / 2, y: (i.y + t.y) / 2 };
    // bow outward on the outer edge, gentle inward curve on the inner edge
    const c1 = { x: mid.x + side * 1.7, y: mid.y - 0.4 };
    const c2 = { x: mid2.x + side * 0.3, y: mid2.y - 1.0 };

    // apex fillet: stop each edge short of the tip and bridge them with a curve
    const fil = 1.9 * s;
    const nz = (v) => {
      const l = Math.hypot(v.x, v.y) || 1;
      return { x: v.x / l, y: v.y / l };
    };
    const d1 = nz({ x: c1.x - t.x, y: c1.y - t.y });
    const d2 = nz({ x: c2.x - t.x, y: c2.y - t.y });
    const a = { x: t.x + d1.x * fil, y: t.y + d1.y * fil };
    const b = { x: t.x + d2.x * fil, y: t.y + d2.y * fil };
    return { o, i, t, c1, c2, a, b, fil };
  }

  // One consistent outline used by the fill, the stroke and the pink inset.
  function earOutline(side, shrink) {
    const { o, i, c1, c2, t, a, b } = earEdges(side, shrink);
    return `M${n(o.x)} ${n(o.y)} Q${n(c1.x)} ${n(c1.y)} ${n(a.x)} ${n(a.y)} ` +
      `Q${n(t.x)} ${n(t.y)} ${n(b.x)} ${n(b.y)} ` +
      `Q${n(c2.x)} ${n(c2.y)} ${n(i.x)} ${n(i.y)}`;
  }

  function earFillPath(side) {
    const { o, i } = earEdges(side);
    // The skirt runs down into the skull to hide the head's own outline where
    // the ear sits. It was straight-sided, and rotating the ear slid it off the
    // head's outline, which then showed as a SECOND thin line beside the ear's
    // rim.
    const deep = 9;
    const flare = 0;
    const iOut = i.x + (i.x >= o.x ? flare : -flare);
    const oOut = o.x + (o.x >= i.x ? flare : -flare);
    return `${earOutline(side)} L${n(iOut)} ${n(i.y + deep)} L${n(oOut)} ${n(o.y + deep)} Z`;
  }

  function earEdgePath(side) {
    return earOutline(side);
  }

  // Pink inner: the ear outline shrunk about the EAR's own centroid (shrinking
  // about the head centre used to drag it down inside the skull, where the
  // forehead stripes then painted over it).
  function earInnerPath(side, scale) {
    const { o, i, t, c1, c2, a, b } = earEdges(side);
    const cx = (o.x + i.x + t.x) / 3;
    const cy = (o.y + i.y + t.y) / 3;
    const k = scale === undefined ? 0.66 : scale;
    const P = (q) => ({ x: cx + (q.x - cx) * k, y: cy + (q.y - cy) * k });
    const o2 = P(o), i2 = P(i), t2 = P(t), c12 = P(c1), c22 = P(c2), a2 = P(a), b2 = P(b);
    const mid = { x: (o2.x + i2.x) / 2, y: (o2.y + i2.y) / 2 + 0.8 };
    return `M${n(o2.x)} ${n(o2.y)} Q${n(c12.x)} ${n(c12.y)} ${n(a2.x)} ${n(a2.y)} ` +
      `Q${n(t2.x)} ${n(t2.y + 0.8)} ${n(b2.x)} ${n(b2.y)} ` +
      `Q${n(c22.x)} ${n(c22.y)} ${n(i2.x)} ${n(i2.y)} ` +
      `Q${n(mid.x)} ${n(mid.y)} ${n(o2.x)} ${n(o2.y)} Z`;
  }

  function buildEar(side) {
    let s = `<path d="${earFillPath(side)}" fill="${PAL.fur}"/>`;
    s += `<path d="${earInnerPath(side)}" fill="${PAL.earIn}"/>`;
    s += `<path d="${earEdgePath(side)}" fill="none" stroke="${PAL.outline}" stroke-width="0.8" stroke-linecap="round"/>`;
    return s;
  }

  // Forehead: five stripes 闂?one in the middle, two on each side. The outer
  // pair sits lower, shorter and leans harder, exactly like the reference.
  // Drawn after the ears (their fill skirt extends into the skull) but still
  // clipped to the head.
  function buildForehead() {
    const fy = HEAD.y - 15.4;
    const stripes = [
      [0, 9.6, 0.0, 0],
      [-6.7, 8.2, -5.4, 0.6],
      [6.7, 8.2, 5.4, 0.6],
      [-10.8, 5.2, -8.4, 2.4],
      [10.8, 5.2, 8.4, 2.4],
    ];
    let s = `<g clip-path="url(#clip-head)">`;
    for (const [xt, len, xb, yoff] of stripes) {
      const y0 = fy + yoff;
      s += stroke(
        `M${n(HEAD.x + xt)} ${n(y0)} Q${n(HEAD.x + (xt + xb) / 2)} ${n(y0 + len * 0.55)} ${n(HEAD.x + xb)} ${n(y0 + len)}`,
        PAL.stripe, 2.25
      );
    }
    s += `</g>`;
    return s;
  }

  function buildHead(d) {
    let s = path(d, PAL.fur, true);
    s += `<g clip-path="url(#clip-head)">`;
    s += ellipse(HEAD.x - 4, HEAD.y - 9.5, 10, 3.0, PAL.white, false, 'opacity="0.12"');
    s += ellipse(HEAD.x + 9, HEAD.y + 1, 8, 10, PAL.furDk, false, 'opacity="0.16"');

    // forehead stripes live in their own group further down (see buildForehead)
    // cheek stripes: two a side, low and nearly horizontal
    for (let i = 0; i < 2; i++) {
      const y = HEAD.y + 3.2 + i * 4.4;
      const len = 5.4 - i * 0.4;
      s += stroke(`M${n(HEAD.x - 19.6)} ${n(y)} L${n(HEAD.x - 19.6 + len)} ${n(y + 1.4)}`, PAL.stripe, 1.7);
      s += stroke(`M${n(HEAD.x + 19.6)} ${n(y)} L${n(HEAD.x + 19.6 - len)} ${n(y + 1.4)}`, PAL.stripe, 1.7);
    }

    // muzzle: wide, shallow, its top edge tucked under the eyes
    s += ellipse(HEAD.x, HEAD.y + 5.4, 9.2, 4.4, PAL.cream);
    s += `</g>`;

    // nose sits high on the muzzle, right under the eye line
    const mz = 0;
    const nx = HEAD.x;
    const ny = HEAD.y + 3.6 - mz;
    s += path(`M${n(nx - 1.5)} ${n(ny - 0.7)} Q${n(nx)} ${n(ny - 1.35)} ${n(nx + 1.5)} ${n(ny - 0.7)} Q${n(nx + 0.6)} ${n(ny + 1.2)} ${n(nx)} ${n(ny + 1.3)} Q${n(nx - 0.6)} ${n(ny + 1.2)} ${n(nx - 1.5)} ${n(ny - 0.7)} Z`, PAL.nose, false);

    // mouth: closed "w" plus an open-mouth group the rig scales for yawns.
    // The opening is a wedge 闂?wide at the lip line, narrowing to the chin 闂?
    // which reads as a yawn; a plain ellipse reads as a surprised "O".
    s += `<g id="mouthShut">`;
    s += stroke(`M${n(nx)} ${n(ny + 1.3)} L${n(nx)} ${n(ny + 2.1)}`, PAL.stripeDk, 0.65, 'opacity="0.8"');
    s += stroke(`M${n(nx)} ${n(ny + 2.1)} Q${n(nx - 1.4)} ${n(ny + 4.0)} ${n(nx - 3.0)} ${n(ny + 2.6)}`, PAL.stripeDk, 0.65, 'opacity="0.8"');
    s += stroke(`M${n(nx)} ${n(ny + 2.1)} Q${n(nx + 1.4)} ${n(ny + 4.0)} ${n(nx + 3.0)} ${n(ny + 2.6)}`, PAL.stripeDk, 0.65, 'opacity="0.8"');
    s += `</g>`;
    s += `<g id="mouthOpenG" opacity="0">`;
    s += path(
      `M${n(nx - 2.8)} ${n(ny + 1.9)} Q${n(nx)} ${n(ny + 1.3)} ${n(nx + 2.8)} ${n(ny + 1.9)} ` +
      `C${n(nx + 2.4)} ${n(ny + 4.8)} ${n(nx + 1.0)} ${n(ny + 5.7)} ${n(nx)} ${n(ny + 5.7)} ` +
      `C${n(nx - 1.0)} ${n(ny + 5.7)} ${n(nx - 2.4)} ${n(ny + 4.8)} ${n(nx - 2.8)} ${n(ny + 1.9)} Z`,
      PAL.mouth, false);
    s += ellipse(nx, ny + 4.5, 1.55, 0.95, PAL.tongue, false);
    s += `</g>`;

    // whisker dots + whiskers
    // The reference's whiskers are long, thin and clearly visible across the
    // whole cheek; the short faint ones here did not read at all.
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const dx = 3.2 + i * 1.5;
        const dy = 1.0 + i * 1.9;
        s += `<circle cx="${n(nx + side * dx)}" cy="${n(ny + dy)}" r="0.24" fill="${PAL.stripeDk}" opacity="0.5"/>`;
        const wy = HEAD.y + 9.4 + i * 2.0;
        const wl = 5.0 - i * 0.5;
        s += stroke(
          `M${n(HEAD.x + side * 8.6)} ${n(wy)} Q${n(HEAD.x + side * (8.6 + wl * 0.5))} ${n(wy - 0.5)} ${n(HEAD.x + side * (8.6 + wl))} ${n(wy - 1.4 + i * 0.4)}`,
          PAL.stripeDk, 0.45, 'opacity="0.35"'
        );
      }
    }
    return s;
  }

  function buildFace() {
    let s = '';
    for (const side of [-1, 1]) {
      const id = side < 0 ? 'L' : 'R';
      const edx = GEO_CUR.eyeDX === undefined ? EYE_POS.dx : GEO_CUR.eyeDX;
      const edy = GEO_CUR.eyeDY === undefined ? -1.0 : GEO_CUR.eyeDY;
      const ex = HEAD.x + side * edx;
      const ey = HEAD.y + edy;
      s += `<g id="eye${id}" class="eye">`;
      if (BEAN) {
        s += `<g id="pupil${id}">`;
        s += ellipse(ex, ey, 2.1, 2.4, EYE.pupil);
        s += `<circle cx="${n(ex - 0.7)}" cy="${n(ey - 0.8)}" r="0.55" fill="${PAL.white}"/>`;
        s += `</g>`;
      } else {
        s += ellipse(ex, ey, 3.7, 3.85, EYE.irisShade);
        s += ellipse(ex, ey + 0.25, 3.45, 3.55, EYE.iris);
        s += `<g id="pupil${id}">`;
        s += ellipse(ex, ey + 0.1, 2.3, 1.95, EYE.pupil);
        s += ellipse(ex - 1.0, ey - 1.05, 1.25, 0.95, PAL.white);
        s += ellipse(ex + 1.15, ey + 1.0, 0.58, 0.42, PAL.white, false, 'opacity="0.92"');
        s += `</g>`;
      }
      s += `</g>`;
      s += `<g id="eye${id}Shut" opacity="0">`;
      s += stroke(`M${n(ex - 2.5)} ${n(ey + 0.5)} Q${n(ex)} ${n(ey - 2.3)} ${n(ex + 2.5)} ${n(ey + 0.5)}`, EYE.pupil, 1.2);
      s += `</g>`;
      s += `<g id="blush${id}" opacity="0">`;
      s += ellipse(HEAD.x + side * 13.4, HEAD.y + 9.2, 3.0, 1.7, PAL.blush, false, 'opacity="0.7"');
      s += `</g>`;
    }
    return s;
  }

  const TAIL_SEGMENTS = GEO_CUR && GEO_CUR.tailSegs ? GEO_CUR.tailSegs : 14;

  /* Tail radius per segment. The pointed breed's plume tapers and its edge is
   * scalloped (alternating +- so the silhouette reads as fur rather than a
   * smooth tube). */
  function tailRadiusAt(i, t) {
    return 2.30 - t * 0.35;
    let base = (GEO_CUR.tailR0 || 5.5) - t * (GEO_CUR.tailTaper || 1.15);
    // `tailWaist` pulls the MIDDLE of the plume in. The reference's tail is not a
    // linear taper: it is wide where it leaves the hip, narrows through the
    // middle, then holds its width again. A single taper cannot do that, and
    // thinning the whole tail to fix the middle also starved the base.
    // The dip is a narrow Gaussian rather than sin(pi*t) because sin also thins
    // the root and the tip: the tip sets the bounding box's right edge, and
    // narrowing it flips the normalisation to width-limited and shrinks the cat.
    const waist = GEO_CUR.tailWaist || 0;
    if (waist) {
      const u = (t - 0.55) / (GEO_CUR.tailWaistAt || 0.22);
      base -= waist * Math.exp(-u * u);
    }
    const scallop = (i % 2 === 0 ? 0.34 : -0.22) * (1 - t * 0.55);
    // The tail NARROWS where it enters the body: the reference's plume is thin
    // at the root and only swells once it is clear of the hip, which is what
    // makes it read as coming from behind rather than sprouting out of the side.
    const root = GEO_CUR.tailRoot === undefined ? 0 : GEO_CUR.tailRoot;
    const pinch = root > 0 ? Math.min(1, root + (t / 0.28) * (1 - root)) : 1;
    return Math.max(1.1, (base + scallop) * pinch);
  }

  function buildTail() {
    // Two passes. A single constant-width stroke cannot taper with the tail,
    // which is why the old version read as a flat paddle: draw an
    // outline-coloured circle per segment underneath, then the coat circles on
    // top, and the silhouette follows the taper automatically.
    const rim = 0.8;
    // The rim fades in over the first stretch. That stretch sits behind the hip,
    // and a full-width dark ring there left a small dark "step" poking out where
    // the tail leaves the body - it made the tail read as stuck onto the side
    // rather than growing out from behind it. With no rim at the base the coat
    // colour runs straight into the body's fill and only the BODY's outline
    // defines the boundary, which is how the reference reads.
    const rimFrom = GEO_CUR.tailRimFrom === undefined ? 0 : GEO_CUR.tailRimFrom;
    let s = `<g id="tailUnderG">`;
    for (let i = 0; i < TAIL_SEGMENTS; i++) {
      const t = i / (TAIL_SEGMENTS - 1);
      const fade = rimFrom <= 0 ? 1 : Math.min(1, Math.max(0, t / rimFrom));
      if (fade <= 0) {
        s += `<circle id="tailUnder${i}" r="0" fill="${PAL.outline}"/>`;
        continue;
      }
      // ease the fade so the rim thickens smoothly instead of stepping
      const w = rim * (fade * fade * (3 - 2 * fade));
      s += `<circle id="tailUnder${i}" r="${n(tailRadiusAt(i, t) + w)}" fill="${PAL.outline}"/>`;
    }
    s += `</g>`;
    for (let i = 0; i < TAIL_SEGMENTS; i++) {
      const t = i / (TAIL_SEGMENTS - 1);
      const r = tailRadiusAt(i, t);
      // The base of the tail uses the plain coat colour, with no stripe and no
      // rim. Its first stripe band used to land right where the tail leaves the
      // hip, so a dark blob sat exactly on the junction and read as the tail
      // lying on top of the body. Plain fur is the same colour as the body, so
      // the base simply disappears into it and the stripe pattern starts only
      // once the tail is clear of the silhouette.
      const plainFrom = GEO_CUR.tailPlainFrom === undefined ? 0 : GEO_CUR.tailPlainFrom;
      let core;
      if (t < plainFrom) core = PAL.fur;
      else if (i >= TAIL_SEGMENTS - 2) core = PAL.cream;
      else core = i % 2 === 0 ? PAL.stripe : PAL.fur;
      // Contact shadow: when the tail is BEHIND the body, the stretch nearest to
      // it is in the body's shade. A contour line alone was not enough - the eye
      // kept reading the tail as lying on the hip - but a gradient that darkens
      // toward the body states the depth directly.
      //
      // It is a separate circle with class "tailshade" rather than a darkened
      // fill, because it must switch off whenever the tail rides the FOREGROUND
      // layer (the sleeping wrap, the tail chase): there the body is not in front
      // of the tail, so a shadow there is simply wrong and turned the tail's base
      // into a muddy brown blob. pet.js flips these off with the layer.
      // The circle is the same radius as the segment, so it can never spill past
      // the tail's silhouette onto the background.
      const shadeFrom = GEO_CUR.tailShadeFrom === undefined ? 0.52 : GEO_CUR.tailShadeFrom;
      const shadeAmt = GEO_CUR.tailShade === undefined ? 0.5 : GEO_CUR.tailShade;
      s += `<g id="tailSeg${i}"><circle r="${n(r)}" fill="${core}"/>`;
      if (t < shadeFrom && shadeAmt > 0) {
        const k = 1 - t / shadeFrom;              // 1 at the root -> 0 at shadeFrom
        s += `<circle class="tailshade" r="${n(r)}" fill="${PAL.outlineDk}" opacity="${n(shadeAmt * k * k)}"/>`;
      }
      s += `</g>`;
    }
    return s;
  }


  // ---------------------------------------------------------------- assemble

  function build(scene, defs) {
    // tabby keeps the plain squircle; the long-haired breed gets a fur outline
    // built on top of the same curve, so ears/clips stay anchored
    // GEO_CUR.furWave picks the smooth ripple; the tuft version stays for the
    // pointed look. Wave mode also doubles the frequency and halves the height,
    // so the two paths are not interchangeable at the same numbers.
    const headD = squircle(HEAD.x, HEAD.y, HEAD_RX, HEAD_RY, HEAD_K, HEAD_KB);
    const clipHeadD = headD;
    const bd = bodyPath();

    defs.innerHTML =
      `<clipPath id="clip-head"><path d="${clipHeadD}"/></clipPath>` +
      `<clipPath id="clip-body"><path d="${bd}"/></clipPath>`;

    scene.innerHTML = `
      <g id="tailG">${buildTail()}</g>
      <g id="bodyW">
        <g id="haunchL">${buildHaunch(-1)}</g>
        <g id="haunchR">${buildHaunch(1)}</g>
        <g id="bodyG">${buildBody(bd)}</g>
      </g>
      <g id="headW">
        <g id="headG">${buildHead(headD)}</g>
        <g id="earL">${buildEar(-1)}</g>
        <g id="earR">${buildEar(1)}</g>
        <g id="foreheadG">${buildForehead()}</g>
        <g id="faceG">${buildFace()}</g>
      </g>
      <g id="limbs">
        <g id="armL">${buildArm(-1)}</g>
        <g id="armR">${buildArm(1)}</g>
        <g id="pawL">${buildPaw(-1)}</g>
        <g id="pawR">${buildPaw(1)}</g>
      </g>
    `;
  }



  function blob(cx, cy, rx, ry) {
    return { cx, cy, rx, ry };
  }
  function dilate(sh, pad) {
    return { cx: sh.cx, cy: sh.cy, rx: sh.rx + pad, ry: sh.ry + pad };
  }
  function toSvg(sh, fill, opacity) {
    return ellipse(sh.cx, sh.cy, sh.rx, sh.ry, fill, false, opacity === undefined ? '' : `opacity="${opacity}"`);
  }

  window.MikanArtCute = {
    PIXEL: false,
    BREED: params.get('breed') || 'tabby',
    configure: (name) => { configure(name); window.MikanArtCute.BREED = name; },
    breeds: () => Object.keys(BREEDS),
    PAL,
    EYE,
    EYE_POS,
    EAR_PIVOT: { dx: 11.2, y: HEAD.y - 9 },
    MOUTH: { x: HEAD.x, y: HEAD.y + 5.2 },   // scale anchor = the lip line
    SHOULDER: { L: { x: 35.5, y: 58.5 }, R: { x: 54.5, y: 58.5 } },
    get TAIL_LEN() { return TAIL_LEN_CUR; },
    get TAIL_CURVE() { return TAIL_CURVE_CUR; },
    get TAIL_ANGLE_OFFSET() { return TAIL_OFFSET; },
  get TAIL_Y_OFF() { return TAIL_Y_OFF; },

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
