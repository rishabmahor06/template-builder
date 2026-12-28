'use client';

import dynamic from 'next/dynamic';

const Builder = dynamic(() => import('@/components/builder/Rishab.jsx'), { ssr: false });

export default function Page() {
  return <Builder />;
}
