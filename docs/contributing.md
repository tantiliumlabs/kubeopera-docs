---
sidebar_position: 100
description: How to contribute to Tantilium CloudRunner and to these docs, where the code, images and Helm chart are published, and how releases work.
---

# Contributing

Tantilium CloudRunner (TCR) is open source under the [Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0). Contributions to the code and to these docs are welcome.

## Where things live

| What | Where |
| --- | --- |
| Source code (services, controllers, agents) | [github.com/tantiliumlabs/cloudrunner](https://github.com/tantiliumlabs/cloudrunner) |
| Container images | `ghcr.io/tantiliumlabs/cloudrunner/<name>`, for linux/amd64 and linux/arm64 |
| Helm chart | `oci://ghcr.io/tantiliumlabs/cloudrunner/charts/cloudrunner` |
| These docs | [github.com/tantiliumlabs/kubeopera-docs](https://github.com/tantiliumlabs/kubeopera-docs) |

Every release publishes images and the chart at the same version (`X.Y.Z`). Every commit to `main` also publishes images tagged `edge`. Release images are signed with [cosign](https://github.com/sigstore/cosign) and come with an SBOM and provenance.

## Contribute code

The repository's [CONTRIBUTING.md](https://github.com/tantiliumlabs/cloudrunner/blob/main/CONTRIBUTING.md) is the full guide. In short:

1. **Open an issue first** for anything larger than a small fix, so a maintainer can confirm the approach.
2. **Fork and branch** from `main`. Keep each pull request to one logical change.
3. **Sign off every commit** (`git commit -s`). The project uses the [Developer Certificate of Origin](https://developercertificate.org/), not a CLA.
4. **Write [Conventional Commits](https://www.conventionalcommits.org/)** with the module as the scope, for example `fix(tenant-controller): …`. The changelog is generated from them.
5. **Add tests**, and update the docs if behaviour, configuration or an API changes.

Each directory under `services/`, `controllers/`, `agents/` and `tools/` is its own Go module:

```bash
cd services/slo-manager
go build ./... && go vet ./... && go test -race ./...
```

To run your change on a local cluster, build the images and install the chart with:

```bash
hack/quickstart.sh --build
```

Services follow a hexagonal (ports and adapters) layout: `internal/domain` and `internal/ports` have no infrastructure imports, and anything that talks to an external system sits behind a port.

## Contribute to the docs

Every page has an **Edit this page** link that opens it on GitHub. To preview changes locally:

```bash
git clone https://github.com/tantiliumlabs/kubeopera-docs
cd kubeopera-docs
npm ci
npm start        # http://localhost:3000
```

Run `npm run build` before opening a pull request; it fails on broken pages.

Dashboard screens are in `static/img/screens`, with their sizes in `src/data/screens.json`. Add one to any page with `<Screenshot name="nodes" alt="The node list" />`. Screens show demo data: never use one taken from a real environment.

These docs describe how TCR is designed to work. Where a feature isn't built yet, the page says so.

## Report a security issue

Don't open a public issue. Report it privately through **Security → Report a vulnerability** on the [cloudrunner repository](https://github.com/tantiliumlabs/cloudrunner/security). The repository's `SECURITY.md` explains what to include and how quickly you'll hear back.

## Get help

- **Questions and ideas:** [GitHub Discussions](https://github.com/tantiliumlabs/cloudrunner/discussions)
- **Bugs and feature requests:** [GitHub Issues](https://github.com/tantiliumlabs/cloudrunner/issues)
