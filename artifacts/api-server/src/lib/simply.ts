import { logger } from "./logger";

/**
 * Simply.com REST API does not expose email account creation for basicsuite hosting.
 * When this changes (or if migrated to a mail provider with an API), replace
 * provisionEmail() body with the real API call.
 *
 * For now: logs the provisioning request and returns the details so the admin
 * notification email can include them.
 */

export interface ProvisionResult {
  email: string;
  password: string;
  provisioned: boolean;
  note: string;
}

function generatePassword(length = 16): string {
  const chars = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789!@#";
  return Array.from({ length }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
}

export async function provisionEmail(membershipNumber: string): Promise<ProvisionResult> {
  const username = membershipNumber.toLowerCase().replace(/[^a-z0-9]/g, "");
  const domain = process.env.SIMPLY_DOMAIN ?? "eldersafe.dk";
  const email = `${username}@${domain}`;
  const password = generatePassword();

  // Attempt Simply.com API — currently returns 404 for email endpoints on basicsuite.
  // Left in place for when API support is added.
  const account = process.env.SIMPLY_ACCOUNT;
  const apiKey = process.env.SIMPLY_API_KEY;

  if (account && apiKey) {
    try {
      const res = await fetch(`https://api.simply.com/2/my/products/${domain}/emailaccounts/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json",
          "Authorization": "Basic " + Buffer.from(`${account}:${apiKey}`).toString("base64"),
        },
        body: JSON.stringify({ username, password, quota_gb: 0.05 }),
        signal: AbortSignal.timeout(10000),
      });

      if (res.ok) {
        logger.info({ email }, "Simply.com email account created via API");
        return { email, password, provisioned: true, note: "Created via Simply.com API" };
      }

      const body = await res.text().catch(() => "");
      logger.warn({ status: res.status, body }, "Simply.com API email creation unavailable — manual provisioning required");
    } catch (err) {
      logger.warn(err, "Simply.com API request failed — manual provisioning required");
    }
  }

  // Fallback: return details for manual provisioning
  return {
    email,
    password,
    provisioned: false,
    note: "Manual provisioning required in Simply.com control panel",
  };
}
