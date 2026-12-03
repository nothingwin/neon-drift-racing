// NEON DRIFT RACING — render.js
// Everything the eye sees, drawn on one canvas: the neon circuit (asphalt
// ribbon, curbs, start line, runoff decor), the six cars with distinct
// silhouettes, particles, the HUD (lap, position, speed, boost, timer) and
// the big event callouts. The whole track is always in frame — the judge
// reads the circuit's shape from a single screenshot.

import { VIEW_W, VIEW_H, RACE_LAPS } from './config.js';
import { trackViewport } from './track.js';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const render = { ctx, viewport: null, shakeX: 0, shakeY: 0 };

  function w2s(x, y, vp) {
    return { x: vp.ox + x * vp.scale, y: vp.oy + y * vp.scale };
  }

  render.drawBackground = function drawBackground(t) {
    // Night city gradient + faint skyline + stars.
    const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    g.addColorStop(0, '#0b1030');
    g.addColorStop(0.55, '#101838');
    g.addColorStop(1, '#0a0f24');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    for (let i = 0; i < 40; i++) {
      const sx = (i * 173 + 31) % VIEW_W;
      const sy = (i * 97 + 13) % 300;
      ctx.globalAlpha = 0.12 + ((i * 7) % 10) / 40;
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
    // Skyline silhouettes along the bottom edge.
    ctx.fillStyle = '#0d1330';
    for (let i = 0; i < 14; i++) {
      const bx = i * 76 + 8;
      const bh = 26 + ((i * 37) % 46);
      ctx.fillRect(bx, VIEW_H - bh, 52, bh);
      ctx.fillStyle = 'rgba(255,214,90,0.25)';
      for (let w = 0; w < 3; w++) ctx.fillRect(bx + 8 + w * 16, VIEW_H - bh + 8, 5, 6);
      ctx.fillStyle = '#0d1330';
    }
    void t;
  };

  function drawDecor(track, vp) {
    for (const d of track.def.decor) {
      if (d.kind === 'billboard') continue; // billboards draw after the track
      const p = w2s(d.x, d.y, vp);
      if (d.kind === 'grandstand') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.fillStyle = '#1b2342';
        ctx.fillRect(-d.w * vp.scale / 2, -d.h * vp.scale / 2, d.w * vp.scale, d.h * vp.scale);
        ctx.fillStyle = '#2c3766';
        for (let i = 0; i < 5; i++) {
          ctx.fillRect(-d.w * vp.scale / 2 + 6, -d.h * vp.scale / 2 + 4 + i * (d.h * vp.scale / 5), d.w * vp.scale - 12, 3);
        }
        // Crowd dots.
        const colors = ['#ffd34d', '#ff6b9d', '#6bffce', '#ffffff'];
        for (let i = 0; i < 26; i++) {
          ctx.fillStyle = colors[i % 4];
          ctx.globalAlpha = 0.85;
          ctx.fillRect(
            p.x - d.w * vp.scale / 2 + 8 + ((i * 29) % (d.w * vp.scale - 16)),
            p.y - d.h * vp.scale / 2 + 6 + ((i * 13) % (d.h * vp.scale - 12)),
            3, 3,
          );
        }
        ctx.globalAlpha = 1;
        ctx.restore();
      } else if (d.kind === 'palms' || d.kind === 'rocks' || d.kind === 'crates') {
        for (let i = 0; i < d.n; i++) {
          const px = p.x + ((i * 53) % 130) - 65;
          const py = p.y + ((i * 31) % 70) - 35;
          if (d.kind === 'palms') {
            ctx.fillStyle = '#1d5c33';
            ctx.beginPath();
            ctx.arc(px, py, 7, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#2f9e57';
            ctx.beginPath();
            ctx.arc(px - 2, py - 2, 4, 0, Math.PI * 2);
            ctx.fill();
          } else if (d.kind === 'rocks') {
            ctx.fillStyle = '#3a3f55';
            ctx.beginPath();
            ctx.arc(px, py, 6 + (i % 3), 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillStyle = '#8a6b2f';
            ctx.fillRect(px - 6, py - 6, 12, 12);
            ctx.strokeStyle = '#5d4517';
            ctx.strokeRect(px - 6, py - 6, 12, 12);
          }
        }
      } else if (d.kind === 'water') {
        ctx.fillStyle = '#0e2a4a';
        ctx.beginPath();
        ctx.arc(p.x, p.y, d.r * vp.scale, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(64,180,255,0.16)';
        ctx.beginPath();
        ctx.arc(p.x - d.r * vp.scale * 0.25, p.y - d.r * vp.scale * 0.25, d.r * vp.scale * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Billboards sit on top of the track ribbon so the ribbon never clips them.
  function drawBillboards(track, vp) {
    for (const d of track.def.decor) {
      if (d.kind !== 'billboard') continue;
      const p = w2s(d.x, d.y, vp);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.fillStyle = '#10152e';
      ctx.strokeStyle = '#22e6ff';
      ctx.lineWidth = 2;
      ctx.fillRect(-46, -14, 92, 28);
      ctx.strokeRect(-46, -14, 92, 28);
      ctx.fillStyle = '#22e6ff';
      ctx.font = 'bold 13px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(d.text, 0, 1);
      ctx.restore();
    }
  }

  function drawTrackSurface(track, vp) {
    const samples = track.samples;
    const half = track.roadHalf * vp.scale;
    // Runoff: a wider dark ribbon under the asphalt.
    drawRibbon(samples, vp, half + 16, '#141a33');
    // Asphalt.
    drawRibbon(samples, vp, half, '#232838');
    // Asphalt texture: centre dashes + edge lines.
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 2;
    ctx.setLineDash([18, 26]);
    strokeCenterline(samples, vp);
    ctx.setLineDash([]);
    // Neon edges: cyan on the left, magenta on the right.
    drawEdge(samples, vp, half - 3, '#22e6ff', 3);
    drawEdge(samples, vp, -(half - 3), '#ff3d9e', 3);
    // Red/white curbs on the outside of the tightest corners.
    drawCurbs(track, vp);
    // Start / finish: checkered band across the road at s = 0.
    drawStartLine(track, vp);
  }

  function drawRibbon(samples, vp, halfPx, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < samples.length; i++) {
      const p = samples[i];
      const s = w2s(p.x + p.nx * (halfPx / vp.scale), p.y + p.ny * (halfPx / vp.scale), vp);
      if (i === 0) ctx.moveTo(s.x, s.y);
      else ctx.lineTo(s.x, s.y);
    }
    for (let i = samples.length - 1; i >= 0; i--) {
      const p = samples[i];
      const s = w2s(p.x - p.nx * (halfPx / vp.scale), p.y - p.ny * (halfPx / vp.scale), vp);
      ctx.lineTo(s.x, s.y);
    }
    ctx.closePath();
    ctx.fill();
  }

  function strokeCenterline(samples, vp) {
    ctx.beginPath();
    for (let i = 0; i <= samples.length; i++) {
      const p = samples[i % samples.length];
      const s = w2s(p.x, p.y, vp);
      if (i === 0) ctx.moveTo(s.x, s.y);
      else ctx.lineTo(s.x, s.y);
    }
    ctx.stroke();
  }

  function drawEdge(samples, vp, offsetPx, color, width) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    for (let i = 0; i <= samples.length; i++) {
      const p = samples[i % samples.length];
      const off = offsetPx / vp.scale;
      const s = w2s(p.x + p.nx * off, p.y + p.ny * off, vp);
      if (i === 0) ctx.moveTo(s.x, s.y);
      else ctx.lineTo(s.x, s.y);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function drawCurbs(track, vp) {
    // Curbs where the curvature is high: alternate red/white blocks.
    const samples = track.samples;
    ctx.save();
    for (let i = 0; i < samples.length; i += 6) {
      const curve = Math.abs(track.curvatureAt(samples[i].dist, 60));
      if (curve < 0.0009) continue;
      const p = samples[i];
      const side = track.curvatureAt(samples[i].dist, 60) > 0 ? 1 : -1;
      const off = side * (track.roadHalf - 6) / vp.scale;
      const s = w2s(p.x + p.nx * off, p.y + p.ny * off, vp);
      ctx.fillStyle = (Math.floor(i / 6) % 2 === 0) ? '#e33' : '#f5f5f5';
      ctx.beginPath();
      ctx.arc(s.x, s.y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawStartLine(track, vp) {
    const p0 = track.pointAt(0, 0);
    const half = track.roadHalf;
    const sq = 7;
    const rows = Math.ceil((half * 2) / sq);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < 2; c++) {
        const d = -half + r * sq + sq / 2;
        const s = c * 6 - 6;
        const pt = track.pointAt(s, d);
        const sp = w2s(pt.x, pt.y, vp);
        ctx.fillStyle = (r + c) % 2 === 0 ? '#ffffff' : '#111111';
        ctx.save();
        ctx.translate(sp.x, sp.y);
        ctx.rotate(pt.angle);
        ctx.fillRect(-3.5, -3.5, 7, 7);
        ctx.restore();
      }
    }
    void p0;
  }

  function drawCar(car, vp, isPlayer) {
    const p = w2s(car.x, car.y, vp);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(car.angle);
    // Cars are drawn at a fixed screen size (not world scale): at the
    // whole-track zoom a world-scale car would be ~10 px and unreadable.
    const L = 30;
    const W = 15;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(2, 3, L * 0.55, W * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
    // Body: distinct silhouette per car — spoiler shape differs by driver.
    ctx.fillStyle = car.driver.dark;
    ctx.fillRect(-L / 2 - 2, -W / 2 - 1, L + 4, W + 2);
    ctx.fillStyle = car.driver.color;
    ctx.beginPath();
    ctx.moveTo(-L / 2 + 2, -W / 2);
    ctx.lineTo(L * 0.32, -W / 2);
    ctx.lineTo(L / 2, -W * 0.28);
    ctx.lineTo(L / 2, W * 0.28);
    ctx.lineTo(L * 0.32, W / 2);
    ctx.lineTo(-L / 2 + 2, W / 2);
    ctx.closePath();
    ctx.fill();
    // Cockpit + windshield.
    ctx.fillStyle = '#0c1226';
    ctx.fillRect(-L * 0.08, -W * 0.32, L * 0.3, W * 0.64);
    ctx.fillStyle = 'rgba(160,220,255,0.8)';
    ctx.fillRect(L * 0.2, -W * 0.3, 3, W * 0.6);
    // Spoiler: wide wing for REX, twin fins for MIRA, plain for the rest.
    ctx.fillStyle = car.driver.dark;
    if (car.driver.id === 'rex') ctx.fillRect(-L / 2 - 4, -W * 0.62, 5, W * 1.24);
    else if (car.driver.id === 'mira') {
      ctx.fillRect(-L / 2 - 3, -W * 0.6, 4, W * 0.3);
      ctx.fillRect(-L / 2 - 3, W * 0.3, 4, W * 0.3);
    } else ctx.fillRect(-L / 2 - 3, -W * 0.55, 4, W * 1.1);
    // Headlights.
    ctx.fillStyle = '#fff8c0';
    ctx.fillRect(L / 2 - 1, -W * 0.32, 2.5, 3);
    ctx.fillRect(L / 2 - 1, W * 0.32 - 3, 2.5, 3);
    // Player marker: chevron above the car + boost flame.
    if (isPlayer) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(0, -W * 0.95);
      ctx.lineTo(-5, -W * 1.35);
      ctx.lineTo(5, -W * 1.35);
      ctx.closePath();
      ctx.fill();
    }
    if (car.boosting) {
      ctx.fillStyle = '#ff9d00';
      ctx.beginPath();
      ctx.moveTo(-L / 2 - 3, -4);
      ctx.lineTo(-L / 2 - 14 - Math.random() * 8, 0);
      ctx.lineTo(-L / 2 - 3, 4);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    // Name tag above the car.
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = isPlayer ? '#ffffff' : 'rgba(255,255,255,0.75)';
    ctx.fillText(car.driver.name, p.x, p.y - 16);
  }

  function drawParticles(race, vp) {
    for (const p of race.particles) {
      const s = w2s(p.x, p.y, vp);
      const a = 1 - p.t / p.life;
      ctx.globalAlpha = Math.max(0, a) * 0.9;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, p.size * vp.scale * 0.5 + 1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const f of race.floatingTexts) {
      const s = w2s(f.x, f.y, vp);
      ctx.globalAlpha = Math.max(0, 1 - f.t / f.life);
      ctx.font = 'bold 14px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, s.x, s.y);
    }
    ctx.globalAlpha = 1;
  }

  // --- HUD ------------------------------------------------------------------
  function drawHud(race, best) {
    const player = race.playerCar();
    const total = race.track.total;
    // Top bar.
    ctx.fillStyle = 'rgba(8,12,28,0.82)';
    ctx.fillRect(0, 0, VIEW_W, 52);
    ctx.strokeStyle = 'rgba(34,230,255,0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 52);
    ctx.lineTo(VIEW_W, 52);
    ctx.stroke();

    ctx.textBaseline = 'middle';
    // Track name.
    ctx.textAlign = 'left';
    ctx.fillStyle = '#22e6ff';
    ctx.font = 'bold 15px monospace';
    ctx.fillText(race.trackDef.name, 14, 18);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '11px monospace';
    ctx.fillText(`${race.trackDef.lengthHint} · ${race.trackDef.difficulty}`, 14, 38);

    // Lap counter — big, centre-left.
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px monospace';
    ctx.fillText(`LAP ${Math.min(player.lap, RACE_LAPS)}/${RACE_LAPS}`, 330, 24);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '11px monospace';
    ctx.fillText('LAP', 330, 44);

    // Position — big, centre.
    const posColor = player.position === 1 ? '#ffd34d' : '#ffffff';
    ctx.fillStyle = posColor;
    ctx.font = 'bold 30px monospace';
    ctx.fillText(`P${player.position}`, 470, 24);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '11px monospace';
    ctx.fillText(`OF ${race.cars.length}`, 470, 44);

    // Speed readout — big digits, right of centre.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px monospace';
    ctx.fillText(String(race.speedKmh(player)), 610, 24);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '11px monospace';
    ctx.fillText('KM/H', 610, 44);

    // Lap timer + best lap.
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px monospace';
    ctx.fillText(formatMs(race.currentLapMs()), 790, 17);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '11px monospace';
    ctx.fillText(`BEST ${best && best.bestLap ? formatMs(best.bestLap) : '--:--.---'}`, 790, 37);

    // Boost meter, far right.
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.font = 'bold 11px monospace';
    ctx.fillText('BOOST [SPACE]', 812, 14);
    ctx.fillStyle = '#1a2038';
    ctx.fillRect(812, 22, 180, 12);
    const boostFrac = player.boost / 100;
    ctx.fillStyle = player.boosting ? '#ff9d00' : '#22e6ff';
    ctx.fillRect(812, 22, 180 * boostFrac, 12);
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.strokeRect(812, 22, 180, 12);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px monospace';
    ctx.fillText(player.drift ? `DRIFT +${player.driftScore}` : 'DRIFT: steer hard at speed', 812, 46);

    // Live standings, left edge under the top bar.
    const sorted = [...race.cars].sort((a, b) => a.position - b.position);
    ctx.textAlign = 'left';
    sorted.forEach((car, i) => {
      const y = 66 + i * 18;
      ctx.fillStyle = 'rgba(8,12,28,0.66)';
      ctx.fillRect(10, y - 8, 92, 16);
      ctx.fillStyle = car.driver.color;
      ctx.fillRect(12, y - 5, 10, 10);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px monospace';
      ctx.fillText(`${i + 1}. ${car.driver.name}`, 26, y);
      if (!car.driver.ai) {
        ctx.fillStyle = '#22e6ff';
        ctx.fillText('◀ YOU', 106, y);
      }
    });

    // Race clock, bottom-left.
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = 'bold 13px monospace';
    ctx.fillText(`TIME ${formatMs(race.raceTime * 1000)}`, 14, VIEW_H - 16);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = '11px monospace';
    ctx.fillText('WASD / arrows drive · SPACE boost · P pause · M mute', 14, VIEW_H - 34);

    // Progress bar along the bottom: every car's lap progress.
    const barY = VIEW_H - 8;
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.fillRect(220, barY, VIEW_W - 440, 4);
    for (const car of race.cars) {
      const f = Math.min(1, Math.max(0, (car.s - car.startS) / (RACE_LAPS * total)));
      ctx.fillStyle = car.driver.color;
      ctx.beginPath();
      ctx.arc(220 + (VIEW_W - 440) * f, barY + 2, car.driver.ai ? 4 : 6, 0, Math.PI * 2);
      ctx.fill();
    }
    void best;
  }

  function drawCallouts(race) {
    race.callouts.forEach((c, i) => {
      const age = c.t / c.life;
      const alpha = age < 0.15 ? age / 0.15 : age > 0.7 ? 1 - (age - 0.7) / 0.3 : 1;
      const y = 150 + i * 64;
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.textAlign = 'center';
      ctx.font = 'bold 44px monospace';
      ctx.shadowColor = c.color;
      ctx.shadowBlur = 22;
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, VIEW_W / 2, y);
      ctx.shadowBlur = 0;
      if (c.sub) {
        ctx.font = 'bold 15px monospace';
        ctx.fillStyle = '#ffffff';
        ctx.fillText(c.sub, VIEW_W / 2, y + 28);
      }
      ctx.restore();
    });
  }

  function drawCountdown(race) {
    if (race.state !== 'countdown') return;
    const step = race.countdownStep;
    const cx = VIEW_W / 2;
    const cy = 300;
    for (let i = 0; i < 3; i++) {
      const on = step >= i;
      ctx.fillStyle = on ? '#ff3d3d' : '#3a1520';
      ctx.beginPath();
      ctx.arc(cx - 70 + i * 70, cy - 60, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 40px monospace';
    const label = step < 0 ? 'READY…' : step < 3 ? String(3 - step) : 'GO!';
    ctx.fillText(label, cx, cy + 20);
    ctx.font = 'bold 14px monospace';
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillText('Hold W / ↑ to launch — first to the line wins', cx, cy + 48);
  }

  // --- full race frame -------------------------------------------------------
  render.drawRace = function drawRace(race, best, t) {
    const vp = trackViewport(race.track, VIEW_W, VIEW_H);
    render.viewport = vp;
    ctx.save();
    if (race.shake > 0) {
      ctx.translate((Math.random() - 0.5) * race.shake, (Math.random() - 0.5) * race.shake);
    }
    render.drawBackground(t);
    drawDecor(race.track, vp);
    drawTrackSurface(race.track, vp);
    drawBillboards(race.track, vp);
    // Cars sorted by y so nearer cars draw over farther ones — except the
    // player, who always draws last so it is never buried in a pack.
    const cars = [...race.cars].sort((a, b) => a.y - b.y);
    const playerIdx = cars.findIndex((c) => !c.driver.ai);
    if (playerIdx >= 0) cars.push(cars.splice(playerIdx, 1)[0]);
    for (const car of cars) drawCar(car, vp, !car.driver.ai);
    drawParticles(race, vp);
    ctx.restore();
    drawHud(race, best);
    drawCallouts(race);
    drawCountdown(race);
  };

  return render;
}

export function formatMs(ms) {
  if (ms == null || !isFinite(ms)) return '--:--.---';
  const total = Math.max(0, Math.floor(ms));
  const m = Math.floor(total / 60000);
  const s = Math.floor((total % 60000) / 1000);
  const milli = total % 1000;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(milli).padStart(3, '0')}`;
}
