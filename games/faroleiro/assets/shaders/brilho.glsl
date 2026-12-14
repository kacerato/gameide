// Faroleiro — brilho dos feixes de luz (bloom em três anéis).
// O jogo desenha os feixes num canvas próprio e passa esse canvas por este shader com blend "add".
// Editado e testado no editor de shaders da GameIDE (preview WebGL com uniforms).
extern vec2 texel;     // 1 / tamanho do canvas de luz
extern number forca;   // intensidade do halo (0..2)
extern number tempo;   // segundos, para a cintilação

vec4 effect(vec4 color, Image tex, vec2 uv, vec2 sc) {
  vec4 base = Texel(tex, uv);
  vec4 halo = vec4(0.0);
  for (int i = 0; i < 12; i++) {
    float a = float(i) * 0.5235988 + 0.26;
    vec2 d = vec2(cos(a), sin(a)) * texel;
    halo += Texel(tex, uv + d * 1.5) * 0.50;
    halo += Texel(tex, uv + d * 3.5) * 0.32;
    halo += Texel(tex, uv + d * 7.0) * 0.18;
  }
  halo /= 12.0;
  // cintilação lenta, como chama de lampião
  float pulso = 0.92 + 0.08 * sin(tempo * 2.7 + uv.x * 9.0) * sin(tempo * 1.3 + uv.y * 7.0);
  vec3 cor = base.rgb + halo.rgb * forca * 2.4 * pulso;
  float alfa = clamp(max(base.a, halo.a * forca * 1.6), 0.0, 1.0);
  return vec4(cor, alfa) * color;
}
