import { registerPixelIcon } from '../../ui/pixel-icons';

/** Pixel icons 12×12 das plataformas de build. */
export function registerBuildIcons(): void {
  registerPixelIcon('monitor', [
    '............',
    '.##########.',
    '.#........#.',
    '.#........#.',
    '.#........#.',
    '.#........#.',
    '.##########.',
    '.....##.....',
    '....####....',
    '...######...',
    '............',
    '............',
  ]);
  registerPixelIcon('globe', [
    '............',
    '....####....',
    '..##.##.##..',
    '.#..#..#..#.',
    '.#..#..#..#.',
    '.##########.',
    '.#..#..#..#.',
    '.#..#..#..#.',
    '..##.##.##..',
    '....####....',
    '............',
    '............',
  ]);
}

/** nome do pixel icon por plataforma do BuildTarget */
export const PLATFORM_ICON: Record<string, string> = {
  android: 'android', ios: 'apple', windows: 'windows', linux: 'linux', macos: 'apple', web: 'web', any: 'artifact',
};
