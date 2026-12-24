import { redirect } from 'next/navigation';

// Opening the dashboard lands in the inbox.
export default function Home() {
  redirect('/new/conversations');
}
