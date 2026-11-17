/* Mikan -rig runtime.
 * A pose is a flat object of numbers. The rig lerps toward the target pose
 * every frame, then writes SVG transforms. All behaviour code only ever
 * touches poses, never the DOM.
 */
(function () {
  const A = window.MikanArt;
  const G = A.G;
  const PAL = A.PAL;
  const NS = 'http://www.w3.org/2000/svg';

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const rnd = (a, b) => a + Math.random() * (b - a);

  const POSE_DEFAULT = {
    x: 0, y: 0, rot: 0, scale: 1,
    bodySX: 1, bodySY: 1, bodyRot: 0,
    eyeShiftX: 0, eyeShiftY: 0,
    headDX: 0, headDY: 0, headRot: 0, headSqueeze: 1,
    earL: 0, earR: 0,
    eyeOpen: 1, squint: 0, pupilX: 0, pupilY: 0,
    mouthOpen: 0,
    pawLX: 0, pawLY: 0, pawLRot: 0,
    pawRX: 0, pawRY: 0, pawRRot: 0,
    armL: 0, armR: 0,
    tailAngle: -62, tailCurl: 0, tailWag: 0, tailSpeed: 0, tailFront: 0,
    blush: 0, tint: 0, opacity: 1,
  };

  function makePose(over) {
    const p = Object.assign({}, POSE_DEFAULT);
    if (over) Object.assign(p, over);
    return p;
  }

  function Pet(scene, defs) {
    A.build(scene, defs);
    this.scene = scene;
    this.q = (s) => scene.querySelector(s);

    this.root = this.q('#root') || null;
    this.tailG = this.q('#tailG');
    this.bodyW = this.q('#bodyW');
    this.headW = this.q('#headW');
    this.earL = this.q('#earL');
    this.earR = this.q('#earR');
    this.pawL = this.q('#pawL');
    this.pawR = this.q('#pawR');
    this.haunchL = this.q('#haunchL');
    this.haunchR = this.q('#haunchR');

    this.eyes = { L: this.q('#eyeL'), R: this.q('#eyeR') };
    this.eyesShut = { L: this.q('#eyeLShut'), R: this.q('#eyeRShut') };
    this.pupils = { L: this.q('#pupilL'), R: this.q('#pupilR') };
    this.blush = { L: this.q('#blushL'), R: this.q('#blushR') };

    // --- layers ------------------------------------------------------------
    // #world is stationary (the tree lives there), everything cat-related
    // stays inside #scene so it inherits the whole-body transform.
    const svg = scene.ownerSVGElement;
    this.worldLayer = document.createElementNS(NS, 'g');
    this.worldLayer.setAttribute('id', 'world');
    svg.insertBefore(this.worldLayer, scene);

    this.fxLayer = document.createElementNS(NS, 'g');
    this.fxLayer.setAttribute('id', 'fx');
    scene.appendChild(this.fxLayer);

    // Overheat flush: one tint path per part, living INSIDE that part's
    // transform group so it follows the head/body wherever a pose puts them.
    const tintPath = (clipId) => {
      const src = defs.querySelector('#' + clipId + ' path');
      const el = document.createElementNS(NS, 'path');
      el.setAttribute('d', src ? src.getAttribute('d') : '');
      el.setAttribute('fill', '#FF3B1F');
      el.setAttribute('opacity', '0');
      el.setAttribute('pointer-events', 'none');
      return el;
    };
    this.tintBody = tintPath('clip-body');
    this.tintHead = tintPath('clip-head');
    this.bodyW.appendChild(this.tintBody);
    this.headW.appendChild(this.tintHead);

    this.tailSegs = [];
    this.tailUnderSegs = [];
    for (let i = 0; i < A.TAIL_SEGMENTS; i++) {
      this.tailSegs.push(this.q('#tailSeg' + i));
      this.tailUnderSegs.push(this.q('#tailUnder' + i));
    }
    this.tailUnder = this.q('#tailUnder');
    // ribbon-tailed rigs: one smooth path each for the contour and the coat
    this.tailRibbon = this.q('#tailRibbon');
    this.tailRibbonCore = this.q('#tailRibbonCore');
    this.tailRibbonShade = this.q('#tailRibbonShade');

    this.mouthShut = this.q('#mouthShut');
    this.mouthOpenG = this.q('#mouthOpenG');
    this.limbs = this.q('#limbs');
    this.armOut = { L: this.q('#armLOut'), R: this.q('#armROut') };
    this.armIn = { L: this.q('#armLIn'), R: this.q('#armRIn') };

    this.pose = makePose();
    this.target = makePose();
    this.blinkT = 0;
    this.blinkIn = rnd(2, 5);
    this.fx = [];
    this.paper = null;
    this.tree = null;
    this.time = 0;
    this.tailPhase = 0;
    this.idlePhase = Math.random() * 10;
    this.tailFront = false;

    // Limb pivots come from the rig; a missing pawY used to yield NaN and
    // silently freeze every paw animation, so fall back to a sane value.
    const pawY = typeof G.pawY === 'number' ? G.pawY : -2.5;
    this.pawBase = {
      L: { x: G.cx - G.pawX, y: G.ground + pawY },
      R: { x: G.cx + G.pawX, y: G.ground + pawY },
    };
  }

  Pet.prototype.set = function (patch) {
    Object.assign(this.target, patch);
  };

  Pet.prototype.update = function (dt) {
    this.time += dt;
    const p = this.pose;
    const t = this.target;

    // Blink bookkeeping -a blink is a hard event, not a lerp.
    this.blinkIn -= dt;
    if (this.blinkIn <= 0) {
      this.blinkT = 0.12;
      this.blinkIn = rnd(2.4, 6.5);
    }
    if (this.blinkT > 0) this.blinkT -= dt;

    // Smooth every numeric field toward its target. Different constants make
    // the head lag the body slightly, which is most of what sells "alive".
    const soft = 1 - Math.exp(-9 * dt);
    const snappy = 1 - Math.exp(-22 * dt);
    for (const k in t) {
      if (typeof t[k] !== 'number' || !isFinite(t[k])) continue;
      // a single NaN is enough to poison the whole rig forever, so recover
      if (!isFinite(p[k])) p[k] = t[k];
      const gain = k === 'pupilX' || k === 'pupilY' ? snappy : soft;
      p[k] += (t[k] - p[k]) * gain;
    }

    // Tail wag phase is ACCUMULATED, not time * frequency: the frequency
    // changes with every state, and multiplying changing frequency by absolute
    // time makes the phase jump — the tail visibly flicks whenever the state
    // switches (which happens constantly while the mouse moves).
    this.tailPhase += dt * (1.8 + p.tailSpeed * 5);
    if (this.tailPhase > Math.PI * 200) this.tailPhase -= Math.PI * 200;

    this.apply();
    this.updateFx(dt);
  };

  Pet.prototype.apply = function () {
    const p = this.pose;
    const g = G;
    const rootY = g.ground;

    // Whole-body transform (drag, hop, spin). The base scale is baked in
    // first so pose.x / pose.y stay in plain viewBox units.
    const base = `translate(${g.cx} ${g.ground}) scale(${A.BASE_SCALE}) translate(${-g.cx} ${-g.ground})`;
    const spin = `rotate(${p.rot.toFixed(2)} ${g.cx} ${rootY - 18})`;
    const bodyScale = `translate(${g.cx} ${rootY - 18}) scale(${p.scale.toFixed(3)}) translate(${-g.cx} ${-(rootY - 18)})`;
    this.scene.setAttribute('transform', `translate(${p.x.toFixed(2)} ${p.y.toFixed(2)}) ${base} ${spin} ${bodyScale}`);

    // Mochi: stretch from the scruff (y=46) so the body hangs and the head
    // stays where you grabbed it. bodyRot swings the body under the hand.
    // The limbs live in their own layer drawn above the head (so a raised paw
    // can reach the face) but carry the same stretch.
    const originY = 46;
    const bodyTx =
      `translate(${g.cx} ${originY}) scale(${p.bodySX.toFixed(3)} ${p.bodySY.toFixed(3)}) translate(${-g.cx} ${-originY}) ` +
      `rotate(${p.bodyRot.toFixed(2)} ${g.cx} ${originY})`;
    this.bodyW.setAttribute('transform', bodyTx);
    if (this.limbs) this.limbs.setAttribute('transform', bodyTx);

    // A rig whose head outline is FROZEN (Shiratama: the outline is a traced path
    // that must never change shape) opts out of the squash, the rotation and the
    // translation. Those three exist to MOVE AND DEFORM the head's own outline;
    // applied to a head that cannot move they only slide and warp the FACE inside it,
    // which reads as the markings being pulled around. The eyes still track the
    // cursor through their own transform, so the cat still looks alive.
    const headRot = A.HEAD_ROTATE === false ? 0 : p.headRot;
    const headSq = A.HEAD_SQUEEZE === false ? 1 : p.headSqueeze;
    const hDX = A.HEAD_TRANSLATE === false ? 0 : p.headDX;
    const hDY = A.HEAD_TRANSLATE === false ? 0 : p.headDY;
    this.headW.setAttribute(
      'transform',
      `translate(${hDX.toFixed(2)} ${hDY.toFixed(2)}) ` +
      `rotate(${headRot.toFixed(2)} ${g.cx} ${rootY + g.headY + 9}) ` +
      `translate(${g.cx} ${rootY + g.headY + 9}) scale(${(2 - headSq).toFixed(3)} ${headSq.toFixed(3)}) ` +
      `translate(${-g.cx} ${-(rootY + g.headY + 9)})`
    );

    // Ears: rotate around their base (each rig says where that is).
    const earDx = A.EAR_PIVOT ? A.EAR_PIVOT.dx : 8.5;
    const earY = A.EAR_PIVOT ? A.EAR_PIVOT.y : rootY + g.headY - 7;
    this.earL.setAttribute('transform', `rotate(${(-p.earL).toFixed(2)} ${g.cx - earDx} ${earY})`);
    this.earR.setAttribute('transform', `rotate(${p.earR.toFixed(2)} ${g.cx + earDx} ${earY})`);

    // Eyes.
    const squint = clamp(p.squint, 0, 1);
    const open = clamp(p.eyeOpen, 0, 1) * (1 - squint * 0.82);
    const shut = open < 0.2 || this.blinkT > 0;
    const eyeDx = A.EYE_POS ? A.EYE_POS.dx : 6.2;
    const eyeY = A.EYE_POS ? A.EYE_POS.y : rootY + g.headY;
    // bean eyes travel a bit less; they have nowhere to go inside a socket
    const gazeK = A.EYE_POS && A.EYE_POS.gaze !== undefined ? A.EYE_POS.gaze : 1;
    for (const s of ['L', 'R']) {
      const ex = g.cx + (s === 'L' ? -eyeDx : eyeDx);
      const ey = eyeY;
      this.eyes[s].setAttribute('opacity', shut ? '0' : '1');
      this.eyesShut[s].setAttribute('opacity', shut ? '1' : '0');
      if (!shut) {
        // whole-eye offset plus a vertical head-tilt is what makes the gaze
        // readable; moving only the pupil inside the ring is too subtle
        this.eyes[s].setAttribute(
          'transform',
          `translate(${p.eyeShiftX.toFixed(2)} ${p.eyeShiftY.toFixed(2)}) ` +
          `translate(${ex} ${ey}) scale(1 ${open.toFixed(3)}) translate(${-ex} ${-ey})`
        );
      }
      const px = A.PIXEL ? Math.round(p.pupilX * 1.6) : (p.pupilX * 1.6 * gazeK).toFixed(2);
      const py = A.PIXEL ? Math.round(p.pupilY * 1.4) : (p.pupilY * 1.4 * gazeK).toFixed(2);
      this.pupils[s].setAttribute('transform', `translate(${px} ${py})`);
      this.blush[s].setAttribute('opacity', clamp(p.blush, 0, 1).toFixed(2));
    }

    // Paws.
    this.applyLimb(this.pawL, this.pawBase.L, p.pawLX, p.pawLY, p.pawLRot);
    this.applyLimb(this.pawR, this.pawBase.R, p.pawRX, p.pawRY, p.pawRRot);

    // Raised legs: draw the arm from the shoulder down to wherever the paw is.
    this.applyArm('L', p.armL, p.pawLX, p.pawLY);
    this.applyArm('R', p.armR, p.pawRX, p.pawRY);

    // Mouth: swap the drawn "w" for a scalable opening.
    if (this.mouthShut && this.mouthOpenG) {
      const mo = clamp(p.mouthOpen, 0, 1);
      const on = mo > 0.04;
      this.mouthShut.setAttribute('opacity', on ? '0' : '1');
      this.mouthOpenG.setAttribute('opacity', on ? '1' : '0');
      if (on && A.MOUTH) {
        const m = A.MOUTH;
        this.mouthOpenG.setAttribute(
          'transform',
          `translate(${m.x} ${m.y}) scale(1 ${(0.25 + mo * 1.15).toFixed(3)}) translate(${-m.x} ${-m.y})`
        );
      }
    }

    const flush = (clamp(p.tint, 0, 1) * 0.5).toFixed(2);
    this.tintBody.setAttribute('opacity', flush);
    this.tintHead.setAttribute('opacity', flush);

    // The tail normally sits behind everything; a curled-up cat wraps it in
    // front of the body, so the rig reparents the node when asked.
    //
    // The angle gate matters: poses are blended, so while waking up the tail is
    // still flagged tailFront while its angle sweeps from the wrap angle (118)
    // back down to 26. In between it pointed up and to the side - and because it
    // was still on the foreground layer it was drawn ACROSS the body, which read
    // as a tail lying in front of the hip. Only ride the front layer while the
    // tail is actually pointing into the wrap (down and around).
    const wrapAngle = p.tailAngle + (A.TAIL_ANGLE_OFFSET || 0);
    const wantFront = p.tailFront > 0.5 && wrapAngle > 80;
    if (wantFront !== this.tailFront) {
      this.tailFront = wantFront;
      if (wantFront) this.limbs.appendChild(this.tailG);
      else this.scene.insertBefore(this.tailG, this.scene.firstChild);
      // The tail carries a contact shadow that only makes sense while the BODY is
      // in front of it. Once the tail is wrapped around the front, that shadow is
      // wrong - it turned the tail's base into a muddy brown blob over the belly -
      // so it is switched off with the layer.
      const shade = this.tailG.querySelectorAll('.tailshade');
      for (const el of shade) el.style.display = wantFront ? 'none' : '';
    }
    this.scene.parentNode.setAttribute('opacity', String(clamp(p.opacity, 0, 1)));

    this.drawTail();
  };

  Pet.prototype.applyLimb = function (el, base, dx, dy, rot) {
    el.setAttribute(
      'transform',
      `translate(${dx.toFixed(2)} ${dy.toFixed(2)}) rotate(${rot.toFixed(2)} ${base.x} ${base.y})`
    );
    // A rig whose paw is NOT a separate shape in the resting pose (Shiratama's leg ends
    // are part of its traced silhouette) fades its paw group in only once it is lifted.
    // Otherwise the raised leg is a bare 11-unit stroke standing on the body with nothing
    // at its end.
    if (A.PAW_FADE) {
      const d = Math.hypot(dx || 0, dy || 0);
      el.setAttribute('opacity', Math.min(1, d / 3).toFixed(2));
    }
  };

  Pet.prototype.applyArm = function (side, lift, dx, dy) {
    const out = this.armOut[side];
    const inn = this.armIn[side];
    if (!out || !inn) return;
    const k = clamp(lift || 0, 0, 1);
    if (k < 0.02) {
      out.setAttribute('opacity', '0');
      inn.setAttribute('opacity', '0');
      return;
    }
    const sh = (A.SHOULDER && A.SHOULDER[side]) || { x: G.cx + (side === 'L' ? -9 : 9), y: 58 };
    const base = this.pawBase[side];
    const px = base.x + dx;
    const py = base.y + dy;
    // slight bow so the leg reads as a limb, not a stick
    const mx = (sh.x + px) / 2 + (side === 'L' ? -1.2 : 1.2);
    const my = (sh.y + py) / 2;
    const d = `M${sh.x.toFixed(2)} ${sh.y.toFixed(2)} Q${mx.toFixed(2)} ${my.toFixed(2)} ${px.toFixed(2)} ${py.toFixed(2)}`;
    out.setAttribute('d', d);
    inn.setAttribute('d', d);
    out.setAttribute('opacity', String(k));
    inn.setAttribute('opacity', String(k));
  };

  // Tail is a chain of chunky segments sampled along a quadratic curve.
  Pet.prototype.drawTail = function () {
    const p = this.pose;
    const g = G;
    const rootX = g.cx + g.tailX;
    const rootY = g.ground + g.tailY + (A.TAIL_Y_OFF || 0);

    const a0 = ((p.tailAngle + (A.TAIL_ANGLE_OFFSET || 0)) * Math.PI) / 180;
    const wag = Math.sin(this.tailPhase + this.idlePhase) * p.tailWag;
    // per-style curve: how much the tail arcs on its way to the tip
    const C = A.TAIL_CURVE || [0.55, 0.9];
    const a1 = a0 + C[0] + wag * 0.5 - p.tailCurl * 1.6;
    const a2 = a1 + C[1] + wag * 1.1 - p.tailCurl * 2.2;

    const len = A.TAIL_LEN || 13;
    const x1 = rootX + Math.cos(a0) * len;
    const y1 = rootY + Math.sin(a0) * len;
    const cx = x1 + Math.cos(a1) * len;
    const cy = y1 + Math.sin(a1) * len;
    const x2 = cx + Math.cos(a2) * len;
    const y2 = cy + Math.sin(a2) * len;

    let underD = '';
    const centre = [];
    for (let i = 0; i < A.TAIL_SEGMENTS; i++) {
      const t = i / (A.TAIL_SEGMENTS - 1);
      const it = 1 - t;
      const x = it * it * rootX + 2 * it * t * cx + t * t * x2;
      const y = it * it * rootY + 2 * it * t * cy + t * t * y2;
      let tx = 2 * it * (cx - rootX) + 2 * t * (x2 - cx);
      let ty = 2 * it * (cy - rootY) + 2 * t * (y2 - cy);
      const ang = (Math.atan2(ty, tx) * 180) / Math.PI;
      // the tail rides the body stretch and swing so it never detaches
      const oy = 46;
      const sy0 = oy + (y - oy) * p.bodySY;
      const sx0 = g.cx + (x - g.cx) * p.bodySX;
      const rad = (p.bodyRot * Math.PI) / 180;
      const cs = Math.cos(rad);
      const sn = Math.sin(rad);
      const dxr = sx0 - g.cx;
      const dyr = sy0 - oy;
      const sx = g.cx + dxr * cs - dyr * sn;
      const sy = oy + dxr * sn + dyr * cs;
      underD += (i === 0 ? `M${sx.toFixed(2)} ${sy.toFixed(2)}` : `L${sx.toFixed(2)} ${sy.toFixed(2)}`);
      centre.push({ x: sx, y: sy, t: t });
      const tf = `translate(${sx.toFixed(2)} ${sy.toFixed(2)}) rotate(${(ang + p.bodyRot).toFixed(1)})`;
      const seg = this.tailSegs[i];
      if (seg) seg.setAttribute('transform', tf);
      // the outline circles live in their own layer underneath; they have to
      // follow exactly or the rim drifts off the coat
      const us = this.tailUnderSegs[i];
      if (us) us.setAttribute('transform', tf);
    }
    // one continuous silhouette under the segment fills
    if (this.tailUnder) this.tailUnder.setAttribute('d', underD);

    // A ribbon-tailed rig (Shiratama) gets ONE smooth outline built from the
    // centreline instead of a chain of circles. A circle chain can never taper into
    // an organic plume: the scalloped edge between consecutive circles and the bends
    // at the three chain joints are both visible. The art module owns the shape, so it
    // builds the outline; the rig only supplies where the tail is.
    if (A.TAIL_RIBBON && this.tailRibbon && A.tailRibbon) {
      const out = A.tailRibbon(centre);
      this.tailRibbon.setAttribute('d', out.under);
      if (this.tailRibbonCore) this.tailRibbonCore.setAttribute('d', out.core);
      if (this.tailRibbonShade && out.shade !== undefined) {
        this.tailRibbonShade.setAttribute('d', out.shade);
      }
    }
  };

  // ---------------------------------------------------------------- effects

  Pet.prototype.spawn = function (el, life, tick) {
    this.fxLayer.appendChild(el);
    this.fx.push({ el, t: 0, life, tick });
  };

  Pet.prototype.updateFx = function (dt) {
    for (let i = this.fx.length - 1; i >= 0; i--) {
      const f = this.fx[i];
      f.t += dt;
      const k = f.t / f.life;
      if (k >= 1) {
        f.el.remove();
        this.fx.splice(i, 1);
      } else {
        f.tick(f.el, k, f.t);
      }
    }
  };

  Pet.prototype.steam = function () {
    const g = G;
    const el = document.createElementNS(NS, 'g');
    const x = g.cx + rnd(-9, 9);
    const y = g.ground + g.headY - 16;
    const size = rnd(2, 4);
    el.innerHTML =
      `<circle r="${size.toFixed(2)}" fill="#fff" opacity="0.85"/>` +
      `<circle cx="${(size * 0.8).toFixed(2)}" cy="${(-size * 0.6).toFixed(2)}" r="${(size * 0.7).toFixed(2)}" fill="#fff" opacity="0.5"/>`;
    el.setAttribute('transform', `translate(${x} ${y})`);
    const drift = rnd(-6, 6);
    this.spawn(el, rnd(0.7, 1.2), (node, k) => {
      node.setAttribute('transform', `translate(${x + drift * k} ${y - 14 * k})`);
      node.setAttribute('opacity', String(1 - k));
    });
  };

  Pet.prototype.heart = function () {
    const g = G;
    const el = document.createElementNS(NS, 'g');
    const x = g.cx + rnd(-10, 10);
    const y = g.ground + g.headY - 8;
    el.innerHTML =
      `<path d="M3.5 6.2 C0.2 3.6 -0.5 1 1.2 0.3 C2.3 -0.1 3.2 0.6 3.5 1.4 C3.8 0.6 4.7 -0.1 5.8 0.3 C7.5 1 6.8 3.6 3.5 6.2Z" fill="${PAL.pink}"/>`;
    el.setAttribute('transform', `translate(${x} ${y})`);
    const drift = rnd(-5, 5);
    this.spawn(el, 1.1, (node, k) => {
      node.setAttribute('transform', `translate(${x + drift * k + Math.sin(k * 6) * 2} ${y - 20 * k})`);
      node.setAttribute('opacity', String(1 - k * k));
    });
  };

  Pet.prototype.zzz = function () {
    const g = G;
    const el = document.createElementNS(NS, 'g');
    const x = g.cx + 12;
    const y = g.ground + g.headY - 6;
    const s = 1 + Math.random() * 0.4;
    el.innerHTML =
      `<g transform="scale(${s.toFixed(2)})">` +
      `<path d="M0 0.5 H4.5 L0 4.5 H4.5" fill="none" stroke="${PAL.zzz || '#8A9BB5'}" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/>` +
      `</g>`;
    el.setAttribute('transform', `translate(${x} ${y})`);
    this.spawn(el, 2.2, (node, k) => {
      node.setAttribute('transform', `translate(${x + k * 10} ${y - k * 22})`);
      node.setAttribute('opacity', String(k < 0.2 ? k * 5 : 1 - (k - 0.2) / 0.8));
    });
  };

  // "!" when surprised, a pulsing anger mark when poked too often
  Pet.prototype.emote = function (kind) {
    const g = G;
    const el = document.createElementNS(NS, 'g');
    const x = g.cx + 18;
    const y = g.ground + g.headY - 22;

    if (kind === 'anger') {
      const c = '#F2525C';
      el.innerHTML =
        `<path d="M1 1 L4 4 M9 1 L6 4 M1 9 L4 6 M9 9 L6 6" fill="none" stroke="${c}" stroke-width="1.9" stroke-linecap="round"/>`;
    } else {
      const c = '#FFD34D';
      el.innerHTML =
        `<rect x="1.4" y="0" width="2.8" height="8.5" rx="1.4" fill="${c}"/>` +
        `<circle cx="2.8" cy="11.6" r="1.55" fill="${c}"/>`;
    }
    el.setAttribute('transform', `translate(${x} ${y})`);
    this.spawn(el, kind === 'anger' ? 0.9 : 0.8, (node, k) => {
      const pop = k < 0.25 ? 0.6 + (k / 0.25) * 0.4 : 1;
      const shake = kind === 'anger' ? Math.sin(k * 40) * 1.2 : 0;
      node.setAttribute('transform', `translate(${x + shake} ${y - k * 6}) scale(${pop.toFixed(2)})`);
      node.setAttribute('opacity', String(k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1));
    });
  };

  Pet.prototype.keyBit = function () {
    const g = G;
    const el = document.createElementNS(NS, 'rect');
    const size = rnd(2, 3);
    el.setAttribute('width', size);
    el.setAttribute('height', size);
    el.setAttribute('rx', (size * 0.3).toFixed(2));
    el.setAttribute('fill', Math.random() > 0.5 ? PAL.keyTop : PAL.key);
    const x = g.cx + rnd(-12, 12);
    const y = g.ground + g.headY + rnd(4, 14);
    const vx = rnd(-16, 16);
    const vy = rnd(-26, -14);
    this.spawn(el, rnd(0.5, 0.9), (node, k) => {
      node.setAttribute('x', (x + vx * k).toFixed(1));
      node.setAttribute('y', (y + vy * k + 40 * k * k).toFixed(1));
      node.setAttribute('opacity', String(1 - k));
    });
  };

  // ---------------------------------------------------------------- paper

  // Paper unrolls UPWARD beside the cat's left paw: the window is anchored to
  // the bottom edge, so there is no room below the feet.
  Pet.prototype.setPaper = function (h, waveT) {
    const g = G;
    if (!this.paper) {
      const el = document.createElementNS(NS, 'g');
      el.setAttribute('id', 'paper');
      el.innerHTML =
        `<rect id="paperBody" x="0" y="0" width="0" height="0" rx="1.2" fill="${PAL.paper}"/>` +
        `<g id="paperLines"></g>`;
      this.fxLayer.appendChild(el);
      this.paper = el;
    }
    const w = 17;
    const bottom = 73.5;
    const x = g.cx - 26 + Math.sin(waveT * 2.2) * 1.2;
    const top = bottom - Math.max(0, h);
    const body = this.paper.querySelector('#paperBody');
    body.setAttribute('x', x.toFixed(1));
    body.setAttribute('y', top.toFixed(1));
    body.setAttribute('width', w);
    body.setAttribute('height', Math.max(0, h).toFixed(1));

    let lines = '';
    for (let i = 5; i < h - 2; i += 4) {
      lines += `<rect x="${(x + 2.5).toFixed(1)}" y="${(bottom - i).toFixed(1)}" width="${w - 5}" height="1" fill="${PAL.paperLn}"/>`;
    }
    // a soft shadow edge so the sheet reads against the fur
    lines += `<rect x="${(x + w - 1).toFixed(1)}" y="${top.toFixed(1)}" width="1" height="${h.toFixed(1)}" fill="#D9CDBE"/>`;
    this.paper.querySelector('#paperLines').innerHTML = lines;
    this.paper.setAttribute('opacity', h > 0.5 ? '1' : '0');
  };

  Pet.prototype.clearPaper = function () {
    if (this.paper) {
      this.paper.remove();
      this.paper = null;
    }
  };

  // ---------------------------------------------------------------- tree
  // Drawn in #world (unscaled), so its coordinates are plain viewBox units.
  // Trunk on the left, a branch sticking out right where the cat perches.

  Pet.prototype.showTree = function () {
    if (this.tree) return;
    const el = document.createElementNS(NS, 'g');
    el.setAttribute('id', 'tree');
    el.setAttribute('opacity', '0');

    const tx = 14;
    const branchY = 53;
    const rx = A.PIXEL ? 0 : 1.6;
    let s = '';
    // trunk
    s += `<rect x="${tx - 4}" y="30" width="9" height="${G.ground - 30}" rx="${rx}" fill="${PAL.bark}"/>`;
    s += `<rect x="${tx - 4}" y="30" width="3" height="${G.ground - 30}" rx="${rx}" fill="${PAL.barkDk}"/>`;
    for (let i = 0; i < 6; i++) {
      s += `<rect x="${tx + 1}" y="${40 + i * 7}" width="3" height="1" rx="${rx * 0.3}" fill="${PAL.barkDk}"/>`;
    }
    // root flare
    s += `<rect x="${tx - 8}" y="${G.ground - 3}" width="17" height="3" rx="${rx}" fill="${PAL.bark}"/>`;
    // branch the cat sits on
    s += `<rect x="${tx - 1}" y="${branchY}" width="30" height="4" rx="${rx}" fill="${PAL.bark}"/>`;
    s += `<rect x="${tx - 1}" y="${branchY}" width="30" height="1" rx="${rx * 0.3}" fill="${PAL.barkDk}"/>`;
    // foliage, weighted to the left so the cat reads clearly on the branch
    const blobs = [
      [tx - 1, 26, 14, 11],
      [tx - 10, 35, 9, 7],
      [tx + 9, 21, 10, 8],
      [tx - 4, 18, 9, 7],
    ];
    for (const b of blobs) {
      s += A.toSvg(A.blob(b[0], b[1], b[2], b[3], 2.2), PAL.leafDk);
    }
    for (const b of blobs) {
      s += A.toSvg(A.blob(b[0], b[1] - 1, b[2] - 1.5, b[3] - 1.5, 2.2), PAL.leaf);
    }
    s += A.toSvg(A.blob(tx - 4, 22, 7, 5, 2.2), PAL.leafLt);

    el.innerHTML = s;
    this.worldLayer.appendChild(el);
    this.tree = el;

    let t = 0;
    el.setAttribute('transform', 'translate(-6 0)');
    const id = setInterval(() => {
      t += 0.08;
      const k = Math.min(1, t);
      el.setAttribute('opacity', String(k));
      el.setAttribute('transform', `translate(${-6 * (1 - k)} 0)`);
      if (k >= 1) clearInterval(id);
    }, 16);
  };

  Pet.prototype.hideTree = function () {
    if (!this.tree) return;
    const el = this.tree;
    this.tree = null;
    el.setAttribute('opacity', '0');
    setTimeout(() => el.remove(), 300);
  };

  const api = { Pet, makePose, POSE_DEFAULT, clamp, rnd };
  window.Mikan = api;
})();
