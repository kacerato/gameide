import path from 'node:path';
export const ROOT = path.resolve(import.meta.dirname, '..', '..');
const M = path.join(ROOT, 'build', 'musica');
export const SFX = {
  tap: path.join(M, 'ui_tap.wav'), whoosh: path.join(M, 'ui_whoosh.wav'), pop: path.join(M, 'ui_pop.wav'),
  success: path.join(M, 'ui_success.wav'), sting: path.join(M, 'logo_sting.wav'), type: path.join(M, 'ui_type.wav'),
};
export const MUSIC = { trailer: path.join(M, 'trilha_trailer.wav'), longa: path.join(M, 'trilha_longa.wav'), tutorial: path.join(M, 'trilha_tutorial.wav') };
export const ACC = { love: '#ea5fa0', solar: '#ff9a3c', mono: '#ff6a3d', brand: '#5ef2be', amber: '#ffbb62' };
