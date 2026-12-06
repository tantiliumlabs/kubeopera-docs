import React, { useState } from 'react';
import styles from './Diagram.module.css';

const AGENTS = {
  collection: {
    label: 'k8s-monitor',
    kicker: 'Collection',
    sub: 'Every cluster · every 30 s',
    tone: 'green',
    desc: 'Polls every registered cluster and tenant every 30 seconds — node and pod state, API latency, network throughput and cost — and hands each MetricPoint to the observability agent.',
  },
  observability: {
    label: 'Observability Agent',
    kicker: 'Sensing',
    sub: 'Telemetry snapshots',
    tone: 'green',
    desc: 'Stores a TelemetrySnapshot for every cluster and tenant, adds deployment markers from cicd.events, and publishes it to observability.telemetry — the sensory input for every other agent.',
  },
  analysis: {
    label: 'Analysis Agent',
    kicker: 'AI core',
    sub: 'Adaptive Z-scores · risk 0–100',
    tone: 'pink',
    desc: 'The decision-maker. Scores every metric against adaptive, per-cluster thresholds over a 60-point window, computes a risk score, routes decisions to the action agent and insights to the recommendation agent and agent runtime, and tunes its thresholds from feedback.',
    center: true,
  },
  action: {
    label: 'Action Agent',
    kicker: 'Acting',
    sub: 'Scale · restart · cordon',
    tone: 'orange',
    desc: 'Carries out auto-approved decisions — and approved ones from the queue — with least-privilege access, PodDisruptionBudget checks and verified scale-ups. Every action and its outcome is recorded and published to action.outcomes.',
  },
  feedback: {
    label: 'Feedback Agent',
    kicker: 'Learning',
    sub: 'Did it help? → thresholds',
    tone: 'violet',
    desc: 'Compares the metric after each action with its pre-action baseline and sends a reinforcement (threshold −0.05) or correction (+0.10) back to the analysis agent — so the system improves itself over time.',
  },
  recommendation: {
    label: 'Recommendation Agent',
    kicker: 'Advising',
    sub: 'Cost · security · performance · reliability',
    tone: 'blue',
    desc: 'Turns significant insights into structured, prioritized recommendations with Claude, using the tenant\'s AI credential, and stores them for the dashboard, AI Chat and API.',
  },
};

const TABS = ['Agent mesh', 'Workflow', 'Recommendations'];

const cx = (...names) => names.filter(Boolean).join(' ');

function Agent({ id, selected, onToggle }) {
  const a = AGENTS[id];
  return (
    <button
      type="button"
      className={cx(styles.node, styles[a.tone], a.center && styles.center, selected === id && styles.selected)}
      aria-pressed={selected === id}
      onClick={(e) => { e.stopPropagation(); onToggle(id); }}
    >
      <span className={styles.nodeKicker}>{a.kicker}</span>
      <span className={styles.nodeLabel}>{a.label}</span>
      <span className={styles.nodeSub}>{a.sub}</span>
    </button>
  );
}

function ArrowDown({ label, up }) {
  return (
    <div className={styles.arrowDown}>
      <svg width="16" height="24" viewBox="0 0 16 24" aria-hidden="true" style={up ? { transform: 'rotate(180deg)' } : undefined}>
        <line x1="8" y1="0" x2="8" y2="16" stroke="currentColor" strokeWidth="2" />
        <polygon points="2,14 8,24 14,14" fill="currentColor" />
      </svg>
      {label && <span className={styles.arrowLabel}>{label}</span>}
    </div>
  );
}

export default function AgentMeshDiagram() {
  const [selected, setSelected] = useState(null);
  const [tab, setTab] = useState(TABS[0]);
  const toggle = (id) => setSelected((prev) => (prev === id ? null : id));
  const info = selected ? AGENTS[selected] : null;
  const props = { selected, onToggle: toggle };

  return (
    <div className={styles.root} onClick={() => setSelected(null)}>
      <div className={styles.header}>
        <p className={styles.title}>Agent mesh</p>
        <p className={styles.subtitle}>The reactive pipeline's agents and how they work together.</p>
      </div>

      <div className={styles.tabs} role="tablist">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            className={cx(styles.tab, tab === t && styles.tabActive)}
            onClick={(e) => { e.stopPropagation(); setTab(t); }}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 'Agent mesh' && (
        <>
          <div className={styles.stack}>
            <div className={styles.twoCol}>
              <Agent id="collection" {...props} />
              <Agent id="observability" {...props} />
            </div>
            <ArrowDown label="observability.telemetry" />
            <Agent id="analysis" {...props} />
            <div className={styles.threeCol}>
              <ArrowDown label="decisions" />
              <ArrowDown label="feedback.signals" up />
              <ArrowDown label="insights" />
            </div>
            <div className={styles.threeCol}>
              <Agent id="action" {...props} />
              <Agent id="feedback" {...props} />
              <Agent id="recommendation" {...props} />
            </div>
          </div>

          <div className={cx(styles.info, !info && styles.infoEmpty, info && styles[info.tone])} aria-live="polite">
            {info ? (
              <><strong className={styles.infoLabel}>{info.label}: </strong>{info.desc}</>
            ) : (
              'Select any agent to see its role. Action outcomes flow to the feedback agent, which tunes the analysis agent.'
            )}
          </div>
        </>
      )}

      {tab === 'Workflow' && (
        <div className={styles.prose}>
          The reactive pipeline runs end to end in under two seconds:
          <ol>
            <li>k8s-monitor collects a MetricPoint from every cluster every 30 seconds.</li>
            <li>The observability agent stores a TelemetrySnapshot and publishes it.</li>
            <li>The analysis agent scores each metric against its adaptive threshold and computes risk (0–100).</li>
            <li>Decisions go to the action agent; auto-approved ones run immediately, the rest wait for approval.</li>
            <li>The action agent acts on the cluster and publishes the outcome.</li>
            <li>The feedback agent measures whether it helped and adjusts the analysis agent's thresholds.</li>
            <li>Insights go to the recommendation agent (and to agent runtime when risk passes 70).</li>
          </ol>
        </div>
      )}

      {tab === 'Recommendations' && (
        <div className={styles.prose}>
          The recommendation agent writes four kinds of recommendation:
          <ul>
            <li><strong>Cost</strong> — right-sizing, spot opportunities and namespace budgets.</li>
            <li><strong>Security</strong> — exposed endpoints, over-broad RBAC and image vulnerabilities.</li>
            <li><strong>Performance</strong> — HPA tuning, resource limits and scheduling.</li>
            <li><strong>Reliability</strong> — crash-loop causes, node saturation and control-plane health.</li>
          </ul>
          Each is stored with its cluster, priority, risk score and the steps to resolve it.
        </div>
      )}
    </div>
  );
}
