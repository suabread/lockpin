import * as T from 'three'
import { at, group, studio } from './art'
import { buildScale } from './scale'
import { furnish } from './room'
import { loadBust, silhouette, type Bust } from './bust'
import type { Observation, Mode, Side, Stake } from '../core/types'

// Batch the repeated chain links. The transforms are relative to the swinging pan.
function batchLinks(pan: T.Object3D) {
  const buckets = new Map<T.Material, T.Mesh[]>()
  for (const chain of pan.children) {
    if (chain.children.length < 20) continue
    for (const o of chain.children) {
      if (
        !(o instanceof T.Mesh) ||
        o.geometry.type !== 'TorusGeometry' ||
        o.geometry.parameters.radius !== 0.033
      )
        continue
      if (!buckets.has(o.material)) buckets.set(o.material, [])
      buckets.get(o.material)!.push(o)
    }
  }
  for (const [m, links] of buckets) {
    const inst = new T.InstancedMesh(links[0].geometry, m, links.length)
    links.forEach((o, i) => {
      o.parent!.updateMatrix()
      o.updateMatrix()
      inst.setMatrixAt(i, new T.Matrix4().multiplyMatrices(o.parent!.matrix, o.matrix))
      o.removeFromParent()
      if (i) o.geometry.dispose()
    })
    pan.add(inst)
  }
}

export function createScene(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false })
  const camera = new T.OrthographicCamera(-8, 8, 4.75, -4.75, 0.1, 60)
  const scene = new T.Scene()
  scene.environment = studio(renderer)
  scene.environmentIntensity = 0.78
  const room = furnish(scene)
  let opening = performance.now()
  const scale = buildScale(scene)
  scale.pans.forEach(batchLinks)
  const anchor = group(scene, 0, 0, -3.35)
  const busts = new Map<string, Bust>()
  let bust: Bust
  let headNeutral = new T.Euler(),
    handNeutral = new T.Vector3()
  function mount(next: Bust) {
    anchor.clear()
    bust = next
    anchor.add(bust.root)
    const { Head, LeftHand } = bust.nodes
    if (!Head.userData.rest) Head.userData.rest = Head.rotation.clone()
    if (!LeftHand.userData.rest) LeftHand.userData.rest = LeftHand.position.clone()
    headNeutral = Head.userData.rest
    handNeutral = LeftHand.userData.rest
  }
  function opponent(id: Mode['opponentId']) {
    opening = performance.now()
    if (!busts.has(id)) busts.set(id, silhouette(id))
    mount(busts.get(id)!)
  }
  opponent('lady')
  function resize() {
    const aspect = innerWidth / innerHeight
    const h = Math.max(9.5, 8.05 / aspect)
    camera.left = (-h * aspect) / 2
    camera.right = (h * aspect) / 2
    camera.top = h / 2
    camera.bottom = -h / 2
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65))
    renderer.setSize(innerWidth, innerHeight, false)
  }
  resize()
  addEventListener('resize', resize)
  let view: Observation | undefined
  const counts = [0, 0]
  let pulling = 0,
    snapped = 0,
    tilt = 0,
    dropped = 0,
    reacted = 0,
    loss: Stake | undefined
  const geo = new T.BufferGeometry()
  const dots = new Float32Array(3 * 68)
  geo.setAttribute('position', new T.BufferAttribute(dots, 3))
  const dust = at(
    scene,
    new T.Points(geo, new T.PointsMaterial({ color: 0xffe7b1, size: 0.028, transparent: true })),
    0,
    2.94,
    1,
  )
  dust.frustumCulled = false
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  function frame(now: number) {
    // Hold the final pre-impact image for 180 ms.
    if (pulling && !snapped && now - pulling >= 2000) return
    const t = now / 1000
    const elapsed = pulling ? (now - pulling) / 1000 : 0
    const hit = snapped ? (now - snapped) / 1000 : 0
    const drop = dropped ? (now - dropped) / 1000 : 100
    const react = reacted ? (now - reacted) / 1000 : 100
    const blind = view?.self.collateralLost.includes('SIGHT')
    const play = view?.plays.at(-1)
    const tremor = play?.cue.tremor ?? 0
    const strain = blind ? 0 : pulling ? 2 : tremor
    const push = reduced ? 0 : Math.min(1, Math.max(0, (elapsed - 0.15) * 1.2)) * Math.max(0, 1 - hit)
    const shake = !reduced && snapped && tilt ? 0.11 * Math.exp(-hit * 7) * Math.sin(100 * t) : 0
    camera.zoom = 1 + push * 0.065
    camera.position.set(shake, 6.25 + push * 0.35, 20)
    camera.lookAt(shake, 1.75 + push * 0.35, 0)
    camera.updateProjectionMatrix()
    room.light(t, reduced ? 1 : (now - opening) / 1000)
    const { Head, LeftHand } = bust.nodes
    Head.rotation.copy(headNeutral)
    Head.rotation.y += 0.044 * Math.sin(t * 0.71)
    Head.rotation.x +=
      0.016 * Math.sin(t * 1.36) +
      (loss === 'SELF' ? 0.35 : 0.11) * Math.sin(Math.min(1, react / 1.8) * Math.PI)
    Head.rotation.z += react < 2 ? (loss === 'HEARING' ? -0.2 : 0.074) * Math.sin((react * Math.PI) / 2) : 0
    const reach = !blind && play?.actor === 'ai' && drop < 0.8 ? Math.sin((drop * Math.PI) / 0.8) : 0
    const gesture = react < 2 ? Math.sin((react * Math.PI) / 2) : 0
    const persona = view?.mode.opponentId
    if (persona && bust === busts.get(persona)) {
      if (!reduced) {
        // A glance at the pin, then back to the player. No private game state drives the pose.
        Head.rotation.x += push * 0.099 + 0.058 * reach
        Head.rotation.z += 0.009 * Math.sin(0.94 * t) + (persona === 'gentleman' ? 0.038 * reach : 0)
        bust.nodes.Torso.position.y = 0.012 * Math.sin(t * 1.36)
      }
      const cycle = t % (persona === 'lady' ? 6.7 : persona === 'old' ? 5.8 : 4.45)
      const blink = reduced ? 1 : T.MathUtils.smoothstep(Math.abs(cycle - 1.8), 0, 0.115)
      const close =
        persona === 'lady' && loss === 'SIGHT' ? T.MathUtils.smoothstep(Math.abs(react - 1.2), 0.1, 0.24) : 1
      bust.nodes.LeftEye.scale.y = Math.max(0.05, Math.min(blink, close))
      bust.nodes.RightEye.scale.y = Math.max(0.05, blink)
    }
    if (persona === 'old') Head.rotation.x -= gesture * 0.15
    if (persona === 'gentleman') Head.rotation.y += gesture * 0.31
    LeftHand.position.copy(handNeutral)
    LeftHand.position.y +=
      reach * 0.58 +
      gesture * (loss === 'SIGHT' && persona === 'gentleman' ? 2.98 : loss === 'CONTROL' ? 0.2 : 0.55)
    LeftHand.position.x += reach * 0.25 - gesture * 0.82
    LeftHand.position.z += reach * 0.65 - gesture * 0.84
    scale.pin.position.z = 0.27 + Math.min(1, Math.max(0, elapsed - 0.5)) * 1.64
    scale.pin.position.y = 1.47 - Math.min(1, Math.max(0, elapsed - 1.1)) * 1.22
    scale.spark.material.opacity = 0.6 + 0.32 * Math.sin(t * 2)
    const jitter = Math.sin(43 * t) * Math.cos(14 * t)
    scale.needle.rotation.z = snapped ? -tilt * 6 : -strain * 0.41 + jitter * strain * 0.085
    const angle = snapped
      ? tilt
        ? tilt * (1 - Math.exp(-hit * 7) * Math.cos(hit * 16))
        : 0.072 * Math.sin(hit * 12) * Math.exp(-hit * 3)
      : strain * 0.004 * jitter
    scale.beam.rotation.z = angle
    scale.pans.forEach((pan, i) => {
      pan.rotation.z = -angle
      const active = (play?.actor === 'ai') === !!i
      pan.position.y = -0.22 - (active ? 0.17 * Math.sin(drop * 14) * Math.exp(-drop * 5) : 0)
      const count = counts[i]
      const token = scale.tokens[i * 4 + count - 1]
      if (count && token)
        token.position.y = -1.88 + (active && !reduced && drop < 0.36 ? 0.45 * (1 - (drop / 0.36) ** 2) : 0)
    })
    const age = snapped ? hit : drop
    dust.visible = !blind && age < 1.36 && (snapped ? !!tilt : !!play?.cue.dust)
    if (dust.visible) {
      const amount = snapped ? 2.4 : 1.1
      dust.material.opacity = Math.min(1, 1.36 - age)
      for (let i = 0; i < 68; i++) {
        dots[i * 3] = Math.sin(34 * i) * age * amount
        dots[i * 3 + 1] = age * (Math.cos(17 * i) * amount - 1.4 * age)
      }
      geo.attributes.position.needsUpdate = true
    }
    renderer.render(scene, camera)
  }
  renderer.setAnimationLoop(frame)
  return {
    opponent,
    async importBust(url: string) {
      mount(await loadBust(url))
    },
    sync(v: Observation, drop = false) {
      view = v
      counts[0] = v.plays.filter((p) => p.actor === 'player').length
      counts[1] = v.plays.length - counts[0]
      if (drop) dropped = performance.now()
      scale.sync(v.plays.map((p) => p.actor))
      room.sync(v.self.collateralIntact.length, (v.mode.fiveStakeMode ? 5 : 4) - v.rivalLost.length)
    },
    react(stake: Stake) {
      reacted = performance.now()
      loss = stake
    },
    vacuum() {
      pulling = performance.now()
    },
    snap(loser: Side | null, overload: boolean) {
      snapped = performance.now()
      tilt = overload ? (loser === 'player' ? 0.178 : -0.178) : 0
    },
    reset() {
      pulling = snapped = tilt = dropped = reacted = 0
      loss = undefined
    },
  }
}
