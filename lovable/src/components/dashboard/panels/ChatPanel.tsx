import { useState, useRef, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { MessageCircle, Send, Bot, User } from "lucide-react";
import type { AnalysisResult } from "@/pages/Index";

interface Message {
  role: "user" | "assistant";
  content: string;
}

const INITIAL_RESPONSES: Record<string, string[]> = {
  manipulated: [
    "I've detected multiple manipulation indicators in this media. The primary area of concern is the facial region, where pixel-level artifacts suggest deepfake processing.",
    "The temporal consistency analysis shows frame-level discontinuities between 00:12–00:18, which is a common pattern in spliced video.",
  ],
  uncertain: [
    "The analysis shows mixed signals. Some indicators suggest potential manipulation, but the confidence level isn't high enough for a definitive verdict.",
    "I recommend cross-referencing with additional sources and checking the original publication context.",
  ],
  authentic: [
    "This media appears to be authentic based on our analysis. All detection models show low manipulation probability.",
  ],
};

const MOCK_REPLIES = [
  "Based on the analysis, the most suspicious region is the facial area where lighting inconsistencies suggest post-processing.",
  "The metadata shows the file was modified 12 hours after creation, and the software field has been stripped — both are red flags.",
  "I'd recommend checking the original source and comparing with cached versions from web archives.",
  "The noise level spike between frames 9-17 is a strong indicator of re-encoding in that segment.",
];

interface Props {
  result: AnalysisResult;
}

const ChatPanel = ({ result }: Props) => {
  const [messages, setMessages] = useState<Message[]>([
    { role: "assistant", content: INITIAL_RESPONSES[result.verdict]?.[0] || "Analysis complete. Ask me anything about the results." },
  ]);
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const replyIndex = useRef(0);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = () => {
    if (!input.trim()) return;
    const userMsg: Message = { role: "user", content: input.trim() };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");

    // Simulate response
    setTimeout(() => {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: MOCK_REPLIES[replyIndex.current % MOCK_REPLIES.length] },
      ]);
      replyIndex.current++;
    }, 800);
  };

  return (
    <Card className="glass flex flex-col">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold flex items-center gap-2">
          <MessageCircle className="h-4 w-4 text-primary" />
          AI Assistant
        </CardTitle>
      </CardHeader>
      <CardContent className="flex-1 flex flex-col p-0 min-h-0">
        <ScrollArea className="flex-1 px-4" ref={scrollRef}>
          <div className="space-y-3 py-3">
            {messages.map((msg, i) => (
              <div key={i} className={`flex gap-2 ${msg.role === "user" ? "justify-end" : ""}`}>
                {msg.role === "assistant" && (
                  <div className="h-6 w-6 rounded-full bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                    <Bot className="h-3.5 w-3.5 text-primary" />
                  </div>
                )}
                <div
                  className={`rounded-lg px-3 py-2 text-xs leading-relaxed max-w-[85%] ${
                    msg.role === "user"
                      ? "bg-primary text-primary-foreground"
                      : "bg-secondary/50 text-foreground"
                  }`}
                >
                  {msg.content}
                </div>
                {msg.role === "user" && (
                  <div className="h-6 w-6 rounded-full bg-secondary flex items-center justify-center shrink-0 mt-0.5">
                    <User className="h-3.5 w-3.5 text-muted-foreground" />
                  </div>
                )}
              </div>
            ))}
          </div>
        </ScrollArea>
        <div className="p-3 border-t border-border/30">
          <div className="flex gap-2">
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSend()}
              placeholder="Ask about this analysis..."
              className="h-8 text-xs bg-secondary/30"
            />
            <Button size="icon" className="h-8 w-8 shrink-0" onClick={handleSend} disabled={!input.trim()}>
              <Send className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default ChatPanel;
