import { Shield, Eye, EyeOff, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface DashboardHeaderProps {
  technicalMode: boolean;
  onToggleMode: () => void;
  onReset?: () => void;
}

const DashboardHeader = ({ technicalMode, onToggleMode, onReset }: DashboardHeaderProps) => {
  return (
    <header className="glass border-b border-border/50 px-4 lg:px-6 py-2.5 flex items-center justify-between sticky top-0 z-50">
      <div className="flex items-center gap-3">
        <Shield className="h-7 w-7 text-primary" />
        <div>
          <h1 className="text-base font-bold tracking-tight text-foreground">VERITAS</h1>
          <p className="text-[9px] uppercase tracking-[0.2em] text-muted-foreground">Media Authenticity Intelligence</p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {onReset && (
          <Button variant="ghost" size="sm" onClick={onReset} className="gap-1.5 text-xs text-muted-foreground hover:text-foreground">
            <RotateCcw className="h-3.5 w-3.5" />
            New Analysis
          </Button>
        )}
        <Badge variant={technicalMode ? "default" : "secondary"} className="text-[9px] uppercase tracking-wider">
          {technicalMode ? "Technical" : "Simple"}
        </Badge>
        <Button variant="ghost" size="sm" onClick={onToggleMode} className="gap-1.5 text-xs text-muted-foreground hover:text-foreground">
          {technicalMode ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          {technicalMode ? "Simple" : "Technical"}
        </Button>
      </div>
    </header>
  );
};

export default DashboardHeader;
