import httpStatus from 'http-status';
import { prisma } from "../../lib/prisma";
import { RequestWithUser } from "../../middleware/checkAuth";
import { AppError } from "../../utils/AppError";
import { IGetOrganizationInvitationsQuery, IInviteMember, IRespondOrganizationInvitation, IUpdateOrganizationMemberStatus } from "./organization-member.interface";
import { OrganizationInvitationStatus, OrganizationMemberRole, OrganizationMemberStatus, OrganizationStatus, Role, SubscriptionStatus, UserStatus } from '../../../generated/prisma/enums';
import { createHash, randomBytes } from 'crypto';
import { isAfter } from 'date-fns';
import { checkOrganizationMemberLimit } from '../../utils/MemberLimtCheck.utils';
import { checkOrganizationAdminPermission } from '../../utils/Role-Check.utlis';
import { EmailService } from '../../utils/email.service';
import config from '../../config';
import { AuditLogService } from '../audit-log/audit-log.service';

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
    await checkOrganizationAdminPermission(
        prisma,
        organizationId,
        user.userId,
        user.role
    )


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

    // Create invitation and audit log
    const invitation = await prisma.$transaction(async (tx) => {

        const newInvitation = await tx.organizationInvitation.create({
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

        await AuditLogService.createAuditLog({
            actorId: user.userId,
            action: "ORGANIZATION_INVITATION_CREATED",
            entity: "ORGANIZATION_INVITATION",
            entityId: newInvitation.id,
            description: `An invitation was sent to "${email}" for organization "${organization.name}".`,
            metadata: {
                organizationId,
                organizationName: organization.name,
                invitationEmail: email,
                organizationRole: payload.organizationRole,
                expiresAt: expiresAt.toISOString(),
                status: newInvitation.status,
            },
        }, tx);

        return newInvitation;
    });

    const frontendUrl = config.frontend_url;

    if (!frontendUrl) {
        throw new AppError(
            httpStatus.INTERNAL_SERVER_ERROR,
            "Frontend URL is not configured"
        );
    }

    const invitationLink =
        `${frontendUrl}/accept-invitation?token=${invitationToken}`;

    // Send invitation email
    await EmailService.sendEmail({
        to: "yasirarafatalif1@gmail.com",
        subject: `You're invited to join ${organization.name} | TeamOrbit`,
        templateName: "organization-invitation",
        templateData: {
            organizationName: organization.name,
            email,
            organizationRole: payload.organizationRole,
            expiresAt: expiresAt.toLocaleDateString("en-GB", {
                day: "2-digit",
                month: "long",
                year: "numeric",
            }),
            invitationLink,
            invitationToken,
            year: new Date().getFullYear(),
        },
    });


    return invitation;
};

const respondMemberInvitation = async (
    payload: IRespondOrganizationInvitation,
    user: RequestWithUser
) => {

    if (!payload.token) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "Invitation token is required."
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
            // Create organization membership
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

            // Update global user role
            await tx.user.update({
                where: {
                    id: currentUser.id,
                },
                data: {
                    role: Role.MEMBER,
                },
            });

            // Delete accepted invitation
            await tx.organizationInvitation.delete({
                where: {
                    id: invitation.id,
                },
            });

            // Audit Log
            await AuditLogService.createAuditLog({
                actorId: currentUser.id,
                action: "ORGANIZATION_INVITATION_ACCEPTED",
                entity: "ORGANIZATION_INVITATION",
                entityId: invitation.id,
                description: `User "${currentUser.email}" accepted an organization invitation.`,
                metadata: {
                    organizationId: invitation.organizationId,
                    invitationEmail: invitation.email,
                    organizationRole: invitation.organizationRole,
                    previousStatus: invitation.status,
                    newStatus: "ACCEPTED",
                    membershipId: membership.id,
                },
            }, tx);

        } else if (payload.action === "DECLINED") {

            // Audit Log
            await AuditLogService.createAuditLog({
                actorId: currentUser.id,
                action: "ORGANIZATION_INVITATION_REJECTED",
                entity: "ORGANIZATION_INVITATION",
                entityId: invitation.id,
                description: `User "${currentUser.email}" rejected an organization invitation.`,
                metadata: {
                    organizationId: invitation.organizationId,
                    invitationEmail: invitation.email,
                    organizationRole: invitation.organizationRole,
                    previousStatus: invitation.status,
                    newStatus: "REJECTED",
                },
            }, tx);

            // TODO: Update invitation status to REJECTED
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
        await checkOrganizationAdminPermission(
            prisma,
            organizationId,
            user.userId,
            user.role
        )

        // Find invitation
        const invitation = await tx.organizationInvitation.findFirst({
            where: {
                id: invitationId,
                organizationId,
            },
            select: {
                id: true,
                status: true,
                email: true,
                organizationRole: true,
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

        // Create Audit Log
        await AuditLogService.createAuditLog({
            actorId: user.userId,
            action: "ORGANIZATION_INVITATION_CANCELLED",
            entity: "ORGANIZATION_INVITATION",
            entityId: invitation.id,
            description: `Invitation for "${invitation.email}" was cancelled.`,
            metadata: {
                organizationId,
                invitationEmail: invitation.email,
                previousStatus: invitation.status,
                organizationRole: invitation.organizationRole,
            },
        }, tx);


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
        // Update membership
        const updatedMember = await tx.organizationMember.update({
            where: {
                id: targetMember.id,
            },
            data: {
                status: payload.status ?? targetMember.status,
                organizationRole:
                    (payload.organizationRole as OrganizationMemberRole) ??
                    targetMember.organizationRole,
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

        // Create Audit Log
        await AuditLogService.createAuditLog({
            actorId: user.userId,
            action: "ORGANIZATION_MEMBER_UPDATED",
            entity: "ORGANIZATION_MEMBER",
            entityId: updatedMember.id,
            description: `Organization membership of user "${updatedMember.user.name}" was updated.`,
            metadata: {
                organizationId,
                targetUserId: updatedMember.userId,
                changes: {
                    status: {
                        previous: targetMember.status,
                        new: updatedMember.status,
                    },
                    organizationRole: {
                        previous: targetMember.organizationRole,
                        new: updatedMember.organizationRole,
                    },
                },
            },
        }, tx);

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

        await checkOrganizationAdminPermission(
            prisma,
            organizationId,
            user.userId,
            user.role
        )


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

        // Check other active organization memberships
        const otherActiveMembership = await tx.organizationMember.findFirst({
            where: {
                userId: member.userId,
                organizationId: {
                    not: organizationId,
                },
                status: OrganizationMemberStatus.ACTIVE,
                organization: {
                    deletedAt: null,
                },
            },
            select: {
                id: true,
            },
        });
        // Remove member from all organization teams
        const removedTeamMemberships = await tx.teamMember.deleteMany({
            where: {
                userId: member.userId,
                teamId: {
                    in: teamIds,
                },
            },
        });

        // Remove team memberships
        await tx.teamMember.deleteMany({
            where: {
                userId: member.userId,
                teamId: {
                    in: teams.map((team) => team.id),
                },
            },
        });

        // Remove organization membership
        await tx.organizationMember.delete({
            where: {
                id: member.id,
            },
        });

        // Reset global role if no other active membership exists
        if (!otherActiveMembership) {
            await tx.user.update({
                where: {
                    id: member.userId,
                },
                data: {
                    role: Role.GUEST,
                },
            });
        };

        // Create Audit Log
        await AuditLogService.createAuditLog({
            actorId: user.userId,
            action: "ORGANIZATION_MEMBER_REMOVED",
            entity: "ORGANIZATION_MEMBER",
            entityId: member.id,
            description: `A member was removed from organization ${organizationId}.`,
            metadata: {
                organizationId,
                removedUserId: member.userId,
                previousOrganizationRole: member.organizationRole,
                removedTeamMemberships: removedTeamMemberships.count,
                globalRoleReset: !otherActiveMembership,
                newGlobalRole: !otherActiveMembership
                    ? Role.GUEST
                    : undefined,
            },
        }, tx);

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