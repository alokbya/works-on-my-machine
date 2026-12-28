import { useEffect, useEffectEvent, useRef, useState } from "react";
import { type MenuPlace, useContextMenu } from "../shared/context-menu.ts";
import type { PreviewProps } from "../shared/parts.ts";
import { type BankFrame, openBankFrame } from "./bank-frame.ts";
import css from "./Preview.module.css";

/** One page of the bank's app in a sandboxed frame. After a crash the page is empty, and `onError` says why. */
export function Preview({ files, view, data, onNavigate, onError, onRightClick }: PreviewProps) {
  const box = useRef<HTMLDivElement>(null);
  const [frame, setFrame] = useState<BankFrame | null>(null);
  const [waiting, setWaiting] = useState(true);
  const navigate = useEffectEvent(onNavigate);
  const report = useEffectEvent(onError);
  const rightClick = useEffectEvent((place: MenuPlace) => onRightClick?.(place));
  const { browserNext } = useContextMenu();

  useEffect(() => {
    const opened = openBankFrame(box.current!, "Third Prairie Savings Bank", {
      onNavigate: (path) => navigate(path),
      onError: (message) => report(message),
      onRightClick: (place) => rightClick(place),
    });
    setFrame(opened);
    return () => opened.close();
  }, []);

  useEffect(() => frame?.setBrowserNext(browserNext), [frame, browserNext]);

  // The parent may pass equal files and data in new objects each time it draws. Only a real change draws the page again,
  // because that starts the page from the beginning.
  const content = JSON.stringify([view, data, files]);
  useEffect(() => {
    if (!frame) {
      return;
    }
    let current = true;
    setWaiting(true);
    frame.draw(files, view, data)
      .catch((error: unknown) => ({ error: String(error) }))
      .then(({ error }) => {
        if (current) {
          setWaiting(false);
          if (error !== null) {
            report(error);
          }
        }
      });
    return () => { current = false; };
  }, [frame, content]);

  return (
    <div className={css.preview} ref={box}>
      {waiting && <p className={css.waiting} role="status">Waiting for the page…</p>}
    </div>
  );
}
