import routerAdministrativo from "./routerAdministrativo.js";
import authenticate from "../middlewares/authenticate.js";
import authorize from "../middlewares/authorize.js";
import validate, { validateParams, validateQuery } from "../middlewares/validate.js";
import { uploadImagem } from "../middlewares/uploadImage.js";
import descartarUploadEmFalha from "../middlewares/descartarUploadEmFalha.js";
import {
    createNovidadeSchema,
    updateNovidadeSchema,
    adminListNovidadesQuerySchema,
    conteudoIdParamsSchema,
    statusConteudoSchema,
} from "../schemas/novidadeSchema.js";
import {
    list,
    detail,
    create,
    update,
    publish,
    archive,
    remove,
} from "../controllers/adminNovidadeController.js";

const router = routerAdministrativo();
router.use(authenticate, authorize("ADMIN", "EDITOR"));
router.get("/", validateQuery(adminListNovidadesQuerySchema), list);
router.get("/:id", validateParams(conteudoIdParamsSchema), detail);
router.post(
    "/",
    uploadImagem("novidades", { opcional: true }),
    validate(createNovidadeSchema),
    create
);
router.patch(
    "/:id",
    validateParams(conteudoIdParamsSchema),
    uploadImagem("novidades", { opcional: true }),
    validate(updateNovidadeSchema),
    update
);
router.patch(
    "/:id/publicar",
    authorize("ADMIN"),
    validateParams(conteudoIdParamsSchema),
    validate(statusConteudoSchema),
    publish
);
router.patch(
    "/:id/arquivar",
    authorize("ADMIN"),
    validateParams(conteudoIdParamsSchema),
    validate(statusConteudoSchema),
    archive
);
router.delete("/:id", authorize("ADMIN"), validateParams(conteudoIdParamsSchema), remove);
router.use(descartarUploadEmFalha);
export default router;
