import React from 'react';
import { Badge } from '@/components/ui/badge';

export type BadgeTone = 'green' | 'amber' | 'blue' | 'red' | 'gray';

// Warna status tetap (tidak ikut warna divisi): latar muda, teks gelap.
const TONE: Record<BadgeTone, string> = {
  green: 'bg-green-50 text-green-700 border-green-200',
  amber: 'bg-amber-50 text-amber-700 border-amber-200',
  blue: 'bg-blue-50 text-blue-700 border-blue-200',
  red: 'bg-red-50 text-red-700 border-red-200',
  gray: 'bg-gray-100 text-gray-700 border-gray-200',
};

// Satu gaya pill untuk semua status, di atas Badge shadcn.
export default function StatusBadge({ tone, children }: { tone: BadgeTone; children: React.ReactNode }) {
  return <Badge variant="outline" className={TONE[tone]}>{children}</Badge>;
}
