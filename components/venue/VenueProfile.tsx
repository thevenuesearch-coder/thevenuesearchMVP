import Link from 'next/link';
import type { Venue } from '../../lib/data';
import {
  FEATURE_DEFS,
  type CompareFeature,
  type FeatureGroup,
} from '../../lib/compare/features';
import { formatCapacityRange } from '../../lib/capacity';

/*
 * Visible, server-rendered venue profile sections that sit below the
 * spaces and rooms. Everything here is derived from published records:
 * verified venue_features rows, the venue's own spaces/rooms and its
 * stored address/coordinates. Where the venue has not published a fact,
 * the section says so plainly instead of guessing or hiding the gap.
 */

type Location = {
  address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
} | null;

const GROUP_TITLES: Record<FeatureGroup, string> = {
  amenities: 'Guest amenities',
  dining: 'Dining',
  wedding: 'Wedding services',
  services: 'Hotel services',
};

const SOURCE_LABELS: Record<CompareFeature['sourceType'], string> = {
  official: "Official venue website",
  google: 'Google business listing',
  authoritative: 'Authoritative third-party source',
};

function validCoords(loc: Location) {
  if (!loc) return false;
  const { latitude: la, longitude: lo } = loc;
  return (
    typeof la === 'number' &&
    typeof lo === 'number' &&
    Math.abs(la) <= 90 &&
    Math.abs(lo) <= 180 &&
    !(la === 0 && lo === 0)
  );
}

function formatDate(iso: string) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
}

export function VenueProfile({
  venue,
  features,
  location,
}: {
  venue: Venue;
  features: CompareFeature[];
  location: Location;
}) {
  const defs = new Map(FEATURE_DEFS.map((d) => [d.key, d]));
  const byGroup = new Map<FeatureGroup, { label: string; detail: string | null; chips: boolean }[]>();

  for (const f of features) {
    const def = defs.get(f.key);
    if (!def) continue;
    const list = byGroup.get(def.group) ?? [];
    list.push({ label: def.label, detail: f.detail, chips: def.display === 'chips' });
    byGroup.set(def.group, list);
  }

  const groups = (['amenities', 'dining', 'wedding', 'services'] as FeatureGroup[]).filter((g) =>
    byGroup.has(g),
  );
  const cuisines = byGroup.get('dining')?.find((i) => i.chips);
  const roomDining = venue.rooms.map((r) => r.diningDetails).filter(Boolean) as string[];
  const hasCatering = features.some((f) => f.key === 'catering' || f.key === 'banquet_services');

  const place = [venue.city, venue.destination].filter((p, i, a) => p && a.indexOf(p) === i).join(', ');
  const capacity = formatCapacityRange(venue.capacityMin, venue.capacity);
  const mapOk = validCoords(location);
  const address = location?.address?.trim() || '';

  const verifiedDates = features.map((f) => f.verifiedAt).filter(Boolean).sort();
  const lastVerified = verifiedDates[verifiedDates.length - 1];
  const sourceTypes = Array.from(new Set(features.map((f) => f.sourceType)));

  /* FAQs: only questions this venue's own published data can answer. */
  const faqs: { q: string; a: string }[] = [];
  if (capacity) {
    faqs.push({
      q: `How many guests can ${venue.name} host?`,
      a: `${capacity} is the published guest capacity. Capacity for each event space is listed under Event spaces.`,
    });
  }
  if (venue.venueSpaces.length > 0) {
    faqs.push({
      q: `What event spaces does ${venue.name} offer?`,
      a: `${venue.venueSpaces.length} event ${venue.venueSpaces.length === 1 ? 'space is' : 'spaces are'} listed: ${venue.venueSpaces
        .map((s) => s.name)
        .join(', ')}.`,
    });
  }
  if (venue.rooms.length > 0) {
    faqs.push({
      q: `Can guests stay at ${venue.name}?`,
      a: `Yes. ${venue.rooms.length} room ${venue.rooms.length === 1 ? 'category is' : 'categories are'} listed: ${venue.rooms
        .map((r) => r.name)
        .join(', ')}.`,
    });
  }
  if (hasCatering) {
    faqs.push({
      q: `Does ${venue.name} provide catering?`,
      a: 'In-house catering or banquet service is listed for this venue. Menus, pricing and outside-caterer rules have not been published, so ask us and we will confirm with the venue.',
    });
  }
  faqs.push({
    q: `What does it cost to hold a date at ${venue.name}?`,
    a: 'Pricing is not published by the venue. Contact us for details and we will request a quote.',
  });

  return (
    <div className="vp" style={{ gridColumn: '1 / -1' }}>
      {groups.length > 0 && (
        <section className="vp-sec" aria-labelledby="vp-amenities">
          <span className="vp-kicker">Amenities</span>
          <h2 id="vp-amenities">What {venue.name} offers</h2>
          <div className="vp-grid">
            {groups.map((g) => (
              <div key={g} className="vp-card">
                <h3>{GROUP_TITLES[g]}</h3>
                <ul>
                  {byGroup
                    .get(g)!
                    .filter((i) => !i.chips)
                    .map((i) => (
                      <li key={i.label}>{i.label}{i.detail ? <small> {i.detail}</small> : null}</li>
                    ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="vp-sec" aria-labelledby="vp-dining">
        <span className="vp-kicker">Dining and catering</span>
        <h2 id="vp-dining">Food and catering</h2>
        <div className="vp-card">
          {cuisines?.detail && <p><strong>Cuisines:</strong> {cuisines.detail}</p>}
          {roomDining.length > 0 && <p>{roomDining[0]}</p>}
          {!cuisines?.detail && roomDining.length === 0 && !hasCatering && (
            <p className="vp-na">Dining details are not published by the venue yet.</p>
          )}
          <p className="vp-na">
            Outside catering rules and menu pricing are not published by the venue. We confirm these on enquiry.
          </p>
        </div>
      </section>

      <section className="vp-sec" aria-labelledby="vp-policies">
        <span className="vp-kicker">Venue policies</span>
        <h2 id="vp-policies">Policies and conditions</h2>
        <div className="vp-card">
          <p className="vp-na">
            Alcohol, music, decoration, check-in and check-out and booking conditions are not yet verified
            for this venue. Ask us and we will confirm each one with the venue before you commit.
          </p>
        </div>
      </section>

      <section className="vp-sec" aria-labelledby="vp-pricing">
        <span className="vp-kicker">Pricing and packages</span>
        <h2 id="vp-pricing">Pricing</h2>
        <div className="vp-card">
          <p className="vp-na">Pricing not published by the venue. Contact us for details.</p>
          <Link className="vp-cta" href={`/enquiry?venue=${encodeURIComponent(venue.id)}`}>
            Request venue details
          </Link>
        </div>
      </section>

      <section className="vp-sec" aria-labelledby="vp-location">
        <span className="vp-kicker">Location</span>
        <h2 id="vp-location">Where it is</h2>
        <div className="vp-card">
          {(address || place) && <p>{address || place}</p>}
          {mapOk ? (
            <iframe
              className="vp-map"
              title={`Map showing ${venue.name}`}
              loading="lazy"
              referrerPolicy="no-referrer"
              src={`https://www.openstreetmap.org/export/embed.html?bbox=${location!.longitude! - 0.01}%2C${location!.latitude! - 0.006}%2C${location!.longitude! + 0.01}%2C${location!.latitude! + 0.006}&layer=mapnik&marker=${location!.latitude}%2C${location!.longitude}`}
            />
          ) : (
            <p className="vp-na">A map is not shown because verified coordinates are not available for this venue.</p>
          )}
          <p className="vp-na">Distances to the airport and nearby landmarks are not yet verified.</p>
        </div>
      </section>

      <section className="vp-sec" aria-labelledby="vp-faq">
        <span className="vp-kicker">Questions</span>
        <h2 id="vp-faq">Frequently asked questions</h2>
        <div className="vp-faq">
          {faqs.map((f) => (
            <details key={f.q}>
              <summary>{f.q}</summary>
              <p>{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="vp-sec" aria-labelledby="vp-verify">
        <span className="vp-kicker">Trust</span>
        <h2 id="vp-verify">How we verify this information</h2>
        <div className="vp-card">
          {features.length > 0 ? (
            <>
              <p>
                <strong>{features.length}</strong> amenity and service details are verified
                {lastVerified ? <>, most recently on <strong>{formatDate(lastVerified)}</strong></> : null}.
              </p>
              <p>Sources: {sourceTypes.map((t) => SOURCE_LABELS[t]).join(', ')}.</p>
            </>
          ) : (
            <p className="vp-na">No amenity or service details have been verified for this venue yet.</p>
          )}
          <p className="vp-na">
            Spaces, rooms and capacities are as published by the venue and have not been independently
            audited. Anything not listed is either not published by the venue or not yet verified. It is never
            a negative mark against the venue.
          </p>
        </div>
      </section>

      <section className="vp-sec vp-final" aria-labelledby="vp-enquire">
        <h2 id="vp-enquire">Interested in {venue.name}?</h2>
        <p>Speak with our wedding specialist and we will confirm availability, spaces and pricing for your date.</p>
        <Link className="vp-cta vp-cta-solid" href={`/enquiry?venue=${encodeURIComponent(venue.id)}`}>
          Enquire about this venue
        </Link>
      </section>
    </div>
  );
}
