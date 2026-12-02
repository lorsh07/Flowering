import { useEffect, useState } from "react";

/**
 * 3D 미리보기에 쓸 꽃다발 모델 (Meshy에서 내보낸 GLB).
 * public/models/bouquet.glb 에 파일을 두면 자동으로 사용된다.
 * 출처: https://www.meshy.ai/s/ZFiFA6
 */
export const BOUQUET_MODEL_URL = "/models/bouquet.glb";

let cached: boolean | null = null;

/** 모델 파일이 실제로 있는지 확인 (없으면 SPA 폴백으로 HTML이 오므로 content-type까지 본다) */
export function useModelAvailable(url = BOUQUET_MODEL_URL) {
  const [ok, setOk] = useState<boolean | null>(cached);
  useEffect(() => {
    if (cached !== null) return;
    fetch(url, { method: "HEAD" })
      .then((r) => r.ok && !(r.headers.get("content-type") ?? "").includes("text/html"))
      .catch(() => false)
      .then((v) => {
        cached = v;
        setOk(v);
      });
  }, [url]);
  return ok;
}
