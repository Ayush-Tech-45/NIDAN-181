import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  SYNTHETIC_DATASET_DISCLAIMER,
  SYNTHETIC_NOTIFICATIONS,
} from './server/data/syntheticDataset';
import { generateSyntheticSampleCsv } from './server/data/syntheticCsvGenerator';
import {
  FIREBASE_BLUEPRINT,
  grievanceRepository,
} from './server/repositories/grievanceRepository';
import { getIntelligenceEngineStatus } from './server/services/geminiClient';
import {
  analyzeClusterRootCause,
  RootCauseApiError,
} from './server/services/rootCauseAnalyzer';
import type { ActionStatus, SeverityLevel, SystemStatusPayload } from './src/types/nidan';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const VALID_SEVERITIES = new Set<SeverityLevel | 'All'>([
  'All',
  'Critical',
  'High',
  'Medium',
  'Low',
]);

const VALID_ACTION_STATUSES = new Set<ActionStatus>([
  'Planned',
  'In Progress',
  'Completed',
  'Blocked',
]);

async function startServer(): Promise<void> {
  const app = express();
  const httpServer = http.createServer(app);
  const port = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      service: 'nidan-181-api',
      datasetMode: 'synthetic-demo',
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/notifications', (_req: Request, res: Response) => {
    res.json({ notifications: SYNTHETIC_NOTIFICATIONS });
  });

  app.get('/api/overview', async (_req: Request, res: Response) => {
    try {
      const overview = await grievanceRepository.getOverview();
      res.json(overview);
    } catch {
      res.status(500).json({ error: 'Unable to load dashboard overview.' });
    }
  });

  app.get('/api/grievances', async (req: Request, res: Response) => {
    try {
      const query = typeof req.query.q === 'string' ? req.query.q : '';
      const department = typeof req.query.department === 'string' ? req.query.department : 'All';
      const rawSeverity = typeof req.query.severity === 'string' ? req.query.severity : 'All';
      const severity = VALID_SEVERITIES.has(rawSeverity as SeverityLevel | 'All')
        ? (rawSeverity as SeverityLevel | 'All')
        : 'All';
      const recurringOnly = req.query.recurringOnly === 'true';

      const records = await grievanceRepository.getGrievances({
        query,
        department,
        severity,
        recurringOnly,
      });
      res.json({
        records,
        datasetMode: 'synthetic-demo',
        disclaimer: SYNTHETIC_DATASET_DISCLAIMER,
      });
    } catch {
      res.status(500).json({ error: 'Unable to query synthetic grievance records.' });
    }
  });

  app.get('/api/patterns', async (_req: Request, res: Response) => {
    try {
      const data = await grievanceRepository.getPatterns();
      res.json({ ...data, datasetMode: 'synthetic-demo' });
    } catch {
      res.status(500).json({ error: 'Unable to load recurring pattern baselines.' });
    }
  });

  app.get('/api/root-causes', async (_req: Request, res: Response) => {
    try {
      const rootCauses = await grievanceRepository.getRootCauses();
      const engine = getIntelligenceEngineStatus();
      res.json({
        rootCauses,
        engine,
        datasetMode: 'synthetic-demo',
      });
    } catch {
      res.status(500).json({ error: 'Unable to load root cause registry.' });
    }
  });

  app.post('/api/root-cause/analyze', async (req: Request, res: Response) => {
    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as {
        evidence?: unknown;
        forceRefresh?: unknown;
      };
      const payload = body.evidence !== undefined ? body.evidence : req.body;
      const forceRefresh = body.forceRefresh === true;

      const analysis = await analyzeClusterRootCause(payload, { forceRefresh });
      res.json({ analysis });
    } catch (err) {
      if (err instanceof RootCauseApiError) {
        res.status(err.status).json({
          error: err.message,
          code: err.code,
          retryable: err.retryable,
        });
        return;
      }
      res.status(500).json({
        error: 'Unexpected server error while synthesizing root-cause hypotheses.',
        code: 'INTERNAL_ERROR',
        retryable: true,
      });
    }
  });

  app.get('/api/hotspots', async (_req: Request, res: Response) => {
    try {
      const hotspots = await grievanceRepository.getHotspots();
      res.json({ hotspots, datasetMode: 'synthetic-demo' });
    } catch {
      res.status(500).json({ error: 'Unable to load geographic hotspots.' });
    }
  });

  app.get('/api/actions', async (_req: Request, res: Response) => {
    try {
      const actions = await grievanceRepository.getPreventiveActions();
      res.json({ actions, datasetMode: 'synthetic-demo' });
    } catch {
      res.status(500).json({ error: 'Unable to load preventive actions.' });
    }
  });

  app.post('/api/actions', async (req: Request, res: Response) => {
    try {
      const body = req.body ?? {};
      const title = typeof body.title === 'string' ? body.title.trim() : '';
      const department = typeof body.department === 'string' ? body.department.trim() : '';
      const targetRootCause =
        typeof body.targetRootCause === 'string' ? body.targetRootCause.trim() : '';
      const targetDistrict =
        typeof body.targetDistrict === 'string' ? body.targetDistrict.trim() : '';
      const owner = typeof body.owner === 'string' ? body.owner.trim() : '';
      const dueDate = typeof body.dueDate === 'string' ? body.dueDate.trim() : '';
      const estimatedRepeatReductionPct = Number(body.estimatedRepeatReductionPct);

      if (!title || title.length < 4 || !department || !targetRootCause || !targetDistrict || !owner || !dueDate) {
        res.status(400).json({
          error: 'All intervention fields (title, department, root cause, district, owner, due date) are required.',
        });
        return;
      }

      const boundedReduction = Number.isFinite(estimatedRepeatReductionPct)
        ? Math.max(5, Math.min(95, Math.round(estimatedRepeatReductionPct)))
        : 25;

      const created = await grievanceRepository.createPreventiveAction({
        title,
        department,
        targetRootCause,
        targetDistrict,
        owner,
        dueDate,
        status: 'Planned',
        progressPct: 10,
        estimatedRepeatReductionPct: boundedReduction,
      });

      res.status(201).json({ action: created });
    } catch {
      res.status(500).json({ error: 'Unable to log preventive intervention.' });
    }
  });

  app.patch('/api/actions/:id', async (req: Request, res: Response) => {
    try {
      const id = req.params.id;
      const body = req.body ?? {};
      const status = body.status;
      const progressPct = body.progressPct;

      if (status !== undefined && !VALID_ACTION_STATUSES.has(status)) {
        res.status(400).json({ error: 'Invalid preventive action status.' });
        return;
      }
      if (progressPct !== undefined && (typeof progressPct !== 'number' || !Number.isFinite(progressPct))) {
        res.status(400).json({ error: 'Progress percentage must be a valid number.' });
        return;
      }

      const updated = await grievanceRepository.updatePreventiveAction(id, {
        status,
        progressPct,
      });
      if (!updated) {
        res.status(404).json({ error: 'Preventive action not found.' });
        return;
      }
      res.json({ action: updated });
    } catch {
      res.status(500).json({ error: 'Unable to update preventive action.' });
    }
  });

  app.get('/api/reports', async (_req: Request, res: Response) => {
    try {
      const data = await grievanceRepository.getReports();
      res.json({ ...data, datasetMode: 'synthetic-demo' });
    } catch {
      res.status(500).json({ error: 'Unable to load reports and insights.' });
    }
  });

  app.get('/api/data-intelligence/sample-csv', (_req: Request, res: Response) => {
    try {
      const csvContent = generateSyntheticSampleCsv();
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="nidan181_synthetic_demo_grievances.csv"'
      );
      res.send(Buffer.from(csvContent, 'utf8'));
    } catch {
      res.status(500).json({ error: 'Unable to generate synthetic sample CSV.' });
    }
  });

  app.get('/api/settings/status', (_req: Request, res: Response) => {
    const engine = getIntelligenceEngineStatus();
    const payload: SystemStatusPayload = {
      datasetMode: 'synthetic-demo',
      datasetLabel: 'Synthetic Demonstration Dataset (Non-Production)',
      disclaimer: SYNTHETIC_DATASET_DISCLAIMER,
      geminiConfigured: engine.geminiConfigured,
      intelligenceEngineStage: engine.stageLabel,
      intelligenceEngineNote: engine.note,
      repositoryAdapter: {
        active: 'InMemorySyntheticRepository',
        firebaseReadyInterface: 'IGrievanceRepository',
        firebaseConfigured: FIREBASE_BLUEPRINT.configured,
      },
    };
    res.json(payload);
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`NIDAN 181 server listening on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start NIDAN 181 server:', err);
  process.exit(1);
});
