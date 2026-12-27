// PostgreSQL's jsonb::text writes a space after each structural comma
// and colon, and prints exponents in plain decimal notation. Count these
// bytes as well as the UTF-8 bytes of the actual workspace being saved.
export function storedSize(doc: Record<string, any>) {
  let extra = 0;
  const compact = JSON.stringify(doc, (_, v) => {
    if (v && typeof v === "object") {
      const list = Array.isArray(v);
      const n = list ? v.length : Object.keys(v).length;
      extra += Math.max(0, n - 1) + (list ? 0 : n);
    } else if (typeof v === "number") {
      if (!Number.isFinite(v))
        throw Error("Invalid or incompatible workspace backup.");
      const absolute = String(Math.abs(v));
      const [mantissa, power] = absolute.split("e");
      if (power) {
        const digits = mantissa.replace(".", "").length;
        const exponent = Number(power);
        const width = exponent < 0 ? 1 - exponent + digits : exponent + 1;
        extra += width - absolute.length;
      }
    }
    return v;
  });
  return new TextEncoder().encode(compact).length + extra;
}
