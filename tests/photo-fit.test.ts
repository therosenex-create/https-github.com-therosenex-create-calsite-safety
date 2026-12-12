import { describe, expect, it } from "vitest";
import { PHOTO_JPEG_QUALITY, PHOTO_MAX_EDGE, fittedSize } from "../src/lib/photo-fit";

describe("field photo fit", () => {
  it("shrinks the long edge to 1600 and leaves smaller photos alone", () => {
    expect(fittedSize(4000, 3000)).toEqual({ width: 1600, height: 1200 });
    expect(fittedSize(800, 600)).toEqual({ width: 800, height: 600 });
    expect(fittedSize(1600, 4000)).toEqual({ width: 640, height: 1600 });
    expect(PHOTO_MAX_EDGE).toBe(1600);
    expect(PHOTO_JPEG_QUALITY).toBe(0.7);
  });
});
