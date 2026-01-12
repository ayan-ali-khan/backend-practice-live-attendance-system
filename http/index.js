import express from "express";
import { AddStudentSchema, ClassSchema, SignInSchema, SignupSchema } from "./types";
import { AttendanceModel, ClassModel, userModel } from "./models";
import jwt from "jsonwebtoken"
import { authMiddleware, teacherAccessMiddleware } from "./middleware";
import mongoose from "mongoose";
import expressWs from "express-ws";

const app = express();
var expressWs = expressWs(app);

app.listen(3000);

app.use(express.json());

app.post('/auth/signup', async (req, res) => {
    const { data, success } = SignupSchema.safeParse(req.body)

    if(!success){
        res.status(400).json({success: false, error: "Invalid request schema"})
    }

    const user = await userModel.findOne({
        email: data.email
    });
    if(user){
        res.status(400).json({success: false, error: "invalid request schema"})
        return;
    }

    const userDb = await userModel.create({
        email: data.email,
        name: data.name,
        password: data.password
    })

    res.json({
        success: true,
        userDb,
        data: {
            _id: userDb._id,
            name: userDb.name,
            email: userDb.email
        }
    })
})

app.post('/auth/login', async (req, res) => {
    const { data, success } = SignInSchema.safeParse(req.body);

    if(!success){
        return res.status(400).json({
            success: false,
            error: "Invalid Login Schema"
        })
    }

    const userDb = await userModel.findOne({
        email: data.email
    })

    if(!userDb) {return res.json({success: false, error: "No user with this email found. Create an account"})}
    
    else if(userDb.password !== data.password) {return res.json({success: false, error: "Incorrect password"})}

    const token = jwt.sign({
        userId: userDb._id,
        role: userDb.role
    }, process.env.JWT_PASSWORD)

    res.json({
        success: true,
        data: token
    })
})

app.get('/auth/me', authMiddleware, async(req, res) => {
    const user = await userModel.findOne({
        _id: req.userId
    })

    if(!user) {
        return res.json({
            success: false,
            error: "control shouldn't reach here"
        })
    }

    res.json({
        success: true,
        data: {
            _id: user._id,
            name: user.name,
            email: user.email,
            role: user.role
        }
    })
})

app.post('/class', authMiddleware, teacherAccessMiddleware, async (req, res) => {
    const { data, success } = ClassSchema.safeParse(req.body);

    if(!success){
        return res.status(400).json({
            success: false,
            error: "Invalid Class Schema"
        })
    }

    const clas = await ClassModel.findOne({
        className: data.className
    })

    if(clas){
        return res.status(400).json({success: false, error: "class already exists"})
    }

    const classDb = await ClassModel.create({
        className: data.className,
        teacherId: data.userId,
        studentIds: []
    })

    return res.json({
        success: true,
        data: {
            _id: classDb._id,
            className: classDb.className,
            teacherId: classDb.userId,
            studentIds: []
        }
    })
})

app.post('/class/:id/add-student', authMiddleware, teacherAccessMiddleware, async (req, res) => {
    const {success, data} = AddStudentSchema.safeParse(req.body);

    if(!success){
        return res.status(400).json({
            success: false,
            error: "Invalid Class Schema"
        })
    }
    
    const classDb = await ClassModel.findOne({
        _id: req.params.id
    })
    
    if(classDb.teacherId !== req.userId){
        return res.status(404).json({
            success: false, error: "forbidden access. only assigned teacher can access the class data"
        })
    }
    
    if(!classDb){
        return res.status(404).json({success: false, error: "class not found"})
    }

    const userDb = await userModel.findOne({
        _id: data.studentId
    })

    if(!userDb){
        return res.status(404).json({
            success: false, error: "User not found"
        })
    }

    await classDb.studentIds.push(mongoose.Types.ObjectId(studentId));
    const addStudent = await classDb.save();

    return res.json({
        success: true,
        data: {
            _id: classDb._id,
            className: classDb.className,
            teacherId: classDb.teacherId,
            studentIds: classDb.studentIds
        }
    })
})

app.get('/class/:id', authMiddleware, async (req, res) => {
    const classId = req.params.id;

    const classDb = ClassModel.findOne({
        _id: classId
    })

    if(!classDb){
        return res.status(400).json({success: false, error: "invalid classId"})
    }

    if(classDb.teacherId !== req.userId || classDb.studentIds.includes(req.userId)){
        return res.status(404).json({
            success: false, error: "forbidden not class teacher or student not in this class"
        })
    }

    const students = await userModel.find({
        _id: classDb.studentIds
    })

    return res.json({
        success: true,
        data: {
            _id: classDb._id,
            className: classDb.className,
            teacherId: classDb.teacherId,
            students: students.map((s) => ({
                _id: s._id,
                name: s.name,
                email: s.email
            }))
        }
    })
})

app.get('/students', authMiddleware, teacherAccessMiddleware, async(req, res) => {

    const students = await userModel.find({
        role: "student"
    })

    return res.json({
        success: true,
        data: students.map((s) => ({
            _id: s._id,
            name: s.name,
            email: s.email
        }))
    })
})

app.get('/class/:id/my-attendance', authMiddleware, async (req, res) => {
    const user = req.userId;
    const classId = req.params.id;

    const attendance = await AttendanceModel.findOne({
        classId,
        studentId: user
    })

    if(attendance){
        return res.json({
            success: true,
            data: {
                classId: classId,
                status: "present"
            }
        })
    }
    else {
        return res.json({
            success: true,
            data: {
                classId: classId,
                status: null
            }
        })
    }
})

let activeSession = {
    classId: string,
    startedAt: Date,
    attendance: {string, string}
} = null

app.post('/attendance/start', authMiddleware, teacherAccessMiddleware, async(req, res) => {
    const {data, success} = ClassSchema.safeParse(req.body)

    if(!success){
        return res.status(400).json({
            success: false,
            error: "Invalid Class Id"
        })
    }

    const classDb = await ClassModel.findOne({
        _id: data.classId
    })

    if(!classDb || !classDb.teacherId !== req.userId){
        return res.status(400).json({success: false, error: "forbidden not class teacher"})
    }

    activeSession = {
        classId: classDb._id.toString(),
        startedAt: new Date(),
        attendance: {}
    }

    return res.json({
        success: true,
        data: {
            classId: activeSession.classId,
            startedAt: activeSession.startedAt,
            attendance: activeSession.attendance
        }
    })
})

let allWs = []

app.ws("/ws", (ws, req) => {
    try {
        const token = req.query.token;
        const {userId, role} = jwt.verify(token, process.env.JWT_PASSWORD)
        ws.user = {userId, role}

        allWs.push(ws);
        ws.on('close', ()=>{
            allWs = allWs.filter(x => x !== ws)
        })

        ws.on('connection', async (msg) => {
            const message = msg.toString()
            const parsedData = JSON.parse(message)

            switch (parsedData.type){
                case "ATTENDANCE_MARKED":
                    if(ws.user.role === "teacher"){
                        if(!activeSession){
                            ws.send(JSON.stringify({
                                event: error,
                                data: {
                                    message: "incorrect token"
                                }
                            }))
                        } else {
                            activeSession.attendance[parsedData.data.studentId] = parsedData.data.status;
                            allWs.map(ws => ws.send(JSON.stringify({
                                event: parsedData.type,
                                data: {
                                    studentId: parsedData.data.studentId,
                                    status: parsedData.data.status
                                }
                            })))
                        }
                    } else {
                        ws.send(JSON.stringify({
                            event: error,
                            data: {
                                message: "you are not a teacher"
                            }
                        }))
                    }
                break;
                
                case "TODAY_SUMMARY":
                    if(ws.user.role === "teacher"){
                        if(!activeSession){
                            ws.send(JSON.stringify({
                                event: error,
                                data: {
                                    message: "incorrect token"
                                }
                            }))
                        } else {
                            const userDb = await userModel.find({
                                _id: activeSession?.classId
                            })

                            const total = userDb.length;
                            const present = activeSession?.attendance.filter(x => activeSession.attendance[x] === 'present')
                            const absent = total-present;
                            
                            allWs.map(ws => ws.send(JSON.stringify({
                                event: parsedData.type,
                                data: {
                                    present: present,
                                    absent: absent,
                                    total: total
                                }
                            })))
                        }
                    } else {
                        ws.send(JSON.stringify({
                            event: error,
                            data: {
                                message: "you are not a teacher"
                            }
                        }))
                    }
                break;
                
                case "MY_ATTENDANCE":
                    if(ws.user.role === "student"){
                        const status = activeSession?.attendance[ws.user.userId]
                        if(status){
                            ws.send(JSON.stringify({
                                event: parsedData.type,
                                data: {
                                    status: status
                                }
                            }))
                        } else {
                            ws.send(JSON.stringify({
                                event: parsedData.type,
                                data: {
                                    status: 'not updated yet'
                                }
                            }))
                        }
                    } else {
                        ws.send(JSON.stringify({
                            event: error,
                            data: {
                                message: "you are not the user"
                            }
                        }))
                    }
                break;
                
                case "DONE":
                    if(ws.user.role === "teacher"){
                        if(!activeSession){
                            ws.send(JSON.stringify({
                                event: error,
                                data: {
                                    message: "incorrect token"
                                }
                            }))
                        } else {
                            const classDb = await classModel.find({
                                _id: activeSession?.classId
                            })

                            const total = classDb.studentIds.length;
                            const present = activeSession?.attendance.filter(x => activeSession.attendance[x] === 'present')
                            const absent = total-present;

                            await classDb?.studentIds.map(studentId => {
                                AttendanceModel.create({
                                    studentId,
                                    status: activeSession.attendance.find(x => x === studentId.toString()) ? "present" : "absent"
                                })
                            })

                            activeSession = null;
                            
                            allWs.map(ws => ws.send(JSON.stringify({
                                event: parsedData.type,
                                data: {
                                    present,
                                    absent,
                                    total
                                }
                            })))
                        }
                    } else {
                        ws.send(JSON.stringify({
                            event: error,
                            data: {
                                message: "you are not a teacher"
                            }
                        }))
                    }
                break;
            }
        })
        

        
    } catch (error) {
        ws.send(JSON.stringify({
            event: error,
            data: {
                message: "incorrect token"
            }
        }))
        ws.close()
    }
})