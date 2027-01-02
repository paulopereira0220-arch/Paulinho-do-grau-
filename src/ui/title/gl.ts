// Peças de WebGL do Paulinho 3D.

export async function loadImage(url: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

export function link(gl: WebGL2RenderingContext, vertex: string, fragment: string): WebGLProgram {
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
export function shape(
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

/** Triângulo que cobre a tela inteira. */
export const SCREEN_VERTEX = `#version 300 es
in vec2 aPoint;
out vec2 vUv;
void main() {
  vUv = vec2(aPoint.x, -aPoint.y) * 0.5 + 0.5;
  gl_Position = vec4(aPoint, 0.0, 1.0);
}`;
