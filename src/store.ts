import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { BouquetContext, Selection } from "../shared/catalog";

export interface SavedBouquet {
  id: string;
  name: string;
  context: BouquetContext;
  selection: Selection;
  wrapId: string;
  message: string;
  /** 3D 미리보기 스냅샷 (data URL) */
  snapshot?: string;
  createdAt: number;
  updatedAt: number;
}

export interface Draft {
  /** 편집 중인 저장본 id (새로 만들면 undefined) */
  sourceId?: string;
  context: BouquetContext;
  selection: Selection;
  wrapId: string;
  message: string;
  snapshot?: string;
}

const emptyDraft = (context?: Partial<BouquetContext>): Draft => ({
  context: { occasion: "birthday", mood: "lovely", ...context },
  selection: {},
  wrapId: "kraft",
  message: "",
});

interface State {
  draft: Draft | null;
  saved: SavedBouquet[];
  startDraft: (context?: Partial<BouquetContext>) => void;
  editSaved: (id: string) => void;
  setContext: (patch: Partial<BouquetContext>) => void;
  setQty: (flowerId: string, qty: number) => void;
  addMany: (items: { flowerId: string; qty: number }[]) => void;
  clearSelection: () => void;
  setWrap: (wrapId: string) => void;
  setMessage: (message: string) => void;
  setSnapshot: (snapshot: string) => void;
  /** 초안을 저장하고 저장본 id를 반환 */
  saveDraft: (name?: string) => string;
  removeSaved: (id: string) => void;
  renameSaved: (id: string, name: string) => void;
}

const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      draft: null,
      saved: [],
      startDraft: (context) => set({ draft: emptyDraft(context) }),
      editSaved: (id) => {
        const b = get().saved.find((x) => x.id === id);
        if (!b) return;
        set({
          draft: {
            sourceId: b.id,
            context: { ...b.context },
            selection: { ...b.selection },
            wrapId: b.wrapId,
            message: b.message,
            snapshot: b.snapshot,
          },
        });
      },
      setContext: (patch) =>
        set((s) => ({ draft: { ...(s.draft ?? emptyDraft()), context: { ...(s.draft ?? emptyDraft()).context, ...patch } } })),
      setQty: (flowerId, qty) =>
        set((s) => {
          const d = s.draft ?? emptyDraft();
          const selection = { ...d.selection };
          if (qty <= 0) delete selection[flowerId];
          else selection[flowerId] = Math.min(99, qty);
          return { draft: { ...d, selection } };
        }),
      addMany: (items) =>
        set((s) => {
          const d = s.draft ?? emptyDraft();
          const selection = { ...d.selection };
          for (const { flowerId, qty } of items) selection[flowerId] = Math.min(99, (selection[flowerId] ?? 0) + qty);
          return { draft: { ...d, selection } };
        }),
      clearSelection: () => set((s) => (s.draft ? { draft: { ...s.draft, selection: {} } } : {})),
      setWrap: (wrapId) => set((s) => (s.draft ? { draft: { ...s.draft, wrapId } } : {})),
      setMessage: (message) => set((s) => (s.draft ? { draft: { ...s.draft, message } } : {})),
      setSnapshot: (snapshot) => set((s) => (s.draft ? { draft: { ...s.draft, snapshot } } : {})),
      saveDraft: (name) => {
        const { draft, saved } = get();
        if (!draft) throw new Error("저장할 꽃다발이 없어요.");
        const now = Date.now();
        const existing = draft.sourceId ? saved.find((x) => x.id === draft.sourceId) : undefined;
        const id = existing?.id ?? uid();
        const bouquet: SavedBouquet = {
          id,
          name: name ?? existing?.name ?? `나의 꽃다발 ${saved.length + 1}`,
          context: draft.context,
          selection: draft.selection,
          wrapId: draft.wrapId,
          message: draft.message,
          snapshot: draft.snapshot,
          createdAt: existing?.createdAt ?? now,
          updatedAt: now,
        };
        set({
          saved: existing ? saved.map((x) => (x.id === id ? bouquet : x)) : [bouquet, ...saved],
          draft: { ...draft, sourceId: id },
        });
        return id;
      },
      removeSaved: (id) => set((s) => ({ saved: s.saved.filter((x) => x.id !== id) })),
      renameSaved: (id, name) => set((s) => ({ saved: s.saved.map((x) => (x.id === id ? { ...x, name } : x)) })),
    }),
    { name: "flowering-v1" },
  ),
);
