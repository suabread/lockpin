import * as T from 'three'
import {
  aged,
  box,
  cyl,
  glow,
  gold,
  group,
  iron,
  lacquer,
  lathe,
  line,
  mat,
  oval,
  paint,
  pale,
  plane,
  ring,
  shade,
} from './art'
import type { Side } from '../core/types'

function face() {
  return paint(512, 512, (c) => {
    c.translate(256, 256)
    const g = c.createRadialGradient(-20, -40, 50, 0, 0, 247)
    g.addColorStop(0, '#f7e1ab')
    g.addColorStop(0.82, '#d3ad6c')
    g.addColorStop(1, '#62421f')
    c.fillStyle = g
    c.beginPath()
    c.arc(0, 0, 249, 0, Math.PI * 2)
    c.fill()
    c.lineWidth = 3
    c.strokeStyle = '#50321e'
    for (const r of [160, 215, 228]) {
      c.beginPath()
      c.arc(0, 0, r, 0, 2 * Math.PI)
      c.stroke()
    }
    c.strokeStyle = '#8f2519'
    c.lineWidth = 18
    c.beginPath()
    c.arc(0, 0, 192, -0.82, 0.34)
    c.stroke()
    for (let i = 0; i <= 40; i++) {
      c.save()
      c.rotate((i - 20) * 0.097)
      c.fillStyle = '#211713'
      c.fillRect(-3, -214, i % 5 === 0 ? 9 : 4, i % 5 === 0 ? 50 : 25)
      if (i % 5 === 0) {
        c.font = 'bold 28px Georgia'
        c.textAlign = 'center'
        c.fillText(['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'][i / 5], 0, -122)
      }
      c.restore()
    }
    c.font = 'bold 24px Georgia'
    c.textAlign = 'center'
    c.fillText('◆', 0, 120)
  })
}
export function buildScale(scene: T.Scene) {
  const base = group(scene, 0, 0, 0.25)
  shade(base, 0, 0.02, 0, 4.5, 3.8)
  shade(base, 0, 0.024, 0, 2.8, 2.9)
  lathe(base, aged, 0, 0, 0, [
    [0, 0],
    [1.12, 0],
    [1.12, 0.1],
    [1.04, 0.19],
    [0.95, 0.23],
    [0.9, 0.3],
    [0.7, 0.35],
    [0.46, 0.4],
    [0.43, 0.48],
    [0.32, 0.55],
    [0.27, 0.75],
    [0.19, 0.85],
    [0.18, 2.87],
    [0.26, 2.95],
    [0.18, 3.25],
    [0, 3.35],
  ])
  for (const [r, y, t] of [
    [1.12, 0.08, 0.035],
    [1, 0.2, 0.034],
    [0.9, 0.3, 0.027],
    [0.44, 0.47, 0.04],
    [0.29, 0.65, 0.035],
    [0.24, 0.79, 0.042],
    [0.25, 2.07, 0.04],
    [0.26, 2.18, 0.04],
  ])
    ring(base, gold, 0, y, 0, r, t, true)
  cyl(base, iron, 0, 0.24, 0, 0.98, 0.07)
  cyl(base, lacquer, 0, 1.45, 0, 0.186, 1.2)
  for (let i = 0; i < 14; i++) {
    const a = (i * Math.PI) / 7
    cyl(base, gold, 0.19 * Math.sin(a), 1.45, 0.19 * Math.cos(a), 0.017, 1.24, 0.017, 8)
  }
  const beam = group(base, 0, 2.92, 0)
  const pans: T.Group[] = [],
    tokens: T.Group[] = []
  for (const s of [-1, 1]) {
    const b = group(beam)
    b.scale.x = s
    line(b, gold, 0.079, [0.1, 0.07], [1.1, 0.18], [2, 0.12], [2.56, 0], [2.84, 0.06])
    line(b, aged, 0.054, [0.2, -0.23], [0.95, -0.12], [1.95, -0.07], [2.6, 0.01])
    line(b, pale, 0.023, [0.15, 0.13], [1.1, 0.25], [2, 0.19], [2.57, 0.07], [2.84, 0.12])
    for (let i = 0; i < 7; i++) {
      box(b, gold, 0.68 + i * 0.22, 0.02, 0, 0.028, 0.25, 0.064).rotation.z = i % 2 ? 0.72 : -0.72
    }
    line(b, gold, 0.041, [0.35, 0.29], [0.75, 0.47], [1.18, 0.45], [1.35, 0.32], [1.24, 0.24], [1.15, 0.32])
    line(b, pale, 0.032, [1.29, 0.38], [1.65, 0.32], [2.12, 0.19])
    oval(b, gold, 2.8, 0.09, 0, 0.124)
    ring(b, gold, 2.55, -0.1, 0, 0.123, 0.038)
    line(
      base,
      gold,
      0.043,
      [s * 0.24, 0.49],
      [s * 0.58, 0.55],
      [s * 0.54, 0.83],
      [s * 0.26, 1.12],
      [s * 0.22, 1.53],
    )
    ring(base, gold, s * 0.43, 0.69, 0, 0.125, 0.032)
    const pan = group(beam, s * 2.55, -0.22, 0)
    pans.push(pan)
    for (let j = 0; j < 3; j++) {
      const chain = group(pan)
      chain.rotation.y = (j * 2 * Math.PI) / 3 + 0.25
      line(chain, aged, 0.023, [0, 0], [0, -1.66, 1.04])
      for (let k = 0; k < 21; k++) {
        const t = (k + 0.5) / 21
        const link = ring(chain, k % 2 ? gold : pale, 0, -1.66 * t, 1.04 * t, 0.033, 0.011)
        link.scale.y = 1.7
        link.rotation.x = -0.56
        if (k % 2) link.rotateY(1.23)
      }
      ring(chain, gold, 0, -1.68, 1.04, 0.075, 0.022)
    }
    lathe(pan, gold, 0, -1.7, 0, [
      [0, -0.36],
      [0.25, -0.34],
      [0.58, -0.29],
      [0.9, -0.17],
      [1.09, -0.04],
      [1.1, 0],
      [1.03, 0],
      [0.91, -0.08],
      [0.5, -0.21],
      [0, -0.21],
    ])
    ring(pan, pale, 0, -1.69, 0, 1.09, 0.035, true)
    ring(pan, aged, 0, -1.81, 0, 0.99, 0.024, true)
    oval(pan, gold, 0, -2.06, 0, 0.135, 0.095, 0.135)
    shade(base, s * 2.55, 0.025, 0, 3.55, 3.4)
    for (let i = 0; i < 4; i++) {
      const token = group(pan, ((i % 2) - 0.5) * 0.62, -1.88, Math.floor(i / 2) * 0.57 - 0.24)
      cyl(token, iron, 0, 0.1, 0, 0.275, 0.21, 0.24)
      ring(token, gold, 0, 0.18, 0, 0.243, 0.02, true)
      cyl(token, gold, 0, 0.26, 0, 0.105, 0.12, 0.115)
      token.visible = false
      tokens.push(token)
    }
  }
  const dial = group(base, 0, 2.92, 0.25)
  dial.rotation.x = -0.15
  cyl(dial, aged, 0, 0, 0, 0.664, 0.38).rotation.x = Math.PI / 2
  plane(dial, face(), 0, 0, 0.205, 1.21, 1.21)
  for (const [r, t, m] of [
    [0.644, 0.043, gold],
    [0.59, 0.024, iron],
    [0.563, 0.012, pale],
  ] as const)
    ring(dial, m, 0, 0, 0.21, r, t)
  const needle = group(dial, 0, 0, 0.236)
  cyl(needle, mat(0xa31c09), 0, 0.18, 0, 0.048, 0.63, 0.005, 7)
  oval(dial, iron, 0, 0, 0.25, 0.093, 0.093, 0.048)
  oval(dial, pale, 0, 0, 0.29, 0.045)
  const pin = group(base, 0, 1.47, 0.27)
  cyl(pin, gold, 0, 0, 0.2, 0.112, 0.63).rotation.x = Math.PI / 2
  ring(pin, aged, 0, 0, 0.22, 0.18, 0.047)
  ring(pin, gold, 0, -0.235, 0.54, 0.234, 0.049)
  oval(pin, pale, 0, 0, 0.54, 0.091)
  const spark = glow(pin, -0.16, -0.08, 0.6, 0xffae37, 0.47, 0.47, 0.57)
  return {
    base,
    beam,
    needle,
    pin,
    spark,
    pans,
    tokens,
    sync(actors: Side[]) {
      for (let i = 0; i < tokens.length; i++)
        tokens[i].visible = actors.filter((a) => a === (i < 4 ? 'player' : 'ai')).length > i % 4
    },
  }
}
