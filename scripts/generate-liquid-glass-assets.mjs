#!/usr/bin/env node
/**
 * Deterministic Multi-Theme Static WebP Asset Generator
 *
 * Generates:
 * 1. High-resolution (1600x900), Bayer-dithered ambient backdrop WebPs for
 *    Light and Dark (+10% lighter slate) color modes using lossless exact-RGB
 *    VP8L encoding (zero YUV 4:2:0 chroma blotching, zero 8-bit gradient banding).
 * 2. Two selectable 2x HiDPI lossless WebP 9-patch surface sets (`card`,
 *    `card-hover`, `control`, `bar`, `sheet`, `well`, `brand`) for Light & Dark:
 *    - `themes/liquid-glass/` ("Glassmorphism 3D"): full 3D specular rim & bevel depth.
 *    - `themes/glassmorphism/` ("Glassmorphism"): flatter frosted plane with half
 *      the highlight spread/depth and half the shadow spread/depth.
 *
 * Run via: npm run generate:glass-assets
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const OUTPUT_ROOT = path.resolve('packages/client/static/themes');
const LIQUID_GLASS_DIR = path.join(OUTPUT_ROOT, 'liquid-glass');
const GLASSMORPHISM_DIR = path.join(OUTPUT_ROOT, 'glassmorphism');

/**
 * Theme shading profiles controlling baked 9-patch highlight & shadow geometry.
 * `glass-3d` uses 1.0x multipliers to preserve the existing Glassmorphism 3D
 * WebP sprites unchanged; `glass-flat` halves highlight & shadow spread/depth.
 */
const THEME_PROFILES = [
  {
    id: 'glass-3d',
    dir: LIQUID_GLASS_DIR,
    relDir: 'liquid-glass',
    highlightSpreadScale: 1.0,
    highlightDepthScale: 1.0,
    shadowSpreadScale: 1.0,
    shadowDepthScale: 1.0,
    fillGradientScale: 1.0,
  },
  {
    id: 'glass-flat',
    dir: GLASSMORPHISM_DIR,
    relDir: 'glassmorphism',
    highlightSpreadScale: 0.5,
    highlightDepthScale: 0.5,
    shadowSpreadScale: 0.5,
    shadowDepthScale: 0.5,
    fillGradientScale: 0.5,
  },
];

/** Clamp a floating-point number to [min, max]. */
function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

/** Linear interpolation between a and b. */
function lerp(a, b, t) {
  return a + (b - a) * t;
}

/** Smoothstep Hermite interpolation. */
function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Parse [r, g, b] from a hex color like #181e2b. */
function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

/** Porter-Duff "source over" alpha compositing in straight float RGBA (0..255 RGB, 0..1 A). */
function compositeOver(dst, srcR, srcG, srcB, srcA) {
  if (srcA <= 0) return;
  const invSrcA = 1 - srcA;
  const outA = srcA + dst.a * invSrcA;
  if (outA <= 1e-6) {
    dst.r = dst.g = dst.b = dst.a = 0;
    return;
  }
  dst.r = (srcR * srcA + dst.r * dst.a * invSrcA) / outA;
  dst.g = (srcG * srcA + dst.g * dst.a * invSrcA) / outA;
  dst.b = (srcB * srcA + dst.b * dst.a * invSrcA) / outA;
  dst.a = outA;
}

/**
 * Build an NxN ordered Bayer dither matrix normalized to [-0.5, +0.5].
 * Provides 64 smooth sub-levels per RGB channel (equivalent to 14-bit gradients)
 * with zero banding, zero worm artifacts, and high lossless VP8L compressibility.
 */
function createBayerMatrix(size) {
  let matrix = [[0]];
  let guard = 0;
  while (matrix.length < size && guard < 16) {
    guard++;
    const s = matrix.length;
    const next = Array.from({ length: s * 2 }, () => new Array(s * 2));
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const v = matrix[y][x] * 4;
        next[y][x] = v;
        next[y][x + s] = v + 2;
        next[y + s][x] = v + 3;
        next[y + s][x + s] = v + 1;
      }
    }
    matrix = next;
  }
  const denom = size * size;
  return matrix.map((row) => row.map((v) => (v + 0.5) / denom - 0.5));
}

const BAYER_8X8 = createBayerMatrix(8);

/**
 * Exact 2D Signed Distance Function for a rounded box centered at origin.
 * Negative inside, 0 on boundary, positive outside.
 */
function sdRoundedBox(px, py, halfW, halfH, r) {
  const qx = Math.abs(px) - halfW + r;
  const qy = Math.abs(py) - halfH + r;
  const outside = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
  const inside = Math.min(Math.max(qx, qy), 0);
  return outside + inside - r;
}

/**
 * Generate a 1600x900 ambient backdrop using 64-bit float Gaussian light fields
 * and 8x8 ordered Bayer spatial dithering, encoded with lossless exact-RGB WebP
 * (VP8L) so there is zero 8-bit contour banding and zero YUV 4:2:0 blotchiness.
 */
async function generateAmbientBackdrop(name, spec, outDir, relDir) {
  const width = 1600;
  const height = 900;
  const baseRgb = hexToRgb(spec.base);
  const out = Buffer.allocUnsafe(width * height * 3);

  for (let y = 0; y < height; y++) {
    const ny = y / (height - 1);
    const bayerRow = BAYER_8X8[y & 7];
    for (let x = 0; x < width; x++) {
      const nx = x / (width - 1);

      // Subtle vertical atmospheric depth gradient across the canvas
      let r = baseRgb[0] + lerp(spec.topShift[0], spec.bottomShift[0], ny);
      let g = baseRgb[1] + lerp(spec.topShift[1], spec.bottomShift[1], ny);
      let b = baseRgb[2] + lerp(spec.topShift[2], spec.bottomShift[2], ny);

      // Accumulate smooth Gaussian ambient light fields (no hard radial stops)
      for (const orb of spec.orbs) {
        const dx = (nx - orb.cx) / orb.rx;
        const dy = (ny - orb.cy) / orb.ry;
        const d2 = dx * dx + dy * dy;
        if (d2 < 8.0) {
          const weight = Math.exp(-d2 * orb.falloff) * orb.alpha;
          r = lerp(r, orb.rgb[0], weight);
          g = lerp(g, orb.rgb[1], weight);
          b = lerp(b, orb.rgb[2], weight);
        }
      }

      // Apply channel-offset 8x8 ordered Bayer dithering for silky smooth gradients
      const dR = bayerRow[x & 7];
      const dG = BAYER_8X8[(y + 3) & 7][(x + 5) & 7];
      const dB = BAYER_8X8[(y + 5) & 7][(x + 2) & 7];
      const idx = (y * width + x) * 3;
      out[idx] = Math.round(clamp(r + dR, 0, 255));
      out[idx + 1] = Math.round(clamp(g + dG, 0, 255));
      out[idx + 2] = Math.round(clamp(b + dB, 0, 255));
    }
  }

  const outPath = path.join(outDir, `${name}.webp`);
  await sharp(out, { raw: { width, height, channels: 3 } })
    .webp({
      // Lossless VP8L preserves exact 24-bit RGB pixels with zero YUV 4:2:0
      // chroma subsampling, completely eliminating blotchy gradient blocks.
      lossless: true,
      effort: 6,
    })
    .toFile(outPath);

  const stat = await fs.stat(outPath);
  return { file: `${relDir}/${name}.webp`, width, height, bytes: stat.size };
}

/**
 * Generate a 2x HiDPI lossless WebP 9-patch surface sprite using exact SDF
 * geometry and a configurable shading profile (`glass-3d` vs flatter `glass-flat`).
 * Horizontal middle region is strictly horizontally invariant so
 * `border-image-repeat: stretch` produces zero streaks or distortion.
 */
async function generateNinePatchSprite(name, spec, profile) {
  const { width, height, radius, mode } = spec;
  const {
    highlightSpreadScale: hs,
    highlightDepthScale: hd,
    shadowSpreadScale: ss,
    shadowDepthScale: sd,
    fillGradientScale: fg,
  } = profile;

  // Flatten vertical fill gradient proportionally to fillGradientScale while
  // keeping the exact same average glass luminance & alpha.
  const midFill = [
    (spec.fillTop[0] + spec.fillBottom[0]) * 0.5,
    (spec.fillTop[1] + spec.fillBottom[1]) * 0.5,
    (spec.fillTop[2] + spec.fillBottom[2]) * 0.5,
    (spec.fillTop[3] + spec.fillBottom[3]) * 0.5,
  ];
  const fillTop = [
    lerp(midFill[0], spec.fillTop[0], fg),
    lerp(midFill[1], spec.fillTop[1], fg),
    lerp(midFill[2], spec.fillTop[2], fg),
    lerp(midFill[3], spec.fillTop[3], fg),
  ];
  const fillBottom = [
    lerp(midFill[0], spec.fillBottom[0], fg),
    lerp(midFill[1], spec.fillBottom[1], fg),
    lerp(midFill[2], spec.fillBottom[2], fg),
    lerp(midFill[3], spec.fillBottom[3], fg),
  ];

  // Precompute spread parameters (evaluate identically to original 3D constants at 1.0)
  const sheenSpread = 0.42 * hs;
  const topSpecSpread = 0.42 * hs;
  const rimOuter1 = 0.8 + 1.4 * hs;
  const rimInner0 = 0.8 + 1.8 * hs;
  const rimInner1 = 0.8 + 4.4 * hs;
  const topGlowEnd = 1.5 + 14.5 * hs;
  const borderTopSpread = 0.25 * hs;

  const bottomStart = 0.96 - 0.34 * ss;
  const bOuter1 = 0.8 + 1.2 * ss;
  const bInner0 = 0.8 + 2.0 * ss;
  const bInner1 = 0.8 + 4.7 * ss;

  const wellTopSpread = 14 * ss;
  const wellSideSpread = 6 * ss;
  const lipBandStart = 1.5 + 3.5 * hs;
  const lipVertStart = 0.96 - 0.31 * hs;

  const rgba = Buffer.allocUnsafe(width * height * 4);
  const halfW = width / 2;
  const halfH = height / 2;

  for (let y = 0; y < height; y++) {
    const py = y + 0.5 - halfH;
    const ny = y / (height - 1);

    // 1D vertical error-free TPDF sub-LSB dither (constant across x so horizontal
    // 9-patch stretching never produces vertical streaks or noise elongation)
    const vDither = ((y % 2 === 0 ? 0.25 : -0.25) + ((y % 4) - 1.5) * 0.12);

    for (let x = 0; x < width; x++) {
      const px = x + 0.5 - halfW;
      const dist =
        radius > 0
          ? sdRoundedBox(px, py, halfW, halfH, radius)
          : Math.max(Math.abs(px) - halfW, Math.abs(py) - halfH);

      // Anti-aliased shape coverage (1 inside, 0 outside)
      const coverage = clamp(0.5 - dist, 0, 1);
      const outIdx = (y * width + x) * 4;

      if (coverage <= 0) {
        rgba[outIdx] = 0;
        rgba[outIdx + 1] = 0;
        rgba[outIdx + 2] = 0;
        rgba[outIdx + 3] = 0;
        continue;
      }

      // Compute base glass fill (vertical gradient + optional upper glossy band)
      const gradT = smoothstep(0, 1, ny);
      const baseR = lerp(fillTop[0], fillBottom[0], gradT);
      const baseG = lerp(fillTop[1], fillBottom[1], gradT);
      const baseB = lerp(fillTop[2], fillBottom[2], gradT);
      const baseA = lerp(fillTop[3], fillBottom[3], gradT);

      const pixel = { r: baseR, g: baseG, b: baseB, a: baseA };

      // Subtle upper refractive glass sheen (1D vertical so 9-patch stretch is clean)
      if (spec.sheenAlpha > 0) {
        const sheenMask = Math.pow(1 - smoothstep(0, sheenSpread, ny), 1.8);
        compositeOver(
          pixel,
          spec.sheenRgb[0],
          spec.sheenRgb[1],
          spec.sheenRgb[2],
          sheenMask * spec.sheenAlpha * hd
        );
      }

      // Inner distance from perimeter (positive going inward)
      const innerDist = -dist;

      if (mode === 'well') {
        // Recessed optical glass well: soft inner top shadow + crisp bottom catch-light
        const topDepth = clamp(1 - y / wellTopSpread, 0, 1);
        const topShadow = topDepth * topDepth * spec.innerShadowAlpha * sd;
        compositeOver(
          pixel,
          spec.innerShadowRgb[0],
          spec.innerShadowRgb[1],
          spec.innerShadowRgb[2],
          topShadow
        );

        // Subtle side inner inset shading near left/right walls
        const sideWall = smoothstep(wellSideSpread, 0, innerDist) * 0.35 * spec.innerShadowAlpha * sd;
        compositeOver(
          pixel,
          spec.innerShadowRgb[0],
          spec.innerShadowRgb[1],
          spec.innerShadowRgb[2],
          sideWall
        );

        // Delicate bottom inner catch-light lip
        const bottomLipMask =
          smoothstep(lipBandStart, 1.5, innerDist) * smoothstep(lipVertStart, 0.96, ny);
        compositeOver(
          pixel,
          spec.specularRgb[0],
          spec.specularRgb[1],
          spec.specularRgb[2],
          bottomLipMask * spec.specularAlpha * hd
        );
      } else {
        // Elevated Glass: curved top specular rim + bottom bevel scaled by theme profile
        const topWeight = 1 - smoothstep(0.0, topSpecSpread, ny);
        const rimBand =
          smoothstep(0.8, rimOuter1, innerDist) * (1 - smoothstep(rimInner0, rimInner1, innerDist));
        const rimAlpha = rimBand * topWeight * spec.specularAlpha * hd;
        compositeOver(pixel, spec.specularRgb[0], spec.specularRgb[1], spec.specularRgb[2], rimAlpha);

        // Soft secondary top bevel halo just inside the specular rim
        const softTopGlow = (1 - smoothstep(1.5, topGlowEnd, y)) * spec.topGlowAlpha * hd;
        compositeOver(pixel, spec.specularRgb[0], spec.specularRgb[1], spec.specularRgb[2], softTopGlow);

        // Lower inner bevel shade for physical glass thickness
        const bottomWeight = smoothstep(bottomStart, 0.96, ny);
        const bottomBand =
          smoothstep(0.8, bOuter1, innerDist) * (1 - smoothstep(bInner0, bInner1, innerDist));
        compositeOver(
          pixel,
          spec.bevelBottomRgb[0],
          spec.bevelBottomRgb[1],
          spec.bevelBottomRgb[2],
          bottomBand * bottomWeight * spec.bevelBottomAlpha * sd
        );
      }

      // Crisp 2px (1 CSS px at 2x) perimeter hairline border
      if (spec.borderAlpha > 0) {
        const borderBand = 1 - smoothstep(1.2, 2.4, innerDist);
        // Brighten the top border edge for optical refraction
        const topBoost =
          mode === 'well' ? 0 : (1 - smoothstep(0.0, borderTopSpread, ny)) * spec.borderTopBoost * hd;
        const bR = lerp(spec.borderRgb[0], 255, topBoost);
        const bG = lerp(spec.borderRgb[1], 255, topBoost);
        const bB = lerp(spec.borderRgb[2], 255, topBoost);
        compositeOver(pixel, bR, bG, bB, borderBand * spec.borderAlpha);
      }

      rgba[outIdx] = Math.round(clamp(pixel.r + vDither, 0, 255));
      rgba[outIdx + 1] = Math.round(clamp(pixel.g + vDither, 0, 255));
      rgba[outIdx + 2] = Math.round(clamp(pixel.b + vDither, 0, 255));
      rgba[outIdx + 3] = Math.round(clamp(pixel.a * coverage * 255, 0, 255));
    }
  }

  const outPath = path.join(profile.dir, `${name}.webp`);
  await sharp(rgba, { raw: { width, height, channels: 4 } })
    .webp({
      lossless: true,
      effort: 6,
    })
    .toFile(outPath);

  const stat = await fs.stat(outPath);
  return { file: `${profile.relDir}/${name}.webp`, width, height, bytes: stat.size };
}

const AMBIENT_SPECS = {
  'ambient-light': {
    base: '#eef2f8',
    topShift: [4, 4, 5],
    bottomShift: [-5, -3, 1],
    orbs: [
      // Upper-left warm Svelte ember peach glow
      { cx: 0.1, cy: 0.08, rx: 0.44, ry: 0.52, falloff: 1.45, rgb: [255, 134, 92], alpha: 0.22 },
      // Upper-right cool sky cyan refraction
      { cx: 0.9, cy: 0.26, rx: 0.46, ry: 0.56, falloff: 1.4, rgb: [92, 198, 252], alpha: 0.24 },
      // Lower-center soft indigo pearl bloom
      { cx: 0.46, cy: 0.94, rx: 0.52, ry: 0.5, falloff: 1.35, rgb: [145, 154, 250], alpha: 0.19 },
    ],
  },
  'ambient-dark': {
    // +10% lighter Deep Slate baseline (#181e2b)
    base: '#181e2b',
    topShift: [4, 5, 8],
    bottomShift: [-4, -4, -3],
    orbs: [
      // Upper-left luminous ember glow
      { cx: 0.1, cy: 0.08, rx: 0.44, ry: 0.52, falloff: 1.5, rgb: [255, 112, 64], alpha: 0.2 },
      // Upper-right sapphire cyan light field
      { cx: 0.9, cy: 0.26, rx: 0.46, ry: 0.56, falloff: 1.45, rgb: [72, 192, 252], alpha: 0.19 },
      // Lower-center soft indigo depth glow
      { cx: 0.46, cy: 0.94, rx: 0.52, ry: 0.5, falloff: 1.4, rgb: [118, 124, 246], alpha: 0.18 },
    ],
  },
};

const NINE_PATCH_SPECS = {
  // Elevated Glass Cards (rounded-3xl = 24px CSS -> 48px @ 2x)
  'glass-card-light': {
    width: 256,
    height: 256,
    radius: 48,
    mode: 'elevated',
    fillTop: [255, 255, 255, 0.91],
    fillBottom: [243, 247, 254, 0.8],
    sheenRgb: [255, 255, 255],
    sheenAlpha: 0.3,
    specularRgb: [255, 255, 255],
    specularAlpha: 0.98,
    topGlowAlpha: 0.22,
    bevelBottomRgb: [15, 23, 42],
    bevelBottomAlpha: 0.07,
    borderRgb: [15, 23, 42],
    borderAlpha: 0.09,
    borderTopBoost: 0.72,
  },
  'glass-card-hover-light': {
    width: 256,
    height: 256,
    radius: 48,
    mode: 'elevated',
    fillTop: [255, 255, 255, 0.96],
    fillBottom: [246, 250, 255, 0.87],
    sheenRgb: [255, 255, 255],
    sheenAlpha: 0.42,
    specularRgb: [255, 255, 255],
    specularAlpha: 1.0,
    topGlowAlpha: 0.3,
    bevelBottomRgb: [15, 23, 42],
    bevelBottomAlpha: 0.08,
    borderRgb: [15, 23, 42],
    borderAlpha: 0.13,
    borderTopBoost: 0.8,
  },
  'glass-card-dark': {
    width: 256,
    height: 256,
    radius: 48,
    mode: 'elevated',
    fillTop: [58, 69, 93, 0.86],
    fillBottom: [38, 46, 65, 0.76],
    sheenRgb: [216, 230, 255],
    sheenAlpha: 0.08,
    specularRgb: [255, 255, 255],
    specularAlpha: 0.34,
    topGlowAlpha: 0.1,
    bevelBottomRgb: [6, 9, 16],
    bevelBottomAlpha: 0.42,
    borderRgb: [255, 255, 255],
    borderAlpha: 0.14,
    borderTopBoost: 0.45,
  },
  'glass-card-hover-dark': {
    width: 256,
    height: 256,
    radius: 48,
    mode: 'elevated',
    fillTop: [68, 80, 107, 0.91],
    fillBottom: [45, 54, 76, 0.82],
    sheenRgb: [224, 236, 255],
    sheenAlpha: 0.12,
    specularRgb: [255, 255, 255],
    specularAlpha: 0.44,
    topGlowAlpha: 0.14,
    bevelBottomRgb: [6, 9, 16],
    bevelBottomAlpha: 0.44,
    borderRgb: [255, 255, 255],
    borderAlpha: 0.2,
    borderTopBoost: 0.55,
  },

  // Glass Controls: secondary buttons, active segmented tabs, nav lenses (rounded-2xl = 16px CSS -> 32px @ 2x)
  'glass-control-light': {
    width: 192,
    height: 192,
    radius: 32,
    mode: 'elevated',
    fillTop: [255, 255, 255, 0.94],
    fillBottom: [243, 247, 254, 0.84],
    sheenRgb: [255, 255, 255],
    sheenAlpha: 0.34,
    specularRgb: [255, 255, 255],
    specularAlpha: 0.98,
    topGlowAlpha: 0.24,
    bevelBottomRgb: [15, 23, 42],
    bevelBottomAlpha: 0.08,
    borderRgb: [15, 23, 42],
    borderAlpha: 0.1,
    borderTopBoost: 0.72,
  },
  'glass-control-dark': {
    width: 192,
    height: 192,
    radius: 32,
    mode: 'elevated',
    fillTop: [64, 76, 102, 0.88],
    fillBottom: [43, 52, 73, 0.8],
    sheenRgb: [220, 234, 255],
    sheenAlpha: 0.1,
    specularRgb: [255, 255, 255],
    specularAlpha: 0.36,
    topGlowAlpha: 0.11,
    bevelBottomRgb: [6, 9, 16],
    bevelBottomAlpha: 0.42,
    borderRgb: [255, 255, 255],
    borderAlpha: 0.16,
    borderTopBoost: 0.48,
  },

  // Sticky Top App Bar & Fixed Bottom Dock (full-bleed edge bar)
  'glass-bar-light': {
    width: 256,
    height: 128,
    radius: 0,
    mode: 'elevated',
    fillTop: [255, 255, 255, 0.94],
    fillBottom: [242, 246, 253, 0.9],
    sheenRgb: [255, 255, 255],
    sheenAlpha: 0.24,
    specularRgb: [255, 255, 255],
    specularAlpha: 0.96,
    topGlowAlpha: 0.2,
    bevelBottomRgb: [15, 23, 42],
    bevelBottomAlpha: 0.06,
    borderRgb: [15, 23, 42],
    borderAlpha: 0.0,
    borderTopBoost: 0.0,
  },
  'glass-bar-dark': {
    width: 256,
    height: 128,
    radius: 0,
    mode: 'elevated',
    fillTop: [48, 57, 78, 0.95],
    fillBottom: [33, 40, 56, 0.92],
    sheenRgb: [215, 228, 255],
    sheenAlpha: 0.07,
    specularRgb: [255, 255, 255],
    specularAlpha: 0.3,
    topGlowAlpha: 0.08,
    bevelBottomRgb: [6, 9, 16],
    bevelBottomAlpha: 0.35,
    borderRgb: [255, 255, 255],
    borderAlpha: 0.0,
    borderTopBoost: 0.0,
  },

  // Bottom Sheets & Desktop Centered Modals (high-contrast frosted glass, 28px CSS -> 56px @ 2x)
  'glass-sheet-light': {
    width: 256,
    height: 256,
    radius: 52,
    mode: 'elevated',
    fillTop: [255, 255, 255, 0.97],
    fillBottom: [243, 247, 254, 0.94],
    sheenRgb: [255, 255, 255],
    sheenAlpha: 0.3,
    specularRgb: [255, 255, 255],
    specularAlpha: 1.0,
    topGlowAlpha: 0.22,
    bevelBottomRgb: [15, 23, 42],
    bevelBottomAlpha: 0.07,
    borderRgb: [15, 23, 42],
    borderAlpha: 0.1,
    borderTopBoost: 0.82,
  },
  'glass-sheet-dark': {
    width: 256,
    height: 256,
    radius: 52,
    mode: 'elevated',
    fillTop: [52, 62, 84, 0.96],
    fillBottom: [34, 41, 58, 0.94],
    sheenRgb: [220, 232, 255],
    sheenAlpha: 0.09,
    specularRgb: [255, 255, 255],
    specularAlpha: 0.38,
    topGlowAlpha: 0.12,
    bevelBottomRgb: [6, 9, 16],
    bevelBottomAlpha: 0.45,
    borderRgb: [255, 255, 255],
    borderAlpha: 0.18,
    borderTopBoost: 0.55,
  },

  // Recessed Optical Glass Wells (inputs, textareas, tabs track, diagnostics <pre>)
  'glass-well-light': {
    width: 192,
    height: 192,
    radius: 32,
    mode: 'well',
    fillTop: [236, 241, 250, 0.84],
    fillBottom: [248, 251, 255, 0.88],
    sheenRgb: [255, 255, 255],
    sheenAlpha: 0.0,
    innerShadowRgb: [15, 23, 42],
    innerShadowAlpha: 0.08,
    specularRgb: [255, 255, 255],
    specularAlpha: 0.85,
    borderRgb: [15, 23, 42],
    borderAlpha: 0.11,
    borderTopBoost: 0.0,
  },
  'glass-well-dark': {
    width: 192,
    height: 192,
    radius: 32,
    mode: 'well',
    fillTop: [21, 27, 40, 0.8],
    fillBottom: [30, 38, 55, 0.78],
    sheenRgb: [255, 255, 255],
    sheenAlpha: 0.0,
    innerShadowRgb: [4, 6, 12],
    innerShadowAlpha: 0.42,
    specularRgb: [255, 255, 255],
    specularAlpha: 0.15,
    borderRgb: [255, 255, 255],
    borderAlpha: 0.14,
    borderTopBoost: 0.0,
  },

  // Glossy Svelte Ember Brand Glass (primary CTA, emblem, checked controls)
  'glass-brand-light': {
    width: 192,
    height: 192,
    radius: 32,
    mode: 'elevated',
    fillTop: [255, 98, 42, 0.99],
    fillBottom: [236, 53, 0, 0.99],
    sheenRgb: [255, 230, 214],
    sheenAlpha: 0.24,
    specularRgb: [255, 255, 255],
    specularAlpha: 0.56,
    topGlowAlpha: 0.18,
    bevelBottomRgb: [110, 18, 0],
    bevelBottomAlpha: 0.32,
    borderRgb: [255, 255, 255],
    borderAlpha: 0.24,
    borderTopBoost: 0.65,
  },
  'glass-brand-dark': {
    width: 192,
    height: 192,
    radius: 32,
    mode: 'elevated',
    fillTop: [255, 122, 76, 0.99],
    fillBottom: [235, 72, 22, 0.99],
    sheenRgb: [255, 235, 220],
    sheenAlpha: 0.22,
    specularRgb: [255, 255, 255],
    specularAlpha: 0.52,
    topGlowAlpha: 0.16,
    bevelBottomRgb: [100, 18, 0],
    bevelBottomAlpha: 0.34,
    borderRgb: [255, 255, 255],
    borderAlpha: 0.24,
    borderTopBoost: 0.6,
  },
};

async function main() {
  await fs.mkdir(LIQUID_GLASS_DIR, { recursive: true });
  await fs.mkdir(GLASSMORPHISM_DIR, { recursive: true });
  const results = [];

  for (const [name, spec] of Object.entries(AMBIENT_SPECS)) {
    results.push(await generateAmbientBackdrop(name, spec, LIQUID_GLASS_DIR, 'liquid-glass'));
  }

  for (const profile of THEME_PROFILES) {
    for (const [name, spec] of Object.entries(NINE_PATCH_SPECS)) {
      results.push(await generateNinePatchSprite(name, spec, profile));
    }
  }

  let totalBytes = 0;
  for (const r of results) {
    totalBytes += r.bytes;
    console.log(
      `[glass-assets] ${r.file.padEnd(44)} ${String(r.width + 'x' + r.height).padEnd(10)} ${(r.bytes / 1024).toFixed(1).padStart(6)} KB`
    );
  }
  console.log(`[glass-assets] Generated ${results.length} WebP assets (${(totalBytes / 1024).toFixed(1)} KB total)`);
}

main().catch((err) => {
  console.error('[glass-assets] Generation failed:', err);
  process.exit(1);
});
