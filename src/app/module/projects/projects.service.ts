import { ProjectPriority, ProjectStatus, OrganizationStatus, OrganizationMemberStatus, OrganizationMemberRole, Role } from "../../../generated/prisma/enums";

import httpStatus from "http-status";
import { ICreateProject } from "./projects.interface";
import { RequestWithUser } from "../../middleware/checkAuth";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../utils/AppError";


const createProject = async (
    organizationId: string,
    payload: ICreateProject,
    user: RequestWithUser
) => {
    //  Check organization
    const organization = await prisma.organization.findFirst({
        where: {
            id: organizationId,
            deletedAt: null,
            status: OrganizationStatus.ACTIVE,
        },
    });

    if (!organization) {
        throw new AppError(httpStatus.NOT_FOUND, "Organization not found or inactive.");
    }

    //  Check organization membership and permission
    if (user.role !== Role.SUPER_ADMIN) {
        const membership = await prisma.organizationMember.findFirst({
            where: {
                organizationId,
                userId: user.userId,
                status: OrganizationMemberStatus.ACTIVE,
            },
        });

        if (!membership) {
            throw new AppError(httpStatus.FORBIDDEN, "You are not an active member of this organization");
        }

        const allowedRoles: OrganizationMemberRole[] = [
            OrganizationMemberRole.ORGANIZATION_OWNER,
            OrganizationMemberRole.ORGANIZATION_ADMIN,
            OrganizationMemberRole.MANAGER,
        ];

        if (!allowedRoles.includes(membership.organizationRole)) {
            throw new AppError(httpStatus.FORBIDDEN, "You do not have permission to create a project");
        }
    }

    //  Generate slug
    const baseSlug = payload.name
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");

    let slug = baseSlug;
    let count = 1;

    while (
        await prisma.project.findFirst({
            where: {
                organizationId,
                slug,
            },
            select: { id: true },
        })
    ) {
        slug = `${baseSlug}-${count}`;
        count++;
    }

    // Create project
    const project = await prisma.project.create({
        data: {
            name: payload.name,
            slug,
            description: payload.description,
            status: payload.status ?? ProjectStatus.PLANNING,
            priority: payload.priority ?? ProjectPriority.MEDIUM,
            startDate: payload.startDate ? new Date(payload.startDate) : null,
            dueDate: payload.dueDate ? new Date(payload.dueDate) : null,
            organizationId,
            createdBy: user.userId,
        },
    });

    return project;
};

export const ProjectService = {
    createProject,
};