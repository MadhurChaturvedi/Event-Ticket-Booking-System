import { Drama, LucideIcon, Mic2, Music, Trophy } from 'lucide-react';
import { EventCategory } from '../../types/api';

export interface CategoryMeta {
  label: string;
  chipClass: string;
  bannerClass: string;
  icon: LucideIcon;
}

export const CATEGORY_META: Record<EventCategory, CategoryMeta> = {
  concert: {
    label: 'Concert',
    chipClass: 'bg-rose-50 text-rose-700 border-rose-200',
    bannerClass: 'bg-gradient-to-br from-rose-50 via-orange-50 to-amber-50',
    icon: Music,
  },
  conference: {
    label: 'Conference',
    chipClass: 'bg-sky-50 text-sky-700 border-sky-200',
    bannerClass: 'bg-gradient-to-br from-sky-50 via-indigo-50 to-slate-50',
    icon: Mic2,
  },
  sports: {
    label: 'Sports',
    chipClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    bannerClass: 'bg-gradient-to-br from-emerald-50 via-teal-50 to-lime-50',
    icon: Trophy,
  },
  theatre: {
    label: 'Theatre',
    chipClass: 'bg-amber-50 text-amber-800 border-amber-200',
    bannerClass: 'bg-gradient-to-br from-amber-50 via-stone-50 to-orange-50',
    icon: Drama,
  },
};
