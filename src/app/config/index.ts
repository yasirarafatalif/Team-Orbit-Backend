import dotenv from "dotenv";
// import path from "path";
import path from "node:path";

dotenv.config({ path: path.join(process.cwd(), ".env") });

export default {
	node_env: process.env.NODE_ENV,
	port: process.env.PORT,
	database_url: process.env.DATABASE_URL,
	back_url: process.env.BACKEND_URL,
	frontend_url: process.env.FRONTEND_URL,

	bcrypt_salt_rounds: process.env.BCRYPT_SALT_ROUNDS!,
	jwt_access_secret: process.env.JWT_ACCESS_SECRET!,
	jwt_refresh_secret: process.env.JWT_REFRESH_SECRET!,
	jwt_access_expires_in: process.env.JWT_ACCESS_EXPIRES_IN!,
	jwt_refresh_expires_in: process.env.JWT_REFRESH_EXPIRES_IN!,

	google_client_id: process.env.GOOGLE_CLIENT_ID!,

	super_admin_name: process.env.DEMO_SUPER_ADMIN_NAME!,
	super_admin_email: process.env.DEMO_SUPER_ADMIN_EMAIL!,
	super_admin_password: process.env.DEMO_SUPER_ADMIN_PASSWORD!,

	organization_owner_name: process.env.DEMO_ORGANIZATION_OWNER_NAME!,
	organization_owner_email: process.env.DEMO_ORGANIZATION_OWNER_EMAIL!,
	organization_owner_password: process.env.DEMO_ORGANIZATION_OWNER_PASSWORD!,

	organization_admin_name: process.env.DEMO_ORGANIZATION_ADMIN_NAME!,
	organization_admin_email: process.env.DEMO_ORGANIZATION_ADMIN_EMAIL!,
	organization_admin_password: process.env.DEMO_ORGANIZATION_ADMIN_PASSWORD!,

	manager_name: process.env.DEMO_MANAGER_NAME!,
	manager_email: process.env.DEMO_MANAGER_EMAIL!,
	manager_password: process.env.DEMO_MANAGER_PASSWORD!,

	member_name: process.env.DEMO_MEMBER_NAME!,
	member_email: process.env.DEMO_MEMBER_EMAIL!,
	member_password: process.env.DEMO_MEMBER_PASSWORD!,

	guest_name: process.env.DEMO_GUEST_NAME!,
	guest_email: process.env.DEMO_GUEST_EMAIL!,
	guest_password: process.env.DEMO_GUEST_PASSWORD!,

	redis_user: process.env.REDIS_USER!,
	redis_password: process.env.REDIS_PASSWORD!,
	redis_host: process.env.REDIS_HOST!,
	redis_port: process.env.REDIS_PORT!,

	// smtp_user: process.env.SMTP_USER!,
	smtp_password: process.env.SMTP_PASSWORD!,
	email_sender: process.env.EMAIL_SENDER!,

	cloudinary_cloud_name: process.env.CLOUDINARY_CLOUD_NAME!,
	cloudinary_api_key: process.env.CLOUDINARY_API_KEY!,
	cloudinary_api_secret: process.env.CLOUDINARY_API_SECRET!,

	ssl_store_id: process.env.SSL_STORE_ID!,
	ssl_store_password: process.env.SSL_STORE_PASSWORD!,
	ssl_live: process.env.SSL_IS_LIVE!,

	resend_api_key: process.env.RESEND_API_KEY!,

	smtp_host: process.env.SMTP_HOST!,
	smtp_port: process.env.SMTP_PORT!,
	smtp_user: process.env.SMTP_USER!,
	smtp_pass: process.env.SMTP_PASS!,
};
