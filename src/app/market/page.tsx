import { redirect } from 'next/navigation';

/** The Market moved into Styles. */
export default function MarketPage() {
  redirect('/styles?tab=market');
}
