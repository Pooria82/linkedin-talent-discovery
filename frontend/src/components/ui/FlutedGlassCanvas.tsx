import { useEffect, useRef } from 'react';
import { cn } from '../../lib/helpers/cn';

export type FlutedGlassVariant = 'header-ribbon' | 'studio-banner' | 'prism-sculpture';

interface FlutedGlassCanvasProps {
  variant: FlutedGlassVariant;
  className?: string;
}

function clamp(v: number, min: number, max: number) {
  return v < min ? min : v > max ? max : v;
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

function drawGrain(ctx: CanvasRenderingContext2D, w: number, h: number, alpha: number) {
  // Deterministic lightweight darkroom film grain using sparse stipples (fast, zero image allocations)
  const count = Math.min(2800, Math.floor((w * h) / 42));
  ctx.fillStyle = `rgba(255, 248, 242, ${alpha})`;
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < count; i++) {
    ctx.fillRect(rand() * w, rand() * h, 1, 1);
  }
}

function drawHeaderRibbon(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = '#0B0A10';
  ctx.fillRect(0, 0, w, h);

  // Subtle flowing base glow beneath fluted glass
  const baseGrad = ctx.createLinearGradient(0, 0, w, h);
  baseGrad.addColorStop(0, 'rgba(139, 108, 232, 0.28)');
  baseGrad.addColorStop(0.24, 'rgba(224, 72, 108, 0.36)');
  baseGrad.addColorStop(0.46, 'rgba(229, 152, 114, 0.24)');
  baseGrad.addColorStop(0.68, 'rgba(159, 18, 57, 0.34)');
  baseGrad.addColorStop(0.86, 'rgba(147, 112, 219, 0.32)');
  baseGrad.addColorStop(1, 'rgba(224, 72, 108, 0.22)');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  const pitch = clamp(w / 145, 7, 11);
  const ribs = Math.ceil(w / pitch);

  for (let i = 0; i < ribs; i++) {
    const x = i * pitch;
    const t = i / Math.max(1, ribs - 1);

    // Chromatic wave modulation resembling light passing through bent crystal rods
    const wave1 = Math.sin(t * Math.PI * 5.2 + 0.6) * 0.5 + 0.5;
    const wave2 = Math.cos(t * Math.PI * 3.1 - 0.9) * 0.5 + 0.5;
    const wave3 = Math.sin(t * Math.PI * 8.4 + 2.1) * 0.5 + 0.5;

    const r = Math.round(lerp(90, 232, wave1 * 0.62 + wave2 * 0.38));
    const g = Math.round(lerp(28, 138, wave2 * 0.58 + wave3 * 0.22));
    const b = Math.round(lerp(64, 218, (1 - wave1) * 0.72 + wave3 * 0.28));
    const intensity =
      0.28 + wave3 * 0.38 + (t > 0.14 && t < 0.38 ? 0.18 : 0) + (t > 0.62 && t < 0.9 ? 0.14 : 0);

    // Cylindrical flute vertical lighting across x..x+pitch
    const flute = ctx.createLinearGradient(x, 0, x + pitch, 0);
    flute.addColorStop(0, 'rgba(7, 6, 11, 0.92)');
    flute.addColorStop(
      0.22,
      `rgba(${Math.round(r * 0.45)}, ${Math.round(g * 0.4)}, ${Math.round(b * 0.5)}, ${clamp(intensity * 0.9, 0.2, 0.85)})`,
    );
    flute.addColorStop(0.56, `rgba(${r}, ${g}, ${b}, ${clamp(intensity, 0.24, 0.92)})`);
    flute.addColorStop(
      0.82,
      `rgba(${Math.min(255, r + 42)}, ${Math.min(255, g + 36)}, ${Math.min(255, b + 38)}, ${clamp(intensity * 0.85, 0.18, 0.82)})`,
    );
    flute.addColorStop(0.95, 'rgba(255, 236, 244, 0.18)');
    flute.addColorStop(1, 'rgba(5, 4, 8, 0.95)');

    ctx.fillStyle = flute;
    ctx.fillRect(x, 0, pitch, h);
  }

  // Diagonal caustic sweep bands across the reeds
  const band = ctx.createLinearGradient(0, h, w * 0.85, 0);
  band.addColorStop(0, 'rgba(11, 10, 16, 0.58)');
  band.addColorStop(0.32, 'rgba(11, 10, 16, 0.18)');
  band.addColorStop(0.55, 'rgba(11, 10, 16, 0.5)');
  band.addColorStop(0.82, 'rgba(11, 10, 16, 0.16)');
  band.addColorStop(1, 'rgba(11, 10, 16, 0.62)');
  ctx.fillStyle = band;
  ctx.fillRect(0, 0, w, h);

  // Subtle vertical fade to blend seamlessly into the obsidian workspace below
  const vFade = ctx.createLinearGradient(0, 0, 0, h);
  vFade.addColorStop(0, 'rgba(11, 10, 16, 0.16)');
  vFade.addColorStop(0.65, 'rgba(11, 10, 16, 0.12)');
  vFade.addColorStop(1, 'rgba(11, 10, 16, 0.72)');
  ctx.fillStyle = vFade;
  ctx.fillRect(0, 0, w, h);

  drawGrain(ctx, w, h, 0.04);
}

function drawStudioBanner(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = '#0D0B12';
  ctx.fillRect(0, 0, w, h);

  // Dramatic diagonal peony-crimson + apricot + iris optical bloom behind cylindrical glass rods
  const bloom = ctx.createRadialGradient(w * 0.42, h * 0.34, 8, w * 0.5, h * 0.5, w * 0.85);
  bloom.addColorStop(0, 'rgba(235, 166, 128, 0.92)');
  bloom.addColorStop(0.28, 'rgba(224, 72, 108, 0.82)');
  bloom.addColorStop(0.58, 'rgba(147, 112, 219, 0.56)');
  bloom.addColorStop(0.86, 'rgba(56, 20, 48, 0.42)');
  bloom.addColorStop(1, 'rgba(11, 10, 16, 0.94)');
  ctx.fillStyle = bloom;
  ctx.fillRect(0, 0, w, h);

  const pitch = clamp(w / 38, 7.5, 11.5);
  const ribs = Math.ceil(w / pitch);

  for (let i = 0; i < ribs; i++) {
    const x = i * pitch;
    const t = i / Math.max(1, ribs - 1);

    // Refracted vertical shear curve — simulates curved optical slices
    const curve = Math.sin(t * Math.PI * 2.8 - 0.5);
    const wave = Math.cos(t * Math.PI * 5.2 + 0.3) * 0.5 + 0.5;
    const topCut = h * clamp(0.18 + curve * 0.14, 0, 0.45);
    const bright = clamp(0.32 + wave * 0.62 - Math.abs(t - 0.44) * 0.48, 0.16, 0.96);

    const r = Math.round(lerp(136, 245, wave * 0.5 + (1 - t) * 0.35));
    const g = Math.round(lerp(42, 164, (1 - Math.abs(t - 0.45) * 1.9) * 0.82));
    const b = Math.round(lerp(82, 226, t * 0.85));

    const grad = ctx.createLinearGradient(x, 0, x + pitch, 0);
    grad.addColorStop(0, 'rgba(6, 5, 10, 0.92)');
    grad.addColorStop(
      0.18,
      `rgba(${Math.round(r * 0.55)}, ${Math.round(g * 0.42)}, ${Math.round(b * 0.58)}, ${bright * 0.82})`,
    );
    grad.addColorStop(0.5, `rgba(${r}, ${g}, ${b}, ${bright})`);
    grad.addColorStop(
      0.84,
      `rgba(${Math.min(255, r + 40)}, ${Math.min(255, g + 34)}, ${Math.min(255, b + 36)}, ${bright * 0.92})`,
    );
    grad.addColorStop(0.94, `rgba(255, 242, 245, ${0.14 + bright * 0.3})`);
    grad.addColorStop(1, 'rgba(5, 4, 9, 0.96)');

    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, pitch, h);

    // Subtle crisp internal refraction crease
    const crease = ctx.createLinearGradient(x, topCut, x, h);
    crease.addColorStop(0, 'rgba(255, 232, 222, 0)');
    crease.addColorStop(0.45, `rgba(255, 220, 210, ${0.16 * wave})`);
    crease.addColorStop(1, 'rgba(11, 10, 16, 0.78)');
    ctx.fillStyle = crease;
    ctx.fillRect(x + pitch * 0.52, topCut, pitch * 0.24, h - topCut);
  }

  // Diagonal velvet shadow sculpting across bottom to frame candidate typography cleanly
  const bottomShadow = ctx.createLinearGradient(0, h * 0.52, 0, h);
  bottomShadow.addColorStop(0, 'rgba(19, 18, 27, 0)');
  bottomShadow.addColorStop(1, 'rgba(19, 18, 27, 0.92)');
  ctx.fillStyle = bottomShadow;
  ctx.fillRect(0, h * 0.52, w, h * 0.48);

  drawGrain(ctx, w, h, 0.05);
}

function drawPrismSculpture(ctx: CanvasRenderingContext2D, w: number, h: number) {
  // Transparent clear so stark gallery white (#FFFFFF) canvas shows cleanly
  ctx.clearRect(0, 0, w, h);

  // Build sweeping layered translucent fluted glass petals (inspired directly by Ref 1 "Glass effect")
  const slices = 54;
  const cx = w * 0.62;
  const cy = h * 0.42;

  for (let i = 0; i < slices; i++) {
    const t = i / (slices - 1);
    const fanX = lerp(w * 0.08, w * 0.98, t);
    const arch = Math.sin(t * Math.PI);
    const lobe1 = Math.sin(t * Math.PI * 2.1 - 0.35);
    const lobe2 = Math.cos(t * Math.PI * 3.0 + 0.5);

    const topY = clamp(h * (0.48 - arch * 0.42 - Math.max(0, lobe1) * 0.14), h * 0.02, h * 0.68);
    const botY = clamp(h * (0.58 + arch * 0.38 + Math.max(0, lobe2) * 0.16), h * 0.34, h * 0.98);
    const sliceW = Math.max(6, (w / slices) * 1.48);
    const tilt = (fanX - cx) * 0.09;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(fanX + tilt, topY);
    ctx.bezierCurveTo(
      fanX + sliceW * 0.92 + tilt * 0.4,
      lerp(topY, botY, 0.25),
      fanX + sliceW * 1.05 - tilt * 0.2,
      lerp(topY, botY, 0.72),
      fanX - tilt * 0.3,
      botY,
    );
    ctx.bezierCurveTo(
      fanX - sliceW * 0.42,
      lerp(topY, botY, 0.72),
      fanX - sliceW * 0.24 + tilt * 0.3,
      lerp(topY, botY, 0.25),
      fanX + tilt,
      topY,
    );
    ctx.closePath();

    // Iridescent lavender + pearl + warm apricot caustic inside each curved glass fin
    const warmFactor = clamp(
      1 - Math.hypot((fanX - cx * 1.02) / (w * 0.34), (lerp(topY, botY, 0.52) - cy) / (h * 0.36)),
      0,
      1,
    );
    const fill = ctx.createLinearGradient(fanX - sliceW * 0.25, topY, fanX + sliceW, botY);
    fill.addColorStop(
      0,
      `rgba(${Math.round(lerp(132, 224, warmFactor))}, ${Math.round(lerp(106, 152, warmFactor))}, ${Math.round(lerp(208, 122, warmFactor))}, 0.56)`,
    );
    fill.addColorStop(0.28, 'rgba(246, 243, 255, 0.74)');
    fill.addColorStop(
      0.56,
      `rgba(${Math.round(lerp(168, 232, warmFactor))}, ${Math.round(lerp(144, 174, warmFactor))}, ${Math.round(lerp(228, 156, warmFactor))}, 0.62)`,
    );
    fill.addColorStop(0.84, 'rgba(116, 86, 178, 0.42)');
    fill.addColorStop(1, 'rgba(255, 255, 255, 0.14)');
    ctx.fillStyle = fill;
    ctx.fill();

    // Crisp glass edge specular ridge
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Hairline dark refraction shadow on opposite side
    ctx.beginPath();
    ctx.moveTo(fanX + sliceW * 0.52 + tilt * 0.5, lerp(topY, botY, 0.08));
    ctx.quadraticCurveTo(
      fanX + sliceW * 0.72,
      lerp(topY, botY, 0.5),
      fanX + sliceW * 0.32 - tilt * 0.2,
      lerp(topY, botY, 0.92),
    );
    ctx.strokeStyle = `rgba(${Math.round(lerp(92, 184, warmFactor))}, ${Math.round(lerp(64, 98, warmFactor))}, ${Math.round(lerp(158, 72, warmFactor))}, 0.34)`;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  // Secondary inner apricot caustic glints along the focal crease
  for (let k = 0; k < 18; k++) {
    const kt = k / 17;
    const gx = lerp(w * 0.34, w * 0.78, kt);
    const gy = lerp(h * 0.56, h * 0.28, kt) + Math.sin(kt * Math.PI * 3) * 18;
    const glint = ctx.createRadialGradient(gx, gy, 1, gx, gy, 24);
    glint.addColorStop(0, 'rgba(229, 152, 114, 0.38)');
    glint.addColorStop(0.5, 'rgba(196, 181, 253, 0.14)');
    glint.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = glint;
    ctx.beginPath();
    ctx.arc(gx, gy, 24, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function FlutedGlassCanvas({ variant, className }: FlutedGlassCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const render = () => {
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(1, Math.round(rect.width));
      const h = Math.max(1, Math.round(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (variant === 'header-ribbon') drawHeaderRibbon(ctx, w, h);
      else if (variant === 'studio-banner') drawStudioBanner(ctx, w, h);
      else drawPrismSculpture(ctx, w, h);
    };

    render();
    const ro = new ResizeObserver(render);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [variant]);

  return <canvas ref={canvasRef} className={cn('fluted-canvas', `fluted-canvas--${variant}`, className)} />;
}
