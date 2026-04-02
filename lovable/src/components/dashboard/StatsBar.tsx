import { TrendingUp, ShieldAlert, FileSearch, Clock } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

const stats = [
  { label: "Scans Today", value: "1,247", icon: FileSearch, change: "+12%", trend: "up" },
  { label: "Threats Detected", value: "89", icon: ShieldAlert, change: "+23%", trend: "up" },
  { label: "Avg Confidence", value: "84.2%", icon: TrendingUp, change: "+1.4%", trend: "up" },
  { label: "Avg Response", value: "2.3s", icon: Clock, change: "-0.4s", trend: "down" },
];

const StatsBar = () => {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {stats.map((stat) => (
        <Card key={stat.label} className="glass">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
              <stat.icon className="h-5 w-5 text-primary" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] text-muted-foreground truncate">{stat.label}</p>
              <div className="flex items-baseline gap-2">
                <span className="text-xl font-bold font-mono text-foreground">{stat.value}</span>
                <span className={`text-[10px] font-mono ${stat.trend === "up" ? "text-severity-low" : "text-primary"}`}>
                  {stat.change}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
};

export default StatsBar;
