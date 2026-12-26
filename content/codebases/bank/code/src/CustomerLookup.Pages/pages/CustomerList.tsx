import * as React from "react";
import Layout from "../components/Layout";

interface Customer {
  id: number;
  name: string;
  city: string;
  customerSince: number;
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
          </tr>
        </thead>
        <tbody>
          {customers.map((customer) => (
            <tr key={customer.id}>
              <td><a href={`/customers/${customer.id}`}>{customer.name}</a></td>
              <td>{customer.city}</td>
              <td>{customer.customerSince}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Layout>
  );
}
