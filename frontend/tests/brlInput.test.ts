import { describe, expect, it } from "vitest";

import {
  formatBrlPayload,
  parseBrlInput,
  sanitizeBrlInput,
} from "../src/utils/brlInput";

describe("sanitizeBrlInput", () => {
  it("limits fractional digits to 2", () => {
    expect(sanitizeBrlInput("12,345")).toBe("12,34");
    expect(sanitizeBrlInput("99.999")).toBe("99.99");
  });

  it("preserves trailing decimal separator while typing", () => {
    expect(sanitizeBrlInput("10,")).toBe("10,");
    expect(sanitizeBrlInput("10.")).toBe("10.");
  });

  it("strips invalid characters", () => {
    expect(sanitizeBrlInput("12abc,34xy")).toBe("12,34");
  });
});

describe("formatBrlPayload", () => {
  it("formats with two decimal places", () => {
    expect(formatBrlPayload("10,5")).toBe("10.50");
    expect(formatBrlPayload("10")).toBe("10.00");
  });
});

describe("parseBrlInput", () => {
  it("parses comma decimal", () => {
    expect(parseBrlInput("35,50")).toBe(35.5);
  });
});