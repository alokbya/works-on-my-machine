import { describe, expect, it } from "vitest";
import type { Introduction, Update } from "../shared/story.ts";
import { type DayResult, HIGH_OPINION, MOST_POINTS, outcomeOf, scoreOf, totalOf } from "./score.ts";

const introductions: readonly Introduction[] = ["confident", "modest", "joking"];
const updates: readonly Update[] = ["straightforward", "roundabout"];
const day = (closed: number, opinion: number, introduction: Introduction = "modest", total = 3): DayResult =>
  ({ closed, total, opinion, introduction });

describe("the score (STU-3)", () => {
  it("gives 20 points for each of the three tickets", () => {
    expect([0, 1, 2, 3].map((closed) => scoreOf(day(closed, 50), "straightforward").tickets)).toEqual([0, 20, 40, 60]);
  });

  it("gives up to 25 points for the opinion", () => {
    expect([0, 20, 50, 80, 100].map((opinion) => scoreOf(day(3, opinion), "straightforward").opinion)).toEqual([0, 5, 13, 20, 25]);
  });

  // Update points for 0, 1, 2 and 3 closed tickets.
  const table: readonly (readonly [Update, "high" | "low", Introduction, readonly number[]])[] = [
    ["straightforward", "high", "modest", [6, 9, 12, 15]],
    ["straightforward", "high", "joking", [6, 9, 12, 15]],
    ["straightforward", "high", "confident", [0, 5, 10, 15]],
    ["straightforward", "low", "modest", [6, 9, 12, 15]],
    ["straightforward", "low", "joking", [6, 9, 12, 15]],
    ["straightforward", "low", "confident", [0, 5, 10, 15]],
    ["roundabout", "high", "modest", [10, 10, 10, 5]],
    ["roundabout", "high", "joking", [10, 10, 10, 5]],
    ["roundabout", "high", "confident", [4, 6, 8, 5]],
    ["roundabout", "low", "modest", [0, 0, 0, 5]],
    ["roundabout", "low", "joking", [0, 0, 0, 5]],
    ["roundabout", "low", "confident", [0, 0, 0, 5]],
  ];
  it.each(table)("%s, %s opinion, %s introduction", (update, opinion, introduction, points) => {
    const value = opinion === "high" ? HIGH_OPINION : HIGH_OPINION - 1;
    expect([0, 1, 2, 3].map((closed) => scoreOf(day(closed, value, introduction), update).update)).toEqual(points);
  });

  it("knows the four results in section 8", () => {
    expect(outcomeOf(day(1, 80), "straightforward")).toBe("clear");
    expect(outcomeOf(day(1, 80), "roundabout")).toBe("gets-by");
    expect(outcomeOf(day(1, 20), "roundabout")).toBe("falls-apart");
    expect(outcomeOf(day(3, 80), "roundabout")).toBe("undersold");
    expect(outcomeOf(day(3, 20), "roundabout")).toBe("undersold");
  });

  it("throws away earned credit when a player with every ticket done is vague", () => {
    for (const introduction of introductions) {
      const clear = totalOf(scoreOf(day(3, 100, introduction), "straightforward"));
      const vague = totalOf(scoreOf(day(3, 100, introduction), "roundabout"));
      expect([clear, vague]).toEqual([100, 90]);
    }
  });

  it("costs more to leave tickets open after the confident introduction, unless Diane has already taken every point", () => {
    for (const closed of [0, 1, 2]) {
      const points = (introduction: Introduction, update: Update, opinion: number) => scoreOf(day(closed, opinion, introduction), update).update;
      expect(points("confident", "straightforward", 50)).toBeLessThan(points("modest", "straightforward", 50));
      expect(points("confident", "roundabout", 80)).toBeLessThan(points("modest", "roundabout", 80));
      expect(points("confident", "roundabout", 20)).toBe(0);
    }
  });

  it("stays inside its limits, and one more closed ticket or a better opinion never costs points", () => {
    for (const introduction of introductions) {
      for (const update of updates) {
        for (const total of [1, 2, 3]) {
          for (let closed = 0; closed <= total; closed++) {
            for (let opinion = 0; opinion <= 100; opinion++) {
              const score = scoreOf(day(closed, opinion, introduction, total), update);
              for (const part of ["tickets", "opinion", "update"] as const) {
                expect(score[part]).toBeGreaterThanOrEqual(0);
                expect(score[part]).toBeLessThanOrEqual(MOST_POINTS[part]);
                expect(Number.isInteger(score[part])).toBe(true);
              }
              if (closed > 0) {
                expect(totalOf(score)).toBeGreaterThan(totalOf(scoreOf(day(closed - 1, opinion, introduction, total), update)));
              }
              if (opinion > 0) {
                expect(totalOf(score)).toBeGreaterThanOrEqual(totalOf(scoreOf(day(closed, opinion - 1, introduction, total), update)));
              }
            }
          }
        }
      }
    }
  });

  it("gives all 60 points for the only ticket, as long as the other missions are not written", () => {
    expect(scoreOf(day(1, 50, "modest", 1), "straightforward")).toEqual({ tickets: 60, opinion: 13, update: 15 });
    expect(scoreOf(day(0, 50, "modest", 1), "straightforward")).toEqual({ tickets: 0, opinion: 13, update: 12 });
  });
});
