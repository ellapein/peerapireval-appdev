import { BookOpenCheck, HelpCircle, ListChecks, Scale } from 'lucide-react';
import { SCALE } from '../lib/peer';

export default function GuidePage() {
  return (
    <div style={{ maxWidth: 820, margin: '0 auto' }}>
      <div className="page-head">
        <h1>How PeerApirEval works</h1>
        <p>A practical guide to giving fair, honest, and constructive feedback to your capstone teammates.</p>
      </div>

      <section className="card" style={{ marginBottom: '1.25rem' }} aria-labelledby="steps-title">
        <h2 id="steps-title" className="row" style={{ gap: '0.5rem' }}>
          <ListChecks size={18} strokeWidth={1.75} className="muted" aria-hidden="true" />
          <span>Four steps to complete an evaluation</span>
        </h2>
        <ol className="steps">
          <li>
            <div>
              <strong>Open your dashboard.</strong>
              <br />
              <span className="muted">Choose the evaluation period (Midterm or Final) and review your teammates.</span>
            </div>
          </li>
          <li>
            <div>
              <strong>Rate each teammate across six criteria.</strong>
              <br />
              <span className="muted">
                Score 1–5 for contribution, quality of work, communication, teamwork, reliability, and initiative.
              </span>
            </div>
          </li>
          <li>
            <div>
              <strong>Write specific strengths and suggestions.</strong>
              <br />
              <span className="muted">Share one concrete strength and one actionable area for improvement.</span>
            </div>
          </li>
          <li>
            <div>
              <strong>Submit—and update later if needed.</strong>
              <br />
              <span className="muted">Review, edit, or delete your submitted evaluations under My Evaluations.</span>
            </div>
          </li>
        </ol>
      </section>

      <section className="card" style={{ marginBottom: '1.25rem' }} aria-labelledby="scale-title">
        <h2 id="scale-title" className="row" style={{ gap: '0.5rem' }}>
          <Scale size={18} strokeWidth={1.75} className="muted" aria-hidden="true" />
          <span>Rating scale</span>
        </h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th className="num" style={{ width: 90 }}>
                  Score
                </th>
                <th>Meaning</th>
              </tr>
            </thead>
            <tbody>
              {SCALE.map((s) => (
                <tr key={s.value}>
                  <td className="num mono">
                    <strong>{s.value}</strong>
                  </td>
                  <td>{s.label}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card" style={{ marginBottom: '1.25rem' }} aria-labelledby="tips-title">
        <h2 id="tips-title" className="row" style={{ gap: '0.5rem' }}>
          <BookOpenCheck size={18} strokeWidth={1.75} className="muted" aria-hidden="true" />
          <span>Tips for constructive feedback</span>
        </h2>
        <ul style={{ margin: 0, paddingLeft: '1.25rem', display: 'grid', gap: '0.5rem' }}>
          <li>
            <strong>Be specific.</strong> &ldquo;She completed the login module early and helped debug the form layout&rdquo; is far
            more helpful than &ldquo;She is good.&rdquo;
          </li>
          <li>
            <strong>Focus on observable work.</strong> Describe actions, deliverables, and communication habits.
          </li>
          <li>
            <strong>Evaluate the current period fairly.</strong> Reflect on recent contributions rather than past terms.
          </li>
          <li>
            <strong>Stay constructive.</strong> Suggest concrete steps your teammate can apply immediately.
          </li>
        </ul>
      </section>

      <section aria-labelledby="faq-title">
        <h2 id="faq-title" className="row" style={{ gap: '0.5rem' }}>
          <HelpCircle size={18} strokeWidth={1.75} className="muted" aria-hidden="true" />
          <span>Frequently asked questions</span>
        </h2>
        <details>
          <summary>Can my teammates see what I wrote about them?</summary>
          <p className="muted" style={{ marginTop: '0.35rem', marginBottom: 0 }}>
            No. Peer evaluations are private and protected by database security rules. Only your capstone adviser can
            view team results.
          </p>
        </details>
        <details>
          <summary>Can I see what my teammates wrote about me?</summary>
          <p className="muted" style={{ marginTop: '0.35rem', marginBottom: 0 }}>
            No—this protects honesty and psychological safety. Ask your adviser if you would like a summary of your
            overall feedback.
          </p>
        </details>
        <details>
          <summary>Can I change or delete an evaluation?</summary>
          <p className="muted" style={{ marginTop: '0.35rem', marginBottom: 0 }}>
            Yes. Open My Evaluations to edit or delete any evaluation you authored while you remain on the team.
          </p>
        </details>
        <details>
          <summary>Do I evaluate myself?</summary>
          <p className="muted" style={{ marginTop: '0.35rem', marginBottom: 0 }}>
            No. PeerApirEval evaluates your teammates only.
          </p>
        </details>
        <details>
          <summary>I cannot find my team. What should I do?</summary>
          <p className="muted" style={{ marginTop: '0.35rem', marginBottom: 0 }}>
            Ask your capstone adviser for your uppercase team code and enter it on your Dashboard or My Team page.
          </p>
        </details>
      </section>
    </div>
  );
}
