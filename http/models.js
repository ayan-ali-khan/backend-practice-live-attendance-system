import mongoose from "mongoose";

mongoose.connect(process.env.MONGODB_URI)

const userSchema = mongoose.Schema({
    name: String,
    email: {String, unique: true},
    password: String,
    role: String
})

const classSchema = mongoose.Schema({
    className: String,
    teacherId: {
        type: mongoose.Types.ObjectId,
        ref: "User"
    },
    studentIds: [{
        type: mongoose.Types.ObjectId,
        ref: "User"
    }],
})

const AttendanceSchema = mongoose.Schema({
    classId: {
        type: mongoose.Types.ObjectId,
        ref: "Class"
    },
    studentId: {
        type: mongoose.Types.ObjectId,
        ref: "User"
    },
    status: "present" | "absent"
})

export const userModel = mongoose.model("User", userSchema)
export const ClassModel = mongoose.model("Class", classSchema)
export const AttendanceModel = mongoose.model("Attendance", AttendanceSchema)