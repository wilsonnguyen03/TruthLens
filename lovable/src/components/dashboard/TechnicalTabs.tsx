import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, RadarChart, PolarGrid, PolarAngleAxis, Radar, LineChart, Line, CartesianGrid } from "recharts";

const MODEL_DATA = [
  { model: "XceptionNet", confidence: 91, precision: 0.94, recall: 0.89, f1: 0.91 },
  { model: "EfficientNet-B4", confidence: 87, precision: 0.91, recall: 0.84, f1: 0.87 },
  { model: "FaceForensics++", confidence: 83, precision: 0.88, recall: 0.79, f1: 0.83 },
  { model: "CLIP-DF", confidence: 79, precision: 0.85, recall: 0.74, f1: 0.79 },
];

const RADAR_DATA = [
  { metric: "Face", XceptionNet: 95, EfficientNet: 88 },
  { metric: "Background", XceptionNet: 72, EfficientNet: 81 },
  { metric: "Audio Sync", XceptionNet: 60, EfficientNet: 65 },
  { metric: "Temporal", XceptionNet: 88, EfficientNet: 78 },
  { metric: "Compression", XceptionNet: 55, EfficientNet: 70 },
  { metric: "Metadata", XceptionNet: 90, EfficientNet: 85 },
];

const METADATA = [
  { key: "Format", value: "H.264/AVC" },
  { key: "Resolution", value: "1920×1080" },
  { key: "Frame Rate", value: "29.97 fps" },
  { key: "Bit Rate", value: "8.2 Mbps" },
  { key: "Color Space", value: "YUV 4:2:0" },
  { key: "Created", value: "2026-03-08 14:23:07 UTC" },
  { key: "Modified", value: "2026-03-09 02:41:19 UTC" },
  { key: "Software", value: "Unknown (stripped)" },
  { key: "GPS Data", value: "Not present" },
  { key: "EXIF Integrity", value: "Partial — 3 fields missing" },
];

const NOISE_DATA = Array.from({ length: 30 }, (_, i) => ({
  frame: i + 1,
  noiseLevel: 20 + Math.random() * 15 + (i >= 8 && i <= 16 ? 25 + Math.random() * 15 : 0),
  expected: 25 + Math.random() * 5,
}));

const TechnicalTabs = () => {
  return (
    <Card className="glass">
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-semibold">Technical Analysis</CardTitle>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="models">
          <TabsList className="bg-secondary/50 w-full justify-start">
            <TabsTrigger value="models" className="text-xs">Model Results</TabsTrigger>
            <TabsTrigger value="benchmarks" className="text-xs">Benchmarks</TabsTrigger>
            <TabsTrigger value="metadata" className="text-xs">Metadata</TabsTrigger>
            <TabsTrigger value="compression" className="text-xs">Noise Analysis</TabsTrigger>
          </TabsList>

          <TabsContent value="models" className="mt-4 space-y-4">
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={MODEL_DATA} layout="vertical" margin={{ left: 10 }}>
                  <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                  <YAxis type="category" dataKey="model" tick={{ fontSize: 11, fill: "hsl(var(--foreground))" }} width={120} />
                  <Tooltip
                    contentStyle={{
                      background: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                  />
                  <Bar dataKey="confidence" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {MODEL_DATA.map((m) => (
                <div key={m.model} className="bg-secondary/50 rounded-lg p-3 text-center">
                  <p className="text-[10px] text-muted-foreground mb-1 truncate">{m.model}</p>
                  <p className="text-lg font-mono font-bold text-foreground">{m.confidence}%</p>
                  <div className="flex justify-center gap-2 mt-1">
                    <span className="text-[9px] text-muted-foreground">P:{m.precision}</span>
                    <span className="text-[9px] text-muted-foreground">R:{m.recall}</span>
                  </div>
                </div>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="benchmarks" className="mt-4">
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={RADAR_DATA}>
                  <PolarGrid stroke="hsl(var(--border))" />
                  <PolarAngleAxis dataKey="metric" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                  <Radar name="XceptionNet" dataKey="XceptionNet" stroke="hsl(var(--primary))" fill="hsl(var(--primary))" fillOpacity={0.15} />
                  <Radar name="EfficientNet" dataKey="EfficientNet" stroke="hsl(var(--accent))" fill="hsl(var(--accent))" fillOpacity={0.1} />
                  <Tooltip
                    contentStyle={{
                      background: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </div>
            <div className="flex gap-4 justify-center mt-2">
              <div className="flex items-center gap-1.5 text-xs">
                <span className="h-2 w-2 rounded-full bg-primary" />
                XceptionNet
              </div>
              <div className="flex items-center gap-1.5 text-xs">
                <span className="h-2 w-2 rounded-full bg-accent" />
                EfficientNet-B4
              </div>
            </div>
          </TabsContent>

          <TabsContent value="metadata" className="mt-4">
            <div className="space-y-0 rounded-lg border border-border overflow-hidden">
              {METADATA.map((item, i) => (
                <div
                  key={item.key}
                  className={`flex justify-between items-center px-4 py-2.5 text-sm ${
                    i % 2 === 0 ? "bg-secondary/30" : ""
                  }`}
                >
                  <span className="text-muted-foreground font-medium">{item.key}</span>
                  <span className="font-mono text-foreground text-xs">
                    {item.value}
                    {item.key === "EXIF Integrity" && (
                      <Badge variant="medium" className="ml-2 text-[9px]">Warning</Badge>
                    )}
                    {item.key === "Software" && (
                      <Badge variant="critical" className="ml-2 text-[9px]">Suspicious</Badge>
                    )}
                  </span>
                </div>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="compression" className="mt-4">
            <div className="mb-3">
              <p className="text-xs text-muted-foreground">
                Noise level anomalies indicate potential re-encoding or splicing between frames 9–17.
              </p>
            </div>
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={NOISE_DATA}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="frame" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} label={{ value: "Frame", position: "insideBottom", offset: -5, fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                  <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} label={{ value: "Noise Level", angle: -90, position: "insideLeft", fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                  <Tooltip
                    contentStyle={{
                      background: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                  />
                  <Line type="monotone" dataKey="expected" stroke="hsl(var(--muted-foreground))" strokeDasharray="5 5" strokeWidth={1} dot={false} name="Expected" />
                  <Line type="monotone" dataKey="noiseLevel" stroke="hsl(var(--severity-critical))" strokeWidth={2} dot={false} name="Observed" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
};

export default TechnicalTabs;
