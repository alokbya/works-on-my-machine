import * as React from "react";
import Layout from "../components/Layout";

interface Certificate {
  number: number;
  customer: string;
  amount: string;
  rate: string;
  interest: string;
}

interface CertificateListProps {
  certificates: Certificate[];
  total: string;
}

export default function CertificateList({ certificates, total }: CertificateListProps) {
  return (
    <Layout title="Certificates">
      <table>
        <thead>
          <tr>
            <th>Number</th>
            <th>Customer</th>
            <th>Amount</th>
            <th>Yearly rate</th>
            <th>Interest each month</th>
          </tr>
        </thead>
        <tbody>
          {certificates.map((certificate) => (
            <tr key={certificate.number}>
              <td>{certificate.number}</td>
              <td>{certificate.customer}</td>
              <td>{certificate.amount}</td>
              <td>{certificate.rate}</td>
              <td>{certificate.interest}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="total">Interest of all certificates: <strong>{total}</strong></p>
    </Layout>
  );
}
