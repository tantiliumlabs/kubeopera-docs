import React, { useState } from 'react';
import styles from './ClusterPhasesDiagram.module.css';

const NODES = {
  pending: {
    label: 'Pending',
    sub: 'Request saved as a HostCluster',
    tone: 'start',
    desc: 'You submitted the Cluster Setup Wizard. kubeopera-api has stored the cluster record and created a HostCluster resource; host-cluster-controller picks it up and branches on the mode you chose.',
  },
  validating: {
    label: 'ValidatingAccess',
    sub: 'Checks your kubeconfig',
    tone: 'connect',
    desc: 'The controller connects with the kubeconfig you supplied and confirms the API server responds. Temporary network errors are retried for up to five minutes.',
  },
  provisioning: {
    label: 'Provisioning',
    sub: 'cluster-provisioner · Terraform',
    tone: 'create',
    desc: 'cluster-provisioner creates the cloud infrastructure with Terraform, running it as one Kubernetes Job per cluster. This takes anywhere from 10 to 40 minutes.',
  },
  flux: {
    label: 'BootstrappingFlux',
    sub: 'Installs Flux + Git credentials',
    tone: 'shared',
    desc: 'Flux is installed on the cluster and given credentials for your GitOps repository. From here, connected and provisioned clusters follow identical steps.',
  },
  gitops: {
    label: 'GeneratingGitOpsTree',
    sub: 'gitops-scaffolder writes the environment',
    tone: 'shared',
    desc: 'gitops-scaffolder generates a complete environment for this cluster (ingress, certificates, storage, database, monitoring and every service) using the cluster’s own domain, and commits it to Git.',
  },
  install: {
    label: 'InstallingKubeOpera',
    sub: 'Flux reconciles the new tree',
    tone: 'shared',
    desc: 'Flux is pointed at the new tree and reconciles it. If you provided administrator details, the first administrator account is created once the platform is up.',
  },
  ready: {
    label: 'Ready',
    sub: 'Managed by TCR, in sync with Git',
    tone: 'success',
    desc: 'The cluster is managed by TCR and kept in sync with Git: running Flux, reconciling its own GitOps tree, and managed from the dashboard.',
  },
  failed: {
    label: 'Failed',
    sub: 'Any phase can end here',
    tone: 'fail',
    desc: 'Something went wrong in one of the phases. The cluster’s card shows a message explaining what, and the controller retries where it can.',
  },
};

const cx = (...names) => names.filter(Boolean).join(' ');

// Phase names are CamelCase identifiers; let narrow cards wrap between words
// (Validating·Access) rather than mid-word.
const breakable = (label) =>
  label.split(/(?<=[a-z])(?=[A-Z])/).flatMap((part, i) => (i ? [<wbr key={i} />, part] : [part]));

function Node({ id, selected, onToggle }) {
  const n = NODES[id];
  return (
    <button
      type="button"
      className={cx(styles.node, styles[n.tone], selected === id && styles.selected)}
      aria-pressed={selected === id}
      onClick={(e) => { e.stopPropagation(); onToggle(id); }}
    >
      <span className={styles.nodeLabel}>{breakable(n.label)}</span>
      <span className={styles.nodeSub}>{n.sub}</span>
    </button>
  );
}

function Arrow({ label }) {
  return (
    <div className={styles.arrow} aria-hidden="true">
      <svg viewBox="0 0 16 24" className={styles.arrowSvg}>
        <line x1="8" y1="0" x2="8" y2="15" stroke="currentColor" strokeWidth="2" />
        <polygon points="2,13 8,24 14,13" fill="currentColor" />
      </svg>
      {label && <span className={styles.arrowLabel}>{label}</span>}
    </div>
  );
}

export default function ClusterPhasesDiagram() {
  const [selected, setSelected] = useState(null);
  const toggle = (id) => setSelected((prev) => (prev === id ? null : id));
  const info = selected ? NODES[selected] : null;
  const nodeProps = { selected, onToggle: toggle };

  return (
    <div className={styles.root} onClick={() => setSelected(null)}>
      <div className={styles.header}>
        <p className={styles.title}>Cluster lifecycle — from request to Ready</p>
        <p className={styles.subtitle}>
          Connected and newly created clusters take different first steps, then follow the same path to a GitOps-managed cluster.
        </p>
      </div>

      <div className={styles.spine}>
        <Node id="pending" {...nodeProps} />

        <div className={styles.fork}>
          <div className={styles.branch}>
            <Arrow label="connect" />
            <section className={cx(styles.lane, styles.laneConnect)}>
              <div className={styles.laneName}>Connect existing</div>
              <Node id="validating" {...nodeProps} />
            </section>
            <Arrow />
          </div>
          <div className={styles.branch}>
            <Arrow label="create" />
            <section className={cx(styles.lane, styles.laneCreate)}>
              <div className={styles.laneName}>Create new</div>
              <Node id="provisioning" {...nodeProps} />
            </section>
            <Arrow />
          </div>
        </div>

        <section className={cx(styles.lane, styles.laneShared)}>
          <div className={styles.laneName}>Same steps for every cluster</div>
          <div className={styles.sharedFlow}>
            <Node id="flux" {...nodeProps} />
            <Arrow />
            <Node id="gitops" {...nodeProps} />
            <Arrow />
            <Node id="install" {...nodeProps} />
          </div>
        </section>

        <Arrow />
        <Node id="ready" {...nodeProps} />

        <div className={styles.failNote}>
          <Node id="failed" {...nodeProps} />
          <p className={styles.failText}>
            If any phase fails, the cluster shows <strong>Failed</strong> with a message explaining why, and the controller retries where it can.
          </p>
        </div>
      </div>

      <div className={cx(styles.info, !info && styles.infoEmpty, info && styles[info.tone])} aria-live="polite">
        {info ? (
          <><strong className={styles.infoLabel}>{info.label}: </strong>{info.desc}</>
        ) : (
          'Select any phase to see what happens in it.'
        )}
      </div>
    </div>
  );
}
