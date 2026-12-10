import { Check, Copy, MessageCircle } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';

/**
 * Points people at Claude for anything they'd rather say than type into a form: with House
 * Work added as a connector, Claude logs jobs, payments and photos through the MCP server.
 */
export function TellClaude({ mcpUrl }: { mcpUrl: string | undefined }) {
  const [copied, setCopied] = useState(false);
  return (
    <section
      aria-labelledby="tell-claude"
      className="bg-highlight text-highlight-foreground flex flex-col gap-3 rounded-3xl px-5 py-4 sm:px-6"
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <MessageCircle aria-hidden className="size-6 shrink-0" />
        <div className="min-w-0 flex-1 basis-72">
          <h2 id="tell-claude" className="font-sans text-base font-bold">
            Rather just say it? Tell Claude.
          </h2>
          <p className="text-sm">
            With House Work connected, say “paid Brightline $68 by Zelle” or share an invoice in
            Claude, and it’s logged here.
          </p>
        </div>
      </div>
      <details className="group text-sm">
        <summary className="w-fit cursor-pointer font-semibold underline underline-offset-2">
          How to connect
        </summary>
        <ol className="mt-2 flex list-decimal flex-col gap-1.5 pl-5">
          <li>In Claude, open Settings, then Connectors, and choose Add custom connector.</li>
          <li className="flex flex-wrap items-center gap-2">
            {mcpUrl ? (
              <>
                <span>Paste this URL:</span>
                <code className="rounded-lg bg-card/70 px-2 py-0.5">{mcpUrl}</code>
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  className="border-transparent bg-card/70"
                  onClick={() =>
                    void navigator.clipboard.writeText(mcpUrl).then(() => setCopied(true))
                  }
                >
                  {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
                  {copied ? 'Copied' : 'Copy'}
                </Button>
              </>
            ) : (
              <span>Paste House Work’s MCP URL (the app’s API address followed by /mcp).</span>
            )}
          </li>
          <li>Sign in when Claude asks. Every chat can then use your house records.</li>
        </ol>
      </details>
    </section>
  );
}
