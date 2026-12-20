const inrIntegerFormatter = new Intl.NumberFormat("en-IN");

/**
 * Formats an integer amount in paise as Indian Rupees (e.g., 90000 -> "₹900.00").
 * Uses integer division/remainder to avoid floating-point rounding issues.
 */
export function formatPaise(paise) {
  const value = Number.isInteger(paise) ? paise : 0;
  const sign = value < 0 ? "-" : "";
  const abs = Math.abs(value);
  const rupees = Math.floor(abs / 100);
  const remainingPaise = String(abs % 100).padStart(2, "0");
  return `${sign}₹${inrIntegerFormatter.format(rupees)}.${remainingPaise}`;
}

/**
 * Parses a rupee input string (e.g., "900", "900.5", "19.99") into exact integer paise.
 * Returns null if the input is not a valid non-negative amount with at most 2 decimal places.
 */
export function parseRupeesToPaise(rawInput) {
  const cleaned = String(rawInput ?? "").trim();
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) {
    return null;
  }

  const [rupeePart, paisePart = ""] = cleaned.split(".");
  const rupees = Number(rupeePart);
  const paise = Number(paisePart.padEnd(2, "0"));
  return rupees * 100 + paise;
}

/**
 * Converts integer paise back to a plain decimal string for form inputs (e.g., 3334 -> "33.34").
 */
export function paiseToInputString(paise) {
  const abs = Math.abs(paise);
  const rupees = Math.floor(abs / 100);
  const remainingPaise = String(abs % 100).padStart(2, "0");
  return `${rupees}.${remainingPaise}`;
}

export function formatTimestamp(isoString) {
  const date = new Date(isoString);
  return date.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function shortName(fullName) {
  return String(fullName || "").trim().split(" ")[0];
}

/**
 * Computes the exact equal-split preview in integer paise so the UI matches
 * the backend's remainder rule before the user submits the expense.
 */
export function previewEqualSplit(amountPaise, members) {
  if (!Number.isInteger(amountPaise) || amountPaise <= 0 || !members.length) {
    return [];
  }

  const baseShare = Math.floor(amountPaise / members.length);
  const remainder = amountPaise % members.length;

  return members.map((member, index) => ({
    userId: member.id,
    name: member.name,
    amount: index < remainder ? baseShare + 1 : baseShare,
    extraPaisa: index < remainder,
  }));
}
