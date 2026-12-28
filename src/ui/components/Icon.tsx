// Un'unica griglia da 24, tratto da 2 e terminali netti, come i pittogrammi di stazione.
const PATHS = {
  close: 'M5 5l14 14M19 5L5 19',
  undo: 'M4 9h11a5 5 0 0 1 0 10H8M8 5L4 9l4 4',
  back: 'M20 12H5M11 6l-6 6 6 6',
  next: 'M4 12h15M13 6l6 6-6 6',
  check: 'M4 12.5l5.5 5.5L20 7',
  lock: 'M6 11h12v9H6zM8.5 11V7.5a3.5 3.5 0 0 1 7 0V11',
  settings: 'M4 7h9M19 7h1M4 17h1M11 17h9M13 4h6v6h-6zM5 14h6v6H5z',
  speaker: 'M4 9.5v5h4l5 4.5v-14l-5 4.5zM17 9a4.5 4.5 0 0 1 0 6',
  playing: 'M5 10v4M10 6v12M15 8v8M20 10v4',
  mic: 'M9 4h6v9H9zM5 11v1.5a7 7 0 0 0 14 0V11M12 19.5V22',
  strokes: 'M4 20l3.5-1L19 7.5 16.5 5 5 16.5zM13 20h7',
  search: 'M4 10.5a6.5 6.5 0 1 0 13 0 6.5 6.5 0 1 0-13 0M15.5 15.5L21 21',
} as const

export type IconName = keyof typeof PATHS

export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" data-icon={name}>
      <path d={PATHS[name]} />
    </svg>
  )
}
