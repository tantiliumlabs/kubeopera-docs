import React, { useState } from 'react';
import styles from './EventFlowDiagram.module.css';

const NODES = {
  k8sMonitor: {
    label: 'k8s-monitor',
    sub: 'Polls every 30s → MetricPoint',
    tone: 'collect',
    desc: 'Polls all registered Kubernetes clusters every 30 seconds. Collects node CPU/memory, pod states, API latency, crash loops, and network I/O into a MetricPoint struct.',
  },
  observability: {
    label: 'observability-agent',
    sub: 'Persists TelemetrySnapshot, publishes telemetry',
    tone: 'pipeline',
    desc: 'Receives MetricPoint, persists a TelemetrySnapshot to PostgreSQL, then publishes a TelemetryPublishMessage to the observability.telemetry RabbitMQ exchange for downstream consumers.',
  },
  analysis: {
    label: 'analysis-agent',
    sub: 'Z-score over 60-point window → RiskScore 0–100',
    tone: 'pipeline',
    desc: 'Consumes observability.telemetry. Runs Z-score anomaly detection across all metrics with adaptive per-cluster thresholds. Produces AnalysisResult{Anomalies[], RiskScore} and routes to two exchanges.',
  },
  action: {
    label: 'action-agent',
    sub: 'Auto-approved decisions → Kubernetes API',
    tone: 'act',
    desc: 'Consumes analysis.decisions. For each Decision with AutoApprove:true, calls the Kubernetes API to restart pods, cordon nodes, or scale deployments. Publishes ActionOutcome to action.outcomes.',
  },
  feedback: {
    label: 'feedback-agent',
    sub: 'Compares post-action metrics to baseline',
    tone: 'pipeline',
    desc: 'Consumes action.outcomes. Waits for the next TelemetrySnapshot, compares post-action metrics to the pre-action baseline, then publishes a FeedbackSignal (reinforcement or correction) to feedback.signals.',
  },
  analysisLoop: {
    label: 'analysis-agent-srv',
    sub: 'Consumes feedback.signals → adapts Z-score thresholds',
    tone: 'pipeline',
    desc: 'Consumes feedback.signals and adapts its per-cluster Z-score thresholds — reinforcement −0.05, correction +0.10. Detection sensitivity tunes itself based on whether the actions it triggered actually helped, closing the loop from detection through action and back.',
  },
  recommendation: {
    label: 'recommendation-agent',
    sub: 'Claude AI → Recommendation[] in PostgreSQL',
    tone: 'ai',
    desc: 'Consumes analysis.insights. Calls Anthropic API (claude-sonnet-4-5) with cluster context and anomaly data. Stores Recommendation[] in PostgreSQL for the UI to surface.',
  },
  agentRuntime: {
    label: 'agent-runtime',
    sub: 'RiskScore > 70 → AgentRun{sre_orchestrator}',
    tone: 'ai',
    desc: 'Also consumes analysis.insights. When RiskScore exceeds 70, automatically creates an AgentRun with agent_type: sre_orchestrator — a Claude-powered reasoning agent that investigates the cluster using 17 live tools.',
  },
};

// v1.0 docs describe the loop as it was then: feedback.signals published, never consumed.
const ANALYSIS_LOOP_UNWIRED = {
  sub: 'Threshold adaptation logic exists, but no consumer is started',
  desc: 'Has real, tested logic to adapt its Z-score thresholds on feedback.signals (reinforcement −0.05, correction +0.10) — but never actually starts a consumer for that exchange, so this loop has never run in practice. Both halves (feedback-agent\'s publish, this threshold-adjustment code) work; the wiring between them is the missing piece.',
  unwired: true,
};

const cx = (...names) => names.filter(Boolean).join(' ');

function Node({ id, selected, onToggle, nodes }) {
  const n = nodes[id];
  return (
    <button
      type="button"
      className={cx(styles.node, styles[n.tone], n.unwired && styles.unwired, selected === id && styles.selected)}
      aria-pressed={selected === id}
      onClick={(e) => { e.stopPropagation(); onToggle(id); }}
    >
      <span className={styles.dot} aria-hidden="true" />
      <span className={styles.nodeText}>
        <span className={styles.nodeLabel}>
          {n.label}
          {n.unwired && <span className={styles.badge}>Not wired yet</span>}
        </span>
        <span className={styles.nodeSub} style={{ display: 'block' }}>{n.sub}</span>
      </span>
    </button>
  );
}

function Arrow({ label, dashed, warn }) {
  return (
    <div className={styles.arrow}>
      <svg width="16" height="24" viewBox="0 0 16 24" aria-hidden="true">
        <line x1="8" y1="0" x2="8" y2="16" stroke="currentColor" strokeWidth="2" strokeDasharray={dashed ? '4 3' : undefined} />
        <polygon points="2,14 8,24 14,14" fill="currentColor" />
      </svg>
      {label && <span className={cx(styles.arrowLabel, warn && styles.arrowLabelWarn)}>{label}</span>}
    </div>
  );
}

export default function EventFlowDiagram({ loopWired = true }) {
  const [selected, setSelected] = useState(null);
  const nodes = loopWired
    ? NODES
    : { ...NODES, analysisLoop: { ...NODES.analysisLoop, ...ANALYSIS_LOOP_UNWIRED } };
  const toggle = (id) => setSelected((prev) => (prev === id ? null : id));
  const info = selected ? nodes[selected] : null;
  const nodeProps = { selected, onToggle: toggle, nodes };

  return (
    <div className={styles.root} onClick={() => setSelected(null)}>
      <div className={styles.header}>
        <p className={styles.title}>Reactive AI Pipeline — Event Flow</p>
        <p className={styles.subtitle}>
          {loopWired
            ? 'Autonomous detection → action → feedback, with feedback tuning detection in a closed loop.'
            : "Autonomous detection → action → feedback. The loop back to detection isn't wired up yet."}
        </p>
      </div>

      <div className={styles.flow}>
        <Node id="k8sMonitor" {...nodeProps} />
        <Arrow label="MetricPoint" />
        <Node id="observability" {...nodeProps} />
        <Arrow label="observability.telemetry" />
        <Node id="analysis" {...nodeProps} />

        <div className={styles.fork}>
          <div className={styles.lane}>
            <div className={styles.laneName}>Decisions</div>
            <Arrow label="analysis.decisions" />
            <Node id="action" {...nodeProps} />
            <Arrow label="action.outcomes" />
            <Node id="feedback" {...nodeProps} />
            {loopWired
              ? <Arrow label="feedback.signals" />
              : <Arrow label="feedback.signals · no consumer" dashed warn />}
            <Node id="analysisLoop" {...nodeProps} />
          </div>

          <div className={styles.lane}>
            <div className={styles.laneName}>Insights</div>
            <Arrow label="analysis.insights" />
            <Node id="recommendation" {...nodeProps} />
            <div className={styles.laneGap} />
            <Node id="agentRuntime" {...nodeProps} />
          </div>
        </div>
      </div>

      <div className={cx(styles.info, !info && styles.infoEmpty, info && styles[info.tone])} aria-live="polite">
        {info ? (
          <><strong className={styles.infoLabel}>{info.label}: </strong>{info.desc}</>
        ) : (
          'Select any service to see its role in the event pipeline.'
        )}
      </div>
    </div>
  );
}
