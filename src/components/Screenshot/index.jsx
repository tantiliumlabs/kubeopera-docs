import React from 'react';
import useBaseUrl from '@docusaurus/useBaseUrl';
import sizes from '@site/src/data/screens.json';
import styles from './styles.module.css';

// A dashboard screen from static/img/screens. Select it to open it full size.
// Available in every page without an import: see src/theme/MDXComponents.js.
export default function Screenshot({name, alt, children}) {
  const src = useBaseUrl(`/img/screens/${name}.webp`);
  const size = sizes[name];
  if (!size) throw new Error(`Screenshot: "${name}" is not in src/data/screens.json`);
  return (
    <figure className={styles.figure}>
      <a href={src} target="_blank" rel="noopener noreferrer" aria-label={`${alt} (open full size)`}>
        <img src={src} alt={alt} width={size[0]} height={size[1]} loading="lazy" decoding="async" />
      </a>
      <figcaption>{children || alt}</figcaption>
    </figure>
  );
}
