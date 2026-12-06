import ForbiddenError from "../errors/ForbiddenError.js";

export default function authorize(...roles) {
    const middleware = (req, _res, next) => {
        if (!req.user || !roles.includes(req.user.role)) throw new ForbiddenError();
        next();
    };
    middleware.perfisAutorizados = roles;
    return middleware;
}
