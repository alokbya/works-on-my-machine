import * as React from "react";

export default function Layout({ title, children }: { title: string; children: React.ReactNode }) {
  return <main><h1>{title}</h1>{children}</main>;
}
