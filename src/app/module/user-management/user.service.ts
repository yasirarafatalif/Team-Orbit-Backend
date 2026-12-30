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


export const UserServices = {
    uploadProfileImage,
    updateProfile,
};