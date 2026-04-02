import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Crosshair, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import type { AnalysisResult } from "@/pages/Index";

/* ── Image regions ── */
const IMAGE_REGIONS = [
  { id: 1, x: 30, y: 20, w: 40, h: 35, label: "Face region", severity: "critical" as const, score: 94 },
  { id: 2, x: 15, y: 60, w: 25, h: 20, label: "Background edge", severity: "medium" as const, score: 67 },
  { id: 3, x: 70, y: 55, w: 20, h: 25, label: "Lighting mismatch", severity: "high" as const, score: 78 },
];

/* ── Video frames ── */
const VIDEO_FRAMES = Array.from({ length: 24 }, (_, i) => ({
  id: i,
  time: `00:${String(i + 4).padStart(2, "0")}`,
  anomaly: i >= 8 && i <= 16 ? 55 + Math.random() * 40 : Math.random() * 20,
  flagged: i >= 8 && i <= 16,
}));

/* ── Audio segments ── */
const AUDIO_SEGMENTS = Array.from({ length: 32 }, (_, i) => ({
  id: i,
  amplitude: 0.2 + Math.random() * 0.6 + (i >= 12 && i <= 20 ? 0.3 : 0),
  flagged: i >= 12 && i <= 20,
}));

/* ── Text suspicions ── */
const TEXT_SUSPICIONS = [
  { id: 1, label: "Conflicting timelines", severity: "critical" as const, score: 89, detail: "Source A: 3h ago vs Source B: 2 days ago" },
  { id: 2, label: "AI-generated phrasing", severity: "high" as const, score: 76, detail: "2 sources show GPT-like sentence patterns" },
  { id: 3, label: "Missing attribution", severity: "medium" as const, score: 58, detail: "4 articles lack original source citation" },
];

const sColor: Record<string, string> = {
  critical: "hsl(var(--severity-critical))",
  high: "hsl(var(--severity-high))",
  medium: "hsl(var(--severity-medium))",
  low: "hsl(var(--severity-low))",
};

interface Props { result: AnalysisResult; }

/* ───────── IMAGE: region heatmap ───────── */
const ImageSuspicion = () => (
  <div className="flex flex-col gap-3 flex-1">
    <div className="relative aspect-video bg-secondary/50 rounded-lg overflow-hidden flex-shrink-0">
      <div className="absolute inset-0 opacity-5" style={{
        backgroundImage: "linear-gradient(hsl(var(--foreground) / 0.1) 1px, transparent 1px), linear-gradient(90deg, hsl(var(--foreground) / 0.1) 1px, transparent 1px)",
        backgroundSize: "16px 16px",
      }} />
      {IMAGE_REGIONS.map((r) => (
        <div
          key={r.id}
          className="absolute border-2 rounded transition-all"
          style={{
            left: `${r.x}%`, top: `${r.y}%`, width: `${r.w}%`, height: `${r.h}%`,
            borderColor: sColor[r.severity],
            background: `${sColor[r.severity]}20`,
          }}
        >
          <span className="absolute -top-5 left-0 text-[9px] font-mono px-1 py-0.5 rounded bg-background/80 whitespace-nowrap">
            {r.label} · {r.score}%
          </span>
        </div>
      ))}
    </div>
    <div className="space-y-1.5">
      {IMAGE_REGIONS.map((r) => (
        <div key={r.id} className="flex items-center justify-between text-xs py-1.5 px-2 rounded bg-secondary/30">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full" style={{ background: sColor[r.severity] }} />
            <span className="text-foreground">{r.label}</span>
          </div>
          <Badge variant={r.severity} className="text-[9px]">{r.score}%</Badge>
        </div>
      ))}
    </div>
  </div>
);

/* ───────── VIDEO: frame timeline ───────── */
const VideoSuspicion = () => {
  const [selected, setSelected] = useState(12);
  const frame = VIDEO_FRAMES[selected];

  return (
    <div className="flex flex-col gap-3 flex-1">
      {/* Current frame preview */}
      <div className="relative aspect-video bg-secondary/50 rounded-lg overflow-hidden flex-shrink-0">
        <div className="absolute inset-0 bg-gradient-to-br from-secondary via-muted to-secondary" />
        {frame.flagged && (
          <div className="absolute inset-4 border-2 rounded border-severity-critical/60 bg-severity-critical/10">
            <span className="absolute top-1 left-2 text-[9px] font-mono text-severity-critical">
              Manipulation detected
            </span>
          </div>
        )}
        <div className="absolute bottom-2 right-2 bg-background/80 rounded px-2 py-0.5 text-[10px] font-mono text-muted-foreground">
          Frame {selected + 1}/24 · {frame.time}
        </div>
        {/* Scan line */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="w-full h-px bg-primary/30 animate-scan" />
        </div>
      </div>

      {/* Frame timeline */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[10px] text-muted-foreground font-medium">Frame Timeline</span>
          <div className="flex gap-1">
            <Button variant="ghost" size="icon" className="h-5 w-5" onClick={() => setSelected(Math.max(0, selected - 1))}>
              <ChevronLeft className="h-3 w-3" />
            </Button>
            <Button variant="ghost" size="icon" className="h-5 w-5" onClick={() => setSelected(Math.min(23, selected + 1))}>
              <ChevronRight className="h-3 w-3" />
            </Button>
          </div>
        </div>
        <div className="flex gap-px h-10">
          {VIDEO_FRAMES.map((f, i) => (
            <button
              key={f.id}
              className={`flex-1 rounded-sm relative cursor-pointer transition-all ${i === selected ? "ring-1 ring-primary" : ""}`}
              style={{
                background: f.flagged
                  ? `hsl(var(--severity-critical) / ${0.15 + f.anomaly / 200})`
                  : `hsl(var(--severity-authentic) / ${0.05 + f.anomaly / 300})`,
              }}
              onClick={() => setSelected(i)}
            >
              <div
                className="absolute bottom-0 left-0 right-0 rounded-b-sm"
                style={{
                  height: `${f.anomaly}%`,
                  background: f.flagged ? "hsl(var(--severity-critical) / 0.6)" : "hsl(var(--severity-authentic) / 0.3)",
                }}
              />
            </button>
          ))}
        </div>
        <div className="flex justify-between mt-1">
          <span className="text-[9px] text-muted-foreground">00:04</span>
          <Badge variant="critical" className="text-[8px]">Manipulated: 00:12–00:20</Badge>
          <span className="text-[9px] text-muted-foreground">00:27</span>
        </div>
      </div>
    </div>
  );
};

/* ───────── AUDIO: waveform ───────── */
const AudioSuspicion = () => (
  <div className="flex flex-col gap-3 flex-1">
    <div className="bg-secondary/30 rounded-lg p-4">
      <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-2">Audio Waveform</p>
      <div className="flex items-end gap-px h-20">
        {AUDIO_SEGMENTS.map((seg) => (
          <div
            key={seg.id}
            className="flex-1 rounded-t-sm transition-all"
            style={{
              height: `${seg.amplitude * 100}%`,
              background: seg.flagged ? "hsl(var(--severity-critical) / 0.7)" : "hsl(var(--primary) / 0.4)",
            }}
          />
        ))}
      </div>
      <div className="flex justify-between mt-1.5">
        <span className="text-[9px] text-muted-foreground">0:00</span>
        <Badge variant="critical" className="text-[8px]">Voice clone detected: 0:18–0:31</Badge>
        <span className="text-[9px] text-muted-foreground">0:45</span>
      </div>
    </div>
    <div className="space-y-1.5">
      {[
        { label: "Voice pitch anomaly", severity: "critical" as const, score: 91 },
        { label: "Background noise splice", severity: "high" as const, score: 74 },
        { label: "Compression artifact", severity: "medium" as const, score: 56 },
      ].map((s) => (
        <div key={s.label} className="flex items-center justify-between text-xs py-1.5 px-2 rounded bg-secondary/30">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full" style={{ background: sColor[s.severity] }} />
            <span className="text-foreground">{s.label}</span>
          </div>
          <Badge variant={s.severity} className="text-[9px]">{s.score}%</Badge>
        </div>
      ))}
    </div>
  </div>
);

/* ───────── TEXT: suspicion list ───────── */
const TextSuspicion = () => (
  <div className="space-y-2 flex-1">
    {TEXT_SUSPICIONS.map((s) => (
      <div key={s.id} className="p-3 rounded-lg bg-secondary/30 border border-border/30">
        <div className="flex items-center justify-between mb-1">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full" style={{ background: sColor[s.severity] }} />
            <span className="text-xs font-medium text-foreground">{s.label}</span>
          </div>
          <Badge variant={s.severity} className="text-[9px]">{s.score}%</Badge>
        </div>
        <p className="text-[11px] text-muted-foreground pl-4">{s.detail}</p>
      </div>
    ))}
  </div>
);

/* ───────── MAIN PANEL ───────── */
const SuspicionPanel = ({ result }: Props) => {
  const titles: Record<string, string> = {
    image: "Manipulated Regions",
    video: "Manipulation Timeline",
    audio: "Audio Anomalies",
    text: "Content Suspicions",
  };

  return (
    <Card className="glass flex flex-col">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold flex items-center gap-2">
          <Crosshair className="h-4 w-4 text-severity-critical" />
          {titles[result.mediaType] || "Areas of Suspicion"}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex-1 flex flex-col">
        {result.mediaType === "image" && <ImageSuspicion />}
        {result.mediaType === "video" && <VideoSuspicion />}
        {result.mediaType === "audio" && <AudioSuspicion />}
        {result.mediaType === "text" && <TextSuspicion />}
      </CardContent>
    </Card>
  );
};

export default SuspicionPanel;
