import { Canvas, useThree } from "@react-three/fiber";
import { ContactShadows, OrbitControls, useGLTF } from "@react-three/drei";
import { Component, Suspense, forwardRef, useEffect, useImperativeHandle, useMemo, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { FLOWER_MAP, WRAP_MAP, type Flower, type Selection } from "../../shared/catalog";
import { FlowerHead, StemSeg, leafMat, paperMat, petalGeometry, rng, shade, sheetGeometry, solidMat } from "./flora";

const UP = new THREE.Vector3(0, 1, 0);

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

/** 줄기가 모이는 묶음 지점 */
const BIND = new THREE.Vector3(0, -0.5, 0);

function layout(selection: Selection): { stems: Stem[]; radius: number; top: number; rimY: number } {
  const items: Flower[] = [];
  for (const [id, qty] of Object.entries(selection)) {
    const f = FLOWER_MAP[id];
    if (f) for (let i = 0; i < qty; i++) items.push(f);
  }
  const rand = rng(items.length * 7919 + 17);
  // 꽃은 섞되 큰 꽃이 가운데 쪽, 그린은 바깥쪽
  const blooms = items
    .filter((f) => f.role !== "green")
    .map((f) => ({ f, k: f.size * 0.8 + rand() }))
    .sort((a, b) => b.k - a.k)
    .map((x) => x.f);
  const greens = items.filter((f) => f.role === "green");
  // 그린을 바깥 링에 고르게 섞어 넣는다
  const ordered = [...blooms];
  greens.forEach((g, i) => {
    const at = Math.round(blooms.length * (0.55 + (0.45 * (i + 1)) / (greens.length + 1)));
    ordered.splice(Math.min(ordered.length, at + i), 0, g);
  });
  const n = ordered.length;
  const area = ordered.reduce((s, f) => s + (f.role === "green" ? 0.35 : f.size * f.size), 0);
  const radius = 0.115 * Math.sqrt(Math.max(area, 1)) + 0.05;
  const top = 0.5 + Math.min(0.2, n * 0.005);
  const domeH = radius * 0.62;
  const rimY = top - domeH - 0.03;

  const stems = ordered.map((flower, i) => {
    const t = (i + 0.5) / n;
    const r = radius * Math.sqrt(t) * (flower.role === "green" ? 1.12 : 1);
    const th = i * 2.399963 + rand() * 0.35;
    const x = Math.cos(th) * r;
    const z = Math.sin(th) * r;
    // 돔 모양: 꽃 머리들이 포장지 윗선 바로 위에 낮은 반구를 이룬다
    const dome = Math.sqrt(Math.max(0, 1 - (r / (radius * 1.05)) ** 2));
    const y = rimY + 0.11 + domeH * dome + (rand() - 0.5) * 0.03 + (flower.shape === "spike" ? 0.05 : 0) - (flower.role === "green" ? 0.05 : 0);
    const head = new THREE.Vector3(x, y, z);
    const tilt = Math.min(1.25, (r / radius) * 1.1 + (flower.role === "green" ? 0.3 : 0));
    const dir = new THREE.Vector3(Math.sin(tilt) * Math.cos(th), Math.cos(tilt), Math.sin(tilt) * Math.sin(th));
    const quat = new THREE.Quaternion().setFromUnitVectors(UP, dir);
    quat.multiply(new THREE.Quaternion().setFromAxisAngle(UP, rand() * Math.PI * 2));
    return { flower, key: `${flower.id}-${i}`, head, quat, seed: i * 131 + flower.id.length * 17 };
  });
  // 송이 수가 적으면 나선 배치가 한쪽으로 쏠리므로 무게중심을 가운데로 맞춘다
  const cx = stems.reduce((a, s) => a + s.head.x, 0) / Math.max(n, 1);
  const cz = stems.reduce((a, s) => a + s.head.z, 0) / Math.max(n, 1);
  for (const s of stems) {
    s.head.x -= cx;
    s.head.z -= cz;
  }
  // 처음 보이는 정면(+Z)에 꽃이, 뒤쪽에 그린이 오도록 전체를 돌린다
  let best = 0;
  let bestScore = -Infinity;
  for (let k = 0; k < 36; k++) {
    const phi = (k / 36) * Math.PI * 2;
    const c = Math.cos(phi);
    const sn = Math.sin(phi);
    const score = stems.reduce((acc, s) => {
      const z = -s.head.x * sn + s.head.z * c;
      return acc + (s.flower.role === "green" ? -0.8 : s.flower.size) * z;
    }, 0);
    if (score > bestScore) {
      bestScore = score;
      best = phi;
    }
  }
  const rot = new THREE.Quaternion().setFromAxisAngle(UP, best);
  for (const s of stems) {
    s.head.applyQuaternion(rot);
    s.quat.premultiply(rot);
  }
  return { stems, radius, top, rimY };
}

// ─────────────────────────────────────────────────────────────
// 포장지 · 리본
// ─────────────────────────────────────────────────────────────
function Wrapping({ radius, rimY, wrapId }: { radius: number; rimY: number; wrapId: string }) {
  const wrap = WRAP_MAP[wrapId] ?? WRAP_MAP.kraft;
  const bottomY = BIND.y - 0.26;
  const height = rimY - bottomY;
  const rTop = radius + 0.2;
  const sheets = useMemo(() => {
    const inner = shade(wrap.hex, wrap.id === "black" ? 0.62 : 0.1);
    return [
      // 종이 한 장의 가운데(뾰족한 부분)가 sheet 회전 방향을 향한다. 0 = 정면, π = 뒤.
      // 뒤쪽 종이는 꽃 뒤로 높이 솟고, 앞쪽 종이는 낮게 감싸 꽃이 잘 보이게 한다.
      { arc: 4.4, rot: Math.PI, h: 1.04, r: 0.93, color: inner, peak: 0.26, seed: 3 },
      { arc: 3.6, rot: 0.15, h: 1.03, r: 0.95, color: inner, peak: 0.05, seed: 4 },
      { arc: 3.8, rot: Math.PI + 0.55, h: 1.0, r: 1.0, color: wrap.hex, peak: 0.22, seed: 1 },
      { arc: 3.8, rot: Math.PI - 0.55, h: 0.98, r: 1.02, color: wrap.hex, peak: 0.22, seed: 2 },
      { arc: 3.4, rot: -0.1, h: 1.0, r: 1.05, color: shade(wrap.hex, -0.03), peak: 0.06, seed: 5 },
    ].map((s) => ({
      ...s,
      // 가장 낮은 곳(종이 끝)이 윗선 높이가 되고, 가운데 뾰족한 부분은 꽃 뒤로 솟는다
      geo: sheetGeometry({ arc: s.arc, rBottom: 0.1 * s.r, rTop: rTop * s.r, height: (height * s.h) / (1 - s.peak), peak: s.peak, pleats: 1, seed: s.seed }),
    }));
  }, [wrap, height, rTop]);

  const ribbonY = BIND.y - 0.04;
  const ribbonR = 0.1 + (rTop - 0.1) * Math.pow((ribbonY - bottomY) / height, 0.85) + 0.035;
  const rib = solidMat(wrap.ribbon, 0.35);
  return (
    <group position={[0, bottomY, 0]}>
      {sheets.map((s, i) => (
        <mesh key={i} geometry={s.geo} material={paperMat(s.color)} rotation={[0, s.rot, 0]} castShadow receiveShadow />
      ))}
      <group position={[0, ribbonY - bottomY, 0]}>
        {/* 감은 리본 띠 */}
        <mesh material={rib}>
          <cylinderGeometry args={[ribbonR, ribbonR * 0.93, 0.045, 40, 1, true]} />
        </mesh>
        <group position={[0, 0, ribbonR + 0.01]}>
          {[-1, 1].map((sd) => (
            <mesh key={sd} position={[sd * 0.065, 0.012, 0]} rotation={[0, sd * 0.35, sd * 0.45]} scale={[1.5, 0.85, 0.45]} material={rib}>
              <torusGeometry args={[0.04, 0.012, 10, 24]} />
            </mesh>
          ))}
          {[-1, 1].map((sd) => (
            <mesh key={`t${sd}`} material={rib} position={[sd * 0.035, -0.1, 0.01]} rotation={[0.1, 0, sd * 0.22]}>
              <boxGeometry args={[0.03, 0.2, 0.004]} />
            </mesh>
          ))}
          <mesh material={rib} scale={[0.024, 0.022, 0.016]}>
            <sphereGeometry args={[1, 12, 10]} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

function Scene({ selection, wrapId }: { selection: Selection; wrapId: string }) {
  const { stems, radius, rimY } = useMemo(() => layout(selection), [selection]);
  if (stems.length === 0) return null;
  return (
    <group position={[0, -0.02, 0]}>
      {stems.map((s) => {
        // 줄기: 꽃 → 묶음 지점 → 포장지 아래로 살짝 나옴
        const d = BIND.clone().sub(s.head).normalize();
        const below = BIND.clone().add(new THREE.Vector3(d.x * 0.25, d.y, d.z * 0.25).multiplyScalar(0.62));
        return (
          <group key={s.key}>
            <StemSeg from={BIND} to={s.head} r={0.006} color={s.flower.role === "green" ? shade(s.flower.hex, -0.1) : "#5C8445"} />
            <StemSeg from={below} to={BIND} r={0.0065} color="#6E9152" />
            <group position={s.head} quaternion={s.quat}>
              <FlowerHead flower={s.flower} seed={s.seed} />
            </group>
          </group>
        );
      })}
      <LeafCollar radius={radius} rimY={rimY} />
      <Wrapping radius={radius} rimY={rimY} wrapId={wrapId} />
    </group>
  );
}

/** 꽃 아래를 받치는 잎 — 꽃집에서 기본으로 넣는 받침 그린. 꽃 사이로 줄기가 비치지 않게 한다. */
function LeafCollar({ radius, rimY }: { radius: number; rimY: number }) {
  const leaves = useMemo(() => {
    const rand = rng(Math.round(radius * 1000));
    const geo = petalGeometry({ len: 0.17, wid: 0.095, cup: -0.2, curl: 0.35, tip: "point", base: 0.7, seed: 9 });
    const n = Math.round(10 + radius * 18);
    return Array.from({ length: n }, (_, i) => ({
      a: (i / n) * Math.PI * 2 + (rand() - 0.5) * 0.3,
      tilt: 0.55 + rand() * 0.4,
      r: radius * (0.3 + rand() * 0.35),
      y: rimY - 0.01 + rand() * 0.05,
      s: 1.2 + radius * 0.9 + rand() * 0.3,
      geo,
      mat: leafMat(i % 3 ? "#3E6B3A" : "#4F7D43", 0.4),
    }));
  }, [radius, rimY]);
  return (
    <>
      {leaves.map((l, i) => (
        <group key={i} rotation={[0, l.a, 0]}>
          <group position={[0, l.y, l.r]} rotation={[l.tilt, 0, 0]} scale={l.s}>
            <mesh geometry={l.geo} material={l.mat} castShadow />
          </group>
        </group>
      ))}
      {/* 가장 깊은 곳의 그늘 */}
      <mesh material={solidMat("#33502C", 0.95)} position={[0, rimY - 0.03, 0]} scale={[radius * 0.8, 0.07, radius * 0.8]}>
        <sphereGeometry args={[1, 18, 10]} />
      </mesh>
    </>
  );
}

/** 외부 파일 없이 만드는 실내 조명 환경맵 + 색이 덜 바래는 톤매핑 */
function Lighting() {
  const { gl, scene } = useThree();
  useEffect(() => {
    gl.toneMapping = THREE.NeutralToneMapping;
    gl.toneMappingExposure = 1.0;
    const pmrem = new THREE.PMREMGenerator(gl);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    scene.environmentIntensity = 0.4;
    return () => {
      scene.environment = null;
      env.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);
  return null;
}

// 외부 3D 모델 (Meshy 등에서 만든 GLB)
// ─────────────────────────────────────────────────────────────

const MODEL_FLOOR = -0.66;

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
    const scale = 1.5 / Math.max(size.y, size.x, size.z, 1e-6);
    // 가운데 정렬 후 바닥을 MODEL_FLOOR (그림자 위치)에 둔다
    const offset = new THREE.Vector3(-center.x * scale, -box.min.y * scale + MODEL_FLOOR, -center.z * scale);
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
      grad.addColorStop(0, "#FFFFFF");
      grad.addColorStop(1, "#F2F2F6");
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
        dpr={[1, 2]}
        camera={{ position: [0, 0.85, 2.7], fov: 38 }}
        gl={{ preserveDrawingBuffer: true, antialias: true, alpha: true }}
      >
        <CaptureBridge onGl={onGl} />
        <Lighting />
        <hemisphereLight args={["#FFF8F2", "#B9C7B0", 0.55]} />
        <directionalLight position={[2.2, 4, 3]} intensity={1.6} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.02}>
          <orthographicCamera attach="shadow-camera" args={[-1.5, 1.5, 1.5, -1.5, 0.1, 12]} />
        </directionalLight>
        <directionalLight position={[-3, 1.2, -2]} intensity={0.5} color="#FFE6EC" />
        {modelUrl ? (
          <ModelBoundary key={modelUrl} fallback={<Scene selection={selection} wrapId={wrapId} />} onError={() => onModelError?.()}>
            <Suspense fallback={null}>
              <ModelAsset url={modelUrl} />
            </Suspense>
          </ModelBoundary>
        ) : (
          <Scene selection={selection} wrapId={wrapId} />
        )}
        <ContactShadows position={[0, modelUrl ? MODEL_FLOOR : -1.2, 0]} opacity={0.3} scale={4} blur={2.6} far={2} />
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
