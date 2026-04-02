import { AlertTriangle, CheckCircle, HelpCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { AnalysisResult } from "@/pages/Index";

const verdictConfig = {
  manipulated: {
    label: "Likely Manipulated",
    icon: AlertTriangle,
    badge: "critical" as const,
    glow: "glow-danger",
    color: "text-severity-critical",
    ring: "hsl(var(--severity-critical))",
  },
  uncertain: {
    label: "Uncertain",
    icon: HelpCircle,
    badge: "medium" as const,
    glow: "glow-warning",
    color: "text-severity-medium",
    ring: "hsl(var(--severity-medium))",
  },
  authentic: {
    label: "Likely Authentic",
    icon: CheckCircle,
    badge: "authentic" as const,
    glow: "glow-primary",
    color: "text-severity-authentic",
    ring: "hsl(var(--primary))",
  },
};

interface Props {
  result: AnalysisResult;
}

const VerdictPanel = ({ result }: Props) => {
  const cfg = verdictConfig[result.verdict];
  const Icon = cfg.icon;
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - result.confidence / 100);

  return (
    <Card className={`glass ${cfg.glow} flex flex-col`}>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold flex items-center gap-2">
          Verdict & Confidence
        </CardTitle>
      </CardHeader>
      <CardContent className="flex-1 flex flex-col items-center justify-center gap-4">
        {/* Circular gauge */}
        <div className="relative h-32 w-32">
          <svg className="h-full w-full -rotate-90" viewBox="0 0 120 120">
            <circle cx="60" cy="60" r={radius} fill="none" stroke="hsl(var(--border))" strokeWidth="6" />
            <circle
              cx="60" cy="60" r={radius}
              fill="none"
              stroke={cfg.ring}
              strokeWidth="6"
              strokeDasharray={circumference}
              strokeDashoffset={offset}
              strokeLinecap="round"
              className="transition-all duration-1000"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className={`text-3xl font-mono font-bold ${cfg.color}`}>{result.confidence}%</span>
          </div>
        </div>

        <div className="text-center space-y-2">
          <div className="flex items-center justify-center gap-2">
            <Icon className={`h-5 w-5 ${cfg.color}`} />
            <Badge variant={cfg.badge} className="text-xs">{cfg.label}</Badge>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed max-w-[260px]">
            {result.summary}
          </p>
        </div>
      </CardContent>
    </Card>
  );
};

export default VerdictPanel;
