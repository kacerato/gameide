// Orthogonal paths on the same 12-unit grid as the bitmap icons.
const corner = 'M0 0h3v3H0zM9 0h3v3H9zM9 9h3v3H9zM0 9h3v3H0z';
const frame = 'M1 1h10v1H1zM1 10h10v1H1zM1 2h1v8H1zM10 2h1v8h-1z';
const plus = 'M5 3h2v6H5zM3 5h6v2H3z';
const dot = 'M4 2h4v1h2v2h1v3h-1v1H8v1H4V9H2V8H1V5h1V3h2z';
const clock = 'M5 3h1v3h3v1H5z';
const grid = 'M1 1h10v1H1zm0 4h10v1H1zm0 5h10v1H1zM1 1h1v10H1zm4 0h1v10H5zm5 0h1v10h-1z';
const hBars = 'M3 2h8v2H3zM3 5h5v2H3zM3 8h7v2H3z';
const vBars = 'M2 3h2v8H2zM5 3h2v5H5zM8 3h2v7H8z';
export const tiles: Record<string,string> = {
  'arrow-left': 'M4 1h2v2H4zM2 3h2v2H2zM0 5h12v2H0zM2 7h2v2H2zM4 9h2v2H4z',
  'arrow-right': 'M6 1h2v2H6zM8 3h2v2H8zM0 5h12v2H0zM8 7h2v2H8zM6 9h2v2H6z',
  'arrow-up': 'M5 0h2v12H5zM3 2h2v2H3zM1 4h2v2H1zM7 2h2v2H7zM9 4h2v2H9z',
  'arrow-down': 'M5 0h2v12H5zM3 8h2v2H3zM1 6h2v2H1zM7 8h2v2H7zM9 6h2v2H9z',
  enter:'M10 1h2v7H0V6h10zM2 4h2v2H2zM4 2h2v2H4zM2 8h2v2H2zM4 10h2v2H4z',
  command:'M1 1h4v3h2V1h4v4H8v2h3v4H7V8H5v3H1V7h3V5H1zM2 2v2h2V2zM8 2v2h2V2zM2 8v2h2V8zM8 8v2h2V8zM5 5h2v2H5z',
  autocomplete:'M0 1h2v1h2v1h2v2H4v1H2v1H0V5h2V3H0zM0 9h7v2H0zM8 1h2v5H8zM7 3h4v1H7zM9 8h2v2H9z',
  comment:'M1 1h10v1h1v7h-1v1H5v1H3v1H2v-2H1V9H0V2h1zM2 3v5h8V3z',
  refactor:'M0 2h4v2H0zM0 8h4v2H0zM8 2h4v2H8zM8 8h4v2H8zM4 4h4v4H4zM9 1h2v4H9zM9 7h2v4H9z',
  'find-replace':'M1 1h6v1H1zM0 2h1v5H0zM7 2h1v5H7zM1 7h6v1H1zM7 7h2v2H7zM9 9h2v2H9zM2 4h4v1H2zM3 3h2v3H3zM0 10h6v1H0z',
  breakpoint:dot,
  'breakpoint-conditional':'M5 0h2v2h2v2h2v1h1v2h-1v1H9v2H7v2H5v-2H3V8H1V7H0V5h1V4h2V2h2zM5 3v4h2V3zM5 8v1h2V8z',
  logpoint:'M1 1h10v9H7v2H5v-2H1zM3 3v1h6V3zM3 6v1h4V6z',
  community:'M4 1h4v4H4zM0 3h3v3H0zM9 3h3v3H9zM4 6h4v1h1v4H3V7h1zM0 7h2v3H0zM10 7h2v3h-2z',
  problems:'M0 0h5v5H0zM7 1h5v2H7zM7 8h5v2H7zM2 6h1v1h1v2h1v2H0V9h1V7h1z',
  profiler:'M0 6h2V4h1V2h2v4h1v3h1V6h1V4h2v2h2v1H9V6H8v4H5V7H4V4H3v3H0z',
  select:'M1 0h1v1h2v1h1v1h2v1h1v1h2v1H7v2h1v2h1v2H7v-1H6V9H5V7H4v1H3v1H2v1H1z',
  selection:corner + 'M5 1h2v1H5zm0 9h2v1H5zM1 5h1v2H1zm9 0h1v2h-1z',
  'collider-rect':frame+corner,
  'collider-circle':'M4 0h4v2H4zM2 2h2v1H2zM8 2h2v1H8zM1 3h1v6H1zM10 3h1v6h-1zM2 9h2v1H2zM8 9h2v1H8zM4 10h4v2H4z'+plus,
  'collider-polygon':'M4 0h3v3H4zM3 3h1v2H3zM2 5h1v3H2zM0 8h3v3H0zM3 9h6v1H3zM9 8h3v3H9zM9 6h1v2H9zM8 4h1v2H8zM7 2h1v2H7z',
  'rotate-obj':'M2 1h6v1H2zM1 2h1v2H1zM0 4h1v4H0zM1 8h1v2H1zM2 10h3v1H2zM8 2h2v2H8zM6 4h5V0h1v5H6zM6 7h5v5H6z',
  'scale-obj':frame+corner+'M4 4h4v4H4z',
  grid,
  'align-left':hBars+'M0 0h1v12H0z',
  'align-right':'M11 0h1v12h-1zM1 2h8v2H1zM4 5h5v2H4zM2 8h7v2H2z',
  'align-center-h':'M5 0h1v12H5zM1 2h9v2H1zM3 5h5v2H3zM2 8h7v2H2z',
  'align-top':vBars+'M0 0h12v1H0z',
  'align-bottom':'M0 11h12v1H0zM2 1h2v8H2zM5 4h2v5H5zM8 2h2v7H8z',
  'align-middle-v':'M0 5h12v1H0zM2 1h2v9H2zM5 3h2v5H5zM8 2h2v7H8z',
  'distribute-h':'M0 0h1v12H0zM11 0h1v12h-1zM3 3h2v6H3zM7 3h2v6H7z',
  'distribute-v':'M0 0h12v1H0zM0 11h12v1H0zM3 3h6v2H3zM3 7h6v2H3z',
  'frame-add':frame+plus,
  'frame-duplicate':'M0 0h8v1H1v7H0zM3 3h9v9H3zM4 4v7h7V4zM7 5h1v5H7zM5 7h5v1H5z',
  pingpong:'M0 2h12v2H0zm8-2h2v6H8zM0 8h12v2H0zM2 6h2v6H2z',
  'slice-grid':grid + corner,
  'pack-atlas':frame + 'M3 3h3v6H3zM7 3h2v2H7zM7 6h2v3H7z',
  waveform:'M0 5h1v2H0zM2 3h1v6H2zM4 0h1v12H4zM6 4h1v4H6zM8 2h1v8H8zM10 4h1v4h-1z',
  fade:'M0 1h2v10H0zM3 2h2v8H3zM6 3h2v6H6zM9 5h2v2H9z',
  normalize:'M0 0h12v1H0zM0 11h12v1H0zM1 5h2v2H1zM4 2h2v8H4zM7 4h2v4H7zM10 5h1v2h-1z',
  'sfx-jump':'M0 9h3v2H0zM2 6h2v3H2zM3 3h2v3H3zM5 1h4v2H5zM9 3h2v3H9zM7 6h5v1h-1v1H9V7H7z',
  'sfx-coin':'M4 0h4v1h2v2h1v6h-1v2H8v1H4v-1H2V9H1V3h1V1h2zM4 2v8h4V2zM5 3h2v6H5z',
  history:'M3 1h6v1H3zM2 2h2v2H2zM0 1h1v3h3v1H0zM9 2h2v2H9zM11 4h1v4h-1zM9 8h2v2H9zM3 10h6v1H3zM1 8h2v2H1z'+clock,
  diff:'M0 2h5v2H0zM7 8h5v2H7zM9 6h1v6H9zM1 5h3v2H1zM8 3h3v2H8z',
  conflict:'M0 1h2v3H0zM10 1h2v3h-2zM2 4h2v2H2zM8 4h2v2H8zM4 6h4v2H4zM5 8h2v3H5zM5 0h2v3H5zM5 4h2v1H5z',
  android:'M2 1h1v2H2zM9 1h1v2H9zM3 3h6v1h1v1h1v2H1V5h1V4h1zM3 5v1h1V5zM8 5v1h1V5zM1 8h10v2H9v2H7v-2H5v2H3v-2H1z',
  apple:'M7 0h2v2H7v1H6V1h1zM2 3h3v1h2V3h3v1h1v1H9v3h2v2h-1v1H9v1H7v-1H5v1H3v-1H2V9H1V5h1z',
  windows:'M0 2h5v3H0zM6 1h3V0h3v5H6zM0 6h5v4H0zM6 6h6v6H9v-1H6z',
  linux:'M4 0h4v1h1v4h1v2h1v3h1v2H8v-1H4v1H0v-2h1V7h1V5h1V1h1zM4 2v2h1V2zM7 2v2h1V2zM4 6v4h4V6zM5 4v1h2V4z',
  zip:frame+'M4 2h2v1H4zM6 3h2v1H6zM4 4h2v1H4zM6 5h2v1H6zM4 6h3v3H4z',
  sign:'M0 10h12v1H0zM1 8h2V4h1V2h2v5h2V5h1v2h2v1H5V4H4v5H1z',
  server:'M0 1h12v4H0zM2 2v2h2V2zM6 3v1h4V3zM0 7h12v4H0zM2 8v2h2V8zM6 9v1h4V9z',
  artifact:'M1 0h10v3H1zM2 4h8v7H2zM4 5v1h4V5z',
  heart:'M2 2h3v1h2V2h3v1h2v4h-2v1H9v1H8v1H7v1H5v-1H4V9H3V8H2V7H0V3h2z',
};

export const aliases: Record<string,string> = {
  'folder-open':'folderopen', 'file-lua':'moon','file-cs':'hash','file-json':'braces','file-image':'image',
  'file-audio':'sound','file-font':'font','file-shader':'prism','file-scene':'scene','file-tilemap':'tilemap',
  'file-particles':'particles','file-anim':'anim','file-atlas':'atlas',watch:'eye','eye-off':'eyeoff',snap:'magnet',
  'object-rect':'rect','object-circle':'circle','object-text':'font','object-empty':'empty','object-sound':'sound',
  'pencil-px':'pencil',eyedropper:'picker','rect-tool':'rect','ellipse-tool':'circle','mirror-x':'mirrorx',
  'mirror-y':'mirrory','onion-skin':'onion','zoom-in':'zoomin','zoom-out':'zoomout',trim:'scissors',
  'sfx-explosion':'burst',pull:'download',push:'upload',fetch:'restart',web:'globe'
};

