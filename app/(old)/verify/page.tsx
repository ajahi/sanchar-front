'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Loader } from '../../../src/components/Loader';
import { confirmOwnerEmail, verifyEmail } from '../../../src/api';

function Verify() {
  const params = useSearchParams();
  const token = params.get('token');
  const owner = params.get('owner'); // an Instagram owner adding an email: this link opens no session
  const [added, setAdded] = useState(false);
  const [error, setError] = useState<string | null>(token || owner ? null : 'This confirmation link is invalid');
  const ran = useRef(false); // StrictMode double-invokes effects

  useEffect(() => {
    if ((!token && !owner) || ran.current) return;
    ran.current = true;
    if (owner) {
      confirmOwnerEmail(owner).then(() => setAdded(true)).catch((e) => setError(e.message));
      return;
    }
    verifyEmail(token!)
      .then(() => window.location.assign('/')) // full load so middleware sees the new cookie
      .catch((e) => setError(e.message));
  }, [token, owner]);

  if (added) return (
    <div className="min-h-screen aged-paper flex flex-col items-center justify-center gap-4 font-mono p-6 text-center">
      <p role="status" className="font-bold">Your email is confirmed. You can now log in with it, or with Instagram as before.</p>
      <a href="/login" className="underline font-bold">Continue to Sanchar</a>
    </div>
  );
  if (!error) return <Loader />;
  return (
    <div className="min-h-screen aged-paper flex flex-col items-center justify-center gap-4 font-mono p-6">
      <p role="alert" className="font-bold text-[#B8251B]">{error}</p>
      <a href="/login" className="underline font-bold">Back to log in</a>
    </div>
  );
}

export default function VerifyPage() {
  return (
    <Suspense fallback={<Loader />}>
      <Verify />
    </Suspense>
  );
}
