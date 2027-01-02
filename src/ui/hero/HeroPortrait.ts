import type { SwordConfig } from '../../data';
import { SWORD_FRAME } from '../../weapons/swordArt';
import { el } from '../dom';
import { link, loadImage, SCREEN_VERTEX, shape } from '../title/gl';
import hero from '../title/images/hero.webp';
import lightning from '../title/images/lightning.webp';
import noise from '../title/images/noise.webp';
import sway from '../title/images/sway.png';
import blade from './images/hero-blade.png';
import { SmoothSword } from './smoothSword';

const TEXTURES = { tHero: hero, tLightning: lightning, tSway: sway, tNoise: noise, tBlade: blade };
const SCENE_HEIGHT = 900;

/** O mesmo Paulinho da tela de início, sobre um círculo de runas na cor da espada que está na mão. */
const FRAGMENT = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 color;
uniform vec2 uView;
uniform float uTime;
uniform float uFlash;
uniform vec3 uTint;
uniform float uShop; // 1 = a espada na mão é da loja
uniform float uBody; // 0 = só o círculo e a fumaça, sem o Paulinho
uniform sampler2D tHero, tLightning, tSway, tNoise, tBlade, tSword;
const vec2 HERO = vec2(1672.0, 874.0);
// A espada da loja fica no mesmo lugar e na mesma inclinação da que já vem no desenho.
const vec2 GUARD = vec2(615.0, 448.0);
const vec2 ALONG = vec2(-0.8603, 0.5097);
const float SWORD_SCALE = 4.8;
const vec2 SWORD = vec2(176.0, 88.0);

// O desenho do dono; com outra espada, a antiga sai e a mão fica.
vec4 heroAt(vec2 uv) {
  return texture(tHero, uv) * (1.0 - texture(tBlade, uv).r * uShop);
}

float hash(float n) { return fract(sin(n * 78.233) * 43758.5453); }
float line(float d, float w) { return smoothstep(w, 0.0, abs(d)); }

void main() {
  float t = uTime;
  vec2 q = vUv * uView;
  // Um pouco para a direita, para a espada caber.
  float middle = uView.x * 0.5 + 65.0 * uBody;
  vec2 heart = vec2(middle, 430.0);
  vec2 p = q - heart;
  float dist = length(p), angle = atan(p.y, p.x) / 6.28318;

  // Fumaça e raios de luz atrás dele.
  float smoke = texture(tNoise, q / vec2(1100.0, 760.0) + vec2(t * 0.012, t * 0.02)).r * texture(tNoise, q / vec2(560.0, 480.0) - vec2(t * 0.016, -t * 0.03)).g;
  vec3 col = vec3(0.018, 0.012, 0.018) + uTint * smoke * 0.5 * exp(-dist / 620.0);
  float rays = texture(tNoise, vec2(angle * 7.0, t * 0.016)).g * texture(tNoise, vec2(angle * 12.0 + 0.3, -t * 0.02)).b;
  col += uTint * smoothstep(0.12, 0.6, rays) * exp(-dist / 380.0) * 0.55;
  col += uTint * exp(-dist / 210.0) * (0.34 + 0.07 * sin(t * 1.7) + uFlash * 0.9);

  // Círculo de runas: anéis, riscos e oito braços, girando em sentidos opostos.
  float ring = line(dist - 392.0, 3.5) + line(dist - 372.0, 2.0) + line(dist - 300.0, 2.5);
  float turn = angle + t * 0.012;
  float notch = step(0.5, fract(turn * 48.0)) * step(0.35, texture(tNoise, vec2(floor(turn * 48.0) * 0.137, 0.3)).r);
  ring += notch * smoothstep(376.0, 380.0, dist) * smoothstep(388.0, 384.0, dist) * 1.2;
  float arm = abs(fract((angle - t * 0.008) * 8.0) - 0.5) / 8.0 * 6.28318 * dist;
  float forks = line(arm, 2.6) * step(70.0, dist) * step(dist, 300.0);
  for (float i = 0.0; i < 3.0; i++) forks += line(dist - 190.0 - i * 38.0, 2.2) * step(arm, 24.0 - i * 5.0);
  col += uTint * (ring + forks * 0.8) * (0.30 + 0.16 * sin(t * 2.0 + dist * 0.02) + uFlash);

  // Paulinho, com a capa, o cabelo e a saia ao vento.
  vec2 h = (q - vec2(middle, 905.0)) / (1.0 + 0.006 * sin(t * 1.6)) + vec2(900.0, HERO.y - 6.0);
  vec3 wind = texture(tSway, h / HERO).rgb;
  float gust = 0.75 + 0.5 * texture(tNoise, vec2(t * 0.035, 0.2)).r;
  float wave = h.x * 0.0115 - t * 3.0;
  vec2 move = vec2(0.0);
  move.y += wind.r * (sin(wave) * 17.0 + sin(wave * 1.9 + h.y * 0.012) * 7.0) * gust;
  move.x += wind.r * cos(wave * 0.8 + h.y * 0.01) * 9.0 * gust;
  move.x += wind.g * sin(t * 2.4 + h.y * 0.045) * 2.6 * gust;
  move.x += wind.b * (sin(t * 2.2 + h.y * 0.016 + h.x * 0.007) * 8.0 - 3.0) * gust;
  move.y += smoothstep(560.0, 180.0, h.y) * sin(t * 1.6) * 3.0;
  vec2 hv = (h + move) / HERO;
  float inside = step(0.0, hv.x) * step(hv.x, 1.0) * step(0.0, hv.y) * step(hv.y, 1.0);
  inside *= uBody;
  vec4 body = heroAt(hv) * inside;
  float left = heroAt(hv + vec2(7.0, 2.0) / HERO).a * inside;
  float right = heroAt(hv + vec2(-7.0, 2.0) / HERO).a * inside;

  // A espada passa por trás da mão. Na troca, ela se forma do cabo até a ponta.
  vec2 reach = h + vec2(0.0, smoothstep(560.0, 180.0, GUARD.y) * sin(t * 1.6) * 3.0) - GUARD;
  vec2 s = vec2(46.0 + dot(reach, ALONG) / SWORD_SCALE, 44.0 + dot(reach, vec2(ALONG.y, -ALONG.x)) / SWORD_SCALE);
  vec2 sv = s / SWORD;
  float onSword = step(0.0, sv.x) * step(sv.x, 1.0) * step(0.0, sv.y) * step(sv.y, 1.0) * uShop * uBody;
  float formed = smoothstep(-0.05, 0.05, (1.0 - uFlash) * 1.3 - sv.x);
  vec4 sword = texture(tSword, sv) * onSword * formed;
  float aura = (textureLod(tSword, sv, 4.5).a * 0.5 + textureLod(tSword, sv, 5.5).a * 0.5) * onSword * formed;
  col += uTint * aura * (0.34 + 0.1 * sin(t * 2.6));
  sword.rgb += sword.a * uTint * uFlash * 1.6;
  col = col * (1.0 - sword.a) + sword.rgb;
  body.rgb *= 1.02 + wind.r * sin(wave + 0.9) * 0.22;
  body.rgb += uTint * (max(0.0, body.a - left) + max(0.0, body.a - right)) * (0.7 + uFlash * 2.0);
  col = col * (1.0 - body.a) + body.rgb;
  float beat = floor(t * 15.0);
  vec2 jump = (texture(tNoise, h * 0.0035 + beat * 0.371).rg - 0.5) * 16.0;
  vec3 bolt = texture(tLightning, (h + jump) / HERO).rgb * inside * (0.8 + 0.5 * hash(beat));
  col += mix(bolt + uTint * dot(bolt, vec3(0.4)), uTint * dot(bolt, vec3(0.9)), uShop);

  // Brasas subindo na cor da espada.
  for (float i = 0.0; i < 26.0; i++) {
    float life = fract(hash(i) + t * (0.07 + hash(i + 40.0) * 0.12));
    vec2 at = vec2(uView.x * hash(i + 80.0) + sin(t * 1.3 + i * 9.0) * 26.0, 920.0 - life * 900.0);
    float size = 2.5 + hash(i + 120.0) * 5.0;
    vec2 d = q - at;
    col += mix(uTint, vec3(1.0), 0.35) * exp(-dot(d, d) / (size * size)) * smoothstep(0.0, 0.1, life) * smoothstep(1.0, 0.5, life);
  }
  // Névoa nos pés e bordas que somem no fundo da tela.
  float low = texture(tNoise, q / vec2(700.0, 280.0) + vec2(t * 0.02, 0.0)).b;
  col = mix(col, uTint * 0.16 + 0.02, smoothstep(0.15, 0.6, low) * smoothstep(640.0, 900.0, q.y) * 0.8);
  float edge = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x) * smoothstep(0.0, 0.05, vUv.y) * smoothstep(1.0, 0.88, vUv.y);
  color = vec4(col, 1.0) * edge;
}`;

interface Painter {
  gl: WebGL2RenderingContext;
  program: WebGLProgram;
}

/** O Paulinho 3D vivo, que aparece no perfil. Na escolha de herói fica só o círculo de runas dele. */
export class HeroPortrait {
  private readonly canvas = el('canvas', '');
  readonly element = el('div', 'portrait', this.canvas);
  private painter: Painter | null = null;
  private loading: Promise<void> | null = null;
  private tint: readonly [number, number, number] = [0.6, 0.4, 1];
  private flash = 0;
  private readonly sword = new SmoothSword();
  private swordTexture: WebGLTexture | null = null;
  private isShop = false;
  private hasBody = true;
  private shownFrame = '';
  private swordId = '';

  constructor() {
    // Sem placa de vídeo compatível ele aparece parado.
    this.canvas.addEventListener('webglcontextlost', (event) => {
      event.preventDefault();
      this.painter = null;
      this.loading = null;
      this.element.classList.remove('is-alive');
    });
  }

  prepare(): void {
    this.loading ??= this.load().catch((error: unknown) => console.warn('Perfil sem animação:', error));
  }

  /** Põe a espada na mão dele. Ao trocar, o círculo dá um clarão. */
  hold({ id, price, colors }: SwordConfig, flash: boolean): void {
    this.showBody(true);
    this.swordId = id;
    this.isShop = price > 0;
    this.sword.show(id);
    const value = parseInt(colors.main.slice(1), 16);
    this.tint = [(value >> 16) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
    if (flash) this.flash = 1;
  }

  /** Só o círculo de runas e a fumaça, para outro desenho ficar na frente. */
  clear(tint: readonly [number, number, number]): void {
    this.showBody(false);
    this.isShop = false;
    this.tint = tint;
  }

  /** Clarão no círculo. */
  burst(): void {
    this.flash = 1;
  }

  private showBody(shown: boolean): void {
    this.hasBody = shown;
    this.element.classList.toggle('is-empty', !shown);
  }

  paint(time: number, dt: number): void {
    const { clientWidth, clientHeight } = this.element;
    if (!this.painter || !clientWidth || !clientHeight) return;
    this.flash = Math.max(0, this.flash - dt * 1.6);
    const { gl, program } = this.painter;
    if (this.isShop) this.paintSword(gl, Math.floor(time * SWORD_FRAME.fps) % SWORD_FRAME.count);
    const scale = Math.min(devicePixelRatio, 1.5);
    const size = [Math.round(clientWidth * scale), Math.round(clientHeight * scale)] as const;
    if (this.canvas.width !== size[0] || this.canvas.height !== size[1]) [this.canvas.width, this.canvas.height] = size;
    gl.viewport(0, 0, ...size);
    const place = (name: string) => gl.getUniformLocation(program, name);
    gl.uniform2f(place('uView'), (SCENE_HEIGHT * clientWidth) / clientHeight, SCENE_HEIGHT);
    gl.uniform1f(place('uTime'), time);
    gl.uniform1f(place('uFlash'), this.flash ** 2);
    gl.uniform1f(place('uShop'), this.isShop ? 1 : 0);
    gl.uniform1f(place('uBody'), this.hasBody ? 1 : 0);
    gl.uniform3f(place('uTint'), ...this.tint);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** Troca o quadro da espada, só quando ele muda. */
  private paintSword(gl: WebGL2RenderingContext, index: number): void {
    const key = `${this.swordId}-${index}`;
    if (key === this.shownFrame) return;
    this.shownFrame = key;
    gl.activeTexture(gl.TEXTURE0 + Object.keys(TEXTURES).length);
    gl.bindTexture(gl.TEXTURE_2D, this.swordTexture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.sword.frame(index));
    gl.generateMipmap(gl.TEXTURE_2D);
  }

  private async load(): Promise<void> {
    const gl = this.canvas.getContext('webgl2', { antialias: false });
    if (!gl) return;
    const images = await Promise.all(Object.values(TEXTURES).map(loadImage));
    const program = link(gl, SCREEN_VERTEX, FRAGMENT);
    gl.useProgram(program);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    Object.keys(TEXTURES).forEach((name, unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, images[unit]!);
      const wrap = name === 'tNoise' ? gl.REPEAT : gl.CLAMP_TO_EDGE;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.uniform1i(gl.getUniformLocation(program, name), unit);
    });
    this.swordTexture = gl.createTexture();
    this.shownFrame = '';
    gl.activeTexture(gl.TEXTURE0 + images.length);
    gl.bindTexture(gl.TEXTURE_2D, this.swordTexture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.uniform1i(gl.getUniformLocation(program, 'tSword'), images.length);
    gl.bindVertexArray(shape(gl, program, [-1, -1, 3, -1, -1, 3], [['aPoint', 2]]));
    this.painter = { gl, program };
    this.element.classList.add('is-alive');
  }
}
