import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { MOODS, OCCASIONS, WRAP_MAP } from "../shared/catalog";
import { aiCoach, aiStatus } from "./aiCoach";

const app = express();
app.use(express.json({ limit: "100kb" }));

const CoachRequest = z.object({
  context: z.object({
    occasion: z.enum(OCCASIONS.map((o) => o.id) as [string, ...string[]]),
    mood: z.enum(MOODS.map((m) => m.id) as [string, ...string[]]),
    recipient: z.string().max(40).optional(),
    budget: z.number().int().positive().max(10_000_000).optional(),
  }),
  selection: z.record(z.string(), z.number().int().min(0).max(99)),
  wrapId: z.string().optional(),
});

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, ai: aiStatus() });
});

app.post("/api/coach", async (req, res) => {
  const parsed = CoachRequest.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "잘못된 요청이에요.", issues: parsed.error.issues });
    return;
  }
  const { context, selection, wrapId } = parsed.data;
  const result = await aiCoach(
    context as Parameters<typeof aiCoach>[0],
    selection,
    wrapId && WRAP_MAP[wrapId] ? wrapId : "kraft",
  );
  res.json(result);
});

if (process.env.NODE_ENV === "production") {
  const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../dist");
  app.use(express.static(dist));
  app.get(/^(?!\/api).*/, (_req, res) => res.sendFile(path.join(dist, "index.html")));
}

const port = Number(process.env.PORT ?? 8787);
app.listen(port, () => {
  console.log(`🌸 Flowering API → http://localhost:${port}`);
});
