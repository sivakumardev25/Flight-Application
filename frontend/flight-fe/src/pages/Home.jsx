import { Link } from 'react-router-dom';
import { MapPin } from 'lucide-react';
import SearchForm from '../components/SearchForm';
import { DemoBanner } from '../components/ui';

const nextWeek = () => new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
const DEST = [
  ['DEL', 'BOM', 'Mumbai', 'The city that never sleeps'], ['BLR', 'GOI', 'Goa', 'Beaches and Portuguese quarters'],
  ['DEL', 'DXB', 'Dubai', 'Skyscrapers and desert'], ['MAA', 'SIN', 'Singapore', 'Garden city on the equator'],
  ['BOM', 'LHR', 'London', 'Classic capital'], ['HYD', 'BKK', 'Bangkok', 'Temples and street food'],
];

export default function Home() {
  return (
    <div className="space-y-10">
      <section className="rounded-2xl bg-gradient-to-br from-brand-700 to-brand-500 p-6 text-white md:p-10">
        <h1 className="text-3xl font-extrabold md:text-4xl">Find your next flight</h1>
        <p className="mt-2 max-w-xl text-brand-100">Compare fares, pick your seats and travel with confidence.</p>
        <div className="mt-6 text-slate-800"><SearchForm /></div>
      </section>
      <DemoBanner>Demo mode: flights, prices and bookings come from a mock provider. No real tickets are issued and no real money moves.</DemoBanner>
      <section aria-labelledby="pop">
        <h2 id="pop" className="mb-4 text-xl font-bold">Popular destinations</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {DEST.map(([o, d, city, blurb]) => (
            <Link key={d} to={`/flights?origin=${o}&destination=${d}&departDate=${nextWeek()}`} className="card group p-5 transition hover:-translate-y-0.5 hover:shadow-md">
              <MapPin className="mb-2 h-5 w-5 text-brand-600" aria-hidden="true" />
              <h3 className="font-bold group-hover:text-brand-700">{city}</h3>
              <p className="text-sm text-slate-500">{blurb}</p>
              <p className="mt-2 text-xs font-semibold text-brand-700">{o} → {d} · search next week</p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
