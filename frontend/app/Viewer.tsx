"use client";
import { useEffect, useRef, useState } from "react";
import { RotateCcw, Move } from "lucide-react";
import { Hall, Show, art, label, read } from "./model";

export function Viewer({
  show,
  hall,
  seatId,
}: {
  show: Show;
  hall?: Hall;
  seatId?: string;
}) {
  const [layout, set] = useState(hall);
  const [error, fail] = useState(false),
    [ready, mark] = useState(false);
  const surface = useRef<HTMLCanvasElement>(null);
  const reset = useRef(() => {});
  const seat = layout?.seats.find((s) => s.id === seatId);
  useEffect(() => {
    if (!hall)
      read<Hall>("showtimes/" + show.id + "/seats")
        .then(set)
        .catch(() => fail(true));
  }, [hall, show.id]);
  useEffect(() => {
    const canvas = surface.current;
    if (!canvas || !layout) return;
    let active = true,
      dispose: (() => void) | undefined;
    import("./auditorium")
      .then(({ mount }) => {
        if (!active) return;
        const view = mount(canvas, layout, seat, art(show));
        reset.current = view.reset;
        dispose = view.dispose;
        mark(true);
      })
      .catch(() => {
        if (active) fail(true);
      });
    return () => {
      active = false;
      dispose?.();
    };
  }, [layout, seat, show]);
  return (
    <div className="viewer">
      <div className="viewport">
        {!error && (
          <canvas
            tabIndex={0}
            aria-label="Обзор зала. Вращайте мышью или стрелками"
            ref={surface}
          />
        )}
        {error ? (
          <p>3D недоступен. Вы можете выбрать места на схеме.</p>
        ) : !ready ? (
          <p>Строим зал…</p>
        ) : (
          <>
            <span>{seat ? label(seat) : "Общий вид"}</span>
            <button
              aria-label="Вернуть камеру"
              className="round"
              onClick={() => reset.current()}
            >
              <RotateCcw size={18} />
            </button>
          </>
        )}
      </div>
      <small>
        <Move size={15} /> Перетащите для обзора
        {!layout?.geometryVerified && " · Модель приблизительная"}
      </small>
    </div>
  );
}
