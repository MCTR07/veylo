export function localDay(d: Date) {
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()]
    .map((x) => String(x).padStart(2, "0"))
    .join("-");
}
export function validDay(d: string) {
  return /^\d{4}-\d\d-\d\d$/.test(d) && localDay(new Date(d + "T12:00")) === d;
}
