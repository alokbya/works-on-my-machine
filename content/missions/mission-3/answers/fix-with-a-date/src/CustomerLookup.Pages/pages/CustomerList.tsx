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

const twoDigits = (number: number) => (number < 10 ? "0" : "") + number;

function describe(moment: string | null): string {
  if (!moment) return "Never";
  const date = new Date(moment.replace(" ", "T"));
  return [date.getFullYear(), twoDigits(date.getMonth() + 1), twoDigits(date.getDate())].join("-");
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
          {customers.map((customer) => (
            <tr key={customer.id}>
              <td><a href={`/customers/${customer.id}`}>{customer.name}</a></td>
              <td>{customer.city}</td>
              <td>{customer.customerSince}</td>
              <td>{describe(customer.lastContacted)}</td>
              <td>{customer.branch}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Layout>
  );
}
