/**
 * 3D 미리보기에 쓰는 꽃 어레인지먼트 모델.
 * 원본: models/FL123 (FL123 FBX.FBX) — FBX를 GLB로 변환하고 텍스처 크기·폴리곤 수를 줄였다.
 */
export interface ArrangementModel {
  id: string;
  name: string;
  url: string;
}

export const ARRANGEMENT_MODELS: ArrangementModel[] = [
  { id: "peony", name: "작약 · 백합", url: "/models/fl123-peony.glb" },
  { id: "hydrangea", name: "수국 · 화이트", url: "/models/fl123-hydrangea.glb" },
];
