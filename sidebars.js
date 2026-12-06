const sidebars = {
  tutorialSidebar: [
    'getting-started',

    {
      type: 'category',
      label: 'Overview',
      collapsed: false,
      items: [
        'concepts/overview',
        'concepts/architecture',
        'concepts/components',
      ],
    },

    {
      type: 'category',
      label: 'Platform',
      items: [
        'platform/system-architecture',
        'platform/overview',
        'platform/dashboard',
        'platform/clusters',
        'platform/pipelines',
        'platform/workflows',
        'platform/data-pipelines',
        'platform/ml-pipelines',
        'platform/analytics',
        'platform/incidents',
        'platform/ai-agents',
        'platform/app-creation-flow',
        'platform/multi-tenancy',
        'platform/cloudspaces',
      ],
    },

    {
      type: 'category',
      label: 'Core Services',
      items: [
        'services/overview',
        'services/k8s-monitor',
        'services/kubeopera-api',
        'services/app-controller',
        'services/build-service',
        'services/auth-service',
        'services/security',
        'services/cicd-gateway',
        'services/workflow-manager',
        'services/anomaly-detector',
        'services/predictive-scaler',
        'services/incident-manager',
        'services/nodes-manager',
        'services/app-lifecycle',
        'services/app-advisor-srv',
        'services/advisor-controller',
        {
          type: 'category',
          label: 'Observability Services',
          items: [
            'services/log-gateway',
            'services/slo-manager',
            'services/apm-gateway',
            'services/tracing-gateway',
            'services/rca-engine',
          ],
        },
        'services/kubeopera-ai',
        'services/k8s-optimizer',
        'services/cache-service',
        'services/tenant-controller',
        'services/host-cluster-controller',
        'services/cluster-provisioner',
        'services/gitops-scaffolder',
      ],
    },

    {
      type: 'category',
      label: 'AI Agents', 
      items: [
        'agentic-ai/overview',
        'agentic-ai/pipeline',
        'agentic-ai/observability-agent',
        'agentic-ai/analysis-agent',
        'agentic-ai/action-agent',
        'agentic-ai/feedback-agent',
        'agentic-ai/recommendation-agent',
        'agentic-ai/agent-runtime',
      ],
    },

    {
      type: 'category',
      label: 'Tutorials',
      items: [
        'tutorials/installation',
        'tutorials/first-dashboard',
        'tutorials/basic-operations',
        'tutorials/ai-investigation',
        'tutorials/customer-onboarding',
      ],
    },

    {
      type: 'category',
      label: 'Guides',
      items: [
        'guides/setup',
        'guides/configuration',
        'guides/monitoring',
        'guides/slos-and-apm',
        'guides/security',
        'guides/advanced-config',
        'guides/advanced-monitoring',
        'guides/advanced-dashboards',
        'guides/advanced-operations',
        'guides/troubleshooting',
      ],
    },

    {
      type: 'category',
      label: 'API Reference',
      items: [
        'api/overview',
        'api/rest-api',
        'api/webhooks',
      ],
    },

    'contributing',
  ],
};

export default sidebars;
