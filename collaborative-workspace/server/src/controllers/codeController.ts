import { Request, Response } from 'express';
import { CodeExecutionService } from '../services/codeExecutionService';
import { z } from 'zod';

const executeSchema = z.object({
  language: z.string().min(1),
  code: z.string().min(1).max(50000),
  stdin: z.string().max(10000).optional(),
  version: z.string().optional(),
});

export class CodeController {
  static async execute(req: Request, res: Response): Promise<void> {
    try {
      const { language, code, stdin, version } = executeSchema.parse(req.body);
      const result = await CodeExecutionService.execute({ language, code, stdin, version });
      res.json(result);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        res.status(400).json({ error: 'Validation failed', details: error.errors });
        return;
      }
      console.error('Code execution error:', error);
      res.status(500).json({ error: error.message || 'Execution failed' });
    }
  }

  static async getLanguages(req: Request, res: Response): Promise<void> {
    try {
      const languages = await CodeExecutionService.getLanguages();
      res.json(languages);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch languages' });
    }
  }
}
