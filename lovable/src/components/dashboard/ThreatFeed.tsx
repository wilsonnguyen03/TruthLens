import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { FileVideo, FileImage, FileAudio, ExternalLink } from "lucide-react";

const threats = [
  { id: 1, title: "Deepfake video of public official circulating on X", severity: "critical" as const, type: "video", time: "4m ago", confidence: 94, platform: "X/Twitter" },
  { id: 2, title: "Manipulated satellite imagery in news article", severity: "high" as const, type: "image", time: "12m ago", confidence: 87, platform: "News Sites" },
  { id: 3, title: "AI-generated audio clip impersonating journalist", severity: "critical" as const, type: "audio", time: "23m ago", confidence: 91, platform: "WhatsApp" },
  { id: 4, title: "Face-swapped video in political campaign ad", severity: "medium" as const, type: "video", time: "1h ago", confidence: 76, platform: "YouTube" },
  { id: 5, title: "Altered photograph with removed context", severity: "low" as const, type: "image", time: "2h ago", confidence: 62, platform: "Facebook" },
  { id: 6, title: "Synthetic voice clone used in scam call recording", severity: "high" as const, type: "audio", time: "3h ago", confidence: 85, platform: "Telegram" },
];

const typeIcons = { video: FileVideo, image: FileImage, audio: FileAudio };

const ThreatFeed = () => {
  return (
    <Card className="glass h-full">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base font-semibold">Live Threat Feed</CardTitle>
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-severity-critical animate-pulse-glow" />
            <span className="text-[10px] text-muted-foreground">Live</span>
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <ScrollArea className="h-[400px]">
          <div className="space-y-0">
            {threats.map((threat) => {
              const TypeIcon = typeIcons[threat.type as keyof typeof typeIcons];
              return (
                <div
                  key={threat.id}
                  className="px-6 py-3 border-b border-border/50 hover:bg-secondary/30 transition-colors cursor-pointer group"
                >
                  <div className="flex items-start gap-3">
                    <div className="h-8 w-8 rounded-lg bg-secondary flex items-center justify-center shrink-0 mt-0.5">
                      <TypeIcon className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <Badge variant={threat.severity} className="text-[9px]">
                          {threat.severity}
                        </Badge>
                        <span className="text-[10px] text-muted-foreground">{threat.time}</span>
                      </div>
                      <p className="text-sm text-foreground leading-snug line-clamp-2 group-hover:text-primary transition-colors">
                        {threat.title}
                      </p>
                      <div className="flex items-center gap-3 mt-1.5">
                        <span className="text-[10px] font-mono text-muted-foreground">
                          {threat.confidence}% conf
                        </span>
                        <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                          <ExternalLink className="h-2.5 w-2.5" />
                          {threat.platform}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
};

export default ThreatFeed;
