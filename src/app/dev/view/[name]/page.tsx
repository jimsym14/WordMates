'use client';

// Dev-only: render signed-in pages without the sign-in redirect.
import { notFound, useParams } from 'next/navigation';
import Statistics from '@/app/statistics/page';
import Lobbies from '@/app/lobbies/page';
import Home from '@/app/page';
import Market from '@/app/market/page';

export default function DevView() {
  const name = useParams<{ name: string }>()?.name;
  if (process.env.NODE_ENV === 'production') notFound();
  if (name === 'statistics') return <Statistics />;
  if (name === 'lobbies') return <Lobbies />;
  if (name === 'home') return <Home />;
  if (name === 'market') return <Market />;
  notFound();
}
