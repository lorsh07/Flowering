import { useEffect, useState } from "react";

let cached: boolean | null = null;

/** API 서버가 떠 있고 Claude 코칭을 쓸 수 있는지 확인 */
export function useAiAvailable() {
  const [ok, setOk] = useState<boolean>(cached ?? false);
  useEffect(() => {
    if (cached !== null) return;
    fetch("/api/health")
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        cached = !!j?.ai?.available;
        setOk(cached);
      })
      .catch(() => {
        cached = false;
        setOk(false);
      });
  }, []);
  return ok;
}
