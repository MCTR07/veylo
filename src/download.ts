export function download(name: string, body: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([body], {
      type: name.endsWith("json")
        ? "application/json"
        : name.endsWith("ics")
          ? "text/calendar;charset=utf-8"
          : "text/csv;charset=utf-8",
    }),
  );
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}
