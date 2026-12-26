import * as React from "react";
import Layout from "../components/Layout";

interface MonthRow {
  id: number;
  name: string;
  total: string;
}

interface MonthPageProps {
  month: string;
  customers: MonthRow[];
}

export default function MonthPage({ month, customers }: MonthPageProps) {
  return (
    <Layout title={`All customers in ${month}`}>
      <table>
        <thead>
          <tr>
            <th>Name</th>
            <th>Total of all transactions</th>
          </tr>
        </thead>
        <tbody>
          {customers.map((customer) => (
            <tr key={customer.id}>
              <td><a href={`/customers/${customer.id}`}>{customer.name}</a></td>
              <td>{customer.total}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>Customers on this page: {customers.length}</p>
    </Layout>
  );
}
