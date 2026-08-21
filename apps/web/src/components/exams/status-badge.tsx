import { Badge } from '@/components/ui/badge';
import { EXAM_STATUS_LABELS, type ExamStatus } from '@/lib/types';

export function examStatusTone(status: ExamStatus) {
  switch (status) {
    case 'PUBLISHED':
      return 'success';
    case 'ARCHIVED':
      return 'neutral';
    case 'DRAFT':
    default:
      return 'warning';
  }
}

export function ExamStatusBadge({ status }: { status: ExamStatus }) {
  return <Badge tone={examStatusTone(status)}>{EXAM_STATUS_LABELS[status]}</Badge>;
}
