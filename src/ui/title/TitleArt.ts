import { titleConfig } from '../../data';
import { el } from '../dom';
import castle from './images/castle.webp';
import front from './images/front.webp';
import hero from './images/hero.webp';
import lightning from './images/lightning.webp';
import noise from './images/noise.webp';
import sky from './images/sky.webp';
import sway from './images/sway.png';
import { SCENE_FRAGMENT, SCREEN_VERTEX, SPARK_FRAGMENT, SPARK_VERTEX } from './titleShaders';

const TEXTURES = {
  tSky: sky,
  tCastle: castle,
  tFront: front,
  tHero: hero,
  tLightning: lightning,
  tSway: sway,
  tNoise: noise,
};
const SCENE_HEIGHT = 800;

interface Painter {
  gl: WebGL2RenderingContext;
  scene: WebGLProgram;
  sparks: WebGLProgram;
  sceneShape: WebGLVertexArrayObject;
  sparkShape: WebGLVertexArrayObject;
}

/** O quadro vivo da tela de início: céu, castelo, névoa, brasas e o Paulinho com a capa ao vento. */
export class TitleArt {
  private readonly canvas = el('canvas', 'title-canvas');
  readonly element = el('div', 'title-art', this.canvas);
  private painter: Painter | null = null;
  private loading: Promise<void> | null = null;
  private frame = 0;
  private last = 0;
  private time = 0;
  private slowTime = 0;
  private quality = 1;
  private running = false;
  private mist = 0;
  private mistTarget = 0;

  constructor() {
    // Sem placa de vídeo compatível aparece a mesma cena, parada.
    this.element.style.backgroundImage = `url(${hero}), url(${front}), url(${castle}), url(${sky})`;
    this.canvas.addEventListener('webglcontextlost', (event) => {
      event.preventDefault();
      this.painter = null;
      this.loading = null;
      this.element.classList.remove('is-alive');
    });
    this.canvas.addEventListener('webglcontextrestored', () => this.running && this.start());
  }

  start(): void {
    this.running = true;
    this.last = 0;
    this.loading ??= this.prepare().catch((error: unknown) => console.warn('Tela de início sem animação:', error));
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(this.draw);
  }

  /** Fumaça escura que cobre a cena e deixa só as brasas, para a escolha de mundo. */
  showMist(visible: boolean): void {
    this.mistTarget = visible ? 1 : 0;
    this.element.classList.toggle('is-misty', visible);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.frame);
  }

  private async prepare(): Promise<void> {
    const gl = this.canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      powerPreference: 'high-performance',
    });
    if (!gl) return;
    const images = await Promise.all(Object.values(TEXTURES).map(loadImage));
    const scene = link(gl, SCREEN_VERTEX, SCENE_FRAGMENT);
    const sparks = link(gl, SPARK_VERTEX, SPARK_FRAGMENT);

    gl.useProgram(scene);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    Object.keys(TEXTURES).forEach((name, unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, images[unit]!);
      const wrap = name === 'tNoise' ? gl.REPEAT : gl.CLAMP_TO_EDGE;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.uniform1i(gl.getUniformLocation(scene, name), unit);
    });

    const sceneShape = shape(gl, scene, [-1, -1, 3, -1, -1, 3], [['aPoint', 2]]);
    const { embers, crows } = titleConfig;
    const seeds = Array.from({ length: embers + crows }, (_, i) => [
      ...Array.from({ length: 4 }, () => Math.random()),
      i < embers ? 0 : 1,
    ]).flat();
    const sparkShape = shape(gl, sparks, seeds, [
      ['aSeed', 4],
      ['aKind', 1],
    ]);
    this.painter = { gl, scene, sparks, sceneShape, sparkShape };
    this.time = 0;
    this.element.classList.add('is-alive');
  }

  private readonly draw = (now: number): void => {
    if (!this.running) return;
    this.frame = requestAnimationFrame(this.draw);
    const elapsed = this.last ? now - this.last : 0;
    this.last = now;
    if (!this.painter) return;
    this.time += Math.min(elapsed, 100) / 1000;
    const step = Math.min(elapsed, 100) / 450;
    this.mist += Math.max(-step, Math.min(step, this.mistTarget - this.mist));
    this.watchSpeed(elapsed);
    this.paint(this.painter);
  };

  /** Celular mais simples desenha com menos pixels, para continuar liso. */
  private watchSpeed(elapsed: number): void {
    if (this.quality < 1) return;
    this.slowTime = Math.max(0, this.slowTime + (elapsed > titleConfig.slowFrameMs ? elapsed : -elapsed * 2));
    if (this.slowTime > 1500) this.quality = titleConfig.slowScale;
  }

  private paint({ gl, scene, sparks, sceneShape, sparkShape }: Painter): void {
    const { clientWidth, clientHeight } = this.element;
    if (!clientWidth || !clientHeight) return;
    const width = Math.min(clientWidth * devicePixelRatio, titleConfig.maxWidth) * this.quality;
    const size = [Math.round(width), Math.round((width * clientHeight) / clientWidth)] as const;
    if (this.canvas.width !== size[0] || this.canvas.height !== size[1]) {
      [this.canvas.width, this.canvas.height] = size;
    }
    gl.viewport(0, 0, ...size);
    const view = [(SCENE_HEIGHT * clientWidth) / clientHeight, SCENE_HEIGHT] as const;
    const intro = 1 - (1 - Math.min(1, this.time / titleConfig.introTime)) ** 3;

    for (const program of [scene, sparks]) {
      gl.useProgram(program);
      gl.uniform2f(gl.getUniformLocation(program, 'uView'), ...view);
      gl.uniform1f(gl.getUniformLocation(program, 'uTime'), this.time);
      gl.uniform1f(gl.getUniformLocation(program, 'uIntro'), intro);
      gl.uniform1f(gl.getUniformLocation(program, 'uMist'), this.mist);
    }
    gl.uniform1f(gl.getUniformLocation(sparks, 'uPixels'), size[1] / SCENE_HEIGHT);
    gl.useProgram(scene);
    const { at, scale, sink } = titleConfig.hero;
    gl.uniform3f(gl.getUniformLocation(scene, 'uHero'), at, scale, sink);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(sceneShape);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.useProgram(sparks);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(sparkShape);
    gl.drawArrays(gl.POINTS, 0, titleConfig.embers + titleConfig.crows);
  }
}

async function loadImage(url: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

function link(gl: WebGL2RenderingContext, vertex: string, fragment: string): WebGLProgram {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? 'shader');
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'programa');
  return program;
}

/** Guarda os pontos na placa de vídeo. Cada campo é um nome do shader e quantos números ele usa. */
function shape(
  gl: WebGL2RenderingContext,
  program: WebGLProgram,
  numbers: readonly number[],
  fields: readonly (readonly [string, number])[],
): WebGLVertexArrayObject {
  const array = gl.createVertexArray();
  gl.bindVertexArray(array);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(numbers), gl.STATIC_DRAW);
  const stride = fields.reduce((sum, [, count]) => sum + count, 0) * 4;
  let offset = 0;
  for (const [name, count] of fields) {
    const place = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(place);
    gl.vertexAttribPointer(place, count, gl.FLOAT, false, stride, offset);
    offset += count * 4;
  }
  return array;
}
