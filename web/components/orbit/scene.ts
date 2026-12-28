/** Adegan turun dari orbit: satu segitiga layar penuh, tiga tekstur, satu shader. */

export interface SceneImages {
  earth: ImageBitmap;
  road: ImageBitmap;
  cloud: ImageBitmap;
}

export interface SceneState {
  time: number;
  /** 0 di orbit, 1 di ketinggian 300 meter. */
  dive: number;
  /** Bagian layar yang sudah direkam menjadi piksel, dari atas. */
  scan: number;
  /** Penegasan satu petak 64 × 64 piksel di tengah layar. */
  patch: number;
  /** Petak penutup menuju bagian berikutnya. */
  wipe: number;
  pointer: [number, number];
}

const VERTEX = /* glsl */ `#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const FRAGMENT = /* glsl */ `#version 300 es
precision highp float;
uniform vec2 uRes, uPointer;
uniform float uPx, uTile, uAspect, uTime, uDive, uScan, uPatch, uWipe;
uniform sampler2D uEarth, uRoad, uCloud;
out vec4 color;

const vec3 INK = vec3(0.047, 0.169, 0.271);

// Sama dengan object-fit: cover, supaya kanvas berimpit dengan poster.
vec2 cover(vec2 p) {
  float s = uRes.x / uRes.y;
  return p * (s > uAspect ? vec2(1.0, uAspect / s) : vec2(s / uAspect, 1.0)) + 0.5;
}

vec2 roadUv(vec2 p, float near) {
  float a = 0.1 * (1.0 - near) * (1.0 - near);
  float zoom = mix(1.18, 1.4, 1.0 - pow(1.0 - near, 3.0));
  float s = uRes.x / uRes.y;
  vec2 q = p * vec2(s, 1.0);
  q = mat2(cos(a), sin(a), -sin(a), cos(a)) * q;
  return cover(q / vec2(s, 1.0) / zoom + uPointer * 0.006);
}

void main() {
  vec2 frag = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 p = frag / uRes - 0.5;
  vec2 q = p * vec2(uRes.x / uRes.y, 1.0);
  float near = clamp((uDive - 0.45) / 0.55, 0.0, 1.0);
  vec3 c;

  if (uDive < 0.53) {
    float t = clamp(uDive / 0.55, 0.0, 1.0);
    float zoom = exp(t * t * 1.9);
    vec2 focus = vec2(-0.06, 0.12);
    c = texture(uEarth, cover((p - focus) / zoom + focus + uPointer * 0.006)).rgb;
    float veil = texture(uCloud, q * 0.5 / zoom + vec2(uTime * 0.002, 0.0)).r;
    c += smoothstep(0.6, 1.0, veil) * 0.13 * min(1.0, uTime * 0.4);
  }
  if (uDive > 0.47) {
    vec3 ground = texture(uRoad, roadUv(p, near)).rgb;
    float shadow = texture(uCloud, q * 0.26 + uTime * vec2(0.006, 0.002)).r;
    ground *= 1.0 - 0.34 * smoothstep(0.55, 0.85, shadow);
    ground = mix(ground, vec3(0.72, 0.82, 0.9), 0.4 * (1.0 - near));
    c = uDive < 0.53 ? mix(c, ground, smoothstep(0.47, 0.53, uDive)) : ground;
  }

  // Sensor merekam baris demi baris; setiap kotak mengambil rata-rata warna di bawahnya.
  if (uScan > 0.0) {
    float cell = 0.84 * min(uRes.x, uRes.y) / 64.0;
    vec2 mid = frag - uRes * 0.5;
    if (p.y + 0.5 < uScan) {
      vec2 at = (floor(mid / cell) + 0.5) * cell / uRes;
      vec2 uv = roadUv(at, near);
      float texels = length((roadUv(at + vec2(cell / uRes.x, 0.0), near) - uv) * vec2(textureSize(uRoad, 0)));
      vec3 seen = textureLod(uRoad, uv, log2(max(texels, 1.0))).rgb;
      c = mix(vec3(dot(seen, vec3(0.3, 0.59, 0.11))), seen, 0.86);
      float edge = max(abs(mid.x), abs(mid.y)) - 32.0 * cell;
      c = mix(c, INK, step(0.0, edge) * uPatch * 0.8);
      c = mix(c, vec3(1.0), step(0.0, edge) * step(edge, 3.0 * uPx) * uPatch);
    }
    if (uScan < 1.0) {
      float away = abs(p.y + 0.5 - uScan) * uRes.y / uPx;
      c += vec3(0.85, 0.94, 1.0) * (exp(-away * 0.9) + 0.35 * exp(-away * 0.035));
    }
  }

  // Empat lapis awan dilewati satu per satu, lalu putih penuh saat foto di bawahnya berganti.
  if (uDive > 0.0 && uDive < 0.8) {
    for (int i = 3; i >= 0; i--) {
      float z = 0.8 + 0.45 * float(i) - uDive * 3.4;
      if (z < 0.02) continue;
      vec2 uv = q * z * 0.55 + vec2(0.37, 0.61) * float(i + 1) + uTime * 0.003;
      float n = texture(uCloud, uv).r * 0.68 + texture(uCloud, uv * 2.7).r * 0.32;
      float lit = texture(uCloud, uv + vec2(0.02, -0.025)).r;
      float a = smoothstep(0.42, 0.82, n) * smoothstep(0.02, 0.35, z) * smoothstep(2.2, 1.0, z) * smoothstep(0.0, 0.14, uDive);
      c = mix(c, mix(vec3(0.72, 0.79, 0.86), vec3(1.0), clamp(0.55 + (n - lit) * 2.2, 0.0, 1.0)), a);
    }
    float fog = smoothstep(0.34, 0.48, uDive) * (1.0 - smoothstep(0.53, 0.74, uDive));
    // Di dalam awan pun masih ada bentuk yang lewat, jadi layar tidak pernah putih polos.
    vec2 drift = q * (1.5 - uDive) * 0.7 + vec2(0.13, 0.4 - uDive * 0.5);
    float body = texture(uCloud, drift).r * 0.65 + texture(uCloud, drift * 2.3 + 0.3).r * 0.35;
    c = mix(c, mix(vec3(0.66, 0.75, 0.84), vec3(0.98), smoothstep(0.2, 0.75, body)), fog);
  }

  if (uWipe > 0.0) {
    vec2 grid = ceil(uRes / uTile);
    vec2 id = floor(frag / uTile);
    float share = clamp((uWipe * (grid.x + grid.y + 2.0) - id.x - (grid.y - 1.0 - id.y)) / 4.0, 0.0, 1.0);
    vec2 inside = abs(fract(frag / uTile) - 0.5);
    if (max(inside.x, inside.y) <= share * 0.5) c = INK;
  }
  color = vec4(c, 1.0);
}`;

const UNIFORMS = [
  "uRes",
  "uPointer",
  "uPx",
  "uTile",
  "uAspect",
  "uTime",
  "uDive",
  "uScan",
  "uPatch",
  "uWipe",
  "uEarth",
  "uRoad",
  "uCloud",
] as const;

export class OrbitScene {
  private readonly gl: WebGL2RenderingContext;
  private readonly at = {} as Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    images: SceneImages,
  ) {
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, powerPreference: "low-power" });
    if (!gl) throw new Error("WebGL2 tidak tersedia");
    this.gl = gl;

    const program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, FRAGMENT],
    ] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error("Shader pembuka gagal disusun");
    gl.useProgram(program);
    gl.bindVertexArray(gl.createVertexArray());
    for (const name of UNIFORMS) this.at[name] = gl.getUniformLocation(program, name);

    const textures = [
      ["uEarth", images.earth, gl.CLAMP_TO_EDGE],
      ["uRoad", images.road, gl.CLAMP_TO_EDGE],
      ["uCloud", images.cloud, gl.REPEAT],
    ] as const;
    textures.forEach(([name, image, wrap], unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
      gl.uniform1i(this.at[name], unit);
    });
    gl.uniform1f(this.at.uAspect, images.earth.width / images.earth.height);
  }

  /** tile adalah lebar petak transisi dalam piksel CSS. */
  resize(width: number, height: number, dpr: number, tile: number) {
    this.canvas.width = Math.round(width * dpr);
    this.canvas.height = Math.round(height * dpr);
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    this.gl.uniform2f(this.at.uRes, this.canvas.width, this.canvas.height);
    this.gl.uniform1f(this.at.uPx, dpr);
    this.gl.uniform1f(this.at.uTile, tile * dpr);
  }

  render({ time, dive, scan, patch, wipe, pointer }: SceneState) {
    const { gl, at } = this;
    gl.uniform1f(at.uTime, time);
    gl.uniform1f(at.uDive, dive);
    gl.uniform1f(at.uScan, scan);
    gl.uniform1f(at.uPatch, patch);
    gl.uniform1f(at.uWipe, wipe);
    gl.uniform2f(at.uPointer, pointer[0], pointer[1]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  dispose() {
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}
