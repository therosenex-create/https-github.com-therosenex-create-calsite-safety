import { describe, expect, it } from "vitest";
import { displayStoredText } from "../src/lib/stored-text";

describe("stored text display", () => {
  it("shows Spanish for known built-in text and leaves English and unknown text unchanged", () => {
    const sample = "Keep walkways clear and report hazards to the foreman.";
    const missed = "Riley Worker is still checked in at North Yard sidewalk. The record was not closed automatically.";
    const customer = "Customer wrote this sentence about the walkway.";

    expect(displayStoredText("en", sample)).toBe(sample);
    expect(displayStoredText("en", "Check-out is missing")).toBe("Check-out is missing");
    expect(displayStoredText("es", sample)).toBe("Mantenga los pasillos despejados e informe los peligros a quien dirige el trabajo.");
    expect(displayStoredText("es", "Check-out is missing")).toBe("Falta el registro de salida");
    expect(displayStoredText("es", missed)).toBe("Riley Worker sigue registrado en North Yard sidewalk. El registro no se cerró automáticamente.");
    expect(displayStoredText("es", customer)).toBe(customer);
    expect(displayStoredText("es", "Heat illness orientation has a date of 2026-12-30.")).toBe(
      "Heat illness orientation tiene fecha 2026-12-30.",
    );
  });
});
