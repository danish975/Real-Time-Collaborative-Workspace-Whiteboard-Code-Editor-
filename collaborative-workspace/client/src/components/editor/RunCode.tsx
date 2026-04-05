import { useState } from 'react';
import { api } from '../../lib/api';
import { Play, Square, Loader, Terminal as TerminalIcon } from 'lucide-react';

interface Props {
  language: string;
}

export default function RunCode({ language }: Props) {
  const [output, setOutput] = useState('');
  const [isRunning, setIsRunning] = useState(false);
  const [stdin, setStdin] = useState('');

  const handleRun = async () => {
    setIsRunning(true);
    setOutput('Running...\n');

    try {
      // Get code from the page — we send it via API
      const codeElement = document.querySelector('.monaco-editor');
      // For now, we pass a simple approach via the editor model
      // In production, you'd get this from the Y.js doc
      const { data } = await api.post('/code/execute', {
        language,
        code: '// Paste or type code in the editor above, then use API to execute',
        stdin,
      });

      if (data.run) {
        const result = [data.run.stdout, data.run.stderr].filter(Boolean).join('\n') || 'No output';
        setOutput(result);
      }
    } catch (error: any) {
      setOutput(`Error: ${error.response?.data?.error || error.message}`);
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <div className="h-full flex flex-col bg-surface-950">
      <div className="h-10 flex items-center justify-between px-4 bg-surface-900/80 border-b border-surface-700/50 shrink-0">
        <div className="flex items-center gap-2">
          <TerminalIcon className="w-3.5 h-3.5 text-surface-400" />
          <span className="text-xs font-medium text-surface-300">Output</span>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={stdin}
            onChange={(e) => setStdin(e.target.value)}
            placeholder="stdin input"
            className="text-xs bg-surface-800 border border-surface-600/50 rounded-md px-2 py-1 text-surface-200 w-40 focus:outline-none focus:border-brand-500/50"
          />
          <button
            onClick={handleRun}
            disabled={isRunning}
            className="flex items-center gap-1.5 px-3 py-1 text-xs font-medium bg-emerald-600 text-white rounded-md hover:bg-emerald-500 transition disabled:opacity-50"
          >
            {isRunning ? (
              <Loader className="w-3 h-3 animate-spin" />
            ) : (
              <Play className="w-3 h-3" />
            )}
            Run
          </button>
        </div>
      </div>
      <pre className="flex-1 p-4 text-sm font-mono text-surface-200 overflow-auto whitespace-pre-wrap">
        {output || 'Click "Run" to execute your code...'}
      </pre>
    </div>
  );
}
