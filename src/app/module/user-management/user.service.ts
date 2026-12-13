import httpStatus from 'http-status';
import { UploadApiResponse } from "cloudinary";
import { prisma } from "../../lib/prisma";
import { cloudinary } from "../../lib/cloudinary";
import { IUpdateUserProfilePayload } from "./user.interface";
import { AppError } from '../../utils/AppError';
import { IQuery } from '../../interface';
import { Prisma, Role, UserStatus } from '../../../generated/prisma/client';


const uploadProfileImage = async (buffer: Buffer, userId: string) => {


    const currentUser = await prisma.user.findUnique({
        where: {
            id: userId,
        },
        select: {
            imagePublicId: true,
            imageUrl: true,
        },
    });

    const cloudinaryResult = await new Promise<UploadApiResponse>(
        (resolve, reject) => {
            cloudinary.uploader
                .upload_stream(
                    {
                        resource_type: "auto",
                    },

                    async (error, result) => {
                        if (error) {
                            return reject(error);
                        }

                        if (!result) {
                            return reject(new Error("No result returned from Cloudinary"));
                        }

                        resolve(result);
                    },
                )
                .end(buffer);
        },
    );

    const updatedUser = await prisma.user.update({
        where: {
            id: userId,
        },

        data: {
            imageUrl: cloudinaryResult.secure_url,
            imagePublicId: cloudinaryResult.public_id,
        },

        omit: {
            password: true,
        },
    });

    if (currentUser?.imagePublicId && currentUser.imageUrl) {
        await cloudinary.uploader.destroy(currentUser.imagePublicId);
    }
    return updatedUser;
};

const updateProfile = async (userId: string, payload: IUpdateUserProfilePayload) => {

    if (!userId) {
        throw new AppError(httpStatus.BAD_REQUEST, "User ID is Required.");
    }

    const { name, contactNumber, address } = payload;

    const isUserExist = await prisma.user.findUnique({
        where: {
            id: userId
        }
    });
    if (!isUserExist) {
        throw new AppError(httpStatus.BAD_REQUEST, "User Not Found.");
    }
    if (isUserExist?.status === "BLOCKED") {
        throw new AppError(
            httpStatus.FORBIDDEN,
            "Your account has been blocked. Please contact support."
        );
    }

    if (!isUserExist?.emailVerified) {
        throw new AppError(
            httpStatus.CONFLICT,
            "Your email address has not been verified."
        );
    }

    if (isUserExist?.isDeleted || isUserExist?.status === "DELETED") {
        throw new AppError(
            httpStatus.FORBIDDEN,
            "Your account has been deleted. Please contact support."
        );
    };

    const updateUser = await prisma.user.update({
        where: {
            id: userId
        },
        data: {
            name: name || isUserExist.name,
            contactNumber: contactNumber || isUserExist.contactNumber,
            address: address || isUserExist.address,
            updatedAt: new Date()
        },
        omit: {
            password: true
        }
    })

    return updateUser;

}

// super_admin can get all user with filters
const getAllUsers = async (query: IQuery) => {

    const limit = query.limit ? Number(query.limit) : 10;
    const page = query.page ? Number(query.page) : 1;
    const skip = (page - 1) * limit;

    const sortBy = query.sortBy ? query.sortBy : "createdAt";
    const sortOrder = query.sortOrder ? query.sortOrder : "desc";

    const andConditions: Prisma.UserWhereInput[] = [
        {
            isDeleted: false,
            status: {
                not: UserStatus.DELETED,
            },
        },
    ];

    if (query.search) {
        andConditions.push({
            OR: [
                {
                    name: {
                        contains: query.search,
                        mode: "insensitive",
                    },
                },
                {
                    email: {
                        contains: query.search,
                        mode: "insensitive",
                    },
                },
                {
                    contactNumber: {
                        contains: query.search,
                        mode: "insensitive",
                    },
                },
            ],
        });
    }

    if (query.role) {
        andConditions.push({
            role: query.role as Role,
        });
    }

    if (query.status) {
        andConditions.push({
            status: query.status as UserStatus,
        });
    }

    const users = await prisma.user.findMany({
        where: {
            AND: andConditions,
        },
        take: limit,
        skip,
        orderBy: {
            [sortBy]: sortOrder,
        },
        omit: {
            password: true,
        },
    });

    const total = await prisma.user.count({
        where: {
            AND: andConditions,
        },
    });

    return {
        data: users,
        meta: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
        },
    };
};


const getSingleUser = async (userId: string) => {
    if (!userId) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "User ID is Required."
        );
    }

    const user = await prisma.user.findUnique({
        where: {
            id: userId,
        },
        omit: {
            password: true,
        },
    });

    if (!user) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "User Not Found."
        );
    }

    if (user.isDeleted || user.status === "DELETED") {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "User Not Found."
        );
    }

    return user;
};


// super_admin can update User status

const updateUserStatus = async (userId: string, status: UserStatus) => {

    if (!userId) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "User ID is required."
        );
    }

    if (status !== UserStatus.ACTIVE && status !== UserStatus.BLOCKED) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "Invalid user status."
        );
    }

    const isUserExist = await prisma.user.findUnique({
        where: {
            id: userId,
        },
    });

    if (!isUserExist || isUserExist.isDeleted || isUserExist.status === UserStatus.DELETED) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "User not found."
        );
    }

    if (isUserExist.role === Role.SUPER_ADMIN) {
        throw new AppError(
            httpStatus.FORBIDDEN,
            "Super Admin status cannot be changed."
        );
    };


    // if super_admin is blocked any user then admin send email to user why he/she is blocked 
    

    const result = await prisma.user.update({
        where: {
            id: userId,
        },
        data: {
            status,
            updatedAt: new Date(),
        },
        omit: {
            password: true,
        },
    });

    return result;
};


export const UserServices = {
    uploadProfileImage,
    updateProfile,
    getSingleUser,
    getAllUsers,
    updateUserStatus
};