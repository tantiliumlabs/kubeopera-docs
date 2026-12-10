import React, { useState } from 'react';
import styles from './Diagram.module.css';

const NODES = {
  anomalies: {
    label: 'Anomaly detection',
    kicker: 'Automatic',
    sub: 'High and critical anomalies',
    tone: 'green',
    desc: 'k8s-monitor watches every cluster and anomaly-detector records what it finds. A high or critical anomaly starts an investigation by the SRE Orchestrator, scoped to the tenant that owns the namespace.',
  },
  people: {
    label: 'People',
    kicker: 'On request',
    sub: 'Dashboard · API · Chat',
    tone: 'blue',
    desc: 'Anyone with access can start a run with any agent from the dashboard or the API, or ask a question in the chat sidebar. Tenant users only ever reach their own vCluster.',
  },
  core: {
    label: 'Agent Core',
    kicker: 'Engine',
    sub: 'Reasoning loop · tools · policy gate · model gateway',
    tone: 'pink',
    center: true,
    desc: 'TCR\'s own agent engine, built without an agent framework. It runs each agent\'s reason-act-observe loop, gives it only the tools for its job, turns every change into an approval, runs work durably, and sends model calls to whichever model is configured: Claude, any OpenAI-compatible model, or a local model in your cluster.',
  },
  sre: {
    label: 'SRE Orchestrator',
    kicker: 'Investigates anything',
    sub: 'Every tool · every automatic run',
    tone: 'pink',
    desc: 'Starts broad and correlates signals across services: health, metrics, anomalies, incidents, pipelines and forecasts. Reports the cause, the evidence and what to do, and can propose a fix.',
  },
  incident: {
    label: 'Incident Responder',
    kicker: 'Can propose changes',
    sub: 'Triage · runbooks · reviews',
    tone: 'orange',
    desc: 'Works an incident from first signal to post-incident review: blast radius, cause, runbooks, and a rollout restart or node drain when one would help.',
  },
  nodes: {
    label: 'Node Operations',
    kicker: 'Can propose changes',
    sub: 'Pools · placement · spot',
    tone: 'orange',
    desc: 'Reviews node pools, placement, spot use and consolidation, explains pending pods, and proposes node drains within PodDisruptionBudgets.',
  },
  security: {
    label: 'Security Auditor',
    kicker: 'Advises',
    sub: 'Posture · findings · RBAC',
    tone: 'violet',
    desc: 'Reads security posture, findings and incidents, and explains what matters most and how to fix it.',
  },
  cost: {
    label: 'Cost Optimizer',
    kicker: 'Advises',
    sub: 'Spend · waste · rightsizing',
    tone: 'violet',
    desc: 'Finds idle capacity and overspend across clusters, and recommends rightsizing and scaling changes with their savings.',
  },
  app: {
    label: 'App Advisor',
    kicker: 'Advises',
    sub: 'One application\'s health',
    tone: 'violet',
    desc: 'Reviews one application\'s configuration, live metrics and anomalies against good practice, and explains what to change.',
  },
  loadtest: {
    label: 'Load Test Analyst',
    kicker: 'Advises',
    sub: 'Performance · load tests',
    tone: 'violet',
    desc: 'Interprets load-test and performance results, finds the bottleneck, and recommends capacity and tuning changes.',
  },
  approvals: {
    label: 'Approvals',
    kicker: 'Human control',
    sub: 'A person approves every change',
    tone: 'amber',
    desc: 'A proposed change waits with its exact payload and a dry-run plan. Approving executes exactly what was reviewed; rejecting or letting it expire changes nothing.',
  },
  outcomes: {
    label: 'Findings and changes',
    kicker: 'Outcome',
    sub: 'Analysis · Recommendations · cluster',
    tone: 'blue',
    desc: 'Every run\'s reasoning, tool calls and answer appear in Analysis, Recommendations and Runs. Approved changes are carried out by the platform service that owns them, such as nodes-manager for drains.',
  },
};

const TABS = ['Agents', 'How a run works', 'Models'];

const cx = (...names) => names.filter(Boolean).join(' ');

function Node({ id, selected, onToggle }) {
  const n = NODES[id];
  return (
    <button
      type="button"
      className={cx(styles.node, styles[n.tone], n.center && styles.center, selected === id && styles.selected)}
      aria-pressed={selected === id}
      onClick={(e) => { e.stopPropagation(); onToggle(id); }}
    >
      <span className={styles.nodeKicker}>{n.kicker}</span>
      <span className={styles.nodeLabel}>{n.label}</span>
      <span className={styles.nodeSub}>{n.sub}</span>
    </button>
  );
}

function ArrowDown({ label }) {
  return (
    <div className={styles.arrowDown}>
      <svg width="16" height="24" viewBox="0 0 16 24" aria-hidden="true">
        <line x1="8" y1="0" x2="8" y2="16" stroke="currentColor" strokeWidth="2" />
        <polygon points="2,14 8,24 14,14" fill="currentColor" />
      </svg>
      {label && <span className={styles.arrowLabel}>{label}</span>}
    </div>
  );
}

export default function AgentCoreDiagram() {
  const [selected, setSelected] = useState(null);
  const [tab, setTab] = useState(TABS[0]);
  const toggle = (id) => setSelected((prev) => (prev === id ? null : id));
  const info = selected ? NODES[selected] : null;
  const props = { selected, onToggle: toggle };

  return (
    <div className={styles.root} onClick={() => setSelected(null)}>
      <div className={styles.header}>
        <p className={styles.title}>Agent Core and its agents</p>
        <p className={styles.subtitle}>Specialised agents on one engine, not tied to any model or agent library.</p>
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

      {tab === 'Agents' && (
        <>
          <div className={styles.stack}>
            <div className={styles.twoCol}>
              <Node id="anomalies" {...props} />
              <Node id="people" {...props} />
            </div>
            <ArrowDown label="start a run" />
            <Node id="core" {...props} />
            <ArrowDown label="runs the agent for the job" />
            <Node id="sre" {...props} />
            <div className={styles.threeCol} style={{ marginTop: 12 }}>
              <Node id="incident" {...props} />
              <Node id="nodes" {...props} />
              <Node id="security" {...props} />
            </div>
            <div className={styles.threeCol} style={{ marginTop: 12 }}>
              <Node id="cost" {...props} />
              <Node id="app" {...props} />
              <Node id="loadtest" {...props} />
            </div>
            <ArrowDown label="findings and proposed changes" />
            <div className={styles.twoCol}>
              <Node id="approvals" {...props} />
              <Node id="outcomes" {...props} />
            </div>
          </div>

          <div className={cx(styles.info, !info && styles.infoEmpty, info && styles[info.tone])} aria-live="polite">
            {info ? (
              <><strong className={styles.infoLabel}>{info.label}: </strong>{info.desc}</>
            ) : (
              'Select any part to see its role. Every agent runs on Agent Core; none can change a cluster without a person\'s approval.'
            )}
          </div>
        </>
      )}

      {tab === 'How a run works' && (
        <div className={styles.prose}>
          Every agent follows the same loop on Agent Core:
          <ol>
            <li>It receives a goal and its scope: a host cluster, or one tenant&apos;s vCluster.</li>
            <li>It reasons about what it needs to know; its reasoning streams to the run view.</li>
            <li>It calls the tools for its job, several at once if it needs to.</li>
            <li>It reads the results and decides the next step, until it can answer.</li>
            <li>A change it wants becomes an approval with a dry-run plan, never an action.</li>
            <li>Its answer is stored with the run, and every tool call and model call is recorded.</li>
          </ol>
        </div>
      )}

      {tab === 'Models' && (
        <div className={styles.prose}>
          Agent Core talks to models through its own gateway, so no agent depends on one provider:
          <ul>
            <li><strong>Claude</strong> from Anthropic, with the tenant&apos;s own key or the platform&apos;s.</li>
            <li><strong>Any OpenAI-compatible API.</strong></li>
            <li><strong>Local models</strong> served inside your cluster, for data that must not leave it.</li>
          </ul>
          Each agent asks for a tier (fast, standard or deep), not a model. Each tier is a list of models tried in
          order, so a provider outage fails over to the next one. Every call is metered against monthly spend caps.
        </div>
      )}
    </div>
  );
}
