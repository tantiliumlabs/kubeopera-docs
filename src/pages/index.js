import React from 'react';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import useBaseUrl from '@docusaurus/useBaseUrl';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import styles from './index.module.css';

function HomeHero() {
  const {siteConfig} = useDocusaurusContext();
  const heroImageUrl = useBaseUrl('/img/developer-self-service.png');

  return (
    <header className={styles.hero}>
      <div className="container">
        <div className={styles.heroGrid}>
          <div className={styles.heroLeft}>
            <h1 className={styles.heroTitle}>{siteConfig.title} Documentation</h1>
            <p className={styles.heroSubtitle}>
              {siteConfig.tagline}
            </p>
          </div>
          <div className={styles.heroRight}>
            <div className={styles.heroArtFrame}>
              <img
                src={heroImageUrl}
                alt="Tantilium CloudRunner developer self-service platform"
                className={styles.heroArt}
              />
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}

function CardSection({title, subtitle, items}) {
  return (
    <section className={styles.section}>
      <div className="container">
        <div className={styles.sectionHeader}>
          <div>
            <h2 className={styles.sectionTitle}>{title}</h2>
            {subtitle ? <div className={styles.sectionSubtitle}>{subtitle}</div> : null}
          </div>
        </div>
        <div className={styles.cardGrid}>
          {items.map((item) => (
            <Link key={item.to} className={styles.card} to={item.to}>
              <div className={styles.cardKicker}>{item.kicker}</div>
              <div className={styles.cardTitle}>{item.label}</div>
              <div className={styles.cardDescription}>{item.description}</div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

export default function Home() {
  return (
    <Layout
      title="Home"
      wrapperClassName="ko-home"
      description="Tantilium CloudRunner - AI-Native Infrastructure Intelligence Platform">
      <HomeHero />
      <main>
        <CardSection
          title="Featured resources"
          subtitle="Dive into our top picks"
          items={[
            {
              kicker: 'USER GUIDE',
              label: 'Getting started',
              description: 'Install, configure, and take the first steps with Tantilium CloudRunner.',
              to: '/docs',
            },
            {
              kicker: 'USER GUIDE',
              label: 'Core concepts',
              description: 'Learn the building blocks: architecture, components, and concepts.',
              to: '/docs/concepts/overview',
            },
            {
              kicker: 'USER GUIDE',
              label: 'Monitoring',
              description: 'Connect telemetry and monitor resources in real time.',
              to: '/docs/guides/monitoring',
            },
            {
              kicker: 'DEVELOPER',
              label: 'REST API',
              description: 'Integrate with Tantilium CloudRunner using the REST API reference.',
              to: '/docs/api/rest-api',
            },
          ]}
        />
      </main>
    </Layout>
  );
}
