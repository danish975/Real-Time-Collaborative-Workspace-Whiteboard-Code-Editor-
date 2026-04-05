import { env } from '../config/env';

interface ExecutionResult {
  language: string;
  version: string;
  run: {
    stdout: string;
    stderr: string;
    code: number;
    signal: string | null;
    output: string;
  };
}

interface ExecutionRequest {
  language: string;
  version?: string;
  code: string;
  stdin?: string;
}

// Language version mapping for Piston
const LANGUAGE_VERSIONS: Record<string, string> = {
  javascript: '18.15.0',
  python: '3.10.0',
  'c++': '10.2.0',
  cpp: '10.2.0',
  c: '10.2.0',
  java: '15.0.2',
  typescript: '5.0.3',
  go: '1.16.2',
  rust: '1.68.2',
  ruby: '3.0.1',
  php: '8.2.3',
};

// Language file extension mapping
const LANGUAGE_FILES: Record<string, string> = {
  javascript: 'index.js',
  python: 'main.py',
  'c++': 'main.cpp',
  cpp: 'main.cpp',
  c: 'main.c',
  java: 'Main.java',
  typescript: 'index.ts',
  go: 'main.go',
  rust: 'main.rs',
  ruby: 'main.rb',
  php: 'index.php',
};

export class CodeExecutionService {
  private static baseUrl = env.PISTON_API_URL;

  static async execute(request: ExecutionRequest): Promise<ExecutionResult> {
    const language = request.language.toLowerCase();
    const version = request.version || LANGUAGE_VERSIONS[language];
    const fileName = LANGUAGE_FILES[language] || 'main.txt';

    if (!version) {
      throw new Error(`Unsupported language: ${request.language}`);
    }

    const response = await fetch(`${this.baseUrl}/api/v2/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        language: language === 'c++' ? 'cpp' : language,
        version,
        files: [{ name: fileName, content: request.code }],
        stdin: request.stdin || '',
        run_timeout: 10000,       // 10 second timeout
        compile_timeout: 15000,    // 15 second compile timeout
        compile_memory_limit: 256000000,  // 256MB
        run_memory_limit: 256000000,      // 256MB
      }),
    });

    if (!response.ok) {
      throw new Error(`Code execution failed: ${response.statusText}`);
    }

    const result = await response.json() as any;
    return {
      language: result.language,
      version: result.version,
      run: {
        stdout: result.run?.stdout || '',
        stderr: result.run?.stderr || '',
        code: result.run?.code ?? -1,
        signal: result.run?.signal || null,
        output: result.run?.output || '',
      },
    };
  }

  static async getLanguages(): Promise<Array<{ language: string; version: string }>> {
    try {
      const response = await fetch(`${this.baseUrl}/api/v2/runtimes`);
      if (!response.ok) throw new Error('Failed to fetch runtimes');
      return response.json() as any;
    } catch {
      // Return supported languages from our mapping if Piston is unavailable
      return Object.entries(LANGUAGE_VERSIONS).map(([language, version]) => ({
        language,
        version,
      }));
    }
  }
}
