// Unit art drawn in code: one distinct silhouette per class and enemy kind, Rangers on round blue bases, Raiders on red spiked bases.

export const INK = '#1b2a3a';
export const ALLY_RING = '#2a6df4';
export const ENEMY_RING = '#e8432e';

/** Accent colour per class / kind (secondary to shape: every silhouette differs in outline). */
export const ACCENTS = {
  vanguard: '#3d7bff', ranger: '#20b46a', medic: '#ff5d8f', striker: '#ffb020',
  sapper: '#ff7a1a', frostcaller: '#36c5f0', scout: '#9b6bff', herald: '#f2d32b',
  raider: '#ff6a3d', slinger: '#ffa23d', rammer: '#ff4a6a', patcher: '#6be07a', boomer: '#ffcf3d', shieldbot: '#8fa3ff',
  captain: '#ff3d7a', gearjaw: '#ffd23d', cart: '#c98b4a',
};

/** Body colour per class (cloak, armour or robe); Raiders are dark crimson with grey metal, the boss deep red and gold. */
const BODY = {
  vanguard: '#8fb0d8', ranger: '#4f9d5c', medic: '#ffffff', striker: '#ff9a3c',
  sapper: '#b07f50', frostcaller: '#a9e2f7', scout: '#a283dc', herald: '#f2c84a',
};
const ENEMY_BODY = '#6e1f2c';
const BOSS_BODY = '#8a1020';
const METAL = '#a3abb8';
const ALLY_ACCENT = { medic: '#e8322e', vanguard: '#2f5fd0', herald: '#c0392b', striker: '#7a3b12' };

function path(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}

/** While true, shapes draw as one solid dark halo (a thick outline pass under the coloured pass). */
let haloPass = 0;
let haloColor = INK;

let shadePass = null;
let rimPass = null;
let headFill = null;

function finish(ctx, fill, stroke, width) {
  if (rimPass) {
    // Rim light: an inner edge band, clipped to the part, bright only on the sun (top-left) side.
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = rimPass;
    ctx.lineWidth = width + 2.4;
    ctx.stroke();
    ctx.restore();
    return;
  }
  if (shadePass) {
    // Shading: a light left side and a darker right side over each filled part (no outline).
    ctx.fillStyle = shadePass;
    ctx.fill();
    return;
  }
  if (haloPass) {
    ctx.fillStyle = haloColor;
    ctx.fill();
    ctx.lineWidth = width + haloPass;
    ctx.strokeStyle = haloColor;
    ctx.stroke();
    return;
  }
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = width;
  ctx.strokeStyle = stroke;
  ctx.stroke();
}

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
}

/** The team base: Rangers stand on a round disc, Raiders on a spiked red star, so team reads by shape too. */
function drawBase(ctx, team, k) {
  if (team === 'enemy') {
    const pts = [];
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * Math.PI * 2;
      const r = i % 2 === 0 ? 25 * k : 19 * k;
      pts.push([Math.cos(a) * r, 18 * k + Math.sin(a) * r * 0.42]);
    }
    path(ctx, pts);
    finish(ctx, '#ffd9d2', INK, 6 * k);
    finish(ctx, '#ffd9d2', ENEMY_RING, 3.5 * k);
  } else {
    ctx.beginPath();
    ctx.ellipse(0, 18 * k, 23 * k, 9.5 * k, 0, 0, Math.PI * 2);
    finish(ctx, '#d6e6ff', INK, 7 * k);
    finish(ctx, 'rgba(214,230,255,0)', ALLY_RING, 4 * k);
  }
}

/**
 * A small character: two legs, a torso and a head (round for Rangers, boxy for Raider bots), feet at y = +16k.
 * `wide` widens the torso, `square` gives a bot head. Props are drawn on top by each class.
 */
function figure(ctx, k, fill, ink, opts = {}) {
  const w = opts.wide ?? 1;
  for (const s of [-1, 1]) {
    path(ctx, [[s * 2 * k, 4 * k], [s * 8 * k, 4 * k], [s * 8 * k, 16 * k], [s * 2 * k, 16 * k]]);
    finish(ctx, fill, ink, 2.5 * k);
  }
  path(ctx, [[-11 * w * k, 8 * k], [-13 * w * k, -11 * k], [-6 * k, -14 * k], [6 * k, -14 * k], [13 * w * k, -11 * k], [11 * w * k, 8 * k]]);
  finish(ctx, fill, ink, 3 * k);
  if (opts.square) {
    path(ctx, [[-9 * k, -32 * k], [9 * k, -32 * k], [9 * k, -15 * k], [-9 * k, -15 * k]]);
    finish(ctx, fill, ink, 3 * k);
    path(ctx, [[-6 * k, -26 * k], [6 * k, -26 * k], [6 * k, -22 * k], [-6 * k, -22 * k]]);
    finish(ctx, opts.eye ?? '#ff5a3d', opts.eye ?? '#ff5a3d', 1);
  } else {
    circle(ctx, 0, -23 * k, 9 * k);
    finish(ctx, headFill ?? fill, ink, 3 * k);
  }
  if (!haloPass && !shadePass) {
    // A small highlight on the head's lit (top-left) side.
    ctx.beginPath();
    ctx.arc(0, -23 * k, 5.5 * k, Math.PI * 1.1, Math.PI * 1.45);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 1.8 * k;
    ctx.stroke();
  }
}

function stick(ctx, k, x1, y1, x2, y2, ink, wdt = 3.5) {
  if (shadePass || rimPass) return;
  ctx.beginPath();
  ctx.moveTo(x1 * k, y1 * k);
  ctx.lineTo(x2 * k, y2 * k);
  ctx.lineWidth = wdt * k + haloPass;
  ctx.strokeStyle = ink;
  ctx.stroke();
}

const SHAPES = {
  // Rangers
  shield(ctx, k, fill, ink, accent) {
    figure(ctx, k, fill, ink, { wide: 1.1 });
    path(ctx, [[-4 * k, -31 * k], [0, -37 * k], [4 * k, -31 * k]]);
    finish(ctx, accent, ink, 2.5 * k);
    path(ctx, [[-27 * k, -14 * k], [-7 * k, -16 * k], [-6 * k, 4 * k], [-17 * k, 17 * k], [-28 * k, 4 * k]]);
    finish(ctx, accent, ink, 3 * k);
    path(ctx, [[-18 * k, -10 * k], [-16 * k, -10 * k], [-16 * k, 8 * k], [-18 * k, 8 * k]]);
    finish(ctx, '#ffffff', '#ffffff', 1);
  },
  bow(ctx, k, fill, ink, accent) {
    figure(ctx, k, fill, ink);
    path(ctx, [[0, -40 * k], [-11 * k, -20 * k], [11 * k, -20 * k]]);
    finish(ctx, accent, ink, 3 * k);
    ctx.beginPath();
    ctx.arc(10 * k, -6 * k, 22 * k, -1.25, 1.25);
    ctx.lineWidth = 4.5 * k + haloPass;
    ctx.strokeStyle = haloPass ? haloColor : ink;
    ctx.stroke();
    stick(ctx, k, 10 + Math.cos(-1.25) * 22, -6 + Math.sin(-1.25) * 22, 10 + Math.cos(1.25) * 22, -6 + Math.sin(1.25) * 22, haloPass ? haloColor : ink, 1.5);
  },
  cross(ctx, k, fill, ink, accent) {
    figure(ctx, k, fill, ink, { wide: 1.15 });
    ctx.beginPath();
    ctx.arc(0, -25 * k, 9 * k, Math.PI, 0);
    finish(ctx, accent, ink, 2.5 * k);
    stick(ctx, k, 20, 16, 20, -30, haloPass ? haloColor : ink, 3);
    path(ctx, [[16 * k, -40 * k], [24 * k, -40 * k], [24 * k, -36 * k], [28 * k, -36 * k], [28 * k, -28 * k], [24 * k, -28 * k], [24 * k, -24 * k], [16 * k, -24 * k], [16 * k, -28 * k], [12 * k, -28 * k], [12 * k, -36 * k], [16 * k, -36 * k]]);
    finish(ctx, accent, ink, 2.5 * k);
    path(ctx, [[-3 * k, -9 * k], [3 * k, -9 * k], [3 * k, -5 * k], [7 * k, -5 * k], [7 * k, 1 * k], [3 * k, 1 * k], [3 * k, 5 * k], [-3 * k, 5 * k], [-3 * k, 1 * k], [-7 * k, 1 * k], [-7 * k, -5 * k], [-3 * k, -5 * k]]);
    finish(ctx, accent, accent, 1);
  },
  blade(ctx, k, fill, ink, accent) {
    for (const s of [-1, 1]) {
      path(ctx, [[s * 4 * k, -2 * k], [s * 28 * k, -38 * k], [s * 24 * k, -41 * k], [s * 1 * k, -6 * k]]);
      finish(ctx, '#e8eef6', ink, 2.5 * k);
    }
    figure(ctx, k, fill, ink);
    path(ctx, [[-10 * k, -27 * k], [10 * k, -27 * k], [10 * k, -23 * k], [-10 * k, -23 * k]]);
    finish(ctx, accent, ink, 2 * k);
    for (const s of [-1, 1]) {
      path(ctx, [[s * 10 * k, -6 * k], [s * 17 * k, -6 * k], [s * 17 * k, -2 * k], [s * 10 * k, -2 * k]]);
      finish(ctx, accent, ink, 2 * k);
    }
  },
  bomb(ctx, k, fill, ink, accent) {
    figure(ctx, k, fill, ink, { wide: 1.1 });
    path(ctx, [[-9 * k, -26 * k], [9 * k, -26 * k], [9 * k, -21 * k], [-9 * k, -21 * k]]);
    finish(ctx, '#3b3b4a', ink, 2 * k);
    circle(ctx, 19 * k, -18 * k, 10 * k);
    finish(ctx, '#3b3b4a', ink, 3 * k);
    path(ctx, [[21 * k, -28 * k], [26 * k, -38 * k], [30 * k, -33 * k]]);
    finish(ctx, accent, ink, 2 * k);
  },
  staff(ctx, k, fill, ink, accent) {
    figure(ctx, k, fill, ink);
    path(ctx, [[-12 * k, -28 * k], [0, -42 * k], [12 * k, -28 * k]]);
    finish(ctx, accent, ink, 3 * k);
    stick(ctx, k, -20, 16, -20, -30, haloPass ? haloColor : ink, 3.5);
    path(ctx, [[-20 * k, -46 * k], [-13 * k, -36 * k], [-20 * k, -26 * k], [-27 * k, -36 * k]]);
    finish(ctx, '#bdf3ff', ink, 2.5 * k);
  },
  dagger(ctx, k, fill, ink, accent) {
    figure(ctx, k, fill, ink, { wide: 0.9 });
    ctx.beginPath();
    ctx.arc(0, -24 * k, 10 * k, Math.PI * 1.05, Math.PI * 1.95);
    finish(ctx, accent, ink, 2.5 * k);
    path(ctx, [[12 * k, -2 * k], [30 * k, -20 * k], [33 * k, -17 * k], [15 * k, 1 * k]]);
    finish(ctx, '#e8eef6', ink, 2.5 * k);
    path(ctx, [[9 * k, -5 * k], [18 * k, 4 * k], [16 * k, 6 * k], [7 * k, -3 * k]]);
    finish(ctx, accent, ink, 2 * k);
  },
  flag(ctx, k, fill, ink, accent) {
    figure(ctx, k, fill, ink);
    path(ctx, [[-10 * k, -30 * k], [10 * k, -30 * k], [7 * k, -36 * k], [-7 * k, -36 * k]]);
    finish(ctx, accent, ink, 2.5 * k);
    stick(ctx, k, 18, 16, 18, -46, haloPass ? haloColor : ink, 3.5);
    path(ctx, [[18 * k, -46 * k], [38 * k, -40 * k], [18 * k, -32 * k]]);
    finish(ctx, accent, ink, 2.5 * k);
  },
  // Raiders: each kind has its own body shape (not just a different arm), so they read apart in greyscale.
  horns(ctx, k, fill, ink, accent) {
    // Horned humanoid with a big axe.
    stick(ctx, k, 14, 14, 24, -40, haloPass ? haloColor : ink, 4);
    figure(ctx, k, fill, ink, { wide: 1.15, square: true });
    for (const s of [-1, 1]) {
      path(ctx, [[s * 6 * k, -31 * k], [s * 24 * k, -46 * k], [s * 18 * k, -34 * k], [s * 10 * k, -27 * k]]);
      finish(ctx, accent, ink, 2.5 * k);
    }
    path(ctx, [[22 * k, -44 * k], [38 * k, -48 * k], [42 * k, -34 * k], [36 * k, -22 * k], [24 * k, -28 * k]]);
    finish(ctx, '#d9dde6', ink, 2.5 * k);
  },
  sling(ctx, k, fill, ink, accent) {
    // Small wheeled body with a long sling arm raised high.
    for (const s of [-1, 1]) {
      circle(ctx, s * 11 * k, 9 * k, 7 * k);
      finish(ctx, '#2a2630', ink, 2.5 * k);
    }
    path(ctx, [[-16 * k, 4 * k], [-14 * k, -12 * k], [14 * k, -12 * k], [16 * k, 4 * k]]);
    finish(ctx, fill, ink, 3 * k);
    ctx.beginPath();
    ctx.arc(0, -12 * k, 10 * k, Math.PI, 0);
    finish(ctx, fill, ink, 3 * k);
    circle(ctx, -3 * k, -15 * k, 3.5 * k);
    finish(ctx, '#ff5a3d', '#ff5a3d', 1);
    stick(ctx, k, 8, -10, 22, -50, haloPass ? haloColor : ink, 4);
    stick(ctx, k, 22, -50, 32, -40, haloPass ? haloColor : ink, 2);
    circle(ctx, 33 * k, -37 * k, 6 * k);
    finish(ctx, accent, ink, 2.5 * k);
  },
  ram(ctx, k, fill, ink, accent) {
    // Wide low tank on treads with a short front ram; the whole body stays inside 1.1 tiles.
    path(ctx, [[-25 * k, 6 * k], [19 * k, 6 * k], [22 * k, 11 * k], [19 * k, 17 * k], [-25 * k, 17 * k], [-28 * k, 11 * k]]);
    finish(ctx, '#2a2630', ink, 3 * k);
    path(ctx, [[-24 * k, 6 * k], [-21 * k, -18 * k], [14 * k, -18 * k], [18 * k, 6 * k]]);
    finish(ctx, fill, ink, 3 * k);
    path(ctx, [[-12 * k, -18 * k], [-9 * k, -27 * k], [6 * k, -27 * k], [9 * k, -18 * k]]);
    finish(ctx, fill, ink, 3 * k);
    path(ctx, [[-6 * k, -24 * k], [4 * k, -24 * k], [4 * k, -21 * k], [-6 * k, -21 * k]]);
    finish(ctx, '#ff5a3d', '#ff5a3d', 1);
    path(ctx, [[16 * k, -20 * k], [22 * k, -20 * k], [28 * k, -12 * k], [25 * k, -6 * k], [28 * k, 0], [22 * k, 8 * k], [16 * k, 8 * k]]);
    finish(ctx, accent, ink, 3 * k);
  },
  wrench(ctx, k, fill, ink, accent) {
    // Hunched over, a big backpack on the back and a wrench in hand.
    for (const s of [-1, 1]) {
      path(ctx, [[s * 2 * k + 2 * k, 4 * k], [s * 8 * k + 2 * k, 4 * k], [s * 8 * k + 2 * k, 16 * k], [s * 2 * k + 2 * k, 16 * k]]);
      finish(ctx, fill, ink, 2.5 * k);
    }
    path(ctx, [[-30 * k, -30 * k], [-8 * k, -34 * k], [-6 * k, 2 * k], [-28 * k, 4 * k]]);
    finish(ctx, accent, ink, 3 * k);
    stick(ctx, k, -24, -32, -28, -46, haloPass ? haloColor : ink, 2.5);
    path(ctx, [[-12 * k, 8 * k], [-14 * k, -14 * k], [4 * k, -22 * k], [16 * k, -10 * k], [14 * k, 8 * k]]);
    finish(ctx, fill, ink, 3 * k);
    path(ctx, [[6 * k, -30 * k], [22 * k, -30 * k], [22 * k, -14 * k], [6 * k, -14 * k]]);
    finish(ctx, fill, ink, 3 * k);
    path(ctx, [[12 * k, -25 * k], [20 * k, -25 * k], [20 * k, -21 * k], [12 * k, -21 * k]]);
    finish(ctx, '#6be07a', '#6be07a', 1);
    stick(ctx, k, 16, 0, 30, -16, haloPass ? haloColor : ink, 4.5);
    path(ctx, [[26 * k, -18 * k], [28 * k, -28 * k], [32 * k, -22 * k], [36 * k, -26 * k], [38 * k, -16 * k], [30 * k, -12 * k]]);
    finish(ctx, '#d9dde6', ink, 2.5 * k);
  },
  overhead(ctx, k, fill, ink, accent) {
    // A round walking bomb with a lit fuse.
    for (const s of [-1, 1]) {
      path(ctx, [[s * 4 * k, 6 * k], [s * 12 * k, 6 * k], [s * 14 * k, 16 * k], [s * 2 * k, 16 * k]]);
      finish(ctx, fill, ink, 2.5 * k);
    }
    circle(ctx, 0, -12 * k, 21 * k);
    finish(ctx, fill, ink, 3.5 * k);
    path(ctx, [[-6 * k, -33 * k], [6 * k, -33 * k], [6 * k, -40 * k], [-6 * k, -40 * k]]);
    finish(ctx, '#8a8f9c', ink, 2.5 * k);
    ctx.beginPath();
    ctx.moveTo(0, -40 * k);
    ctx.quadraticCurveTo(4 * k, -52 * k, 14 * k, -50 * k);
    ctx.lineWidth = 3 * k + haloPass;
    ctx.strokeStyle = haloPass ? haloColor : ink;
    ctx.stroke();
    circle(ctx, 16 * k, -51 * k, 5 * k);
    finish(ctx, '#ffd23a', ink, 2 * k);
    for (const s of [-1, 1]) {
      circle(ctx, s * 7 * k, -14 * k, 3.5 * k);
      finish(ctx, accent, accent, 1);
    }
    ctx.beginPath();
    ctx.arc(-8 * k, -20 * k, 11 * k, Math.PI * 1.1, Math.PI * 1.45);
    ctx.lineWidth = 3 * k;
    ctx.strokeStyle = haloPass ? haloColor : 'rgba(255,255,255,0.35)';
    if (!haloPass) ctx.stroke();
  },
  tower(ctx, k, fill, ink, accent) {
    // Tall body standing behind a big tower shield.
    ctx.save();
    ctx.translate(0, 16 * k);
    ctx.scale(1, 1.18);
    ctx.translate(0, -16 * k);
    figure(ctx, k, fill, ink, { square: true });
    ctx.restore();
    path(ctx, [[-20 * k, -26 * k], [20 * k, -26 * k], [22 * k, 14 * k], [0, 20 * k], [-22 * k, 14 * k]]);
    finish(ctx, accent, ink, 3.5 * k);
    path(ctx, [[-3 * k, -20 * k], [3 * k, -20 * k], [3 * k, 12 * k], [-3 * k, 12 * k]]);
    finish(ctx, '#ffffff', '#ffffff', 1);
    for (const [rx, ry] of [[-14, -20], [14, -20], [-14, 8], [14, 8]]) {
      circle(ctx, rx * k, ry * k, 2.2 * k);
      finish(ctx, '#ffffff', '#ffffff', 1);
    }
  },
  plume(ctx, k, fill, ink, accent) {
    // Tall captain with a plumed helm, a cape and a banner on a pole.
    stick(ctx, k, -24, 16, -24, -56, haloPass ? haloColor : ink, 3.5);
    path(ctx, [[-24 * k, -56 * k], [-44 * k, -52 * k], [-38 * k, -44 * k], [-44 * k, -36 * k], [-24 * k, -38 * k]]);
    finish(ctx, accent, ink, 2.5 * k);
    ctx.save();
    ctx.translate(0, 16 * k);
    ctx.scale(1, 1.15);
    ctx.translate(0, -16 * k);
    path(ctx, [[-14 * k, -12 * k], [14 * k, -12 * k], [20 * k, 14 * k], [-20 * k, 14 * k]]);
    finish(ctx, accent, ink, 2.5 * k);
    figure(ctx, k, fill, ink, { wide: 1.1, square: true });
    ctx.restore();
    path(ctx, [[-2 * k, -38 * k], [8 * k, -60 * k], [24 * k, -62 * k], [14 * k, -50 * k], [6 * k, -38 * k]]);
    finish(ctx, accent, ink, 2.5 * k);
  },
  gear(ctx, k, fill, ink, accent) {
    figure(ctx, k, fill, ink, { wide: 1.4 });
    const pts = [];
    for (let i = 0; i < 16; i += 1) {
      const a = (i / 16) * Math.PI * 2;
      const r = i % 2 === 0 ? 17 * k : 13 * k;
      pts.push([Math.cos(a) * r, -28 * k + Math.sin(a) * r]);
    }
    path(ctx, pts);
    finish(ctx, fill, ink, 3.5 * k);
    path(ctx, [[-9 * k, -24 * k], [9 * k, -24 * k], [7 * k, -18 * k], [-7 * k, -18 * k]]);
    finish(ctx, '#ffffff', ink, 2 * k);
    for (const s of [-1, 1]) {
      circle(ctx, s * 6 * k, -32 * k, 3.5 * k);
      finish(ctx, accent, ink, 1.5 * k);
      path(ctx, [[s * 16 * k, -12 * k], [s * 30 * k, -4 * k], [s * 26 * k, 4 * k], [s * 14 * k, 0]]);
      finish(ctx, accent, ink, 2.5 * k);
    }
  },
  cart(ctx, k, fill, ink, accent) {
    path(ctx, [[-22 * k, 8 * k], [-22 * k, -14 * k], [22 * k, -14 * k], [22 * k, 8 * k]]);
    finish(ctx, accent, ink, 3 * k);
    path(ctx, [[-18 * k, -14 * k], [-12 * k, -26 * k], [12 * k, -26 * k], [18 * k, -14 * k]]);
    finish(ctx, '#fff3c4', ink, 2.5 * k);
    for (const s of [-1, 1]) {
      circle(ctx, s * 13 * k, 11 * k, 7 * k);
      finish(ctx, '#6b4a2b', ink, 2.5 * k);
    }
  },
};

export const SHAPE_OF = {
  vanguard: 'shield', ranger: 'bow', medic: 'cross', striker: 'blade', sapper: 'bomb', frostcaller: 'staff', scout: 'dagger', herald: 'flag',
  raider: 'horns', slinger: 'sling', rammer: 'ram', patcher: 'wrench', boomer: 'overhead', shieldbot: 'tower', captain: 'plume', gearjaw: 'gear', cart: 'cart',
};

/**
 * Draw a unit silhouette centred on (x, y) at `size` px (a tile). Rangers: cream body, navy outline, round base;
 * Raiders: charcoal body, red outline, spiked base. `opts.faded` greys out a spent unit; `opts.noBase` skips the base.
 */
/** The head highlight, redrawn over the shading for figures with a round head. */
function highlightPass(ctx, kind, k) {
  const round = ['shield', 'bow', 'cross', 'blade', 'bomb', 'staff', 'dagger', 'flag', 'gear'];
  if (!round.includes(SHAPE_OF[kind])) return;
  ctx.beginPath();
  ctx.arc(0, -23 * k, 5.5 * k, Math.PI * 1.1, Math.PI * 1.45);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 1.8 * k;
  ctx.stroke();
}

export function drawUnitSilhouette(ctx, kind, team, x, y, size, opts = {}) {
  const k = (size / 64) * (opts.scale ?? 1);
  ctx.save();
  ctx.translate(x, y);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (!opts.noBase) drawBase(ctx, team, k);
  const enemy = team === 'enemy';
  const boss = kind === 'gearjaw';
  const fill = enemy ? (boss ? BOSS_BODY : kind === 'cart' ? '#8a5a32' : ENEMY_BODY) : BODY[kind] ?? '#fff8ea';
  const ink = enemy ? ENEMY_RING : INK;
  const accent = enemy ? (boss ? '#f2c23a' : kind === 'cart' ? ACCENTS.cart : METAL) : ALLY_ACCENT[kind] ?? ACCENTS[kind] ?? '#888';
  headFill = enemy ? null : '#fff3e0';
  if (opts.faded) ctx.globalAlpha = 0.55;
  const shape = SHAPES[SHAPE_OF[kind]] ?? (enemy ? SHAPES.horns : SHAPES.shield);
  // A thick dark halo first, so every silhouette reads at thumbnail size and in greyscale.
  // A 2 px light rim outside the dark outline keeps stacked figures (one row behind another) apart.
  if (!opts.noBase) {
    haloColor = 'rgba(255, 255, 255, 0.9)';
    haloPass = Math.max(2, 3.6 * k) + 4;
    shape(ctx, k, fill, ink, accent);
  }
  haloColor = INK;
  haloPass = Math.max(2, 3.6 * k);
  shape(ctx, k, fill, ink, accent);
  haloPass = 0;
  shape(ctx, k, fill, ink, accent);
  // Simple shading in the light from the top-left: lit left side, shaded right side.
  const shade = ctx.createLinearGradient(-22 * k, -30 * k, 24 * k, 10 * k);
  shade.addColorStop(0, 'rgba(255, 255, 255, 0.22)');
  shade.addColorStop(0.45, 'rgba(255, 255, 255, 0)');
  shade.addColorStop(0.6, 'rgba(20, 20, 50, 0)');
  shade.addColorStop(1, 'rgba(20, 20, 50, 0.22)');
  shadePass = shade;
  shape(ctx, k, fill, ink, accent);
  shadePass = null;
  const rim = ctx.createLinearGradient(-24 * k, -40 * k, 2 * k, -8 * k);
  rim.addColorStop(0, 'rgba(255, 250, 225, 0.95)');
  rim.addColorStop(1, 'rgba(255, 250, 225, 0)');
  rimPass = rim;
  shape(ctx, k, fill, ink, accent);
  rimPass = null;
  headFill = null;
  // Redraw the outlines' head highlight on top of the shading.
  if (!opts.noBase) highlightPass(ctx, kind, k);
  ctx.restore();
}
