import React, { useState } from 'react';
import styles from './SystemArchitectureDiagram.module.css';

const INFO = {
  engineers: { label: 'Platform Engineers', desc: 'Provision clusters, manage nodes and quotas, and configure the platform across every cloud provider.' },
  devops: { label: 'DevOps Teams', desc: 'Monitor CI/CD pipelines, deployments, rollouts and incidents from integrated dashboards.' },
  developers: { label: 'Developers', desc: 'Deploy applications, stream logs, view metrics and work with AI agents through the self-service portal.' },
  finops: { label: 'FinOps', desc: 'Track cost by cluster, namespace, workload and tenant, review forecasts and savings, and approve optimization changes.' },
  auth: { label: 'Authentication', desc: 'auth-service issues short-lived JWTs signed with an asymmetric key. Sign-in with email and password, Google, GitHub, or any OIDC or SAML 2.0 provider, with MFA and per-tenant SSO.' },
  rateLimit: { label: 'Rate Limiting', desc: 'Per-token and per-endpoint request limits that protect services from traffic spikes and abuse.' },
  security: { label: 'Security', desc: 'The dashboard proxy forwards only to allowlisted service hostnames, which prevents server-side request forgery.' },
  routing: { label: 'Routing', desc: 'The API gateway routes each /api/* path prefix to its backend service.' },
  loadBalancing: { label: 'Load Balancing', desc: 'Kubernetes Services balance traffic across replicas, behind an ingress controller or the cloud load balancer.' },
  clusterMgmt: { label: 'Cluster Management', desc: 'Provision kubeadm, EKS, AKS and GKE clusters, connect any existing cluster by kubeconfig, and track health across the fleet.' },
  observability: { label: 'Observability & Troubleshoot', desc: 'Health scoring, adaptive anomaly detection, incident correlation and AI-assisted root-cause analysis.' },
  costMgmt: { label: 'Cost Management', desc: 'Cost by namespace, workload and tenant, forecasting, spot recommendations and a savings report.' },
  platformApis: { label: 'Platform APIs & Services', desc: 'Go services (kubeopera-api, nodes-manager, workflow-manager, security-api, cicd-gateway and others) communicating over REST and RabbitMQ topic exchanges.' },
  appLifecycle: { label: 'App Lifecycle Management', desc: 'Manifests generated from an app definition and delivered by Flux through the KubeOperaApp resource, reconciled by app-controller.' },
  securityCompliance: { label: 'Security and Compliance', desc: 'Continuous posture scanning, RBAC analysis, image vulnerability tracking and compliance scoring.' },
  rootCause: { label: 'Root Cause Analysis', desc: 'Claude agents correlate anomalies, logs, traces and changes, and produce ranked root causes with remediation steps.' },
  resourceOpt: { label: 'Resource Optimization', desc: 'Rightsizing from measured usage, delivered as recommendations, pull requests or changes at the next restart, and node consolidation with Karpenter.' },
  predictive: { label: 'Predictive Scaling', desc: 'Holt-Winters forecasting of CPU, memory and request rate, with scaling decisions ahead of demand.' },
  cdPipeline: { label: 'CD Pipeline', desc: 'Flux GitOps reconciliation for platform services and tenant apps, with rolling, canary and blue/green rollouts.' },
  monitoring: { label: 'Monitoring', desc: 'Prometheus metrics, Grafana dashboards, Loki logs and OpenTelemetry traces.' },
  scanning: { label: 'Scanning', desc: 'Trivy image scanning, Kyverno policy enforcement, and continuous RBAC and network policy audits.' },
  logging: { label: 'Logging', desc: 'Structured JSON logs from every service, Kubernetes audit logs and application logs, aggregated in Loki.' },
  identity: { label: 'Identity Providers', desc: 'Workload identity for pod-level cloud access where the cluster supports it, scoped credentials otherwise. Secrets encrypted at rest.' },
  mcpServer: { label: 'MCP Server', desc: 'kubeopera-mcp-server exposes platform tools and agent launchers to Claude Desktop, Claude Code and other MCP clients.' },
};

const CONTROL_PLANE = ['etcd', 'controller-manager', 'cloud-controller-manager', 'scheduler', 'kube-apiserver', 'crm'];

const cx = (...names) => names.filter(Boolean).join(' ');

function Node({ id, selected, onToggle, children, className }) {
  return (
    <button
      type="button"
      className={cx(styles.node, selected === id && styles.selected, className)}
      aria-pressed={selected === id}
      onClick={(e) => { e.stopPropagation(); onToggle(id); }}
    >
      {children || INFO[id].label}
    </button>
  );
}

function Layer({ tone, name, desc, children }) {
  return (
    <section className={cx(styles.layer, styles[tone])} aria-label={name}>
      <div className={styles.layerHead}>
        <span className={styles.layerName}>{name}</span>
        {desc && <span className={styles.layerDesc}>{desc}</span>}
      </div>
      {children}
    </section>
  );
}

function Arrow() {
  return (
    <div className={styles.arrow} aria-hidden="true">
      <svg width="16" height="22" viewBox="0 0 16 22">
        <line x1="8" y1="0" x2="8" y2="14" stroke="currentColor" strokeWidth="2" />
        <polygon points="2,12 8,22 14,12" fill="currentColor" />
      </svg>
    </div>
  );
}

export default function SystemArchitectureDiagram({ showMcp = false }) {
  const [selected, setSelected] = useState(null);
  const selectedInfo = selected ? INFO[selected] : null;

  const toggle = (id) => setSelected((prev) => (prev === id ? null : id));

  return (
    <div className={styles.root} onClick={() => setSelected(null)}>
      <div className={styles.header}>
        <p className={styles.title}>High-Level System Architecture</p>
        <span className={styles.hint}>Select any component to see what it does</span>
      </div>

      <div className={styles.stack}>
        <Layer tone="ui" name="User Interface" desc="Who works in TCR">
          <div className={cx(styles.grid, styles.cols4)}>
            {['engineers', 'devops', 'developers', 'finops'].map((id) => <Node key={id} id={id} selected={selected} onToggle={toggle} />)}
          </div>
        </Layer>

        <Arrow />

        <Layer tone="gateway" name="API Gateway" desc="Next.js server-side proxy">
          <div className={cx(styles.grid, styles.cols5)}>
            {['auth', 'rateLimit', 'security', 'routing', 'loadBalancing'].map((id) => <Node key={id} id={id} selected={selected} onToggle={toggle} />)}
          </div>
        </Layer>

        <Arrow />

        <Layer tone="mgmt" name="Central Management Plane" desc="Go microservices and AI analytics">
          <div className={cx(styles.grid, styles.split)}>
            <div className={styles.subgroup}>
              <div className={styles.subgroupName}>Application Services</div>
              <div className={cx(styles.grid, styles.cols2)}>
                {['clusterMgmt', 'observability', 'costMgmt', 'platformApis', 'appLifecycle', 'securityCompliance'].map((id) => (
                  <Node key={id} id={id} selected={selected} onToggle={toggle} />
                ))}
              </div>
            </div>
            <div className={styles.subgroup}>
              <div className={styles.subgroupName}>Analytics Engine</div>
              <div className={styles.grid}>
                {[
                  ['rootCause', '#ef4444'],
                  ['resourceOpt', '#22c55e'],
                  ['predictive', '#3b82f6'],
                ].map(([id, dot]) => (
                  <Node key={id} id={id} selected={selected} onToggle={toggle} className={styles.nodeRow}>
                    <span className={styles.dot} style={{ background: dot }} />
                    {INFO[id].label}
                  </Node>
                ))}
              </div>
            </div>
          </div>
        </Layer>

        <Arrow />

        <Layer tone="kaas" name="Kubernetes-as-a-Service" desc="Managed clusters and tenant spaces">
          <div className={styles.subgroup} style={{ marginBottom: 12 }}>
            <div className={styles.subgroupName}>Control Plane</div>
            <div className={styles.chips}>
              {CONTROL_PLANE.map((c) => <span key={c} className={styles.chip}>{c}</span>)}
            </div>
          </div>

          <div className={styles.subgroup}>
            <div className={styles.subgroupName}>Work Plane</div>
            <div className={cx(styles.grid, styles.cols4)}>
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className={styles.space}>
                  <div className={styles.spaceName}>CloudSpace {n}</div>
                  <div className={styles.chips}>
                    <span className={cx(styles.chip, styles.chipCtrl)}>BillCtlr</span>
                    <span className={cx(styles.chip, styles.chipCtrl)}>ResourceCtlr</span>
                  </div>
                  <span className={cx(styles.chip, styles.chipAgents)}>AI Agents</span>
                  <div className={styles.miniBox}>
                    <div className={styles.miniLabel}>vCluster</div>
                    <div className={styles.chips}>
                      {['api', 'kubelet', 'etcd'].map((c) => <span key={c} className={styles.chip}>{c}</span>)}
                    </div>
                  </div>
                  <div className={styles.miniBox}>
                    <div className={styles.miniLabel}>NodePool {n} · 4 nodes</div>
                    <div className={styles.nodes} aria-hidden="true">
                      {[1, 2, 3, 4].map((i) => <span key={i} className={styles.nodeDot} />)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Layer>

        <Arrow />

        <Layer tone="tools" name="Platform Tools" desc="Delivery, observability and identity">
          <div className={cx(styles.grid, showMcp ? styles.cols6 : styles.cols5)}>
            {['cdPipeline', 'monitoring', 'scanning', 'logging', 'identity', ...(showMcp ? ['mcpServer'] : [])].map((id) => <Node key={id} id={id} selected={selected} onToggle={toggle} />)}
          </div>
        </Layer>

        <div className={styles.footer}>Tantilium CloudRunner · tantilium.cloud</div>
      </div>

      <div className={cx(styles.info, !selectedInfo && styles.infoEmpty)} aria-live="polite">
        {selectedInfo ? (
          <><strong className={styles.infoLabel}>{selectedInfo.label}: </strong>{selectedInfo.desc}</>
        ) : (
          'Select any component above to learn what it does.'
        )}
      </div>
    </div>
  );
}
