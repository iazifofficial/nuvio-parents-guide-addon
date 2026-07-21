import { describe, expect, it } from "vitest";
import { sanitizeText } from "../src/lib/text.js";

describe("sanitization", () => {
  it("removes markup and script content", () => {
    expect(
      sanitizeText(" <b>Neutral</b> <script>alert(1)</script> description "),
    ).toBe("Neutral description");
  });
});
