'use client';

// Dev-only: renders the front page without the sign-in redirect so it can be
// checked in a browser. AuthGate only opens /dev routes outside production.
import { notFound } from 'next/navigation';
import FrontPage from '@/app/page';

export default function FrontProof() {
  if (process.env.NODE_ENV === 'production') notFound();
  return <FrontPage />;
}
