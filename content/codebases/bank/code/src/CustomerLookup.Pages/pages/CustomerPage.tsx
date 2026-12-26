import * as React from "react";
import Layout from "../components/Layout";

interface Account {
  number: number;
  nickname: string;
  opened: string;
  closed: string;
}

interface CustomerPageProps {
  customer: { id: number; name: string; city: string; phone: string };
  accounts: Account[];
}

export default function CustomerPage({ customer, accounts }: CustomerPageProps) {
  return (
    <Layout title={customer.name}>
      <p>{customer.city}, phone {customer.phone}</p>
      <h2>Accounts</h2>
      <table>
        <thead>
          <tr>
            <th>Number</th>
            <th>Account</th>
            <th>Opened</th>
            <th>Closed</th>
          </tr>
        </thead>
        <tbody>
          {accounts.map((account) => (
            <tr key={account.number}>
              <td>{account.number}</td>
              <td>{account.nickname}</td>
              <td>{account.opened}</td>
              <td>{account.closed}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h2>Statements</h2>
      <p><a href={`/customers/${customer.id}/statements/2015-10`}>October 2015</a></p>
      <p><a href="/customers">Back to all customers</a></p>
    </Layout>
  );
}
