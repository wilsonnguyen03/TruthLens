import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight, ZoomIn, Layers } from "lucide-react";

const FRAMES = Array.from({ length: 20 }, (_, i) => ({
  id: i,
  time: `00:${String(i + 8).padStart(2, "0")}`,
  anomalyScore: i >= 4 && i <= 10 ? 60 + Math.random() * 35 : Math.random() * 20,
  isManipulated: i >= 4 && i <= 10,
}));

const REGIONS = [
  { id: 1, x: 30, y: 20, w: 40, h: 35, label: "Face region", severity: "critical" as const },
  { id: 2, x: 15, y: 60, w: 25, h: 20, label: "Background edge", severity: "medium" as const },
];

const VisualEvidence = () => {
  const [selectedFrame, setSelectedFrame] = useState(6);
  const [showHeatmap, setShowHeatmap] = useState(true);

  return (
    <Card className="glass">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base font-semibold">Visual Evidence</CardTitle>
          <div className="flex gap-2">
            <Button
              variant={showHeatmap ? "default" : "secondary"}
              size="sm"
              className="text-xs gap-1.5"
              onClick={() => setShowHeatmap(!showHeatmap)}
            >
              <Layers className="h-3 w-3" />
              Heatmap
            </Button>
            <Button variant="secondary" size="sm" className="text-xs gap-1.5">
              <ZoomIn className="h-3 w-3" />
              Zoom
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Media preview with heatmap overlay */}
        <div className="relative aspect-video bg-secondary rounded-lg overflow-hidden">
          {/* Simulated video frame */}
          <div className="absolute inset-0 bg-gradient-to-br from-secondary via-muted to-secondary" />

          {/* Grid pattern to simulate image */}
          <div className="absolute inset-0 opacity-10" style={{
            backgroundImage: "linear-gradient(hsl(var(--foreground) / 0.1) 1px, transparent 1px), linear-gradient(90deg, hsl(var(--foreground) / 0.1) 1px, transparent 1px)",
            backgroundSize: "20px 20px",
          }} />

          {/* Scan line effect */}
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            <div className="w-full h-px bg-primary/30 animate-scan" />
          </div>

          {/* Heatmap regions */}
          {showHeatmap && REGIONS.map((region) => (
            <div
              key={region.id}
              className="absolute border-2 rounded transition-all"
              style={{
                left: `${region.x}%`,
                top: `${region.y}%`,
                width: `${region.w}%`,
                height: `${region.h}%`,
                borderColor: region.severity === "critical"
                  ? "hsl(var(--severity-critical))"
                  : "hsl(var(--severity-medium))",
                background: region.severity === "critical"
                  ? "hsl(var(--severity-critical) / 0.15)"
                  : "hsl(var(--severity-medium) / 0.1)",
              }}
            >
              <span className="absolute -top-5 left-0 text-[10px] font-mono px-1.5 py-0.5 rounded bg-background/80">
                {region.label}
              </span>
            </div>
          ))}

          {/* Frame counter */}
          <div className="absolute bottom-2 right-2 bg-background/80 rounded px-2 py-0.5 text-[10px] font-mono text-muted-foreground">
            Frame {selectedFrame + 1}/20 · {FRAMES[selectedFrame].time}
          </div>
        </div>

        {/* Frame timeline */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-muted-foreground font-medium">Frame Timeline</span>
            <div className="flex gap-1">
              <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setSelectedFrame(Math.max(0, selectedFrame - 1))}>
                <ChevronLeft className="h-3 w-3" />
              </Button>
              <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setSelectedFrame(Math.min(19, selectedFrame + 1))}>
                <ChevronRight className="h-3 w-3" />
              </Button>
            </div>
          </div>
          <div className="flex gap-0.5 h-12">
            {FRAMES.map((frame, i) => (
              <button
                key={frame.id}
                className={`flex-1 rounded-sm transition-all relative group cursor-pointer ${
                  i === selectedFrame ? "ring-1 ring-primary" : ""
                }`}
                style={{
                  background: frame.isManipulated
                    ? `hsl(var(--severity-critical) / ${0.15 + frame.anomalyScore / 200})`
                    : `hsl(var(--severity-authentic) / ${0.05 + frame.anomalyScore / 300})`,
                }}
                onClick={() => setSelectedFrame(i)}
              >
                {/* Anomaly bar */}
                <div
                  className="absolute bottom-0 left-0 right-0 rounded-b-sm transition-all"
                  style={{
                    height: `${frame.anomalyScore}%`,
                    background: frame.isManipulated
                      ? "hsl(var(--severity-critical) / 0.6)"
                      : "hsl(var(--severity-authentic) / 0.3)",
                  }}
                />
                {/* Tooltip */}
                <div className="absolute -top-8 left-1/2 -translate-x-1/2 hidden group-hover:block bg-popover border border-border rounded px-1.5 py-0.5 text-[9px] font-mono whitespace-nowrap z-10">
                  {frame.time} · {frame.anomalyScore.toFixed(0)}%
                </div>
              </button>
            ))}
          </div>
          <div className="flex justify-between mt-1">
            <span className="text-[10px] text-muted-foreground">00:08</span>
            <Badge variant="critical" className="text-[9px]">Manipulated Region: 00:12–00:18</Badge>
            <span className="text-[10px] text-muted-foreground">00:27</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default VisualEvidence;
