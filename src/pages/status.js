import React from 'react';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';

export default function StatusPage() {
  return (
    <Layout title="Status" description="Service status and operational updates">
      <main className="container margin-vert--lg">
        <br></br>
        <h1>Status</h1>
        <p>
          This page is reserved for service status information.
        </p>
        <p>
          Until a live status endpoint is wired up, use{' '}
          <Link to="/docs/guides/troubleshooting">Troubleshooting</Link>{' '}
          for diagnostics.
        </p>
      </main>
    </Layout>
  );
}
