import Phaser from 'phaser';

const FRAGMENT = `
precision mediump float;
uniform sampler2D uMainSampler;
uniform vec4 uRift; // começo, fim (0 a 1 na largura), altura da linha e deslocamento
varying vec2 outTexCoord;
void main() {
  vec2 uv = outTexCoord;
  float inside = smoothstep(uRift.x - 0.04, uRift.x + 0.02, uv.x) * (1.0 - smoothstep(uRift.y - 0.02, uRift.y + 0.04, uv.x));
  float distance = uv.y - uRift.z;
  float side = distance > 0.0 ? 1.0 : -1.0;
  uv.x += side * uRift.w * inside * exp(-abs(distance) * 7.0);
  gl_FragColor = texture2D(uMainSampler, uv);
}`;

/** Desloca o cenário para lados opostos ao longo do Corte Dimensional. */
export class RiftPipeline extends Phaser.Renderer.WebGL.Pipelines.PostFXPipeline {
  static readonly KEY = 'rift';
  start = 0;
  end = 0;
  line = 0;
  shift = 0;

  constructor(game: Phaser.Game) {
    super({ game, name: RiftPipeline.KEY, fragShader: FRAGMENT });
  }

  override onPreRender(): void {
    this.set4f('uRift', this.start, this.end, this.line, this.shift);
  }
}
