import * as T from 'three'
import { group, mat, mesh, oval, solid } from './art'
import type { Mode } from '../core/types'

// Cross sections through the head, from the chin to the crown.
// Height, half breadth, front depth, back depth.
const profile = [
  [-0.79, 0.01, 0.29, 0.01],
  [-0.765, 0.125, 0.429, 0.17],
  [-0.71, 0.21, 0.507, 0.266],
  [-0.61, 0.318, 0.528, 0.43],
  [-0.49, 0.41, 0.554, 0.524],
  [-0.33, 0.498, 0.565, 0.59],
  [-0.15, 0.57, 0.563, 0.655],
  [0.03, 0.573, 0.563, 0.69],
  [0.21, 0.565, 0.575, 0.701],
  [0.45, 0.56, 0.537, 0.66],
  [0.65, 0.495, 0.436, 0.562],
  [0.82, 0.343, 0.307, 0.4],
  [0.921, 0.01, 0.01, 0.012],
]
function section(y: number) {
  let i = 1
  while (i < profile.length - 1 && y > profile[i][0]) i++
  const a = profile[i - 1],
    b = profile[i]
  const t = T.MathUtils.clamp((y - a[0]) / (b[0] - a[0]), 0, 1)
  return [1, 2, 3].map((k) => T.MathUtils.lerp(a[k], b[k], t))
}

const color = (n: number) => new T.Color(n)
const sq = (x: number) => x * x
const gaussian = (x: number, y: number) => Math.exp(-sq(x) - sq(y))
const lit = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.84, side: T.DoubleSide })
const flat = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })

/** Parametric patches share a face coordinate system, including the eyelids and lips. */
export function patch(
  parent: T.Object3D,
  columns: number,
  rows: number,
  sample: (u: number, v: number) => [number, number, number, T.Color],
  material: T.Material = lit,
) {
  const vertices: number[] = [],
    colors: number[] = [],
    indices: number[] = []
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= columns; i++) {
      const [x, y, z, c] = sample(i / columns, j / rows)
      vertices.push(x, y, z)
      colors.push(c.r, c.g, c.b)
      if (i && j) {
        const n = j * (columns + 1) + i
        indices.push(n - columns - 2, n - columns - 1, n, n - columns - 2, n, n - 1)
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return mesh(parent, g, material)
}

export function portrait(head: T.Group, id: Mode['opponentId']) {
  const lady = id === 'lady',
    old = id === 'old'
  const skin = color(lady ? 0xffd5ba : old ? 0xd5a589 : 0xf2be99)
  const rose = color(lady ? 0xc36059 : 0xbf7252)
  const socket = color(lady ? 0x6a3030 : 0x6b3930)
  const shadow = color(0x411d1c)
  const brow = color(lady ? 0x271416 : old ? 0x928275 : 0x38211b)
  const lips = color(lady ? 0x8b2635 : 0x8c463c)
  const center = lady ? 0.227 : 0.241
  const eyeY = old ? 0.015 : 0.025
  function sectionAt(y: number) {
    const [width, front, back] = section(y)
    const jaw = gaussian(0, (y + 0.46) / 0.26)
    return [width * (lady ? 1 - 0.037 * jaw : 1.047 + 0.065 * jaw), front, back]
  }
  function depth(x: number, y: number) {
    const [w, front] = sectionAt(y)
    const d = Math.abs(x)
    const area = (xx: number, yy: number, rx: number, ry: number) => gaussian((d - xx) / rx, (y - yy) / ry)
    // Orbital recess and ridge, malar plane and mouth mound.
    let z = front * Math.pow(Math.max(0, 1 - sq(d / w)), 0.41)
    z -= 0.055 * area(center, 0.04, 0.16, 0.107)
    z += (lady ? 0.031 : 0.054) * area(center, 0.156, 0.22, 0.081)
    z += 0.044 * area(0.313, -0.117, 0.198, 0.128)
    z -= 0.024 * area(0.39, -0.325, 0.12, 0.129)
    z += 0.025 * area(0, -0.422, 0.22, 0.135) + 0.031 * area(0, -0.637, 0.15, 0.092)
    z -= 0.02 * area(0, -0.536, 0.16, 0.054)
    // Continuous bridge, tip, columella, nostril wings and philtrum.
    const n = lady ? 0.9 : old ? 1.15 : 1.02
    z += n * (0.127 * area(0, -0.054, 0.082, 0.231) + 0.147 * area(0, -0.19, 0.085, 0.079))
    z += 0.068 * area(0.083, -0.227, 0.044, 0.048)
    z -= 0.014 * area(0, -0.319, 0.023, 0.054)
    return z
  }
  patch(head, 164, 132, (u, v) => {
    const y = -0.79 + 1.711 * v
    const [w, , back] = sectionAt(y)
    const angle = (u - 0.5) * Math.PI * 2
    const x = Math.sin(angle) * w
    const cos = Math.cos(angle)
    const z = cos > 0 ? depth(x, y) : back * cos
    const d = Math.abs(x)
    const area = (xx: number, yy: number, rx: number, ry: number) => gaussian((d - xx) / rx, (y - yy) / ry)
    const c = skin.clone()
    c.lerp(rose, 0.52 * area(0.36, -0.15, 0.187, 0.12) + 0.28 * area(0, -0.194, 0.114, 0.085))
    c.lerp(socket, 0.83 * area(center, 0.083, 0.21, 0.111) + 0.3 * area(center, -0.032, 0.18, 0.065))
    c.lerp(shadow, 0.69 * area(0, -0.26, 0.132, 0.026) + 0.51 * area(0, -0.519, 0.148, 0.043))
    c.lerp(shadow, 0.35 * area(0.205, -0.425, 0.049, 0.047))
    c.lerp(socket, 0.5 * gaussian((x - 0.078) / 0.045, (y + 0.06) / 0.195))
    c.lerp(color(0xffe3be), 0.48 * gaussian((x + 0.019) / 0.026, (y + 0.075) / 0.156))
    if (!lady) c.lerp(color(0x4c3830), 0.45 * area(0.24, -0.59, 0.37, 0.225))
    if (old) c.lerp(shadow, 0.29 * area(0.19 + (-y - 0.27) * 0.41, -0.345, 0.024, 0.16))
    // Painted half-light on the window side, soft shadow under the hairline.
    const hairline = 0.54 - 0.34 * d
    const shade = 1 / (1 + Math.exp(-16 * (x - 0.035 + 0.036 * Math.sin(8 * y))))
    c.lerp(color(0x534166), 0.28 * shade)
    c.multiplyScalar((1.03 - 0.7 * shade) * (1 - 0.58 * area(0.34, hairline, 0.41, 0.133)))
    c.multiplyScalar(1 - 0.23 * area(0.37, -0.305, 0.15, 0.098))
    return [x, y, z, c]
  })
  const eyes: T.Group[] = []
  const limbal = color(0x291b1b),
    iris = color(lady ? 0x599c89 : old ? 0x91a4a5 : 0xb27b42)
  for (const s of [-1, 1]) {
    const side = group(head)
    side.scale.x = s
    const ear = mat(old ? 0xbd876d : 0xd89974)
    oval(side, ear, lady ? 0.562 : 0.6, -0.089, 0.019, 0.085, 0.166, 0.079).rotation.z = -0.22
    oval(side, mat(0x783d32), lady ? 0.569 : 0.615, -0.078, 0.078, 0.05, 0.095, 0.032)
    const eye = group(side, center, eyeY, 0)
    eyes.push(eye)
    const half = lady ? 0.139 : 0.137
    const slant = lady ? 0.021 : old ? -0.009 : 0.013
    const lift = !lady && !old && s === 1 ? 0.032 : 0
    function lids(u: number) {
      const x = 2 * u - 1
      const arc = Math.pow(Math.max(0, 1 - x * x), 0.78)
      const edge = slant * x
      const upper = edge + arc * ((lady ? 0.046 : old ? 0.032 : 0.041) - x * 0.011)
      const lower = edge - arc * (old ? 0.027 : 0.037)
      return { x: half * x, upper, lower, arc }
    }
    // The iris is clipped by the actual almond opening instead of floating in front.
    patch(
      eye,
      56,
      18,
      (u, v) => {
        const { x, upper, lower, arc } = lids(u)
        const y = T.MathUtils.lerp(lower, upper, v)
        const z = depth(x + center, y + eyeY) + 0.012 + 0.028 * arc * Math.sin(Math.PI * v)
        const gaze = x + 0.013 + s * (id === 'gentleman' ? -0.011 : 0.008)
        const r = Math.hypot(gaze, y - 0.012)
        const c = color(0xe1d2ca).multiplyScalar((0.36 + 0.29 * arc - 0.36 * v ** 2) * (s === 1 ? 0.62 : 1))
        if (r < 0.059) c.copy(limbal)
        if (r < 0.049) c.copy(iris).multiplyScalar(0.29 + Math.max(0, -y) * 15)
        if (r < 0.029) c.set(0x100d0c)
        if (Math.hypot(gaze + 0.016 * s, y - 0.018) < 0.011) c.set(0xfff5d6)
        return [x, y, z, c]
      },
      flat,
    )
    for (const top of [true, false]) {
      patch(
        eye,
        40,
        3,
        (u, v) => {
          const { x, upper, lower, arc } = lids(u)
          const h = top ? (lady ? 0.031 : 0.018) : 0.007
          const y = (top ? upper : lower) + (v - 0.23) * h * arc * (top ? 1 : -1)
          return [x, y, depth(center + x, eyeY + y) + 0.02, color(top ? 0x241515 : 0x88483b)]
        },
        flat,
      )
    }
    // Crease and tapered brow arch.
    patch(side, 40, 2, (u, v) => {
      const { x, upper, arc } = lids(u)
      const y = eyeY + upper + 0.034 * arc + 0.011 * arc * v
      return [center + x, y, depth(center + x, y) + 0.006, socket]
    })
    patch(side, 44, 4, (u, v) => {
      const x = 0.075 + u * (lady ? 0.374 : 0.396)
      const arch = Math.sin(u * Math.PI * 0.87)
      const y =
        0.146 +
        (lady ? 0.061 : old ? 0.054 : 0.036) * arch -
        0.017 * u ** 4 +
        lift * u +
        (v - 0.5) * (lady ? 0.036 : old ? 0.074 : 0.057) * (1 - u ** 2) * Math.min(1, 0.24 + u * 12)
      return [x, y, depth(x, y) + 0.009, brow.clone().multiplyScalar(0.74 + v * 0.31)]
    })
    patch(side, 18, 4, (u, v) => {
      const x = 0.035 + 0.072 * u
      const y = -0.25 + 0.016 * u + 0.012 * v * Math.sin(Math.PI * u)
      return [x, y, depth(x, y) + 0.006, shadow]
    })
    if (old) {
      for (const shift of [0, 0.032]) {
        patch(side, 26, 2, (u, v) => {
          const x = 0.122 + 0.261 * u
          const y = -0.04 - (0.029 + 0.008 * v + shift) * Math.sin(Math.PI * u)
          return [x, y, depth(x, y) + 0.004, color(0x8c5642)]
        })
      }
    }
  }
  for (const upper of [true, false]) {
    patch(head, 56, 8, (u, v) => {
      const t = 2 * u - 1
      const x = t * (lady ? 0.18 : 0.201)
      const bow = 1 - t * t
      const smile = lady ? 0.018 + 0.009 * t : old ? 0.006 : 0.035 + 0.016 * t
      const seam = -0.412 + smile * t * t - 0.009 * gaussian(t / 0.19, 0)
      const height = upper ? 0.048 + 0.018 * gaussian((Math.abs(t) - 0.28) / 0.21, 0) : -0.057
      const y = seam + v * height * bow * (lady ? 0.81 : 0.72)
      const c = lips.clone().multiplyScalar(upper ? 0.75 : 1.4)
      if (v < 0.18) c.lerp(shadow, 0.8)
      if (!upper) c.lerp(skin, 0.23 * gaussian((t + 0.23) / 0.31, (v - 0.49) / 0.19))
      return [x, y, depth(x, y) + 0.006 + 0.026 * bow * Math.sin(v * 2.7 + 0.44), c]
    })
  }
  if (lady) oval(head, solid(0x59342e), -0.356, -0.196, depth(-0.356, -0.196) + 0.004, 0.014)
  return { LeftEye: eyes[1], RightEye: eyes[0] }
}
