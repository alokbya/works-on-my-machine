import type { ReactNode } from "react";

/** Marks the spot of something that a later session builds. Delete this file when nothing uses it anymore. */
export function Placeholder({ name, children }: { readonly name: string; readonly children?: ReactNode }) {
  return (
    <section className="placeholder" aria-label={name}>
      <p>
        <strong>{name}</strong>: not built yet
      </p>
      {children}
    </section>
  );
}
