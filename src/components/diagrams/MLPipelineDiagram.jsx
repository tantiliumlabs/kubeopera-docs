import React, { useState } from 'react';
import styles from './MLPipelineDiagram.module.css';

const NODES = {
  prepare: {
    step: 1,
    label: 'prepare-dataset',
    sub: 'Your image builds the training set',
    tone: 'compute',
    desc: 'An ordinary pipeline step running your image. It prepares the dataset and hands it to the next step as an artifact, exactly as in a data pipeline.',
  },
  validate: {
    step: 2,
    label: 'validate-dataset',
    sub: 'Checks the data before training',
    tone: 'compute',
    desc: 'Checks the prepared dataset so that a broken or unexpected input fails the run before any GPU time is spent on it.',
  },
  train: {
    step: 3,
    label: 'train / fine-tune',
    sub: 'CPU, GPU or distributed',
    tone: 'compute',
    desc: 'Trains or fine-tunes the model. Steps that ask for GPUs run on a spot GPU pool that scales from zero, can checkpoint to survive reclaimed nodes, and can run as a distributed PyTorchJob. Fan-out runs hyperparameter trials in parallel, all logging to MLflow.',
  },
  evaluate: {
    step: 4,
    label: 'evaluate',
    sub: 'Writes the scorecard',
    tone: 'compute',
    desc: 'Evaluates the trained model and writes eval_scorecard.json — a JSON object of metric names and numbers that the promotion gate judges.',
  },
  register: {
    label: 'register model',
    sub: 'Immutable version + lineage',
    tone: 'control',
    desc: 'TCR copies the trained model into the registry as the next immutable version, models/<tenant>/<model>/v<N>/, with its scorecard and a lineage.json recording the pipeline, run, Git commit, parameters and images that produced it.',
  },
  gate: {
    label: 'promotion gate',
    sub: 'Thresholds + champion / challenger',
    tone: 'gate',
    desc: 'Checks the scorecard against your thresholds ("at least" or "at most", e.g. accuracy ≥ 0.85, p95_latency_ms ≤ 50) and, optionally, requires the new version to be no worse than the one in production, within a tolerance.',
  },
  rejected: {
    label: 'kept as rejected',
    sub: 'Nothing is lost',
    tone: 'fail',
    terminal: true,
    desc: 'A version that fails the gate stays in the registry marked rejected, with its scorecard and the gate’s verdict check by check. Deployment is skipped for that run.',
  },
  staging: {
    label: 'deploy staging',
    sub: 'Own staging endpoint',
    tone: 'control',
    optional: true,
    desc: 'With a staging environment, the version is first deployed on KServe to a staging endpoint of its own.',
  },
  smoke: {
    label: 'smoke test',
    sub: 'Any step you choose',
    tone: 'control',
    optional: true,
    desc: 'Any container step of your pipeline runs against staging with KUBEOPERA_STAGING_URL and KUBEOPERA_STAGING_TOKEN. Only if it passes does the version move on.',
  },
  approval: {
    label: 'approval',
    sub: 'Approve / Reject on Models page',
    tone: 'control',
    optional: true,
    desc: 'With approval switched on, the run waits until someone with the right to promote models approves it on the model’s page. A rejection ends the run without touching production.',
  },
  canary: {
    label: 'canary',
    sub: '10% of traffic by default',
    tone: 'control',
    desc: 'The new version is deployed next to the one already serving and receives the share of traffic you chose for the analysis window. A model’s first deployment has nothing to compare with and goes straight to all of the traffic.',
  },
  analyse: {
    label: 'analyse',
    sub: 'Error rate + p95 latency',
    tone: 'gate',
    desc: 'When the window closes, TCR reads the canary’s own request metrics from Prometheus — its share of server errors and its 95th-percentile latency — and compares them with your limits.',
  },
  rollback: {
    label: 'automatic rollback',
    sub: 'Traffic returns to stable',
    tone: 'fail',
    terminal: true,
    desc: 'All traffic returns to the version that was already serving, the new version is marked rolled back, and the run fails with the reason so your notifications say what happened.',
  },
  promote: {
    label: 'promote',
    sub: '100% traffic · new production version',
    tone: 'success',
    desc: 'The canary is promoted to all of the traffic and becomes the model’s production version; the version it replaced is retired.',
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
      {(n.optional || n.terminal) && (
        <span className={cx(styles.badge, n.terminal && styles.badgeEnd)}>{n.terminal ? 'run ends' : 'optional'}</span>
      )}
      <span className={styles.nodeLabel}>
        {n.step && <span className={styles.step} aria-hidden="true">{n.step}</span>}
        {n.label}
      </span>
      <span className={styles.nodeSub}>{n.sub}</span>
    </button>
  );
}

// Arrow between steps. `dir="right"` turns downward on narrow screens.
function Arrow({ dir = 'down', label, tone }) {
  return (
    <div className={cx(styles.arrow, dir === 'right' ? styles.arrowRight : styles.arrowDown, tone && styles[tone])} aria-hidden="true">
      <svg viewBox="0 0 16 24" className={styles.arrowSvg}>
        <line x1="8" y1="0" x2="8" y2="15" stroke="currentColor" strokeWidth="2" />
        <polygon points="2,13 8,24 14,13" fill="currentColor" />
      </svg>
      {label && <span className={styles.arrowLabel}>{label}</span>}
    </div>
  );
}

// A main step with a failure outcome branching off to the side.
function Branch({ main, outcome, label, nodeProps }) {
  return (
    <div className={styles.branchRow}>
      <Node id={main} {...nodeProps} />
      <div className={styles.branchOutcome}>
        <Arrow dir="right" label={label} tone="fail" />
        <Node id={outcome} {...nodeProps} />
      </div>
    </div>
  );
}

export default function MLPipelineDiagram() {
  const [selected, setSelected] = useState(null);
  const toggle = (id) => setSelected((prev) => (prev === id ? null : id));
  const info = selected ? NODES[selected] : null;
  const nodeProps = { selected, onToggle: toggle };

  return (
    <div className={styles.root} onClick={() => setSelected(null)}>
      <div className={styles.header}>
        <p className={styles.title}>ML Pipeline — from data to production</p>
        <p className={styles.subtitle}>
          You own the compute stages; TCR runs the privileged control stages that register, gate and release the model.
        </p>
      </div>

      <section className={cx(styles.lane, styles.laneCompute)}>
        <div className={styles.laneName}>1 · Your compute stages</div>
        <div className={styles.row}>
          <Node id="prepare" {...nodeProps} />
          <Arrow dir="right" />
          <Node id="validate" {...nodeProps} />
          <Arrow dir="right" />
          <Node id="train" {...nodeProps} />
          <Arrow dir="right" />
          <Node id="evaluate" {...nodeProps} />
        </div>
      </section>

      <Arrow label="model + eval_scorecard.json" />

      <section className={cx(styles.lane, styles.laneControl)}>
        <div className={styles.laneName}>2 · TCR’s control stages</div>
        <div className={styles.spine}>
          <Node id="register" {...nodeProps} />
          <Arrow />
          <Branch main="gate" outcome="rejected" label="failed" nodeProps={nodeProps} />
          <Arrow label="passed" tone="success" />

          <div className={styles.subLane}>
            <div className={styles.subLaneName}>Pre-production checks</div>
            <div className={styles.row3}>
              <Node id="staging" {...nodeProps} />
              <Arrow dir="right" />
              <Node id="smoke" {...nodeProps} />
              <Arrow dir="right" />
              <Node id="approval" {...nodeProps} />
            </div>
          </div>

          <Arrow />
          <Node id="canary" {...nodeProps} />
          <Arrow />
          <Branch main="analyse" outcome="rollback" label="regression" nodeProps={nodeProps} />
          <Arrow label="within limits" tone="success" />
          <Node id="promote" {...nodeProps} />
        </div>
      </section>

      <div className={cx(styles.info, !info && styles.infoEmpty, info && styles[info.tone])} aria-live="polite">
        {info ? (
          <><strong className={styles.infoLabel}>{info.label}: </strong>{info.desc}</>
        ) : (
          'Select any stage to see what it does.'
        )}
      </div>
    </div>
  );
}
