/** 휜 원화를 찍는 최소한의 WebGL2 화면 */
const VERT = `#version 300 es
in vec2 pos; in vec2 uv; in float shade; in float flex; uniform vec2 at; uniform vec2 view; uniform float scale; out vec2 vUv; out float vX; out float vY; out float vShade;
void main(){ vShade = shade * flex; vec2 p = at + pos * scale; vUv = uv; vX = p.x / view.x; vY = p.y / view.y;
gl_Position = vec4(p.x / view.x * 2. - 1., 1. - p.y / view.y * 2., 0., 1.); }`;
const FRAG = `#version 300 es
precision mediump float;
in vec2 vUv; in float vX; in float vY; in float vShade; uniform sampler2D art; uniform sampler2D ground; uniform float clip; uniform float edge; uniform vec3 water; uniform float fog; uniform float light; uniform float alpha; uniform vec3 tint; out vec4 color;
void main(){ vec4 t = texture(art, vUv); if (t.a < .004) discard; vec3 c = t.rgb;
float depth = mix(1.12, .8, clamp(vY, 0., 1.));
c = c * light * vShade * depth * tint * vec3(.93, 1.02, 1.04);
c = mix(c, water, fog); float a = t.a * alpha;
if (clip > .5) a *= clamp((texture(ground, vec2(vX, .5)).r - vY) / edge, 0., 1.); color = vec4(c * a, a); }`;

const NO_TINT = [1, 1, 1];
export const GROUND_STEPS = 256;   // 바닥 선(화면 높이 비)을 이만큼 칸으로 넘긴다
const GROUND_EDGE = 0.004;         // 바닥 선에서 이만큼(화면 높이 비) 걸쳐 흐려진다

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
  return shader;
}

export function createPainter(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true });
  if (!gl) throw new Error('이 브라우저는 WebGL2를 지원하지 않습니다.');
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERT));
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const loc = Object.fromEntries(['at', 'view', 'scale', 'water', 'fog', 'light', 'alpha', 'tint', 'art', 'ground', 'clip', 'edge'].map((k) => [k, gl.getUniformLocation(program, k)]));

  const ground = gl.createTexture();
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, ground);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, GROUND_STEPS, 1, 0, gl.RED, gl.FLOAT, new Float32Array(GROUND_STEPS).fill(2));
  for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
  gl.activeTexture(gl.TEXTURE0);
  gl.uniform1i(loc.art, 0);
  gl.uniform1i(loc.ground, 1);
  gl.uniform1f(loc.clip, 0);
  gl.uniform1f(loc.edge, GROUND_EDGE);

  const attribute = (name, size, data, usage) => {
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, usage);
    const at = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, size, gl.FLOAT, false, 0, 0);
    return buffer;
  };

  return {
    texture(image) {
      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return texture;
    },
    /** 휜 정점을 올릴 자리. 같은 원화를 정밀한 격자와 성긴 격자로 나눠 쓸 수 있다 */
    model(mesh, texture) {
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      attribute('uv', 2, mesh.uv, gl.STATIC_DRAW);
      attribute('shade', 1, mesh.shade, gl.STATIC_DRAW);
      const positions = attribute('pos', 2, mesh.out, gl.DYNAMIC_DRAW);
      const lights = attribute('flex', 1, mesh.flex, gl.DYNAMIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.index, gl.STATIC_DRAW);
      return { vao, positions, lights, mesh, texture };
    },
    /** 바닥 선 아래를 가린다: heights 는 화면 왼쪽부터 GROUND_STEPS 칸의 바닥 높이(화면 높이 비). null 이면 안 가림 */
    ground(heights) {
      gl.uniform1f(loc.clip, heights ? 1 : 0);
      if (!heights) return;
      gl.activeTexture(gl.TEXTURE1);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, GROUND_STEPS, 1, gl.RED, gl.FLOAT, heights);
      gl.activeTexture(gl.TEXTURE0);
    },
    begin(view) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(loc.view, view.w, view.h);
    },
    draw(model, { x, y, scale, fog = 0, light = 1, alpha = 1, water, tint = NO_TINT }) {
      gl.bindVertexArray(model.vao);
      gl.bindTexture(gl.TEXTURE_2D, model.texture);
      gl.bindBuffer(gl.ARRAY_BUFFER, model.positions);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, model.mesh.out);
      gl.bindBuffer(gl.ARRAY_BUFFER, model.lights);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, model.mesh.flex);
      gl.uniform2f(loc.at, x, y);
      gl.uniform1f(loc.scale, scale);
      gl.uniform1f(loc.fog, fog);
      gl.uniform1f(loc.light, light);
      gl.uniform1f(loc.alpha, alpha);
      gl.uniform3fv(loc.water, water);
      gl.uniform3fv(loc.tint, tint);
      gl.drawElements(gl.TRIANGLES, model.mesh.index.length, gl.UNSIGNED_SHORT, 0);
    },
  };
}
