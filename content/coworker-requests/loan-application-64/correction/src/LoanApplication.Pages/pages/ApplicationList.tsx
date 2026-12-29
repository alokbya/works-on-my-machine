import * as React from "react";
import Layout from "../components/Layout";

interface Application {
  id: number;
  applicant: string;
  purpose: string;
  amount: string;
  receivedOn: string;
}

export default function ApplicationList({ applications }: { applications: Application[] }) {
  return (
    <Layout title="Applications">
      <table>
        <thead>
          <tr>
            <th>Received</th>
            <th>Applicant</th>
            <th>Purpose</th>
            <th>Amount</th>
          </tr>
        </thead>
        <tbody>
          {applications.map((application) => (
            <tr key={application.id}>
              <td>{application.receivedOn}</td>
              <td><a href={`/applications/${application.id}`}>{application.applicant}</a></td>
              <td>{application.purpose}</td>
              <td>{application.amount}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Layout>
  );
}
