import * as T from 'three'
import type { Mode } from '../core/types'
import { group, mat, oval, ring, line, gold, pale, mesh } from './art'
import { patch } from './portrait'

// A lock follows a spline with a changing elliptical section. The fine ridges
// share the sweep, so highlights travel with the head in candlelight.
function groom(base: number) {
  const hair = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.57, side: T.DoubleSide })
  const tint = new T.Color(base)
  return (parent: T.Object3D, points: number[][], r: number, light = 1, tip = 0.035) => {
    const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)))
    const n = points.length * 5
    const frames = curve.computeFrenetFrames(n, false)
    const centers = curve.getSpacedPoints(n)
    const segments = r > 0.08 ? 44 : 16
    patch(
      parent,
      segments,
      n,
      (u, v) => {
        const i = Math.round(v * n),
          a = u * Math.PI * 2
        const width =
          r *
          (tip * v + (1 - v) * 0.32 + 0.77 * Math.sin(Math.PI * v) ** 0.65) *
          (1 + 0.036 * Math.sin(7 * a))
        const p = centers[i]
          .clone()
          .addScaledVector(frames.normals[i], Math.cos(a) * width)
          .addScaledVector(frames.binormals[i], Math.sin(a) * width * 0.89)
        const shine =
          0.83 +
          0.23 * Math.sin(7 * a) +
          0.17 * Math.cos(11 * a) +
          0.26 * Math.sin(4 * v) +
          0.12 * Math.cos(17 * a)
        return [p.x, p.y, p.z, tint.clone().multiplyScalar(light * shine)]
      },
      hair,
    )
  }
}

export function hairStyle(head: T.Group, id: Mode['opponentId']) {
  const lady = id === 'lady',
    old = id === 'old'
  const color = lady ? 0x281719 : old ? 0x96908b : 0x482615
  const base = mat(lady ? 0x170f13 : old ? 0x6f6b64 : 0x301a14, 0.02, 0.65)
  const lock = groom(color)
  oval(head, base, 0, 0.26, -0.159, 0.664, old ? 0.683 : 0.78, 0.683)
  if (lady) {
    // Coiled chignon and asymmetrical waves.
    oval(head, base, -0.12, 0.68, -0.45, 0.549, 0.44, 0.49)
    for (let i = 0; i < 4; i++) {
      const y = i * 0.055
      lock(
        head,
        [
          [-0.56, 0.55, -0.22],
          [-0.55, 0.8 + y, -0.37],
          [-0.2, 1 + y * 0.74, -0.34],
          [0.16, 0.94 + y * 0.74, -0.29],
          [0.45, 0.7, -0.24],
        ],
        0.073,
        0.8 + 0.19 * i,
      )
    }
    line(
      head,
      gold,
      0.013,
      [-0.55, 0.77, 0.012],
      [-0.324, 0.927, 0.066],
      [-0.072, 0.99, 0.046],
      [0.165, 0.95, 0.016],
      [0.36, 0.791, -0.1],
    )
    lock(
      head,
      [
        [-0.56, 0.665, -0.04],
        [-0.362, 0.958, -0.141],
        [-0.07, 1.027, -0.138],
        [0.23, 0.947, -0.142],
        [0.334, 0.684, -0.07],
      ],
      0.079,
      1.12,
    )
    for (const s of [-1, 1]) {
      const side = group(head)
      side.scale.x = s
      // Off-centre parting. The heavy wave frames one cheek.
      for (let i = 0; i < 5; i++) {
        const d = i * 0.073
        lock(
          side,
          [
            [0.146 * s, 0.585 + d, 0.5 - d],
            [0.33 - (s < 0 ? 0.24 : 0.02), 0.57 + d, 0.534 - d * 0.92],
            [0.506, 0.432 + d, 0.407 - d * 0.68],
            [0.621 + d * 0.23, 0.165 + d, 0.18 - d * 0.39],
            [0.59, -0.142 + d * 0.63, -0.036],
            [0.39, -0.49, -0.35],
          ],
          0.096 + 0.015 * (4 - i),
          0.78 + i * 0.063,
        )
      }
      lock(
        side,
        [
          [0.413, 0.55, 0.44],
          [0.523, 0.279, 0.38],
          [0.535, 0.023, 0.292],
          [0.582, -0.24, 0.316],
          [0.53, -0.48, 0.356],
          [0.567, -0.66, 0.329],
        ],
        0.051,
        1.4,
      )
      lock(
        side,
        [
          [0.484, 0.4, 0.42],
          [0.502, 0.19, 0.376],
          [0.494, -0.04, 0.362],
          [0.541, -0.182, 0.352],
          [0.553, -0.266, 0.37],
        ],
        0.016,
        1.3,
      )
      oval(side, base, 0.433, -0.215, -0.31, 0.179, 0.391, 0.24)
      // Antique drop earrings.
      oval(side, gold, 0.601, -0.206, 0.17, 0.054, 0.053, 0.041)
      oval(side, mat(0x0e866f, 0.26, 0.2), 0.601, -0.206, 0.205, 0.035)
      line(side, pale, 0.009, [0.601, -0.223, 0.18], [0.63, -0.435, 0.206])
      ring(side, gold, 0.633, -0.494, 0.213, 0.077, 0.011).scale.y = 1.45
      oval(side, mat(0x36a792, 0.17, 0.16), 0.633, -0.5, 0.218, 0.045, 0.082, 0.039)
      oval(side, pale, 0.633, -0.633, 0.218, 0.022, 0.032, 0.022)
    }
    lock(
      head,
      [
        [0.21, 0.674, 0.512],
        [0.012, 0.547, 0.626],
        [-0.34, 0.437, 0.55],
        [-0.524, 0.301, 0.362],
        [-0.647, 0.065, 0.117],
      ],
      0.096,
      1.13,
    )
    lock(
      head,
      [
        [0.119, 0.544, 0.583],
        [-0.055, 0.401, 0.585],
        [-0.294, 0.311, 0.555],
        [-0.49, 0.234, 0.41],
        [-0.563, 0.18, 0.25],
      ],
      0.026,
      1.42,
    )
    lock(
      head,
      [
        [0.149, 0.65, 0.492],
        [0.19, 0.587, 0.6],
        [0.392, 0.473, 0.531],
        [0.52, 0.26, 0.312],
      ],
      0.069,
      1.2,
    )
    lock(
      head,
      [
        [-0.045, 0.45, 0.556],
        [-0.275, 0.372, 0.511],
        [-0.46, 0.227, 0.449],
        [-0.49, 0.07, 0.358],
        [-0.555, -0.082, 0.39],
      ],
      0.033,
      0.9,
    )
    // A small brass laurel comb tucked into the right temple.
    line(head, gold, 0.012, [0.59, 0.291, 0.48], [0.6, 0.604, 0.448], [0.53, 0.857, 0.259])
    for (let i = 0; i < 4; i++) {
      const y = 0.39 + i * 0.116
      oval(head, gold, 0.647 - i * 0.015, y, 0.49 - 0.05 * i, 0.031, 0.102, 0.018).rotation.z = -0.78
      oval(head, pale, 0.544 - i * 0.015, y + 0.055, 0.516 - 0.049 * i, 0.023, 0.074, 0.016).rotation.z = 0.55
    }
    oval(head, gold, 0.61, 0.356, 0.496, 0.074, 0.096, 0.043)
    oval(head, mat(0x14755c, 0.31, 0.21), 0.61, 0.356, 0.532, 0.055, 0.074, 0.028)
  } else {
    for (const s of [-1, 1]) {
      const side = group(head)
      side.scale.x = s
      for (let i = 0; i < 4; i++) {
        const d = i * 0.066
        lock(
          side,
          [
            [0.309, 0.614 - d, 0.425],
            [0.521, 0.53 - d, 0.341],
            [0.635, 0.334 - d, 0.094],
            [0.662, 0.121 - d, -0.179],
            [0.556, -0.144 - d, -0.408],
          ],
          0.118,
          1.1 - 0.16 * i,
        )
      }
      lock(
        side,
        [
          [0.49, 0.39, 0.296],
          [0.563, 0.22, 0.235],
          [0.582, 0.027, 0.173],
          [0.566, -0.176, 0.169],
        ],
        0.058,
      )
      if (old) {
        // Collar-length silver hair.
        for (let i = 0; i < 4; i++) {
          const d = i * 0.056
          lock(
            side,
            [
              [0.54, 0.546, 0.158],
              [0.64, 0.144, -0.1 - d],
              [0.629 + d * 0.34, -0.167, -0.204 - d],
              [0.596 + d * 0.34, -0.46, -0.19],
              [0.39 + 0.72 * d, -0.675 + d, -0.201],
            ],
            0.108,
            0.53 + i * 0.084,
          )
        }
        for (let i = 0; i < 6; i++) {
          const d = i / 5
          lock(
            side,
            [
              [0.018 + 0.523 * d, -0.523 + 0.374 * d, 0.552 - 0.294 * d],
              [0.052 + 0.427 * d, -0.656 + 0.25 * d, 0.537 - 0.253 * d],
              [0.079 + 0.254 * d, -0.772 + 0.18 * d, 0.439 - 0.109 * d],
              [0.051 + 0.08 * d, -0.858 + 0.054 * d, 0.339],
            ],
            0.113,
            1.06 - d * 0.46,
          )
        }
        for (let i = 0; i < 3; i++) {
          lock(
            side,
            [
              [0.002, -0.329, 0.608],
              [0.089, -0.346 + i * 0.013, 0.639],
              [0.207, -0.39 + i * 0.016, 0.571],
              [0.369, -0.441 + i * 0.033, 0.43],
            ],
            0.049,
            1.1 + i * 0.17,
          )
        }
        const rim = group(side, 0.255, -0.04, 0.665)
        rim.rotation.y = 0.249
        ring(rim, gold, 0, 0, 0, 0.199, 0.014)
        const lens = new T.MeshPhysicalMaterial({
          color: 0x64948e,
          transparent: true,
          opacity: 0.17,
          roughness: 0.16,
          depthWrite: false,
        })
        mesh(rim, new T.CircleGeometry(0.193, 40), lens)
        line(side, gold, 0.012, [0.45, -0.014, 0.62], [0.516, 0.011, 0.502], [0.611, 0.04, 0.069])
      }
    }
    if (old) {
      line(head, gold, 0.014, [-0.068, -0.002, 0.726], [0, 0.036, 0.764], [0.068, -0.002, 0.726])
      oval(head, base, 0.002, 0.636, 0.051, 0.539, 0.327, 0.408)
      for (let i = -4; i <= 4; i++) {
        const x = i * 0.099,
          sweep = Math.sin(i * 1.8) * 0.024
        lock(
          head,
          [
            [x, 0.487 - 0.015 * Math.abs(i), 0.483 - 0.032 * Math.abs(i)],
            [x * 1.04 + 0.054, 0.675 - 0.026 * Math.abs(i) + sweep, 0.397],
            [x * 1.21 - 0.024, 0.912 - 0.036 * Math.abs(i), 0.143],
            [x, 0.708, -0.42],
          ],
          0.134 + sweep,
          1.04 - 0.082 * Math.abs(i),
        )
      }
      for (let i = 0; i < 4; i++) {
        const d = i * 0.058
        lock(
          head,
          [
            [-0.326, 0.497 + d, 0.388],
            [-0.14, 0.591 + d, 0.526 - d * 0.44],
            [0.024, 0.692 + d, 0.55 - d * 0.46],
            [0.325, 0.751 + d * 0.76, 0.376 - d * 0.41],
            [0.571, 0.567, 0.176],
            [0.632, 0.192, -0.053],
          ],
          0.075,
          1.12 - 0.143 * i,
        )
        lock(
          head,
          [
            [-0.093, 0.567 + d, 0.408],
            [-0.355, 0.617 + d, 0.428 - d * 0.33],
            [-0.527, 0.442 + d, 0.321],
            [-0.638, 0.121, 0.057],
          ],
          0.072,
          0.94 - 0.096 * i,
        )
      }
      lock(
        head,
        [
          [-0.267, 0.517, 0.416],
          [-0.355, 0.447, 0.464],
          [-0.495, 0.306, 0.366],
          [-0.563, 0.214, 0.218],
        ],
        0.029,
        1.16,
      )
    } else {
      // Swept forelock and slicked sides.
      oval(head, base, 0, 0.634, 0.104, 0.57, 0.367, 0.429)
      lock(
        head,
        [
          [0.197, 0.53, 0.441],
          [0.366, 0.638, 0.474],
          [0.541, 0.601, 0.272],
          [0.64, 0.438, 0.053],
          [0.628, 0.272, -0.13],
        ],
        0.166,
        0.95,
      )
      for (let i = 0; i < 5; i++) {
        const d = i * 0.067
        lock(
          head,
          [
            [0.379, 0.475 + d * 0.68, 0.368 - d],
            [0.194, 0.57 + d, 0.513 - d * 0.88],
            [-0.173, 0.631 + d, 0.533 - d * 0.62],
            [-0.485, 0.521 + d * 0.74, 0.359 - d],
            [-0.665, 0.257, 0.122 - d],
            [-0.617, 0.101, -0.122],
          ],
          0.15,
          1.13 - i * 0.053,
        )
      }
      lock(
        head,
        [
          [0.351, 0.706, 0.458],
          [0.106, 0.583, 0.611],
          [-0.187, 0.468, 0.609],
          [-0.397, 0.383, 0.458],
          [-0.501, 0.27, 0.39],
        ],
        0.11,
        1.04,
      )
      lock(
        head,
        [
          [0.201, 0.576, 0.577],
          [-0.09, 0.435, 0.611],
          [-0.239, 0.352, 0.579],
          [-0.276, 0.277, 0.558],
          [-0.338, 0.238, 0.54],
        ],
        0.045,
        1.45,
      )
      lock(
        head,
        [
          [0.164, 0.604, 0.576],
          [-0.08, 0.493, 0.63],
          [-0.281, 0.418, 0.595],
          [-0.379, 0.306, 0.471],
        ],
        0.031,
        1.45,
      )
    }
  }
}
