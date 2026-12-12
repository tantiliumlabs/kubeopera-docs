import React from 'react';
import data from '@site/src/data/agents.json';

// The agents, from src/data/agents.json: an export of each agent's
// agent.yaml, the same entries the Agent Registry holds. Regenerate it
// rather than editing it (see src/data/README.md).

const SCOPE = {
  'tenant,platform': 'Tenants and platform staff',
  platform: 'Platform staff',
  tenant: 'Tenants',
};

function scopeText(scope) {
  return SCOPE[[...scope].sort().reverse().join(',')] ?? scope.join(', ');
}

function order(a, b) {
  const rank = (x) => (x.interface === 'run' ? 0 : 2) + (x.autonomy === 'observe' ? 1 : 0);
  return rank(a) - rank(b) || a.name.localeCompare(b.name);
}

export const agents = [...data.agents].sort(order);

/** Agent, purpose, who can use it, and whether it proposes changes. */
export function AgentOverviewTable() {
  return (
    <table>
      <thead>
        <tr>
          <th>Agent</th>
          <th>Purpose</th>
          <th>Used by</th>
          <th>Proposes changes</th>
        </tr>
      </thead>
      <tbody>
        {agents.map((a) => (
          <tr key={a.id}>
            <td>
              <strong>{a.name}</strong>
            </td>
            <td>{a.purpose}</td>
            <td>{scopeText(a.scope)}</td>
            <td>{a.autonomy === 'observe' ? 'No' : 'Yes'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Each agent's ID, version, model tier, limits, autonomy and tools. */
export function AgentDefinitionTable() {
  return (
    <table>
      <thead>
        <tr>
          <th>ID</th>
          <th>Version</th>
          <th>Model tier</th>
          <th>Max iterations</th>
          <th>Autonomy</th>
          <th>Runs in</th>
          <th>Tools (changes in bold)</th>
        </tr>
      </thead>
      <tbody>
        {agents.map((a) => (
          <tr key={a.id}>
            <td>
              <code>{a.id}</code>
            </td>
            <td>{a.version}</td>
            <td>{a.model.tier}</td>
            <td>{a.limits.max_iterations}</td>
            <td>{a.autonomy}</td>
            <td>{a.runtime === 'agent-core' ? `Agent Core (${a.interface})` : 'Web app (chat)'}</td>
            <td>
              {a.tools.map((t, i) => (
                <React.Fragment key={t.name}>
                  {i > 0 && ', '}
                  {t.access === 'read' ? <code>{t.name}</code> : <strong><code>{t.name}</code></strong>}
                </React.Fragment>
              ))}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
