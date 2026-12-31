import cron from "node-cron";
import { SubscriptionService } from "../module/subscription-management/subscription.service";
import { TaskManagementService } from "../module/task-management/task-management.service";
import { TeamService } from "../module/team-management/team.service";
import { OrganizationServices } from "../module/organization/organization.service";
import { ProjectService } from "../module/projects/projects.service";

export const subscriptionExpiryJob = () => {
	// Run every day at 12:00 AM
	cron.schedule(
		"* 2 * * *",
		async () => {
			try {
				const result = await SubscriptionService.expireSubscriptions();

				console.log(
					`Subscription Expiry Job: ${result.expiredCount} subscriptions expired`,
				);
			} catch (error) {
				console.error("Subscription Expiry Job Failed:", error);
			}
		},
		{
			timezone: "Asia/Dhaka",
		},
	);
};

export const taskCleanupJob = () => {
	// Run every day at 2:00 AM
	cron.schedule(
		"0 2 * * *",
		async () => {
			try {
				const result = await TaskManagementService.cleanupDeletedTasks();

				console.log(
					`Task Cleanup Job: ${result.count} deleted tasks permanently removed`,
				);
			} catch (error) {
				console.error("Task Cleanup Job Failed:", error);
			}
		},
		{
			timezone: "Asia/Dhaka",
		},
	);
};

export const teamCleanupJob = () => {
	// Run every day at 3:00 AM
	cron.schedule(
		"0 3 * * *",
		async () => {
			try {
				const result = await TeamService.cleanupDeletedTeams();

				console.log(
					`Team Cleanup Job: ${result.count} deleted teams permanently removed`,
				);
			} catch (error) {
				console.error("Team Cleanup Job Failed:", error);
			}
		},
		{
			timezone: "Asia/Dhaka",
		},
	);
};

export const organizationCleanupJob = () => {
	// Run every day at 2:00 AM
	cron.schedule(
		"0 2 * * *",
		async () => {
			try {
				const result =
					await OrganizationServices.cleanupDeletedOrganizations();

				console.log(
					`Organization Cleanup Job: ${result.count} organizations and their related data permanently deleted`,
				);
			} catch (error) {
				console.error("Organization Cleanup Job Failed:", error);
			}
		},
		{
			timezone: "Asia/Dhaka",
		},
	);
};

export const projectCleanupJob = () => {
	cron.schedule(
		"0 2 * * *",
		async () => {
			try {
				const result =
					await ProjectService.cleanupDeletedProjects();

				console.log(
					`Project Cleanup Job: ${result.count} projects and their related data permanently deleted`,
				);
			} catch (error) {
				console.error("Project Cleanup Job Failed:", error);
			}
		},
		{
			timezone: "Asia/Dhaka",
		},
	);
};
