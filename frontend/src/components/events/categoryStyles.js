import { Drama, Mic2, Music, Trophy } from 'lucide-react';
export const CATEGORY_META = {
  concert: {
    label: 'Concert',
    chipClass: 'bg-slate-100 text-slate-700 border-slate-200',
    icon: Music,
  },
  conference: {
    label: 'Conference',
    chipClass: 'bg-blue-50 text-blue-700 border-blue-200',
    icon: Mic2,
  },
  sports: {
    label: 'Sports',
    chipClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    icon: Trophy,
  },
  theatre: {
    label: 'Theatre',
    chipClass: 'bg-amber-50 text-amber-800 border-amber-200',
    icon: Drama,
  },
};
