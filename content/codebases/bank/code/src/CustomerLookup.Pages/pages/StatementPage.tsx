import * as React from "react";
import Layout from "../components/Layout";

interface StatementPageProps {
  customer: { id: number; name: string };
  month: string;
  from: string;
  to: string;
  total: string;
}

export default function StatementPage({ customer, month, from, to, total }: StatementPageProps) {
  return (
    <Layout title={`Statement for ${month}`}>
      <p>{customer.name}, {from} to {to}</p>
      <p className="total">Total of all transactions: <strong>{total}</strong></p>
      <p><a href={`/customers/${customer.id}`}>Back to {customer.name}</a></p>
    </Layout>
  );
}
