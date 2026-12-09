import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { pageMetadata } from '../../../lib/seo';
import { fetchVenuesServer } from '../../../lib/venues';
import type { Venue } from '../../../lib/data';
import { buildCollectionVenues, fetchCollectionRooms } from '../../../lib/collections';
import { fetchPublishedFeatures, withBundledFallback } from '../../../lib/compare/get-comparison';
import {
  COLLECTION_GROUPS,
  MIN_COLLECTION_VENUES,
  MIN_COLLECTION_VENUES_TO_INDEX,
  getCollectionGroup,
} from '../../../lib/collection-groups';
import { MotionRoot } from '../../../components/collections/MotionRoot';
import { Reveal } from '../../../components/collections/Reveal';
import { CollectionsBrowser } from '../../../components/collections/CollectionsBrowser';
import styles from '../../../components/collections/collections.module.css';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ slug: string }> };

async function load(slug: string) {
  const group = getCollectionGroup(slug);
  if (!group) return null;

  let all: Venue[] = [];
  try {
    all = await fetchVenuesServer();
  } catch (err) {
    console.error('Failed to load venues:', err);
  }

  const venues = all.filter((v) => group.match({ type: v.type || '', tags: v.tags || [] }));
  if (venues.length < MIN_COLLECTION_VENUES) return null;
  return { group, venues, all };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const data = await load(slug);
  if (!data) return { title: 'Collection not found', robots: { index: false } };

  const { group, venues } = data;
  const meta = pageMetadata({
    title: `${group.title} (${venues.length})`,
    description: `${group.description} ${venues.length} published venues.`,
    path: `/collections/${group.slug}`,
  });
  return venues.length < MIN_COLLECTION_VENUES_TO_INDEX
    ? { ...meta, robots: { index: false, follow: true } }
    : meta;
}

export default async function CollectionPage({ params }: Props) {
  const { slug } = await params;
  const data = await load(slug);
  if (!data) notFound();

  const { group, venues, all } = data;
  const live = COLLECTION_GROUPS.filter(
    (g) =>
      g.slug !== group.slug &&
      all.filter((v) => g.match({ type: v.type || '', tags: v.tags || [] })).length >= MIN_COLLECTION_VENUES,
  );
  const [roomsByVenue, featuresFromDb] = await Promise.all([
    fetchCollectionRooms(venues.map((v) => v.dbId)),
    fetchPublishedFeatures(venues.map((v) => v.dbId)),
  ]);
  const collection = buildCollectionVenues(venues, roomsByVenue, withBundledFallback(venues, featuresFromDb));
  const maxCapacity = Math.max(0, ...collection.map((v) => v.capacity ?? 0));

  return (
    <div className={styles.shell}>
      <main id="main-content" className="page">
        <nav aria-label="Breadcrumb" className={styles.srOnly}>
          <Link href="/">Home</Link> / <Link href="/collections">Collections</Link> / {group.title}
        </nav>
        <MotionRoot>
          <Reveal>
            <div className="centerIntro">
              <span className="kicker">
                <Link href="/collections">COLLECTIONS</Link> · {venues.length} VENUES
              </span>
              <h1>{group.heading}</h1>
              <p>{group.description}</p>
            </div>
          </Reveal>

          <section aria-labelledby="collection-title">
            <h2 id="collection-title" className={styles.sectionTitle}>
              {venues.length} {venues.length === 1 ? 'venue' : 'venues'} in this collection
            </h2>
            <CollectionsBrowser venues={collection} maxCapacity={maxCapacity} />
          </section>

          <section aria-label="More collections" style={{ textAlign: 'center', padding: '48px 20px' }}>
            <p style={{ marginBottom: 12 }}>More collections</p>
            <p style={{ display: 'flex', gap: 16, justifyContent: 'center', flexWrap: 'wrap' }}>
              {live.map((g) => (
                <Link key={g.slug} href={`/collections/${g.slug}`}>
                  {g.title}
                </Link>
              ))}
            </p>
          </section>
        </MotionRoot>
      </main>
    </div>
  );
}
