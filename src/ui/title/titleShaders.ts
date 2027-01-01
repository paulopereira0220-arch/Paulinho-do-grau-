// Desenho da tela de início. Medidas em "unidades de cena": a tela sempre tem 800 de altura.
// O castelo fica preso ao lado direito e o Paulinho, ao esquerdo; assim cabe em qualquer celular.

export const SCREEN_VERTEX = `#version 300 es
in vec2 aPoint;
out vec2 vUv;
void main() {
  vUv = vec2(aPoint.x, -aPoint.y) * 0.5 + 0.5;
  gl_Position = vec4(aPoint, 0.0, 1.0);
}`;

export const SCENE_FRAGMENT = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 color;
uniform vec2 uView;
uniform vec3 uHero; // lugar na tela, tamanho e quanto os pés descem
uniform float uTime;
uniform float uIntro;
uniform float uMist;
uniform sampler2D tSky, tCastle, tFront, tHero, tLightning, tSway, tNoise;

const vec2 SCENE = vec2(1920.0, 800.0);
const vec2 HERO = vec2(1672.0, 874.0);
const float BODY = 930.0;
const vec2 SUN = vec2(1500.0, 215.0);

float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
vec3 screenOn(vec3 base, vec3 light) { return 1.0 - (1.0 - base) * (1.0 - clamp(light, 0.0, 1.0)); }

void main() {
  float t = uTime;
  vec2 q = vUv * uView;
  // A câmera respira devagar; na abertura ela se afasta.
  vec2 cam = vec2(sin(t * 0.13), sin(t * 0.097) * 0.5);
  float open = 1.0 - uIntro;
  vec2 focus = uView * vec2(0.6, 0.45);
  vec2 far = (q - focus) / (1.03 + open * 0.05) + focus + cam * 5.0;
  vec2 scene = vec2(far.x + SCENE.x - uView.x, far.y);
  vec2 uv = scene / SCENE;

  // Nuvens: duas cópias que escorrem e se revezam, sem emenda.
  vec2 curl = texture(tNoise, uv * vec2(1.6, 0.9) + t * 0.003).rg - 0.5;
  vec2 flow = vec2(-0.035, 0.004) + curl * vec2(0.05, 0.045);
  float a = fract(t / 30.0), b = fract(t / 30.0 + 0.5);
  vec3 col = mix(texture(tSky, uv + flow * (a - 0.5)).rgb, texture(tSky, uv + flow * (b - 0.5)).rgb, abs(2.0 * a - 1.0));
  col = pow(col, vec3(1.12)) * 0.96;

  // Raios de sol.
  vec2 ds = scene - SUN;
  float dist = length(ds), angle = atan(ds.y, ds.x) / 6.28318; // uma volta inteira = 1, sem emenda
  float rays = texture(tNoise, vec2(angle * 6.0, t * 0.011)).g * texture(tNoise, vec2(angle * 11.0 + 0.3, -t * 0.014)).b;
  rays = smoothstep(0.16, 0.62, rays) * exp(-dist / 430.0) * smoothstep(10.0, 170.0, dist);
  float pulse = 0.9 + 0.1 * sin(t * 0.6);
  vec3 gold = vec3(1.0, 0.74, 0.42);
  col = screenOn(col, gold * (rays * 0.55 + exp(-dist / 90.0) * 0.5) * pulse);

  // Castelo, com as velas tremendo nas janelas.
  vec4 castle = texture(tCastle, uv);
  float candle = smoothstep(0.22, 0.5, castle.r - castle.b) * step(330.0, scene.y);
  float flicker = texture(tNoise, floor(scene / 14.0) * 0.137 + t * 0.21).r;
  castle.rgb *= 1.0 + candle * (flicker - 0.35) * 1.3;
  col = col * (1.0 - castle.a) + castle.rgb;
  col = screenOn(col, gold * (rays * 0.28 + exp(-dist / 210.0) * 0.22) * pulse);

  // Névoa no vale.
  float mist = texture(tNoise, scene / vec2(1150.0, 420.0) + vec2(t * 0.011, 0.0)).r;
  mist *= 0.5 + texture(tNoise, scene / vec2(620.0, 250.0) + vec2(-t * 0.017, t * 0.004)).g;
  vec3 mistColor = mix(vec3(0.27, 0.29, 0.36), vec3(0.62, 0.47, 0.32), exp(-abs(scene.x - SUN.x) / 420.0) * 0.8);
  col = mix(col, mistColor, clamp(smoothstep(0.18, 0.75, mist) * smoothstep(440.0, 720.0, scene.y) * 0.85, 0.0, 1.0));

  vec2 near = (q - focus) / (1.03 + open * 0.07) + focus + cam * 9.0;
  vec4 front = texture(tFront, vec2((near.x + SCENE.x - uView.x) / SCENE.x, (near.y - 540.0) / 260.0)) * step(541.0, near.y);
  col = col * (1.0 - front.a) + front.rgb;

  // Paulinho: cada parte solta obedece ao vento.
  vec2 h = (q - vec2(uView.x * uHero.x, 800.0)) / (uHero.y * (1.0 + open * 0.09)) + vec2(BODY, HERO.y - uHero.z) - cam * 13.0;
  vec3 sway = texture(tSway, h / HERO).rgb;
  float gust = 0.75 + 0.5 * texture(tNoise, vec2(t * 0.035, 0.2)).r;
  float wave = h.x * 0.0115 - t * 3.0;
  vec2 move = vec2(0.0);
  move.y += sway.r * (sin(wave) * 17.0 + sin(wave * 1.9 + h.y * 0.012) * 7.0) * gust;
  move.x += sway.r * cos(wave * 0.8 + h.y * 0.01) * 9.0 * gust;
  move.x += sway.g * sin(t * 2.4 + h.y * 0.045) * 2.6 * gust;
  move.x += sway.b * (sin(t * 2.2 + h.y * 0.016 + h.x * 0.007) * 8.0 - 3.0) * gust;
  move.y += smoothstep(560.0, 180.0, h.y) * sin(t * 1.6) * 2.0;
  vec2 hv = (h + move) / HERO;
  float inside = step(0.0, hv.x) * step(hv.x, 1.0) * step(0.0, hv.y) * step(hv.y, 1.0);
  vec4 hero = texture(tHero, hv) * inside;
  float behind = texture(tHero, hv + vec2(5.0, -3.0) / HERO).a * inside;
  hero.rgb *= 0.98 + sway.r * sin(wave + 0.9) * 0.22;
  hero.rgb += gold * max(0.0, hero.a - behind) * 0.55 * pulse;

  // Raios da espada: tremem de lugar várias vezes por segundo e às vezes estouram.
  float beat = floor(t * 15.0);
  vec2 jump = (texture(tNoise, h * 0.0035 + beat * 0.371).rg - 0.5) * 16.0;
  float surge = 0.75 + 0.35 * hash(vec2(beat, 3.0)) + step(0.93, hash(vec2(floor(t * 5.0), 7.0))) * 0.7;
  vec3 bolt = texture(tLightning, (h + jump) / HERO).rgb * inside * surge;
  hero.rgb += vec3(0.42, 0.20, 0.85) * hero.a * exp(-length(h - vec2(560.0, 520.0)) / 190.0) * 0.45 * surge;
  col = col * (1.0 - hero.a) + hero.rgb;
  col = screenOn(col, bolt * 1.25);

  // Névoa rasteira na frente das botas.
  float low = texture(tNoise, q / vec2(760.0, 300.0) + vec2(t * 0.02, -t * 0.003)).b * texture(tNoise, q / vec2(430.0, 210.0) + vec2(-t * 0.026, 0.0)).r;
  col = mix(col, vec3(0.20, 0.19, 0.25), smoothstep(0.1, 0.5, low) * smoothstep(630.0, 800.0, q.y) * 0.75);

  // Sombra atrás do menu e nas bordas, para o texto ficar nítido.
  float column = exp(-pow((q.x - uView.x * 0.5) / 270.0, 2.0));
  col *= 1.0 - column * (0.34 + 0.34 * smoothstep(250.0, 480.0, q.y));
  col *= 1.0 - 0.55 * smoothstep(0.45, 1.05, length((vUv - vec2(0.55, 0.45)) * vec2(1.05, 1.1)));
  col *= 1.0 - 0.45 * smoothstep(690.0, 800.0, q.y);

  // Escolha de mundo: fumaça marrom por cima de tudo.
  float smoke = texture(tNoise, q / vec2(1500.0, 900.0) + vec2(t * 0.006, -t * 0.008)).r;
  smoke *= 0.4 + texture(tNoise, q / vec2(820.0, 560.0) + vec2(-t * 0.009, -t * 0.013)).g;
  vec3 dark = vec3(0.045, 0.026, 0.017) + vec3(0.19, 0.095, 0.045) * smoothstep(0.15, 0.95, smoke);
  dark *= 1.15 - 0.75 * smoothstep(0.2, 0.9, length(vUv - 0.5));
  col = mix(col, dark + col * 0.05, smoothstep(0.0, 1.0, uMist));
  col *= smoothstep(0.0, 0.55, uIntro);
  color = vec4(col + (hash(gl_FragCoord.xy + fract(t)) - 0.5) / 170.0, 1.0);
}`;

/** Brasas (aKind 0) e corvos (aKind 1). Tudo sai do relógio: nada é guardado quadro a quadro. */
export const SPARK_VERTEX = `#version 300 es
in vec4 aSeed;
in float aKind;
uniform vec2 uView;
uniform float uTime;
uniform float uIntro;
uniform float uMist;
uniform float uPixels; // pixels por unidade de cena
out vec4 vColor;
out float vKind;
out float vFlap;
void main() {
  float t = uTime;
  vec2 p;
  float size;
  vKind = aKind;
  vFlap = 0.0;
  if (aKind < 0.5) {
    float life = fract(aSeed.x + t * (0.045 + aSeed.y * 0.075));
    p = vec2(aSeed.z * uView.x * 1.1, 830.0 - life * (340.0 + aSeed.w * 560.0));
    p.x += life * (60.0 + aSeed.y * 200.0) + sin(t * (0.8 + aSeed.w) + aSeed.x * 40.0) * 22.0;
    size = 2.2 + aSeed.w * aSeed.w * 6.5;
    float fade = smoothstep(0.0, 0.12, life) * smoothstep(1.0, 0.45, life) * (0.6 + 0.4 * sin(t * 9.0 + aSeed.y * 50.0));
    fade *= 1.0 + uMist * 0.5;
    vec3 tone = mix(vec3(1.0, 0.45, 0.14), vec3(0.66, 0.36, 1.0), step(aSeed.z, 0.24) * step(0.4, aSeed.y));
    vColor = vec4(tone * fade * uIntro, 0.0);
  } else {
    float turn = t * (0.10 + aSeed.y * 0.05) + aSeed.x * 6.283;
    p = vec2(uView.x - 420.0 + cos(turn) * (210.0 + aSeed.z * 190.0), 215.0 + aSeed.w * 130.0 + sin(turn * 1.3) * 46.0);
    size = 15.0 + aSeed.z * 13.0;
    vFlap = sin(t * (6.5 + aSeed.y * 3.0) + aSeed.x * 30.0) * smoothstep(-0.5, 0.4, sin(t * 0.5 + aSeed.w * 9.0));
    vColor = vec4(0.03, 0.03, 0.05, 0.9 * uIntro * (1.0 - uMist));
  }
  gl_Position = vec4(p / uView * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0);
  gl_PointSize = size * uPixels;
}`;

export const SPARK_FRAGMENT = `#version 300 es
precision mediump float;
in vec4 vColor;
in float vKind;
in float vFlap;
out vec4 color;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  if (vKind < 0.5) {
    float glow = exp(-dot(p, p) * 5.0) - 0.0067;
    color = vec4(vColor.rgb * glow * 1.6, 0.0);
    return;
  }
  // Duas asas que batem e um corpinho.
  float side = abs(p.x);
  float wing = -vFlap * 0.62 * side + 0.22 * side * side - 0.05;
  float thick = 0.17 * (1.0 - side) + 0.015;
  float shape = smoothstep(thick + 0.07, thick, abs(p.y - wing)) * step(side, 0.97);
  color = vec4(vColor.rgb, 1.0) * shape * vColor.a;
}`;
