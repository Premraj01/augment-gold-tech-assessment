import { Router } from 'express';
import multer from 'multer';
import { productController } from './product.controller';

// Keep the uploaded file in memory; we parse the buffer directly.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 }, // 20 MB
  fileFilter: (_req, file, cb) => {
    const ok =
      file.mimetype === 'text/csv' ||
      file.mimetype === 'application/vnd.ms-excel' ||
      file.originalname.toLowerCase().endsWith('.csv');
    if (ok) {
      cb(null, true);
    } else {
      cb(new Error('Only CSV files are allowed'));
    }
  },
});

const router = Router();

// Declare specific paths before "/:id" so they aren't captured as an id.
router.post('/bulk-upload', upload.single('file'), productController.bulkUpload);
router.get('/bulk-upload/:jobId', productController.bulkStatus);
router.get('/report', productController.report);

router.get('/', productController.list);
router.get('/:id', productController.get);
router.post('/', productController.create);
router.put('/:id', productController.update);
router.delete('/:id', productController.remove);

export default router;
