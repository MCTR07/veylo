import { useEffect, useRef, useState } from "react";
import { swapPositions } from "./dailyModel";

type Task = Record<string, any>;
type Update = (edit: (board: { items: Task[] }) => void) => void;
const dragType = "application/x-veylo-priority";

export function usePrioritySwap(
  days: Map<string, Task[]>,
  update: Update,
  surface: string,
) {
  const [held, hold] = useState(0);
  const [feedback, announce] = useState("");
  const press = useRef<number | undefined>(undefined);
  const dragging = useRef(0);

  function clearPress() {
    window.clearTimeout(press.current);
    press.current = undefined;
  }
  function reset() {
    clearPress();
    dragging.current = 0;
    hold(0);
  }
  useEffect(() => {
    reset();
    announce("");
    return clearPress;
  }, [surface]);

  function select(task: Task) {
    hold(task.id);
    announce(
      "Selected " +
        task.title +
        ". Choose another task on this date, or press Escape to cancel.",
    );
  }
  function swap(date: string, from: number, to: number) {
    reset();
    if (from === to) {
      announce("Swap cancelled.");
      return;
    }
    const list = days.get(date) || [];
    const a = list.findIndex((row) => row.id === from);
    const z = list.findIndex((row) => row.id === to);
    if (a < 0 || z < 0) {
      announce("Choose two tasks on the same date.");
      return;
    }
    update((n) => swapPositions(n.items, from, to));
    announce("Swapped positions " + (a + 1) + " and " + (z + 1) + ".");
  }
  function keys(task: Task) {
    return {
      "aria-keyshortcuts": "Alt+ArrowUp Alt+ArrowDown",
      title: "Swap with the previous or next task using Alt + ↑ or Alt + ↓",
      onKeyDown(e: React.KeyboardEvent<HTMLElement>) {
        if (e.key === "Escape" && held) {
          reset();
          announce("Swap cancelled.");
          return;
        }
        if (
          !e.altKey ||
          e.ctrlKey ||
          e.metaKey ||
          !["ArrowUp", "ArrowDown"].includes(e.key)
        )
          return;
        e.preventDefault();
        const target = e.currentTarget;
        const list = days.get(task.date) || [];
        const index = list.findIndex((x) => x.id === task.id);
        const other = list[index + (e.key === "ArrowUp" ? -1 : 1)];
        if (index < 0 || !other) {
          announce("No task in that direction on this date.");
          return;
        }
        swap(task.date, task.id, other.id);
        requestAnimationFrame(() => {
          if (target.isConnected && document.activeElement === document.body)
            target.focus();
        });
      },
    };
  }
  function drag(task: Task) {
    return {
      draggable: true,
      onDragStart(e: React.DragEvent) {
        reset();
        dragging.current = task.id;
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData(dragType, "move");
      },
      onDragOver(e: React.DragEvent) {
        if (dragging.current && e.dataTransfer.types.includes(dragType))
          e.preventDefault();
      },
      onDragEnd: reset,
      onDrop(e: React.DragEvent) {
        if (!dragging.current || !e.dataTransfer.types.includes(dragType))
          return;
        e.preventDefault();
        swap(task.date, dragging.current, task.id);
      },
    };
  }
  function grip(task: Task) {
    return {
      ...keys(task),
      ...drag(task),
      onPointerDown(e: React.PointerEvent<HTMLButtonElement>) {
        if (!e.isPrimary || e.button !== 0) return;
        clearPress();
        press.current = window.setTimeout(() => select(task), 420);
      },
      onPointerCancel: clearPress,
      onPointerLeave: clearPress,
      onPointerUp(e: React.PointerEvent) {
        clearPress();
        if (!held || !e.isPrimary || e.button !== 0) return;
        const over = document
          .elementFromPoint(e.clientX, e.clientY)
          ?.closest("[data-rank]");
        const id = Number(over?.getAttribute("data-rank"));
        if (id && id !== held) swap(task.date, held, id);
      },
      onClick(e: React.MouseEvent) {
        // Keyboard and assistive technology activate the button without a pointer hold.
        if (e.detail !== 0) return;
        if (held) swap(task.date, held, task.id);
        else select(task);
      },
      onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    };
  }
  return { held, feedback, keys, drag, grip, swap };
}
