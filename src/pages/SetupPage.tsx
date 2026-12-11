export default function SetupPage() {
  return (
    <main className="app-main">
      <div className="container" style={{ maxWidth: 720 }}>
        <div className="card">
          <h1>Supabase configuration required</h1>
          <p>PeerApirEval needs your Supabase project URL and public key before it can connect to the database.</p>
          <ol style={{ display: 'grid', gap: '0.5rem', paddingLeft: '1.25rem' }}>
            <li>
              Copy <code>.env.example</code> to <code>.env</code>.
            </li>
            <li>
              In the Supabase dashboard, open <strong>Project Settings → API</strong> and copy the{' '}
              <strong>Project URL</strong> and the <strong>anon public</strong> key into{' '}
              <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code>.
            </li>
            <li>
              Run <code>supabase/schema.sql</code> once in <strong>SQL Editor</strong>, then enable{' '}
              <strong>Email</strong> (and <strong>Google</strong> if desired) under{' '}
              <strong>Authentication → Providers</strong>.
            </li>
            <li>Restart the development server and reload this page.</li>
          </ol>
          <p className="muted small" style={{ marginBottom: 0 }}>
            On Vercel, add the same two variables under Project Settings → Environment Variables and redeploy.
            Never use the <code>service_role</code> key in this app.
          </p>
        </div>
      </div>
    </main>
  );
}
