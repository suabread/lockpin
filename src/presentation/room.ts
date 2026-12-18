import * as T from 'three'
import { Rng } from '../core/rng'
import {
  aged,
  at,
  box,
  cyl,
  glow,
  gold,
  group,
  ink,
  iron,
  lathe,
  mat,
  oval,
  paint,
  plane,
  ring,
  shade,
  solid,
  wood,
} from './art'

function backdrop() {
  return paint(2048, 1024, (c) => {
    const rng = new Rng(123)
    const bg = c.createRadialGradient(1024, 478, 50, 1024, 502, 940)
    bg.addColorStop(0, '#46817c')
    bg.addColorStop(0.38, '#1b3b39')
    bg.addColorStop(1, '#030708')
    c.fillStyle = bg
    c.fillRect(0, 0, 2048, 1024)
    c.translate(1024, 0)
    for (const s of [-1, 1]) {
      c.save()
      c.scale(s, 1)
      for (let i = 0; i < 6; i++) {
        const x = 252 + i * 145
        const g = c.createLinearGradient(x, 0, x + 145, 0)
        g.addColorStop(0, '#081213')
        g.addColorStop(0.12, '#1e322e')
        g.addColorStop(0.16, '#0b1414')
        g.addColorStop(0.9, '#081210')
        g.addColorStop(1, '#263a36')
        c.fillStyle = g
        c.fillRect(x, 0, 146, 1024)
        c.strokeStyle = '#594b30'
        c.lineWidth = 2
        c.strokeRect(x + 28, 52, 94, 694)
        c.strokeRect(x + 36, 59, 78, 681)
      }
      for (let i = 0; i < 3; i++) {
        c.beginPath()
        c.moveTo(i * 85, 920)
        c.lineTo(i * 85, 380)
        c.quadraticCurveTo(i * 85, 270, i * 85 + 42, 205)
        c.quadraticCurveTo(i * 85 + 85, 270, i * 85 + 85, 380)
        c.lineTo(i * 85 + 85, 920)
        c.lineWidth = 11
        c.strokeStyle = '#0b2224'
        c.stroke()
      }
      c.strokeStyle = '#0a1e2080'
      c.lineWidth = 2
      for (let y = 20; y < 990; y += 98) {
        for (let x = 0; x < 250; x += 85) {
          c.beginPath()
          c.moveTo(x, y)
          c.lineTo(x + 85, y + 98)
          c.moveTo(x + 85, y)
          c.lineTo(x, y + 98)
          c.stroke()
        }
      }
      for (let i = 0; i < 17; i++) {
        c.beginPath()
        const x = 185 + i * 27
        c.moveTo(x, 0)
        c.bezierCurveTo(x + 20, 401, x + 260, 442, x + 150, 1024)
        c.lineTo(x + 240, 1024)
        c.lineTo(x + 45, 0)
        c.fillStyle = i % 2 ? '#0717179c' : '#102422c9'
        c.fill()
      }
      c.restore()
    }
    for (let i = 0; i < 160000; i++) {
      c.fillStyle = i % 2 ? '#ffffff08' : '#00000012'
      c.fillRect(rng.next() * 2048 - 1024, rng.next() * 1024, 1.7, 1.7)
    }
  })
}

export function furnish(scene: T.Scene) {
  scene.background = new T.Color(0x060a0a)
  plane(scene, backdrop(), 0, 0.82, -8, 24, 12)
  glow(scene, 0, 2.6, -5, 0x57aca6, 7.8, 6.9, 0.48)
  const board = mat(0xffdccc, 0.08, 0.52)
  board.map = wood()
  box(scene, board, 0, -0.24, 6, 32, 0.46, 21)
  const rug = mat(0x16473b, 0.04, 0.88)
  const pad = cyl(scene, rug, 0, -0.035, 1.5, 5.48, 0.1, 5.48, 128)
  pad.scale.z = 0.98
  for (const r of [5.44, 5.37, 5.2, 4.06, 4]) ring(scene, r > 5.3 ? gold : aged, 0, 0.02, 1.5, r, 0.013, true)
  for (let i = 0; i < 48; i++) {
    const a = (i * Math.PI) / 24
    const mark = box(scene, aged, 5.28 * Math.sin(a), 0.024, 1.5 + 5.28 * Math.cos(a), 0.069, 0.008, 0.069)
    mark.rotation.y = a + Math.PI / 4
  }
  const wax = mat(0xd3aa70, 0.04),
    flame = solid(0xfff6c1)
  const candles: T.Group[] = []
  const trays: T.Group[][] = []
  for (const s of [-1, 1]) {
    const origin = group(scene, 5.28 * s, 0, -0.86)
    for (const [i, dx, y, z] of [
      [0, 0, 2.62, 0],
      [1, -0.51, 1.47, 0.33],
      [2, 0.52, 1.97, 0.17],
      [3, 0.22, 1.01, 1.14],
    ]) {
      const holder = group(origin, dx * s, 0, z)
      shade(holder, 0, 0.03, 0, 1.66, 1.6)
      const h = y - (i === 0 ? 0.96 : 0.7)
      lathe(holder, aged, 0, 0, 0, [
        [0, 0],
        [0.29, 0],
        [0.32, 0.06],
        [0.25, 0.14],
        [0.13, 0.2],
        [0.08, h * 0.5],
        [0.09, h - 0.22],
        [0.25, h - 0.07],
        [0.25, h],
        [0, h],
      ])
      ring(holder, gold, 0, h, 0, 0.25, 0.024, true)
      oval(holder, gold, 0, h * 0.52, 0, 0.129, 0.19, 0.129)
      cyl(holder, wax, 0, (h + y) / 2, 0, 0.152, y - h, 0.136)
      for (let j = 0; j < 4; j++)
        oval(
          holder,
          wax,
          0.14 * Math.cos(j),
          y - 0.1,
          0.14 * Math.sin(j),
          0.033,
          0.12 + 0.05 * Math.sin(j * 42),
          0.033,
        )
      cyl(holder, ink, 0, y + 0.04, 0, 0.017, 0.11)
      const f = group(holder, 0, y + 0.076, 0)
      oval(f, flame, 0, 0.098, 0, 0.054, 0.134, 0.054)
      glow(f, 0, 0.09, 0.075, 0xff9c20, 0.92, 1.35, 1)
      glow(f, 0, 0.1, 0.065, 0xfe6e10, 2.75, 3.21, 0.34)
      candles.push(f)
    }
    for (let i = 0; i < 6; i++) {
      const x = s * (6.6 + i * 0.53),
        y = 0.6 + Math.sin(i * 37) * 0.3
      glow(scene, x, y, -5, 0xff951a, 0.14, 0.36, 0.98)
      glow(scene, x, y, -5, 0xff8528, 0.96, 0.84, 0.47)
    }
    at(origin, new T.PointLight(0xff8933, 13, 7, 1.65), -0.36 * s, 2.12, 0.53)
    const stakes: T.Group[] = []
    trays.push(stakes)
    for (let i = 0; i < 5; i++) {
      const tray = group(scene, s * (4.55 + i * 0.49), 0, 1.52 - 0.14 * i)
      stakes.push(tray)
      shade(tray, 0, 0.03, 0, 1, 1)
      cyl(tray, iron, 0, 0.14, 0, 0.226, 0.25, 0.176)
      cyl(tray, gold, 0, 0.3, 0, 0.071, 0.112, 0.11)
      ring(tray, gold, 0, 0.1, 0, 0.221, 0.015, true)
    }
  }
  scene.add(new T.HemisphereLight(0xb5e2ff, 0xb98b6a, 0.54))
  at(scene, new T.DirectionalLight(0xffdfaa, 1.38), -4, 8, 4)
  at(scene, new T.DirectionalLight(0x86fff2, 2.25), 2, 5, -4)
  const lamp = at(scene, new T.PointLight(0xffbe62, 10, 9), 0.53, 3, 2.8)
  const rng = new Rng(284)
  const mist = new T.BufferGeometry()
  const points = Array.from({ length: 840 }, (_, i) => rng.next() * [18, 7, 5][i % 3] - [9, 0, 5][i % 3])
  mist.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  const specks = at(
    scene,
    new T.Points(
      mist,
      new T.PointsMaterial({ color: 0xffcf85, size: 0.014, transparent: true, opacity: 0.45 }),
    ),
  )
  function sync(playerCount: number, aiCount: number) {
    trays.forEach((tray, side) =>
      tray.forEach((token, i) => (token.visible = i < (side ? aiCount : playerCount))),
    )
  }
  function light(t: number, opening: number) {
    trays.forEach((tray) =>
      tray.forEach((token, i) => {
        const progress = Math.max(0, Math.min(1, (opening - i * 0.065) * 3))
        token.position.y = (1 - progress * progress) * 0.65
      }),
    )
    for (const [i, f] of candles.entries()) {
      f.scale.y = 0.94 + 0.09 * Math.sin(t * 11 + i * 17) + 0.08 * Math.sin(t * 27 + i)
      f.rotation.z = 0.12 * Math.sin(t * 6 + i)
    }
    lamp.intensity = 9.5 + 0.45 * Math.sin(t * 11.17) + 0.2 * Math.cos(t * 29)
    specks.position.y = Math.sin(t * 0.21) * 0.34
    specks.position.x = Math.cos(t * 0.12) * 0.55
  }
  return { light, sync }
}
