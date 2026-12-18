import * as T from 'three'
import type { Mode } from '../core/types'
import { aged, gold, group, lathe, line, mat, mesh, oval, paint, pale, ring } from './art'

type Persona = Mode['opponentId']

// Horizontal cuts of a tailored garment, from hem to neck. The depth is
// independent of the width so the shoulders can slope without a barrel chest.
function garment(parent: T.Group, cloth: T.Material, cuts: number[][]) {
  const shape = new T.LatheGeometry(
    cuts.map(([y, w]) => new T.Vector2(w, y)),
    48,
  )
  const vertices = shape.attributes.position
  for (let i = 0; i < vertices.count; i++) {
    const [, w, d, x = 0] = cuts[i % cuts.length]
    vertices.setX(i, vertices.getX(i) + x)
    vertices.setZ(i, (vertices.getZ(i) * d) / w)
  }
  shape.computeVertexNormals()
  mesh(parent, shape, cloth)
}

// Folded panels use a ridge down the centre to catch the candlelight.
function fold(parent: T.Group, material: T.Material, ...points: number[][]) {
  const centre = new T.Vector3()
  for (const p of points) centre.add(new T.Vector3(...p))
  centre.divideScalar(points.length)
  centre.z += 0.065
  const panel = new T.BufferGeometry()
  const positions = [...centre.toArray(), ...points.flat()]
  panel.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  panel.setIndex(points.flatMap((_, i) => [0, i + 1, ((i + 1) % points.length) + 1]))
  panel.computeVertexNormals()
  mesh(parent, panel, material)
}

function fabric(id: Persona) {
  if (id === 'lady') {
    return new T.MeshPhysicalMaterial({
      color: 0x082d2b,
      roughness: 0.86,
      sheen: 0.62,
      sheenColor: 0x347069,
      sheenRoughness: 0.66,
    })
  }
  const tweed = id === 'old'
  const cloth = mat(tweed ? 0x49302a : 0x16253f, 0.03, 0.78)
  cloth.map = paint(256, 256, (c) => {
    c.fillStyle = '#bebebe'
    c.fillRect(0, 0, 256, 256)
    c.fillStyle = tweed ? '#928880' : '#faf2dc'
    for (let x = 0; x < 256; x += 16) {
      c.fillRect(x, 0, tweed ? 2 : 1, 256)
      if (!tweed) continue
      c.fillRect(0, x, 256, 2)
      for (let y = 0; y < 256; y += 8) {
        c.strokeStyle = '#fff6d58c'
        c.beginPath()
        c.moveTo(x, y)
        c.lineTo(x + 8, y + 6)
        c.lineTo(x + 16, y)
        c.stroke()
      }
    }
  })
  cloth.map.wrapS = cloth.map.wrapT = T.RepeatWrapping
  cloth.map.repeat.set(tweed ? 6 : 3, tweed ? 2.5 : 1)
  return cloth
}

// The hand anchors move in the existing scene rig. Keep the elbow planted
// and aim the cuff at the wrist whenever Three updates the world matrices.
class Sleeve extends T.Group {
  private static readonly up = new T.Vector3(0, 1, 0)
  private readonly axis = new T.Vector3()

  constructor(private readonly hand: T.Group) {
    super()
  }

  override updateMatrix() {
    this.axis.subVectors(this.hand.position, this.position)
    this.scale.y = this.axis.length()
    this.quaternion.setFromUnitVectors(Sleeve.up, this.axis.normalize())
    super.updateMatrix()
  }
}

function glove(hand: T.Group, id: Persona, leather: T.Material) {
  const lady = id === 'lady'
  const width = lady ? 0.062 : 0.072
  hand.rotation.y = id === 'old' ? -0.52 : -0.36
  oval(hand, leather, 0, 0, 0.015, 4.3 * width, 0.146, 0.345)
  // Opposed thumb, with the other fingers resting across the edge of the felt.
  line(hand, leather, width * 1.16, [-0.14, 0, -0.13], [-0.265, -0.046, 0.079], [-0.31, -0.14, 0.24])
  oval(hand, leather, -0.31, -0.14, 0.24, width * 1.16)
  for (let finger = 0; finger < 4; finger++) {
    const x = (finger - 1.5) * width * 1.83
    const length = [0.56, 0.62, 0.57, 0.47][finger]
    const lift = (id === 'old' ? 0.07 : 0.035) - finger * 0.017
    const tip = new T.Vector3(x * 1.35, -0.155, length)
    const r = finger === 3 ? width * 0.85 : width
    line(
      hand,
      leather,
      r,
      [x * 0.8, 0, 0.09],
      [x, lift, 0.26],
      [x * 1.22, lift - 0.049, length * 0.77],
      tip.toArray(),
    )
    oval(hand, leather, tip.x, tip.y, tip.z, r)
    if (finger === 2 && id !== 'gentleman') {
      ring(hand, lady ? pale : aged, x, lift, 0.285, r, lady ? 0.012 : 0.024)
    }
  }
}

export function dress(Torso: T.Group, id: Persona): { LeftHand: T.Group; RightHand: T.Group } {
  const lady = id === 'lady'
  const old = id === 'old'
  const cloth = fabric(id)
  const lapel = mat(lady ? 0x12433c : old ? 0x311e1a : 0x0a1324, 0.17, 0.42)
  const lining = mat(lady ? 0x071515 : old ? 0x6e6b64 : 0xe3d6ba)
  const silk = mat(old ? 0x444344 : 0x65172a, 0.12, 0.49)
  const leather = mat(lady ? 0x14191c : old ? 0x291b15 : 0xb1a394, 0.06, 0.56)
  for (const fabric of [lapel, lining, silk]) fabric.side = T.DoubleSide

  garment(Torso, cloth, [
    [-0.2, 1.08, 0.55],
    [0.45, lady ? 0.88 : 1.16, 0.57],
    [1.33, 1.21, 0.62],
    [1.99, lady ? 1.32 : 1.55, 0.6],
    [2.21, lady ? 1.14 : 1.36, 0.49],
    [2.39, 0.65, 0.45],
    [2.49, 0.39, 0.36],
  ])
  if (lady) {
    lathe(Torso, lapel, 0, 0, 0, [
      [0.71, 2.32],
      [0.44, 2.5],
      [0.41, 2.58],
      [0.455, 2.76],
      [0.38, 2.76],
    ])
    ring(Torso, gold, 0, 2.758, 0, 0.455, 0.012, true)
    oval(Torso, gold, 0, 2.5, 0.476, 0.106, 0.148, 0.046)
    oval(Torso, silk, 0, 2.5, 0.501, 0.078, 0.115, 0.04)
  } else {
    lathe(Torso, lining, 0, 0, 0, [
      [0.61, 2.32],
      [0.44, 2.59],
      [0.45, 2.74],
      [0.35, 2.74],
    ])
    fold(Torso, lining, [-0.48, 2.47, 0.42], [0, 1.16, 0.67], [0.48, 2.47, 0.42], [0, 2.62, 0.48])
    fold(
      Torso,
      silk,
      [-0.13, 2.45, 0.62],
      [-0.26, 1.9, 0.683],
      [0, 1.41, 0.72],
      [0.25, 1.93, 0.68],
      [0.15, 2.45, 0.63],
    )
    oval(Torso, silk, 0, 2.405, 0.597, 0.206, 0.145, 0.124).rotation.z = old ? -0.19 : 0.13
    oval(Torso, gold, 0, 2.18, 0.744, 0.041)
  }

  function arm(sign: number) {
    const side = group(Torso)
    side.scale.x = sign
    const x = lady ? 1.55 : 1.67
    // Narrow pleated shoulders on the gown, a squarer cut on the coats.
    garment(side, cloth, [
      [0.08, 0.22, 0.25, x],
      [0.31, 0.37, 0.38, x],
      [0.65, 0.35, 0.39, x - 0.05],
      [0.74, 0.39, 0.4, x - 0.08],
      [0.8, 0.35, 0.36, x - 0.09],
      [1.49, 0.39, 0.43, x - 0.19],
      [1.95, 0.43, 0.48, x - 0.26],
      [2.16, 0.35, 0.38, x - 0.32],
      [2.265, 0.15, 0.25, x - 0.48],
      [2.29, 0.02, 0.12, x - 0.58],
    ])
    if (lady) {
      fold(side, lapel, [0.07, 1.31, 0.654], [1.19, 2.05, 0.47], [0.51, 2.42, 0.466])
      line(side, gold, 0.012, [0.09, 1.3, 0.667], [0.82, 1.72, 0.556], [1.39, 2.06, 0.47])
      line(side, aged, 0.009, [0.14, 1.28, 0.66], [0.92, 1.685, 0.54], [1.475, 2.045, 0.44])
      oval(side, pale, 1.395, 2.06, 0.48, 0.038)
    } else {
      fold(
        side,
        old ? silk : lining,
        [0.12, 2.48, 0.58],
        [0.32, 2.13, 0.655],
        [0.52, 2.44, 0.45],
        [0.34, 2.69, 0.338],
      )
      fold(side, lapel, [0.1, 1.19, 0.642], [1, 1.97, 0.51], [0.76, 2.05, 0.57], [0.38, 2.54, 0.37])
      fold(side, lapel, [0.76, 2.05, 0.572], [0.97, 2.21, 0.425], [0.39, 2.565, 0.354])
      line(side, cloth, 0.012, [0.13, 1.2, 0.66], [0.64, 1.666, 0.606], [1, 1.97, 0.51])
      if (sign > 0) {
        oval(side, aged, 0.724, 1.962, 0.607, 0.065, 0.065, 0.026)
        if (old) line(side, gold, 0.011, [0.724, 1.96, 0.64], [0.96, 1.58, 0.59], [1.3, 1.53, 0.447])
        else fold(side, silk, [0.97, 1.58, 0.54], [1.32, 1.61, 0.433], [1.26, 1.75, 0.48])
      }
    }
    const hand = group(side, 1.36, 0.24, 1.54)
    glove(hand, id, leather)
    const sleeve = new Sleeve(hand)
    side.add(sleeve)
    sleeve.position.set(x, 0.351, 0.145)
    lathe(sleeve, cloth, 0, 0, 0, [
      [0.31, -0.1],
      [0.35, 0.08],
      [0.346, 0.25],
      [0.29, 0.52],
      [0.31, 0.59],
      [0.276, 0.75],
    ])
    lathe(sleeve, lapel, 0, 0, 0, [
      [0.31, 0.66],
      [0.28, 0.81],
      [0.224, 0.82],
    ])
    lathe(sleeve, lining, 0, 0, 0, [
      [0.257, 0.77],
      [0.239, 0.876],
      [0.14, 0.876],
    ])
    ring(sleeve, old ? aged : gold, 0, 0.802, 0, 0.282, lady ? 0.015 : 0.009, true)
    oval(sleeve, gold, 0.2, 0.754, -0.22, 0.047)
    return hand
  }

  return { LeftHand: arm(1), RightHand: arm(-1) }
}
