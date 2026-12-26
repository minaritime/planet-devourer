/** 휜 원화를 찍는 최소한의 WebGL2 화면 */
const VERT = `#version 300 es
in vec2 pos; in vec2 uv; uniform vec2 at; uniform vec2 view; uniform float scale; out vec2 vUv; out float vY;
void main(){ vec2 p = at + pos * scale; vUv = uv; vY = p.y / view.y;
gl_Position = vec4(p.x / view.x * 2. - 1., 1. - p.y / view.y * 2., 0., 1.); }`;
const FRAG = `#version 300 es
precision mediump float;
in vec2 vUv; in float vY; uniform sampler2D art; uniform vec3 water; uniform float fog; uniform float light; uniform float alpha; out vec4 color;
void main(){ vec4 t = texture(art, vUv); if (t.a < .004) discard; vec3 c = t.rgb;
float depth = mix(1.12, .8, clamp(vY, 0., 1.));
c = c * light * depth * vec3(.93, 1.02, 1.04);
c = mix(c, water, fog); float a = t.a * alpha; color = vec4(c * a, a); }`;

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
  return shader;
}

export function createPainter(canvas, image, mesh) {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true });
  if (!gl) throw new Error('이 브라우저는 WebGL2를 지원하지 않습니다.');
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERT));
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const loc = Object.fromEntries(['at', 'view', 'scale', 'water', 'fog', 'light', 'alpha'].map((k) => [k, gl.getUniformLocation(program, k)]));

  const attribute = (name, data, usage) => {
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, usage);
    const at = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    return buffer;
  };
  attribute('uv', mesh.uv, gl.STATIC_DRAW);
  const positions = attribute('pos', mesh.out, gl.DYNAMIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.index, gl.STATIC_DRAW);

  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  return {
    begin(view) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(loc.view, view.w, view.h);
    },
    draw({ x, y, scale, fog = 0, light = 1, alpha = 1, water }) {
      gl.bindBuffer(gl.ARRAY_BUFFER, positions);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, mesh.out);
      gl.uniform2f(loc.at, x, y);
      gl.uniform1f(loc.scale, scale);
      gl.uniform1f(loc.fog, fog);
      gl.uniform1f(loc.light, light);
      gl.uniform1f(loc.alpha, alpha);
      gl.uniform3fv(loc.water, water);
      gl.drawElements(gl.TRIANGLES, mesh.index.length, gl.UNSIGNED_SHORT, 0);
    },
  };
}
