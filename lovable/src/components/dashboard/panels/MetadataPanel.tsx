import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Info } from "lucide-react";
import type { AnalysisResult } from "@/pages/Index";

const VIDEO_META = [
  { key: "Format", value: "H.264/AVC", flag: null },
  { key: "Resolution", value: "1920×1080", flag: null },
  { key: "Frame Rate", value: "29.97 fps", flag: null },
  { key: "Bit Rate", value: "8.2 Mbps", flag: null },
  { key: "Duration", value: "0:32", flag: null },
  { key: "Color Space", value: "YUV 4:2:0", flag: null },
  { key: "Created", value: "2026-03-08 14:23 UTC", flag: null },
  { key: "Modified", value: "2026-03-09 02:41 UTC", flag: "medium" as const },
  { key: "Software", value: "Unknown (stripped)", flag: "critical" as const },
  { key: "EXIF Integrity", value: "Partial — 3 fields missing", flag: "medium" as const },
];

const IMAGE_META = [
  { key: "Format", value: "JPEG", flag: null },
  { key: "Resolution", value: "4032×3024", flag: null },
  { key: "Color Depth", value: "24-bit", flag: null },
  { key: "File Size", value: "3.8 MB", flag: null },
  { key: "Camera", value: "iPhone 15 Pro", flag: null },
  { key: "Created", value: "2026-03-10 09:15 UTC", flag: null },
  { key: "Modified", value: "2026-03-10 11:42 UTC", flag: "medium" as const },
  { key: "GPS", value: "-37.8136, 144.9631", flag: null },
  { key: "Software", value: "Adobe Photoshop 2026", flag: "critical" as const },
  { key: "EXIF Integrity", value: "Complete", flag: null },
];

const AUDIO_META = [
  { key: "Format", value: "AAC-LC", flag: null },
  { key: "Sample Rate", value: "44100 Hz", flag: null },
  { key: "Channels", value: "Stereo", flag: null },
  { key: "Bit Rate", value: "256 kbps", flag: null },
  { key: "Duration", value: "0:45", flag: null },
  { key: "Created", value: "2026-03-07 18:30 UTC", flag: null },
  { key: "Modified", value: "2026-03-08 01:12 UTC", flag: "medium" as const },
  { key: "Encoder", value: "Unknown", flag: "critical" as const },
  { key: "Spectral Signature", value: "Synthetic markers", flag: "critical" as const },
];

const TEXT_META = [
  { key: "Type", value: "Text Query", flag: null },
  { key: "Word Count", value: "7 words", flag: null },
  { key: "Language", value: "English", flag: null },
  { key: "Sources Found", value: "14 references", flag: null },
  { key: "Conflicting Sources", value: "4 detected", flag: "medium" as const },
  { key: "Oldest Source", value: "2h ago", flag: null },
  { key: "Newest Source", value: "12m ago", flag: null },
  { key: "AI-Generated Content", value: "2 sources flagged", flag: "critical" as const },
];

const META_MAP: Record<string, typeof VIDEO_META> = {
  video: VIDEO_META,
  image: IMAGE_META,
  audio: AUDIO_META,
  text: TEXT_META,
};

interface Props { result: AnalysisResult; }

const MetadataPanel = ({ result }: Props) => {
  const data = META_MAP[result.mediaType] || TEXT_META;

  return (
    <Card className="glass flex flex-col">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold flex items-center gap-2">
          <Info className="h-4 w-4 text-primary" />
          Metadata
          <Badge variant="secondary" className="text-[8px] ml-auto uppercase">{result.mediaType}</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex-1 p-0 min-h-0">
        <ScrollArea className="h-full max-h-[calc(50vh-5rem)]">
          <div className="px-4 pb-4">
            {result.fileName && (
              <div className="flex justify-between items-center py-2 text-sm border-b border-border/30 bg-primary/5 px-2 rounded mb-1">
                <span className="text-muted-foreground text-xs">File</span>
                <span className="font-mono text-xs text-primary">{result.fileName}</span>
              </div>
            )}
            {data.map((item, i) => (
              <div
                key={item.key}
                className={`flex justify-between items-center py-2 text-sm border-b border-border/30 last:border-0 ${
                  i % 2 === 0 ? "bg-secondary/10" : ""
                }`}
              >
                <span className="text-muted-foreground text-xs">{item.key}</span>
                <span className="font-mono text-xs text-foreground flex items-center gap-1.5">
                  {item.value}
                  {item.flag && (
                    <Badge variant={item.flag === "critical" ? "critical" : "medium"} className="text-[8px] px-1">
                      {item.flag === "critical" ? "!" : "?"}
                    </Badge>
                  )}
                </span>
              </div>
            ))}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
};

export default MetadataPanel;
