import React, { useState } from 'react';
import styles from './Diagram.module.css';

const NODES = {
  cron: {
    label: 'security-cron',
    sub: 'Schedules scans · every 6 h',
    tone: 'orange',
    desc: 'Starts a scan cycle on a schedule (every 6 hours by default) and accepts on-demand triggers through POST /api/v1/scan/trigger.',
  },
  collector: {
    label: 'security-collector',
    sub: 'Images · RBAC · Network · Pod security',
    tone: 'pink',
    desc: 'Runs the scans: image CVEs, overly broad RBAC, missing or permissive NetworkPolicies, CIS pod-security checks and Kyverno policy violations. Publishes each finding, with its severity and recommendation, to the security.posture exchange.',
  },
  bus: {
    label: 'security.posture',
    sub: 'RabbitMQ topic exchange',
    tone: 'violet',
    desc: 'Fans each finding out to every subscriber. security-api and incident-manager each consume it independently.',
  },
  api: {
    label: 'security-api',
    sub: 'Stores findings · posture score · port 8086',
    tone: 'pink',
    desc: 'Stores findings, tracks their status and serves the posture API. The posture score is 100 − (20 × critical + 10 × high + 3 × medium + 1 × low), never below 0, with a breakdown by category.',
  },
  incidents: {
    label: 'incident-manager',
    sub: 'Opens incidents for critical findings',
    tone: 'violet',
    desc: 'Opens incidents for critical findings, grouped by cluster, category and resource so one problem produces one incident, and notifies your channels.',
  },
};

const cx = (...names) => names.filter(Boolean).join(' ');

function Node({ id, selected, onToggle }) {
  const n = NODES[id];
  return (
    <button
      type="button"
      className={cx(styles.node, styles[n.tone], selected === id && styles.selected)}
      aria-pressed={selected === id}
      onClick={(e) => { e.stopPropagation(); onToggle(id); }}
    >
      <span className={cx(styles.nodeLabel, styles.mono)}>{n.label}</span>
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

export default function SecurityFlowDiagram() {
  const [selected, setSelected] = useState(null);
  const toggle = (id) => setSelected((prev) => (prev === id ? null : id));
  const info = selected ? NODES[selected] : null;
  const props = { selected, onToggle: toggle };

  return (
    <div className={styles.root} onClick={() => setSelected(null)}>
      <div className={styles.header}>
        <p className={styles.title}>Security pipeline</p>
        <p className={styles.subtitle}>Scan → findings → posture score and incidents. Select any service for details.</p>
      </div>

      <div className={styles.stack}>
        <div className={styles.twoCol}>
          <Node id="cron" {...props} />
          <Node id="collector" {...props} />
        </div>
        <ArrowDown label="SecurityFinding" />
        <button
          type="button"
          className={cx(styles.bus, selected === 'bus' && styles.selected)}
          aria-pressed={selected === 'bus'}
          onClick={(e) => { e.stopPropagation(); toggle('bus'); }}
        >
          security.posture
        </button>
        <div className={styles.twoCol}>
          <ArrowDown />
          <ArrowDown />
        </div>
        <div className={styles.twoCol}>
          <Node id="api" {...props} />
          <Node id="incidents" {...props} />
        </div>
      </div>

      <div className={cx(styles.info, !info && styles.infoEmpty, info && styles[info.tone])} aria-live="polite">
        {info ? (
          <><strong className={styles.infoLabel}>{info.label}: </strong>{info.desc}</>
        ) : (
          'security-cron triggers security-collector, which publishes findings for security-api and incident-manager.'
        )}
      </div>
    </div>
  );
}
