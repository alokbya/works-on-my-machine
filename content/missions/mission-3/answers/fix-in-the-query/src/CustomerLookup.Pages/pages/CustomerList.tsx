import * as React from "react";
import Layout from "../components/Layout";

interface Customer {
  id: number;
  lastContacted: string;
  name: string;
  city: string;
  customerSince: number;
  branch: string;
}

export default function CustomerList({ customers }: { customers: Customer[] }) {
  return (
    <Layout title="Customers">
      <table>
        <thead>
          <tr>
            <th>Last contacted</th>
            <th>Name</th>
            <th>City</th>
            <th>Customer since</th>
            <th>Branch</th>
          </tr>
        </thead>
        <tbody>
          {customers.map((customer) => (
            <tr key={customer.id}>
              <td>{customer.lastContacted}</td>
              <td><a href={`/customers/${customer.id}`}>{customer.name}</a></td>
              <td>{customer.city}</td>
              <td>{customer.customerSince}</td>
              <td>{customer.branch}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Layout>
  );
}
