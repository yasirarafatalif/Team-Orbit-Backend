import httpStatus from 'http-status';
import { prisma } from "../../lib/prisma";
import { RequestWithUser } from "../../middleware/checkAuth";
import { AppError } from "../../utils/AppError";
import { IGetOrganizationInvitationsQuery, IInviteMember, IRespondOrganizationInvitation, IUpdateOrganizationMemberStatus } from "./organization-member.interface";
import { OrganizationInvitationStatus, OrganizationMemberRole, OrganizationMemberStatus, OrganizationStatus, Role, SubscriptionStatus, UserStatus } from '../../../generated/prisma/enums';
import { createHash, randomBytes } from 'crypto';
import { isAfter } from 'date-fns';
import { checkOrganizationMemberLimit } from '../../utils/organization-member.utils';

const inviteMember = async (
    organizationId: string,
    payload: IInviteMember,
    user: RequestWithUser
) => {
    const email = payload.email.trim().toLowerCase();

    // Find active organization
    const organization = await prisma.organization.findFirst({
        where: {
            id: organizationId,
            deletedAt: null,
        },
        select: {
            id: true,
            name: true,
            status: true
        },
    });

    if (!organization) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Organization not found"
        );
    }
    if (organization.status === OrganizationStatus.SUSPENDED) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Organization is suspended."
        );
    }

    // Verify requester organization membership
    const requesterMembership = await prisma.organizationMember.findFirst({
        where: {
            organizationId,
            userId: user.userId,
        },
        select: {
            organizationRole: true,
        },
    });


    if (!requesterMembership) {
        throw new AppError(
            httpStatus.FORBIDDEN,
            "You are not a member of this organization"
        );
    }

    // Only Owner and Admin can invite
    const allowedRoles: OrganizationMemberRole[] = [
        OrganizationMemberRole.ORGANIZATION_OWNER,
        OrganizationMemberRole.ORGANIZATION_ADMIN,
    ];

    if (
        !allowedRoles.includes(
            requesterMembership.organizationRole
        )
    ) {
        throw new AppError(
            httpStatus.FORBIDDEN,
            "You don't have permission to invite members"
        );
    };


    // Check organization subscription
    // const activeSubscription = await prisma.subscription.findFirst({
    //     where: {
    //         organizationId,
    //         status: SubscriptionStatus.ACTIVE,
    //     },
    //     include: {
    //         plan: true,
    //     },
    //     orderBy: {
    //         createdAt: "desc",
    //     },
    // });

    // const now = new Date();

    // const subscription =
    //     activeSubscription &&
    //         (!activeSubscription.endDate ||
    //             isAfter(activeSubscription.endDate, now))
    //         ? activeSubscription
    //         : null;

    // // No subscription or expired subscription = 5 members
    // const memberLimit = subscription
    //     ? subscription.plan.maxMembers
    //     : 5;

    // // null means unlimited
    // if (memberLimit !== null) {
    //     // Count active members
    //     const existingMembers = await prisma.organizationMember.count({
    //         where: {
    //             organizationId,
    //             status: OrganizationMemberStatus.ACTIVE,
    //         },
    //     });

    //     // Count pending invitations that haven't expired
    //     const pendingInvitations = await prisma.organizationInvitation.count({
    //         where: {
    //             organizationId,
    //             status: OrganizationInvitationStatus.PENDING,
    //             expiresAt: {
    //                 gt: now,
    //             },
    //         },
    //     });

    //     const totalMembers = existingMembers + pendingInvitations;

    //     if (totalMembers >= memberLimit) {
    //         throw new AppError(
    //             httpStatus.FORBIDDEN,
    //             `Your organization has reached its member limit (${memberLimit}). Please upgrade your plan to add more members.`
    //         );
    //     }
    // }

    await checkOrganizationMemberLimit(
        prisma,
        organizationId
    );

    //  Prevent assigning privileged roles
    if (
        !["MEMBER", "MANAGER"].includes(payload.organizationRole)
    ) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "Invalid organization role for invitation"
        );
    }

    // Prevent inviting yourself
    const requester = await prisma.user.findUnique({
        where: {
            id: user.userId,
        },
        select: {
            email: true,
        },
    });

    if (requester?.email?.toLowerCase() === email) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "You cannot invite yourself"
        );
    }

    // Check whether target email is already an organization member
    const existingMember = await prisma.organizationMember.findFirst({
        where: {
            organizationId,
            user: {
                email: {
                    equals: email,
                    mode: "insensitive",
                },
            },
        },
    });

    if (existingMember) {
        throw new AppError(
            httpStatus.CONFLICT,
            "This user is already a member of the organization"
        );
    }

    //  Check existing pending invitation
    const existingInvitation = await prisma.organizationInvitation.findFirst({
        where: {
            organizationId,
            email,
            status: OrganizationInvitationStatus.PENDING,
        },
    });

    if (existingInvitation) {
        throw new AppError(
            httpStatus.CONFLICT,
            "A pending invitation already exists for this email"
        );
        // if (existingInvitation.expiresAt > new Date()) {
        //     throw new AppError(
        //         httpStatus.CONFLICT,
        //         "A pending invitation already exists for this email"
        //     );
        // }

        // // Expired pending invitation update
        // await prisma.organizationInvitation.update({
        //     where: {
        //         id: existingInvitation.id,
        //     },
        //     data: {
        //         status: OrganizationInvitationStatus.EXPIRED,
        //     },
        // });
    }

    // Generate secure invitation token
    const invitationToken = randomBytes(32).toString("hex");

    const tokenHash = createHash("sha256")
        .update(invitationToken)
        .digest("hex");
    console.log("create", tokenHash);

    const expiresAt = new Date(
        Date.now() + 7 * 24 * 60 * 60 * 1000
    );

    //  Create invitation
    const invitation = await prisma.organizationInvitation.create({
        data: {
            organizationId,
            email,
            organizationRole: payload.organizationRole,
            tokenHash,
            invitedById: user.userId,
            expiresAt,
        },
        select: {
            id: true,
            email: true,
            organizationRole: true,
            status: true,
            expiresAt: true,
            createdAt: true,
        },
    });

    //  Build invitation link
    // const frontendUrl = process.env.FRONTEND_URL;

    // if (!frontendUrl) {
    //     throw new AppError(
    //         httpStatus.INTERNAL_SERVER_ERROR,
    //         "Frontend URL is not configured"
    //     );
    // }

    // const invitationLink =
    //     `${frontendUrl}/accept-invitation?token=${invitationToken}`;

    // // 11. Send invitation email
    // await sendEmail({
    //     to: email,
    //     subject: `Invitation to join ${organization.name}`,
    //     html: `
    //   <h2>You are invited to join ${organization.name}</h2>
    //   <p>You have been invited as a ${payload.organizationRole}.</p>
    //   <p>This invitation expires in 7 days.</p>
    //   <a href="${invitationLink}">Accept Invitation</a>
    // `,
    // });

    return invitation;
};

const respondMemberInvitation = async (
    payload: IRespondOrganizationInvitation,
    user: RequestWithUser
) => {
    console.log("payload", payload.token)
    if (!payload.token) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Token not found."
        );

    }

    const result = await prisma.$transaction(async (tx) => {
        // Find logged-in user
        const currentUser = await tx.user.findUnique({
            where: { id: user.userId },
        });

        if (!currentUser) {
            throw new AppError(
                httpStatus.NOT_FOUND,
                "User not found."
            );
        }
        if (!currentUser?.email) {
            throw new AppError(
                httpStatus.NOT_FOUND,
                "User account or email not found"
            );
        }

        if (currentUser.status === "BLOCKED") {
            throw new AppError(
                httpStatus.FORBIDDEN,
                "Your account has been blocked. Please contact support."
            );
        }

        if (!currentUser.emailVerified) {
            throw new AppError(
                httpStatus.FORBIDDEN,
                "Your email is not verified. Please verify your email first."
            );
        }

        if (currentUser.isDeleted || currentUser.status === "DELETED") {
            throw new AppError(
                httpStatus.FORBIDDEN,
                "Your account has been deleted. Please contact support."
            );
        }


        //  Find invitation using hashed token
        const invitation = await tx.organizationInvitation.findUnique({
            where: { tokenHash: payload.token },
            select: {
                id: true,
                email: true,
                organizationId: true,
                organizationRole: true,
                status: true,
                expiresAt: true,
            },
        });

        if (!invitation) {
            throw new AppError(
                httpStatus.NOT_FOUND,
                "Invalid invitation token"
            );
        }

        // Verify invitation status
        if (invitation.status !== "PENDING") {
            throw new AppError(
                httpStatus.CONFLICT,
                "This invitation has already been responded to"
            );
        }

        //  Verify expiration
        if (invitation.expiresAt <= new Date()) {
            throw new AppError(
                httpStatus.GONE,
                "Invitation has expired"
            );
        }

        // Verify recipient email
        if (
            currentUser.email.trim().toLowerCase() !==
            invitation.email.trim().toLowerCase()
        ) {
            throw new AppError(
                httpStatus.FORBIDDEN,
                "This invitation belongs to another email address"
            );
        };


        // Check member limit only when accepting invitation
        if (payload.action === "ACCEPTED") {
            await checkOrganizationMemberLimit(
                tx,
                invitation.organizationId,
                invitation.id
            );

            // Find active subscription
            // const activeSubscription = await tx.subscription.findFirst({
            //     where: {
            //         organizationId: invitation.organizationId,
            //         status: SubscriptionStatus.ACTIVE,
            //     },
            //     include: {
            //         plan: true,
            //     },
            //     orderBy: {
            //         createdAt: "desc",
            //     },
            // });

            // const now = new Date();

            // // Check subscription expiration
            // const subscription =
            //     activeSubscription &&
            //         (!activeSubscription.endDate ||
            //             activeSubscription.endDate > now)
            //         ? activeSubscription
            //         : null;

            // // No subscription or expired subscription = 5 members
            // const memberLimit = subscription
            //     ? subscription.plan.maxMembers
            //     : 5;

            // // null means unlimited
            // if (memberLimit !== null) {

            //     // Count active members
            //     const existingMembers = await tx.organizationMember.count({
            //         where: {
            //             organizationId: invitation.organizationId,
            //             status: OrganizationMemberStatus.ACTIVE,
            //         },
            //     });

            //     // Count other pending invitations (exclude current invitation)
            //     const pendingInvitations = await tx.organizationInvitation.count({
            //         where: {
            //             organizationId: invitation.organizationId,
            //             status: OrganizationInvitationStatus.PENDING,
            //             expiresAt: {
            //                 gt: now,
            //             },
            //             id: {
            //                 not: invitation.id,
            //             },
            //         },
            //     });

            //     const totalMembers = existingMembers + pendingInvitations;

            //     if (totalMembers >= memberLimit) {
            //         throw new AppError(
            //             httpStatus.FORBIDDEN,
            //             `Your organization has reached its member limit (${memberLimit}). Please upgrade your plan.`
            //         );
            //     }
            // }
        }



        //  Create organization membership only when accepted
        let membership = null;

        if (payload.action === "ACCEPTED") {
            membership = await tx.organizationMember.create({
                data: {
                    organizationId: invitation.organizationId,
                    userId: currentUser.id,
                    organizationRole: invitation.organizationRole,
                },
                select: {
                    id: true,
                    organizationId: true,
                    userId: true,
                    organizationRole: true,
                    joinedAt: true,
                },
            });
            await tx.organizationInvitation.delete(
                {
                    where: {
                        id: invitation.id
                    }
                }
            );
            await tx.user.update(
                {
                    where: {
                        id: currentUser.id
                    },
                    data: {
                        role: Role.MEMBER
                    }
                }
            );

        }



        return {
            action: payload.action,
            invitationId: invitation.id,
            membership,
        };
    });

    return result;
};

// canceled member invitations
const deleteOrganizationInvitation = async (
    organizationId: string,
    invitationId: string,
    user: RequestWithUser
) => {
    return await prisma.$transaction(async (tx) => {

        // Check organization
        const organization = await tx.organization.findFirst({
            where: {
                id: organizationId,
                deletedAt: null,
                status: OrganizationStatus.ACTIVE,
            },
            select: {
                id: true,
            },
        });

        if (!organization) {
            throw new AppError(
                httpStatus.NOT_FOUND,
                "Organization not found"
            );
        }

        // Verify requester permission
        if (user.role !== Role.SUPER_ADMIN) {
            const requesterMembership =
                await tx.organizationMember.findFirst({
                    where: {
                        organizationId,
                        userId: user.userId,
                        status: OrganizationMemberStatus.ACTIVE,
                    },
                    select: {
                        organizationRole: true,
                    },
                });

            if (!requesterMembership) {
                throw new AppError(
                    httpStatus.FORBIDDEN,
                    "You are not an active member of this organization"
                );
            }

            const allowedRoles: OrganizationMemberRole[] = [
                OrganizationMemberRole.ORGANIZATION_OWNER,
                OrganizationMemberRole.ORGANIZATION_ADMIN,
            ];

            if (
                !allowedRoles.includes(
                    requesterMembership.organizationRole
                )
            ) {
                throw new AppError(
                    httpStatus.FORBIDDEN,
                    "You don't have permission to cancel invitations"
                );
            }
        }

        // Find invitation
        const invitation = await tx.organizationInvitation.findFirst({
            where: {
                id: invitationId,
                organizationId,
            },
            select: {
                id: true,
                status: true,
            },
        });

        if (!invitation) {
            throw new AppError(
                httpStatus.NOT_FOUND,
                "Invitation not found"
            );
        }

        if (invitation.status !== OrganizationInvitationStatus.PENDING) {
            throw new AppError(
                httpStatus.CONFLICT,
                "Only pending invitations can be cancelled"
            );
        }

        // Cancel invitation
        await tx.organizationInvitation.delete({
            where: {
                id: invitation.id,
            },
        });

        return {
            invitationId: invitation.id,
            message: "Invitation deleted successfully",
        };
    });
};

// update single organizations member status and role
const updateOrganizationMemberStatus = async (
    organizationId: string,
    memberId: string,
    payload: IUpdateOrganizationMemberStatus,
    user: RequestWithUser
) => {

    return await prisma.$transaction(async (tx) => {

        // Check organization
        const organization = await tx.organization.findFirst({
            where: {
                id: organizationId,
                deletedAt: null,
                status: OrganizationStatus.ACTIVE,
            },
            select: {
                id: true,
            },
        });

        if (!organization) {
            throw new AppError(
                httpStatus.NOT_FOUND,
                "Organization not found or inactive."
            );
        }

        //  Find target member
        const targetMember = await tx.organizationMember.findFirst({
            where: {
                id: memberId,
                organizationId,
            },
            select: {
                id: true,
                userId: true,
                organizationRole: true,
                status: true,
            },
        });

        if (!targetMember) {
            throw new AppError(
                httpStatus.NOT_FOUND,
                "Organization member not found."
            );
        }
        // if (targetMember.status !== OrganizationMemberStatus.ACTIVE) {
        //     throw new AppError(
        //         httpStatus.NOT_FOUND,
        //         "Organization member is suspended."
        //     );
        // }

        //  Prevent self-update
        if (targetMember.userId === user.userId) {
            throw new AppError(
                httpStatus.FORBIDDEN,
                "You cannot update your own membership."
            );
        };

        //  Check Super Admin
        const isSuperAdmin = user.role === Role.SUPER_ADMIN;

        if (!isSuperAdmin) {
            const requesterMembership =
                await tx.organizationMember.findUnique({
                    where: {
                        organizationId_userId: {
                            organizationId,
                            userId: user.userId,
                        },
                    },
                    select: {
                        organizationRole: true,
                        status: true,
                    },
                });

            if (!requesterMembership) {
                throw new AppError(
                    httpStatus.FORBIDDEN,
                    "You are not a member of this organization."
                );
            }

            if (
                requesterMembership.status !== OrganizationMemberStatus.ACTIVE
            ) {
                throw new AppError(
                    httpStatus.FORBIDDEN,
                    "Your organization membership is suspended."
                );
            }

            const requesterRole = requesterMembership.organizationRole;

            //  Owner/Admin permission
            if (
                requesterRole !== OrganizationMemberRole.ORGANIZATION_OWNER &&
                requesterRole !== OrganizationMemberRole.ORGANIZATION_ADMIN
            ) {
                throw new AppError(
                    httpStatus.FORBIDDEN,
                    "You are not allowed to update organization members."
                );
            }

            //  Admin cannot update Owner/Admin
            if (
                requesterRole === OrganizationMemberRole.ORGANIZATION_ADMIN &&
                (
                    targetMember.organizationRole ===
                    OrganizationMemberRole.ORGANIZATION_OWNER ||
                    targetMember.organizationRole ===
                    OrganizationMemberRole.ORGANIZATION_ADMIN
                )
            ) {
                throw new AppError(
                    httpStatus.FORBIDDEN,
                    "Organization admin can only update manager or member."
                );
            }
        }

        // Prevent assigning Owner through this API
        if (
            (payload.organizationRole as OrganizationMemberRole) ===
            OrganizationMemberRole.ORGANIZATION_OWNER
        ) {
            throw new AppError(
                httpStatus.FORBIDDEN,
                "Owner role cannot be assigned through this API."
            );
        }


        //  Update membership
        const updatedMember = await tx.organizationMember.update({
            where: {
                id: targetMember.id,
            },
            data: {
                status: payload.status ?? targetMember.status,
                organizationRole: (payload.organizationRole as OrganizationMemberRole) ?? targetMember.organizationRole,
            },
            select: {
                id: true,
                organizationId: true,
                userId: true,
                organizationRole: true,
                status: true,
                joinedAt: true,
                updatedAt: true,
                user: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                        imageUrl: true,
                    },
                },
            },
        });

        return updatedMember;

    })




};

// remove organizations member
const removeOrganizationMember = async (
    organizationId: string,
    memberId: string,
    user: RequestWithUser
) => {
    return await prisma.$transaction(async (tx) => {

        // Check organization
        const organization = await tx.organization.findFirst({
            where: {
                id: organizationId,
                deletedAt: null,
                status: OrganizationStatus.ACTIVE,
            },
            select: {
                id: true,
            },
        });

        if (!organization) {
            throw new AppError(
                httpStatus.NOT_FOUND,
                "Organization not found"
            );
        }

        // Verify requester permission
        if (user.role !== Role.SUPER_ADMIN) {
            const requesterMembership =
                await tx.organizationMember.findFirst({
                    where: {
                        organizationId,
                        userId: user.userId,
                        status: OrganizationMemberStatus.ACTIVE,
                    },
                    select: {
                        organizationRole: true,
                    },
                });

            if (!requesterMembership) {
                throw new AppError(
                    httpStatus.FORBIDDEN,
                    "You are not an active member of this organization"
                );
            }

            const allowedRoles: OrganizationMemberRole[] = [
                OrganizationMemberRole.ORGANIZATION_OWNER,
                OrganizationMemberRole.ORGANIZATION_ADMIN,
            ];

            if (
                !allowedRoles.includes(
                    requesterMembership.organizationRole
                )
            ) {
                throw new AppError(
                    httpStatus.FORBIDDEN,
                    "You don't have permission to remove members"
                );
            }
        }

        // Find target member
        const member = await tx.organizationMember.findFirst({
            where: {
                id: memberId,
                organizationId,
            },
            select: {
                id: true,
                userId: true,
                organizationRole: true,
            },
        });

        if (!member) {
            throw new AppError(
                httpStatus.NOT_FOUND,
                "Organization member not found"
            );
        }

        // Prevent removing organization owner
        if (
            member.organizationRole ===
            OrganizationMemberRole.ORGANIZATION_OWNER
        ) {
            throw new AppError(
                httpStatus.FORBIDDEN,
                "Organization owner cannot be removed"
            );
        }

        // Only owner or super admin can remove another admin
        if (
            member.organizationRole ===
            OrganizationMemberRole.ORGANIZATION_ADMIN &&
            user.role !== Role.SUPER_ADMIN
        ) {
            const requester = await tx.organizationMember.findFirst({
                where: {
                    organizationId,
                    userId: user.userId,
                    status: OrganizationMemberStatus.ACTIVE,
                },
                select: {
                    organizationRole: true,
                },
            });

            if (
                requester?.organizationRole !==
                OrganizationMemberRole.ORGANIZATION_OWNER
            ) {
                throw new AppError(
                    httpStatus.FORBIDDEN,
                    "Only the organization owner can remove an admin"
                );
            }
        };

        // Find all teams under this organization
        const teams = await tx.team.findMany({
            where: {
                organizationId,
                deletedAt: null,
            },
            select: {
                id: true,
            },
        });

        const teamIds = teams.map((team) => team.id);

        // Remove member from all organization teams
        await tx.teamMember.deleteMany({
            where: {
                userId: member.userId,
                teamId: {
                    in: teamIds,
                },
            },
        });

        // Remove organization membership
        await tx.organizationMember.delete({
            where: {
                id: member.id,
            },
        });
        return {
            memberId: member.id,
            userId: member.userId,
            message: "Organization member removed successfully",
        };
    });
};

// get members invitation
const getOrganizationInvitations = async (
    organizationId: string,
    query: IGetOrganizationInvitationsQuery,
    user: RequestWithUser
) => {
    const {
        page = 1,
        limit = 10,
        search,
        status,
    } = query;

    // Check organization
    const organization = await prisma.organization.findFirst({
        where: {
            id: organizationId,
            deletedAt: null,
            status: OrganizationStatus.ACTIVE,
        },
        select: {
            id: true,
        },
    });

    if (!organization) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Organization not found"
        );
    }

    // Verify requester permission
    if (user.role !== Role.SUPER_ADMIN) {
        const requesterMembership =
            await prisma.organizationMember.findFirst({
                where: {
                    organizationId,
                    userId: user.userId,
                    status: OrganizationMemberStatus.ACTIVE,
                },
                select: {
                    organizationRole: true,
                },
            });

        if (!requesterMembership) {
            throw new AppError(
                httpStatus.FORBIDDEN,
                "You are not an active member of this organization"
            );
        }

        const allowedRoles: OrganizationMemberRole[] = [
            OrganizationMemberRole.ORGANIZATION_OWNER,
            OrganizationMemberRole.ORGANIZATION_ADMIN,
        ];

        if (
            !allowedRoles.includes(
                requesterMembership.organizationRole
            )
        ) {
            throw new AppError(
                httpStatus.FORBIDDEN,
                "You don't have permission to view organization invitations"
            );
        }
    }

    // Build filters
    const where = {
        organizationId,
        ...(status && { status }),
        ...(search && {
            email: {
                contains: search,
                mode: "insensitive" as const,
            },
        }),
    };

    const skip = (page - 1) * limit;

    const [invitations, total] = await Promise.all([
        prisma.organizationInvitation.findMany({
            where,
            skip,
            take: limit,
            orderBy: {
                createdAt: "desc",
            },
            select: {
                id: true,
                email: true,
                organizationRole: true,
                status: true,
                invitedById: true,
                expiresAt: true,
                createdAt: true,
            },
        }),

        prisma.organizationInvitation.count({
            where,
        }),
    ]);

    return {
        data: invitations,
        meta: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
        },
    };
};

// get my invitations
const getMyInvitations = async (user: RequestWithUser) => {
    // Find logged-in user
    const currentUser = await prisma.user.findUnique({
        where: {
            id: user.userId,
            status: UserStatus.ACTIVE
        },
        select: {
            id: true,
            email: true,
        },
    });

    if (!currentUser) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "User not found"
        );
    }

    // Find invitations by logged-in user's email
    const invitations = await prisma.organizationInvitation.findMany({
        where: {
            email: {
                equals: currentUser.email,
                mode: "insensitive",
            },
        },
        select: {
            id: true,
            email: true,
            organizationRole: true,
            status: true,
            expiresAt: true,
            createdAt: true,

            organization: {
                select: {
                    id: true,
                    name: true,
                    slug: true,
                },
            },

            invitedBy: {
                select: {
                    id: true,
                    name: true,
                    email: true,
                },
            },
        },
        orderBy: {
            createdAt: "desc",
        },
    });

    return invitations;
};


export const OrganizationMemberService = {
    inviteMember,
    respondMemberInvitation,
    updateOrganizationMemberStatus,
    removeOrganizationMember,
    deleteOrganizationInvitation,
    getOrganizationInvitations,
    getMyInvitations,
}