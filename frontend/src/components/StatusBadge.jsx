const classificationConfig = {
  solvable: {
    label: 'Solvable',
    className: 'bg-emerald-100 text-emerald-700 border border-emerald-200',
  },
  forward: {
    label: 'Forward',
    className: 'bg-blue-100 text-blue-700 border border-blue-200',
  },
  investigate: {
    label: 'Investigate',
    className: 'bg-amber-100 text-amber-700 border border-amber-200',
  },
};

const confidenceConfig = {
  high: {
    label: 'High',
    className: 'bg-emerald-50 text-emerald-600 border border-emerald-100',
  },
  medium: {
    label: 'Medium',
    className: 'bg-yellow-50 text-yellow-600 border border-yellow-100',
  },
  low: {
    label: 'Low',
    className: 'bg-red-50 text-red-600 border border-red-100',
  },
};

export function ClassificationBadge({ classification }) {
  const config = classificationConfig[classification] || classificationConfig.investigate;
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold ${config.className}`}>
      {config.label}
    </span>
  );
}

export function ConfidenceBadge({ confidence }) {
  const config = confidenceConfig[confidence] || confidenceConfig.low;
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${config.className}`}>
      {config.label} confidence
    </span>
  );
}
