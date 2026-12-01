/** Keeps digits and a single decimal separator with at most 2 fractional digits (BRL). */
export function sanitizeBrlInput(value: string): string {
  if (!value) {
    return "";
  }

  const cleaned = value.replace(/[^\d,.]/g, "");
  if (!cleaned) {
    return "";
  }

  const lastComma = cleaned.lastIndexOf(",");
  const lastDot = cleaned.lastIndexOf(".");
  const sepIndex = Math.max(lastComma, lastDot);

  if (sepIndex === -1) {
    return cleaned.replace(/[,.]/g, "");
  }

  const sep = cleaned[sepIndex];
  const intPart = cleaned.slice(0, sepIndex).replace(/[,.]/g, "");
  const fracPart = cleaned.slice(sepIndex + 1).replace(/[,.]/g, "").slice(0, 2);
  const endsWithSep = value.endsWith(",") || value.endsWith(".");

  if (fracPart.length === 0 && endsWithSep) {
    return `${intPart}${sep}`;
  }

  return fracPart.length > 0 ? `${intPart}${sep}${fracPart}` : intPart;
}

export function parseBrlInput(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed || trimmed === "," || trimmed === ".") {
    return null;
  }
  const normalized = trimmed.replace(",", ".");
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

/** Normalized API / payload string with exactly 2 decimal places. */
export function formatBrlPayload(value: string): string {
  const parsed = parseBrlInput(value);
  if (parsed === null) {
    return "0.00";
  }
  return parsed.toFixed(2);
}

export function createBrlInputHandler(setValue: (next: string) => void) {
  return (event: { target: { value: string } }) => {
    setValue(sanitizeBrlInput(event.target.value));
  };
}