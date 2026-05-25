import express from 'express';
import {
  createSnapshotV2,
  getSnapshotsV2,
  getSnapshotV2,
  deleteSnapshotV2,
  getModelParams,
  updateModelParams,
  getSnapshotStats
} from '../controllers/snapshotV2Controller.js';

const router = express.Router();

router.post('/snapshots', createSnapshotV2);
router.get('/snapshots', getSnapshotsV2);
router.get('/snapshots/:id', getSnapshotV2);
router.delete('/snapshots/:id', deleteSnapshotV2);
router.get('/model-params', getModelParams);
router.put('/model-params', updateModelParams);
router.get('/stats', getSnapshotStats);

export default router;
