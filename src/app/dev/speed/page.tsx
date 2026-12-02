'use client';

import { notFound } from 'next/navigation';

import SpeedPage from '@/app/speed/page';

/** Dev-only: Speed Edition without sign-in. */
export default function DevSpeed() {
  if (process.env.NODE_ENV === 'production') notFound();
  return <SpeedPage />;
}
