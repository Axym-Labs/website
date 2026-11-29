import { describe, expect, it } from "vitest";
import { compact, labelLines, niceTicks, tickDecimals } from "./format";
import { frontier, median } from "./pareto";

describe("frontier", () => {
  const points = [
    { id: "fast-weak", x: 100, y: 0.2 },
    { id: "slow-strong", x: 1, y: 0.6 },
    { id: "dominated", x: 10, y: 0.1 },
    { id: "middle", x: 10, y: 0.4 },
  ];

  it("keeps the non-dominated points when higher x is better", () => {
    expect(frontier(points, true)).toEqual(["fast-weak", "middle", "slow-strong"]);
  });

  it("keeps the non-dominated points when lower x is better", () => {
    expect(frontier(points, false)).toEqual(["slow-strong"]);
  });

  it("keeps the non-dominated points when lower y is better", () => {
    expect(frontier(points, true, false)).toEqual(["fast-weak", "dominated"]);
  });
});

describe("bar labels", () => {
  it("wraps names at spaces and hyphens", () => {
    expect(labelLines("AxoSim medium", 8)).toEqual(["AxoSim", "medium"]);
    expect(labelLines("AxoSim high-fidelity", 8)).toEqual(["AxoSim", "high-", "fidelity"]);
    expect(labelLines("Branch-ELM", 12)).toEqual(["Branch-ELM"]);
  });
});

describe("helpers", () => {
  it("takes medians of odd and even counts", () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 2, 3])).toBe(2.5);
  });

  it("formats compact numbers", () => {
    expect(compact(123572600)).toBe("124M");
    expect(compact(15420)).toBe("15.4k");
    expect(compact(7.2)).toBe("7.2");
  });

  it("covers the range with nice ticks", () => {
    const ticks = niceTicks(0, 0.62);
    expect(ticks[0]).toBe(0);
    expect(ticks[ticks.length - 1]).toBeGreaterThanOrEqual(0.62);
    expect(tickDecimals(ticks)).toBe(1);
    expect(tickDecimals(niceTicks(0, 0.13))).toBe(2);
  });
});
