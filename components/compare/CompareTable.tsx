import type { CSSProperties } from 'react';
import Link from 'next/link';

import { imgProps } from '../../lib/image';
import {
  COMPARE_GROUP_LABELS,
  type CompareCell,
  type CompareGroup,
  type CompareModel,
  type CompareVariant,
} from '../../lib/compare/types';
import styles from './compare.module.css';

/*
 * The verified-only comparison table, shared by the venue-page widget
 * and the standalone /compare page. Server Component: everything is
 * in the initial HTML for search engines and AI crawlers.
 *
 * Blank is intentional: a cell with no verified value renders
 * nothing -- never "No", "N/A" or "0". A verified yes renders a small
 * check (optionally with a short factual detail, e.g. "Up to 350
 * cars"); there is no "cross" state at all.
 */

const MORE = /^\+\d+ more$/;

function PinIcon() {
  return (
    <svg
      className={styles.icon}
      viewBox="0 0 24 24"
      width="14"
      height="14"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12Zm0-9.2a2.8 2.8 0 1 1 0-5.6 2.8 2.8 0 0 1 0 5.6Z"
        fill="currentColor"
      />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      className={styles.checkIcon}
      viewBox="0 0 20 20"
      width="18"
      height="18"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="10" cy="10" r="10" fill="currentColor" opacity="0.14" />
      <path
        d="m5.8 10.4 2.7 2.7 5.7-5.9"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function Cell({
  value,
  variant,
}: {
  value: CompareCell;
  variant: CompareVariant;
}) {
  if (value === null) {
    /* Missing is never a negative: checks/chips are verified features that have
       not been verified yet; stats and text come from the venue's own record. */
    const verifiedKind = variant === 'check' || variant === 'chips';
    return (
      <span
        className={styles.missing}
        data-kind={verifiedKind ? 'unverified' : 'unpublished'}
      >
        {verifiedKind ? 'Not yet verified' : 'Not published by the venue'}
      </span>
    );
  }

  if (variant === 'check') {
    /* `true` = verified available; a string = verified, with a short detail. */
    return (
      <span className={styles.check}>
        <CheckIcon />
        {typeof value === 'string' ? (
          <span className={styles.checkDetail}>{value}</span>
        ) : (
          <span className={styles.srOnly}>Available</span>
        )}
      </span>
    );
  }

  if (value === true) return null;

  if (Array.isArray(value)) {
    if (variant === 'chips') {
      return (
        <ul className={styles.chips}>
          {value.map((item) => (
            <li
              key={item}
              className={MORE.test(item) ? styles.chipMore : styles.chip}
            >
              {item}
            </li>
          ))}
        </ul>
      );
    }

    return (
      <ul className={styles.lines}>
        {value.map((item) => {
          const [name, meta] = item.split(' · ');

          return (
            <li key={item}>
              <span className={MORE.test(item) ? styles.more : styles.lineName}>
                {name}
              </span>
              {meta && <span className={styles.lineMeta}>{meta}</span>}
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <span className={variant === 'stat' ? styles.stat : styles.text}>
      {value}
    </span>
  );
}

/* Column width class: how much horizontal room a feature's values need. */
type ColSize = 'check' | 'stat' | 'text' | 'rich';

function colSize(variant: CompareVariant): ColSize {
  if (variant === 'chips' || variant === 'lines') return 'rich';
  return variant;
}

export function CompareTable({
  model,
  removeHref,
}: {
  model: CompareModel;
  /* /compare page: returns the URL without this venue (renders an "x"). */
  removeHref?: (venueId: string) => string;
}) {
  const { venues, rows } = model;
  const [current, ...others] = venues;

  /*
   * Orientation: ONE ROW PER VENUE, ONE COLUMN PER FEATURE. The data model
   * is unchanged (`rows[i].cells[j]` is feature i for venue j); this view
   * simply reads it transposed. Features are already ordered by group, so
   * consecutive columns that share a group get one spanning group heading.
   */
  const groups: { group: CompareGroup; count: number }[] = [];
  rows.forEach((row) => {
    const last = groups[groups.length - 1];
    if (last && last.group === row.group) last.count += 1;
    else groups.push({ group: row.group, count: 1 });
  });

  /* First column of each group gets a stronger divider. */
  const groupStart = new Set<number>();
  {
    let at = 0;
    groups.forEach((g) => {
      groupStart.add(at);
      at += g.count;
    });
  }

  /* Per-size column counts drive the table's minimum width in CSS. */
  const counts: Record<ColSize, number> = { check: 0, stat: 0, text: 0, rich: 0 };
  rows.forEach((row) => {
    counts[colSize(row.variant)] += 1;
  });

  const tableVars = {
    '--n-check': counts.check,
    '--n-stat': counts.stat,
    '--n-text': counts.text,
    '--n-rich': counts.rich,
  } as CSSProperties;

  return (
    <div className={styles.tableRoot}>
      <div className={styles.card}>
        <p className={styles.hint} aria-hidden="true">
          Swipe sideways to see more features →
        </p>

        <div
          className={styles.scroller}
          role="region"
          aria-label="Venue comparison table. Venues are rows and features are columns. Scroll sideways to see more features."
          tabIndex={0}
        >
          <table className={styles.table} style={tableVars}>
            <caption className={styles.srOnly}>
              {current.name} compared with {others.length} similar{' '}
              {others.length === 1 ? 'venue' : 'venues'}. Each row is a venue
              and each column is a feature.
            </caption>

            <colgroup>
              <col className={styles.colVenue} />
              {rows.map((row) => (
                <col
                  key={row.key}
                  className={styles.col}
                  data-size={colSize(row.variant)}
                />
              ))}
            </colgroup>

            <thead>
              <tr>
                <th
                  scope="col"
                  rowSpan={2}
                  className={styles.corner}
                >
                  <span className={styles.cornerTitle}>Venue</span>
                  <span className={styles.cornerSub}>
                    {venues.length} venues, side by side
                  </span>
                </th>

                {groups.map((g, index) => (
                  <th
                    key={`${g.group}-${index}`}
                    scope="colgroup"
                    colSpan={g.count}
                    className={styles.groupHead}
                  >
                    <span className={styles.groupLabel}>
                      {COMPARE_GROUP_LABELS[g.group]}
                    </span>
                  </th>
                ))}
              </tr>

              <tr>
                {rows.map((row, index) => (
                  <th
                    key={row.key}
                    scope="col"
                    className={styles.featureHead}
                    data-start={groupStart.has(index) || undefined}
                  >
                    {row.label}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {venues.map((venue, venueIndex) => (
                <tr key={venue.id} data-current={venue.isCurrent}>
                  <th scope="row" className={styles.venueCell}>
                    <div className={styles.media}>
                      {venue.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          {...imgProps(venue.image, venue.name, {
                            width: 480,
                            height: 300,
                            sizes: '(max-width: 700px) 150px, 280px',
                          })}
                          className={styles.image}
                        />
                      ) : null}

                      {venue.isCurrent && (
                        <span className={styles.badge}>This venue</span>
                      )}

                      {removeHref && (
                        <Link
                          href={removeHref(venue.id)}
                          scroll={false}
                          className={styles.removeBtn}
                          aria-label={`Remove ${venue.name} from comparison`}
                        >
                          <span aria-hidden="true">×</span>
                        </Link>
                      )}
                    </div>

                    <span className={styles.name}>{venue.name}</span>

                    <span className={styles.location}>
                      {venue.location && (
                        <>
                          <PinIcon />
                          <span>{venue.location}</span>
                        </>
                      )}
                    </span>

                    <span className={styles.metaRow}>
                      {venue.rating && (
                        <span className={styles.rating}>
                          <span aria-hidden="true">★</span> {venue.rating}
                          <span className={styles.srOnly}> out of 5</span>
                        </span>
                      )}

                      {venue.startingPrice && (
                        <span className={styles.price}>
                          {venue.startingPrice}
                        </span>
                      )}
                    </span>

                    {venue.isCurrent ? (
                      <span className={styles.viewing}>
                        You&rsquo;re viewing this venue
                      </span>
                    ) : (
                      <Link
                        href={`/venues/${venue.id}`}
                        className={styles.button}
                      >
                        View Venue <span aria-hidden="true">→</span>
                      </Link>
                    )}
                  </th>

                  {rows.map((row, index) => (
                    <td
                      key={row.key}
                      data-start={groupStart.has(index) || undefined}
                      data-size={colSize(row.variant)}
                    >
                      <Cell value={row.cells[venueIndex]} variant={row.variant} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <p className={styles.note}>
        Only verified venue information is shown. A tick or value means{' '}
        <strong>Verified Information Available</strong>. &ldquo;Not published
        by the venue&rdquo; and &ldquo;Not yet verified&rdquo; only mean we do
        not have that detail yet, never that the venue lacks it.
      </p>
    </div>
  );
}
