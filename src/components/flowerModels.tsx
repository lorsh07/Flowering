// FL123 원본 모델에서 떼어 낸 꽃 부품(public/models/flora-parts.glb)을 꽃 종류별로 연결한다.
// 원본에 없는 색은 꽃잎 텍스처의 명암만 살리고 색을 입혀(틴트) 표현하고,
// 원본에 비슷한 꽃이 아예 없는 종류는 절차적으로 그린 꽃(flora.tsx)을 쓴다.
import { useGLTF } from "@react-three/drei";
import { useMemo } from "react";
import * as THREE from "three";
import type { Flower } from "../../shared/catalog";

export const FLORA_PARTS_URL = "/models/flora-parts.glb";

type PartName =
  | "peony_pink"
  | "peony_white"
  | "peony_white2"
  | "hydrangea"
  | "lily"
  | "lisianthus_pink"
  | "lisianthus_white"
  | "lace"
  | "branch"
  | "leaf_stem";

interface ModelSpec {
  part: PartName;
  /** head: 꽃 머리만 (줄기는 따로 그림, 지름 1로 정규화) · stem: 줄기째 부품 (길이 1로 정규화) */
  kind: "head" | "stem";
  /** head: 꽃 머리 지름 배율 (flower.size에 곱함) · stem: 길이 배율 */
  scale?: number;
  /** 입힐 색. 없으면 원본 그대로 */
  tint?: string;
  /** 틴트 강도 0~1 */
  amount?: number;
  /** 꽃잎 안의 초록(꽃받침·잎)은 원래 색 유지 */
  keepGreen?: boolean;
}

/** 카탈로그 꽃 → 3D 부품. 여기에 없는 꽃은 절차적 모델을 쓴다. */
const MODEL_MAP: Record<string, ModelSpec> = {
  "rose-red": { part: "peony_white2", kind: "head", scale: 0.8, tint: "#B8142F", amount: 0.95, keepGreen: true },
  "rose-pink": { part: "peony_white2", kind: "head", scale: 0.8, tint: "#F08FA8", amount: 0.9, keepGreen: true },
  "rose-white": { part: "peony_white2", kind: "head", scale: 0.8 },
  "rose-yellow": { part: "peony_white2", kind: "head", scale: 0.8, tint: "#F4C838", amount: 0.9, keepGreen: true },
  peony: { part: "peony_pink", kind: "head", scale: 0.78 },
  ranunculus: { part: "peony_white", kind: "head", scale: 0.85, tint: "#F79A70", amount: 0.9, keepGreen: true },
  carnation: { part: "peony_white", kind: "head", scale: 0.9, tint: "#D42A47", amount: 0.95, keepGreen: true },
  lily: { part: "lily", kind: "head", scale: 1.15 },
  hydrangea: { part: "hydrangea", kind: "head", scale: 0.62, tint: "#8FAAE0", amount: 0.85, keepGreen: false },
  lisianthus: { part: "lisianthus_white", kind: "stem", tint: "#C9B0E6", amount: 0.8, keepGreen: true },
  "spray-rose": { part: "lisianthus_pink", kind: "stem" },
  "babys-breath": { part: "lace", kind: "stem", scale: 0.8 },
  statice: { part: "lace", kind: "stem", scale: 0.8, tint: "#7E66C2", amount: 0.85, keepGreen: true },
  eucalyptus: { part: "branch", kind: "stem", tint: "#93AE9F", amount: 0.55, keepGreen: false },
  salal: { part: "leaf_stem", kind: "stem" },
  ruscus: { part: "branch", kind: "stem" },
};

export function modelSpecFor(flower: Flower): ModelSpec | undefined {
  return MODEL_MAP[flower.id];
}

// ─────────────────────────────────────────────────────────────
// 틴트 재질: 텍스처의 밝기(명암)는 살리고 색만 바꾼다
// ─────────────────────────────────────────────────────────────
const tintCache = new Map<string, THREE.Material>();

function tinted(base: THREE.Material, spec: ModelSpec): THREE.Material {
  if (!spec.tint) return base;
  const key = `${base.uuid}|${spec.tint}|${spec.amount}|${spec.keepGreen}`;
  const hit = tintCache.get(key);
  if (hit) return hit;
  const m = (base as THREE.MeshStandardMaterial).clone();
  const tint = new THREE.Color(spec.tint);
  const amount = spec.amount ?? 0.9;
  const keepGreen = spec.keepGreen ? 1 : 0;
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uTint = { value: tint };
    shader.uniforms.uTintAmt = { value: amount };
    shader.uniforms.uKeepGreen = { value: keepGreen };
    shader.fragmentShader =
      "uniform vec3 uTint;\nuniform float uTintAmt;\nuniform float uKeepGreen;\n" +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        `#ifdef USE_MAP
  vec4 sampledDiffuseColor = texture2D( map, vMapUv );
  float lum = dot( sampledDiffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) );
  vec3 tintCol = uTint * ( 0.3 + 0.85 * lum );
  float green = uKeepGreen * smoothstep( 0.015, 0.08, sampledDiffuseColor.g - max( sampledDiffuseColor.r, sampledDiffuseColor.b ) );
  vec3 col = mix( sampledDiffuseColor.rgb, tintCol, uTintAmt * ( 1.0 - green ) );
  diffuseColor *= vec4( col, sampledDiffuseColor.a );
#endif`,
      );
  };
  m.customProgramCacheKey = () => `tint-${keepGreen}`;
  tintCache.set(key, m);
  return m;
}

/** 부품 하나를 (필요하면 색을 입혀) 그린다. 원점은 꽃 밑동 또는 줄기 끝, +Y가 꽃이 향하는 방향. */
export function FlowerPart({ spec }: { spec: ModelSpec }) {
  const { scene } = useGLTF(FLORA_PARTS_URL);
  // 재질이 여러 개인 부품은 Group(자식 Mesh 여러 개)으로 들어온다
  const node = scene.getObjectByName(spec.part);
  const obj = useMemo(() => {
    if (!node) return null;
    const c = node.clone(true);
    c.position.set(0, 0, 0);
    c.quaternion.identity();
    c.scale.set(1, 1, 1);
    c.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.material = Array.isArray(mesh.material) ? mesh.material.map((m) => tinted(m, spec)) : tinted(mesh.material, spec);
      mesh.castShadow = true;
    });
    return c;
  }, [node, spec]);
  if (!obj) return null;
  return <primitive object={obj} />;
}

useGLTF.preload(FLORA_PARTS_URL);
