/** Mulberry32. Stream state is one serializable uint32. */
export class Rng {
  constructor(public state: number) { this.state >>>= 0 }
  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0
    let z = this.state
    z = Math.imul(z ^ z >>> 15, z | 1)
    z ^= z + Math.imul(z ^ z >>> 7, z | 61)
    return ((z ^ z >>> 14) >>> 0) / 4294967296
  }
  int(n: number) {
    if (!Number.isSafeInteger(n) || n < 1) throw new RangeError('Invalid choice count')
    return Math.floor(this.next() * n)
  }
  pick<T>(items: readonly T[]): T { return items[this.int(items.length)] }
  shuffle<T>(items: readonly T[]): T[] {
    const copy = [...items]
    for (let i = copy.length - 1; i > 0; i--) {
      const j = this.int(i + 1)
      ;[copy[i], copy[j]] = [copy[j], copy[i]]
    }
    return copy
  }
}
