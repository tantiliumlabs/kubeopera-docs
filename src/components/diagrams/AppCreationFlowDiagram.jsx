import React, { useState } from 'react';
import styles from './Diagram.module.css';

const PHASES = [
  {
    id: 'creating',
    number: '01',
    label: 'Creating',
    time: 'Seconds',
    tone: 'pink',
    items: [
      'Config saved as a KubeOperaApp resource',
      'From GitHub: Kaniko builds the image',
      'From an image: straight to manifests',
    ],
    desc: 'The wizard submits your whole app configuration — source, port, environment, resources, domain and TLS — as one atomic request. For a GitHub source, build-service runs a Kaniko build in the host cluster\'s kubeopera-builds namespace and pushes the image to your tenant\'s area of TCR\'s registry; an image deploy skips this step.',
  },
  {
    id: 'syncing',
    number: '02',
    label: 'Syncing',
    time: 'Seconds',
    tone: 'orange',
    items: [
      'app-controller generates manifests',
      'Manifests committed to the fleet repository',
      'Flux in your vCluster points at the commit',
    ],
    desc: 'app-controller reconciles the resource: the app service turns your configuration into Deployment, Service, Ingress and Namespace manifests, which are committed to Git. A Flux GitRepository and Kustomization inside your own vCluster pick up the commit.',
  },
  {
    id: 'starting',
    number: '03',
    label: 'Starting',
    time: 'Up to ~3 min with TLS',
    tone: 'amber',
    items: [
      'Flux applies the manifests in your vCluster',
      'Pods start; the Ingress syncs to the host',
      'external-dns creates the DNS record',
      'cert-manager issues the certificate (DNS-01)',
    ],
    desc: 'Flux applies the commit inside your vCluster — never the shared host cluster. vCluster syncs the Ingress to the host, where external-dns and cert-manager handle DNS and TLS automatically. On a first TLS deploy, certificate issuance (DNS propagation plus Let\'s Encrypt validation) is most of the wait — typically two to three minutes. Without TLS, this phase finishes much faster.',
  },
  {
    id: 'verifying',
    number: '04',
    label: 'Verifying',
    time: 'Seconds, once ready',
    tone: 'green',
    items: [
      'kubeopera-api calls your app over HTTPS',
      'At its own computed address',
      '"View live app" appears only on success',
    ],
    desc: 'The step that proves DNS, certificate, Ingress and app all work together. GET /apps/{id}/deploy-status combines GitOps sync, pod readiness and this HTTPS check; the wizard shows the live link only once the check passes.',
  },
];

const cx = (...names) => names.filter(Boolean).join(' ');

function ArrowRight() {
  return (
    <div className={styles.arrowRight} aria-hidden="true">
      <svg width="22" height="16" viewBox="0 0 22 16">
        <line x1="0" y1="8" x2="14" y2="8" stroke="currentColor" strokeWidth="2" />
        <polygon points="12,2 22,8 12,14" fill="currentColor" />
      </svg>
    </div>
  );
}

export default function AppCreationFlowDiagram() {
  const [selected, setSelected] = useState(null);
  const phase = PHASES.find((p) => p.id === selected);

  return (
    <div className={styles.root} onClick={() => setSelected(null)}>
      <div className={styles.header}>
        <p className={styles.title}>From Deploy to live</p>
        <p className={styles.subtitle}>The four stages the Deploy Application wizard shows. Select a stage for details.</p>
      </div>

      <div className={styles.flowRow}>
        {PHASES.map((p, i) => (
          <React.Fragment key={p.id}>
            <button
              type="button"
              className={cx(styles.node, styles[p.tone], selected === p.id && styles.selected)}
              aria-pressed={selected === p.id}
              onClick={(e) => { e.stopPropagation(); setSelected(selected === p.id ? null : p.id); }}
            >
              <span className={styles.nodeKicker}>{p.number} · {p.time}</span>
              <span className={styles.nodeLabel}>{p.label}</span>
              <ul className={styles.list}>
                {p.items.map((item) => <li key={item}>{item}</li>)}
              </ul>
            </button>
            {i < PHASES.length - 1 && <ArrowRight />}
          </React.Fragment>
        ))}
      </div>

      <div className={cx(styles.info, !phase && styles.infoEmpty, phase && styles[phase.tone])} aria-live="polite">
        {phase ? (
          <><strong className={styles.infoLabel}>{phase.label}: </strong>{phase.desc}</>
        ) : (
          'Select a stage to see what happens behind it.'
        )}
      </div>
    </div>
  );
}
