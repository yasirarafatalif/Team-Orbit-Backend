import * as z from "zod";

const UpdateUserProfileZodSchema = z.object({
    body: z.object({
        name: z.string().optional(),
        email: z.string().email().optional(),
        contactNumber: z.string().optional(),
        address: z.string().optional(),
    }),


})

const UpdateUserStatusZodSchema = z.object({
    body: z.object({
        status: z.enum(["ACTIVE", "BLOCKED"]),
    })
})

export const UserValidations = {
    UpdateUserProfileZodSchema,
    UpdateUserStatusZodSchema
}