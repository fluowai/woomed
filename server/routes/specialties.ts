import { Router, Request, Response } from 'express';
import { db } from '../db'; // Or wherever query is
import { query } from '../database';
import { requireAuth } from '../middleware';

const router = Router();

// GET all available specialties (Super Admin or for selection)
router.get('/', requireAuth, async (req: Request, res: Response) => {
  try {
    const rows = await query('SELECT * FROM specialties WHERE active = true');
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch specialties' });
  }
});

// GET specialties for the current tenant
router.get('/tenant', requireAuth, async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    if (!user || !user.tenantId) {
      return res.status(400).json({ error: 'Tenant required' });
    }
    const rows = await query(
      `SELECT s.* FROM specialties s 
       JOIN tenant_specialties ts ON s.id = ts.specialty_id 
       WHERE ts.tenant_id = $1 AND ts.active = true AND s.active = true`,
      [user.tenantId]
    );
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch tenant specialties' });
  }
});

export const registerSpecialtiesRoutes = (app: import('express').Express) => {
  app.use('/api/v2/specialties', router);
};
