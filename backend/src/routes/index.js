import { Router } from 'express';
import healthRoutes from './health.routes.js';
import chatRoutes from './chat.routes.js';
import documentRoutes from './document.routes.js';
import ragRoutes from './rag.routes.js';

const apiRouter = Router();

apiRouter.use('/health', healthRoutes);
apiRouter.use('/chat', chatRoutes);
apiRouter.use('/documents', documentRoutes);
apiRouter.use('/rag', ragRoutes);

export default apiRouter;

