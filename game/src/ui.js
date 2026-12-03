// NEON DRIFT RACING — ui.js
// The screens around the race: title with track select, pause overlay and the
// results table. All drawn on the same canvas as the race (so screenshots of
// any screen stay in the game's own art), with mouse-clickable buttons.

import { VIEW_W, VIEW_H, TRACKS, DRIVERS, RACE_LAPS, POINTS_TABLE } from './config.js';
import { formatMs } from './render.js';
import { loadAllBest } from './storage.js';

export function createUi(input) {
  const ui = {
    selectedTrack: 0,
    hoverTrack: -1,
  };

  function button(x, y, w, h, label, opts, onClick) {
    const o = opts || {};
    const hover =
      input.mouse.x >= x && input.mouse.x <= x + w && input.mouse.y >= y && input.mouse.y <= y + h;
    const ctx = ui.ctx;
    ctx.fillStyle = o.accent ? (hover ? '#ff5c7a' : '#ff3d6e') : hover ? '#2ee6ff' : '#16203f';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = o.accent ? '#ff9db4' : '#22e6ff';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = o.accent || hover ? '#ffffff' : '#bfefff';
    if (o.accent && !hover) ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${o.fontSize || 16}px monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, y + h / 2 + 1);
    input.registerButton(x, y, w, h, onClick);
    return hover;
  }

  function drawTitle(ctx, t, onStart) {
    ui.ctx = ctx;
    // Backdrop: animated neon grid.
    const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    g.addColorStop(0, '#0b1030');
    g.addColorStop(1, '#12082e');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.strokeStyle = 'rgba(34,230,255,0.10)';
    ctx.lineWidth = 1;
    const off = (t * 24) % 48;
    for (let x = -48 + off; x < VIEW_W; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, VIEW_H);
      ctx.stroke();
    }
    for (let y = 0; y < VIEW_H; y += 48) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(VIEW_W, y);
      ctx.stroke();
    }
    // Title.
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.save();
    ctx.shadowColor = '#22e6ff';
    ctx.shadowBlur = 26;
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 64px monospace';
    ctx.fillText('NEON DRIFT', VIEW_W / 2, 92);
    ctx.restore();
    ctx.fillStyle = '#ff3d6e';
    ctx.font = 'bold 30px monospace';
    ctx.fillText('R A C I N G', VIEW_W / 2, 140);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '14px monospace';
    ctx.fillText('3 circuits · 6 drivers · drift to boost · 3 laps, first to the line wins', VIEW_W / 2, 172);

    // Track cards.
    const best = loadAllBest();
    TRACKS.forEach((track, i) => {
      const x = 92 + i * 288;
      const y = 210;
      const w = 264;
      const h = 210;
      const selected = ui.selectedTrack === i;
      const hover =
        input.mouse.x >= x && input.mouse.x <= x + w && input.mouse.y >= y && input.mouse.y <= y + h;
      ctx.fillStyle = selected ? '#12233d' : '#0d1430';
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = selected ? '#22e6ff' : hover ? '#5a7ea6' : 'rgba(255,255,255,0.25)';
      ctx.lineWidth = selected ? 3 : 1;
      ctx.strokeRect(x, y, w, h);
      // Mini track shape: the circuit's own control points, scaled.
      ctx.save();
      ctx.translate(x + w / 2, y + 82);
      ctx.scale(0.082, 0.082);
      ctx.translate(-1250, -750);
      ctx.strokeStyle = '#22e6ff';
      ctx.lineWidth = 26;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      track.points.forEach((p, j) => (j === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])));
      ctx.closePath();
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(track.points[0][0] - 30, track.points[0][1]);
      ctx.lineTo(track.points[0][0] + 30, track.points[0][1]);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 17px monospace';
      ctx.fillText(track.name, x + w / 2, y + 168);
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.font = '12px monospace';
      ctx.fillText(track.subtitle, x + w / 2, y + 182);
      const b = best[track.id];
      ctx.fillText(
        b && b.bestLap ? `BEST LAP ${formatMs(b.bestLap)} · ${b.wins} WIN${b.wins === 1 ? '' : 'S'}` : 'NO BEST LAP YET',
        x + w / 2,
        y + 202,
      );
      ctx.fillStyle = selected ? '#4dff88' : 'rgba(255,255,255,0.5)';
      ctx.font = 'bold 12px monospace';
      ctx.fillText(selected ? '● SELECTED' : track.difficulty, x + w / 2, y + 24);
      input.registerButton(x, y, w, h, () => {
        ui.selectedTrack = i;
      });
    });

    // Drivers strip.
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = 'bold 13px monospace';
    ctx.fillText('THE FIELD — YOU DRIVE THE CYAN VEX-9', VIEW_W / 2, 448);
    DRIVERS.forEach((d, i) => {
      const x = 92 + i * 144;
      ctx.fillStyle = d.color;
      ctx.fillRect(x, 466, 132, 26);
      ctx.fillStyle = '#08101f';
      ctx.font = 'bold 13px monospace';
      ctx.fillText(`${d.name} · ${d.car}`, x + 66, 480);
    });

    button(VIEW_W / 2 - 130, 516, 260, 52, '▶  START RACE', { accent: true, fontSize: 20 }, () => onStart(ui.selectedTrack));
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '12px monospace';
    ctx.fillText('WASD / arrows to drive · SPACE boost · P pause · M mute · click a track card to pick it', VIEW_W / 2, 592);
    ctx.fillText('An original game: Neon Drift Racing — no borrowed names, art or music.', VIEW_W / 2, 612);
  }

  function drawPause(ctx, onResume, onRestart, onQuit) {
    ui.ctx = ctx;
    ctx.fillStyle = 'rgba(5,8,20,0.72)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px monospace';
    ctx.fillText('PAUSED', VIEW_W / 2, 200);
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.font = '14px monospace';
    ctx.fillText('Take a breath. The rivals are waiting.', VIEW_W / 2, 244);
    button(VIEW_W / 2 - 130, 290, 260, 48, 'RESUME  [P]', { accent: true }, onResume);
    button(VIEW_W / 2 - 130, 350, 260, 48, 'RESTART RACE', {}, onRestart);
    button(VIEW_W / 2 - 130, 410, 260, 48, 'QUIT TO TITLE', {}, onQuit);
  }

  function drawResults(ctx, race, saved, onAgain, onQuit) {
    ui.ctx = ctx;
    // Dim the track behind the panel.
    ctx.fillStyle = 'rgba(5,8,20,0.78)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const playerResult = race.results.find((r) => !r.driver.ai);
    const won = playerResult.position === 1;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.save();
    ctx.shadowColor = won ? '#4dff88' : '#22e6ff';
    ctx.shadowBlur = 22;
    ctx.fillStyle = won ? '#4dff88' : '#ffffff';
    ctx.font = 'bold 46px monospace';
    ctx.fillText(won ? 'YOU WIN!' : `P${playerResult.position} — RACE COMPLETE`, VIEW_W / 2, 78);
    ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '14px monospace';
    const flags = [];
    if (saved.newBestLap) flags.push('NEW BEST LAP!');
    if (saved.newBestTotal) flags.push('NEW BEST RACE TIME!');
    ctx.fillText(
      flags.length ? flags.join('  ·  ') : `${race.trackDef.name} · ${RACE_LAPS} laps · ${race.cars.length} drivers`,
      VIEW_W / 2,
      116,
    );

    // Results table.
    const x0 = 172;
    const w = VIEW_W - 344;
    ctx.fillStyle = '#0d1430';
    ctx.fillRect(x0, 140, w, 300);
    ctx.strokeStyle = '#22e6ff';
    ctx.lineWidth = 2;
    ctx.strokeRect(x0, 140, w, 300);
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = 'bold 12px monospace';
    const headerY = 162;
    ctx.fillText('POS', x0 + 16, headerY);
    ctx.fillText('DRIVER', x0 + 70, headerY);
    ctx.fillText('BEST LAP', x0 + 250, headerY);
    ctx.fillText('TOTAL', x0 + 380, headerY);
    ctx.fillText('DRIFT', x0 + 500, headerY);
    ctx.fillText('PTS', x0 + 590, headerY);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.moveTo(x0 + 12, 176);
    ctx.lineTo(x0 + w - 12, 176);
    ctx.stroke();
    race.results.forEach((r, i) => {
      const y = 198 + i * 38;
      const isYou = !r.driver.ai;
      if (isYou) {
        ctx.fillStyle = 'rgba(34,230,255,0.14)';
        ctx.fillRect(x0 + 6, y - 16, w - 12, 32);
      }
      ctx.fillStyle = r.driver.color;
      ctx.fillRect(x0 + 16, y - 7, 12, 12);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 15px monospace';
      ctx.fillText(`${r.position}`, x0 + 34, y);
      ctx.fillText(`${r.driver.name}  ·  ${r.driver.car}`, x0 + 70, y);
      ctx.fillText(r.bestLapMs ? formatMs(r.bestLapMs) : '--:--.---', x0 + 250, y);
      ctx.fillText(r.totalMs ? formatMs(r.totalMs) : `LAP ${Math.min(r.lap, RACE_LAPS)}/${RACE_LAPS}`, x0 + 380, y);
      ctx.fillText(`+${r.driftScore}`, x0 + 500, y);
      ctx.fillText(String(r.points), x0 + 590, y);
      void POINTS_TABLE;
    });
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '12px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('Best laps and race times are saved on this machine (localStorage).', VIEW_W / 2, 462);

    button(VIEW_W / 2 - 270, 500, 250, 50, '↻  RACE AGAIN', { accent: true }, onAgain);
    button(VIEW_W / 2 + 20, 500, 250, 50, 'CHANGE TRACK', {}, onQuit);
  }

  return { drawTitle, drawPause, drawResults, ui };
}
