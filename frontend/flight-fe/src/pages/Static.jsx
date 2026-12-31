import { Mail } from 'lucide-react';
import { Link } from 'react-router-dom';

const Page = ({ title, children }) => <article className="card prose-sm mx-auto max-w-3xl space-y-3 p-6 text-sm leading-relaxed"><h1 className="text-2xl font-bold">{title}</h1>{children}<p className="text-xs text-slate-500">This is template text for a demonstration application and is not legal advice. Have it reviewed before real use.</p></article>;

export const Support = () => (
  <Page title="Contact & support">
    <p>Need help with a booking? Include your booking reference (starts with “SW”) in your message.</p>
    <p className="flex items-center gap-2"><Mail className="h-4 w-4" /> support@example.com <span className="text-slate-500">(placeholder — set your real support address)</span></p>
    <p>For changes and cancellations, open the booking from <Link className="font-semibold text-brand-700" to="/bookings">My bookings</Link>.</p>
  </Page>
);
export const Privacy = () => (
  <Page title="Privacy policy">
    <p>We collect the details needed to create your account and bookings: name, email, phone, and passenger names, dates of birth and gender. We do not store passport numbers or card details; card payments are handled by the payment gateway.</p>
    <p>Passwords are stored as salted hashes. Authentication uses an HTTP-only cookie. You can request deletion of your account from your profile.</p>
    <p>Emails (confirmations, receipts, reminders) are sent to the address on your booking.</p>
  </Page>
);
export const Terms = () => (
  <Page title="Terms & conditions">
    <p>This service is a demonstration. Flights shown in demo mode are simulated and cannot be flown. A booking is only confirmed when the booking page shows an airline reference after payment verification.</p>
    <p>Fares are quoted per adult; children pay 75% and infants 10% of the adult fare in this demo. Prices can change until payment is verified; we re-check the price before creating your booking.</p>
  </Page>
);
export const RefundPolicy = () => (
  <Page title="Cancellation & refund policy">
    <p>Refunds follow the fare rules shown on each fare. In this demo: refundable fares return 85% of the total; non-refundable fares return taxes only (18%).</p>
    <p>Date and passenger changes are submitted as requests and are not applied to your reservation until approved. Refunds are returned to the original payment method and their status is shown on the booking page.</p>
    <p>If we cannot issue your ticket after taking payment, you are refunded in full automatically.</p>
  </Page>
);
export const NotFound = () => (
  <div className="py-24 text-center"><h1 className="text-5xl font-extrabold text-brand-700">404</h1><p className="mt-2 text-slate-600">We couldn’t find that page.</p><Link to="/" className="btn-primary mt-4">Back to home</Link></div>
);
