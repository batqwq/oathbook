import { useState } from 'react';
import { Check, Copy, Terminal } from 'lucide-react';

interface CliCommandBoxProps {
  command: string;
  title?: string;
  compact?: boolean;
}

export function CliCommandBox({
  command,
  title = 'gnokey CLI Command (onyx-1)',
  compact = false,
}: CliCommandBoxProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(command);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback for restricted clipboard contexts
      const textarea = document.createElement('textarea');
      textarea.value = command;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <div className="rounded-lg border border-[#D9CEBC] bg-[#1C1917] text-[#F5EFE6] overflow-hidden">
      <div className="flex items-center justify-between px-3 py-2 border-b border-[#2F2A26] bg-[#24201D]">
        <div className="flex items-center gap-2 text-xs font-mono text-[#CFC4B4]">
          <Terminal className="w-3.5 h-3.5 text-[#E08A4F]" />
          <span>{title}</span>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium bg-[#332D29] hover:bg-[#433B35] text-[#F5EFE6] transition-colors cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-[#58C48B]" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>Copy CLI</span>
            </>
          )}
        </button>
      </div>
      <pre
        className={`${
          compact ? 'p-3 text-[11px]' : 'p-3.5 text-xs'
        } font-mono leading-relaxed overflow-x-auto text-[#ECE4D8] whitespace-pre`}
      >
        <code>{command}</code>
      </pre>
    </div>
  );
}
