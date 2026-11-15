import { Router } from 'express';
import { AuthController } from '../controllers/auth.controller.js';
import healthRoutes from './health.routes.js';
import chatRoutes from './chat.routes.js';
import documentRoutes from './document.routes.js';
import ragRoutes from './rag.routes.js';
import emailRoutes from './email.routes.js';
import authRoutes from './auth.routes.js';
import adminRoutes from './admin.routes.js';
import departmentRoutes from './department.routes.js';
import staffRoutes from './staff.routes.js';
import studentRoutes from './student.routes.js';

const apiRouter = Router();

apiRouter.use('/health', healthRoutes);
apiRouter.get('/academic-branches', AuthController.getAcademicBranches);
apiRouter.use('/auth', authRoutes);
apiRouter.use('/admin', adminRoutes);
apiRouter.use('/departments', departmentRoutes);
apiRouter.use('/staff', staffRoutes);
apiRouter.use('/student', studentRoutes);
apiRouter.use('/chat', chatRoutes);
apiRouter.use('/documents', documentRoutes);
apiRouter.use('/rag', ragRoutes);
apiRouter.use('/email', emailRoutes);
apiRouter.use('/dev/email', emailRoutes);

export default apiRouter;


