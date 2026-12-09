/*
 * Dedicated wedding-venue collections. Membership is derived from real
 * venue records (type and tags), never hard-coded per venue. A collection
 * is only published when enough venues match (see MIN_COLLECTION_VENUES).
 */
export type CollectionGroup = {
  slug: string;
  title: string;
  blurb: string;
  heading: string;
  description: string;
  match: (v: { type: string; tags: string[] }) => boolean;
};

export const MIN_COLLECTION_VENUES = 2;
/* Below this the page is shown but kept out of search indexes. */
export const MIN_COLLECTION_VENUES_TO_INDEX = 3;

export const COLLECTION_GROUPS: CollectionGroup[] = [
  {
    slug: 'luxury-palace-wedding-venues',
    title: 'Luxury Palace Wedding Venues',
    blurb: 'For a royal celebration',
    heading: 'Luxury palace wedding venues',
    description:
      'Palace venues for destination weddings across India, with event spaces, capacities and accommodation as published for each property.',
    match: (v) => /palace/i.test(v.type),
  },
  {
    slug: 'heritage-wedding-venues',
    title: 'Heritage Wedding Venues',
    blurb: 'Timeless elegance',
    heading: 'Heritage wedding venues',
    description:
      'Heritage hotels, forts and resorts for destination weddings, compared on the details couples ask about first.',
    match: (v) => /heritage|fort/i.test(v.type),
  },
  {
    slug: 'beachfront-wedding-venues',
    title: 'Beachfront Wedding Venues',
    blurb: 'Sun, sand and unforgettable vows',
    heading: 'Beachfront wedding venues',
    description:
      'Beach and coastal resorts for destination weddings, with published spaces and capacities.',
    match: (v) => /beach/i.test(v.type),
  },
  {
    slug: 'hill-resort-wedding-venues',
    title: 'Hill Resort Wedding Venues',
    blurb: 'Serene mountain escapes',
    heading: 'Hill resort wedding venues',
    description:
      'Hill and Himalayan resorts for destination weddings, with published spaces and capacities.',
    match: (v) => /hill/i.test(v.type) || v.tags.some((t) => /himalayan/i.test(t)),
  },
];

export function getCollectionGroup(slug: string) {
  return COLLECTION_GROUPS.find((g) => g.slug === slug);
}
