import Link from 'next/link';
import { imgProps, isOptimizable } from '../../lib/image';
import { Reveal } from '../collections/Reveal';
import { SectionHead } from './SectionHead';
import { COLLECTION_GROUPS, MIN_COLLECTION_VENUES } from '../../lib/collection-groups';

type V = { id: string; name: string; type: string; tags: string[]; image: string };

/*
 * Collections — hover/focus-expanding panels (CSS only). Each panel is
 * derived from real venue type/tags; the photograph is a real venue.
 * On touch screens the panels stack as full-width tiles.
 */
export function CollectionsSection({ venues }: { venues: V[] }) {
  const panels = COLLECTION_GROUPS.flatMap((g) => {
    const members = venues.filter((v) => g.match(v));
    const pick = members.find((v) => isOptimizable(v.image));
    return pick && members.length >= MIN_COLLECTION_VENUES
      ? [{ ...g, venue: pick, count: members.length }]
      : [];
  });

  if (panels.length < 2) return null;

  return (
    <section className="edSection edNavy" aria-labelledby="coll-title">
      <div className="edWrap">
        <Reveal>
          <SectionHead
            id="coll-title"
            index="02"
            label="Collections"
            title={<>Choose the mood, <em>then the menu.</em></>}
            blurb="Handpicked collections for every kind of celebration."
            href="/collections"
            hrefLabel="All collections"
          />
        </Reveal>

        <Reveal delay={0.08}>
          <ul className="panels">
            {panels.map((p, i) => (
              <li key={p.slug} className="panel">
                <Link className="panelLink" data-tilt data-cursor="view" href={`/collections/${p.slug}`}>
                  <img
                    {...imgProps(p.venue.image, p.venue.name, {
                      width: 900,
                      height: 1200,
                      sizes: '(max-width:800px) 92vw, 40vw',
                    })}
                  />
                  <span className="panelShade" aria-hidden="true" />
                  <span className="panelNum">0{i + 1}</span>
                  <span className="panelText">
                    <strong>{p.title}</strong>
                    <em className="panelCount">{p.count} venues</em>
                    <small>{p.blurb}</small>
                    <span className="panelGo">View collection <i aria-hidden="true">→</i></span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Reveal>
      </div>
    </section>
  );
}
