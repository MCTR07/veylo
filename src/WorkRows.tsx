import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePrinting } from "./usePrinting";
import { rowOffsets, visibleRows } from "./windowing";

type Work = { id: number; height?: number };
type Props = {
  board: boolean;
  rows: Work[];
  header: ReactNode;
  name: string;
  heights: Record<string, number>;
  defaultHeight: number;
  children: (row: Work, index: number) => ReactNode;
};
const minWindowSize = 100;

export function WorkRows(props: Props) {
  if (props.board || props.rows.length <= minWindowSize)
    return (
      <div className={props.board ? "cards" : "scroll"}>
        {props.header}
        {props.rows.map(props.children)}
      </div>
    );
  return <WindowedRows {...props} />;
}

function WindowedRows({
  rows,
  defaultHeight,
  heights,
  header,
  name,
  children,
}: Props) {
  const viewport = useRef<HTMLDivElement>(null);
  const [pos, move] = useState({ top: 0, height: 720 });
  const [focused, focus] = useState<number | null>(null);
  const [dragging, drag] = useState<number | null>(null);
  const [all, showAll] = useState(false);
  const printing = usePrinting();
  const windowed = !all && !printing;
  const offsets = rowOffsets(
    rows.map((row) => {
      const h = Number(heights[row.id] || row.height || defaultHeight);
      return Number.isFinite(h) && h > 0 ? h : 54;
    }),
  );
  const indices = windowed
    ? visibleRows(
        offsets,
        pos.top,
        pos.height,
        [focused, dragging]
          .filter((id) => id !== null)
          .map((id) => rows.findIndex((r) => r.id === id)),
      )
    : rows.map((_, i) => i);

  useLayoutEffect(() => {
    const el = viewport.current!;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const top = el.scrollTop,
        height = el.clientHeight;
      move((prev) =>
        prev.top === top && prev.height === height ? prev : { top, height },
      );
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    const observer = new ResizeObserver(schedule);
    observer.observe(el);
    el.addEventListener("scroll", schedule, { passive: true });
    measure();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      el.removeEventListener("scroll", schedule);
    };
  }, [windowed, rows.length]);
  function idOf(target: EventTarget) {
    const node =
      target instanceof Element && target.closest<HTMLElement>("[data-row-id]");
    return node ? Number(node.dataset.rowId) : null;
  }
  const contents: ReactNode[] = [];
  let cursor = 0;
  function spacer(next: number) {
    if (next > cursor)
      contents.push(
        <div
          aria-hidden="true"
          key={"gap-" + cursor}
          style={{ height: offsets[next] - offsets[cursor] }}
        />,
      );
  }
  for (const i of indices) {
    spacer(i);
    contents.push(children(rows[i], i));
    cursor = i + 1;
  }
  spacer(rows.length);
  return (
    <>
      <div className="strip listDisplay">
        <span>{rows.length} rows</span>
        <button aria-pressed={all} type="button" onClick={() => showAll(!all)}>
          {all ? "Use compact rendering" : "Show all rows"}
        </button>
      </div>
      <div
        className={windowed ? "scroll windowed" : "scroll"}
        ref={viewport}
        role="region"
        aria-label={name + " work list"}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget || !windowed) return;
          const el = e.currentTarget;
          if (e.key === "Home" || e.key === "End") {
            e.preventDefault();
            el.scrollTop = e.key === "Home" ? 0 : el.scrollHeight;
          }
        }}
        onFocusCapture={(e) => focus(idOf(e.target))}
        onBlurCapture={(e) =>
          focus(e.relatedTarget ? idOf(e.relatedTarget) : null)
        }
        onDragStartCapture={(e) => drag(idOf(e.target))}
        onDragEndCapture={() => drag(null)}
        onDropCapture={() => drag(null)}
      >
        {header}
        <div role="list" aria-label={name}>
          {contents}
        </div>
      </div>
    </>
  );
}

// Keep text entry local so a keystroke does not re-filter every task and group.
export function WorkSearch({
  ticketPage,
  value,
  apply,
}: {
  ticketPage: boolean;
  value: string;
  apply: (next: string) => void;
}) {
  const [text, set] = useState(value);
  const timeout = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timeout.current), []);
  useEffect(() => {
    set(value);
  }, [value]);
  function commit(next: string) {
    clearTimeout(timeout.current);
    set(next);
    if (next !== value) apply(next);
  }
  return (
    <input
      aria-label={ticketPage ? "Search tickets" : "Search work"}
      placeholder={ticketPage ? "Search tickets…" : "Search work…"}
      value={text}
      onChange={(e) => {
        const next = e.currentTarget.value;
        clearTimeout(timeout.current);
        if (!next) return commit("");
        set(next);
        timeout.current = window.setTimeout(() => commit(next), 150);
      }}
      onBlur={() => commit(text)}
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing) return;
        if (e.key === "Enter") commit(text);
        if (e.key === "Escape") commit("");
      }}
    />
  );
}
