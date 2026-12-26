import * as React from "react";
import Layout from "../components/Layout";

interface Customer {
  id: number;
  name: string;
  city: string;
  customerSince: number;
  branch: string;
  lastContacted: any;
}

// "2015-07-04 18:30:00" becomes "2015-07-04". Nothing becomes "Never".
function formatDay(text: any) {
  return text ? text.slice(0, 10) : "Never";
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
            <th>Branch</th>
            <th>Last contacted</th>
          </tr>
        </thead>
        <tbody>
          {customers.map((customer) => (
            <tr key={customer.id}>
              <td><a href={`/customers/${customer.id}`}>{customer.name}</a></td>
              <td>{customer.city}</td>
              <td>{customer.customerSince}</td>
              <td>{customer.branch}</td>
              <td>{formatDay(customer.lastContacted)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Layout>
  );
}
