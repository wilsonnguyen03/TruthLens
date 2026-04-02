import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart3 } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, LineChart, Line, CartesianGrid } from "recharts";
import type { AnalysisResult } from "@/pages/Index";

const MODEL_DATA = [
  { model: "XceptionNet", confidence: 91 },
  { model: "EfficientNet", confidence: 87 },
  { model: "FaceForensics", confidence: 83 },
  { model: "CLIP-DF", confidence: 79 },
];

const NOISE_DATA = Array.from({ length: 20 }, (_, i) => ({
  frame: i + 1,
  noise: 20 + Math.random() * 15 + (i >= 6 && i <= 14 ? 25 + Math.random() * 15 : 0),
  expected: 25 + Math.random() * 5,
}));

const TEXT_SIGNALS = [
  { signal: "AI Probability", value: 72 },
  { signal: "Sentiment Bias", value: 58 },
  { signal: "Source Conflict", value: 85 },
  { signal: "Temporal Consistency", value: 34 },
  { signal: "Citation Quality", value: 41 },
];

const tooltipStyle = {
  background: "hsl(var(--card))",
  border: "1px solid hsl(var(--border))",
  borderRadius: 8,
  fontSize: 11,
};

interface Props {
  result: AnalysisResult;
  technicalMode: boolean;
}

const TechnicalPanel = ({ result, technicalMode }: Props) => {
  const isText = result.mediaType === "text";

  return (
    <Card className="glass flex flex-col">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-accent" />
          Technical Analysis
        </CardTitle>
      </CardHeader>
      <CardContent className="flex-1 flex flex-col gap-3">
        {/* Model confidence / signal bars */}
        <div className="flex-1 min-h-0">
          <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-2">
            {isText ? "Detection Signals" : "Model Confidence"}
          </p>
          <div className="h-36">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={isText ? TEXT_SIGNALS : MODEL_DATA} layout="vertical" margin={{ left: 0 }}>
                <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 9, fill: "hsl(var(--muted-foreground))" }} />
                <YAxis
                  type="category"
                  dataKey={isText ? "signal" : "model"}
                  tick={{ fontSize: 10, fill: "hsl(var(--foreground))" }}
                  width={isText ? 110 : 90}
                />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey={isText ? "value" : "confidence"} fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Noise/anomaly chart (shown in technical mode or for media) */}
        {(technicalMode || !isText) && (
          <div>
            <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-2">
              {isText ? "Sentiment Anomaly Over Sources" : "Noise Anomaly by Frame"}
            </p>
            <div className="h-28">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={NOISE_DATA}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="frame" tick={{ fontSize: 8, fill: "hsl(var(--muted-foreground))" }} />
                  <YAxis tick={{ fontSize: 8, fill: "hsl(var(--muted-foreground))" }} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Line type="monotone" dataKey="expected" stroke="hsl(var(--muted-foreground))" strokeDasharray="5 5" strokeWidth={1} dot={false} />
                  <Line type="monotone" dataKey="noise" stroke="hsl(var(--severity-critical))" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default TechnicalPanel;
