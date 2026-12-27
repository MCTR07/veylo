// Browsers can shrink or pan the visual viewport while a keyboard is open.
// Only adjust the dialog's own scroll position. Leave pinch zoom to the user.
export function trackEditorViewport(editor: HTMLDialogElement) {
  const mobile = window.matchMedia(
    "(max-width: 820px), (max-width: 1024px) and (max-height: 500px)",
  );
  const viewport = window.visualViewport;
  let frame = 0;

  function clear() {
    editor.style.removeProperty("--editor-bottom");
    editor.style.removeProperty("--editor-height");
    delete editor.dataset.short;
  }
  function resize() {
    if (
      !editor.open ||
      !mobile.matches ||
      (viewport && Math.abs(viewport.scale - 1) > 0.01)
    ) {
      clear();
      return;
    }
    const height = viewport?.height || window.innerHeight;
    const bottom = Math.max(
      0,
      window.innerHeight - height - (viewport?.offsetTop || 0),
    );
    editor.style.setProperty("--editor-bottom", bottom + "px");
    editor.style.setProperty("--editor-height", height + "px");
    editor.dataset.short = height < 300 ? "true" : "false";

    const field = document.activeElement;
    if (
      !(field instanceof HTMLElement) ||
      field === editor ||
      !editor.contains(field)
    )
      return;
    const box = editor.getBoundingClientRect();
    const focus = field.getBoundingClientRect();
    const submit = editor.querySelector("form > button.primary:last-child");
    const footer =
      submit && field !== submit
        ? submit.getBoundingClientRect().top
        : box.bottom;
    const top = box.top + 8;
    const end = Math.min(box.bottom, footer) - 16;
    const label = field.closest("label")?.getBoundingClientRect();
    const start =
      label && focus.bottom - label.top <= end - top ? label.top : focus.top;
    if (start < top || focus.height > end - top)
      editor.scrollTop += start - top;
    else if (focus.bottom > end) editor.scrollTop += focus.bottom - end;
  }
  function schedule() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(resize);
  }
  resize();
  viewport?.addEventListener("resize", schedule);
  viewport?.addEventListener("scroll", schedule);
  window.addEventListener("resize", schedule);
  editor.addEventListener("focusin", schedule);
  return () => {
    cancelAnimationFrame(frame);
    viewport?.removeEventListener("resize", schedule);
    viewport?.removeEventListener("scroll", schedule);
    window.removeEventListener("resize", schedule);
    editor.removeEventListener("focusin", schedule);
    clear();
  };
}
