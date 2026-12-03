import { describe, expect, it } from "vitest";
import { FLOWER_MAP, FLOWERS, OCCASIONS, MOODS } from "../shared/catalog";
import { alternativesFor, summarize } from "../shared/bouquet";
import { ruleCoach, starterSet } from "../shared/coach";

describe("summarize", () => {
  it("역할별 송이 수와 금액을 계산한다", () => {
    const s = summarize({ "rose-pink": 5, "babys-breath": 2, eucalyptus: 2 }, "kraft");
    expect(s.totalStems).toBe(9);
    expect(s.byRole).toEqual({ main: 5, sub: 2, green: 2 });
    expect(s.flowerPrice).toBe(5 * 4000 + 2 * 3000 + 2 * 2500);
    expect(s.wrapPrice).toBe(3000);
    expect(s.size).toBe("M");
  });

  it("알 수 없는 꽃과 0송이는 무시한다", () => {
    expect(summarize({ nope: 3, "rose-red": 0 }).totalStems).toBe(0);
  });
});

describe("starterSet", () => {
  it.each(OCCASIONS.flatMap((o) => MOODS.map((m) => [o.id, m.id] as const)))("%s / %s: 피해야 할 꽃 없이 메인·그린을 포함한다", (occasion, mood) => {
    const set = starterSet({ occasion, mood });
    expect(set.length).toBeGreaterThan(0);
    for (const sg of set) {
      expect(FLOWER_MAP[sg.flowerId]).toBeDefined();
      expect(FLOWER_MAP[sg.flowerId].avoidFor?.[occasion]).toBeUndefined();
    }
    const roles = set.map((sg) => FLOWER_MAP[sg.flowerId].role);
    expect(roles).toContain("main");
    expect(roles).toContain("green");
  });

  it("예산을 넘지 않게 줄인다", () => {
    const set = starterSet({ occasion: "birthday", mood: "lovely", budget: 30000 });
    const price = set.reduce((s, x) => s + FLOWER_MAP[x.flowerId].price * x.qty, 0) + 4000;
    expect(price).toBeLessThanOrEqual(30000);
  });
});

describe("ruleCoach", () => {
  it("빈 꽃다발엔 추천 구성을 준다", () => {
    const r = ruleCoach({ occasion: "thanks", mood: "calm" }, {});
    expect(r.score).toBe(0);
    expect(r.suggestions.length).toBeGreaterThan(0);
  });

  it("연인 선물의 노란 장미를 경고한다", () => {
    const r = ruleCoach({ occasion: "love", mood: "lovely" }, { "rose-yellow": 5, eucalyptus: 2 });
    expect(r.warnings.some((w) => w.flowerId === "rose-yellow")).toBe(true);
  });

  it("축하 자리의 흰 국화를 경고한다", () => {
    const r = ruleCoach({ occasion: "birthday", mood: "elegant" }, { "mum-white": 5 });
    expect(r.warnings.some((w) => w.flowerId === "mum-white")).toBe(true);
  });

  it("그린이 없으면 그린을 추천한다", () => {
    const r = ruleCoach({ occasion: "birthday", mood: "lovely" }, { "rose-pink": 5, "babys-breath": 2 });
    expect(r.suggestions.some((s) => FLOWER_MAP[s.flowerId].role === "green")).toBe(true);
  });

  it("균형 잡힌 구성은 높은 점수를 받는다", () => {
    const r = ruleCoach({ occasion: "birthday", mood: "lovely" }, { "rose-pink": 5, "spray-rose": 2, eucalyptus: 2 });
    expect(r.warnings).toHaveLength(0);
    expect(r.score).toBeGreaterThanOrEqual(85);
  });

  it("색이 너무 많으면 경고한다", () => {
    const r = ruleCoach(
      { occasion: "birthday", mood: "bright" },
      { "rose-red": 1, "rose-yellow": 1, "tulip-purple": 1, hydrangea: 1, gerbera: 1, eucalyptus: 1 },
    );
    expect(r.warnings.some((w) => !w.flowerId && w.text.includes("색"))).toBe(true);
  });

  it("예산 초과를 알려준다", () => {
    const r = ruleCoach({ occasion: "birthday", mood: "lovely", budget: 30000 }, { peony: 5, eucalyptus: 2 });
    expect(r.warnings.some((w) => w.text.includes("예산"))).toBe(true);
  });
});

describe("alternativesFor", () => {
  it("시즌 꽃의 대체 꽃은 같은 역할의 연중 꽃이다", () => {
    for (const f of FLOWERS.filter((x) => x.season !== "연중")) {
      const alts = alternativesFor(f);
      expect(alts.length).toBeGreaterThan(0);
      for (const a of alts) {
        expect(a.role).toBe(f.role);
        expect(a.season).toBe("연중");
      }
    }
  });
});

describe("alternativesFor (상황 고려)", () => {
  it("연인 선물이면 카네이션을 대체 꽃으로 추천하지 않는다", () => {
    for (const f of FLOWERS.filter((x) => x.season !== "연중")) {
      expect(alternativesFor(f, 3, "love").some((a) => a.id === "carnation")).toBe(false);
    }
  });
});
