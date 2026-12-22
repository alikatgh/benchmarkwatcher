import { describe, expect, it } from "vitest";
import {
  formatCompactNumber,
  formatInteger,
  formatPercent,
  formatPrice,
  formatSignedDelta,
} from "@benchmarkwatcher/ui";

describe("BenchmarkWatcher numeric formatters", () => {
  it("formats tabular prices with exact fixed decimals", () => {
    expect(formatPrice(3618.2, 2)).toBe("3,618.20");
    expect(formatPrice(null, 2)).toBe("—");
    expect(formatPrice(Number.NaN, 2)).toBe("—");
  });

  it("formats signed deltas and percentages consistently", () => {
    expect(formatPercent(4.256)).toBe("+4.26%");
    expect(formatPercent(-1.5)).toBe("-1.50%");
    expect(formatPercent(0)).toBe("0.00%");
    expect(formatSignedDelta(12.5, 2)).toBe("+12.50");
    expect(formatSignedDelta(-0.4, 2)).toBe("-0.40");
  });

  it("formats large library and SEC financial quantities compactly", () => {
    expect(formatInteger(12055997)).toBe("12,055,997");
    expect(formatCompactNumber(29_700_000_000_000)).toBe("29.70T");
    expect(formatCompactNumber(1_400_000_000)).toBe("1.40B");
    expect(formatCompactNumber(156_200_000)).toBe("156.20M");
  });
});
