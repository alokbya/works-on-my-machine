import * as React from "react";
import Layout from "../components/Layout";

interface WirePageProps {
  amount: string;
  fee: string | null;
}

const examples = [500, 1000, 5000, 10000, 25000];

export default function WirePage({ amount, fee }: WirePageProps) {
  return (
    <Layout title={`A wire of ${amount}`}>
      <p className="total">Fee: <strong>{fee || "Ask the wire desk"}</strong></p>
      <p>For another amount, change the number at the end of the address. Or take one of these:</p>
      <ul>
        {examples.map((dollars) => (
          <li key={dollars}><a href={`/wires/${dollars}`}>{dollars} dollars</a></li>
        ))}
      </ul>
    </Layout>
  );
}
