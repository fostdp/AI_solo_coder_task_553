import { Router } from 'express';
import {
  getSnapshots,
  getSnapshot,
  createSnapshot,
  deleteSnapshot,
  getParams,
  updateParams
} from '../controllers/snapshotController.js';

const router = Router();

router.get('/snapshots', getSnapshots);
router.get('/snapshots/:id', getSnapshot);
router.post('/snapshots', createSnapshot);
router.delete('/snapshots/:id', deleteSnapshot);

router.get('/params', getParams);
router.put('/params', updateParams);

export default router;
