import * as T from 'three'
import type { Mode } from '../core/types'
import { group, lathe, mat } from './art'
import { portrait } from './portrait'
import { hairStyle } from './hair'
import { dress } from './wardrobe'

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
  const root = new T.Group()
  const Torso = group(root)
  const Head = group(Torso, 0, id === 'old' ? 3.67 : 3.62, 0)
  Head.rotation.set(
    -0.163,
    id === 'gentleman' ? -0.069 : 0.045,
    id === 'lady' ? -0.035 : id === 'gentleman' ? 0.057 : 0,
  )
  const neck = mat(id === 'lady' ? 0x98604b : 0x895545)
  const width = id === 'lady' ? 0.276 : 0.343
  lathe(Torso, neck, 0, 0, -0.06, [
    [width + 0.14, 2.4],
    [width + 0.04, 2.69],
    [width, 2.85],
    [width + 0.045, 3.02],
    [0.386, 3.26],
  ])
  const nodes: Socket = { Head, Torso, ...dress(Torso, id), ...portrait(Head, id) }
  hairStyle(Head, id)
  for (const key of anchors) nodes[key].name = key
  return { root, nodes }
}
