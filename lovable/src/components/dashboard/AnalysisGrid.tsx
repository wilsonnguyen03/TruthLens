import type { AnalysisResult } from "@/pages/Index";
import VerdictPanel from "@/components/dashboard/panels/VerdictPanel";
import MetadataPanel from "@/components/dashboard/panels/MetadataPanel";
import SuspicionPanel from "@/components/dashboard/panels/SuspicionPanel";
import TechnicalPanel from "@/components/dashboard/panels/TechnicalPanel";
import ChatPanel from "@/components/dashboard/panels/ChatPanel";
import PopularityPanel from "@/components/dashboard/panels/PopularityPanel";

interface AnalysisGridProps {
  result: AnalysisResult;
  technicalMode: boolean;
}

const AnalysisGrid = ({ result, technicalMode }: AnalysisGridProps) => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 lg:gap-4 h-[calc(100vh-4.5rem)]">
      {/* Row 1 */}
      <VerdictPanel result={result} />
      <MetadataPanel result={result} />
      <SuspicionPanel result={result} />

      {/* Row 2 */}
      <TechnicalPanel result={result} technicalMode={technicalMode} />
      <ChatPanel result={result} />
      <PopularityPanel result={result} />
    </div>
  );
};

export default AnalysisGrid;
