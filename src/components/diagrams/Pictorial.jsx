import React from 'react';
import styles from './Pictorial.module.css';

/*
 * Pictorial replacements for text-drawn diagrams. Tree-shaped ones (MenuMap,
 * TreeMap, EntityModel) take the same indented ├──/└── text the docs used to
 * show, so pages stay easy to edit; StepFlow and LoopDiagram take data.
 */

const cx = (...names) => names.filter(Boolean).join(' ');
const tone = (i) => styles['c' + (i % 6)];

/* ---------- tree text parser ---------- */

// "label   note" (2+ spaces) or "label ← note" → { label, note }
function splitNote(text) {
  const arrow = text.split(/\s*←\s*/);
  if (arrow.length > 1) return { label: arrow[0].trim(), note: arrow.slice(1).join(' ').trim() };
  const m = text.match(/^(.*?\S)\s{2,}(\S.*)$/);
  return m ? { label: m[1], note: m[2] } : { label: text.trim(), note: '' };
}

/**
 * Parses indented tree text into [{ label, note, children }].
 * Depth comes from the column of each ├── / └── marker, so any indent works.
 * A line with no marker that's indented deeper than the previous node
 * continues that node's label.
 */
export function parseTree(source) {
  const roots = [];
  const stack = []; // [{ col, node }]
  let last = null;
  let lastCol = -1;
  source.replace(/^\n+|\s+$/g, '').split('\n').forEach((raw) => {
    if (!raw.trim()) { stack.length = 0; last = null; return; }
    const m = raw.match(/[├└]──\s?/);
    if (!m) {
      const indent = raw.match(/^\s*/)[0].length;
      if (last && indent > lastCol) { last.label += ' ' + raw.trim(); return; }
      const node = { ...splitNote(raw.trim()), children: [] };
      roots.push(node);
      stack.length = 0;
      stack.push({ col: -1, node });
      last = node; lastCol = indent;
      return;
    }
    const col = m.index;
    while (stack.length > 1 && stack[stack.length - 1].col >= col) stack.pop();
    const node = { ...splitNote(raw.slice(col + m[0].length)), children: [] };
    stack[stack.length - 1].node.children.push(node);
    stack.push({ col, node });
    last = node; lastCol = col;
  });
  return roots;
}

function Header({ title, subtitle }) {
  if (!title && !subtitle) return null;
  return (
    <div className={styles.header}>
      {title && <p className={styles.title}>{title}</p>}
      {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
    </div>
  );
}

function DownArrow() {
  return (
    <div className={styles.arrow} aria-hidden="true">
      <svg viewBox="0 0 16 22" className={styles.arrowSvg}>
        <line x1="8" y1="0" x2="8" y2="13" stroke="currentColor" strokeWidth="2" />
        <polygon points="2,11 8,22 14,11" fill="currentColor" />
      </svg>
    </div>
  );
}

/* ---------- MenuMap: a navigation tree as section cards ---------- */

export function MenuMap({ source, title, subtitle }) {
  const sections = parseTree(source);
  return (
    <div className={styles.root}>
      <Header title={title} subtitle={subtitle} />
      <div className={styles.menuGrid}>
        {sections.map((s, i) => (
          <section key={i} className={cx(styles.menuCard, tone(i), !s.children.length && styles.menuCardSingle)}>
            <div className={styles.menuHead}>
              <span className={styles.menuNum} aria-hidden="true">{i + 1}</span>
              {s.label}
              {s.note && <span className={styles.note}>{s.note}</span>}
            </div>
            {s.children.length > 0 && (
              <ul className={styles.menuItems}>
                {s.children.map((c, j) => (
                  <li key={j} className={styles.menuItem}>
                    {c.label}
                    {c.note && <span className={styles.note}>{c.note}</span>}
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}

/* ---------- TreeMap: folders / namespaces as nested boxes ---------- */

function TreeNode({ node, i }) {
  if (!node.children.length) {
    return (
      <div className={cx(styles.treeLeaf, tone(i))}>
        <span className={styles.treeLabel}>{node.label}</span>
        {node.note && <span className={styles.leafNote}>{node.note}</span>}
      </div>
    );
  }
  return (
    <div className={cx(styles.treeBox, tone(i), node.children.length > 4 && styles.treeWide)}>
      <div className={styles.treeHead}>
        <span className={styles.treeLabel}>{node.label}</span>
        {node.note && <span className={styles.note}>{node.note}</span>}
      </div>
      <div className={styles.treeKids}>
        {node.children.map((c, j) => <TreeNode key={j} node={c} i={i + j + 1} />)}
      </div>
    </div>
  );
}

export function TreeMap({ source, title, subtitle }) {
  return (
    <div className={styles.root}>
      <Header title={title} subtitle={subtitle} />
      {parseTree(source).map((n, i) => <TreeNode key={i} node={n} i={i} />)}
    </div>
  );
}

/* ---------- EntityModel: domain models as record cards ---------- */

// One field line: "a, b, c" | "name: x | y | z" | "name: [a, b]" | "name: []{ … }"
function FieldRow({ text, note }) {
  const typed = text.match(/^([\w?\[\]]+):\s*(.+)$/);
  if (typed) {
    const [, name, type] = typed;
    const list = type.match(/^\[(.*)\]$/);
    const values = type.includes('|') && !type.includes('{') ? type.split('|').map((v) => v.trim())
      : list ? list[1].split(',').map((v) => v.trim()) : null;
    return (
      <div className={styles.row}>
        <span className={styles.fieldName}>{name}:</span>
        {values ? values.map((v, k) => <span key={k} className={styles.pill}>{v}</span>)
          : <span className={styles.typeText}>{type}</span>}
        {note && <span className={styles.rowNote}>{note}</span>}
      </div>
    );
  }
  return (
    <div className={styles.row}>
      {text.split(/,\s*/).filter(Boolean).map((f, k) => (
        <span key={k} className={styles.field}>{f}{k < text.split(/,\s*/).filter(Boolean).length - 1 ? ',' : ''}</span>
      ))}
      {note && <span className={styles.rowNote}>{note}</span>}
    </div>
  );
}

function Entity({ node, i, nested }) {
  // "Runbook → steps: …" one-liners (however much space comes before the arrow)
  const full = node.note && node.note.startsWith('→') ? node.label + ' ' + node.note : node.label;
  const [name, inline] = full.split(/\s*→\s*/);
  const body = (
    <div className={cx(styles.entity, tone(i))}>
      <div className={styles.entityHead}>{name}</div>
      <div className={styles.entityRows}>
        {inline && <FieldRow text={inline} />}
        {node.children.map((c, j) =>
          c.children.length ? (
            <div key={j} className={styles.row}>
              <div className={styles.nested}>
                <Entity node={{ ...c, label: c.label + (c.note ? '  ' + c.note : '') }} i={i} nested />
              </div>
            </div>
          ) : (
            <FieldRow key={j} text={c.label} note={c.note} />
          ),
        )}
      </div>
    </div>
  );
  return body;
}

export function EntityModel({ source, title, subtitle }) {
  return (
    <div className={styles.root}>
      <Header title={title} subtitle={subtitle} />
      <div className={styles.entities}>
        {parseTree(source).map((n, i) => <Entity key={i} node={n} i={i} />)}
      </div>
    </div>
  );
}

/* ---------- StepFlow: numbered steps with arrows ---------- */
/*
 * sections: [{ heading?, trigger?, steps: [{ title, detail?, items?[], chain?[] (a sequence),
 *   tags?[] (unordered, optional tagSep such as "or"),
 *   fan?[{ name, detail }], code? }], poll? }]
 */

function Step({ step, n, i }) {
  return (
    <div className={cx(styles.step, tone(i))}>
      <span className={styles.stepNum} aria-hidden="true">{n}</span>
      <div className={styles.stepBody}>
        <div className={styles.stepTitle}>{step.title}</div>
        {step.detail && <div className={styles.stepDetail}>{step.detail}</div>}
        {step.chain && (
          <div className={styles.chain}>
            {step.chain.map((c, k) => (
              <React.Fragment key={k}>
                {k > 0 && <span className={styles.chainArrow} aria-hidden="true">→</span>}
                <span className={styles.chip}>{c}</span>
              </React.Fragment>
            ))}
          </div>
        )}
        {step.tags && (
          <div className={styles.chain}>
            {step.tags.map((c, k) => (
              <React.Fragment key={k}>
                {k > 0 && step.tagSep && <span className={styles.tagSep}>{step.tagSep}</span>}
                <span className={styles.chip}>{c}</span>
              </React.Fragment>
            ))}
          </div>
        )}
        {step.fan && (
          <div className={styles.fan}>
            {step.fan.map((f, k) => (
              <div key={k} className={cx(styles.fanItem, tone(i + k + 1))}>
                <span className={styles.fanName}>{f.name}</span>
                {f.detail && <span className={styles.fanDetail}>{f.detail}</span>}
              </div>
            ))}
          </div>
        )}
        {step.items && (
          <ul className={styles.stepList}>
            {step.items.map((it, k) => <li key={k}>{it}</li>)}
          </ul>
        )}
        {step.code && <pre className={styles.stepCode}>{step.code}</pre>}
      </div>
    </div>
  );
}

export function StepFlow({ sections, title, subtitle }) {
  let tonal = 0;
  return (
    <div className={styles.root}>
      <Header title={title} subtitle={subtitle} />
      {sections.map((sec, si) => (
        <div key={si} className={styles.flowSection}>
          {sec.heading && <p className={styles.flowHeading}>{sec.heading}</p>}
          <div className={styles.flow}>
            {sec.trigger && (<><span className={styles.trigger}>{sec.trigger}</span><DownArrow /></>)}
            {sec.steps.map((st, k) => (
              <React.Fragment key={k}>
                {k > 0 && <DownArrow />}
                <Step step={st} n={k + 1} i={tonal++} />
              </React.Fragment>
            ))}
            {sec.poll && (
              <div className={styles.poll}>
                <svg viewBox="0 0 16 22" aria-hidden="true">
                  <line x1="8" y1="0" x2="8" y2="13" stroke="currentColor" strokeWidth="2" />
                  <polygon points="2,11 8,22 14,11" fill="currentColor" />
                </svg>
                {sec.poll}
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ---------- LoopDiagram: a repeating cycle ---------- */

export function LoopDiagram({ nodes, back, title, subtitle }) {
  return (
    <div className={styles.root}>
      <Header title={title} subtitle={subtitle} />
      <div className={styles.loop}>
        <div className={styles.loopRow}>
          {nodes.map((n, k) => (
            <React.Fragment key={k}>
              {k > 0 && (
                <div className={styles.loopArrow} aria-hidden="true">
                  <svg viewBox="0 0 16 22"><line x1="8" y1="0" x2="8" y2="13" stroke="currentColor" strokeWidth="2" /><polygon points="2,11 8,22 14,11" fill="currentColor" /></svg>
                </div>
              )}
              <div className={cx(styles.loopNode, tone(k * 2))}>
                <div className={styles.loopLabel}>{n.label}</div>
                {n.sub && <div className={styles.loopSub}>{n.sub}</div>}
              </div>
            </React.Fragment>
          ))}
        </div>
        <div className={styles.loopBack} aria-hidden="true" />
        {back && <span className={styles.loopBackLabel}>↺ {back}</span>}
      </div>
    </div>
  );
}
