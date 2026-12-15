# Data

`agents.json` is an export of every agent's definition
(`agent-runtime/agents/<id>/agent.yaml` in the platform's source), the same
entries the Agent Registry holds. The agent tables in the docs are built
from it. Don't edit it by hand: regenerate it when an agent changes.

```bash
go -C agent-runtime run ./cmd/agentcards > src/data/agents.json
```

`screens.json` holds the width and height of each image in
`static/img/screens`, so pages don't jump while the images load. Add an entry
when you add a screen; the build fails if a page uses one that isn't listed.
