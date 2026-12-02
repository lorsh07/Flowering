// 절차적 꽃 모델 라이브러리.
// 꽃잎·잎을 실제 곡면(오목하게 말리고 끝이 젖혀지는 면)으로 만들고,
// 꽃 종류마다 꽃잎 배치 규칙(나선·겹·방사형)을 달리해 형태를 만든다.
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Flower } from "../../shared/catalog";

// ─────────────────────────────────────────────────────────────
// 유틸
// ─────────────────────────────────────────────────────────────
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shade(hex: string, amount: number) {
  const c = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  c.setHSL(hsl.h, hsl.s, THREE.MathUtils.clamp(hsl.l + amount, 0, 1));
  return `#${c.getHexString()}`;
}

const GOLDEN = 2.399963;

// ─────────────────────────────────────────────────────────────
// 꽃잎 · 잎 지오메트리
// ─────────────────────────────────────────────────────────────
export interface PetalSpec {
  len: number;
  wid: number;
  /** 가장자리가 안쪽(-Z)으로 말리는 정도 */
  cup: number;
  /** 끝이 바깥(+Z)으로 젖혀지는 정도 (음수면 안쪽으로 오므림) */
  curl: number;
  tip?: "round" | "point" | "oval";
  /** 가장자리 물결 */
  ruffle?: number;
  /** 밑동 밝기 (0~1, 낮을수록 밑동이 어두움) */
  base?: number;
  seed?: number;
}

const geoCache = new Map<string, THREE.BufferGeometry>();

/**
 * 원점이 꽃잎 밑동, +Y 방향으로 자라는 꽃잎. 꽃 중심은 -Z 쪽에 있다고 가정한다.
 * 정점 색은 밝기(회색)로만 넣고 실제 색은 재질 색과 곱해진다.
 */
export function petalGeometry(spec: PetalSpec): THREE.BufferGeometry {
  const key = JSON.stringify(spec);
  const hit = geoCache.get(key);
  if (hit) return hit;
  const { len, wid, cup, curl, tip = "round", ruffle = 0, base = 0.62, seed = 1 } = spec;
  const SL = 12;
  const SW = 9;
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const rand = rng(seed * 977 + 13);
  const phase = rand() * 10;
  for (let i = 0; i <= SL; i++) {
    const u = i / SL;
    let wp: number;
    if (tip === "point") wp = Math.pow(Math.sin(Math.PI * Math.pow(u, 0.72)), 0.9);
    else if (tip === "oval") wp = Math.pow(Math.sin(Math.PI * u), 0.75);
    else wp = Math.pow(Math.sin(Math.PI * Math.min(0.999, 0.12 + Math.pow(u, 0.8) * 0.88)), 0.5) * (0.45 + 0.55 * Math.min(1, u * 2.2));
    wp = Math.max(wp, 0.04);
    for (let j = 0; j <= SW; j++) {
      const v = (j / SW) * 2 - 1;
      const x = v * (wid / 2) * wp;
      let y = u * len;
      let z = -cup * wid * 0.55 * wp * v * v;
      z += curl * len * Math.pow(u, 2.4) * 0.7;
      y -= Math.abs(curl) * len * Math.pow(u, 3) * 0.22;
      if (ruffle) z += ruffle * len * 0.05 * Math.sin(v * 6.5 + phase + u * 3) * Math.pow(u, 1.5);
      pos.push(x, y, z);
      const b = THREE.MathUtils.clamp(base + (1 - base) * Math.pow(u, 0.55) + Math.abs(v) * 0.04, 0, 1.05);
      col.push(b, b, b);
    }
  }
  for (let i = 0; i < SL; i++)
    for (let j = 0; j < SW; j++) {
      const a = i * (SW + 1) + j;
      const b = a + 1;
      const c = a + SW + 1;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  geoCache.set(key, g);
  return g;
}

/** 작은 4~5장 꽃(수국·스토크 꽃송이)을 한 덩어리 지오메트리로 */
function floretGeometry(n: number, spec: PetalSpec, tilt: number): THREE.BufferGeometry {
  const key = `floret|${n}|${tilt}|${JSON.stringify(spec)}`;
  const hit = geoCache.get(key);
  if (hit) return hit;
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < n; i++) {
    const g = petalGeometry(spec).clone();
    const m = new THREE.Matrix4()
      .makeRotationY((i / n) * Math.PI * 2)
      .multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.002))
      .multiply(new THREE.Matrix4().makeRotationX(tilt));
    g.applyMatrix4(m);
    parts.push(g);
  }
  const merged = mergeGeometries(parts)!;
  merged.computeVertexNormals();
  geoCache.set(key, merged);
  return merged;
}

const SPHERE = new THREE.SphereGeometry(1, 16, 12);
const SPHERE_LOW = new THREE.SphereGeometry(1, 8, 6);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 6);

// ─────────────────────────────────────────────────────────────
// 재질
// ─────────────────────────────────────────────────────────────
const matCache = new Map<string, THREE.Material>();

/** 꽃잎: 벨벳 같은 광택(sheen)이 있는 양면 재질 */
export function petalMat(hex: string) {
  const key = `petal|${hex}`;
  let m = matCache.get(key);
  if (!m) {
    const c = new THREE.Color(hex);
    m = new THREE.MeshPhysicalMaterial({
      color: c,
      vertexColors: true,
      roughness: 0.55,
      sheen: 1,
      sheenRoughness: 0.45,
      sheenColor: c.clone().lerp(new THREE.Color("#ffffff"), 0.55),
      side: THREE.DoubleSide,
    });
    matCache.set(key, m);
  }
  return m;
}

/** 꽃잎 색이지만 정점 색이 없는 지오메트리(구 등)에 쓰는 재질 */
export function budMat(hex: string) {
  const key = `bud|${hex}`;
  let m = matCache.get(key);
  if (!m) {
    const c = new THREE.Color(hex);
    m = new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.55, sheen: 1, sheenRoughness: 0.45, sheenColor: c.clone().lerp(new THREE.Color("#ffffff"), 0.55) });
    matCache.set(key, m);
  }
  return m;
}

export function leafMat(hex: string, rough = 0.5) {
  const key = `leaf|${hex}|${rough}`;
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color: hex, vertexColors: true, roughness: rough, side: THREE.DoubleSide });
    matCache.set(key, m);
  }
  return m;
}

export function solidMat(hex: string, rough = 0.7) {
  const key = `solid|${hex}|${rough}`;
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color: hex, roughness: rough });
    matCache.set(key, m);
  }
  return m;
}

const STEM = "#5C8445";

// ─────────────────────────────────────────────────────────────
// 꽃잎 배치
// ─────────────────────────────────────────────────────────────
interface Placement {
  /** 둘레 방향 각도 */
  a: number;
  /** 바깥으로 벌어지는 각도 (0=곧게, π/2=수평) */
  tilt: number;
  /** 중심에서의 거리 */
  r: number;
  /** 높이 */
  y: number;
  s: number;
  geo: THREE.BufferGeometry;
  mat: THREE.Material;
}

function Petals({ list }: { list: Placement[] }) {
  return (
    <>
      {list.map((p, i) => (
        <group key={i} rotation={[0, p.a, 0]}>
          <group position={[0, p.y, p.r]} rotation={[p.tilt, 0, 0]} scale={p.s}>
            <mesh geometry={p.geo} material={p.mat} castShadow />
          </group>
        </group>
      ))}
    </>
  );
}

/** 같은 지오메트리를 여러 번 — InstancedMesh */
function Instances({ geo, mat, matrices, colors }: { geo: THREE.BufferGeometry; mat: THREE.Material; matrices: THREE.Matrix4[]; colors?: THREE.Color[] }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    matrices.forEach((mx, i) => m.setMatrixAt(i, mx));
    if (colors) colors.forEach((c, i) => m.setColorAt(i, c));
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
  }, [matrices, colors]);
  return <instancedMesh ref={ref} args={[geo, mat, matrices.length]} castShadow />;
}

function orient(pos: THREE.Vector3, normal: THREE.Vector3, scale: number, spin = 0) {
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal.clone().normalize());
  q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), spin));
  return new THREE.Matrix4().compose(pos, q, new THREE.Vector3(scale, scale, scale));
}

function Sepals({ n = 5, color = "#4F7A3A", len = 0.05, y = -0.02 }: { n?: number; color?: string; len?: number; y?: number }) {
  const geo = petalGeometry({ len, wid: len * 0.38, cup: 0.3, curl: 0.4, tip: "point", base: 0.8 });
  const list: Placement[] = Array.from({ length: n }, (_, i) => ({ a: (i / n) * Math.PI * 2 + 0.3, tilt: 1.9, r: 0.012, y, s: 1, geo, mat: leafMat(color) }));
  return (
    <>
      <Petals list={list} />
      <mesh geometry={SPHERE} material={solidMat(color, 0.6)} position={[0, y - 0.005, 0]} scale={[0.022, 0.02, 0.022]} />
    </>
  );
}

// ─────────────────────────────────────────────────────────────
// 꽃 종류별 머리
// ─────────────────────────────────────────────────────────────

/** 장미형: 황금각 나선으로 꽃잎이 안쪽은 오므리고 바깥은 벌어짐 */
function rosePlacements(color: string, seed: number, o: { n: number; open: number; size: number; ruffle?: number; tight?: number }): Placement[] {
  const rand = rng(seed);
  const variants = [0, 1, 2].map((k) =>
    petalGeometry({
      len: 0.1,
      wid: 0.125,
      cup: [1.0, 0.78, 0.5][k],
      curl: [-0.05, 0.08, 0.32][k],
      ruffle: o.ruffle ?? 0.25,
      base: 0.78,
      seed: seed + k,
    }),
  );
  const inner = petalMat(shade(color, -0.03));
  const mid = petalMat(color);
  const outer = petalMat(shade(color, 0.04));
  return Array.from({ length: o.n }, (_, i) => {
    const t = i / (o.n - 1);
    const k = t < 0.35 ? 0 : t < 0.72 ? 1 : 2;
    return {
      a: i * GOLDEN + (rand() - 0.5) * 0.25,
      tilt: (0.05 + Math.pow(t, 1.8) * o.open) * (1 + (rand() - 0.5) * 0.08),
      r: (o.tight ?? 0.004) + t * 0.024,
      y: -t * 0.022,
      s: (0.45 + t * 0.7) * o.size,
      geo: variants[k],
      mat: k === 0 ? inner : k === 1 ? mid : outer,
    };
  });
}

function Rose({ color, seed, size = 1, open = 1.12, n = 26, ruffle }: { color: string; seed: number; size?: number; open?: number; n?: number; ruffle?: number }) {
  const list = useMemo(() => rosePlacements(color, seed, { n, open, size, ruffle }), [color, seed, n, open, size, ruffle]);
  return (
    <>
      <mesh geometry={SPHERE} material={budMat(shade(color, -0.04))} position={[0, 0.03 * size, 0]} scale={[0.02 * size, 0.035 * size, 0.02 * size]} />
      <Petals list={list} />
      <Sepals len={0.055 * size} y={-0.03 * size} />
    </>
  );
}

/** 작약·라넌큘러스·카네이션: 꽃잎이 아주 많은 겹꽃 */
function Peony({ color, seed, kind }: { color: string; seed: number; kind: "peony" | "ranunculus" | "carnation" }) {
  const list = useMemo(() => {
    const rand = rng(seed);
    const cfg = {
      peony: { n: 52, open: 1.08, sMin: 0.45, sMax: 1.15, len: 0.11, wid: 0.11, cup: 0.85, ruffle: 0.6, rMax: 0.05 },
      ranunculus: { n: 60, open: 1.2, sMin: 0.3, sMax: 0.8, len: 0.1, wid: 0.11, cup: 0.95, ruffle: 0.15, rMax: 0.035 },
      carnation: { n: 40, open: 1.3, sMin: 0.45, sMax: 0.85, len: 0.09, wid: 0.1, cup: 0.45, ruffle: 2.4, rMax: 0.03 },
    }[kind];
    const geos = [0, 1, 2].map((k) => petalGeometry({ len: cfg.len, wid: cfg.wid, cup: cfg.cup - k * 0.18, curl: k * 0.1, ruffle: cfg.ruffle, base: 0.6, seed: seed + k * 7 }));
    const mats = [petalMat(shade(color, -0.08)), petalMat(color), petalMat(shade(color, 0.05))];
    return Array.from({ length: cfg.n }, (_, i) => {
      const t = i / (cfg.n - 1);
      const k = t < 0.4 ? 0 : t < 0.75 ? 1 : 2;
      return {
        a: i * GOLDEN + (rand() - 0.5) * 0.4,
        tilt: 0.1 + Math.pow(t, 1.3) * cfg.open + (rand() - 0.5) * 0.12,
        r: 0.004 + t * cfg.rMax,
        y: -t * 0.03 + (rand() - 0.5) * 0.006,
        s: cfg.sMin + t * (cfg.sMax - cfg.sMin),
        geo: geos[k],
        mat: mats[k],
      } as Placement;
    });
  }, [color, seed, kind]);
  return (
    <>
      <Petals list={list} />
      <Sepals len={0.05} y={-0.035} />
    </>
  );
}

function Tulip({ color, seed }: { color: string; seed: number }) {
  const list = useMemo(() => {
    const geoIn = petalGeometry({ len: 0.17, wid: 0.11, cup: 1, curl: -0.08, tip: "oval", base: 0.55, seed });
    const geoOut = petalGeometry({ len: 0.175, wid: 0.12, cup: 0.9, curl: 0.02, tip: "oval", base: 0.5, seed: seed + 1 });
    const rand = rng(seed);
    return [0, 1, 2, 3, 4, 5].map((i) => ({
      a: (i * Math.PI) / 3 + (rand() - 0.5) * 0.15,
      tilt: (i % 2 ? 0.2 : 0.1) + rand() * 0.05,
      r: i % 2 ? 0.02 : 0.012,
      y: -0.04,
      s: 1,
      geo: i % 2 ? geoOut : geoIn,
      mat: petalMat(i % 2 ? color : shade(color, -0.05)),
    }));
  }, [color, seed]);
  return <Petals list={list} />;
}

/** 거베라·마가렛·국화·해바라기: 가운데 원반 + 방사형 꽃잎 */
function Daisy({ flower, seed }: { flower: Flower; seed: number }) {
  const kind = flower.id === "sunflower" ? "sunflower" : flower.id === "gerbera" ? "gerbera" : flower.id === "mum-white" ? "mum" : "daisy";
  const { list, disc, discR, bumps } = useMemo(() => {
    const rand = rng(seed);
    const rings = {
      sunflower: [{ n: 24, len: 0.13, wid: 0.042, tilt: 1.42, curl: 0.12 }, { n: 24, len: 0.12, wid: 0.04, tilt: 1.3, curl: 0.05 }],
      gerbera: [{ n: 24, len: 0.105, wid: 0.03, tilt: 1.45, curl: 0.06 }, { n: 22, len: 0.07, wid: 0.022, tilt: 1.15, curl: 0 }],
      mum: [{ n: 18, len: 0.075, wid: 0.022, tilt: 1.35, curl: 0.15 }, { n: 16, len: 0.065, wid: 0.02, tilt: 1.0, curl: 0 }, { n: 14, len: 0.05, wid: 0.018, tilt: 0.6, curl: -0.1 }, { n: 10, len: 0.035, wid: 0.016, tilt: 0.3, curl: -0.2 }],
      daisy: [{ n: 20, len: 0.075, wid: 0.022, tilt: 1.48, curl: 0.05 }],
    }[kind];
    const discR = { sunflower: 0.075, gerbera: 0.035, mum: 0.012, daisy: 0.02 }[kind];
    const list: Placement[] = [];
    rings.forEach((rg, ri) => {
      const geo = petalGeometry({ len: rg.len, wid: rg.wid, cup: kind === "mum" ? 0.9 : 0.35, curl: rg.curl, tip: kind === "sunflower" ? "point" : "oval", base: 0.75, seed: seed + ri });
      const mat = petalMat(ri === 0 ? flower.hex : shade(flower.hex, kind === "sunflower" ? -0.06 : -0.03));
      for (let i = 0; i < rg.n; i++)
        list.push({
          a: (i / rg.n) * Math.PI * 2 + ri * (Math.PI / rg.n) + (rand() - 0.5) * 0.06,
          tilt: rg.tilt + (rand() - 0.5) * 0.1,
          r: discR * 0.85,
          y: 0.004 - ri * 0.002,
          s: 0.92 + rand() * 0.16,
          geo,
          mat,
        });
    });
    // 가운데 원반의 작은 돌기 (피보나치 배열)
    const nb = kind === "sunflower" ? 180 : kind === "gerbera" ? 70 : 30;
    const bumps: THREE.Matrix4[] = [];
    for (let i = 0; i < nb; i++) {
      const rr = Math.sqrt((i + 0.5) / nb) * discR * 0.95;
      const th = i * GOLDEN;
      const yy = 0.008 + discR * 0.4 * Math.sqrt(Math.max(0, 1 - (rr / discR) ** 2)) * 0.95;
      bumps.push(new THREE.Matrix4().compose(new THREE.Vector3(Math.cos(th) * rr, yy, Math.sin(th) * rr), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1).multiplyScalar(discR * (kind === "sunflower" ? 0.07 : 0.11))));
    }
    return { list, disc: flower.centerHex ?? "#E3B93C", discR, bumps };
  }, [flower, seed, kind]);
  return (
    <>
      <mesh geometry={SPHERE} material={solidMat(shade(disc, -0.05), 0.9)} position={[0, 0.008, 0]} scale={[discR, discR * 0.4, discR]} />
      <Instances geo={SPHERE_LOW} mat={solidMat(disc, 0.85)} matrices={bumps} />
      <Petals list={list} />
      <Sepals n={8} len={0.04} y={-0.012} />
    </>
  );
}

function Lily({ color, center, seed }: { color: string; center: string; seed: number }) {
  const list = useMemo(() => {
    const rand = rng(seed);
    const g1 = petalGeometry({ len: 0.21, wid: 0.09, cup: 0.35, curl: 0.8, tip: "point", base: 0.5, seed });
    const g2 = petalGeometry({ len: 0.2, wid: 0.075, cup: 0.35, curl: 0.85, tip: "point", base: 0.5, seed: seed + 3 });
    return Array.from({ length: 6 }, (_, i) => ({
      a: (i * Math.PI) / 3 + (rand() - 0.5) * 0.1,
      tilt: 0.55 + (i % 2) * 0.1,
      r: 0.008,
      y: -0.02,
      s: 1,
      geo: i % 2 ? g2 : g1,
      mat: petalMat(i % 2 ? color : shade(color, -0.02)),
    }));
  }, [color, seed]);
  return (
    <>
      <Petals list={list} />
      {Array.from({ length: 6 }, (_, i) => (
        <group key={i} rotation={[0, (i * Math.PI) / 3 + 0.3, 0.35]}>
          <mesh geometry={CYL} material={solidMat("#C9D99A")} position={[0, 0.06, 0]} scale={[0.0025, 0.12, 0.0025]} />
          <mesh geometry={SPHERE} material={solidMat(center, 0.8)} position={[0, 0.12, 0]} scale={[0.006, 0.014, 0.006]} />
        </group>
      ))}
      <mesh geometry={CYL} material={solidMat("#B9CC84")} position={[0, 0.07, 0]} scale={[0.004, 0.14, 0.004]} />
    </>
  );
}

/** 수국: 작은 4장 꽃을 반구 위에 빽빽하게 */
function Hydrangea({ color, seed }: { color: string; seed: number }) {
  const { matrices, colors } = useMemo(() => {
    const rand = rng(seed);
    const n = 130;
    const matrices: THREE.Matrix4[] = [];
    const colors: THREE.Color[] = [];
    const base = new THREE.Color(color);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const phi = Math.acos(1 - t * 1.35);
      const th = i * GOLDEN;
      const nrm = new THREE.Vector3(Math.sin(phi) * Math.cos(th), Math.cos(phi), Math.sin(phi) * Math.sin(th));
      const p = nrm.clone().multiply(new THREE.Vector3(0.17, 0.14, 0.17)).add(new THREE.Vector3(0, 0.03, 0));
      matrices.push(orient(p, nrm, 0.85 + rand() * 0.35, rand() * 6));
      const c = base.clone();
      const hsl = { h: 0, s: 0, l: 0 };
      c.getHSL(hsl);
      c.setHSL(hsl.h + (rand() - 0.5) * 0.05, hsl.s * (0.85 + rand() * 0.25), hsl.l + (rand() - 0.5) * 0.08);
      colors.push(c);
    }
    return { matrices, colors };
  }, [color, seed]);
  const geo = floretGeometry(4, { len: 0.032, wid: 0.032, cup: 0.25, curl: 0.1, base: 0.8 }, 1.4);
  const mat = useMemo(() => {
    const m = (petalMat("#ffffff") as THREE.MeshPhysicalMaterial).clone();
    m.vertexColors = true;
    return m;
  }, []);
  return (
    <>
      <mesh geometry={SPHERE} material={solidMat(shade(color, -0.12), 0.9)} position={[0, 0.02, 0]} scale={[0.15, 0.12, 0.15]} />
      <Instances geo={geo} mat={mat} matrices={matrices} colors={colors} />
    </>
  );
}

/** 안개꽃·스타티스: 가는 가지 끝에 작은 꽃 무리 */
function Spray({ flower, seed }: { flower: Flower; seed: number }) {
  const isStatice = flower.id === "statice";
  const { stems, florets, colors } = useMemo(() => {
    const rand = rng(seed);
    const stems: { from: THREE.Vector3; to: THREE.Vector3 }[] = [];
    const florets: THREE.Matrix4[] = [];
    const colors: THREE.Color[] = [];
    const root = new THREE.Vector3(0, -0.06, 0);
    const branches = isStatice ? 6 : 9;
    for (let b = 0; b < branches; b++) {
      const th = (b / branches) * Math.PI * 2 + rand() * 0.5;
      const rr = 0.04 + rand() * 0.12;
      const mid = new THREE.Vector3(Math.cos(th) * rr * 0.5, 0.0 + rand() * 0.03, Math.sin(th) * rr * 0.5);
      const end = new THREE.Vector3(Math.cos(th) * rr, 0.04 + rand() * 0.06 - rr * 0.3, Math.sin(th) * rr);
      stems.push({ from: root, to: mid }, { from: mid, to: end });
      const per = isStatice ? 14 : 9;
      for (let k = 0; k < per; k++) {
        const off = new THREE.Vector3((rand() - 0.5) * 0.05, (rand() - 0.3) * 0.035, (rand() - 0.5) * 0.05);
        const p = end.clone().add(off);
        if (k % 3 === 0) stems.push({ from: end, to: p });
        const sz = isStatice ? 0.006 + rand() * 0.004 : 0.008 + rand() * 0.005;
        florets.push(orient(p, new THREE.Vector3(off.x, 1, off.z), sz, rand() * 6));
        colors.push(new THREE.Color(isStatice && k % 4 === 0 ? "#F4F1F7" : flower.hex).offsetHSL(0, 0, (rand() - 0.5) * 0.06));
      }
    }
    return { stems, florets, colors };
  }, [flower, seed, isStatice]);
  const geo = isStatice ? floretGeometry(5, { len: 1.2, wid: 1.1, cup: 0.6, curl: 0.2, base: 0.85 }, 0.9) : floretGeometry(5, { len: 1.1, wid: 1, cup: 0.5, curl: 0.3, base: 0.9 }, 1.1);
  const mat = useMemo(() => {
    const m = (petalMat("#ffffff") as THREE.MeshPhysicalMaterial).clone();
    return m;
  }, []);
  return (
    <>
      {stems.map((s, i) => (
        <StemSeg key={i} from={s.from} to={s.to} r={0.0018} color="#86A46A" />
      ))}
      <Instances geo={geo} mat={mat} matrices={florets} colors={colors} />
    </>
  );
}

/** 스프레이 장미: 한 줄기에 작은 장미 여러 송이 */
function SprayRose({ color, seed }: { color: string; seed: number }) {
  const heads = useMemo(() => {
    const rand = rng(seed);
    return Array.from({ length: 5 }, (_, i) => {
      const th = (i / 5) * Math.PI * 2 + rand();
      const rr = i === 0 ? 0 : 0.06 + rand() * 0.04;
      return { p: new THREE.Vector3(Math.cos(th) * rr, 0.04 - rr * 0.6 + rand() * 0.02, Math.sin(th) * rr), tilt: rr * 6, th, bud: i === 4 };
    });
  }, [seed]);
  return (
    <>
      {heads.map((h, i) => (
        <group key={i}>
          <StemSeg from={new THREE.Vector3(0, -0.07, 0)} to={h.p} r={0.0025} color={STEM} />
          <group position={h.p} rotation={[Math.sin(h.th) * h.tilt, 0, -Math.cos(h.th) * h.tilt]}>
            {h.bud ? (
              <mesh geometry={SPHERE} material={budMat(shade(color, -0.05))} scale={[0.014, 0.022, 0.014]} position={[0, 0.012, 0]} />
            ) : (
              <Rose color={color} seed={seed + i * 11} size={0.42} n={16} open={1.15} />
            )}
          </group>
        </group>
      ))}
    </>
  );
}

/** 스토크·라벤더: 꽃대를 따라 위로 갈수록 작아지는 꽃 */
function Spike({ flower, seed }: { flower: Flower; seed: number }) {
  const lavender = flower.id === "lavender";
  const { matrices, colors } = useMemo(() => {
    const rand = rng(seed);
    const n = lavender ? 64 : 26;
    const matrices: THREE.Matrix4[] = [];
    const colors: THREE.Color[] = [];
    for (let i = 0; i < n; i++) {
      const t = i / n;
      const th = i * GOLDEN;
      const y = lavender ? 0.08 + t * 0.17 : -0.02 + t * 0.26;
      const rr = lavender ? 0.008 * (1 - t * 0.5) : 0.03 * (1 - t * 0.75) + 0.004;
      const nrm = new THREE.Vector3(Math.cos(th), lavender ? 0.6 : 0.9 + t, Math.sin(th));
      const sz = lavender ? 0.006 * (1 - t * 0.4) : (0.95 - t * 0.6) * (0.9 + rand() * 0.2);
      matrices.push(orient(new THREE.Vector3(Math.cos(th) * rr, y, Math.sin(th) * rr), nrm, sz, rand() * 6));
      colors.push(new THREE.Color(flower.hex).offsetHSL(0, 0, (rand() - 0.5) * 0.08 + (lavender ? 0 : t * 0.08)));
    }
    return { matrices, colors };
  }, [flower, seed, lavender]);
  const geo = lavender ? SPHERE_LOW : floretGeometry(4, { len: 0.03, wid: 0.032, cup: 0.35, curl: 0.25, ruffle: 0.8, base: 0.75 }, 1.15);
  const mat = useMemo(() => (lavender ? budMat("#ffffff") : petalMat("#ffffff")), [lavender]);
  return (
    <>
      <StemSeg from={new THREE.Vector3(0, -0.08, 0)} to={new THREE.Vector3(0, lavender ? 0.27 : 0.26, 0)} r={lavender ? 0.0025 : 0.004} color={lavender ? "#7E8F6A" : STEM} />
      <Instances geo={geo} mat={mat} matrices={matrices} colors={colors} />
    </>
  );
}

/** 잎 소재 (레몬잎·루스커스·유칼립투스) */
function Foliage({ flower, seed }: { flower: Flower; seed: number }) {
  const kind = flower.id === "eucalyptus" ? "euc" : flower.id === "ruscus" ? "ruscus" : "salal";
  const leaves = useMemo(() => {
    const rand = rng(seed);
    const cfg = {
      salal: { n: 6, len: 0.13, wid: 0.085, tip: "point" as const, cup: -0.25, curl: 0.25, rough: 0.35, pair: false },
      ruscus: { n: 14, len: 0.065, wid: 0.03, tip: "point" as const, cup: -0.15, curl: 0.15, rough: 0.35, pair: false },
      euc: { n: 9, len: 0.06, wid: 0.06, tip: "oval" as const, cup: 0.12, curl: 0.05, rough: 0.85, pair: true },
    }[kind];
    const out: { y: number; a: number; tilt: number; s: number; geo: THREE.BufferGeometry; mat: THREE.Material }[] = [];
    for (let i = 0; i < cfg.n; i++) {
      const t = i / cfg.n;
      const y = -0.04 + t * 0.3;
      const s = kind === "euc" ? 1.1 - t * 0.55 : 1 - t * 0.35;
      const geo = petalGeometry({ len: cfg.len, wid: cfg.wid, cup: cfg.cup, curl: cfg.curl, tip: cfg.tip, base: 0.82, seed: seed + (i % 3) });
      const mat = leafMat(i % 2 ? flower.hex : shade(flower.hex, 0.04), cfg.rough);
      const a0 = cfg.pair ? i * (Math.PI / 2) : i * 2.4;
      out.push({ y, a: a0 + (rand() - 0.5) * 0.3, tilt: 0.9 + rand() * 0.35, s, geo, mat });
      if (cfg.pair) out.push({ y, a: a0 + Math.PI, tilt: 0.9 + rand() * 0.35, s, geo, mat });
    }
    return out;
  }, [flower, seed, kind]);
  return (
    <>
      <StemSeg from={new THREE.Vector3(0, -0.08, 0)} to={new THREE.Vector3(0, 0.27, 0)} r={kind === "euc" ? 0.0028 : 0.0035} color={kind === "euc" ? "#8C8F7A" : shade(flower.hex, -0.08)} />
      {leaves.map((l, i) => (
        <group key={i} position={[0, l.y, 0]} rotation={[0, l.a, 0]}>
          <group position={[0, 0, 0.003]} rotation={[l.tilt, 0, 0]} scale={l.s}>
            <mesh geometry={l.geo} material={l.mat} castShadow />
          </group>
        </group>
      ))}
    </>
  );
}

export function StemSeg({ from, to, r = 0.006, color = STEM }: { from: THREE.Vector3; to: THREE.Vector3; r?: number; color?: string }) {
  const { pos, quat, len } = useMemo(() => {
    const d = to.clone().sub(from);
    return {
      len: d.length(),
      quat: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()),
      pos: from.clone().add(to).multiplyScalar(0.5),
    };
  }, [from, to]);
  return <mesh geometry={CYL} material={solidMat(color, 0.6)} position={pos} quaternion={quat} scale={[r, len, r]} />;
}

/** 원점에서 +Y를 바라보는 꽃 머리 */
export function FlowerHead({ flower, seed }: { flower: Flower; seed: number }) {
  const c = flower.hex;
  let body;
  switch (flower.id) {
    case "peony":
      body = <Peony color={c} seed={seed} kind="peony" />;
      break;
    case "ranunculus":
      body = <Peony color={c} seed={seed} kind="ranunculus" />;
      break;
    case "carnation":
      body = <Peony color={c} seed={seed} kind="carnation" />;
      break;
    case "lisianthus":
      body = <Rose color={c} seed={seed} n={16} open={1.2} ruffle={1.4} />;
      break;
    case "spray-rose":
      body = <SprayRose color={c} seed={seed} />;
      break;
    default:
      switch (flower.shape) {
        case "rose":
          body = <Rose color={c} seed={seed} />;
          break;
        case "tulip":
          body = <Tulip color={c} seed={seed} />;
          break;
        case "daisy":
        case "sunflower":
          body = <Daisy flower={flower} seed={seed} />;
          break;
        case "lily":
          body = <Lily color={c} center={flower.centerHex ?? "#B5651D"} seed={seed} />;
          break;
        case "ball":
          body = <Hydrangea color={c} seed={seed} />;
          break;
        case "spray":
          body = <Spray flower={flower} seed={seed} />;
          break;
        case "spike":
          body = <Spike flower={flower} seed={seed} />;
          break;
        default:
          body = <Foliage flower={flower} seed={seed} />;
      }
  }
  const s = flower.size * (flower.role === "green" ? 1.4 : 1.75);
  return <group scale={[s, s, s]}>{body}</group>;
}

// ─────────────────────────────────────────────────────────────
// 포장지
// ─────────────────────────────────────────────────────────────
let paperTex: THREE.CanvasTexture | null = null;

/** 종이 결 텍스처 (런타임 생성, 외부 파일 없음) */
export function paperTexture() {
  if (paperTex || typeof document === "undefined") return paperTex;
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, 256, 256);
  const rand = rng(42);
  for (let i = 0; i < 2600; i++) {
    const g = 225 + Math.floor(rand() * 30);
    ctx.fillStyle = `rgba(${g},${g},${g - 6},${0.25 + rand() * 0.35})`;
    ctx.fillRect(rand() * 256, rand() * 256, 1 + rand() * 2.5, 0.6 + rand());
  }
  for (let i = 0; i < 70; i++) {
    ctx.strokeStyle = `rgba(190,180,165,${0.12 + rand() * 0.15})`;
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    const x = rand() * 256;
    const y = rand() * 256;
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + (rand() - 0.5) * 30, y + (rand() - 0.5) * 30, x + (rand() - 0.5) * 50, y + (rand() - 0.5) * 50);
    ctx.stroke();
  }
  paperTex = new THREE.CanvasTexture(c);
  paperTex.wrapS = paperTex.wrapT = THREE.RepeatWrapping;
  paperTex.repeat.set(3, 3);
  paperTex.colorSpace = THREE.SRGBColorSpace;
  return paperTex;
}

/**
 * 고깔 모양으로 감싼 종이 한 장.
 * 둘레 일부(arc)만 덮고, 가운데가 뾰족하게 솟은 윗선과 세로 주름을 가진다.
 */
export function sheetGeometry(o: { arc: number; rBottom: number; rTop: number; height: number; peak: number; pleats: number; seed: number }) {
  const key = `sheet|${JSON.stringify(o)}`;
  const hit = geoCache.get(key);
  if (hit) return hit;
  const SU = 48;
  const SV = 14;
  const rand = rng(o.seed);
  const ph = rand() * 6;
  const pos: number[] = [];
  const uv: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= SU; i++) {
    const s = i / SU;
    const ang = (s - 0.5) * o.arc;
    const edge = 1 - Math.abs(2 * s - 1);
    const topH = o.height * (1 - o.peak + o.peak * Math.pow(edge, 1.3));
    for (let j = 0; j <= SV; j++) {
      const v = j / SV;
      const y = v * topH;
      const flare = Math.pow(y / o.height, 0.85);
      let r = o.rBottom + (o.rTop - o.rBottom) * flare;
      r += o.pleats * Math.sin(s * Math.PI * 7 + ph) * flare * 0.04;
      // 윗부분은 살짝 바깥으로 젖혀짐
      r += Math.pow(v, 4) * 0.05 * edge;
      pos.push(Math.sin(ang) * r, y, Math.cos(ang) * r);
      uv.push(s * o.arc * 0.5, y);
      const b = 0.86 + 0.14 * Math.pow(v, 0.5) - 0.06 * Math.abs(Math.sin(s * Math.PI * 7 + ph));
      col.push(b, b, b);
    }
  }
  for (let i = 0; i < SU; i++)
    for (let j = 0; j < SV; j++) {
      const a = i * (SV + 1) + j;
      const b = a + 1;
      const c = a + SV + 1;
      const d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  geoCache.set(key, g);
  return g;
}

export function paperMat(hex: string) {
  const key = `paper|${hex}`;
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color: hex, map: paperTexture(), vertexColors: true, roughness: 0.92, side: THREE.DoubleSide });
    matCache.set(key, m);
  }
  return m;
}
