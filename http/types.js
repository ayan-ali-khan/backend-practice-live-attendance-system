import z, { email } from "zod";

export const SignupSchema = z.object({
    email: z.string(),
    name: z.string(),
    password: z.string().min(6),
    role: z.enum("teacher" | "student")
})

export const SignInSchema = z.object({
    email: z.string(),
    password: z.string(),
})

export const ClassSchema = z.object({
    className: z.string()
})

export const AddStudentSchema = z.object({
    studentId: z.string()
})