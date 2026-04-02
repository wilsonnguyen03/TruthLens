import { useState, useCallback } from "react";
import { Upload, FileImage, FileVideo, FileAudio, Type, Search, ArrowRight, Loader2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { MediaType } from "@/pages/Index";

interface UploadScreenProps {
  onAnalyze: (input: string, type: MediaType) => void;
}

const mediaTypes: { type: MediaType; icon: typeof FileImage; label: string }[] = [
  { type: "image", icon: FileImage, label: "Image" },
  { type: "video", icon: FileVideo, label: "Video" },
  { type: "audio", icon: FileAudio, label: "Audio" },
];

const UploadScreen = ({ onAnalyze }: UploadScreenProps) => {
  const [textQuery, setTextQuery] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const [loading, setLoading] = useState(false);
  const [selectedType, setSelectedType] = useState<MediaType>("video");

  const handleSubmit = useCallback(() => {
    if (!textQuery.trim()) return;
    setLoading(true);
    onAnalyze(textQuery.trim(), "text");
  }, [textQuery, onAnalyze]);

  const handleFileDrop = useCallback(() => {
    setLoading(true);
    onAnalyze("uploaded_media", selectedType);
  }, [onAnalyze, selectedType]);

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center min-h-[70vh]">
        <div className="text-center space-y-4">
          <Loader2 className="h-12 w-12 text-primary animate-spin mx-auto" />
          <p className="text-foreground font-medium">Analyzing content...</p>
          <p className="text-sm text-muted-foreground">Running detection models</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex items-center justify-center min-h-[70vh]">
      <div className="w-full max-w-2xl space-y-6">
        <div className="text-center space-y-2">
          <h2 className="text-3xl font-bold text-foreground tracking-tight">Analyze Any Media</h2>
          <p className="text-muted-foreground">Upload a file or ask a question to check for manipulation</p>
        </div>

        {/* Text query */}
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
          <Input
            value={textQuery}
            onChange={(e) => setTextQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
            placeholder='Ask anything... e.g. "Did Melbourne have an earthquake recently?"'
            className="pl-12 pr-14 h-14 text-base bg-card border-border/50 rounded-xl"
          />
          <Button
            size="icon"
            className="absolute right-2 top-1/2 -translate-y-1/2 h-10 w-10 rounded-lg"
            onClick={handleSubmit}
            disabled={!textQuery.trim()}
          >
            <ArrowRight className="h-5 w-5" />
          </Button>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex-1 h-px bg-border" />
          <span className="text-xs text-muted-foreground uppercase tracking-wider">or upload media</span>
          <div className="flex-1 h-px bg-border" />
        </div>

        {/* Media type selector */}
        <div className="flex justify-center gap-2">
          {mediaTypes.map(({ type, icon: Icon, label }) => (
            <Button
              key={type}
              variant={selectedType === type ? "default" : "secondary"}
              size="sm"
              className="gap-1.5 text-xs"
              onClick={() => setSelectedType(type)}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </Button>
          ))}
        </div>

        {/* Drop zone */}
        <Card
          className={`glass transition-all cursor-pointer group ${dragOver ? "border-primary glow-primary" : "hover:border-primary/40"}`}
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => { e.preventDefault(); setDragOver(false); handleFileDrop(); }}
          onClick={handleFileDrop}
        >
          <CardContent className="flex flex-col items-center justify-center py-12 gap-3">
            <div className="h-14 w-14 rounded-2xl bg-secondary flex items-center justify-center group-hover:bg-primary/10 transition-colors">
              <Upload className="h-6 w-6 text-muted-foreground group-hover:text-primary transition-colors" />
            </div>
            <p className="text-foreground font-medium">
              Drop {selectedType} here or click to upload
            </p>
            <p className="text-xs text-muted-foreground">
              Supports files up to 500MB · Analysis adapts to media type
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default UploadScreen;
