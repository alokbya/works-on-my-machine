import { expect, it } from "vitest";
import { quote, STOCKS } from "./today.ts";

const NINE = 9 * 60;
const minutes = Array.from({ length: 15 * 60 }, (_, minute) => NINE + minute);

it("gives every stock a believable price all day", () => {
  for (const stock of STOCKS) {
    for (const minute of minutes) {
      const { price, change } = quote(stock, minute);
      expect(price).toBeGreaterThan(stock.yesterday * 0.7);
      expect(price - change).toBeCloseTo(stock.yesterday);
    }
  }
});

it("moves the prices only while the market is open", () => {
  for (const stock of STOCKS) {
    const at = (hour: number, minute = 0) => quote(stock, hour * 60 + minute).price;
    expect(at(9)).toBe(at(9, 30));
    expect(at(13)).not.toBe(at(9, 30));
    expect(at(20)).toBe(at(16));
  }
});

it("lets toner only fall", () => {
  const toner = STOCKS.find(({ symbol }) => symbol === "CYNTNR")!;
  const prices = minutes.map((minute) => quote(toner, minute).price);
  expect(prices).toEqual([...prices].sort((a, b) => b - a));
});

it("uses no symbol that a real stock exchange could have", () => {
  expect(STOCKS.every(({ symbol }) => symbol.length === 6)).toBe(true);
});
