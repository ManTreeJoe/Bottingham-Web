// All coordinates are in the original painting, independent of zoom and pan.
function paintBreeze(c, t, view, night = 0, texture = null) {
  const { sin, cos, PI } = Math
  const loop = (x) => x - Math.floor(x)
  const wind = sin(t * 0.47) + 0.4 * sin(t * 0.93)
  function puff(x, y, w, h, color, alpha) {
    c.save()
    c.translate(x, y)
    c.scale(w, h)
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1)
    g.addColorStop(0, color)
    g.addColorStop(1, color + '00')
    c.globalAlpha = alpha
    c.fillStyle = g
    c.fillRect(-1, -1, 2, 2)
    c.restore()
  }
  function dash(x, y, w, h, color, a) {
    c.globalAlpha = a
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  c.save()
  if (view === 'sky') {
    // Broken, soft edges leave the impasto visible through each cloud bank.
    for (let i = 0; i < 5; i++) {
      const x = 280 + loop(i * 0.217 + t * 0.005) * 1610
      const y = 60 + 47 * (i % 3) + sin(t * 0.15 + i) * 6
      const fade = Math.min(1, (x - 280) / 220, (1890 - x) / 270)
      for (let j = 0; j < 7; j++) {
        const dx = j * 40 - 120,
          dy = sin(j * 12 + i) * 11
        puff(x + dx, y + dy + 14, 108, 18, '#bf855d', fade * 0.065)
        puff(
          x + dx,
          y + dy,
          96,
          22 + 12 * cos(j + i),
          night > 0.5 ? '#b4bad9' : '#fffef2',
          fade * (0.24 - 0.155 * night),
        )
      }
    }
    c.restore()
    return
  }
  // A high cloud crosses the treetops. No sky is visible in the overhead view.
  for (let i = 0; i < 3; i++) {
    const x = loop(t * 0.013 + i / 3) * 1660 - 480
    puff(x, 105 + i * 108, 243, 105, '#193852', 0.145)
    puff(x - 89, 84 + i * 108, 132, 78, '#293454', 0.075)
  }
  // The breeze carries occasional leaves off the canopy.
  for (let i = 0; i < 11; i++) {
    const age = loop(t * 0.127 + i * 0.618),
      phase = i * 3.79 + age * 12
    const x = loop(i * 0.379) * 690 - 12 + age * 66 + sin(phase) * 6 + wind * 3
    const y = [0, 203, 385, 46][i % 4] + age * 81 + sin(phase * 0.63) * 4
    c.save()
    c.translate(x, y)
    c.rotate(phase)
    dash(-1, 0, 2.8, 0.7 + Math.abs(cos(phase)) * 0.9, i % 2 ? '#f5bb44' : '#dfdc70', 0.78 * sin(PI * age))
    c.restore()
  }
  // Ripples and droplets track the two existing fountain jets.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 12; i++) {
      const a = loop(i / 12 + t * 0.83)
      dash(
        350.5 + side * 11 * a + wind * a * 0.5,
        255 - 50 * a * (1 - a) + 4 * a,
        1.2,
        1.6,
        '#edffff',
        0.38 + 0.47 * sin(a * PI),
      )
      dash(351 + side * (12 + (i % 3)) + sin(i) * 0.7, 265 + a * 16, 1, 1.7, '#bdeeff', 0.43 * sin(a * PI))
    }
    for (let i = 0; i < 3; i++) {
      const u = loop(t * 0.48 + i / 3)
      c.strokeStyle = '#e9ffff'
      c.lineWidth = 0.9
      c.globalAlpha = (1 - u) * 0.77
      c.beginPath()
      c.ellipse(351 + side * 16, 282, u * 11 + 1, u * 4 + 0.4, 0, 0, PI * 2)
      c.stroke()
    }
  }
  // Follow the river bends, with gaps at the jetty and overhanging branches.
  const bank = [
    682, 685, 691, 698, 694, 684, 683, 690, 699, 702, 694, 684, 680, 692, 695, 702, 703, 694, 694, 688, 694,
    701, 708, 702, 689, 681, 678, 670, 656, 653, 647, 651, 654,
  ]
  for (let i = 0; i < 76; i++) {
    const f = loop(i * 0.618 + t * (0.03 + (i % 3) * 0.003)) * (bank.length - 1)
    const k = Math.floor(f),
      y = 96 + f * 12
    if ((y > 178 && y < 204) || (y > 244 && y < 260) || (y > 367 && y < 377) || y > 382) continue
    const x = bank[k] + (bank[k + 1] - bank[k]) * (f - k) + sin(i * 85) * 4
    dash(x, y, 1.8 + (i % 4), 0.9, '#d8ffff', 0.28 + 0.23 * sin(i + t * 3))
  }
  c.globalAlpha = 1
  // Move small strips of the real cloth and plume. The pole and chimney stay fixed.
  if (texture?.naturalWidth) {
    const sx = texture.naturalWidth / 720,
      sy = texture.naturalHeight / 480
    c.save()
    for (let j = 0; j < 39; j++) {
      const wave = (j / 39) * (2.6 * sin(j * 0.17 - t * 2.2) + wind)
      c.drawImage(texture, (562 + j) * sx, 229 * sy, sx, 26 * sy, 562 + j, 229 + wave, 1.05, 26)
    }
    for (let y = 0; y < 48; y++) {
      const offset = ((48 - y) / 48) * (sin(y * 0.2 + t * 1.45) * 3 + wind * 2)
      c.drawImage(texture, 74 * sx, y * sy, 66 * sx, sy, 74 + offset, y, 66, 1.06)
    }
    c.restore()
  }
  if (view === 'town') {
    for (const [x, y, size] of [
      [124, 49, 1],
      [622, 60, 0.56],
      [537, 252, 0.72],
    ]) {
      for (let j = 0; j < 15; j++) {
        const a = loop(t * 0.164 + j / 15 + x * 0.014)
        const cx = x + size * (a * 24 + sin(9 * a - t * 1.33 + x) * a * 9 + wind * a * 4)
        puff(cx, y - a * 61 * size, (4 + a * 11) * size, (3 + a * 9) * size, '#fff1d8', 0.48 * (1 - a))
      }
    }
    puff(101, 151, 31, 22, '#ffac34', 0.23 + 0.13 * sin(t * 6) + 0.04 * sin(t * 14))
  }
  c.restore()
}
