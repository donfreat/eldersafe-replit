import { Router, type IRouter } from "express";
import healthRouter from "./health";
import verifyRouter from "./verify";
import dashboardRouter from "./dashboard";
import adminRouter from "./admin";

const router: IRouter = Router();

router.use(healthRouter);
router.use(verifyRouter);
router.use(dashboardRouter);
router.use(adminRouter);

export default router;
