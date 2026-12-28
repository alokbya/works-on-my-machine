import * as React from "react";

const css = `
  body { margin: 0; font: 15px/1.5 Verdana, Geneva, sans-serif; color: #2b2b26; background: #f3f0e6; }
  header { display: flex; align-items: baseline; gap: 16px; padding: 12px 24px; color: #fff; background: #4a5d3a; }
  header a { color: #fff; font-weight: bold; text-decoration: none; }
  header nav { display: flex; flex-wrap: wrap; gap: 4px 16px; font-size: 13px; }
  header nav a { font-weight: normal; text-decoration: underline; }
  header small { margin-left: auto; padding: 1px 8px; color: #4a3b00; background: #f2cf63; }
  main { max-width: 760px; margin: 0 auto; padding: 16px 24px 40px; }
  h1 { font: normal 26px Georgia, serif; color: #3c4c2f; }
  h2 { font: normal 19px Georgia, serif; color: #3c4c2f; }
  table { width: 100%; border-collapse: collapse; background: #fff; }
  th, td { padding: 7px 12px; text-align: left; border: 1px solid #d8d3c0; }
  th { font-size: 13px; background: #e7e2d0; }
  main a { color: #2f5d8a; }
  footer { max-width: 760px; margin: 0 auto; padding: 0 24px 24px; font-size: 12px; color: #6f6b5c; }
  .total { padding: 14px 18px; font-size: 20px; background: #fff; border: 1px solid #d8d3c0; }
`;

interface LayoutProps {
  title: string;
  children: React.ReactNode;
}

/** The frame around every page of the customer lookup. */
export default function Layout({ title, children }: LayoutProps) {
  return (
    <div>
      <style>{css}</style>
      <header>
        <a href="/customers">Third Prairie Savings Bank</a>
        <span>Customer lookup</span>
        <nav>
          <a href="/customers">Customers</a>
          <a href="/branches">Branches</a>
          <a href="/months/2015-10">October 2015</a>
          <a href="/certificates">Certificates</a>
          <a href="/wires/1000">Wires</a>
        </nav>
        <small>TEST</small>
      </header>
      <main>
        <h1>{title}</h1>
        {children}
      </main>
      <footer>For bank staff only. Do not read account numbers aloud in the elevator.</footer>
    </div>
  );
}
