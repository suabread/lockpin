import * as T from 'three'
import type { Mode } from '../core/types'
import { at, box, cyl, glow, gold, group, ink, line, mat, mesh, oval, pale, ring, solid } from './art'

const anchors = ['Head', 'LeftEye', 'RightEye', 'LeftHand', 'RightHand', 'Torso'] as const
export type Socket = Record<(typeof anchors)[number], T.Object3D>
export interface Bust {
  root: T.Object3D
  nodes: Socket
}

/** Local units are metres relative to the tabletop; face +Z. Preserve bind transforms. */
export async function loadBust(url: string): Promise<Bust> {
  const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js')
  const { scene: root } = await new GLTFLoader().loadAsync(url)
  const nodes = {} as Socket
  for (const key of anchors) {
    const node = root.getObjectByName(key)
    if (!node) throw new Error('Bust has no ' + key + ' anchor')
    nodes[key] = node
  }
  return { root, nodes }
}

export function silhouette(id: Mode['opponentId']): Bust {
  const lady = id === 'lady',
    old = id === 'old'
  const cloth = mat(lady ? 0x0a2725 : old ? 0x271b19 : 0x182030, 0.14, 0.55)
  const skin = mat(old ? 0x99735a : 0xb59b79, 0.18, 0.68)
  const hair = mat(old ? 0x645c52 : 0x100e12, 0.18, 0.45)
  const root = new T.Group()
  const Torso = group(root)
  const Head = group(Torso, 0, 3.52, 0)
  Head.rotation.x = 0.14
  const nodes = {} as Socket
  nodes.Head = Head
  nodes.Torso = Torso
  cyl(Torso, cloth, 0, 0.85, 0, 1.25, 2.5, 0.91).scale.z = 0.54
  oval(Torso, cloth, 0, 1.92, 0, 1.47, 0.56, 0.6)
  cyl(Torso, ink, 0, 2.47, 0, 0.43, 0.96, 0.32)
  cyl(Torso, cloth, 0, 2.5, 0, 0.54, 0.56, 0.67)
  ring(Torso, gold, 0, 2.77, 0, 0.67, 0.026, true)
  oval(Head, hair, 0, 0.14, -0.18, 0.69, 0.92, 0.62)
  if (lady) {
    oval(Head, hair, 0, 0.76, -0.23, 0.56, 0.51, 0.53)
    ring(Head, gold, 0, 0.76, -0.23, 0.53, 0.033, true)
    ring(Head, gold, 0, 0.07, -0.36, 0.93, 0.02)
    for (let i = -10; i <= 10; i++) {
      const ray = group(Head, 0, 0.07, -0.38)
      ray.rotation.z = i * 0.145
      cyl(ray, i % 2 ? pale : gold, 0, 0.93, 0, 0.044, i % 2 ? 0.26 : 0.51, 0, 5)
      if (i % 2 === 0) oval(ray, pale, 0, 1.19, 0, 0.025)
    }
  } else if (old) {
    oval(Head, hair, 0, -0.56, 0.19, 0.45, 0.56, 0.38)
  } else {
    cyl(Head, ink, 0, 0.92, 0, 0.69, 0.72, 0.76)
    cyl(Head, cloth, 0, 0.69, 0, 0.703, 0.23)
    cyl(Head, gold, 0, 0.59, 0, 0.71, 0.038)
    cyl(Head, ink, 0, 0.55, 0, 0.98, 0.084).scale.z = 0.91
  }
  // A tapered porcelain mask, with recessed black almond eyes.
  const geometry = new T.SphereGeometry(1, 32, 28)
  const pos = geometry.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i)
    pos.setX(i, pos.getX(i) * (0.59 + Math.min(y, 0) * 0.24))
    pos.setY(i, y * 0.84)
    pos.setZ(i, pos.getZ(i) * 0.55)
  }
  geometry.computeVertexNormals()
  mesh(Head, geometry, skin, 0, 0, 0.09)
  const black = solid(0x030405)
  for (const s of [-1, 1]) {
    const side = group(Head)
    side.scale.x = s
    const eye = group(side, 0.233, 0.023, 0.598)
    eye.rotation.y = 0.35
    eye.rotation.z = 0.18
    nodes[s < 0 ? 'RightEye' : 'LeftEye'] = eye
    oval(eye, black, 0, 0, 0, 0.159, 0.069, 0.035)
    oval(eye, solid(0xffd079), -0.014, 0, 0.037, 0.021, 0.032, 0.012)
    glow(eye, 0, 0, 0.038, 0xffad37, 0.14, 0.09, 0.34)
    line(side, ink, 0.024, [0.085, 0.12, 0.643], [0.24, 0.18, 0.593], [0.44, 0.18, 0.47])
    if (old) ring(eye, gold, 0, 0, 0.067, 0.203, 0.022)
    if (lady) {
      line(side, gold, 0.014, [0, 0.17, 0.644], [0.21, 0.33, 0.564], [0.48, 0.44, 0.35])
      line(side, gold, 0.01, [0.22, -0.07, 0.61], [0.24, -0.24, 0.55], [0.26, -0.34, 0.496])
      oval(side, gold, 0.26, -0.35, 0.49, 0.026, 0.051, 0.025)
      line(
        side,
        hair,
        0.104,
        [0, 0.78, 0.25],
        [0.42, 0.54, 0.37],
        [0.57, 0.22, 0.26],
        [0.62, -0.32, 0.03],
        [0.58, -0.81, 0.1],
      )
      ring(side, gold, 0.61, -0.36, 0.21, 0.106, 0.022)
      oval(side, pale, 0.61, -0.59, 0.21, 0.045, 0.149, 0.045)
    }
    const shoulder = group(Torso)
    shoulder.scale.x = s
    oval(shoulder, cloth, 1.13, 1.84, 0, 0.54, 0.56, 0.57)
    oval(shoulder, cloth, 1.37, 1.01, 0.05, 0.44, 1.14, 0.43).rotation.z = 0.18
    line(shoulder, gold, 0.028, [0.45, 2.69, 0.51], [0.94, 2.2, 0.47], [0.61, 1.82, 0.57], [0.08, 0.94, 0.63])
    for (let j = 0; j < 3; j++) {
      line(
        shoulder,
        j === 0 ? gold : pale,
        0.015,
        [0.3, 2.54 - j * 0.08, 0.53],
        [0.89, 1.95 - j * 0.12, 0.59],
        [1.55, 1.91 - j * 0.1, 0.4],
      )
    }
    line(shoulder, cloth, 0.306, [1.47, 0.38, 0.14], [1.68, 0.35, 0.95], [1.36, 0.27, 1.54])
    const hand = group(shoulder, 1.36, 0.24, 1.54)
    nodes[s < 0 ? 'RightHand' : 'LeftHand'] = hand
    oval(hand, ink, 0, 0, 0, 0.324, 0.179, 0.376)
    for (let i = 0; i < 4; i++) {
      const d = 0.15 * i - 0.2
      line(hand, ink, 0.074, [d, 0.01, 0.08], [d - 0.08, 0, 0.39], [d - 0.16, -0.13, 0.61 - Math.abs(d)])
    }
    ring(hand, gold, 0.05, 0.05, -0.28, 0.285, 0.031)
    box(shoulder, gold, 0.1, 1.39, 0.596, 0.08, 0.08, 0.04).rotation.z = 0.78
  }
  if (old) line(Head, gold, 0.015, [-0.06, 0.03, 0.73], [0, 0.076, 0.77], [0.06, 0.03, 0.73])
  cyl(Head, skin, 0, -0.105, 0.64, 0.069, 0.26, 0.009, 4)
  line(
    Head,
    mat(0x3a1311),
    0.021,
    [-0.134, lady ? -0.35 : -0.3, 0.564],
    [0, -0.35, 0.593],
    [0.134, lady ? -0.35 : -0.3, 0.564],
  )
  oval(Head, gold, 0, 0.27, 0.61, 0.052, 0.122, 0.031)
  ring(Torso, gold, 0, 2.38, 0.61, 0.16, 0.03)
  oval(Torso, mat(0x891710, 0.5, 0.17), 0, 2.38, 0.61, 0.12, 0.15, 0.066)
  for (const key of anchors) nodes[key].name = key
  return { root, nodes }
}
