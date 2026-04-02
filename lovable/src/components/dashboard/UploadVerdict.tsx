import { useState, useCallback } from "react";
import { Upload, FileImage, FileVideo, FileAudio, AlertTriangle, CheckCircle, HelpCircle, X } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";

type Verdict = "manipulated" | "uncertain" | "authentic" | null;
type AnalysisState = "idle" | "uploading" | "analyzing" | "complete";

const MOCK_RESULT = {
  verdict: "manipulated" as Verdict,
  confidence: 87,
  summary: "Multiple inconsistencies detected in facial region. Temporal artifacts suggest frame-level manipulation between 00:12–00:18. Metadata indicates post-processing with known deepfake toolchain.",
  models: ["FaceForensics++", "EfficientNet-B4", "XceptionNet"],
  mediaType: "video" as const,
  fileName: "suspect_clip.mp4",
  fileSize: "24.3 MB",
  duration: "0:32",
};

const verdictConfig = {
  manipulated: {
    label: "Likely Manipulated",
    icon: AlertTriangle,
    badgeVariant: "critical" as const,
    glowClass: "glow-danger",
    color: "text-severity-critical",
  },
  uncertain: {
    label: "Uncertain",
    icon: HelpCircle,
    badgeVariant: "medium" as const,
    glowClass: "glow-warning",
    color: "text-severity-medium",
  },
  authentic: {
    label: "Likely Authentic",
    icon: CheckCircle,
    badgeVariant: "authentic" as const,
    glowClass: "glow-primary",
    color: "text-severity-authentic",
  },
};

const UploadVerdict = () => {
  const [state, setState] = useState<AnalysisState>("idle");
  const [progress, setProgress] = useState(0);
  const [dragOver, setDragOver] = useState(false);

  const simulateAnalysis = useCallback(() => {
    setState("uploading");
    setProgress(0);
    const uploadInterval = setInterval(() => {
      setProgress((p) => {
        if (p >= 40) {
          clearInterval(uploadInterval);
          setState("analyzing");
          const analyzeInterval = setInterval(() => {
            setProgress((p2) => {
              if (p2 >= 100) {
                clearInterval(analyzeInterval);
                setState("complete");
                return 100;
              }
              return p2 + 2;
            });
          }, 60);
          return 40;
        }
        return p + 4;
      });
    }, 50);
  }, []);

  const reset = () => {
    setState("idle");
    setProgress(0);
  };

  if (state === "idle") {
    return (
      <Card
        className={`glass transition-all cursor-pointer group ${dragOver ? "border-primary glow-primary" : "hover:border-primary/40"}`}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => { e.preventDefault(); setDragOver(false); simulateAnalysis(); }}
        onClick={simulateAnalysis}
      >
        <CardContent className="flex flex-col items-center justify-center py-16 gap-4">
          <div className="h-16 w-16 rounded-2xl bg-secondary flex items-center justify-center group-hover:bg-primary/10 transition-colors">
            <Upload className="h-7 w-7 text-muted-foreground group-hover:text-primary transition-colors" />
          </div>
          <div className="text-center">
            <p className="text-foreground font-medium">
              Drop media here or click to upload
            </p>
            <p className="text-sm text-muted-foreground mt-1">
              Supports images, video, and audio files up to 500MB
            </p>
          </div>
          <div className="flex gap-6 mt-2">
            {[
              { icon: FileImage, label: "Images" },
              { icon: FileVideo, label: "Video" },
              { icon: FileAudio, label: "Audio" },
            ].map(({ icon: Icon, label }) => (
              <div key={label} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Icon className="h-3.5 w-3.5" />
                {label}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (state === "uploading" || state === "analyzing") {
    return (
      <Card className="glass">
        <CardContent className="flex flex-col items-center justify-center py-16 gap-4">
          <div className="relative h-20 w-20">
            <div className="absolute inset-0 rounded-full border-2 border-primary/20" />
            <svg className="h-20 w-20 -rotate-90" viewBox="0 0 80 80">
              <circle
                cx="40" cy="40" r="36"
                fill="none"
                stroke="hsl(var(--primary))"
                strokeWidth="3"
                strokeDasharray={`${2 * Math.PI * 36}`}
                strokeDashoffset={`${2 * Math.PI * 36 * (1 - progress / 100)}`}
                strokeLinecap="round"
                className="transition-all duration-200"
              />
            </svg>
            <span className="absolute inset-0 flex items-center justify-center text-sm font-mono text-primary">
              {progress}%
            </span>
          </div>
          <div className="text-center">
            <p className="text-foreground font-medium">
              {state === "uploading" ? "Uploading..." : "Analyzing media..."}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              {state === "analyzing" ? "Running detection models" : "Preparing file"}
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Complete state
  const config = verdictConfig[MOCK_RESULT.verdict!];
  const VerdictIcon = config.icon;

  return (
    <Card className={`glass ${config.glowClass}`}>
      <CardContent className="p-6">
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className={`h-12 w-12 rounded-xl bg-secondary flex items-center justify-center ${config.color}`}>
              <VerdictIcon className="h-6 w-6" />
            </div>
            <div>
              <Badge variant={config.badgeVariant} className="mb-1">
                {config.label}
              </Badge>
              <p className="text-sm text-muted-foreground">
                {MOCK_RESULT.confidence}% confidence across {MOCK_RESULT.models.length} models
              </p>
            </div>
          </div>
          <Button variant="ghost" size="icon" onClick={reset} className="text-muted-foreground hover:text-foreground">
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Confidence bar */}
        <div className="mb-4">
          <div className="flex justify-between text-xs text-muted-foreground mb-1.5">
            <span>Confidence Score</span>
            <span className={`font-mono ${config.color}`}>{MOCK_RESULT.confidence}%</span>
          </div>
          <Progress value={MOCK_RESULT.confidence} className="h-2" />
        </div>

        {/* Summary */}
        <p className="text-sm text-secondary-foreground leading-relaxed mb-4">
          {MOCK_RESULT.summary}
        </p>

        {/* File info */}
        <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
          <span className="flex items-center gap-1"><FileVideo className="h-3 w-3" />{MOCK_RESULT.fileName}</span>
          <span>{MOCK_RESULT.fileSize}</span>
          <span>{MOCK_RESULT.duration}</span>
          <div className="flex gap-1 ml-auto">
            {MOCK_RESULT.models.map((m) => (
              <Badge key={m} variant="secondary" className="text-[10px]">{m}</Badge>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default UploadVerdict;
