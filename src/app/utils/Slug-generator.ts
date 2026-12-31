// import { randomInt } from "crypto";
import { randomInt } from "node:crypto";

export const generateSlug = (name: string): string => {
	const baseSlug = name
		.toLowerCase()
		.trim()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "");

	const randomNumber = randomInt(1000, 10000);

	return `${baseSlug}-${randomNumber}`;
};
