import cron from "node-cron";
import { SubscriptionService } from "../module/subscription-management/subscription.service";

export const subscriptionExpiryJob = () => {
    // Run every day at 12:00 AM
    cron.schedule(
        "* * * * *",
        async () => {
            try {
                const result =
                    await SubscriptionService.expireSubscriptions();

                console.log(
                    `Subscription Expiry Job: ${result.expiredCount} subscriptions expired`
                );
            } catch (error) {
                console.error(
                    "Subscription Expiry Job Failed:",
                    error
                );
            }
        },
        {
            timezone: "Asia/Dhaka",
        }
    );
};

