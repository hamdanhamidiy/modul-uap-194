import * as THREE from "three";

/**
 * Papan diorama 5 × 3 petak untuk adegan pembuka.
 *
 * Satu unit = 10 meter, satu petak = 64 unit. Cahaya dan bayangan sudah dipanggang
 * di Blender (lihat tools/diorama), jadi browser hanya menggambar warna jadi:
 *   ground.webp  permukaan petak dilihat dari atas, lengkap dengan bayangan
 *   light.webp   cahaya untuk setiap verteks objek, dibaca langsung di vertex shader
 *   world.json   bentuk dasar, posisi objek, dan palet
 */

export const TILE = 64;
const GAP = 2;
const COLS = 5;
const ROWS = 3;
const STEP = TILE + GAP;
const BOARD_W = COLS * TILE + (COLS - 1) * GAP;
const BOARD_H = ROWS * TILE + (ROWS - 1) * GAP;
const LIGHT_W = 512;
const RIVER_COL = 2;
const ROAD_COL = 3;
const LANES = [-4.7, -2.35, 2.35, 4.7];

// Matahari pagi dari tenggara, sama dengan arah cahaya saat memanggang.
const SUN = new THREE.Vector3(0.567, -0.443, 0.695).normalize();

interface Proto {
  p: number[];
  n: number[];
  c: number[];
  m: number[];
  i: number[];
}

type MoveRow = [number, string, number, number, number, number, number, number];

export interface WorldData {
  tiles: string[];
  ring: number[];
  lmax: number;
  pal: string[];
  protos: Record<string, Proto>;
  inst: Record<string, { b: number; n: number; d: number[] }>;
  move: MoveRow[];
}

export interface WorldImages {
  ground: ImageBitmap | HTMLImageElement;
  light: ImageBitmap | HTMLImageElement;
}

/** Komposisi awal kamera: pusat papan di layar (0..1) dan tinggi pandang dalam unit. */
export interface Framing {
  x: number;
  y: number;
  span: number;
}

const COMMON = /* glsl */ `
  uniform vec4 uCloud[4];
  uniform float uCloudAmt;
  uniform vec3 uHaze;
  uniform float uHazeAmt;
  uniform float uTime;
  float cloudShade(vec2 p) {
    float s = 0.0;
    for (int i = 0; i < 4; i++) s += smoothstep(uCloud[i].z, uCloud[i].z * 0.35, distance(p, uCloud[i].xy));
    return 1.0 - 0.24 * uCloudAmt * min(s, 1.0);
  }
`;

const OBJECT_VERT = /* glsl */ `
  ${COMMON}
  uniform float uLift[15];
  uniform float uShow[15];
  uniform vec2 uTile[15];
  uniform float uLmax;
  uniform float uSway;
  uniform highp sampler2D uLight;
  uniform int uBase;
  uniform int uCount;
  uniform vec3 uSun;
  attribute vec3 tint;
  attribute float mask;
  attribute vec4 iA;
  attribute vec4 iB;
  attribute vec3 iC;
  varying vec3 vC;
  varying float vShow;
  void main() {
    int t = int(iA.x + 0.5);
    float c = cos(iB.w), s = sin(iB.w);
    mat2 r = mat2(c, s, -s, c);
    vec3 q = position * iB.xyz;
    q.xy = r * q.xy;
    vec3 w = vec3(uTile[t] + iA.yz, iA.w) + q;
    w.xy += uSway * position.z * position.z * iB.z * vec2(sin(uTime * 1.25 + iA.y * 0.16 + iA.z * 0.11), cos(uTime * 1.05 + iA.y * 0.12));
    vShow = uShow[t];
    #ifdef SHADOW
      float k = w.z - iA.w;
      w.xy -= uSun.xy / uSun.z * k;
      w.z = iA.w + 0.09;
      vC = vec3(0.0);
    #else
      vec3 albedo = mix(tint, iC, mask);
      #ifdef MOVING
        vec3 n = normalize(vec3(r * (normal.xy / iB.xy), normal.z / iB.z));
        vec3 L = vec3(1.0, 0.93, 0.83) * 0.92 * max(dot(n, uSun), 0.0) + vec3(0.78, 0.9, 1.0) * (0.42 + 0.22 * n.z);
      #else
        int id = uBase + gl_VertexID * uCount + gl_InstanceID;
        vec3 L = texelFetch(uLight, ivec2(id % ${LIGHT_W}, id / ${LIGHT_W}), 0).rgb;
        L = L * L * uLmax;
      #endif
      vC = albedo * L * cloudShade(w.xy);
    #endif
    w.z += uLift[t];
    gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
  }
`;

const OBJECT_FRAG = /* glsl */ `
  uniform vec3 uHaze;
  uniform float uHazeAmt;
  uniform vec3 uPage;
  varying vec3 vC;
  varying float vShow;
  void main() {
    #ifdef SHADOW
      gl_FragColor = vec4(mix(vec3(1.0), vec3(0.42, 0.48, 0.58), vShow), 1.0);
    #else
      gl_FragColor = vec4(mix(uPage, mix(vC, uHaze, uHazeAmt), vShow), 1.0);
    #endif
  }
`;

const GROUND_VERT = /* glsl */ `
  uniform float uLift[15];
  uniform float uShow[15];
  uniform vec2 uTile[15];
  attribute float aTile;
  attribute float aKind;
  varying vec2 vUv;
  varying vec2 vLocal;
  varying vec2 vWorld;
  varying float vKind;
  varying float vShow;
  void main() {
    int t = int(aTile + 0.5);
    vUv = uv;
    vLocal = position.xy;
    vKind = aKind;
    vShow = uShow[t];
    vec3 w = vec3(uTile[t] + position.xy, uLift[t]);
    vWorld = w.xy;
    gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
  }
`;

const GROUND_FRAG = /* glsl */ `
  ${COMMON}
  uniform sampler2D uMap;
  uniform vec3 uPage;
  varying vec2 vUv;
  varying vec2 vLocal;
  varying vec2 vWorld;
  varying float vKind;
  varying float vShow;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }

  // Garis arus yang mengikuti kelokan sungai.
  float streams(vec2 p, float row) {
    float Y = p.y + (row - 1.0) * 64.0;
    float u = p.x - (32.0 + 9.5 * sin(6.28318 * (Y - 5.0) / 118.0));
    float m = 0.0;
    for (int j = 0; j < 6; j++) {
      float f = float(j);
      float o = -5.0 + f * 2.05 + 0.6 * sin(f * 9.0);
      float per = 15.0 + 5.0 * sin(f * 4.7);
      float ph = fract((Y + uTime * (3.4 + 0.7 * sin(f * 3.1)) + f * 17.3) / per);
      float len = 0.30 + 0.1 * sin(f * 7.0);
      float dash = smoothstep(0.0, 0.07, ph) * smoothstep(len, len - 0.07, ph);
      float w = max(0.17, fwidth(u) * 0.7);
      m += dash * smoothstep(w * 1.6, w * 0.5, abs(u - o));
    }
    return m * step(abs(u), 6.4);
  }

  // Riak kecil yang muncul dan hilang di laut.
  float ripples(vec2 p) {
    vec2 g = vec2(9.0, 5.2);
    vec2 id = floor(p / g);
    vec2 f = fract(p / g) * g;
    float h = hash(id);
    float life = fract(uTime * 0.11 + h);
    float l = 1.5 + 2.0 * hash(id + 3.1);
    vec2 c = vec2(l + 0.3 + (g.x - 2.0 * l - 0.6) * hash(id + 7.7), 1.0 + 2.6 * hash(id + 1.9));
    c.x += (life - 0.5) * 0.8;
    float x = (f.x - c.x) / l;
    float y = f.y - c.y - 0.75 * (1.0 - x * x);
    float w = max(0.16, fwidth(p.y) * 0.7);
    return step(abs(x), 1.0) * (1.0 - x * x) * smoothstep(w * 1.7, w * 0.5, abs(y)) * sin(life * 3.14159) * step(0.32, h);
  }

  void main() {
    vec3 c = texture2D(uMap, vUv).rgb;
    float water = smoothstep(0.08, 0.2, c.b - c.r * 1.25);
    if (vKind > 1.5) c += water * 0.62 * ripples(vLocal);
    else if (vKind > 0.5) c += water * 0.6 * streams(vLocal, floor(vKind * 10.0 + 0.5) - 10.0);
    c *= cloudShade(vWorld);
    gl_FragColor = vec4(mix(uPage, mix(c, uHaze, uHazeAmt), vShow), 1.0);
  }
`;

const PUFF_VERT = /* glsl */ `
  uniform vec3 uSun;
  attribute vec4 iA;
  varying vec3 vC;
  void main() {
    vec3 n = normalize(normal);
    float l = 0.5 + 0.5 * dot(n, uSun);
    vC = mix(vec3(0.62, 0.74, 0.86), vec3(1.0), smoothstep(0.12, 0.72, l));
    gl_Position = projectionMatrix * viewMatrix * vec4(iA.xyz + position * iA.w, 1.0);
  }
`;

const PUFF_FRAG = /* glsl */ `
  varying vec3 vC;
  void main() { gl_FragColor = vec4(vC, 1.0); }
`;

const QUAD_VERT = /* glsl */ `
  void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

// Sensor: satu sel = rata-rata cahaya di area 10 × 10 meter.
const SENSOR_FRAG = /* glsl */ `
  uniform sampler2D uScene;
  uniform vec2 uRes;
  uniform vec2 uOrigin;
  uniform float uBlock;
  void main() {
    vec2 c = uOrigin + gl_FragCoord.xy * uBlock;
    vec4 s = vec4(0.0);
    for (int i = -2; i <= 2; i++)
      for (int j = -2; j <= 2; j++)
        s += texture2D(uScene, (c + vec2(float(i), float(j)) * uBlock * 0.2) / uRes);
    gl_FragColor = s / 25.0;
  }
`;

const FINAL_FRAG = /* glsl */ `
  uniform sampler2D uScene;
  uniform sampler2D uSensor;
  uniform vec2 uRes;
  uniform vec2 uOrigin;
  uniform float uBlock;
  uniform float uScan;
  vec3 encode(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
  void main() {
    vec2 p = gl_FragCoord.xy;
    vec4 c = texture2D(uScene, p / uRes);
    if (uScan > 0.0) {
      vec2 cell = floor((p - uOrigin) / uBlock);
      float y = 1.0 - (uOrigin.y + (cell.y + 0.5) * uBlock) / uRes.y;
      if (y < uScan) c = texelFetch(uSensor, ivec2(cell), 0);
    }
    gl_FragColor = c.a > 0.0 ? vec4(encode(c.rgb / c.a) * c.a, c.a) : vec4(0.0);
  }
`;

const linear = (hex: string) => {
  const c = new THREE.Color().setStyle(hex, THREE.SRGBColorSpace);
  return [c.r, c.g, c.b] as const;
};

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => v * v * (3 - 2 * v);
const easeInOut = (v: number) => (v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const logMix = (a: number, b: number, t: number) => Math.exp(mix(Math.log(a), Math.log(b), t));

const bend = (y: number) => 32 + 9.5 * Math.sin((2 * Math.PI * (y - 5)) / 118);
const bendAngle = (y: number) => Math.atan2(0.2, bend(y + 0.1) - bend(y - 0.1));

/** Jarak s sepanjang papan (termasuk celah antarpetak) menjadi baris petak dan y lokal. */
function along(s: number): { row: number; y: number } {
  const row = Math.min(ROWS - 1, Math.max(0, Math.floor(s / STEP)));
  return { row, y: s - row * STEP };
}

interface Mover {
  mesh: number;
  slot: number;
  kind: "road" | "barge" | "sail";
  s: number;
  off: number;
  dir: 1 | -1;
  speed: number;
  tile: number;
  x: number;
  y: number;
  sx: number;
  sz: number;
  rz: number;
}

interface MovingGroup {
  a: THREE.InstancedBufferAttribute;
  b: THREE.InstancedBufferAttribute;
}

export class LandWorld {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera();
  private quadScene = new THREE.Scene();
  private quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private quad: THREE.Mesh;
  private sensorMat: THREE.ShaderMaterial;
  private finalMat: THREE.ShaderMaterial;
  private rt: THREE.WebGLRenderTarget;
  private sensor: THREE.WebGLRenderTarget;
  private shared: Record<string, THREE.IUniform>;
  private movers: Mover[] = [];
  private groups: MovingGroup[] = [];
  private puffs: THREE.InstancedBufferAttribute;
  private lift = new Float32Array(COLS * ROWS);
  private show = new Float32Array(COLS * ROWS);
  private hoverLift = new Float32Array(COLS * ROWS);
  private hoverSpeed = new Float32Array(COLS * ROWS);
  private clouds: Array<{ x: number; y: number; z: number; r: number; v: number }> = [];
  private disposables: Array<{ dispose: () => void }> = [];

  private width = 1;
  private height = 1;
  private dpr = 1;
  private time = 0;
  private introTime = 0;
  private ascent = 0;
  private scan = 0;
  private pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  private hovered = -1;
  private framing: Framing = { x: 0.7, y: 0.58, span: 340 };

  constructor(
    private canvas: HTMLCanvasElement,
    private data: WorldData,
    images: WorldImages,
    private introDuration = 1.9,
  ) {
    const renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: true,
      powerPreference: "high-performance",
    });
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(1);
    this.renderer = renderer;

    const target = (samples: number, filter: THREE.MagnificationTextureFilter) =>
      new THREE.WebGLRenderTarget(4, 4, {
        samples,
        depthBuffer: samples > 0,
        minFilter: filter,
        magFilter: filter,
        generateMipmaps: false,
        colorSpace: THREE.SRGBColorSpace,
      });
    this.rt = target(4, THREE.LinearFilter);
    this.sensor = target(0, THREE.NearestFilter);
    this.disposables.push(this.rt, this.sensor);

    const texture = (image: WorldImages["ground"], srgb: boolean) => {
      const t = new THREE.Texture(image as HTMLImageElement);
      t.flipY = false;
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.generateMipmaps = srgb;
      t.minFilter = srgb ? THREE.LinearMipmapLinearFilter : THREE.NearestFilter;
      t.magFilter = srgb ? THREE.LinearFilter : THREE.NearestFilter;
      if (srgb) t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      t.needsUpdate = true;
      this.disposables.push(t);
      return t;
    };

    const tilePos = Array.from({ length: COLS * ROWS }, (_, i) => {
      const col = i % COLS;
      const row = Math.floor(i / COLS);
      return new THREE.Vector2(-BOARD_W / 2 + col * STEP, BOARD_H / 2 - TILE - row * STEP);
    });

    this.shared = {
      uTile: { value: tilePos },
      uLift: { value: this.lift },
      uShow: { value: this.show },
      uLight: { value: texture(images.light, false) },
      uMap: { value: texture(images.ground, true) },
      uLmax: { value: data.lmax },
      uSun: { value: SUN },
      uTime: { value: 0 },
      uHaze: { value: new THREE.Vector3(0.55, 0.72, 0.9) },
      uHazeAmt: { value: 0 },
      uPage: { value: new THREE.Vector3(...linear("#d3e1ea")) },
      uCloud: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 1, 0)) },
      uCloudAmt: { value: 1 },
    };

    this.buildGround();
    this.buildStatic();
    this.buildMoving();
    this.puffs = this.buildPuffs();

    this.sensorMat = this.material({
      vertexShader: QUAD_VERT,
      fragmentShader: SENSOR_FRAG,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uScene: { value: this.rt.texture },
        uRes: { value: new THREE.Vector2() },
        uOrigin: { value: new THREE.Vector2() },
        uBlock: { value: 1 },
      },
    });
    this.finalMat = this.material({
      vertexShader: QUAD_VERT,
      fragmentShader: FINAL_FRAG,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uScene: { value: this.rt.texture },
        uSensor: { value: this.sensor.texture },
        uRes: { value: new THREE.Vector2() },
        uOrigin: { value: new THREE.Vector2() },
        uBlock: { value: 1 },
        uScan: { value: 0 },
      },
    });
    const quadGeo = new THREE.PlaneGeometry(2, 2);
    this.disposables.push(quadGeo);
    this.quad = new THREE.Mesh(quadGeo, this.finalMat);
    this.quad.frustumCulled = false;
    this.quadScene.add(this.quad);

    this.camera.matrixAutoUpdate = false;
    this.camera.matrixWorldAutoUpdate = false;
  }

  // ---------- geometri ----------

  private material(parameters: THREE.ShaderMaterialParameters): THREE.ShaderMaterial {
    const m = new THREE.ShaderMaterial({ blending: THREE.NoBlending, ...parameters });
    this.disposables.push(m);
    return m;
  }

  private add(geometry: THREE.BufferGeometry, material: THREE.Material, order: number): void {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    mesh.matrixAutoUpdate = false;
    this.scene.add(mesh);
  }

  private protoGeometry(name: string): THREE.InstancedBufferGeometry {
    const { p, n, c, m, i } = this.data.protos[name]!;
    const palette = this.data.pal.map(linear);
    const g = new THREE.InstancedBufferGeometry();
    const tint = new Float32Array(c.length * 3);
    c.forEach((k, v) => tint.set(palette[k]!, v * 3));
    g.setAttribute("position", new THREE.BufferAttribute(Float32Array.from(p, (v) => v / 1000), 3));
    g.setAttribute("normal", new THREE.BufferAttribute(Float32Array.from(n, (v) => v / 100), 3));
    g.setAttribute("tint", new THREE.BufferAttribute(tint, 3));
    g.setAttribute("mask", new THREE.BufferAttribute(Float32Array.from(m), 1));
    g.setIndex(i);
    this.disposables.push(g);
    return g;
  }

  private buildGround(): void {
    const ring = this.data.ring;
    const count = ring.length / 2;
    const position: number[] = [];
    const uv: number[] = [];
    const tile: number[] = [];
    const kind: number[] = [];
    const index: number[] = [];
    this.data.tiles.forEach((cls, t) => {
      const col = t % COLS;
      const row = Math.floor(t / COLS);
      const base = position.length / 3;
      // 1.0..1.2 = sungai pada baris ke-n dari selatan, 2 = laut
      const k = cls === "River" ? 1 + (ROWS - 1 - row) / 10 : cls === "SeaLake" ? 2 : 0;
      const push = (x: number, y: number) => {
        position.push(x, y, 0);
        uv.push((col + x / TILE) / COLS, (row + 1 - y / TILE) / ROWS);
        tile.push(t);
        kind.push(k);
      };
      push(TILE / 2, TILE / 2);
      for (let i = 0; i < count; i++) push(ring[i * 2]! / 100, ring[i * 2 + 1]! / 100);
      for (let i = 0; i < count; i++) index.push(base, base + 1 + i, base + 1 + ((i + 1) % count));
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute("aTile", new THREE.Float32BufferAttribute(tile, 1));
    g.setAttribute("aKind", new THREE.Float32BufferAttribute(kind, 1));
    g.setIndex(index);
    this.disposables.push(g);
    this.add(g, this.material({ vertexShader: GROUND_VERT, fragmentShader: GROUND_FRAG, uniforms: this.shared }), 0);
  }

  private buildStatic(): void {
    const palette = this.data.pal.map(linear);
    const swaying: Record<string, number> = { tree: 0.022, pine: 0.03, orange: 0.02, tuft: 0.075, bush: 0.02 };
    for (const [name, { b, n, d }] of Object.entries(this.data.inst)) {
      const g = this.protoGeometry(name);
      const a = new Float32Array(n * 4);
      const s = new Float32Array(n * 4);
      const c = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const o = i * 9;
        a.set([d[o]!, d[o + 1]! / 100, d[o + 2]! / 100, d[o + 3]! / 100], i * 4);
        s.set([d[o + 4]! / 100, d[o + 5]! / 100, d[o + 6]! / 100, d[o + 7]! / 1000], i * 4);
        c.set(palette[d[o + 8]!]!, i * 3);
      }
      g.setAttribute("iA", new THREE.InstancedBufferAttribute(a, 4));
      g.setAttribute("iB", new THREE.InstancedBufferAttribute(s, 4));
      g.setAttribute("iC", new THREE.InstancedBufferAttribute(c, 3));
      g.instanceCount = n;
      this.add(
        g,
        this.material({
          vertexShader: OBJECT_VERT,
          fragmentShader: OBJECT_FRAG,
          uniforms: { ...this.shared, uBase: { value: b }, uCount: { value: n }, uSway: { value: swaying[name] ?? 0 } },
        }),
        2,
      );
    }
  }

  private buildMoving(): void {
    const palette = this.data.pal.map(linear);
    const byProto = new Map<string, MoveRow[]>();
    for (const row of this.data.move) byProto.set(row[1], [...(byProto.get(row[1]) ?? []), row]);

    for (const [name, rows] of byProto) {
      const mesh = this.groups.length;
      const g = this.protoGeometry(name);
      const c = new Float32Array(rows.length * 3);
      rows.forEach((r, slot) => {
        const [tile, , x100, y100, sx, sz, rz, color] = r;
        c.set(palette[color]!, slot * 3);
        const x = x100 / 100;
        const y = y100 / 100;
        const row = ROWS - 1 - Math.floor(tile / COLS);
        const onRoad = name === "car" || name === "truck";
        const local = y + (row - 1) * TILE;
        const raw = (x - bend(local)) / Math.sin(bendAngle(local));
        const off = onRoad ? LANES.reduce((m, l) => (Math.abs(l - raw) < Math.abs(m - raw) ? l : m)) : raw;
        this.movers.push({
          mesh,
          slot,
          kind: onRoad ? "road" : name === "barge" ? "barge" : "sail",
          s: row * STEP + y,
          off,
          dir: onRoad ? (off > 0 ? 1 : -1) : -1,
          speed: onRoad ? (Math.abs(off) > 3 ? 8.4 : 11.6) : 2.3,
          tile,
          x,
          y,
          sx: sx / 100,
          sz: sz / 100,
          rz: rz / 1000,
        });
      });
      const a = new THREE.InstancedBufferAttribute(new Float32Array(rows.length * 4), 4).setUsage(THREE.DynamicDrawUsage);
      const b = new THREE.InstancedBufferAttribute(new Float32Array(rows.length * 4), 4).setUsage(THREE.DynamicDrawUsage);
      g.setAttribute("iA", a);
      g.setAttribute("iB", b);
      g.setAttribute("iC", new THREE.InstancedBufferAttribute(c, 3));
      g.instanceCount = rows.length;
      this.groups.push({ a, b });
      const uniforms = { ...this.shared, uBase: { value: 0 }, uCount: { value: 0 }, uSway: { value: 0 } };
      this.add(
        g,
        this.material({
          vertexShader: OBJECT_VERT,
          fragmentShader: OBJECT_FRAG,
          uniforms,
          defines: { SHADOW: "" },
          // Kalikan warna di bawahnya; kedalaman mencegah bayangan bertumpuk dua kali.
          blending: THREE.CustomBlending,
          blendSrc: THREE.ZeroFactor,
          blendDst: THREE.SrcColorFactor,
          blendSrcAlpha: THREE.ZeroFactor,
          blendDstAlpha: THREE.OneFactor,
          depthFunc: THREE.LessDepth,
        }),
        1,
      );
      this.add(g, this.material({ vertexShader: OBJECT_VERT, fragmentShader: OBJECT_FRAG, uniforms, defines: { MOVING: "" } }), 2);
    }
  }

  private buildPuffs(): THREE.InstancedBufferAttribute {
    const g = this.protoGeometry("puff");
    this.clouds = [
      { x: -34, y: 122, z: 46, r: 18, v: 1.1 },
      { x: 62, y: 128, z: 60, r: 22, v: 0.9 },
      { x: 158, y: 70, z: 62, r: 16, v: 1.0 },
      { x: -172, y: -30, z: 40, r: 13, v: 1.2 },
    ];
    const a = new THREE.InstancedBufferAttribute(new Float32Array((this.clouds.length * 7 + 12) * 4), 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute("iA", a);
    g.instanceCount = this.clouds.length * 7 + 12;
    this.add(g, this.material({ vertexShader: PUFF_VERT, fragmentShader: PUFF_FRAG, uniforms: this.shared }), 3);
    return a;
  }

  // ---------- kendali dari luar ----------

  resize(width: number, height: number, dpr: number, framing: Framing): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.dpr = dpr;
    this.framing = framing;
    const w = Math.round(this.width * dpr);
    const h = Math.round(this.height * dpr);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.renderer.setSize(w, h, false);
      this.rt.setSize(w, h);
    }
  }

  /** ascent: 0 = dekat, 1 = tepat di atas; scan: bagian layar yang sudah direkam sensor. */
  setStory(ascent: number, scan: number): void {
    this.ascent = clamp01(ascent);
    this.scan = clamp01(scan);
  }

  setPointer(x: number, y: number): void {
    this.pointer.tx = x;
    this.pointer.ty = y;
  }

  setHovered(tile: number): void {
    this.hovered = tile;
  }

  setPageColor(r: number, g: number, b: number): void {
    const c = new THREE.Color().setRGB(r, g, b, THREE.SRGBColorSpace);
    (this.shared.uPage!.value as THREE.Vector3).set(c.r, c.g, c.b);
  }

  skipIntro(): void {
    this.introTime = this.introDuration + 1;
  }

  get introDone(): boolean {
    return this.introTime >= this.introDuration;
  }

  /** Piksel CSS per unit saat kamera tepat di atas papan. */
  private nadirScale(): { scale: number; portrait: boolean } {
    const portrait = this.height > this.width;
    const w = portrait ? BOARD_H : BOARD_W;
    const h = portrait ? BOARD_W : BOARD_H;
    const px = Math.max(this.width / (w - 1.5), this.height / (h - 1.5)) * this.dpr;
    return { scale: Math.ceil(px) / this.dpr, portrait };
  }

  private updateCamera(): void {
    const t = easeInOut(this.ascent);
    const { scale, portrait } = this.nadirScale();
    const near = 1 - t;
    const az = THREE.MathUtils.degToRad(mix(206, portrait ? 270 : 180, t) + this.pointer.x * 3.2 * near);
    const el = THREE.MathUtils.degToRad(Math.min(90, mix(34, 90, t) - this.pointer.y * 2.2 * near));
    const fov = THREE.MathUtils.degToRad(logMix(21, 3, t));
    const span = logMix(this.framing.span, this.height / scale, t);
    const dist = span / 2 / Math.tan(fov / 2);

    const d = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.cos(az) * Math.cos(el), Math.sin(el));
    const r = new THREE.Vector3(-Math.cos(az), Math.sin(az), 0);
    const u = new THREE.Vector3().crossVectors(d, r);
    const cam = this.camera;
    cam.matrixWorld.makeBasis(r, u, d).setPosition(d.x * dist, d.y * dist, d.z * dist);
    cam.matrixWorldInverse.copy(cam.matrixWorld).invert();

    cam.fov = THREE.MathUtils.radToDeg(fov);
    cam.aspect = this.width / this.height;
    cam.near = Math.max(1, dist - 330);
    cam.far = dist + 330;
    cam.updateProjectionMatrix();
    // Geser lensa supaya papan duduk di tempat yang diminta tata letak tanpa mengubah perspektifnya.
    const k = 1 - smooth(clamp01(this.ascent * 1.05));
    cam.projectionMatrix.elements[8]! -= (this.framing.x * 2 - 1) * k;
    cam.projectionMatrix.elements[9]! -= (1 - this.framing.y * 2) * k;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  }

  /** Posisi layar (px CSS) sebuah titik di atas petak. */
  project(tile: number, z = 12): { x: number; y: number } {
    const pos = (this.shared.uTile!.value as THREE.Vector2[])[tile]!;
    const v = new THREE.Vector3(pos.x + TILE / 2, pos.y + TILE / 2, z + this.lift[tile]!);
    v.applyMatrix4(this.camera.matrixWorldInverse).applyMatrix4(this.camera.projectionMatrix);
    return { x: ((v.x + 1) / 2) * this.width, y: ((1 - v.y) / 2) * this.height };
  }

  /** Petak di bawah kursor, atau -1. */
  pick(x: number, y: number): number {
    const a = new THREE.Vector3((x / this.width) * 2 - 1, 1 - (y / this.height) * 2, -1);
    const b = a.clone().setZ(1);
    for (const p of [a, b]) p.applyMatrix4(this.camera.projectionMatrixInverse).applyMatrix4(this.camera.matrixWorld);
    const dir = b.sub(a);
    if (Math.abs(dir.z) < 1e-6) return -1;
    const k = -a.z / dir.z;
    const wx = a.x + dir.x * k + BOARD_W / 2;
    const wy = BOARD_H / 2 - (a.y + dir.y * k);
    const col = Math.floor(wx / STEP);
    const row = Math.floor(wy / STEP);
    if (col < 0 || row < 0 || col >= COLS || row >= ROWS) return -1;
    return wx - col * STEP > TILE || wy - row * STEP > TILE ? -1 : row * COLS + col;
  }

  tileClass(tile: number): string {
    return this.data.tiles[tile] ?? "";
  }

  // ---------- animasi ----------

  private updateTiles(dt: number): void {
    this.introTime += dt;
    for (let i = 0; i < COLS * ROWS; i++) {
      const col = i % COLS;
      const row = Math.floor(i / COLS);
      // Mulai dari sungai dan jalan raya, lalu menyebar keluar.
      const delay = (Math.abs(col - 2.5) - 0.5) * 0.17 + (ROWS - 1 - row) * 0.12;
      const t = clamp01((this.introTime - delay) / 1.05);
      const rise = 1 - Math.pow(1 - t, 4);
      const settle = Math.sin(clamp01((t - 0.35) / 0.65) * Math.PI) * 2.4 * (1 - t);
      const goal = i === this.hovered && this.ascent < 0.12 ? 6 : 0;
      this.hoverSpeed[i]! += ((goal - this.hoverLift[i]!) * 190 - this.hoverSpeed[i]! * 19) * dt;
      this.hoverLift[i]! += this.hoverSpeed[i]! * dt;
      this.lift[i] = -62 * (1 - rise) + settle + this.hoverLift[i]!;
      this.show[i] = smooth(clamp01(t * 1.7));
    }
  }

  private updateMovers(dt: number): void {
    const length = ROWS * STEP - GAP;
    for (const m of this.movers) {
      const g = this.groups[m.mesh]!;
      let { tile, x, y, rz } = m;
      let k = 1;
      let z = 0.05;
      if (m.kind === "sail") {
        const ph = this.time * 0.35 + m.x;
        if (this.data.tiles[tile] === "River") {
          y += Math.sin(ph * 0.6) * 2.2;
          x += Math.sin(ph * 0.6) * 0.5;
        } else {
          x += Math.cos(ph * 0.5) * 2.2;
          y += Math.sin(ph * 0.5) * 1.6;
        }
        rz += Math.sin(ph) * 0.12;
        z += Math.sin(this.time * 1.6 + m.x) * 0.09;
      } else {
        m.s += m.dir * m.speed * dt;
        if (m.s > length + 3) m.s = -3;
        if (m.s < -3) m.s = length + 3;
        const p = along(m.s);
        const local = p.y + (p.row - 1) * TILE;
        const a = bendAngle(local);
        tile = (ROWS - 1 - p.row) * COLS + (m.kind === "road" ? ROAD_COL : RIVER_COL);
        x = bend(local) + m.off * Math.sin(a);
        y = p.y - m.off * Math.cos(a);
        rz = m.dir > 0 ? a : a + Math.PI;
        // Muncul dan hilang halus di tepi papan.
        k = smooth(clamp01(Math.min(m.s - 0.5, length - 0.5 - m.s) / 4));
      }
      g.a.setXYZW(m.slot, tile, x, y, z);
      g.b.setXYZW(m.slot, m.sx * k, m.sx * k, m.sz * k, rz);
    }
    for (const g of this.groups) {
      g.a.needsUpdate = true;
      g.b.needsUpdate = true;
    }
  }

  private updatePuffs(dt: number): void {
    const amount = smooth(clamp01(1 - this.ascent * 4)) * smooth(clamp01((this.introTime - 0.9) / 1.2));
    this.shared.uCloudAmt!.value = amount;
    const shadow = this.shared.uCloud!.value as THREE.Vector4[];
    const shape = [
      [0, 0, 0, 1],
      [0.62, 0.1, -0.08, 0.74],
      [-0.6, -0.08, -0.1, 0.7],
      [0.2, 0.3, 0.16, 0.66],
      [-0.26, -0.24, 0.1, 0.62],
      [1.02, -0.02, -0.2, 0.46],
      [-0.98, 0.1, -0.2, 0.44],
    ] as const;
    let slot = 0;
    this.clouds.forEach((c, i) => {
      c.x += c.v * dt;
      if (c.x > BOARD_W / 2 + 60) c.x = -BOARD_W / 2 - 60;
      // Mengecil di tepi papan, jadi awan tidak meloncat saat berputar kembali.
      const edge = smooth(clamp01((BOARD_W / 2 + 58 - Math.abs(c.x)) / 46));
      const r = c.r * edge * amount;
      const bob = Math.sin(this.time * 0.4 + i * 2) * 1.2;
      for (const [x, y, z, s] of shape) this.puffs.setXYZW(slot++, c.x + x * r, c.y + y * r, c.z + bob + z * r, s * r);
      shadow[i]!.set(c.x - (SUN.x / SUN.z) * c.z, c.y - (SUN.y / SUN.z) * c.z, Math.max(0.01, r * 1.15), 0);
    });
    // Asap dari dua cerobong di petak industri.
    const pos = (this.shared.uTile!.value as THREE.Vector2[])[4]!;
    for (let j = 0; j < 12; j++) {
      const chimney = j % 2;
      const t = (this.time * 0.16 + j / 12) % 1;
      const top = chimney ? 15.4 : 19.4;
      const s = 3.6 * Math.sin(Math.PI * Math.pow(t, 0.7)) * amount;
      this.puffs.setXYZW(
        slot++,
        pos.x + 38.8 - t * 9 + Math.sin(t * 9 + j) * 0.6,
        pos.y + (chimney ? 41.2 : 47.6) + t * 4,
        top + t * 15 + this.lift[4]!,
        Math.max(0, s),
      );
    }
    this.puffs.needsUpdate = true;
  }

  render(dt: number): void {
    const step = Math.min(dt, 0.05);
    this.time += step;
    this.shared.uTime!.value = this.time;
    this.shared.uHazeAmt!.value = 0.11 * smooth(this.ascent);
    this.pointer.x += (this.pointer.tx - this.pointer.x) * (1 - Math.exp(-4 * step));
    this.pointer.y += (this.pointer.ty - this.pointer.y) * (1 - Math.exp(-4 * step));
    this.updateTiles(step);
    this.updateMovers(step);
    this.updatePuffs(step);
    this.updateCamera();

    const { renderer } = this;
    renderer.setRenderTarget(this.rt);
    renderer.clear();
    renderer.render(this.scene, this.camera);

    const w = this.rt.width;
    const h = this.rt.height;
    const f = this.finalMat.uniforms;
    f.uScan!.value = this.scan;
    f.uRes!.value.set(w, h);
    if (this.scan > 0) {
      const { scale, portrait } = this.nadirScale();
      const block = scale * this.dpr;
      // Sudut papan jatuh tepat di batas sel, jadi setiap petak menjadi 64 × 64 piksel.
      const bw = (portrait ? BOARD_H : BOARD_W) * block;
      const bh = (portrait ? BOARD_W : BOARD_H) * block;
      const ox = (w - bw) / 2;
      const oy = (h - bh) / 2;
      const origin = new THREE.Vector2(ox - Math.ceil(ox / block) * block, oy - Math.ceil(oy / block) * block);
      const cw = Math.ceil((w - origin.x) / block) + 1;
      const ch = Math.ceil((h - origin.y) / block) + 1;
      if (this.sensor.width !== cw || this.sensor.height !== ch) this.sensor.setSize(cw, ch);
      const s = this.sensorMat.uniforms;
      s.uRes!.value.set(w, h);
      s.uOrigin!.value.copy(origin);
      s.uBlock!.value = block;
      f.uOrigin!.value.copy(origin);
      f.uBlock!.value = block;
      this.quad.material = this.sensorMat;
      renderer.setRenderTarget(this.sensor);
      renderer.render(this.quadScene, this.quadCamera);
    }
    this.quad.material = this.finalMat;
    renderer.setRenderTarget(null);
    renderer.render(this.quadScene, this.quadCamera);
  }

  dispose(): void {
    for (const d of this.disposables) d.dispose();
    this.renderer.dispose();
  }
}
