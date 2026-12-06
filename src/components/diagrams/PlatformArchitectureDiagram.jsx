import React, { useEffect, useRef } from 'react';
import './PlatformArchitectureDiagram.css';

/* Interactive platform architecture: One-Touch Launchpad → internal, federated control plane → tenant cloudspaces → multi-cloud substrate.
   The SVG is drawn imperatively from the data below (it is mostly geometry), scoped to this component's root. */

const NS = 'http://www.w3.org/2000/svg';
const AH = 'ko-arch-ah';
const AH_ON = 'ko-arch-ah-on';

/* ---------- details ---------- */
const D = {
  ui: { k: 'Access', t: 'One-Touch Launchpad', b: 'The only surface tenants use. Deploying an app or agent, adding a database or VM, creating an environment and choosing a cloud and region each take a few fields and one click.', rel: ['e-ui', 'gslb'], f: ['Deploy an app, service or agent', 'Create a database, VM or bucket on any provider', 'Add an environment to a cloudspace', 'See usage and cost per cloudspace'] },
  gslb: { k: 'Platform API', t: 'Platform API · global endpoint', b: 'Receives each Launchpad request, validates it and generates the internal custom resources the controllers act on. It sits behind GeoDNS so every tenant uses one URL and a failed region drops out of rotation in seconds.', rel: ['e-ui', 'e-gslb'], f: ['One request in, internal resources out', 'One hostname for every tenant', 'Routes to the nearest healthy region'] },
  'crd-cs': { k: 'Internal resource', t: 'CloudSpace', b: 'Created when a tenant creates a cloudspace in the Launchpad. It is the tenant boundary. A CloudSpace owns a namespace on every host cluster, an RBAC scope, a quota, one NodePool, its environments and its cloud resources. Its ID is stamped on all of them as a label and a cloud tag, which is how billing rolls up.', rel: ['e-k1', 'c-cs', 'cs-acme'] },
  'crd-env': { k: 'Internal resource', t: 'Environment', b: 'Generated when a tenant adds an environment. Each environment is backed by its own vcluster, created and run by TCR; the tenant only ever sees an environment to deploy into.', rel: ['e-k2', 'c-vc', 'env-dev', 'env-stg', 'env-prod'] },
  'crd-np': { k: 'Internal resource', t: 'NodePool', b: 'Created with the cloudspace and adjusted from its settings page. Declares what compute the cloudspace may use: providers, instance families, capacity type, spread rules and limits. Node Manager turns it into machines.', rel: ['e-k3', 'c-nm', 'np-mpayer'] },
  'crd-res': { k: 'Internal resource', t: 'CloudResource kinds', b: 'Generated from a Launchpad resource request. Portable kinds: VirtualMachine, Database, Bucket, Cache, Queue. The chosen cloud and region set where it runs; leave them on Auto and placement policy decides.', rel: ['e-k4', 'c-res'] },
  'crd-pol': { k: 'Internal resource', t: 'Policy & Quota', b: 'Set by cloudspace admins in the Launchpad. Admission rules checked before anything is stored: allowed providers and regions (data residency), size caps, monthly budget and required tags.', rel: ['e-k5'] },
  'c-cs': { k: 'Controller', t: 'CloudSpace controller', b: 'Creates the tenant namespace on each regional host cluster, binds RBAC, applies ResourceQuota and NetworkPolicy, and sets the labels and taints that pin tenant pods to the tenant NodePool.', rel: ['e-k1', 'crd-cs', 'e-cs-host', 'host'] },
  'c-vc': { k: 'Controller', t: 'vCluster operator', b: 'Turns an Environment into a vcluster: a virtual API server plus syncer running as pods in the tenant namespace. Pods created in the vcluster are synced to the host and scheduled onto the tenant NodePool.', rel: ['e-k2', 'crd-env', 'e-vc-host', 'host'] },
  'c-nm': { k: 'Controller', t: 'Node Manager', b: 'A variant of Karpenter core. It watches Pending pods per NodePool, bin-packs them, prices matching offers from every allowed provider through the adapters, and launches the cheapest node that keeps the pool’s zone and region spread. Consolidation drains and removes underused nodes inside a disruption budget.', rel: ['e-k3', 'crd-np', 'e-nm-adp', 'adp'], f: ['Trigger: unschedulable pods in a NodePool', 'Choice: cheapest offer that satisfies spread rules', 'Scale-in: consolidation within the disruption budget', 'Scope: one NodePool per cloudspace'] },
  'c-res': { k: 'Controller', t: 'Resource controller', b: 'Reconciles portable resource kinds into provider calls through the adapter interface, writes status and connection secrets back to the cloudspace, and deletes the cloud object when its CR is deleted.', rel: ['e-k4', 'crd-res', 'e-res-adp', 'adp'] },
  'c-bill': { k: 'Controller', t: 'Metering & billing', b: 'Collects usage and prices from each provider adapter, groups them by cloudspace ID, and splits node cost across environments by pod requests.', rel: ['e-k5', 'e-bill-adp', 'adp', 'bill-acme'] },
  host: { k: 'Runtime', t: 'Regional host clusters', b: 'One TCR host cluster per region, each with three control-plane nodes across three AZs. They run the controllers, tenant namespaces and vcluster control planes. Control-plane state is replicated between regions so the API survives the loss of a whole region.', rel: ['e-cs-host', 'e-vc-host', 'e-host-env', 'e-repl', '@cp'] },
  adp: { k: 'Abstraction layer', t: 'Provider adapters', b: 'The only code that knows a specific cloud. Every adapter implements the same interface, so adding a provider means writing one adapter while the Launchpad tenants use stays exactly the same.', rel: ['p-aws', 'p-az', 'p-oci', 'p-gcp', 'p-more', 'e-nm-adp', 'e-res-adp', 'e-bill-adp', 'e-adp-sub'], f: ['CreateNode · DeleteNode · ListOfferings', 'CreateDatabase · CreateVM · CreateBucket', 'Price · Usage · Tag'] },
  'p-aws': { k: 'Adapter', t: 'AWS', b: 'EC2 for nodes, RDS or Aurora for Database, S3 for Bucket, ElastiCache for Cache.', rel: ['adp', 'reg-aws'] },
  'p-az': { k: 'Adapter', t: 'Azure', b: 'Virtual Machines for nodes, Azure Database for PostgreSQL for Database, Blob Storage for Bucket.', rel: ['adp', 'reg-az'] },
  'p-oci': { k: 'Adapter', t: 'Oracle Cloud (OCI)', b: 'Compute for nodes, OCI Database with PostgreSQL for Database, Object Storage for Bucket.', rel: ['adp', 'reg-oci'] },
  'p-gcp': { k: 'Adapter', t: 'Google Cloud (GCP)', b: 'Compute Engine for nodes, Cloud SQL for Database, Cloud Storage for Bucket, Memorystore for Cache.', rel: ['adp', 'reg-gcp'] },
  'p-more': { k: 'Adapter', t: 'More providers', b: 'Hetzner, Akamai (Linode), Vultr, and on-prem bare metal through Cluster API. Same contract, same Launchpad.', rel: ['adp'] },
  'cs-acme': { k: 'Tenant', t: 'CloudSpace · mpayer-credits', b: 'An example tenant. Three environments, one NodePool spread over four providers, and three managed resources in three different clouds, all billed as one unit.', rel: ['crd-cs', 'env-dev', 'env-stg', 'env-prod', 'np-mpayer', 'r-pg', 'r-vm', 'r-bucket', 'bill-acme', 'e-env-res', 'e-env-np'] },
  'cs-globex': { k: 'Tenant', t: 'CloudSpace · globex-ml', b: 'A second tenant on the same platform with its own NodePool (GPU-heavy, AWS and OCI) and its own bill. Its pods never share nodes with mpayer.', rel: ['@G'] },
  'cs-initech': { k: 'Tenant', t: 'CloudSpace · initech-web', b: 'A third tenant whose NodePool prefers spot capacity. Same platform, separate quota, nodes and bill.', rel: ['@I'] },
  'np-mpayer': { k: 'Compute', t: 'NodePool · np-mpayer', b: 'Seven nodes across four providers and seven failure domains. Each chip is a real worker below; select one to find it.', rel: ['crd-np', 'c-nm', 'e-env-np', '@A'] },
  'env-dev': { k: 'Environment', t: 'env: dev', b: 'An isolated environment for development. Tenants deploy into it from the Launchpad; the vcluster behind it is created and run by TCR.', rel: ['e-env-np', 'e-env-res', 'np-mpayer', 'e-host-env'] },
  'env-stg': { k: 'Environment', t: 'env: staging', b: 'An isolated environment for staging. It shares np-mpayer with dev and prod but runs in its own vcluster.', rel: ['e-env-np', 'e-env-res', 'np-mpayer', 'e-host-env'] },
  'env-prod': { k: 'Environment', t: 'env: prod', b: 'The production environment. TCR gives its workloads stricter priority and spread rules on the same NodePool.', rel: ['e-env-np', 'e-env-res', 'np-mpayer', 'r-pg', 'e-host-env'] },
  'r-pg': { k: 'Cloud resource', t: 'postgres-main', b: 'A Database CR placed on AWS RDS in eu-west-2, Multi-AZ. Its connection secret is written into env: prod.', rel: ['crd-res', 'c-res', 'p-aws', 'reg-aws', 'e-env-res'] },
  'r-vm': { k: 'Cloud resource', t: 'batch-runner', b: 'A VirtualMachine CR placed on Azure in westeurope for a legacy batch job that won’t run in a container.', rel: ['crd-res', 'c-res', 'p-az', 'reg-az'] },
  'r-bucket': { k: 'Cloud resource', t: 'assets', b: 'A Bucket CR placed on OCI Object Storage in Frankfurt, chosen for egress pricing.', rel: ['crd-res', 'c-res', 'p-oci', 'reg-oci'] },
  'bill-acme': { k: 'Billing', t: 'One bill per cloudspace', b: 'Node hours, vcluster overhead and managed-resource costs from every provider, grouped by cloudspace ID and split by environment.', rel: ['c-bill', 'cs-acme'] },
  'reg-aws': { k: 'Region', t: 'AWS · eu-west-2', b: 'Primary host cluster: three control-plane nodes, one in each AZ, plus workers for all three tenants.', rel: ['@cp-aws', 'p-aws'] },
  'reg-az': { k: 'Region', t: 'Azure · westeurope', b: 'Second host cluster on a different provider. Three zones, three control-plane nodes.', rel: ['@cp-az', 'p-az'] },
  'reg-oci': { k: 'Region', t: 'OCI · eu-frankfurt-1', b: 'Third host cluster. Three availability domains, completing the three-region quorum.', rel: ['@cp-oci', 'p-oci'] },
  'reg-gcp': { k: 'Region', t: 'GCP · europe-west4', b: 'Worker capacity only in this example: three zones in the Netherlands that NodePools use for extra spread and cheaper offers. No control-plane nodes run here.', rel: ['p-gcp'] },
  'e-repl': { k: 'Redundancy', t: 'Cross-region state', b: 'Control-plane state is replicated across the three regional host clusters. With one region gone, the other two still form a majority and keep accepting writes.', rel: ['reg-aws', 'reg-az', 'reg-oci', '@cp'] },
  'e-adp-sub': { k: 'Flow', t: 'Provider APIs', b: 'Adapters call each provider’s native API to create nodes and managed services in the target region and zone.', rel: ['adp', 'reg-aws', 'reg-az', 'reg-oci', 'reg-gcp'] },
};
const DEFAULT = { k: 'How to read this', t: 'Four layers, top to bottom', b: 'Tenants only use the One-Touch Launchpad. The platform API turns each request into internal custom resources, and the control plane reconciles them. Cloudspaces group a tenant’s environments, compute and cloud resources. The substrate is real regions and zones across providers.', f: ['Select any box to inspect it', 'Run a walkthrough to follow a request', 'Lose a region shows how redundancy holds'] };

/* ---------- scenarios ---------- */
const S = [
  { id: 'deploy', name: 'Deploy an app, service or agent', steps: [
    { on: ['ui', 'e-ui', 'gslb'], t: 'In the Launchpad, a developer picks a source (a container image, a Git repo or an agent template) and a target: mpayer-credits / prod.' },
    { on: ['e-gslb', 'crd-env', 'crd-pol'], t: 'The platform API turns the request into internal resources, resolves env: prod to its vcluster and runs admission: registry allow-list, image signature, quota and placement policy.' },
    { on: ['host', 'e-host-env', 'env-prod'], t: 'TCR generates the Deployment, Service and Ingress and applies them inside the prod vcluster. An agent template also adds a model API secret, scoped tool permissions and a sandbox.' },
    { on: ['e-env-np', 'np-mpayer', 'c-nm', '@A'], t: 'The syncer copies the pods to the host, where they schedule onto np-mpayer spread across zones and regions. If there isn’t room, Node Manager adds nodes.' },
    { on: ['e-env-res', 'r-pg', 'env-prod', 'gslb'], t: 'Connection secrets for postgres-main are mounted, and the global endpoint publishes the service with health-checked routing to every region it runs in.' }] },
  { id: 'db', name: 'Provision a database', steps: [
    { on: ['ui', 'e-ui', 'gslb', 'e-gslb'], t: 'In the Launchpad, a tenant picks Postgres, size medium, AWS, London. The platform API turns the request into an internal Database resource.' },
    { on: ['crd-res', 'crd-pol'], t: 'The Database object lands in the mpayer-credits namespace. Policy & Quota admission checks residency (EU only) and the cloudspace budget before it is stored.' },
    { on: ['e-k4', 'c-res'], t: 'The Resource controller reconciles it, mapping the portable spec (engine, size, HA) to an AWS plan: RDS, db.m7g.large, Multi-AZ.' },
    { on: ['e-res-adp', 'adp', 'p-aws', 'e-adp-sub', 'reg-aws'], t: 'The AWS adapter calls CreateDatabase in eu-west-2. Pick Azure instead and the request becomes Azure Database for PostgreSQL; nothing else changes.' },
    { on: ['r-pg', 'e-env-res', 'env-prod', 'cs-acme'], t: 'When the instance is ready, the controller writes a connection secret into env: prod and tags the instance with the cloudspace ID for billing.' }] },
  { id: 'env', name: 'Create an environment', steps: [
    { on: ['ui', 'e-ui', 'gslb', 'e-gslb', 'crd-env'], t: 'The tenant names a new environment, staging, in the Launchpad. The platform API generates one internal Environment resource.' },
    { on: ['e-k2', 'c-vc'], t: 'The vCluster operator picks it up.' },
    { on: ['e-vc-host', 'host'], t: 'It deploys a vcluster, a virtual Kubernetes control plane, into the cloudspace namespace on the regional host clusters.' },
    { on: ['e-host-env', 'env-stg'], t: 'Staging appears in the Launchpad, ready to deploy into and isolated from dev and prod.' },
    { on: ['e-env-np', 'np-mpayer', '@A'], t: 'Pods created in the vcluster are synced to the host and land only on mpayer’s NodePool, steered by the labels and taints the CloudSpace controller set.' }] },
  { id: 'scale', name: 'Scale out a node pool', steps: [
    { on: ['env-prod', 'e-host-env', 'host'], t: 'A prod deploy asks for 40 more pods. The vcluster syncer creates them on the host, where they sit Pending: no mpayer node has room.' },
    { on: ['crd-np', 'e-k3', 'c-nm'], t: 'Node Manager, built on Karpenter core, sees Pending pods for np-mpayer and reads its rules: four allowed providers, on-demand or spot, at least 3 zones and 2 regions.' },
    { on: ['c-nm', 'e-nm-adp', 'adp', 'p-aws', 'p-az', 'p-oci', 'p-gcp'], t: 'It bin-packs the pods and asks every allowed adapter for matching offers and prices. The cheapest offer that keeps the spread wins: a GCP instance in europe-west4-b.' },
    { on: ['p-gcp', 'e-adp-sub', 'reg-gcp', '@new'], show: ['new'], t: 'The GCP adapter calls CreateNode. The instance boots and joins the host cluster with mpayer labels and taint.' },
    { on: ['np-mpayer', '@npnew', '@new', 'env-prod'], t: 'Pending pods bind to the new node. Later, consolidation removes or replaces underused nodes within the pool’s 10% disruption budget.' }] },
  { id: 'fail', name: 'Lose a region', steps: [
    { on: ['reg-aws'], down: ['aws'], t: 'AWS eu-west-2 goes dark. Its three control-plane nodes and every worker there are gone.' },
    { on: ['gslb', 'e-repl', 'reg-az', 'reg-oci', '@cp-live'], t: 'The global endpoint stops routing to London. Azure and OCI still hold two of three replicas of control-plane state, so the TCR API stays up and accepts writes.' },
    { on: ['c-nm', 'crd-np', 'np-mpayer'], t: 'Node Manager sees the lost capacity as Pending pods in every affected NodePool. np-mpayer still requires 3 zones and 2 regions.' },
    { on: ['e-nm-adp', 'adp', 'p-az', 'p-oci', 'p-gcp', 'e-adp-sub', '@fo'], show: ['fo'], t: 'It provisions replacements in the surviving regions, across providers, restoring zone spread for all three tenants.' },
    { on: ['np-mpayer', '@A', 'cs-acme', 'cs-globex', 'cs-initech'], t: 'Workloads reschedule and every cloudspace keeps running. When eu-west-2 returns, consolidation rebalances onto the cheapest spread again.' }] },
  { id: 'bill', name: 'Bill a cloudspace', steps: [
    { on: ['crd-cs', 'cs-acme'], t: 'Everything a tenant creates sits under a CloudSpace and carries its ID as a Kubernetes label and a cloud tag.' },
    { on: ['c-bill', 'e-bill-adp', 'adp', 'p-aws', 'p-az', 'p-oci', 'p-gcp'], t: 'Metering pulls usage and prices from every provider adapter: node hours, database instances, storage and egress.' },
    { on: ['np-mpayer', '@A', 'env-dev', 'env-stg', 'env-prod'], t: 'Node cost is split across environments by pod requests, so dev, staging and prod appear as separate lines.' },
    { on: ['r-pg', 'r-vm', 'r-bucket'], t: 'Managed resources are costed from their provider’s bill, whichever cloud they live in.' },
    { on: ['bill-acme', 'cs-acme', 'crd-pol'], t: 'The result is one bill per cloudspace, with its budget enforced up front by Policy & Quota.' }] },
];

const REGIONS = [
  { id: 'aws', x: 40, title: 'aws · eu-west-2', sub: 'London · 3 availability zones', cp: true, cols: [['euw2-a', ['A', 'G', 'I']], ['euw2-b', ['A', 'G']], ['euw2-c', ['A', 'I']]] },
  { id: 'az', x: 320, title: 'azure · westeurope', sub: 'Amsterdam · 3 zones', cp: true, cols: [['zone-1', ['A', 'G']], ['zone-2', ['G', 'I', 'A:fo']], ['zone-3', ['A', 'I:fo']]] },
  { id: 'oci', x: 600, title: 'oci · eu-frankfurt-1', sub: 'Frankfurt · 3 availability domains', cp: true, cols: [['AD-1', ['G', 'A:fo']], ['AD-2', ['I', 'G']], ['AD-3', ['A', 'G:fo']]] },
  { id: 'gcp', x: 880, title: 'gcp · europe-west4', sub: 'Netherlands · 3 zones · workers only', cp: false, cols: [['ew4-a', ['I', 'A:fo']], ['ew4-b', ['A', 'A:new']], ['ew4-c', ['G', 'G:fo']]] },
];
const TEN = { A: 'mpayer-credits', G: 'globex-ml', I: 'initech-web' };
const PROVNAME = { aws: 'AWS', az: 'Azure', oci: 'OCI', gcp: 'GCP' };

const IDLE_CAPTION = 'Pick a walkthrough to trace a request through the layers, or select any box in the drawing to inspect it.';
// Reading-time pacing: about 280 ms per word, never under 6.5 s.
const dwell = (text) => Math.max(6500, 2200 + text.split(/\s+/).length * 280);
const ICON_PLAY = '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M3 1.2v11.6a.8.8 0 0 0 1.2.7l9.2-5.8a.8.8 0 0 0 0-1.4L4.2.5A.8.8 0 0 0 3 1.2z"/></svg>';
const ICON_PAUSE = '<svg viewBox="0 0 14 14" aria-hidden="true"><rect x="2" y="1" width="3.5" height="12" rx="1"/><rect x="8.5" y="1" width="3.5" height="12" rx="1"/></svg>';

/* Draws the diagram into `root` and wires up the walkthroughs and inspector. Returns a teardown function. */
function mount(root) {
  const $ = (sel) => root.querySelector(sel);
  const svg = $('.pa-svg');
  const gBack = $('.pa-gBack'), gEdge = $('.pa-gEdge'), gFront = $('.pa-gFront');
  const capEl = $('.pa-caption'), cntEl = $('.pa-counter');
  const prevBtn = $('.pa-prev'), nextBtn = $('.pa-next'), playBtn = $('.pa-play'), clearBtn = $('.pa-clear');
  const panel = $('.pa-panel');
  const row = $('.pa-scnRow');

  function mk(tag, attrs, parent) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); (parent || gFront).appendChild(e); return e; }
  function txt(p, x, y, s, cls, anchor, extra) { const t = mk('text', Object.assign({ x, y, class: cls }, extra || {}), p); if (anchor) t.setAttribute('text-anchor', anchor); t.textContent = s; return t; }
  function node(id, x, y, w, h, o) {
    o = o || {};
    const g = mk('g', { class: 'node ' + (o.cls || ''), 'data-id': id, tabindex: '0', role: 'button', 'aria-label': o.title + (o.sub ? ': ' + o.sub : '') }, o.layer || gFront);
    if (o.attrs) for (const k in o.attrs) g.setAttribute(k, o.attrs[k]);
    mk('rect', { x, y, width: w, height: h, rx: o.rx == null ? 8 : o.rx, class: 'box' }, g);
    if (o.title) {
      if (o.center) {
        txt(g, x + w / 2, y + h / 2 + (o.sub ? -3 : 4), o.title, 't-title' + (o.mono ? ' mono' : ''), 'middle');
        if (o.sub) txt(g, x + w / 2, y + h / 2 + 12, o.sub, 't-sub', 'middle');
      } else {
        txt(g, x + 12, y + 20, o.title, 't-title' + (o.mono ? ' mono' : ''));
        if (o.sub) txt(g, x + 12, y + 36, o.sub, 't-sub');
      }
    }
    return g;
  }
  function edge(id, ds, label, lx, ly, o) {
    o = o || {};
    const g = mk('g', { class: 'edge' + (o.dashed ? ' dashed' : ''), 'data-id': id }, gEdge);
    ds.forEach((d) => mk('path', { d, 'marker-end': `url(#${AH})` }, g));
    if (label) { const t = txt(g, lx, ly, label, 'e-label halo-' + (o.halo || 'bg'), o.anchor || 'start'); if (o.rotate) t.setAttribute('transform', 'rotate(-90 ' + lx + ' ' + ly + ')'); }
    return g;
  }

  /* ---------- Band A: access ---------- */
  txt(gBack, 40, 47, 'ACCESS', 'band-label lb-access');
  node('ui', 300, 20, 600, 46, { title: 'One-Touch Launchpad', sub: 'deploy apps & agents · add databases & VMs · spin up environments · on any cloud', center: true });
  node('gslb', 300, 100, 600, 40, { title: 'Platform API · global endpoint', sub: 'turns each request into internal resources · routes to nearest healthy region', center: true });
  edge('e-ui', ['M600,66 V99'], 'one touch', 612, 86);
  edge('e-gslb', ['M600,140 V209'], 'generates CRDs (internal)', 612, 165);

  /* ---------- Band B: control plane ---------- */
  mk('rect', { x: 40, y: 176, width: 1120, height: 318, rx: 12, class: 'bandrect' }, gBack);
  txt(gBack, 56, 196, 'TCR CONTROL PLANE', 'band-label lb-cp');
  txt(gBack, 1144, 196, 'federated across 3 regions × 3 AZs', 'band-note', 'end');
  const XS = [70, 286, 502, 718, 934], CX = XS.map((x) => x + 98);
  const crds = [['crd-cs', 'CloudSpace', 'tenant · quota · bill'], ['crd-env', 'Environment', 'one vcluster per env'], ['crd-np', 'NodePool', 'compute rules per space'], ['crd-res', 'CloudResource', 'VM · Database · Bucket …'], ['crd-pol', 'Policy & Quota', 'residency · budgets · caps']];
  crds.forEach((c, i) => node(c[0], XS[i], 210, 196, 52, { title: c[1], sub: c[2], mono: true, cls: 'crd' }));
  const ctrls = [['c-cs', 'CloudSpace controller', 'namespaces · RBAC · quota'], ['c-vc', 'vCluster operator', 'env → virtual cluster'], ['c-nm', 'Node Manager', 'Karpenter-core variant'], ['c-res', 'Resource controller', 'portable spec → provider'], ['c-bill', 'Metering & billing', 'cost per cloudspace']];
  ctrls.forEach((c, i) => node(c[0], XS[i], 304, 196, 52, { title: c[1], sub: c[2] }));
  CX.forEach((x, i) => edge('e-k' + (i + 1), ['M' + x + ',262 V303'], i === 0 ? 'reconciles' : '', x + 8, 287, { halo: 'band' }));

  node('host', 70, 392, 410, 86, { title: 'Regional host clusters', sub: 'tenant namespaces · vcluster control planes · synced pods', cls: 'container', layer: gBack });
  txt(gBack, 82, 452, '1 per region · 3 control-plane nodes each, 1 per AZ', 't-small');
  node('adp', 500, 392, 630, 86, { title: 'Provider adapters', sub: 'one contract: CreateNode · CreateDatabase · CreateVM · ListOfferings · Price · Tag', cls: 'container', layer: gBack });
  const provs = [['p-aws', 'AWS'], ['p-az', 'Azure'], ['p-oci', 'OCI'], ['p-gcp', 'GCP'], ['p-more', '+ more']];
  provs.forEach((p, i) => node(p[0], 514 + i * 122, 442, 112, 26, { title: p[1], center: true, cls: 'chip', rx: 6 }));

  edge('e-cs-host', ['M168,356 V391'], 'namespace · RBAC · quota', 176, 378, { halo: 'band' });
  edge('e-vc-host', ['M384,356 V391'], 'deploys vcluster', 392, 378, { halo: 'band' });
  edge('e-nm-adp', ['M600,356 V391'], 'launch · drain nodes', 608, 378, { halo: 'band' });
  edge('e-res-adp', ['M816,356 V391'], 'create DB · VM · bucket', 824, 378, { halo: 'band' });
  edge('e-bill-adp', ['M1032,392 V357'], 'prices & usage', 1040, 378, { halo: 'band', dashed: true });

  /* ---------- Band C: tenancy ---------- */
  txt(gBack, 40, 522, 'TENANCY', 'band-label lb-ten');
  node('cs-acme', 40, 530, 780, 250, { cls: 'cs', layer: gBack, title: '', attrs: { 'aria-label': 'CloudSpace mpayer-credits' } });
  txt(gBack, 56, 552, 'CloudSpace · mpayer-credits', 't-title mono');
  txt(gBack, 804, 552, 'one tenant · one resource group · one bill', 'band-note', 'end');
  [['r-pg', 'postgres-main', 'Database → AWS RDS · eu-west-2'], ['r-vm', 'batch-runner', 'VM → Azure · westeurope'], ['r-bucket', 'assets', 'Bucket → OCI Object Storage']]
    .forEach((r, i) => node(r[0], 60, 572 + i * 56, 210, 46, { title: r[1], sub: r[2], mono: true }));
  [['env-dev', 'env: dev'], ['env-stg', 'env: staging'], ['env-prod', 'env: prod']]
    .forEach((e, i) => node(e[0], 330, 572 + i * 56, 180, 46, { title: e[1], sub: 'vcluster · k8s 1.34', mono: true }));
  node('np-mpayer', 570, 572, 230, 158, { title: 'NodePool · np-mpayer', sub: 'sized by Node Manager', mono: true, cls: 'container', layer: gBack });
  txt(gBack, 582, 720, 'spread ≥ 3 zones · ≥ 2 regions', 't-small');
  node('bill-acme', 60, 742, 740, 26, { title: 'Cost roll-up: nodes + vclusters + RDS + VM + bucket → one line on one bill', center: true, rx: 6 });
  edge('e-env-res', ['M330,651 H271'], 'secrets', 300, 643, { halo: 'cs', anchor: 'middle' });
  edge('e-env-np', ['M510,651 H569'], 'pods run on', 540, 643, { halo: 'cs', anchor: 'middle' });
  edge('e-host-env', ['M420,478 V571'], 'vclusters run here', 428, 512);

  node('cs-globex', 840, 530, 320, 118, { cls: 'cs2', title: 'CloudSpace · globex-ml', mono: true, layer: gBack });
  txt(gBack, 852, 574, 'envs: train, serve', 't-sub'); txt(gBack, 852, 592, 'NodePool np-globex · GPU on AWS + OCI', 't-sub'); txt(gBack, 852, 610, '3 cloud resources', 't-sub');
  node('cs-initech', 840, 662, 320, 118, { cls: 'cs3', title: 'CloudSpace · initech-web', mono: true, layer: gBack });
  txt(gBack, 852, 706, 'envs: dev, prod', 't-sub'); txt(gBack, 852, 724, 'NodePool np-initech · spot first', 't-sub'); txt(gBack, 852, 742, '2 cloud resources', 't-sub');

  /* ---------- Band D: substrate ---------- */
  txt(gBack, 40, 808, 'CLOUD SUBSTRATE', 'band-label lb-sub');
  const npChips = [];
  REGIONS.forEach((r) => {
    node('reg-' + r.id, r.x, 832, 270, 206, { title: r.title, sub: r.sub, mono: true, cls: 'region', layer: gBack, attrs: { 'data-region': r.id } });
    txt(gBack, r.x + 258, 852, 'REGION DOWN', 'downmark', 'end', { 'data-downmark': r.id });
    r.cols.forEach((c, ci) => {
      const cx = r.x + 12 + ci * 84;
      mk('rect', { x: cx, y: 878, width: 78, height: 150, rx: 6, class: 'zcol', 'data-region': r.id }, gBack);
      txt(gBack, cx + 39, 893, c[0], 't-small', 'middle');
      if (r.cp) { node('cp-' + r.id + '-' + ci, cx + 8, 900, 62, 20, { title: 'cp · etcd', center: true, cls: 'cpchip', rx: 4, attrs: { 'data-region': r.id, 'data-cp': '1', 'data-zone': c[0] } }); }
      else txt(gBack, cx + 39, 914, 'workers', 't-small', 'middle');
      c[1].forEach((w, wi) => {
        const [t, flag] = w.split(':');
        const id = 'w-' + r.id + '-' + ci + '-' + wi;
        const x = cx + 8 + (wi % 3) * 22, y = 932 + Math.floor(wi / 3) * 22;
        const a = { 'data-region': r.id, 'data-tenant': t, 'data-zone': c[0] };
        if (flag) a['data-show'] = flag;
        node(id, x, y, 16, 16, { cls: 'worker t' + t + (flag ? ' appear' : ''), rx: 3, title: '', attrs: Object.assign(a, { 'aria-label': 'Worker node, ' + TEN[t] + ', ' + PROVNAME[r.id] + ' ' + c[0] }) });
        if (t === 'A') {
          const short = r.id === 'az' ? 'weu-' + c[0].slice(-1) : (r.id === 'gcp' && flag === 'new' ? c[0] + '+' : c[0]);
          npChips.push({ id, short, region: r.id, flag, zone: c[0] });
        }
      });
    });
  });
  // node pool chips: base, then new, then failover
  const order = (f) => (!f ? 0 : (f === 'new' ? 1 : 2));
  npChips.sort((a, b) => order(a.flag) - order(b.flag));
  npChips.forEach((c, i) => {
    const x = 580 + (i % 4) * 53, y = 618 + Math.floor(i / 4) * 28;
    const a = { 'data-region': c.region, 'data-link': c.id };
    if (c.flag) a['data-show'] = c.flag;
    const g = node('npc-' + i, x, y, 49, 22, { title: c.short, center: true, cls: 'npchip' + (c.flag ? ' appear' : ''), rx: 4, attrs: a });
    if (c.flag === 'new') g.setAttribute('data-npnew', '1');
  });
  edge('e-adp-sub', ['M1130,430 H1184 V818 H175 V831', 'M455,818 V831', 'M735,818 V831', 'M1015,818 V831'], 'provider APIs', 1192, 650, { rotate: true });
  edge('e-repl', ['M175,1038 V1056 H735 V1039', 'M455,1056 V1039'], 'control-plane state replicated · quorum survives one region', 455, 1072, { anchor: 'middle', dashed: true });

  /* ---------- state ---------- */
  let cur = null, step = 0, timer = null, selected = null;
  const all = () => svg.querySelectorAll('[data-id]');
  const byId = (id) => svg.querySelector('[data-id="' + id + '"]');
  const visible = (e) => !e.classList.contains('appear') || e.classList.contains('shown');
  function expand(list) {
    const out = [];
    list.forEach((t) => {
      if (t[0] !== '@') { const e = byId(t); if (e) out.push(e); return; }
      let q = [];
      if (t === '@A' || t === '@G' || t === '@I') q = svg.querySelectorAll('.worker[data-tenant="' + t[1] + '"]');
      else if (t === '@new') q = svg.querySelectorAll('.worker[data-show="new"]');
      else if (t === '@fo') q = svg.querySelectorAll('.worker[data-show="fo"]');
      else if (t === '@npnew') q = svg.querySelectorAll('[data-npnew]');
      else if (t === '@cp') q = svg.querySelectorAll('[data-cp]');
      else if (t === '@cp-live') q = svg.querySelectorAll('[data-cp]:not([data-region="aws"])');
      else if (t.startsWith('@cp-')) q = svg.querySelectorAll('[data-cp][data-region="' + t.slice(4) + '"]');
      q.forEach((e) => { if (visible(e) && !e.classList.contains('down')) out.push(e); });
    });
    return out;
  }
  function reset() {
    all().forEach((e) => e.classList.remove('on', 'trail'));
    svg.querySelectorAll('.down').forEach((e) => e.classList.remove('down'));
    svg.querySelectorAll('.appear').forEach((e) => e.classList.remove('shown'));
    svg.querySelectorAll('.downmark').forEach((e) => e.classList.remove('shown'));
  }
  function syncMarkers() {
    svg.querySelectorAll('.edge').forEach((g) => {
      const m = (g.classList.contains('on') || g.classList.contains('trail')) ? `url(#${AH_ON})` : `url(#${AH})`;
      g.querySelectorAll('path').forEach((p) => p.setAttribute('marker-end', m));
    });
  }
  function setDown(region) {
    svg.querySelectorAll('[data-region="' + region + '"]').forEach((e) => e.classList.add('down'));
    const m = svg.querySelector('[data-downmark="' + region + '"]'); if (m) m.classList.add('shown');
  }
  function render() {
    reset();
    if (cur) {
      const sc = S.find((s) => s.id === cur);
      for (let i = 0; i <= step; i++) {
        const s = sc.steps[i];
        (s.show || []).forEach((k) => svg.querySelectorAll('[data-show="' + k + '"]').forEach((e) => e.classList.add('shown')));
        (s.down || []).forEach(setDown);
      }
      for (let i = 0; i <= step; i++) {
        expand(sc.steps[i].on).forEach((e) => { e.classList.remove('trail'); e.classList.add(i === step ? 'on' : 'trail'); });
      }
      svg.classList.add('focus');
      capEl.textContent = sc.steps[step].t; capEl.classList.remove('idle');
      cntEl.textContent = 'Step ' + (step + 1) + '/' + sc.steps.length;
    } else if (selected) {
      const d = D[selected] || {};
      const els = expand([selected].concat(d.rel || []));
      const link = byId(selected) && byId(selected).getAttribute('data-link');
      if (link) els.push(byId(link));
      // chip lookup from worker
      const chip = svg.querySelector('[data-link="' + selected + '"]'); if (chip) els.push(chip);
      els.forEach((e) => e.classList.add('on'));
      svg.classList.add('focus');
      capEl.textContent = 'Inspecting one component. Pick a walkthrough to follow a full request.'; capEl.classList.add('idle');
      cntEl.textContent = '—';
    } else {
      svg.classList.remove('focus');
      capEl.textContent = IDLE_CAPTION; capEl.classList.add('idle');
      cntEl.textContent = '—';
    }
    syncMarkers();
    const sc = cur && S.find((s) => s.id === cur);
    prevBtn.disabled = !cur || step === 0;
    nextBtn.disabled = !cur || step === sc.steps.length - 1;
    playBtn.innerHTML = timer ? ICON_PAUSE + 'Pause' : ICON_PLAY + (cur ? 'Play' : 'Play all');
    playBtn.setAttribute('aria-label', timer ? 'Pause' : 'Play all walkthroughs');
    row.querySelectorAll('.scn').forEach((b) => b.setAttribute('aria-pressed', b.dataset.s === cur ? 'true' : 'false'));
  }

  /* ---------- playback ----------
     Plays from the current walkthrough through to the end of the last one, each step held for its reading time.
     It starts by itself when the diagram scrolls into view, pauses while it is scrolled away, and stays stopped once
     the reader takes over (Pause, ◀ ▶, selecting a box, Clear) until they press Play or pick a walkthrough. */
  let userStopped = false, inView = false;
  function stop() { if (timer) { clearTimeout(timer); timer = null; } }
  function tick() {
    const sc = S.find((s) => s.id === cur);
    timer = setTimeout(() => {
      if (step < sc.steps.length - 1) step++;
      else {
        const i = S.indexOf(sc);
        if (i === S.length - 1) { timer = null; userStopped = true; render(); return; }
        cur = S[i + 1].id; step = 0;
      }
      tick();
      render();
    }, dwell(sc.steps[step].t));
  }
  function play() {
    stop();
    if (!cur) { cur = S[0].id; step = 0; }
    selected = null;
    tick();
    render();
  }
  function takeOver() { stop(); userStopped = true; }
  function startScenario(id) { stop(); cur = id; step = 0; selected = null; userStopped = false; if (inView) play(); else render(); }
  function onPlay() {
    if (timer) { takeOver(); render(); return; }
    userStopped = false;
    // replaying after the last step of the last walkthrough starts over from the first
    const sc = cur && S.find((s) => s.id === cur);
    if (sc && step === sc.steps.length - 1 && cur === S[S.length - 1].id) { cur = S[0].id; step = 0; }
    play();
  }

  /* ---------- panel ---------- */
  const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  function describeWorker(e) {
    const r = REGIONS.find((x) => x.id === e.getAttribute('data-region'));
    const t = e.getAttribute('data-tenant');
    const f = e.getAttribute('data-show');
    return { k: 'Worker node', t: TEN[t] + ' · ' + PROVNAME[r.id], b: 'A worker in ' + r.title + ', ' + e.getAttribute('data-zone') + '. It carries the ' + TEN[t] + ' cloudspace label and taint, so only that tenant’s pods schedule here.' + (f === 'new' ? ' Launched by Node Manager during scale-out.' : '') + (f === 'fo' ? ' Launched by Node Manager to replace capacity lost in eu-west-2.' : '') };
  }
  function showPanel(id) {
    let d = D[id];
    const e = id && byId(id);
    if (!d && e) {
      if (e.classList.contains('worker')) d = describeWorker(e);
      else if (e.hasAttribute('data-cp')) d = { k: 'Control-plane node', t: 'cp · etcd · ' + e.getAttribute('data-zone'), b: 'One of three control-plane nodes in this region’s host cluster, one per availability zone. Losing one zone leaves two of three etcd members, so the region stays writable.' };
      else if (e.hasAttribute('data-link')) d = describeWorker(byId(e.getAttribute('data-link')));
      else if (/^e-k/.test(id)) d = { k: 'Connection', t: 'reconciles', b: 'Each controller watches its custom resource kind and drives the real world toward the declared spec.' };
      else if (e.classList.contains('edge')) { const l = e.querySelector('text'); d = { k: 'Connection', t: l ? l.textContent : 'Connection', b: 'Select the boxes at either end for detail.' }; }
    }
    d = d || DEFAULT;
    let h = '<p class="kind">' + esc(d.k) + '</p><h2>' + esc(d.t) + '</h2><p>' + esc(d.b) + '</p>';
    if (d.f) h += '<ul>' + d.f.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul>';
    if (!id) h += '<p class="hint">Example tenant names and regions are illustrative.</p>';
    panel.innerHTML = h;
  }

  /* ---------- wiring ---------- */
  const scnButtons = S.map((s) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'scn'; b.dataset.s = s.id; b.textContent = s.name; b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => startScenario(s.id));
    row.appendChild(b);
    return b;
  });
  const onPrev = () => { takeOver(); if (cur && step > 0) { step--; } render(); };
  const onNext = () => { takeOver(); const sc = cur && S.find((s) => s.id === cur); if (sc && step < sc.steps.length - 1) { step++; } render(); };
  const onClear = () => { takeOver(); cur = null; selected = null; render(); showPanel(null); };
  function pick(target) {
    const g = target.closest('[data-id]'); if (!g) return;
    const id = g.getAttribute('data-id');
    takeOver();
    showPanel(id);
    if (!cur) selected = (selected === id) ? null : id;
    render();
  }
  const onSvgClick = (ev) => pick(ev.target);
  const onSvgKey = (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); pick(ev.target); } };
  const onDocKey = (ev) => {
    if (!cur || ev.target.closest('input,textarea')) return;
    if (ev.key === 'ArrowRight') onNext();
    if (ev.key === 'ArrowLeft') onPrev();
  };
  prevBtn.addEventListener('click', onPrev);
  nextBtn.addEventListener('click', onNext);
  playBtn.addEventListener('click', onPlay);
  clearBtn.addEventListener('click', onClear);
  svg.addEventListener('click', onSvgClick);
  svg.addEventListener('keydown', onSvgKey);
  document.addEventListener('keydown', onDocKey);
  showPanel(null);
  render();

  // Reduced-motion readers start playback themselves.
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const io = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    if (!inView) { if (timer) { stop(); render(); } return; }
    if (userStopped || timer || (reduced && !cur)) return;
    play();
  }, { threshold: 0.15 });
  io.observe(svg);

  return () => {
    stop();
    io.disconnect();
    prevBtn.removeEventListener('click', onPrev);
    nextBtn.removeEventListener('click', onNext);
    playBtn.removeEventListener('click', onPlay);
    clearBtn.removeEventListener('click', onClear);
    svg.removeEventListener('click', onSvgClick);
    svg.removeEventListener('keydown', onSvgKey);
    document.removeEventListener('keydown', onDocKey);
    scnButtons.forEach((b) => b.remove());
    [gBack, gEdge, gFront].forEach((g) => g.replaceChildren());
    svg.classList.remove('focus');
    panel.replaceChildren();
  };
}

export default function PlatformArchitectureDiagram() {
  const ref = useRef(null);
  useEffect(() => mount(ref.current), []);

  return (
    <div className="ko-arch" ref={ref}>
      <section className="pa-controls" aria-label="Walkthroughs">
        <div className="pa-row pa-scnRow"><span className="pa-label">Walk through</span></div>
        <div className="pa-row pa-step-row">
          <div className="pa-stepbtns">
            <button type="button" className="pa-sb nav pa-prev" aria-label="Previous step">◀</button>
            <button type="button" className="pa-sb play pa-play" aria-label="Play all walkthroughs">Play all</button>
            <button type="button" className="pa-sb nav pa-next" aria-label="Next step">▶</button>
          </div>
          <span className="pa-counter">—</span>
          <p className="pa-caption idle">{IDLE_CAPTION}</p>
          <button type="button" className="pa-clear">Clear</button>
        </div>
      </section>

      <div className="pa-main">
        <figure>
          <div className="pa-scroll">
            <svg className="pa-svg" viewBox="0 0 1200 1080" role="img" aria-label="TCR layers: tenants use the One-Touch Launchpad, which reaches a global platform API; an internal, federated control plane of custom resources, controllers, regional host clusters and provider adapters; tenant cloudspaces containing environments as vclusters, a node pool and cloud resources; and the cloud substrate of four providers, each region split into availability zones with control-plane and worker nodes.">
              <defs>
                <marker id={AH} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" className="ah" /></marker>
                <marker id={AH_ON} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" className="ah-on" /></marker>
              </defs>
              <g className="pa-gBack" />
              <g className="pa-gEdge" />
              <g className="pa-gFront" />
            </svg>
          </div>
          <figcaption>
            <span className="lg"><i className="sw t1" />mpayer-credits</span>
            <span className="lg"><i className="sw t2" />globex-ml</span>
            <span className="lg"><i className="sw t3" />initech-web</span>
            <span className="lg"><i className="sw cp" />control-plane node (etcd)</span>
            <span className="lg"><i className="ln" />calls / reconciles</span>
            <span className="lg"><i className="ln dash" />reads data</span>
            <span className="lg"><i className="ln flow" />active path</span>
          </figcaption>
        </figure>

        <aside className="pa-panel" aria-live="polite" />
      </div>

      <section className="rules" aria-label="Design rules">
        <div className="rule"><h3>Zones first</h3><p>Every regional host cluster runs three control-plane nodes, one per availability zone, so etcd keeps quorum through an AZ loss. NodePools require <code>minZones: 3</code>.</p></div>
        <div className="rule"><h3>Regions second</h3><p>Three regional host clusters share replicated control-plane state behind one global endpoint. Any two keep the API writable. Regions can sit on one provider or several.</p></div>
        <div className="rule"><h3>Kubernetes stays inside</h3><p>Tenants use the Launchpad. TCR generates the CRDs internally and adapters hold every provider detail, so moving a database from AWS to Azure is one dropdown change.</p></div>
        <div className="rule"><h3>One cloudspace, one bill</h3><p>Namespace, RBAC, quota, NodePool, vclusters and cloud resources all carry the cloudspace ID, which is what metering groups by.</p></div>
      </section>
    </div>
  );
}
