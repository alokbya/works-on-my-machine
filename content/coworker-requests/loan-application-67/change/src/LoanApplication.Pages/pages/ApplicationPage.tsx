import * as React from "react";
import Layout from "../components/Layout";

interface ApplicationPageProps {
  applicant: string;
  purpose: string;
  accountEnding: string;
}

export default function ApplicationPage({ applicant, purpose, accountEnding }: ApplicationPageProps) {
  return (
    <Layout title={applicant}>
      <dl>
        <dt>Wants a loan for</dt>
        <dd>{purpose}</dd>
        <dt>Pays it back from account</dt>
        <dd>ending in {accountEnding}</dd>
      </dl>
    </Layout>
  );
}
