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

function path(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}

/** While true, shapes draw as one solid dark halo (a thick outline pass under the coloured pass). */
let haloPass = 0;

function finish(ctx, fill, stroke, width) {
  if (haloPass) {
    ctx.fillStyle = INK;
    ctx.fill();
    ctx.lineWidth = width + haloPass;
    ctx.strokeStyle = INK;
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

const SHAPES = {
  shield(ctx, k, fill, ink, accent) {
    path(ctx, [[-11 * k, 16 * k], [-13 * k, -6 * k], [-6 * k, -14 * k], [8 * k, -14 * k], [13 * k, -6 * k], [12 * k, 16 * k]]);
    finish(ctx, fill, ink, 3 * k);
    circle(ctx, 0, -20 * k, 9 * k);
    finish(ctx, fill, ink, 3 * k);
    path(ctx, [[-3 * k, -30 * k], [3 * k, -38 * k], [5 * k, -28 * k]]);
    finish(ctx, accent, ink, 2.5 * k);
    path(ctx, [[-24 * k, -10 * k], [-6 * k, -12 * k], [-5 * k, 6 * k], [-15 * k, 18 * k], [-25 * k, 6 * k]]);
    finish(ctx, accent, ink, 3 * k);
    path(ctx, [[-16 * k, -7 * k], [-14 * k, -7 * k], [-14 * k, 9 * k], [-16 * k, 9 * k]]);
    finish(ctx, '#ffffff', '#ffffff', 1);
  },
  bow(ctx, k, fill, ink, accent) {
    path(ctx, [[-9 * k, 16 * k], [-6 * k, -8 * k], [6 * k, -8 * k], [9 * k, 16 * k]]);
    finish(ctx, fill, ink, 3 * k);
    path(ctx, [[0, -38 * k], [-11 * k, -8 * k], [11 * k, -8 * k]]);
    finish(ctx, accent, ink, 3 * k);
    ctx.beginPath();
    ctx.arc(10 * k, -2 * k, 20 * k, -1.2, 1.2);
    ctx.lineWidth = 4 * k;
    ctx.strokeStyle = ink;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(10 * k + Math.cos(-1.2) * 20 * k, -2 * k + Math.sin(-1.2) * 20 * k);
    ctx.lineTo(10 * k + Math.cos(1.2) * 20 * k, -2 * k + Math.sin(1.2) * 20 * k);
    ctx.lineWidth = 1.5 * k;
    ctx.stroke();
  },
  cross(ctx, k, fill, ink, accent) {
    circle(ctx, 0, 3 * k, 15 * k);
    finish(ctx, fill, ink, 3 * k);
    circle(ctx, 0, -19 * k, 9 * k);
    finish(ctx, fill, ink, 3 * k);
    ctx.beginPath();
    ctx.arc(0, -21 * k, 9 * k, Math.PI, 0);
    finish(ctx, accent, ink, 2.5 * k);
    path(ctx, [[-3.5 * k, -6 * k], [3.5 * k, -6 * k], [3.5 * k, 0], [9.5 * k, 0], [9.5 * k, 7 * k], [3.5 * k, 7 * k], [3.5 * k, 13 * k], [-3.5 * k, 13 * k], [-3.5 * k, 7 * k], [-9.5 * k, 7 * k], [-9.5 * k, 0], [-3.5 * k, 0]]);
    finish(ctx, accent, ink, 2 * k);
  },
  blade(ctx, k, fill, ink, accent) {
    path(ctx, [[0, -8 * k], [12 * k, 4 * k], [0, 17 * k], [-12 * k, 4 * k]]);
    finish(ctx, fill, ink, 3 * k);
    path(ctx, [[0, -30 * k], [8 * k, -19 * k], [0, -9 * k], [-8 * k, -19 * k]]);
    finish(ctx, fill, ink, 3 * k);
    for (const s of [-1, 1]) {
      path(ctx, [[s * 6 * k, 0], [s * 26 * k, -30 * k], [s * 22 * k, -33 * k], [s * 3 * k, -4 * k]]);
      finish(ctx, accent, ink, 2.5 * k);
    }
  },
  bomb(ctx, k, fill, ink, accent) {
    path(ctx, [[-13 * k, 16 * k], [-13 * k, -6 * k], [0, -13 * k], [13 * k, -6 * k], [13 * k, 16 * k]]);
    finish(ctx, fill, ink, 3 * k);
    circle(ctx, 0, -20 * k, 8 * k);
    finish(ctx, fill, ink, 3 * k);
    circle(ctx, 17 * k, -16 * k, 8 * k);
    finish(ctx, '#3b3b4a', ink, 2.5 * k);
    path(ctx, [[20 * k, -24 * k], [24 * k, -32 * k], [27 * k, -28 * k]]);
    finish(ctx, accent, ink, 2 * k);
  },
  star(ctx, k, fill, ink, accent) {
    path(ctx, [[-14 * k, 16 * k], [0, -10 * k], [14 * k, 16 * k]]);
    finish(ctx, fill, ink, 3 * k);
    path(ctx, [[-14 * k, -14 * k], [0, -42 * k], [14 * k, -14 * k]]);
    finish(ctx, accent, ink, 3 * k);
    circle(ctx, 0, -10 * k, 7 * k);
    finish(ctx, fill, ink, 2.5 * k);
    const sx = -20 * k;
    const sy = -4 * k;
    const pts = [];
    for (let i = 0; i < 10; i += 1) {
      const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
      const r = i % 2 === 0 ? 8 * k : 3.5 * k;
      pts.push([sx + Math.cos(a) * r, sy + Math.sin(a) * r]);
    }
    path(ctx, pts);
    finish(ctx, '#ffffff', ink, 2 * k);
  },
  chevron(ctx, k, fill, ink, accent) {
    path(ctx, [[-16 * k, 16 * k], [0, -4 * k], [16 * k, 16 * k], [0, 8 * k]]);
    finish(ctx, fill, ink, 3 * k);
    path(ctx, [[-10 * k, -14 * k], [0, -30 * k], [10 * k, -14 * k], [0, -6 * k]]);
    finish(ctx, accent, ink, 3 * k);
    path(ctx, [[14 * k, -2 * k], [26 * k, -12 * k], [24 * k, -4 * k]]);
    finish(ctx, fill, ink, 2 * k);
  },
  flag(ctx, k, fill, ink, accent) {
    path(ctx, [[-10 * k, 16 * k], [-10 * k, -8 * k], [8 * k, -8 * k], [8 * k, 16 * k]]);
    finish(ctx, fill, ink, 3 * k);
    circle(ctx, -1 * k, -17 * k, 8 * k);
    finish(ctx, fill, ink, 3 * k);
    ctx.beginPath();
    ctx.moveTo(14 * k, 16 * k);
    ctx.lineTo(14 * k, -40 * k);
    ctx.lineWidth = 3.5 * k;
    ctx.strokeStyle = ink;
    ctx.stroke();
    path(ctx, [[14 * k, -40 * k], [32 * k, -34 * k], [14 * k, -26 * k]]);
    finish(ctx, accent, ink, 2.5 * k);
  },
  horns(ctx, k, fill, ink, accent) {
    path(ctx, [[-15 * k, 16 * k], [-15 * k, -14 * k], [15 * k, -14 * k], [15 * k, 16 * k]]);
    finish(ctx, fill, ink, 3.5 * k);
    for (const s of [-1, 1]) {
      path(ctx, [[s * 8 * k, -14 * k], [s * 22 * k, -34 * k], [s * 15 * k, -14 * k]]);
      finish(ctx, accent, ink, 3 * k);
    }
    path(ctx, [[-10 * k, -6 * k], [10 * k, -6 * k], [10 * k, 0], [-10 * k, 0]]);
    finish(ctx, accent, accent, 1);
  },
  antenna(ctx, k, fill, ink, accent) {
    circle(ctx, 0, 2 * k, 14 * k);
    finish(ctx, fill, ink, 3.5 * k);
    ctx.beginPath();
    ctx.moveTo(0, -12 * k);
    ctx.lineTo(0, -34 * k);
    ctx.lineWidth = 3 * k;
    ctx.strokeStyle = ink;
    ctx.stroke();
    circle(ctx, 0, -36 * k, 5 * k);
    finish(ctx, accent, ink, 2.5 * k);
    circle(ctx, 4 * k, 0, 4.5 * k);
    finish(ctx, accent, accent, 1);
    path(ctx, [[12 * k, -2 * k], [26 * k, -16 * k], [28 * k, -10 * k], [14 * k, 4 * k]]);
    finish(ctx, fill, ink, 2.5 * k);
  },
  wedge(ctx, k, fill, ink, accent) {
    path(ctx, [[-20 * k, 16 * k], [-16 * k, -18 * k], [22 * k, 4 * k], [20 * k, 16 * k]]);
    finish(ctx, fill, ink, 3.5 * k);
    path(ctx, [[16 * k, -6 * k], [26 * k, -2 * k], [24 * k, 14 * k], [16 * k, 14 * k]]);
    finish(ctx, accent, ink, 3 * k);
    circle(ctx, -6 * k, -4 * k, 4 * k);
    finish(ctx, accent, accent, 1);
  },
  pod(ctx, k, fill, ink, accent) {
    ctx.beginPath();
    ctx.ellipse(0, 0, 14 * k, 17 * k, 0, 0, Math.PI * 2);
    finish(ctx, fill, ink, 3.5 * k);
    path(ctx, [[-4 * k, -14 * k], [4 * k, -14 * k], [4 * k, -24 * k], [-4 * k, -24 * k]]);
    finish(ctx, accent, ink, 2 * k);
    for (const s of [-1, 1]) {
      circle(ctx, s * 18 * k, -8 * k, 6 * k);
      finish(ctx, accent, ink, 2.5 * k);
    }
  },
  barrel(ctx, k, fill, ink, accent) {
    path(ctx, [[-13 * k, 16 * k], [-16 * k, 0], [-13 * k, -16 * k], [13 * k, -16 * k], [16 * k, 0], [13 * k, 16 * k]]);
    finish(ctx, fill, ink, 3.5 * k);
    path(ctx, [[-15 * k, -3 * k], [15 * k, -3 * k], [15 * k, 3 * k], [-15 * k, 3 * k]]);
    finish(ctx, accent, ink, 2 * k);
    path(ctx, [[0, -16 * k], [4 * k, -30 * k], [8 * k, -26 * k]]);
    finish(ctx, accent, ink, 2 * k);
  },
  tower(ctx, k, fill, ink, accent) {
    path(ctx, [[-12 * k, 16 * k], [-12 * k, -18 * k], [12 * k, -18 * k], [12 * k, 16 * k]]);
    finish(ctx, fill, ink, 3.5 * k);
    path(ctx, [[-26 * k, -16 * k], [-10 * k, -20 * k], [-10 * k, 14 * k], [-26 * k, 10 * k]]);
    finish(ctx, accent, ink, 3 * k);
    circle(ctx, 4 * k, -8 * k, 4 * k);
    finish(ctx, accent, accent, 1);
  },
  crown(ctx, k, fill, ink, accent) {
    path(ctx, [[-16 * k, 16 * k], [-14 * k, -14 * k], [14 * k, -14 * k], [16 * k, 16 * k]]);
    finish(ctx, fill, ink, 3.5 * k);
    path(ctx, [[-14 * k, -14 * k], [-14 * k, -34 * k], [-6 * k, -24 * k], [0, -38 * k], [6 * k, -24 * k], [14 * k, -34 * k], [14 * k, -14 * k]]);
    finish(ctx, accent, ink, 3 * k);
    path(ctx, [[-8 * k, -4 * k], [8 * k, -4 * k], [6 * k, 4 * k], [-6 * k, 4 * k]]);
    finish(ctx, accent, accent, 1);
  },
  gear(ctx, k, fill, ink, accent) {
    const pts = [];
    for (let i = 0; i < 16; i += 1) {
      const a = (i / 16) * Math.PI * 2;
      const r = i % 2 === 0 ? 26 * k : 20 * k;
      pts.push([Math.cos(a) * r, -6 * k + Math.sin(a) * r]);
    }
    path(ctx, pts);
    finish(ctx, fill, ink, 4 * k);
    path(ctx, [[-14 * k, -2 * k], [14 * k, -2 * k], [10 * k, 10 * k], [-10 * k, 10 * k]]);
    finish(ctx, '#ffffff', ink, 2.5 * k);
    for (const s of [-1, 1]) {
      circle(ctx, s * 8 * k, -14 * k, 5 * k);
      finish(ctx, accent, ink, 2 * k);
    }
    path(ctx, [[-12 * k, -30 * k], [-6 * k, -44 * k], [0, -34 * k], [6 * k, -44 * k], [12 * k, -30 * k]]);
    finish(ctx, accent, ink, 3 * k);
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
  vanguard: 'shield', ranger: 'bow', medic: 'cross', striker: 'blade', sapper: 'bomb', frostcaller: 'star', scout: 'chevron', herald: 'flag',
  raider: 'horns', slinger: 'antenna', rammer: 'wedge', patcher: 'pod', boomer: 'barrel', shieldbot: 'tower', captain: 'crown', gearjaw: 'gear', cart: 'cart',
};

/**
 * Draw a unit silhouette centred on (x, y) at `size` px (a tile). Rangers: cream body, navy outline, round base;
 * Raiders: charcoal body, red outline, spiked base. `opts.faded` greys out a spent unit; `opts.noBase` skips the base.
 */
export function drawUnitSilhouette(ctx, kind, team, x, y, size, opts = {}) {
  const k = (size / 64) * (opts.scale ?? 1);
  ctx.save();
  ctx.translate(x, y);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (!opts.noBase) drawBase(ctx, team, k);
  const enemy = team === 'enemy';
  const fill = enemy ? '#3a3446' : '#fff8ea';
  const ink = enemy ? ENEMY_RING : INK;
  const accent = ACCENTS[kind] ?? '#888';
  if (opts.faded) ctx.globalAlpha = 0.55;
  const shape = SHAPES[SHAPE_OF[kind]] ?? (enemy ? SHAPES.horns : SHAPES.shield);
  // A thick dark halo first, so every silhouette reads at thumbnail size and in greyscale.
  haloPass = 7 * k;
  shape(ctx, k, fill, ink, accent);
  haloPass = 0;
  shape(ctx, k, fill, ink, accent);
  ctx.restore();
}
