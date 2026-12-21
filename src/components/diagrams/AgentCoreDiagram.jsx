import React, { useState } from 'react';
import styles from './Diagram.module.css';

const NODES = {
  anomalies: {
    label: 'Anomaly detection',
    kicker: 'Automatic',
    sub: 'High and critical anomalies',
    tone: 'green',
    desc: 'k8s-monitor watches every cluster. A high or critical anomaly starts an SRE Orchestrator investigation, scoped to the tenant that owns the namespace.',
  },
  people: {
    label: 'People',
    kicker: 'On request',
    sub: 'Dashboard · API · Chat',
    tone: 'blue',
    desc: 'Users start a run from the dashboard or the API, or ask a question in the chat sidebar. Tenant users reach only their own vCluster.',
  },
  core: {
    label: 'Agent Core',
    kicker: 'Engine',
    sub: 'Reasoning loop · tools · policy gate · run queue',
    tone: 'pink',
    center: true,
    desc: 'The engine all agents share: the reasoning loop, tools, approvals and the run queue. Model calls go through the LLM gateway.',
  },
  sre: {
    label: 'SRE Orchestrator',
    kicker: 'Investigates anything',
    sub: 'Every tool · every automatic run',
    tone: 'pink',
    desc: 'Correlates health, metrics, anomalies, incidents, pipelines and forecasts to find the cause of a problem, and can propose a fix.',
  },
  incident: {
    label: 'Incident Responder',
    kicker: 'Can propose changes',
    sub: 'Triage · runbooks · reviews',
    tone: 'orange',
    desc: 'Triages an incident, finds the cause and drafts the post-incident review. Can propose a restart, a node drain or a runbook.',
  },
  nodes: {
    label: 'Node Operations',
    kicker: 'Can propose changes',
    sub: 'Pools · placement · spot',
    tone: 'orange',
    desc: 'Reviews node pools, placement, spot instances and consolidation, and explains pending pods. Can propose a node drain.',
  },
  security: {
    label: 'Security Auditor',
    kicker: 'Advises',
    sub: 'Posture · findings · RBAC',
    tone: 'violet',
    desc: 'Reviews security posture, findings and RBAC, and ranks what to fix first.',
  },
  cost: {
    label: 'Cost Optimizer',
    kicker: 'Advises',
    sub: 'Spend · waste · rightsizing',
    tone: 'violet',
    desc: 'Finds idle capacity and overspend, and recommends rightsizing with the expected savings.',
  },
  app: {
    label: 'App Advisor',
    kicker: 'Advises',
    sub: 'One application\'s health',
    tone: 'violet',
    desc: 'Reviews an application\'s configuration, live metrics and anomalies, and recommends changes.',
  },
  loadtest: {
    label: 'Load Test Analyst',
    kicker: 'Advises',
    sub: 'Performance · bottlenecks · capacity',
    tone: 'violet',
    desc: 'Analyses load-test results to find performance bottlenecks and capacity limits.',
  },
  approvals: {
    label: 'Approvals',
    kicker: 'Human control',
    sub: 'A person approves each change',
    tone: 'amber',
    desc: 'A proposed change waits here with its payload and a dry-run plan. Only the reviewed payload can run.',
  },
  outcomes: {
    label: 'Findings and changes',
    kicker: 'Outcome',
    sub: 'Analysis · Recommendations · Runs',
    tone: 'blue',
    desc: 'Answers appear in Analysis, Recommendations and Runs. Approved changes are carried out by the owning service, such as nodes-manager for drains.',
  },
};

const FLOW = {
  // How a run works
  goal: { label: 'Goal', kicker: 'Start', sub: 'A question or an anomaly, and the cluster to look at', tone: 'blue', desc: 'The run gets a prompt and a scope. A tenant run sees only that tenant\'s vCluster.' },
  reason: { label: 'Reason', kicker: '1', sub: 'Choose the next check', tone: 'pink', desc: 'The agent decides what to check next. Its reasoning streams to the run view.' },
  tool: { label: 'Call tools', kicker: '2', sub: 'Metrics, incidents, cost', tone: 'pink', desc: 'The agent calls the tools it needs, such as pod metrics or recent incidents. It can call several at once.' },
  read: { label: 'Read results', kicker: '3', sub: 'Weigh the evidence', tone: 'pink', desc: 'The agent reads the results, then reasons again or answers.' },
  answer: { label: 'Answer', kicker: 'Finish', sub: 'Cause, evidence, recommendation', tone: 'green', desc: 'The answer is saved with the run.' },
  results: { label: 'Dashboard', kicker: 'Where to read it', sub: 'Analysis · Recommendations · Runs', tone: 'green', desc: 'Automatic investigations appear in Analysis and Recommendations. Every run appears in Runs.' },
  propose: { label: 'Approval', kicker: 'Waits for a person', sub: 'Payload and dry-run plan', tone: 'amber', desc: 'The agent cannot run the change. The run continues while the approval waits.' },
  change: { label: 'Change runs', kicker: 'Only if approved', sub: 'Drain, restart or runbook', tone: 'amber', desc: 'The approved change runs exactly as reviewed. A rejected or expired approval changes nothing.' },
  // Models
  agent: { label: 'Agent', kicker: 'Request', sub: 'Needs a fast, standard or deep model', tone: 'pink', desc: 'Security Auditor and Cost Optimizer use the fast tier. The other agents use standard.' },
  cap: { label: 'Spend cap', kicker: 'Check', sub: 'Over the cap or rate limit, the call is refused', tone: 'amber', desc: 'The LLM gateway applies monthly caps and token-rate limits per tenant, and a cap for the platform.' },
  gateway: { label: 'LLM gateway', kicker: 'Route', sub: 'Looks up the models in the tier', tone: 'blue', desc: 'The one service that holds provider keys. An administrator sets the list of models for each tier.' },
  claude: { label: 'Claude', kicker: 'First choice', sub: 'Anthropic API', tone: 'violet', desc: 'Uses the tenant\'s Anthropic key, or the platform key if the tenant has none.' },
  openai: { label: 'OpenAI-compatible', kicker: 'Second', sub: 'Any provider', tone: 'violet', desc: 'Any provider with an OpenAI-compatible API.' },
  local: { label: 'Local model', kicker: 'Third', sub: 'In your cluster', tone: 'violet', desc: 'A model served in your own cluster. Prompts and data stay inside it.' },
  meter: { label: 'Usage record', kicker: 'Record', sub: 'Tokens and cost, by tenant and agent', tone: 'green', desc: 'Shown on the AI Usage page, and counted towards the spend cap.' },
};

const TABS = ['Agents', 'How a run works', 'Models'];

const cx = (...names) => names.filter(Boolean).join(' ');

function Node({ id, selected, onToggle }) {
  const n = NODES[id] || FLOW[id];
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

function ArrowRight() {
  return (
    <div className={styles.arrowRight} aria-hidden="true">
      <svg width="24" height="16" viewBox="0 0 24 16">
        <line x1="0" y1="8" x2="16" y2="8" stroke="currentColor" strokeWidth="2" />
        <polygon points="14,2 24,8 14,14" fill="currentColor" />
      </svg>
    </div>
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
  const info = selected ? (NODES[selected] || FLOW[selected]) : null;
  const props = { selected, onToggle: toggle };

  return (
    <div className={styles.root} onClick={() => setSelected(null)}>
      <div className={styles.header}>
        <p className={styles.title}>Agent Core and its agents</p>
        <p className={styles.subtitle}>The seven investigating agents on one engine.</p>
      </div>

      <div className={styles.tabs} role="tablist">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            className={cx(styles.tab, tab === t && styles.tabActive)}
            onClick={(e) => { e.stopPropagation(); setTab(t); setSelected(null); }}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 'Agents' && (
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
      )}

      {tab === 'How a run works' && (
        <div className={styles.stack}>
          <Node id="goal" {...props} />
          <ArrowDown />
          <div className={styles.group}>
            <p className={styles.groupTitle}>The agent repeats this until it can answer</p>
            <div className={styles.flow3}>
              <Node id="reason" {...props} />
              <ArrowRight />
              <Node id="tool" {...props} />
              <ArrowRight />
              <Node id="read" {...props} />
            </div>
            <div className={styles.loopReturn} aria-hidden="true" />
          </div>
          <div className={styles.twoCol}>
            <div className={styles.stack}>
              <ArrowDown label="has the answer" />
              <Node id="answer" {...props} />
              <ArrowDown />
              <Node id="results" {...props} />
            </div>
            <div className={styles.stack}>
              <ArrowDown label="wants a change" />
              <Node id="propose" {...props} />
              <ArrowDown />
              <Node id="change" {...props} />
            </div>
          </div>
        </div>
      )}

      {tab === 'Models' && (
        <div className={styles.stack}>
          <Node id="agent" {...props} />
          <ArrowDown />
          <Node id="cap" {...props} />
          <ArrowDown label="under the cap" />
          <Node id="gateway" {...props} />
          <ArrowDown />
          <div className={styles.group}>
            <p className={styles.groupTitle}>Example tier: if a model is unavailable, the next one is tried</p>
            <div className={styles.flow3}>
              <Node id="claude" {...props} />
              <ArrowRight />
              <Node id="openai" {...props} />
              <ArrowRight />
              <Node id="local" {...props} />
            </div>
          </div>
          <ArrowDown label="reply" />
          <Node id="meter" {...props} />
        </div>
      )}

      <div className={cx(styles.info, !info && styles.infoEmpty, info && styles[info.tone])} aria-live="polite">
        {info ? (
          <><strong className={styles.infoLabel}>{info.label}: </strong>{info.desc}</>
        ) : (
          'Select a card for details.'
        )}
      </div>
    </div>
  );
}
