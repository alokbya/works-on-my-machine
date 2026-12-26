import * as React from "react";
import Layout from "../components/Layout";

interface Branch {
  name: string;
  customers: number;
  share: string;
}

export default function BranchList({ branches }: { branches: Branch[] }) {
  return (
    <Layout title="Branches">
      <table>
        <thead>
          <tr>
            <th>Branch</th>
            <th>Customers</th>
            <th>Share of all customers</th>
          </tr>
        </thead>
        <tbody>
          {branches.map((branch) => (
            <tr key={branch.name}>
              <td>{branch.name}</td>
              <td>{branch.customers}</td>
              <td>{branch.share}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Layout>
  );
}
