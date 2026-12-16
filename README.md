# Tantilium CloudRunner docs

The documentation site for [Tantilium CloudRunner](https://github.com/tantiliumlabs/cloudrunner), published at <https://docs.tantilium.cloud>. It's built with [Docusaurus](https://docusaurus.io).

## Run it locally

```bash
npm ci
npm start          # http://localhost:3000, reloads on change
npm run build      # production build into build/
```

## Layout

| Path | Contents |
| --- | --- |
| `docs/` | The pages, in Markdown and MDX. The order of the sidebar is in `sidebars.js`. |
| `src/components/` | React components used in pages, such as the architecture diagrams. |
| `src/pages/` | Pages outside the docs, such as the status page. |
| `static/` | Images and other files served as they are. |

## Contributing

Pull requests are welcome. See [Contributing](docs/contributing.md) for how to preview changes and sign off commits (DCO).

## Licence

Apache License 2.0. See [LICENSE](LICENSE).
