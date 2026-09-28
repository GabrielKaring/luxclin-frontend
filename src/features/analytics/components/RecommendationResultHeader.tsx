import { formatDate } from "@/shared/lib/utils";
import { LowConfidenceNotice } from "./RecommendationNotices";

interface RecommendationResultHeaderProps {
  title: string;
  subtitle?: string | null;
  featureDate: string;
  lowConfidence: boolean;
}

export function RecommendationResultHeader({
  title,
  subtitle,
  featureDate,
  lowConfidence,
}: Readonly<RecommendationResultHeaderProps>) {
  return (
    <header className="space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <div className="min-w-0">
          <h3 className="text-h3">{title}</h3>
          {subtitle && <p className="text-body-sm text-neutral-600">{subtitle}</p>}
        </div>
        <p className="text-caption">
          Calculado em <time dateTime={featureDate}>{formatDate(featureDate)}</time>
        </p>
      </div>
      {lowConfidence && <LowConfidenceNotice />}
    </header>
  );
}
