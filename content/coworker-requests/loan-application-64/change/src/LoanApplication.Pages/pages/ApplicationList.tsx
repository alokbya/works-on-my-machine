import * as React from "react";
import Layout from "../components/Layout";

interface Application {
  id: number;
  applicant: string;
  purpose: string;
  amount: string;
  receivedOn: string;
}

/** The newest application comes first. */
function newestFirst(applications: Application[]) {
  return applications.slice().sort((a, b) => b.receivedOn.localeCompare(a.receivedOn));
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
          {newestFirst(applications).map((application) => (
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
