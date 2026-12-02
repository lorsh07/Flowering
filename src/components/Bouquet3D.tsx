import { Canvas, useThree } from "@react-three/fiber";
import { ContactShadows, OrbitControls, useGLTF } from "@react-three/drei";
import { Component, Suspense, forwardRef, useEffect, useImperativeHandle, useMemo, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { FLOWER_MAP, WRAP_MAP, type Flower, type Selection } from "../../shared/catalog";

// ─────────────────────────────────────────────────────────────
// 공유 지오메트리 (모든 꽃이 같이 씀)
// ─────────────────────────────────────────────────────────────
const SPHERE = new THREE.SphereGeometry(1, 14, 10);
const SPHERE_LOW = new THREE.SphereGeometry(1, 8, 6);
const DISC = new THREE.CylinderGeometry(1, 1, 1, 18);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 6);
const CONE = new THREE.ConeGeometry(1, 1, 8);
const UP = new THREE.Vector3(0, 1, 0);

const matCache = new Map<string, THREE.MeshStandardMaterial>();
function mat(hex: string, opts: { rough?: number; side?: THREE.Side } = {}) {
  const key = `${hex}|${opts.rough ?? 0.65}|${opts.side ?? 0}`;
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color: hex, roughness: opts.rough ?? 0.65, metalness: 0, side: opts.side ?? THREE.FrontSide });
    matCache.set(key, m);
  }
  return m;
}

function shade(hex: string, amount: number) {
  const c = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  c.setHSL(hsl.h, hsl.s, THREE.MathUtils.clamp(hsl.l + amount, 0, 1));
  return `#${c.getHexString()}`;
}

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type V3 = [number, number, number];

function Blob({ p, s, r = [0, 0, 0], color, geo = SPHERE, rough, side }: { p: V3; s: V3; r?: V3; color: string; geo?: THREE.BufferGeometry; rough?: number; side?: THREE.Side }) {
  return <mesh geometry={geo} material={mat(color, { rough, side })} position={p} scale={s} rotation={r} castShadow />;
}

/** 원형으로 꽃잎을 배치 */
function PetalRing({ n, radius, y, size, tilt, color, offset = 0 }: { n: number; radius: number; y: number; size: V3; tilt: number; color: string; offset?: number }) {
  return (
    <>
      {Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2 + offset;
        return (
          <group key={i} rotation={[0, -a, 0]}>
            <group position={[radius, y, 0]} rotation={[0, 0, -tilt]}>
              <Blob p={[0, size[1] * 0.6, 0]} s={size} color={color} />
            </group>
          </group>
        );
      })}
    </>
  );
}

// ─────────────────────────────────────────────────────────────
// 꽃 머리 모델 (원점에서 +Y 방향을 바라봄)
// ─────────────────────────────────────────────────────────────
function FlowerHead({ flower, seed }: { flower: Flower; seed: number }) {
  const rand = useMemo(() => rng(seed), [seed]);
  const c = flower.hex;
  const dark = shade(c, -0.12);
  const s = flower.size;
  let body: ReactNode;

  switch (flower.shape) {
    case "rose":
      body = (
        <>
          <Blob p={[0, 0.06, 0]} s={[0.07, 0.09, 0.07]} color={dark} />
          <PetalRing n={4} radius={0.04} y={0} size={[0.06, 0.08, 0.025]} tilt={0.25} color={shade(c, -0.05)} />
          <PetalRing n={6} radius={0.08} y={-0.03} size={[0.075, 0.085, 0.03]} tilt={0.55} color={c} offset={0.4} />
          <PetalRing n={7} radius={0.12} y={-0.06} size={[0.08, 0.075, 0.03]} tilt={0.95} color={shade(c, 0.04)} offset={0.9} />
          <Blob p={[0, -0.08, 0]} s={[0.07, 0.05, 0.07]} color="#4E7A3E" />
        </>
      );
      break;
    case "peony":
      body = (
        <>
          <Blob p={[0, 0.05, 0]} s={[0.1, 0.08, 0.1]} color={dark} />
          <PetalRing n={6} radius={0.06} y={0} size={[0.08, 0.09, 0.035]} tilt={0.3} color={c} />
          <PetalRing n={9} radius={0.11} y={-0.03} size={[0.09, 0.09, 0.035]} tilt={0.65} color={shade(c, 0.03)} offset={0.3} />
          <PetalRing n={12} radius={0.16} y={-0.06} size={[0.1, 0.08, 0.035]} tilt={1.1} color={shade(c, 0.07)} offset={0.7} />
        </>
      );
      break;
    case "tulip":
      body = (
        <>
          <PetalRing n={3} radius={0.03} y={-0.05} size={[0.07, 0.16, 0.04]} tilt={0.12} color={c} />
          <PetalRing n={3} radius={0.045} y={-0.06} size={[0.075, 0.15, 0.04]} tilt={0.2} color={shade(c, -0.06)} offset={Math.PI / 3} />
        </>
      );
      break;
    case "daisy":
    case "sunflower": {
      const big = flower.shape === "sunflower";
      const n = big ? 22 : 16;
      body = (
        <>
          <Blob geo={DISC} p={[0, 0.02, 0]} s={[big ? 0.11 : 0.06, 0.04, big ? 0.11 : 0.06]} color={flower.centerHex ?? "#E8C547"} rough={0.9} />
          <PetalRing n={n} radius={big ? 0.1 : 0.055} y={0} size={[0.028, big ? 0.12 : 0.1, 0.012]} tilt={1.35} color={c} />
          {big && <PetalRing n={n} radius={0.1} y={-0.01} size={[0.028, 0.11, 0.012]} tilt={1.5} color={dark} offset={Math.PI / n} />}
        </>
      );
      break;
    }
    case "lily":
      body = (
        <>
          <PetalRing n={6} radius={0.03} y={-0.04} size={[0.05, 0.2, 0.018]} tilt={0.85} color={c} />
          {Array.from({ length: 6 }, (_, i) => {
            const a = (i / 6) * Math.PI * 2;
            return (
              <group key={i} rotation={[0, a, 0.25]}>
                <Blob geo={CYL} p={[0, 0.08, 0]} s={[0.004, 0.16, 0.004]} color="#9DB36A" />
                <Blob p={[0, 0.16, 0]} s={[0.012, 0.02, 0.012]} color={flower.centerHex ?? "#B5651D"} />
              </group>
            );
          })}
        </>
      );
      break;
    case "ball":
      body = (
        <>
          <Blob p={[0, 0.05, 0]} s={[0.2, 0.17, 0.2]} color={dark} />
          {Array.from({ length: 70 }, (_, i) => {
            // 반구 위 피보나치 분포 → 작은 꽃잎 묶음
            const t = (i + 0.5) / 70;
            const phi = Math.acos(1 - t * 1.25);
            const th = i * 2.399963;
            const x = Math.sin(phi) * Math.cos(th) * 0.21;
            const z = Math.sin(phi) * Math.sin(th) * 0.21;
            const y = Math.cos(phi) * 0.18 + 0.05;
            const tint = rand() > 0.5 ? c : shade(c, 0.07);
            return <Blob key={i} geo={SPHERE_LOW} p={[x, y, z]} s={[0.035, 0.022, 0.035]} r={[phi, th, 0]} color={tint} />;
          })}
        </>
      );
      break;
    case "spray":
      body = (
        <>
          {Array.from({ length: 22 }, (_, i) => {
            const th = rand() * Math.PI * 2;
            const r = Math.sqrt(rand()) * 0.17;
            const y = 0.05 - r * r * 2 + rand() * 0.06;
            const big = flower.id === "spray-rose";
            const sz = big ? 0.03 + rand() * 0.012 : 0.014 + rand() * 0.008;
            return (
              <group key={i}>
                <Blob geo={CYL} p={[(Math.cos(th) * r) / 2, (y - 0.08) / 2, (Math.sin(th) * r) / 2]} s={[0.003, Math.hypot(r, y + 0.08), 0.003]} r={[Math.sin(th) * r * 3, 0, -Math.cos(th) * r * 3]} color="#7E9D63" />
                <Blob geo={SPHERE_LOW} p={[Math.cos(th) * r, y, Math.sin(th) * r]} s={[sz, sz * 0.85, sz]} color={i % 4 === 0 ? shade(c, -0.06) : c} />
              </group>
            );
          })}
        </>
      );
      break;
    case "spike":
      body = (
        <>
          <Blob geo={CYL} p={[0, 0.08, 0]} s={[0.006, 0.34, 0.006]} color="#6F8F55" />
          {Array.from({ length: 16 }, (_, i) => {
            const t = i / 16;
            const th = i * 2.4;
            const r = (1 - t) * 0.045 + 0.012;
            const sz = (1 - t) * 0.03 + 0.012;
            return <Blob key={i} geo={SPHERE_LOW} p={[Math.cos(th) * r, -0.05 + t * 0.3, Math.sin(th) * r]} s={[sz, sz * 0.9, sz]} color={i % 3 ? c : shade(c, 0.08)} />;
          })}
        </>
      );
      break;
    case "leaf": {
      const n = flower.id === "ruscus" ? 9 : 5;
      body = (
        <>
          <Blob geo={CYL} p={[0, 0.1, 0]} s={[0.006, 0.3, 0.006]} color={shade(c, -0.05)} />
          {Array.from({ length: n }, (_, i) => {
            const t = i / n;
            const side = i % 2 ? 1 : -1;
            const len = flower.id === "ruscus" ? 0.06 : 0.12;
            return (
              <group key={i} position={[0, -0.03 + t * 0.26, 0]} rotation={[0, i * 1.3, side * 0.9]}>
                <Blob p={[0, len, 0]} s={[len * 0.5, len, 0.008]} color={i % 2 ? c : shade(c, 0.05)} rough={0.45} />
              </group>
            );
          })}
        </>
      );
      break;
    }
    case "eucalyptus":
      body = (
        <>
          <Blob geo={CYL} p={[0, 0.1, 0]} s={[0.005, 0.32, 0.005]} color="#7C8C7A" />
          {Array.from({ length: 10 }, (_, i) => {
            const t = i / 10;
            const side = i % 2 ? 1 : -1;
            const r = 0.045 - t * 0.015;
            return (
              <group key={i} position={[0, -0.04 + t * 0.28, 0]} rotation={[0.4, i * 1.1, side * 0.6]}>
                <Blob geo={DISC} p={[side * r, 0, 0]} s={[r, 0.004, r]} r={[0, 0, Math.PI / 2.4]} color={i % 2 ? c : shade(c, 0.06)} rough={0.8} />
              </group>
            );
          })}
        </>
      );
      break;
  }
  return <group scale={[s * 1.35, s * 1.35, s * 1.35]}>{body}</group>;
}

// ─────────────────────────────────────────────────────────────
// 꽃다발 배치
// ─────────────────────────────────────────────────────────────
interface Stem {
  flower: Flower;
  key: string;
  head: THREE.Vector3;
  quat: THREE.Quaternion;
  seed: number;
}

const BIND = new THREE.Vector3(0, -0.55, 0);

function layout(selection: Selection): { stems: Stem[]; radius: number; top: number } {
  const items: Flower[] = [];
  for (const [id, qty] of Object.entries(selection)) {
    const f = FLOWER_MAP[id];
    if (f) for (let i = 0; i < qty; i++) items.push(f);
  }
  // 꽃과 서브꽃은 섞고, 그린은 바깥쪽에 둔다
  const rand = rng(items.length * 7919 + 17);
  const blooms = items.filter((f) => f.role !== "green").sort(() => rand() - 0.5);
  // 큰 꽃이 가운데 오도록 살짝 정렬
  blooms.sort((a, b) => (b.size - a.size) * 0.6 + (rand() - 0.5));
  const greens = items.filter((f) => f.role === "green");
  const ordered = [...blooms, ...greens];
  const n = ordered.length;
  const radius = 0.13 * Math.sqrt(Math.max(n, 1)) + 0.05;
  const top = 0.55 + Math.min(0.25, n * 0.006);

  const stems = ordered.map((flower, i) => {
    const t = (i + 0.5) / n;
    const r = radius * Math.sqrt(t) * (flower.role === "green" ? 1.08 : 1);
    const th = i * 2.399963 + rand() * 0.3;
    const x = Math.cos(th) * r;
    const z = Math.sin(th) * r;
    // 돔 모양: 바깥쪽 꽃일수록 낮고 바깥을 향해 기울어진다
    const y = top - (0.9 * r * r) / radius + (rand() - 0.5) * 0.05 + (flower.shape === "spike" ? 0.05 : 0) - (flower.role === "green" ? 0.06 : 0);
    const head = new THREE.Vector3(x, y, z);
    const tilt = Math.min(1.25, (r / radius) * 1.05 + (flower.role === "green" ? 0.25 : 0));
    const dir = new THREE.Vector3(Math.sin(tilt) * Math.cos(th), Math.cos(tilt), Math.sin(tilt) * Math.sin(th));
    const quat = new THREE.Quaternion().setFromUnitVectors(UP, dir);
    quat.multiply(new THREE.Quaternion().setFromAxisAngle(UP, rand() * Math.PI * 2));
    return { flower, key: `${flower.id}-${i}`, head, quat, seed: i * 131 + flower.id.length };
  });
  return { stems, radius, top };
}

function StemLine({ from, to, color = "#5F8A47" }: { from: THREE.Vector3; to: THREE.Vector3; color?: string }) {
  const { pos, quat, len } = useMemo(() => {
    const d = to.clone().sub(from);
    const len = d.length();
    const quat = new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize());
    const pos = from.clone().add(to).multiplyScalar(0.5);
    return { pos, quat, len };
  }, [from, to]);
  return <mesh geometry={CYL} material={mat(color)} position={pos} quaternion={quat} scale={[0.012, len, 0.012]} />;
}

function Wrapping({ radius, top, wrapId }: { radius: number; top: number; wrapId: string }) {
  const wrap = WRAP_MAP[wrapId] ?? WRAP_MAP.kraft;
  // 포장지 윗선은 바깥쪽 꽃 머리 바로 아래에서 바깥으로 벌어지게
  const rimY = top - radius * 0.72;
  const h = rimY + 1.05;
  const rTop = radius + 0.34;
  const outer = useMemo(() => new THREE.CylinderGeometry(rTop, 0.13, h, 9, 1, true), [rTop, h]);
  const inner = useMemo(() => new THREE.CylinderGeometry(rTop * 0.92, 0.12, h * 0.94, 7, 1, true), [rTop, h]);
  const y = -1.05 + h / 2;
  const ribbonY = BIND.y - 0.05;
  const ribbonR = 0.13 + (rTop - 0.13) * ((ribbonY + 1.05) / h) + 0.012;
  return (
    <group>
      <mesh geometry={outer} material={mat(wrap.hex, { side: THREE.DoubleSide, rough: 0.85 })} position={[0, y - 0.08, 0]} rotation={[0.04, 0.3, 0.02]} castShadow />
      <mesh geometry={inner} material={mat(shade(wrap.hex, 0.06), { side: THREE.DoubleSide, rough: 0.85 })} position={[0, y - 0.04, 0]} rotation={[-0.03, 0, -0.02]} />
      {/* 리본 */}
      <mesh position={[0, ribbonY, 0]} rotation={[Math.PI / 2, 0, 0]} material={mat(wrap.ribbon, { rough: 0.35 })}>
        <torusGeometry args={[ribbonR, 0.022, 8, 32]} />
      </mesh>
      <group position={[0, ribbonY, ribbonR + 0.02]}>
        {[-1, 1].map((sd) => (
          <mesh key={sd} position={[sd * 0.07, 0.01, 0]} rotation={[0, 0, sd * 0.5]} scale={[1.4, 0.8, 0.6]} material={mat(wrap.ribbon, { rough: 0.35 })}>
            <torusGeometry args={[0.045, 0.016, 8, 20]} />
          </mesh>
        ))}
        {[-1, 1].map((sd) => (
          <mesh key={`t${sd}`} geometry={CONE} material={mat(wrap.ribbon, { rough: 0.35 })} position={[sd * 0.05, -0.12, 0.01]} rotation={[0, 0, Math.PI + sd * 0.25]} scale={[0.03, 0.2, 0.008]} />
        ))}
        <Blob p={[0, 0, 0]} s={[0.03, 0.03, 0.025]} color={wrap.ribbon} rough={0.35} />
      </group>
    </group>
  );
}

// ─────────────────────────────────────────────────────────────
// 외부 3D 모델 (Meshy 등에서 만든 GLB)
// ─────────────────────────────────────────────────────────────

/** 모델 높이를 맞추고 바닥을 그림자 위치에 맞춘다 */
function ModelAsset({ url }: { url: string }) {
  const { scene } = useGLTF(url);
  const { object, scale, offset } = useMemo(() => {
    const object = scene.clone(true);
    object.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    const box = new THREE.Box3().setFromObject(object);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const scale = 1.95 / Math.max(size.y, size.x, size.z, 1e-6);
    // 가운데 정렬 후 바닥을 y = -1.2 (그림자 위치)에 둔다
    const offset = new THREE.Vector3(-center.x * scale, -box.min.y * scale - 1.2, -center.z * scale);
    return { object, scale, offset };
  }, [scene]);
  return <primitive object={object} scale={scale} position={offset} />;
}

class ModelBoundary extends Component<{ fallback: ReactNode; onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(err: unknown) {
    console.warn("[Bouquet3D] 3D 모델을 불러오지 못해 기본 꽃다발로 대신 보여줍니다.", err);
    this.props.onError();
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function Scene({ selection, wrapId }: { selection: Selection; wrapId: string }) {
  const { stems, radius, top } = useMemo(() => layout(selection), [selection]);
  const empty = stems.length === 0;
  return (
    <group position={[0, -0.05, 0]}>
      {stems.map((s) => {
        const below = BIND.clone().add(BIND.clone().sub(s.head).multiplyScalar(0.45));
        return (
          <group key={s.key}>
            <StemLine from={below} to={s.head} color={s.flower.role === "green" ? shade(s.flower.hex, -0.08) : "#5F8A47"} />
            <group position={s.head} quaternion={s.quat}>
              <FlowerHead flower={s.flower} seed={s.seed} />
            </group>
          </group>
        );
      })}
      {!empty && (
        <>
          {/* 꽃 사이 빈틈으로 줄기가 보이지 않게 채우는 잎 덩어리 */}
          <mesh geometry={SPHERE} material={mat("#557A45", { rough: 0.9 })} position={[0, top - 0.14 - radius * 0.55, 0]} scale={[radius * 0.95, radius * 0.55, radius * 0.95]} />
          <Wrapping radius={radius} top={top} wrapId={wrapId} />
        </>
      )}
    </group>
  );
}

function CaptureBridge({ onGl }: { onGl: (gl: THREE.WebGLRenderer, render: () => void) => void }) {
  const { gl, scene, camera } = useThree();
  useEffect(() => {
    onGl(gl, () => gl.render(scene, camera));
  }, [gl, scene, camera, onGl]);
  return null;
}

export interface Bouquet3DHandle {
  /** 현재 화면을 PNG data URL로 캡처 */
  capture: (maxSize?: number) => string | null;
}

interface Props {
  selection: Selection;
  wrapId: string;
  /** 지정하면 절차적 꽃다발 대신 이 GLB 모델을 보여준다 */
  modelUrl?: string | null;
  /** 모델 로딩 실패 시 호출 */
  onModelError?: () => void;
  autoRotate?: boolean;
  interactive?: boolean;
  className?: string;
}

export const Bouquet3D = forwardRef<Bouquet3DHandle, Props>(function Bouquet3D(
  { selection, wrapId, modelUrl, onModelError, autoRotate = false, interactive = true, className },
  ref,
) {
  const glRef = useRef<{ gl: THREE.WebGLRenderer; render: () => void } | null>(null);
  const onGl = useMemo(
    () => (gl: THREE.WebGLRenderer, render: () => void) => {
      glRef.current = { gl, render };
    },
    [],
  );

  useImperativeHandle(ref, () => ({
    capture(maxSize = 640) {
      const g = glRef.current;
      if (!g) return null;
      g.render();
      const src = g.gl.domElement;
      const scale = Math.min(1, maxSize / Math.max(src.width, src.height));
      const out = document.createElement("canvas");
      out.width = Math.round(src.width * scale);
      out.height = Math.round(src.height * scale);
      const ctx = out.getContext("2d");
      if (!ctx) return null;
      const grad = ctx.createLinearGradient(0, 0, 0, out.height);
      grad.addColorStop(0, "#FBF3F4");
      grad.addColorStop(1, "#F1ECE3");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, out.width, out.height);
      ctx.drawImage(src, 0, 0, out.width, out.height);
      return out.toDataURL("image/jpeg", 0.86);
    },
  }));

  return (
    <div className={className}>
      <Canvas
        shadows
        flat
        dpr={[1, 2]}
        camera={{ position: [0, 1.0, 2.75], fov: 38 }}
        gl={{ preserveDrawingBuffer: true, antialias: true, alpha: true }}
      >
        <CaptureBridge onGl={onGl} />
        <hemisphereLight args={["#FFF6F0", "#C9D6C0", 0.75]} />
        <ambientLight intensity={0.25} />
        <directionalLight position={[2.5, 4, 3]} intensity={1.25} castShadow shadow-mapSize={[1024, 1024]} />
        <directionalLight position={[-3, 1.5, -2]} intensity={0.45} color="#FFE3EA" />
        {modelUrl ? (
          <ModelBoundary key={modelUrl} fallback={<Scene selection={selection} wrapId={wrapId} />} onError={() => onModelError?.()}>
            <Suspense fallback={null}>
              <ModelAsset url={modelUrl} />
            </Suspense>
          </ModelBoundary>
        ) : (
          <Scene selection={selection} wrapId={wrapId} />
        )}
        <ContactShadows position={[0, -1.2, 0]} opacity={0.28} scale={4} blur={2.6} far={2} />
        <OrbitControls
          enabled={interactive}
          enablePan={false}
          minDistance={1.8}
          maxDistance={5}
          minPolarAngle={0.25}
          maxPolarAngle={Math.PI / 1.9}
          target={[0, 0.12, 0]}
          autoRotate={autoRotate}
          autoRotateSpeed={1.2}
        />
      </Canvas>
    </div>
  );
});
