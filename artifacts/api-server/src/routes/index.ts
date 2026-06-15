import { Router, type IRouter } from "express";
import healthRouter from "./health";
import verifyRouter from "./verify";
import dashboardRouter from "./dashboard";

const router: IRouter = Router();

router.use(healthRouter);
router.use(verifyRouter);
router.use(dashboardRouter);

export default router;
