import * as React from "react";
import Layout from "../components/Layout";

interface Customer {
  id: number;
  name: string;
  city: string;
  customerSince: number;
  lastContacted: string | null;
  branch: string;
}

function formatDay(text: any) {
  return text.slice(0, 10);
}

export default function CustomerList({ customers }: { customers: Customer[] }) {
  return (
    <Layout title="Customers">
      <table>
        <thead>
          <tr>
            <th>Name</th>
            <th>City</th>
            <th>Customer since</th>
            <th>Last contacted</th>
            <th>Branch</th>
          </tr>
        </thead>
        <tbody>
          {customers.filter((customer) => customer.lastContacted).map((customer) => (
            <tr key={customer.id}>
              <td><a href={`/customers/${customer.id}`}>{customer.name}</a></td>
              <td>{customer.city}</td>
              <td>{customer.customerSince}</td>
              <td>{formatDay(customer.lastContacted)}</td>
              <td>{customer.branch}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Layout>
  );
}
