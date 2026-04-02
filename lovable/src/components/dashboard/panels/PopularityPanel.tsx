import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { TrendingUp, Globe, ExternalLink, Share2, MapPin } from "lucide-react";
import type { AnalysisResult } from "@/pages/Index";

/* ── Media spread data ── */
const SPREAD_DATA = [
  { platform: "X / Twitter", mentions: 1240, trend: "+340%", severity: "critical" as const },
  { platform: "Facebook", mentions: 890, trend: "+120%", severity: "high" as const },
  { platform: "TikTok", mentions: 2100, trend: "+580%", severity: "critical" as const },
  { platform: "Reddit", mentions: 340, trend: "+45%", severity: "medium" as const },
  { platform: "News Sites", mentions: 67, trend: "+12%", severity: "low" as const },
];

/* ── Text: geographic search data ── */
const GEO_REGIONS = [
  { region: "Australia", searches: 14200, pct: 100, flag: "🇦🇺" },
  { region: "United States", searches: 3400, pct: 24, flag: "🇺🇸" },
  { region: "United Kingdom", searches: 2100, pct: 15, flag: "🇬🇧" },
  { region: "India", searches: 1800, pct: 13, flag: "🇮🇳" },
  { region: "Canada", searches: 920, pct: 6, flag: "🇨🇦" },
  { region: "New Zealand", searches: 780, pct: 5, flag: "🇳🇿" },
];

const TREND_POINTS = [
  { label: "7d ago", value: 5 },
  { label: "6d", value: 8 },
  { label: "5d", value: 12 },
  { label: "4d", value: 18 },
  { label: "3d", value: 42 },
  { label: "2d", value: 78 },
  { label: "1d", value: 95 },
  { label: "Now", value: 100 },
];

const RELATED = [
  { title: "Reuters fact-check: Melbourne seismic claims", source: "reuters.com", time: "1h ago" },
  { title: "Similar claim debunked in 2024", source: "snopes.com", time: "archived" },
  { title: "Geoscience Australia official report", source: "ga.gov.au", time: "3h ago" },
];

const severityBar: Record<string, string> = {
  critical: "bg-severity-critical",
  high: "bg-severity-high",
  medium: "bg-severity-medium",
  low: "bg-severity-low",
};

interface Props { result: AnalysisResult; }

/* ───────── TEXT: Search popularity + geographic map ───────── */
const TextPopularity = () => {
  const maxSearches = GEO_REGIONS[0].searches;

  return (
    <div className="flex flex-col gap-3 flex-1 min-h-0">
      {/* Trend sparkline */}
      <div className="p-3 rounded-lg bg-secondary/30">
        <div className="flex items-center justify-between mb-2">
          <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Search Trend (7 days)</p>
          <Badge variant="critical" className="text-[8px]">Spiking</Badge>
        </div>
        <div className="flex items-end gap-1 h-12">
          {TREND_POINTS.map((pt) => (
            <div key={pt.label} className="flex-1 flex flex-col items-center gap-0.5">
              <div
                className="w-full rounded-t-sm bg-primary transition-all"
                style={{ height: `${pt.value}%`, opacity: 0.3 + (pt.value / 100) * 0.7 }}
              />
            </div>
          ))}
        </div>
        <div className="flex justify-between mt-1">
          <span className="text-[8px] text-muted-foreground">7d ago</span>
          <span className="text-[8px] text-muted-foreground">Now</span>
        </div>
      </div>

      {/* Geographic breakdown (map-style list) */}
      <ScrollArea className="flex-1">
        <div className="space-y-1.5">
          <p className="text-[10px] text-muted-foreground uppercase tracking-wider flex items-center gap-1">
            <MapPin className="h-3 w-3" /> Geographic Distribution
          </p>
          {GEO_REGIONS.map((g) => (
            <div key={g.region} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-foreground">{g.flag} {g.region}</span>
                <span className="font-mono text-muted-foreground text-[10px]">{g.searches.toLocaleString()}</span>
              </div>
              <div className="h-1.5 bg-secondary/50 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full bg-primary transition-all duration-700"
                  style={{ width: `${(g.searches / maxSearches) * 100}%` }}
                />
              </div>
            </div>
          ))}
        </div>

        {/* Related sources */}
        <div className="mt-3 space-y-1.5">
          <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Related Sources</p>
          {RELATED.map((r) => (
            <div key={r.title} className="flex items-start gap-2 p-2 rounded bg-secondary/20 hover:bg-secondary/40 transition-colors cursor-pointer">
              <ExternalLink className="h-3 w-3 text-muted-foreground mt-0.5 shrink-0" />
              <div className="min-w-0">
                <p className="text-[11px] text-foreground leading-tight truncate">{r.title}</p>
                <p className="text-[9px] text-muted-foreground">{r.source} · {r.time}</p>
              </div>
            </div>
          ))}
        </div>
      </ScrollArea>
    </div>
  );
};

/* ───────── MEDIA: Platform spread ───────── */
const MediaPopularity = () => {
  const maxMentions = Math.max(...SPREAD_DATA.map((d) => d.mentions));

  return (
    <div className="flex flex-col gap-3 flex-1 min-h-0">
      <div className="flex items-center gap-3 p-3 rounded-lg bg-secondary/30">
        <Share2 className="h-5 w-5 text-severity-high" />
        <div>
          <p className="text-xs text-muted-foreground">Viral Score</p>
          <p className="text-lg font-mono font-bold text-foreground">4,637 <span className="text-xs text-severity-high">mentions</span></p>
        </div>
        <Badge variant="critical" className="ml-auto text-[9px]">Trending</Badge>
      </div>

      <ScrollArea className="flex-1">
        <div className="space-y-2">
          <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Platform Breakdown</p>
          {SPREAD_DATA.map((p) => (
            <div key={p.platform} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <Globe className="h-3 w-3 text-muted-foreground" />
                  <span className="text-foreground">{p.platform}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-muted-foreground text-[10px]">{p.mentions.toLocaleString()}</span>
                  <Badge variant={p.severity} className="text-[8px] px-1">{p.trend}</Badge>
                </div>
              </div>
              <div className="h-1.5 bg-secondary/50 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full ${severityBar[p.severity]} transition-all duration-700`}
                  style={{ width: `${(p.mentions / maxMentions) * 100}%` }}
                />
              </div>
            </div>
          ))}
        </div>

        <div className="mt-3 space-y-1.5">
          <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Related Sources</p>
          {RELATED.map((r) => (
            <div key={r.title} className="flex items-start gap-2 p-2 rounded bg-secondary/20 hover:bg-secondary/40 transition-colors cursor-pointer">
              <ExternalLink className="h-3 w-3 text-muted-foreground mt-0.5 shrink-0" />
              <div className="min-w-0">
                <p className="text-[11px] text-foreground leading-tight truncate">{r.title}</p>
                <p className="text-[9px] text-muted-foreground">{r.source} · {r.time}</p>
              </div>
            </div>
          ))}
        </div>
      </ScrollArea>
    </div>
  );
};

/* ───────── MAIN PANEL ───────── */
const PopularityPanel = ({ result }: Props) => {
  const isText = result.mediaType === "text";

  return (
    <Card className="glass flex flex-col">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-severity-high" />
          {isText ? "Search Popularity & Geography" : "Popularity & Spread"}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex-1 flex flex-col p-4 pt-0 min-h-0">
        {isText ? <TextPopularity /> : <MediaPopularity />}
      </CardContent>
    </Card>
  );
};

export default PopularityPanel;
