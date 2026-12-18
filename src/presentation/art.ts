import * as T from 'three'
import { Rng } from '../core/rng'

export function paint(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d')!)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}
export const mat = (color: number, metalness = 0, roughness = 0.74) =>
  new T.MeshStandardMaterial({ color, metalness, roughness })
export const solid = (color: number) => new T.MeshBasicMaterial({ color })
export const gold = mat(0xe2a84e, 0.84, 0.26),
  pale = mat(0xffd282, 0.76, 0.24),
  aged = mat(0x8d522b, 0.77, 0.36)
export const iron = mat(0x282321, 0.76, 0.4),
  ink = mat(0x090c10),
  lacquer = mat(0x402018, 0.32, 0.36)
export function at<O extends T.Object3D>(p: T.Object3D, o: O, x = 0, y = 0, z = 0) {
  o.position.set(x, y, z)
  p.add(o)
  return o
}
export const group = (p: T.Object3D, x = 0, y = 0, z = 0) => at(p, new T.Group(), x, y, z)
export function mesh(p: T.Object3D, g: T.BufferGeometry, m: T.Material, x = 0, y = 0, z = 0) {
  return at(p, new T.Mesh(g, m), x, y, z)
}
const ball = new T.SphereGeometry(1, 24, 16),
  cube = new T.BoxGeometry()
export function oval(p: T.Object3D, m: T.Material, x: number, y: number, z: number, a: number, b = a, c = a) {
  const o = mesh(p, ball, m, x, y, z)
  o.scale.set(a, b, c)
  return o
}
export function box(
  p: T.Object3D,
  m: T.Material,
  x: number,
  y: number,
  z: number,
  a: number,
  b: number,
  c: number,
) {
  const o = mesh(p, cube, m, x, y, z)
  o.scale.set(a, b, c)
  return o
}
export function cyl(
  p: T.Object3D,
  m: T.Material,
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  top = r,
  n = 48,
) {
  return mesh(p, new T.CylinderGeometry(top, r, h, n), m, x, y, z)
}
export function ring(
  p: T.Object3D,
  m: T.Material,
  x: number,
  y: number,
  z: number,
  r: number,
  t: number,
  flat = false,
) {
  const o = mesh(p, new T.TorusGeometry(r, t, 7, 48), m, x, y, z)
  if (flat) o.rotation.x = Math.PI / 2
  return o
}
export function line(p: T.Object3D, m: T.Material, r: number, ...pts: number[][]) {
  const path = new T.CatmullRomCurve3(pts.map((a) => new T.Vector3(a[0], a[1], a[2] || 0)))
  return mesh(p, new T.TubeGeometry(path, pts.length * 5, r, 7, false), m)
}
export function lathe(p: T.Object3D, m: T.Material, x: number, y: number, z: number, profile: number[][]) {
  return mesh(
    p,
    new T.LatheGeometry(
      profile.map((a) => new T.Vector2(...a)),
      56,
    ),
    m,
    x,
    y,
    z,
  )
}
export function plane(p: T.Object3D, map: T.Texture, x: number, y: number, z: number, w: number, h: number) {
  return at(
    p,
    new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
    ),
    x,
    y,
    z,
  )
}
const radial = paint(128, 128, (c) => {
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
  ;[1, 0.65, 0.34, 0.16, 0.08, 0.03, 0].forEach((a, i) =>
    g.addColorStop(i / 6, 'rgba(255,255,255,' + a + ')'),
  )
  c.fillStyle = g
  c.fillRect(0, 0, 128, 128)
})
export function glow(
  p: T.Object3D,
  x: number,
  y: number,
  z: number,
  color: number,
  w: number,
  h = w,
  opacity = 0.5,
) {
  const s = at(
    p,
    new T.Sprite(
      new T.SpriteMaterial({ map: radial, color, opacity, blending: T.AdditiveBlending, depthWrite: false }),
    ),
    x,
    y,
    z,
  )
  s.scale.set(w, h, 1)
  return s
}
export function shade(p: T.Object3D, x: number, y: number, z: number, w: number, d: number, opacity = 0.9) {
  const o = plane(p, radial, x, y, z, w, d)
  o.material.color.set(0x000000)
  o.material.opacity = opacity
  o.rotation.x = -Math.PI / 2
}
export function studio(renderer: T.WebGLRenderer) {
  const sky = paint(512, 256, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 256)
    ;['#1e322f', '#587371', '#fff4d0', '#1c1614', '#080509', '#c18a54', '#1a1210', '#31221c'].forEach(
      (v, i) => g.addColorStop(i / 7, v),
    )
    c.fillStyle = g
    c.fillRect(0, 0, 512, 256)
    for (const [x, w] of [
      [30, 70],
      [176, 15],
      [274, 90],
      [460, 15],
    ]) {
      c.fillStyle = '#fff8e2'
      c.fillRect(x, 20, w, 108)
    }
  })
  sky.mapping = T.EquirectangularReflectionMapping
  const generator = new T.PMREMGenerator(renderer)
  const result = generator.fromEquirectangular(sky)
  sky.dispose()
  generator.dispose()
  return result.texture
}
export function wood() {
  const rng = new Rng(65)
  return paint(1536, 1024, (c) => {
    c.fillStyle = '#4c251a'
    c.fillRect(0, 0, 1536, 1024)
    for (let y = 0; y < 1024; y += 128) {
      c.save()
      c.beginPath()
      c.rect(0, y, 1536, 128)
      c.clip()
      for (let i = 0; i < 1800; i++) {
        const x = rng.next() * 1800 - 300,
          v = y + rng.next() * 160 - 16
        c.strokeStyle = rng.next() > 0.45 ? '#d8a36616' : '#11060329'
        c.lineWidth = 0.3 + rng.next() * 2
        c.beginPath()
        c.moveTo(x, v)
        c.bezierCurveTo(x + 110, v - 3, x + 150, v + Math.sin(v * 0.09) * 7, x + 320 * rng.next(), v + 3)
        c.stroke()
      }
      c.fillStyle = '#140b06'
      c.fillRect(0, y, 1536, 3)
      c.restore()
    }
  })
}
