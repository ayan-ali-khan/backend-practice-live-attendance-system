import jwt from "jsonwebtoken"

export const authMiddleware = (req, res, next) => {
    const authHeader = req.headers.authorization;
    
    if(!authHeader){
        return res.status(401).json({
            success: false,
            error: "Unauthorised, token missing or invalid"
        })
    }

    const token = authHeader.split(" ")[1]

    try {
        const {userId, role} = jwt.verify(token, process.env.JWT_PASSWORD);
        req.userId = userId;
        req.role = role
        next()
    } catch (error) {
        return res.status(401).json({
            success: false,
            error: "Unauthorised, token missing, expired or invalid"
        })
    }
}

export const teacherAccessMiddleware = (req, res, next) => {
    if(!req.role || !req.role !== "teacher"){
        return res.status(403).json({
            success: false,
            error: "Forbidden, teacher access required"
        })
    }
    next()
}