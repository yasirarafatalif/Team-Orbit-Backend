import app from "./app";
import config from "./app/config";
import { organizationCleanupJob, projectCleanupJob, subscriptionExpiryJob, taskCleanupJob, teamCleanupJob } from "./app/lib/cron";
import transporter from "./app/lib/nodemailer";
import { prisma } from "./app/lib/prisma";
import { redisClient } from "./app/lib/redis";

const PORT = config.port;

const main = async () => {
	try {
		await prisma.$connect();
		// console.log("Connected to the database successfully.");
		await redisClient.connect();
		// console.log("Redis Connect Successfully.");
		await transporter.verify();
		// console.log("Nodemailer Connected Successfully.");
		await subscriptionExpiryJob();
		await taskCleanupJob();
		await organizationCleanupJob();
		await teamCleanupJob();
		await projectCleanupJob();
		app.listen(PORT, () => {
			// console.log(`Server is running on port ${PORT}`);
		});
	} catch (_error) {
		// console.error("Error starting the server:", error);
		await prisma.$disconnect();
		process.exit(1);
	}
};

main();
