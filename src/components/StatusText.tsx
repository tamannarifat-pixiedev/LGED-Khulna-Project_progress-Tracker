import { CheckCircle2, Clock3, AlertTriangle, Ban, CircleDashed } from 'lucide-react';
import { SchemeStatus } from '../types';

interface StatusTextProps {
  status: SchemeStatus;
  compact?: boolean;
}

export function StatusText({ status, compact = false }: StatusTextProps) {
  switch (status) {
    case 'Completed':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>{compact ? 'Done' : 'Completed'}</span>
        </span>
      );
    case 'Time Expired':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 whitespace-nowrap">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>Time Expired</span>
        </span>
      );
    case 'Cancelled':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-700 whitespace-nowrap">
          <Ban className="w-3.5 h-3.5 shrink-0" />
          <span>Cancelled</span>
        </span>
      );
    case 'Not Started':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 whitespace-nowrap">
          <CircleDashed className="w-3.5 h-3.5 shrink-0" />
          <span>Not Started</span>
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 whitespace-nowrap">
          <Clock3 className="w-3.5 h-3.5 shrink-0" />
          <span>In Progress</span>
        </span>
      );
  }
}
