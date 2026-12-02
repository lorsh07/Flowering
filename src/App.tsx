import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { Home } from "./screens/Home";
import { Pick } from "./screens/Pick";
import { CardScreen } from "./screens/Card";

// 3D 화면은 three.js 번들이 커서 필요할 때 불러온다
const Preview = lazy(() => import("./screens/Preview"));

export function App() {
  return (
    <div className="app-frame">
      <Suspense fallback={<div className="loading">3D 화면을 준비하는 중…</div>}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/pick" element={<Pick />} />
          <Route path="/preview" element={<Preview />} />
          <Route path="/card/:id" element={<CardScreen />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </div>
  );
}
