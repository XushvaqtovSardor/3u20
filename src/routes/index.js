import express from 'express';
import adminRoutes from './admin.routes.js';
import adminAuthRoutes from './admin.auth.routes.js';
import clientRoutes from './client.routes.js';
import productRoutes from './product.routes.js';
import orderRoutes from './order.routes.js';
import operationRoutes from './operation.routes.js';

const router = express.Router();

router.use('/admins', adminRoutes);
router.use('/admin-auth', adminAuthRoutes);
router.use('/client', clientRoutes);
router.use('/products', productRoutes);
router.use('/orders', orderRoutes);
router.use('/operations', operationRoutes);

export default router;
