const paths = {
  SIGHT:
    'M2 12Q12 -2 22 12Q12 26 2 12Z M16 12a4 4 0 1 1-8 0a4 4 0 1 1 8 0 M12 12h.1 M12 2v2 M5 4l1 1 M19 4l-1 1',
  HEARING:
    'M5 10Q4 2 12 2Q20 2 19 10C19 14 14 15 13 19Q10 25 6 20 M8 10Q8 5 13 6Q18 7 15 12L12 15 M8 12Q12 11 11 15',
  CONTROL:
    'M7 21L3 12Q3 9 5 11L8 14V5a1.5 1.5 0 0 1 3 0v6V3a1.5 1.5 0 0 1 3 0v8V5a1.5 1.5 0 0 1 3 0v7V8a1.5 1.5 0 0 1 3 0v8l-3 5Z',
  MEMORY:
    'M12 5C11 0 5 2 6 6Q1 6 3 12Q0 16 5 18Q6 24 12 20Q18 24 19 18Q24 16 21 12Q23 6 18 6C19 2 13 0 12 5V20 M6 6Q6 9 9 9 M18 6Q18 9 15 9 M5 18Q5 14 8 14 M19 18Q19 14 16 14',
  SELF: 'M12 21C7 16 2 13 2 8C2 2 9 1 12 7C15 1 22 2 22 8C22 13 17 16 12 21Z M6 8Q6 6 8 6',
  book: 'M12 6Q6 2 2 4V19Q7 17 12 21Q17 17 22 19V4Q18 2 12 6V21 M5 8l4 1 M5 12l4 1 M19 8l-4 1 M19 12l-4 1',
  sound: 'M2 9H6L12 4V20L6 15H2Z M16 8Q20 12 16 16 M19 5Q25 12 19 19',
  mute: 'M2 9H6L12 4V20L6 15H2Z M16 9l6 6 M22 9l-6 6',
  sliders:
    'M2 6H6 M10 6H22 M2 12H14 M18 12H22 M2 18H8 M12 18H22 M6 6a2 2 0 1 0 4 0a2 2 0 1 0-4 0 M14 12a2 2 0 1 0 4 0a2 2 0 1 0-4 0 M8 18a2 2 0 1 0 4 0a2 2 0 1 0-4 0',
  weight: 'M6 8H18L22 21H2Z M9 5a3 3 0 1 0 6 0a3 3 0 1 0-6 0 M9 14.5h6 M12 11.5v6',
  pin: 'M13 7a4.5 4.5 0 1 1 9 0a4.5 4.5 0 1 1-9 0 M13 9L3 19L2 22L5 21L15 11 M10 9L15 14',
  scale:
    'M12 1V21 M7 22H17 M9 20H15 M3 6L12 4L21 6 M5 6L1 15H9L5 6 M19 6L15 15H23L19 6 M1 15Q5 21 9 15 M15 15Q19 21 23 15',
  gem: 'M12 1L21 12L12 23L3 12Z M12 6L16 12L12 18L8 12Z M3 12H8 M21 12H16 M12 1V6 M12 23V18',
  clock: 'M12 2a10 10 0 1 0 .01 0 M12 6V13L16 15',
  lock: 'M5 11H19V21H5Z M8 11V7a4 4 0 1 1 8 0V11 M12 15V17',
  close: 'M5 5L19 19 M5 19L19 5',
  swap: 'M3 8H21L16 3 M21 16H3L8 21',
  star: 'M12 1L15 9L23 12L15 15L12 23L9 15L1 12L9 9Z',
}
export function icon(name: keyof typeof paths) {
  return (
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    paths[name] +
    '"/></svg>'
  )
}
export const symbols = {
  REL_01: 'CONTROL',
  REL_02: 'weight',
  REL_03: 'HEARING',
  REL_04: 'SIGHT',
  REL_05: 'scale',
  REL_06: 'sound',
  REL_07: 'pin',
  REL_08: 'star',
  REL_09: 'book',
  REL_10: 'swap',
} as const
export function weight(grams: number, id: number) {
  return `<svg class="token" viewBox="0 0 98 90" aria-hidden="true">
    <defs><linearGradient id="metal${id}">
    <stop stop-color="#4e2b14"/><stop offset=".08" stop-color="#a0652b"/><stop offset=".19" stop-color="#fcd891"/>
    <stop offset=".31" stop-color="#b37b39"/><stop offset=".58" stop-color="#925b24"/><stop offset=".77" stop-color="#593117"/>
    <stop offset=".93" stop-color="#9c692f"/><stop offset="1" stop-color="#301609"/>
    </linearGradient>
    <linearGradient id="lip${id}" x2="0" y2="1"><stop stop-color="#fae7ae"/><stop offset="1" stop-color="#90642f"/></linearGradient></defs>
    <g fill="url(#metal${id})" stroke="#3b210f" stroke-width="1.3">
      <path d="M12 64 L9 71 V78 C12 91 86 91 89 78 V71 L86 64Z"/>
      <path d="M19 30 L11 69 C13 82 85 82 87 69 L79 30Z"/>
      <ellipse cx="49" cy="29" rx="30" ry="7" fill="url(#lip${id})"/>
      <path d="M38 15 L35 27 Q49 34 63 27 L60 15Z"/>
      <path d="M34 9 V17 Q49 24 64 17 V9Z"/>
      <ellipse cx="49" cy="9" rx="15" ry="4" fill="url(#lip${id})"/>
    </g>
    <path d="M18 35 Q49 45 80 35 M13 66 Q49 79 85 66 M10 75 Q49 88 88 75" fill="none" stroke="#edbd72" stroke-width="1.25"/>
    <text x="49" y="64" text-anchor="middle" fill="#251508" stroke="#fac878" stroke-width=".7" paint-order="stroke" font-size="27" font-family="Georgia,serif" font-weight="bold">${grams}<tspan font-size="17">g</tspan></text>
  </svg>`
}
