import { useState } from "react";
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import UploadScreen from "@/components/dashboard/UploadScreen";
import AnalysisGrid from "@/components/dashboard/AnalysisGrid";

export type MediaType = "video" | "image" | "audio" | "text";

export interface AnalysisResult {
  query: string;
  mediaType: MediaType;
  fileName?: string;
  fileSize?: string;
  duration?: string;
  verdict: "manipulated" | "uncertain" | "authentic";
  confidence: number;
  summary: string;
}

const MOCK_RESULTS: Record<MediaType, AnalysisResult> = {
  video: {
    query: "suspect_clip.mp4",
    mediaType: "video",
    fileName: "suspect_clip.mp4",
    fileSize: "24.3 MB",
    duration: "0:32",
    verdict: "manipulated",
    confidence: 87,
    summary: "Temporal artifacts suggest frame-level manipulation between 00:12–00:20. Metadata indicates post-processing with known deepfake toolchain.",
  },
  image: {
    query: "photo_evidence.jpg",
    mediaType: "image",
    fileName: "photo_evidence.jpg",
    fileSize: "3.8 MB",
    verdict: "manipulated",
    confidence: 92,
    summary: "Face region shows pixel-level inconsistencies. Background lighting doesn't match facial illumination. Adobe Photoshop artifacts detected in EXIF data.",
  },
  audio: {
    query: "voice_recording.mp3",
    mediaType: "audio",
    fileName: "voice_recording.mp3",
    fileSize: "1.2 MB",
    duration: "0:45",
    verdict: "manipulated",
    confidence: 83,
    summary: "Spectral analysis reveals synthetic voice markers between 0:18–0:31. Pitch patterns are inconsistent with natural speech.",
  },
  text: {
    query: "Did Melbourne have an earthquake recently?",
    mediaType: "text",
    verdict: "uncertain",
    confidence: 64,
    summary: "Mixed signals detected. Some sources report minor seismic activity while others amplify unverified claims. Inconsistent timestamps and sourcing patterns found.",
  },
};

const Index = () => {
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [technicalMode, setTechnicalMode] = useState(false);

  const handleAnalyze = (input: string, type: MediaType) => {
    setTimeout(() => {
      setResult({ ...MOCK_RESULTS[type], query: input });
    }, 1500);
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <DashboardHeader
        technicalMode={technicalMode}
        onToggleMode={() => setTechnicalMode(!technicalMode)}
        onReset={result ? () => setResult(null) : undefined}
      />
      <main className="flex-1 p-3 lg:p-4">
        {!result ? (
          <UploadScreen onAnalyze={handleAnalyze} />
        ) : (
          <AnalysisGrid result={result} technicalMode={technicalMode} />
        )}
      </main>
    </div>
  );
};

export default Index;
