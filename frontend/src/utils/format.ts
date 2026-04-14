export function formatCompactValue(value: number | string) {
  if (typeof value === "string") {
    return value;
  }

  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 2,
    notation: Math.abs(value) >= 1000 ? "compact" : "standard"
  }).format(value);
}

export function formatPercentValue(value: number | string) {
  if (typeof value === "string") {
    return value;
  }

  return `${value.toFixed(1)}%`;
}

export function formatLabel(value: string) {
  return value
    .replace(/_/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}
